import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Camera,
  CameraOff,
  ChevronLeft,
  ChevronRight,
  Hand,
  Maximize2,
  MessageSquare,
  MessageSquareOff,
  Mic,
  MicOff,
  Minimize2,
  PhoneOff,
  Play,
  ScreenShare,
  ScreenShareOff,
  Signal,
  Video,
  Users,
  X,
} from "lucide-react";
import PlatformHeader from "@/components/layout/PlatformHeader";
import RetroAvatar from "@/components/profile/RetroAvatar";
import { useIsMobile } from "@/hooks/use-mobile";

type SessionUser = {
  id: string;
  name: string;
  username: string;
  email: string;
  role: string;
  plan: string;
  avatarPreset?: number;
};

type ChatMessage = {
  id: string;
  authorName: string;
  body: string;
  createdAt: string;
};

type LiveParticipant = {
  userId: string;
  name: string;
  username: string;
  avatarPreset: number;
  role: string;
  micOn: boolean;
  camOn: boolean;
  shareOn: boolean;
  voiceRequested: boolean;
  joinedAt: string;
  lastSeenAt: string;
};

type LiveRoomCatalogParticipant = {
  userId: string;
  name: string;
  username: string;
  avatarPreset: number;
  role: string;
  lastSeenAt: string;
};

type LiveRoomCatalogEntry = {
  roomId: string;
  title: string;
  topic: string;
  participantCount: number;
  participants: LiveRoomCatalogParticipant[];
  updatedAt: string;
};

type LiveSnapshot = {
  roomId: string;
  participants: LiveParticipant[];
  messages: ChatMessage[];
};

type LiveEvent = {
  type: "snapshot" | "participants_updated" | "message_created" | "error";
  payload: unknown;
};

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8080";
const getShareThumbColsClass = (tileCount: number, mode: "mobile" | "laptop" | "desktop") => {
  if (mode === "mobile") {
    if (tileCount <= 2) {
      return "grid-cols-2";
    }
    return "grid-cols-3";
  }

  if (mode === "laptop") {
    if (tileCount <= 2) {
      return "grid-cols-2";
    }
    if (tileCount <= 6) {
      return "grid-cols-3";
    }
    return "grid-cols-4";
  }

  if (tileCount <= 2) {
    return "grid-cols-2";
  }
  if (tileCount <= 8) {
    return "grid-cols-4";
  }
  return "grid-cols-5";
};

const LiveMentoring = () => {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const [searchParams, setSearchParams] = useSearchParams();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loadingSession, setLoadingSession] = useState(true);
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [roomCatalog, setRoomCatalog] = useState<LiveRoomCatalogEntry[]>([]);
  const [selectedRoomTitle, setSelectedRoomTitle] = useState("");
  const [selectedRoomTopic, setSelectedRoomTopic] = useState("");
  const [micOn, setMicOn] = useState(false);
  const [camOn, setCamOn] = useState(false);
  const [shareOn, setShareOn] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [shareError, setShareError] = useState("");
  const [chatCollapsed, setChatCollapsed] = useState(false);
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const [isStageFullscreen, setIsStageFullscreen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [participants, setParticipants] = useState<LiveParticipant[]>([]);
  const [socketConnected, setSocketConnected] = useState(false);
  const [reconnectAttempt, setReconnectAttempt] = useState(0);
  const [participantPage, setParticipantPage] = useState(1);
  const [voiceRequested, setVoiceRequested] = useState(false);

  const selectedRoomID = searchParams.get("room")?.trim() || "";

  const socketRef = useRef<WebSocket | null>(null);
  const selfVideoRef = useRef<HTMLVideoElement | null>(null);
  const selfCameraStreamRef = useRef<MediaStream | null>(null);
  const selfShareVideoRef = useRef<HTMLVideoElement | null>(null);
  const selfShareStreamRef = useRef<MediaStream | null>(null);
  const shareStageRef = useRef<HTMLDivElement | null>(null);
  const micOnRef = useRef(micOn);
  const camOnRef = useRef(camOn);
  const shareOnRef = useRef(shareOn);
  const voiceRequestedRef = useRef(voiceRequested);
  const pingIntervalRef = useRef<number | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const snapshotPollRef = useRef<number | null>(null);
  const roomsPollRef = useRef<number | null>(null);
  const [viewportWidth, setViewportWidth] = useState<number>(() => {
    if (typeof window === "undefined") {
      return 1280;
    }
    return window.innerWidth;
  });

  useEffect(() => {
    const onResize = () => {
      setViewportWidth(window.innerWidth);
    };

    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
    };
  }, []);

  const stopSelfCamera = useCallback(() => {
    if (!selfCameraStreamRef.current) {
      return;
    }

    for (const track of selfCameraStreamRef.current.getTracks()) {
      track.stop();
    }
    selfCameraStreamRef.current = null;
    if (selfVideoRef.current) {
      selfVideoRef.current.srcObject = null;
    }
  }, []);

  const stopSelfShare = useCallback(() => {
    if (!selfShareStreamRef.current) {
      return;
    }

    for (const track of selfShareStreamRef.current.getTracks()) {
      track.stop();
    }
    selfShareStreamRef.current = null;
    if (selfShareVideoRef.current) {
      selfShareVideoRef.current.srcObject = null;
    }
  }, []);

  const ensureLocalMediaPlayback = useCallback(async () => {
    if (selfVideoRef.current && selfCameraStreamRef.current) {
      if (selfVideoRef.current.srcObject !== selfCameraStreamRef.current) {
        selfVideoRef.current.srcObject = selfCameraStreamRef.current;
      }
      try {
        await selfVideoRef.current.play();
      } catch {
        // Ignore browser autoplay constraints; user interaction usually unlocks playback.
      }
    }

    if (selfShareVideoRef.current && selfShareStreamRef.current) {
      if (selfShareVideoRef.current.srcObject !== selfShareStreamRef.current) {
        selfShareVideoRef.current.srcObject = selfShareStreamRef.current;
      }
      try {
        await selfShareVideoRef.current.play();
      } catch {
        // Ignore browser autoplay constraints; user interaction usually unlocks playback.
      }
    }
  }, []);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsStageFullscreen(Boolean(document.fullscreenElement));
      void ensureLocalMediaPlayback();
    };

    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", onFullscreenChange);
    };
  }, [ensureLocalMediaPlayback]);

  const mapMessages = (items: ChatMessage[]) =>
    items.map((item) => ({
      id: item.id,
      authorName: item.authorName,
      body: item.body,
      createdAt: item.createdAt,
    }));

  const applyParticipants = (items: LiveParticipant[]) => {
    setParticipants(items);
    const self = items.find((item) => item.userId === user?.id);
    if (self) {
      setMicOn(self.micOn);
      setCamOn(self.camOn);
      setVoiceRequested(self.voiceRequested);
      // Keep local share state while a local stream is active to avoid flicker/race on reconnect.
      if (!selfShareStreamRef.current || self.shareOn) {
        setShareOn(self.shareOn);
      }
    }
  };

  useEffect(() => {
    micOnRef.current = micOn;
  }, [micOn]);

  useEffect(() => {
    camOnRef.current = camOn;
  }, [camOn]);

  useEffect(() => {
    shareOnRef.current = shareOn;
  }, [shareOn]);

  useEffect(() => {
    voiceRequestedRef.current = voiceRequested;
  }, [voiceRequested]);

  const loadRoomsCatalog = useCallback(async () => {
    setLoadingRooms(true);
    try {
      const response = await fetch(`${API_URL}/live/rooms`, {
        method: "GET",
        credentials: "include",
      });

      if (!response.ok) {
        setRoomCatalog([]);
        return;
      }

      const payload = (await response.json()) as LiveRoomCatalogEntry[];
      setRoomCatalog(payload || []);
    } catch {
      setRoomCatalog([]);
    } finally {
      setLoadingRooms(false);
    }
  }, []);

  const emitMediaState = useCallback((nextMicOn: boolean, nextCamOn: boolean, nextShareOn: boolean) => {
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({
        type: "media_state",
        micOn: nextMicOn,
        camOn: nextCamOn,
        shareOn: nextShareOn,
      }));
    }
  }, []);

  const emitVoiceRequestState = useCallback((nextVoiceRequested: boolean) => {
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({
        type: "voice_request",
        voiceRequested: nextVoiceRequested,
      }));
    }
  }, []);

  const loadSnapshot = useCallback(async (roomID: string) => {
    if (!roomID) {
      return;
    }

    try {
      const response = await fetch(`${API_URL}/live/rooms/${roomID}/snapshot`, {
        method: "GET",
        credentials: "include",
      });

      if (!response.ok) {
        return;
      }

      const snapshot = (await response.json()) as LiveSnapshot;
      applyParticipants(snapshot.participants || []);
      setMessages(mapMessages(snapshot.messages || []));
    } catch {
      // Keep UI available even if snapshot fails.
    }
  }, []);

  useEffect(() => {
    const loadSession = async () => {
      try {
        const response = await fetch(`${API_URL}/auth/me`, {
          method: "GET",
          credentials: "include",
        });

        if (!response.ok) {
          navigate("/login", { replace: true });
          return;
        }

        const payload = (await response.json()) as SessionUser;
        setUser(payload);
      } catch {
        navigate("/login", { replace: true });
      } finally {
        setLoadingSession(false);
      }
    };

    void loadSession();
  }, [navigate]);

  useEffect(() => {
    if (loadingSession || !user) {
      return;
    }

    void loadRoomsCatalog();
    if (roomsPollRef.current) {
      window.clearInterval(roomsPollRef.current);
    }
    roomsPollRef.current = window.setInterval(() => {
      void loadRoomsCatalog();
    }, 12000);

    return () => {
      if (roomsPollRef.current) {
        window.clearInterval(roomsPollRef.current);
        roomsPollRef.current = null;
      }
    };
  }, [loadingSession, loadRoomsCatalog, user]);

  useEffect(() => {
    if (loadingSession || !user || !selectedRoomID) {
      setSocketConnected(false);
      return;
    }

    let isDisposed = false;

    void loadSnapshot(selectedRoomID);
    setParticipantPage(1);

    const clearPresenceTimers = () => {
      if (pingIntervalRef.current) {
        window.clearInterval(pingIntervalRef.current);
        pingIntervalRef.current = null;
      }
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
    };

    const scheduleReconnect = (attempt: number) => {
      const delay = Math.min(10000, 500 * 2 ** Math.max(0, attempt-1));
      reconnectTimerRef.current = window.setTimeout(() => {
        if (!isDisposed) {
          connectSocket();
        }
      }, delay);
    };

    const wsURL = `${API_URL.replace(/^http/i, "ws")}/live/rooms/${selectedRoomID}/ws`;

    const connectSocket = () => {
      if (isDisposed) {
        return;
      }

      const socket = new WebSocket(wsURL);
      socketRef.current = socket;

      socket.onopen = () => {
        setSocketConnected(true);
        setReconnectAttempt(0);
        clearPresenceTimers();
        emitMediaState(micOnRef.current, camOnRef.current, shareOnRef.current);
        emitVoiceRequestState(voiceRequestedRef.current);
        void ensureLocalMediaPlayback();
        pingIntervalRef.current = window.setInterval(() => {
          if (socket.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify({ type: "presence_ping" }));
          }
        }, 25000);
      };

      socket.onmessage = (raw) => {
        try {
          const event = JSON.parse(raw.data as string) as LiveEvent;
          if (event.type === "snapshot") {
            const payload = event.payload as LiveSnapshot;
            applyParticipants(payload.participants || []);
            setMessages(mapMessages(payload.messages || []));
            return;
          }
          if (event.type === "participants_updated") {
            applyParticipants((event.payload as LiveParticipant[]) || []);
            return;
          }
          if (event.type === "message_created") {
            const incoming = event.payload as ChatMessage;
            setMessages((current) => [...current, incoming]);
          }
        } catch {
          // Ignore malformed socket payloads.
        }
      };

      socket.onerror = () => {
        if (socket.readyState === WebSocket.OPEN) {
          socket.close();
        }
      };

      socket.onclose = () => {
        setSocketConnected(false);
        if (isDisposed) {
          return;
        }

        clearPresenceTimers();
        setReconnectAttempt((current) => {
          const nextAttempt = current + 1;
          scheduleReconnect(nextAttempt);
          return nextAttempt;
        });
      };
    };

    connectSocket();

    return () => {
      isDisposed = true;
      setSocketConnected(false);
      setReconnectAttempt(0);
      clearPresenceTimers();
      if (socketRef.current) {
        socketRef.current.close();
      }
      socketRef.current = null;
    };
  }, [emitMediaState, emitVoiceRequestState, ensureLocalMediaPlayback, loadingSession, loadSnapshot, selectedRoomID, user]);

  useEffect(() => {
    if (loadingSession || !user || !selectedRoomID) {
      return;
    }

    if (socketConnected) {
      if (snapshotPollRef.current) {
        window.clearInterval(snapshotPollRef.current);
        snapshotPollRef.current = null;
      }
      return;
    }

    // Keep participants/chat reasonably fresh if websocket is unavailable.
    snapshotPollRef.current = window.setInterval(() => {
      void loadSnapshot(selectedRoomID);
    }, 8000);

    return () => {
      if (snapshotPollRef.current) {
        window.clearInterval(snapshotPollRef.current);
        snapshotPollRef.current = null;
      }
    };
  }, [loadingSession, loadSnapshot, selectedRoomID, socketConnected, user]);

  useEffect(() => {
    if (!selectedRoomID || !camOn || !(user?.role === "admin" || user?.role === "instructor")) {
      stopSelfCamera();
      setCameraError("");
      emitMediaState(micOnRef.current, false, shareOnRef.current);
      return;
    }

    if (selfCameraStreamRef.current) {
      if (selfVideoRef.current) {
        selfVideoRef.current.srcObject = selfCameraStreamRef.current;
      }
      emitMediaState(micOnRef.current, true, shareOnRef.current);
      return;
    }

    let cancelled = false;
    const startCamera = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError("Tu navegador no soporta vista previa de camara.");
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });

        if (cancelled) {
          for (const track of stream.getTracks()) {
            track.stop();
          }
          return;
        }

        setCameraError("");
        stopSelfCamera();
        selfCameraStreamRef.current = stream;
        if (selfVideoRef.current) {
          selfVideoRef.current.srcObject = stream;
        }
        void ensureLocalMediaPlayback();
        emitMediaState(micOnRef.current, true, shareOnRef.current);
      } catch {
        setCameraError("No se pudo activar la camara local para la vista previa.");
        setCamOn(false);
        emitMediaState(micOnRef.current, false, shareOnRef.current);
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      stopSelfCamera();
    };
  }, [camOn, emitMediaState, ensureLocalMediaPlayback, selectedRoomID, stopSelfCamera, user?.role]);

  useEffect(() => {
    if (!selectedRoomID || !shareOn || !(user?.role === "admin" || user?.role === "instructor")) {
      stopSelfShare();
      setShareError("");
      emitMediaState(micOnRef.current, camOnRef.current, false);
      return;
    }

    if (selfShareStreamRef.current) {
      if (selfShareVideoRef.current) {
        selfShareVideoRef.current.srcObject = selfShareStreamRef.current;
      }
      emitMediaState(micOnRef.current, camOnRef.current, true);
      return;
    }

    let cancelled = false;
    const startShare = async () => {
      if (!navigator.mediaDevices?.getDisplayMedia) {
        setShareError("Tu navegador no soporta compartir pantalla.");
        setShareOn(false);
        emitMediaState(micOnRef.current, camOnRef.current, false);
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: false,
        });

        if (cancelled) {
          for (const track of stream.getTracks()) {
            track.stop();
          }
          return;
        }

        const [videoTrack] = stream.getVideoTracks();
        if (videoTrack) {
          videoTrack.onended = () => {
            setShareOn(false);
          };
          videoTrack.onunmute = () => {
            void ensureLocalMediaPlayback();
          };
        }

        setShareError("");
        stopSelfShare();
        selfShareStreamRef.current = stream;
        if (selfShareVideoRef.current) {
          selfShareVideoRef.current.srcObject = stream;
        }
        void ensureLocalMediaPlayback();
        emitMediaState(micOnRef.current, camOnRef.current, true);
      } catch {
        setShareError("No se pudo iniciar la comparticion de pantalla.");
        setShareOn(false);
        emitMediaState(micOnRef.current, camOnRef.current, false);
      }
    };

    void startShare();

    return () => {
      cancelled = true;
      stopSelfShare();
    };
  }, [emitMediaState, ensureLocalMediaPlayback, selectedRoomID, shareOn, stopSelfShare, user?.role]);

  useEffect(() => {
    if (!selfVideoRef.current || !selfCameraStreamRef.current) {
      return;
    }
    selfVideoRef.current.srcObject = selfCameraStreamRef.current;
    void ensureLocalMediaPlayback();
  }, [ensureLocalMediaPlayback, participants]);

  useEffect(() => {
    if (!selfShareVideoRef.current || !selfShareStreamRef.current) {
      return;
    }
    selfShareVideoRef.current.srcObject = selfShareStreamRef.current;
    void ensureLocalMediaPlayback();
  }, [ensureLocalMediaPlayback, participants]);

  useEffect(() => {
    if (!selectedRoomID) {
      return;
    }

    const onVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        void ensureLocalMediaPlayback();
        emitMediaState(micOnRef.current, camOnRef.current, shareOnRef.current);
        emitVoiceRequestState(voiceRequestedRef.current);
      }
    };

    document.addEventListener("visibilitychange", onVisibilityOrFocus);
    window.addEventListener("focus", onVisibilityOrFocus);

    return () => {
      document.removeEventListener("visibilitychange", onVisibilityOrFocus);
      window.removeEventListener("focus", onVisibilityOrFocus);
    };
  }, [emitMediaState, emitVoiceRequestState, ensureLocalMediaPlayback, selectedRoomID]);

  useEffect(() => {
    return () => {
      stopSelfCamera();
      stopSelfShare();
    };
  }, [stopSelfCamera, stopSelfShare]);

  const onlineCount = useMemo(() => participants.length, [participants.length]);
  const layoutMode = useMemo<"mobile" | "laptop" | "desktop">(() => {
    if (viewportWidth < 768) {
      return "mobile";
    }
    if (viewportWidth < 1440) {
      return "laptop";
    }
    return "desktop";
  }, [viewportWidth]);

  const participantsPerPage = useMemo(() => {
    if (layoutMode === "mobile") {
      return 6;
    }
    if (layoutMode === "laptop") {
      return 9;
    }
    return 12;
  }, [layoutMode]);

  const stageTileMinWidth = useMemo(() => {
    if (layoutMode === "mobile") {
      return 132;
    }
    if (layoutMode === "laptop") {
      return 172;
    }
    return 150;
  }, [layoutMode]);

  const totalPages = Math.max(1, Math.ceil(participants.length / participantsPerPage));
  const participantsPageSlice = useMemo(() => {
    const start = (participantPage - 1) * participantsPerPage;
    return participants.slice(start, start + participantsPerPage);
  }, [participantPage, participants, participantsPerPage]);

  useEffect(() => {
    if (participantPage > totalPages) {
      setParticipantPage(totalPages);
    }
  }, [participantPage, totalPages]);

  const formatClock = (value: string) => {
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      return "--:--";
    }
    return `${String(parsed.getHours()).padStart(2, "0")}:${String(parsed.getMinutes()).padStart(2, "0")}`;
  };

  const formatRelative = (value: string) => {
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      return "ahora";
    }

    const diffMs = Date.now() - parsed.getTime();
    const diffMin = Math.max(0, Math.round(diffMs / 60000));
    if (diffMin < 1) {
      return "ahora";
    }
    if (diffMin < 60) {
      return `hace ${diffMin} min`;
    }
    const diffHours = Math.round(diffMin / 60);
    return `hace ${diffHours} h`;
  };

  const goToRoom = (room: LiveRoomCatalogEntry) => {
    setSearchParams({ room: room.roomId });
    setSelectedRoomTitle(room.title || "Monitoria en vivo");
    setSelectedRoomTopic(room.topic || "Sesion tecnica en vivo");
    setMessages([]);
    setParticipants([]);
    setParticipantPage(1);
    setMobileChatOpen(false);
  };

  const leaveRoom = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {
        // Ignore fullscreen exit failures.
      });
    }
    setSearchParams({});
    setSelectedRoomTitle("");
    setSelectedRoomTopic("");
    setMessages([]);
    setParticipants([]);
    setParticipantPage(1);
    setSocketConnected(false);
    setReconnectAttempt(0);
    setChatCollapsed(false);
    setMobileChatOpen(false);
    stopSelfCamera();
    stopSelfShare();
  };

  const toggleStageFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        return;
      }

      if (shareStageRef.current) {
        await shareStageRef.current.requestFullscreen();
      }
    } catch {
      // Ignore fullscreen API failures; UI remains usable without it.
    }
  }, []);

  const onSendChat = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const payload = new FormData(form);
    const content = String(payload.get("chat") || "").trim();
    if (!content || !selectedRoomID) {
      return;
    }

    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({ type: "chat_message", body: content }));
      form.reset();
      return;
    }

    const response = await fetch(`${API_URL}/live/rooms/${selectedRoomID}/messages`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ body: content }),
    });

    if (response.ok) {
      const message = (await response.json()) as ChatMessage;
      setMessages((current) => [...current, message]);
    }
    form.reset();
  };

  const currentRoom = roomCatalog.find((item) => item.roomId === selectedRoomID);
  const roomTitle = currentRoom?.title || selectedRoomTitle || "Monitoria en vivo";
  const roomTopic = currentRoom?.topic || selectedRoomTopic || "Sesion tecnica en vivo";
  const isLearnerUser = user?.role === "user";
  const canUseCamera = user?.role === "admin" || user?.role === "instructor";
  const canShareScreen = user?.role === "admin" || user?.role === "instructor";
  const canRequestVoice = user?.role === "user";
  const selfParticipant = participants.find((item) => item.userId === user?.id);
  const sharingParticipants = participants.filter((item) => item.shareOn);
  const voiceRequestParticipants = participants.filter((item) => item.voiceRequested);
  const selfIsSharing = Boolean(selfParticipant?.shareOn && selfShareStreamRef.current);
  const remoteSharingParticipant = sharingParticipants.find((item) => item.userId !== user?.id);
  const hasShareFocus = Boolean(selfParticipant?.shareOn || remoteSharingParticipant);

  useEffect(() => {
    if (!canUseCamera && camOn) {
      setCamOn(false);
    }
    if (!canShareScreen && shareOn) {
      setShareOn(false);
    }
    if (!canRequestVoice && voiceRequested) {
      setVoiceRequested(false);
    }
  }, [camOn, canRequestVoice, canShareScreen, canUseCamera, shareOn, voiceRequested]);

  const renderParticipantTile = (item: LiveParticipant, options?: { compact?: boolean; single?: boolean }) => {
    const compact = Boolean(options?.compact);
    const singleTilePage = Boolean(options?.single);
    const isSelf = item.userId === user?.id;
    const showSelfVideo = isSelf && camOn && !cameraError && Boolean(selfCameraStreamRef.current);

    return (
      <article
        key={item.userId}
        className={`relative overflow-hidden rounded-xl border border-border/55 bg-background/65 ${singleTilePage ? "h-full min-h-[520px]" : compact ? "min-h-[120px]" : "min-h-[170px]"}`}
      >
        {item.voiceRequested ? (
          <div className="absolute left-2 top-2 z-10 inline-flex items-center gap-1 rounded-full bg-amber-400/90 px-2 py-0.5 text-[10px] font-semibold text-black">
            <Hand className="h-3 w-3" /> Pide voz
          </div>
        ) : null}
        <div className={`relative h-full w-full ${singleTilePage ? "" : "aspect-video"}`}>
          {showSelfVideo ? (
            <video
              ref={isSelf ? selfVideoRef : undefined}
              autoPlay
              playsInline
              muted
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/20 via-background/55 to-secondary/20">
              <RetroAvatar avatarPreset={item.avatarPreset} className={compact ? "h-10 w-10" : "h-20 w-20"} />
            </div>
          )}
        </div>

        <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-black/55 px-2.5 py-2 text-[11px]">
          <div className="min-w-0">
            <p className={`truncate font-semibold text-white ${compact ? "text-[10px]" : ""}`}>
              {item.name}
              {isSelf ? " (Tu)" : ""}
            </p>
            <p className={`truncate text-white/75 ${compact ? "text-[10px]" : ""}`}>@{item.username}</p>
          </div>
          <div className="flex items-center gap-1.5 text-white">
            {item.micOn ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5 text-red-300" />}
            {item.camOn ? <Camera className="h-3.5 w-3.5" /> : <CameraOff className="h-3.5 w-3.5 text-red-300" />}
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="bn-page">
      <PlatformHeader user={user} />

      <main className="bn-container py-6 md:py-8">
        {loadingSession ? (
          <p className="text-sm text-muted-foreground">Cargando sesion de monitorias...</p>
        ) : !selectedRoomID ? (
          <>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold text-foreground">Catalogo de salas activas</h1>
                <p className="text-sm text-muted-foreground">Selecciona la monitoria que este activa en este momento.</p>
              </div>
              <Button type="button" variant="outline" onClick={() => void loadRoomsCatalog()}>
                Actualizar salas
              </Button>
            </div>

            {loadingRooms ? (
              <p className="text-sm text-muted-foreground">Buscando salas activas...</p>
            ) : roomCatalog.length === 0 ? (
              <Card className="border-border/60 bg-card/40">
                <CardContent className="pt-6">
                  <p className="text-sm text-muted-foreground">No hay salas activas ahora mismo. Vuelve a actualizar en unos minutos.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {roomCatalog.map((room) => (
                  <Card key={room.roomId} className="border-border/60 bg-card/40">
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <CardTitle className="text-base">{room.title || "Monitoria en vivo"}</CardTitle>
                          <p className="mt-1 text-xs text-muted-foreground">{room.topic || "Sesion tecnica en vivo"}</p>
                        </div>
                        <Badge variant="outline" className="inline-flex items-center gap-1">
                          <Signal className="h-3 w-3" />
                          {room.participantCount}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {room.participants.slice(0, 5).map((person) => (
                          <div key={`${room.roomId}-${person.userId}`} className="inline-flex items-center gap-1.5 rounded-full border border-border/50 bg-background/60 px-2 py-1">
                            <RetroAvatar avatarPreset={person.avatarPreset} className="h-5 w-5" />
                            <span className="max-w-[90px] truncate text-[11px] text-foreground">@{person.username}</span>
                          </div>
                        ))}
                      </div>
                      <p className="text-[11px] text-muted-foreground">Actualizada {formatRelative(room.updatedAt)}</p>
                      <Button type="button" className="w-full" onClick={() => goToRoom(room)}>
                        <Video className="mr-1.5 h-4 w-4" /> Entrar a sala
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </>
        ) : (
          <>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h1 className="text-2xl font-bold text-foreground">{roomTitle}</h1>
                <p className="text-sm text-muted-foreground">{roomTopic}</p>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Users className="h-4 w-4" />
                <span>{onlineCount} conectados</span>
                {socketConnected ? <Badge>Conectado</Badge> : <Badge variant="outline">Reconectando...</Badge>}
              </div>
            </div>

            <Card className="mb-4 border-border/60 bg-card/40">
              <CardContent className="flex flex-wrap items-center justify-between gap-2 pt-6">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant={micOn ? "default" : "outline"}
                    onClick={() => {
                      const nextMic = !micOn;
                      setMicOn(nextMic);
                      emitMediaState(nextMic, camOn, shareOn);
                    }}
                  >
                    {micOn ? <Mic className="mr-1.5 h-4 w-4" /> : <MicOff className="mr-1.5 h-4 w-4" />} Audio
                  </Button>
                  {!isLearnerUser ? (
                    <>
                      <Button
                        type="button"
                        variant={camOn ? "default" : "outline"}
                        disabled={!canUseCamera}
                        onClick={() => {
                          if (!canUseCamera) {
                            return;
                          }
                          setCamOn((current) => !current);
                        }}
                      >
                        {camOn ? <Camera className="mr-1.5 h-4 w-4" /> : <CameraOff className="mr-1.5 h-4 w-4" />} {canUseCamera ? "Camara" : "Camara (solo monitor)"}
                      </Button>
                      <Button
                        type="button"
                        variant={shareOn ? "default" : "outline"}
                        disabled={!canShareScreen}
                        onClick={() => {
                          if (!canShareScreen) {
                            return;
                          }
                          setShareOn((current) => !current);
                        }}
                      >
                        {shareOn ? <ScreenShare className="mr-1.5 h-4 w-4" /> : <ScreenShareOff className="mr-1.5 h-4 w-4" />} {canShareScreen ? "Compartir" : "Compartir (solo monitor)"}
                      </Button>
                    </>
                  ) : null}
                  <Button
                    type="button"
                    variant={voiceRequested ? "default" : "outline"}
                    disabled={!canRequestVoice}
                    onClick={() => {
                      if (!canRequestVoice) {
                        return;
                      }
                      const nextValue = !voiceRequested;
                      setVoiceRequested(nextValue);
                      emitVoiceRequestState(nextValue);
                    }}
                  >
                    <Hand className="mr-1.5 h-4 w-4" /> {canRequestVoice ? (voiceRequested ? "Retirar solicitud" : "Pedir la voz") : "Solicitudes de voz"}
                  </Button>
                </div>

                <div className="flex items-center gap-2">
                  {isMobile ? (
                    <Button type="button" variant="outline" onClick={() => setMobileChatOpen(true)}>
                      Abrir chat
                    </Button>
                  ) : !isLearnerUser ? (
                    <Button type="button" variant="outline" onClick={() => setChatCollapsed((current) => !current)}>
                      {chatCollapsed ? "Mostrar chat" : "Ocultar chat"}
                    </Button>
                  ) : null}
                  {!isLearnerUser ? (
                    <Button type="button" variant="outline" onClick={leaveRoom}>
                      Catalogo de salas
                    </Button>
                  ) : null}
                  <Button type="button" variant="destructive" onClick={() => navigate("/dashboard")}>
                    <PhoneOff className="mr-1.5 h-4 w-4" /> Salir
                  </Button>
                </div>
              </CardContent>
            </Card>

            {cameraError ? <p className="mb-3 text-xs text-amber-300">{cameraError}</p> : null}
            {shareError ? <p className="mb-3 text-xs text-amber-300">{shareError}</p> : null}

            <div className="relative flex min-h-[600px] gap-3">
              <section className="min-w-0 flex-1">
                <div className="flex h-full flex-col rounded-2xl border border-border/60 bg-card/40 p-2">
                  {participantsPageSlice.length === 0 ? (
                    <div className="flex h-full min-h-[520px] items-center justify-center rounded-lg border border-border/60 bg-background/45 p-4 text-sm text-muted-foreground">
                      Esperando participantes en la sala...
                    </div>
                  ) : hasShareFocus ? (
                    <>
                      <div
                        ref={shareStageRef}
                        className={`relative min-h-[350px] flex-1 overflow-hidden rounded-lg border border-border/60 bg-black/80 ${isStageFullscreen ? "h-[100dvh]" : ""}`}
                      >
                        {selfIsSharing ? (
                          <video
                            ref={selfShareVideoRef}
                            autoPlay
                            playsInline
                            muted
                            className="h-full w-full object-contain"
                          />
                        ) : remoteSharingParticipant ? (
                          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/15 via-background/40 to-secondary/15">
                            <div className="text-center">
                              <RetroAvatar avatarPreset={remoteSharingParticipant.avatarPreset} className="mx-auto h-16 w-16" />
                              <p className="mt-3 text-base font-semibold text-foreground">{remoteSharingParticipant.name}</p>
                              <p className="text-xs text-muted-foreground">@{remoteSharingParticipant.username} esta compartiendo</p>
                            </div>
                          </div>
                        ) : null}

                        <div className="absolute left-3 top-3 rounded-full bg-black/55 px-3 py-1 text-xs text-white">
                          {selfIsSharing ? "Pantalla compartida (Tu)" : "Pantalla compartida"}
                        </div>

                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="absolute right-3 top-3 border-white/35 bg-black/40 text-white hover:bg-black/60"
                          onClick={() => void toggleStageFullscreen()}
                        >
                          {isStageFullscreen ? <Minimize2 className="mr-1.5 h-4 w-4" /> : <Maximize2 className="mr-1.5 h-4 w-4" />}
                          {isStageFullscreen ? "Salir" : "Pantalla completa"}
                        </Button>
                      </div>

                      <div className={`mt-2 grid gap-2 ${getShareThumbColsClass(participantsPageSlice.length, layoutMode)}`}>
                        {participantsPageSlice.map((item) => renderParticipantTile(item, { compact: true }))}
                      </div>
                    </>
                  ) : (
                    <div
                      className="grid h-full min-h-[520px] gap-2 rounded-lg border border-border/60 bg-gradient-to-br from-primary/10 to-background p-2"
                      style={{
                        gridTemplateColumns: `repeat(auto-fit, minmax(${stageTileMinWidth}px, 1fr))`,
                      }}
                    >
                      {participantsPageSlice.map((item) => renderParticipantTile(item, { single: participantsPageSlice.length === 1 }))}
                    </div>
                  )}

                  <div className="mt-2 flex items-center justify-between rounded-md border border-border/50 bg-background/40 px-2.5 py-1.5">
                    <p className="text-xs text-muted-foreground">
                      Pagina {participantPage} de {totalPages} · {participants.length} presentes
                    </p>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setParticipantPage((current) => Math.max(1, current - 1))}
                        disabled={participantPage <= 1}
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setParticipantPage((current) => Math.min(totalPages, current + 1))}
                        disabled={participantPage >= totalPages}
                      >
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              </section>

              {!isMobile && chatCollapsed ? (
                <aside className="w-12 shrink-0">
                  <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-border/60 bg-card/40 p-1">
                    <Button type="button" variant="outline" size="sm" className="h-9 w-9 p-0" onClick={() => setChatCollapsed(false)}>
                      <MessageSquare className="h-4 w-4" />
                    </Button>
                  </div>
                </aside>
              ) : !isMobile ? (
                <aside className="w-[360px] shrink-0">
                  <div className="flex h-full min-h-[600px] flex-col rounded-2xl border border-border/60 bg-card/40 p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <h2 className="text-sm font-semibold text-foreground">Chat de sala</h2>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0"
                        aria-label="Ocultar chat"
                        onClick={() => setChatCollapsed(true)}
                      >
                        <MessageSquareOff className="h-4 w-4" />
                      </Button>
                    </div>

                    <div className="mb-3 flex-1 space-y-2 overflow-y-auto rounded border border-border/60 bg-background/60 p-3">
                      {messages.map((message) => (
                        <div key={message.id} className="rounded border border-border/40 bg-card/50 px-2 py-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-medium text-foreground">{message.authorName}</p>
                            <p className="text-[11px] text-muted-foreground">{formatClock(message.createdAt)}</p>
                          </div>
                          <p className="text-xs text-muted-foreground">{message.body}</p>
                        </div>
                      ))}
                    </div>

                    <form className="flex gap-2" onSubmit={onSendChat}>
                      <Input
                        name="chat"
                        placeholder="Escribe tu mensaje..."
                      />
                      <Button type="submit"><Play className="mr-1.5 h-4 w-4" />Enviar</Button>
                    </form>

                    <div className="mt-3 rounded border border-border/60 bg-background/55 p-2">
                      {voiceRequestParticipants.length > 0 ? (
                        <>
                          <p className="mb-1 text-xs font-semibold text-foreground">Solicitudes de voz</p>
                          <div className="mb-2 max-h-[90px] space-y-1 overflow-y-auto">
                            {voiceRequestParticipants.map((item) => (
                              <div key={`voice-request-${item.userId}`} className="flex items-center justify-between rounded border border-amber-400/40 bg-amber-400/10 px-2 py-1 text-[11px]">
                                <span className="truncate text-foreground">@{item.username}</span>
                                <span className="text-amber-300">Pide voz</span>
                              </div>
                            ))}
                          </div>
                        </>
                      ) : null}
                      <p className="mb-1 text-xs font-semibold text-foreground">Presentes</p>
                      <div className="max-h-[140px] space-y-1 overflow-y-auto">
                        {participants.map((item) => (
                          <div key={`chat-presence-${item.userId}`} className="flex items-center justify-between rounded border border-border/40 px-2 py-1 text-[11px]">
                            <span className="truncate text-foreground">@{item.username}</span>
                            <span className="text-muted-foreground">{item.voiceRequested ? "Pide voz" : item.shareOn ? "Share" : "Live"}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </aside>
              ) : null}

              {isMobile && mobileChatOpen ? (
                <div className="fixed inset-0 z-50 bg-black/55 p-3">
                  <div className="mx-auto flex h-full max-w-xl flex-col rounded-2xl border border-border/60 bg-card p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <h2 className="text-sm font-semibold text-foreground">Chat de sala</h2>
                      <Button type="button" variant="ghost" size="sm" onClick={() => setMobileChatOpen(false)}>
                        <X className="mr-1 h-4 w-4" /> Cerrar
                      </Button>
                    </div>

                    <div className="mb-3 flex-1 space-y-2 overflow-y-auto rounded border border-border/60 bg-background/60 p-3">
                      {messages.map((message) => (
                        <div key={`mobile-chat-${message.id}`} className="rounded border border-border/40 bg-card/50 px-2 py-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-medium text-foreground">{message.authorName}</p>
                            <p className="text-[11px] text-muted-foreground">{formatClock(message.createdAt)}</p>
                          </div>
                          <p className="text-xs text-muted-foreground">{message.body}</p>
                        </div>
                      ))}
                    </div>

                    <form className="flex gap-2" onSubmit={onSendChat}>
                      <Input
                        name="chat"
                        placeholder="Escribe tu mensaje..."
                      />
                      <Button type="submit"><Play className="mr-1.5 h-4 w-4" />Enviar</Button>
                    </form>
                  </div>
                </div>
              ) : null}
            </div>
          </>
        )}
      </main>
    </div>
  );
};

export default LiveMentoring;
