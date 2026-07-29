import { useState, useCallback, useRef } from "react";
import { csrfHeaders } from "@/lib/csrf";

const API = "/api/ai";

export interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
  thinking?: string;
  type?: "file-upload";
}

export interface ChatResponse {
  reply: string;
  course?: Record<string, unknown>;
  courses?: Record<string, unknown>[];
  suggestedAction?: string;
}

export interface SessionInfo {
  mode: string;
  pdfName: string | null;
  courseId?: string;
  learningPath?: string;
  courseJson?: Record<string, unknown>;
  messageCount: number;
}

export interface UploadPDFResult {
  pageCount: number;
  charCount: number;
  preview: string;
  pdfName: string;
}

interface SSEEvent {
  type: string;
  content?: string;
  course?: Record<string, unknown>;
  courses?: Record<string, unknown>[];
  error?: string;
}

export function useAIChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentCourse, setCurrentCourse] = useState<Record<string, unknown> | null>(null);
  const [currentCourses, setCurrentCourses] = useState<Record<string, unknown>[] | null>(null);
  const streamingRef = useRef({ content: "", thinking: "", active: false, outputPhase: false });
  const [, setTick] = useState(0);
  const tick = () => setTick((n) => n + 1);
  const streaming = streamingRef.current;
  const abortRef = useRef<AbortController | null>(null);

  const setStreaming = (s: typeof streamingRef.current) => {
    streamingRef.current = s;
    tick();
  };

  const fetchSession = useCallback(async () => {
    try {
      const res = await fetch(`${API}/session`, {
        credentials: "include",
        headers: csrfHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.session) {
          setSession(data.session);
          if (data.session.courseJson) {
            setCurrentCourse(data.session.courseJson);
          }
        }
      }
    } catch {
      // ignore
    }
  }, []);

  const sendMessage = useCallback(
    async (message: string, mode: "create" | "edit" = "create", courseId?: string, courseJSON?: Record<string, unknown>) => {
      if (!message.trim() || isPending) return null;

      setError(null);
      setIsPending(true);

      const userMsg: ChatMessage = { role: "user", content: message };
      setMessages((prev) => [...prev, userMsg]);

      try {
        const headers: Record<string, string> = {
          ...csrfHeaders(),
          "Content-Type": "application/json",
        };

        const body: Record<string, unknown> = { message: message.trim(), mode, courseId };
        if (courseJSON) body.course = courseJSON;

        const res = await fetch(`${API}/chat`, {
          method: "POST",
          credentials: "include",
          headers,
          body: JSON.stringify(body),
        });

        if (!res.ok) {
          const err = await res.json().catch(() => ({ error: `Error ${res.status}` }));
          throw new Error(err.error || `Error ${res.status}`);
        }

        const data: ChatResponse = await res.json();
        const assistantMsg: ChatMessage = { role: "assistant", content: data.reply };
        setMessages((prev) => [...prev, assistantMsg]);

        if (data.courses && data.courses.length > 0) {
          setCurrentCourses(data.courses);
          window.dispatchEvent(new Event("catalog-updated"));
        } else if (data.course) {
          setCurrentCourse(data.course as Record<string, unknown>);
        } else if (data.suggestedAction === "refresh_catalog") {
          window.dispatchEvent(new Event("catalog-updated"));
        }

        setIsPending(false);
        return data;
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Error desconocido";
        setError(msg);
        setIsPending(false);
        return null;
      }
    },
    [isPending],
  );

  const sendMessageStream = useCallback(
    async (message: string, mode: "create" | "edit" = "create", courseId?: string, courseJSON?: Record<string, unknown>) => {
      if (!message.trim() || isPending) return;

      setError(null);
      setIsPending(true);
      setStreaming({ content: "", thinking: "", active: true, outputPhase: false });

      const userMsg: ChatMessage = { role: "user", content: message };
      setMessages((prev) => [...prev, userMsg]);

      const abort = new AbortController();
      abortRef.current = abort;

      try {
        const headers: Record<string, string> = {
          ...csrfHeaders(),
          "Content-Type": "application/json",
        };

        const body: Record<string, unknown> = { message: message.trim(), mode, courseId };
        if (courseJSON) body.course = courseJSON;

        const res = await fetch(`${API}/chat/stream`, {
          method: "POST",
          credentials: "include",
          headers,
          body: JSON.stringify(body),
          signal: abort.signal,
        });

        if (!res.ok) {
          const err = await res.json().catch(() => ({ error: `Error ${res.status}` }));
          throw new Error(err.error || `Error ${res.status}`);
        }

        const reader = res.body?.getReader();
        if (!reader) throw new Error("Streaming no soportado");

        const decoder = new TextDecoder();
        let buffer = "";
        let contentAcc = "";
        let thinkingAcc = "";
        let courseReceived: Record<string, unknown> | null = null;
        let coursesReceived: Record<string, unknown>[] | null = null;
        let replyText = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            const jsonStr = line.slice(6);
            let evt: SSEEvent | null = null;
            try {
              evt = JSON.parse(jsonStr);
            } catch {
              continue; // skip malformed events
            }
            if (evt) {
              if (evt.type === "thinking" && evt.content) {
                thinkingAcc += evt.content;
                setStreaming({ content: "", thinking: thinkingAcc, active: true, outputPhase: false });
              } else if (evt.type === "output") {
                setStreaming({ content: "", thinking: thinkingAcc, active: true, outputPhase: true });
              } else if (evt.type === "content" && evt.content) {
                contentAcc += evt.content;
                setStreaming({ content: contentAcc, thinking: thinkingAcc, active: true, outputPhase: true });
              } else if (evt.type === "course" && evt.course) {
                courseReceived = evt.course;
                if (evt.content) replyText = evt.content;
              } else if (evt.type === "courses" && evt.courses) {
                coursesReceived = evt.courses;
                if (evt.content) replyText = evt.content;
              } else if (evt.type === "error") {
                throw new Error(evt.error || "Error en streaming");
              }
            }
          }
        }

        // Stream finished — add final message
        const finalContent = replyText || contentAcc;
        if (finalContent || thinkingAcc) {
          const assistantMsg: ChatMessage = {
            role: "assistant",
            content: finalContent,
            thinking: thinkingAcc || undefined,
          };
          setMessages((prev) => [...prev, assistantMsg]);
        }

        if (coursesReceived && coursesReceived.length > 0) {
          setCurrentCourses(coursesReceived);
          if (coursesReceived.length === 1) {
            setCurrentCourse(coursesReceived[0]);
          }
        } else if (courseReceived) {
          setCurrentCourse(courseReceived);
          setCurrentCourses(null); // Ensure we hide multiple-courses view
        }

        setStreaming({ content: "", thinking: "", active: false, outputPhase: false });
        setIsPending(false);
      } catch (err) {
        if ((err as Error).name === "AbortError") {
          setIsPending(false);
          setStreaming({ content: "", thinking: "", active: false, outputPhase: false });
          return;
        }
        const msg = err instanceof Error ? err.message : "Error desconocido";
        setError(msg);
        setIsPending(false);
        setStreaming({ content: "", thinking: "", active: false, outputPhase: false });
      }
    },
    [isPending],
  );

  const cancelStream = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const uploadPDF = useCallback(async (file: File): Promise<UploadPDFResult | null> => {
    setError(null);
    setIsPending(true);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch(`${API}/upload-pdf`, {
        method: "POST",
        credentials: "include",
        headers: csrfHeaders(),
        body: formData,
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "Error al subir PDF" }));
        throw new Error(err.error || `Error ${res.status}`);
      }

      const data: UploadPDFResult = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          type: "file-upload",
        content: JSON.stringify({ name: data.pdfName, pages: data.pageCount, chars: data.charCount }),
        },
      ]);

      setIsPending(false);
      return data;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error desconocido";
      setError(msg);
      setIsPending(false);
      return null;
    }
  }, []);

  const resetSession = useCallback(async () => {
    try {
      await fetch(`${API}/session/reset`, {
        method: "POST",
        credentials: "include",
        headers: csrfHeaders(),
      });
    } catch {
      // ignore
    }
    setMessages([]);
    setSession(null);
    setCurrentCourse(null);
    setCurrentCourses(null);
    setError(null);
    setStreaming({ content: "", thinking: "", active: false, outputPhase: false });
  }, []);

  return {
    messages,
    session,
    isPending,
    error,
    currentCourse,
    currentCourses,
    streaming,
    setError,
    sendMessage,
    sendMessageStream,
    cancelStream,
    uploadPDF,
    resetSession,
    fetchSession,
    setCurrentCourse,
    setCurrentCourses,
  };
}
