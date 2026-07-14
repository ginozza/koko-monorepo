import { useCallback, useEffect, useState } from "react";

const API_URL = "/api";

type PollStatus = "open" | "resolved" | "cancelled";

export type SessionPollOption = {
  optionId: string;
  pollId: string;
  scheduledAt: string;
  createdAt: string;
  voteCount?: number;
  weightedSum?: number;
};

export type SessionPoll = {
  pollId: string;
  sessionId: string;
  monitorId: string;
  status: PollStatus;
  options: SessionPollOption[];
  totalVotes: number;
  userVote?: string | null;
  createdAt: string;
  resolvedAt?: string | null;
};

export function useSessionPoll(sessionId: string) {
  const [poll, setPoll] = useState<SessionPoll | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchPoll = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/sessions/${sessionId}/poll`, { credentials: "include" });
      if (res.ok) {
        setPoll(await res.json());
        setError("");
      } else if (res.status === 404) {
        setPoll(null);
        setError("");
      } else {
        const data = await res.json().catch(() => ({}));
        setError((data as { error?: string }).error || "Error al cargar la encuesta");
      }
    } catch {
      setPoll(null);
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  useEffect(() => { fetchPoll(); }, [fetchPoll]);

  const castVote = useCallback(async (optionId: string) => {
    const res = await fetch(`${API_URL}/sessions/${sessionId}/poll/vote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ optionId }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error((data as { error?: string }).error || "Error al votar");
    }
    await fetchPoll();
  }, [sessionId, fetchPoll]);

  return { poll, loading, error, fetchPoll, castVote };
}
