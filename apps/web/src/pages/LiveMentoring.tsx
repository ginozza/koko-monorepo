import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  LocalParticipant,
  Participant,
  Room,
  RoomEvent,
  Track,
} from "livekit-client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Circle,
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
  Square,
  Video,
  Users,
  X,
} from "lucide-react";
import MonitorHeader from "@/components/layout/MonitorHeader";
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

type LiveKitTokenResponse = {
  token: string;
  url: string;
};

type LiveRoomRecording = {
  id: string;
  roomId: string;
  startedBy: string;
  storageProvider: string;
  assetPath: string;
  playbackUrl: string;
  status: "recording" | "ready";
  startedAt: string;
  endedAt?: string;
  durationSeconds: number;
};

type ParticipantMetadata = {
  userId?: string;
  name?: string;
  username?: string;
  avatarPreset?: number;
  role?: string;
  voiceRequested?: boolean;
};

type ChatPayload = {
  type: "chat_message";
  id: string;
  body: string;
  createdAt: string;
};

const API_URL = (import.meta.env.VITE_API_URL?.trim() || "http://localhost:8080").replace("://localhost:", `://${window.location.hostname}:`).replace("://127.0.0.1:", `://${window.location.hostname}:`);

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

const parseParticipantMetadata = (raw: string | undefined): ParticipantMetadata => {
  if (!raw || raw.trim() === "") {
    return {};
  }
  try {
    return JSON.parse(raw) as ParticipantMetadata;
  } catch {
    return {};
  }
};

const toMediaStream = (participant: Participant | undefined, source: Track.Source) => {
  if (!participant) {
    return null;
  }
  const publication = participant.getTrackPublication(source);
  const mediaTrack = (publication?.track as { mediaStreamTrack?: MediaStreamTrack } | undefined)?.mediaStreamTrack;
  if (!mediaTrack) {
    return null;
  }
  return new MediaStream([mediaTrack]);
};

const isTrackEnabled = (participant: Participant | undefined, source: Track.Source) => {
  if (!participant) {
    return false;
  }
  const publication = participant.getTrackPublication(source);
  if (!publication) {
    return false;
  }
  if (participant instanceof LocalParticipant) {
    if (source === Track.Source.Microphone) {
      return participant.isMicrophoneEnabled;
    }
    if (source === Track.Source.Camera) {
      return participant.isCameraEnabled;
    }
    if (source === Track.Source.ScreenShare) {
      return participant.isScreenShareEnabled;
    }
  }
  return Boolean(publication.track) && !publication.isMuted;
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
  const [voiceRequested, setVoiceRequested] = useState(false);

  const [cameraError, setCameraError] = useState("");
  const [shareError, setShareError] = useState("");
  const [connectionError, setConnectionError] = useState("");

  const [chatCollapsed, setChatCollapsed] = useState(false);
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const [isStageFullscreen, setIsStageFullscreen] = useState(false);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [participants, setParticipants] = useState<LiveParticipant[]>([]);
  const [socketConnected, setSocketConnected] = useState(false);
  const [reconnectAttempt, setReconnectAttempt] = useState(0);
  const [participantPage, setParticipantPage] = useState(1);
  const [roomRecordings, setRoomRecordings] = useState<LiveRoomRecording[]>([]);
  const [recordingsLoading, setRecordingsLoading] = useState(false);
  const [recordingActionBusy, setRecordingActionBusy] = useState(false);
  const [recordingError, setRecordingError] = useState("");

  const selectedRoomID = searchParams.get("room")?.trim() || "";

  const roomRef = useRef<Room | null>(null);
  const participantMapRef = useRef<Map<string, Participant>>(new Map());
  const messageIDSetRef = useRef<Set<string>>(new Set());

  const selfVideoRef = useRef<HTMLVideoElement | null>(null);
  const selfShareVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteShareVideoRef = useRef<HTMLVideoElement | null>(null);
  const shareStageRef = useRef<HTMLDivElement | null>(null);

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

  const syncParticipantsFromRoom = useCallback(() => {
    const room = roomRef.current;
    const currentUser = user;
    if (!room || !currentUser) {
      setParticipants([]);
      return;
    }

    const now = new Date().toISOString();
    const participantMap = new Map<string, Participant>();

    const collect = (participant: Participant) => {
      participantMap.set(participant.identity, participant);
      const meta = parseParticipantMetadata(participant.metadata);

      const username = (meta.username || participant.identity || "guest").trim();
      const displayName = (meta.name || participant.name || username).trim();
      const role = (meta.role || "user").trim();

      return {
        userId: meta.userId?.trim() || participant.identity,
        name: displayName || username,
        username,
        avatarPreset: Number(meta.avatarPreset || 0),
        role,
        micOn: isTrackEnabled(participant, Track.Source.Microphone),
        camOn: isTrackEnabled(participant, Track.Source.Camera),
        shareOn: isTrackEnabled(participant, Track.Source.ScreenShare),
        voiceRequested: Boolean(meta.voiceRequested),
        joinedAt: now,
        lastSeenAt: now,
      } as LiveParticipant;
    };

    const mapped = [collect(room.localParticipant), ...Array.from(room.remoteParticipants.values()).map(collect)];

    mapped.sort((a, b) => {
      if (a.userId === currentUser.id) {
        return -1;
      }
      if (b.userId === currentUser.id) {
        return 1;
      }
      return a.name.localeCompare(b.name);
    });

    participantMapRef.current = participantMap;
    setParticipants(mapped);

    const self = mapped.find((item) => item.userId === currentUser.id);
    if (self) {
      setMicOn(self.micOn);
      setCamOn(self.camOn);
      setShareOn(self.shareOn);
      setVoiceRequested(self.voiceRequested);
    }
  }, [user]);

  const attachStream = useCallback((node: HTMLVideoElement | null, participantID: string, source: Track.Source) => {
    if (!node) {
      return;
    }
    const participant = participantMapRef.current.get(participantID);
    const stream = toMediaStream(participant, source);
    node.srcObject = stream;
    if (stream) {
      void node.play().catch(() => {
        // Ignore autoplay restrictions; user interaction typically unlocks playback.
      });
    }
  }, []);

  const updateLocalMetadata = useCallback(async (nextVoiceRequested: boolean) => {
    const room = roomRef.current;
    if (!room || !user) {
      return;
    }

    const payload: ParticipantMetadata = {
      userId: user.id,
      name: user.name,
      username: user.username,
      avatarPreset: user.avatarPreset || 0,
      role: user.role,
      voiceRequested: nextVoiceRequested,
    };

    await room.localParticipant.setMetadata(JSON.stringify(payload));
  }, [user]);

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

  const loadRoomRecordings = useCallback(async () => {
    if (!selectedRoomID || !user) {
      setRoomRecordings([]);
      return;
    }

    setRecordingsLoading(true);
    try {
      const response = await fetch(`${API_URL}/live/rooms/${selectedRoomID}/recordings`, {
        method: "GET",
        credentials: "include",
      });

      if (!response.ok) {
        setRoomRecordings([]);
        return;
      }

      const payload = (await response.json()) as LiveRoomRecording[];
      setRoomRecordings(payload || []);
    } catch {
      setRoomRecordings([]);
    } finally {
      setRecordingsLoading(false);
    }
  }, [selectedRoomID, user]);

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

    let cancelled = false;

    const connectRoom = async () => {
      setConnectionError("");
      setSocketConnected(false);
      setReconnectAttempt(0);
      setMessages([]);
      setParticipants([]);
      messageIDSetRef.current.clear();

      try {
        const tokenResponse = await fetch(`${API_URL}/live/rooms/${selectedRoomID}/token`, {
          method: "GET",
          credentials: "include",
        });

        if (!tokenResponse.ok) {
          const payload = (await tokenResponse.json().catch(() => ({ error: "No se pudo obtener token de sala" }))) as {
            error?: string;
          };
          setConnectionError(payload.error || "No se pudo obtener token de sala");
          return;
        }

        const payload = (await tokenResponse.json()) as LiveKitTokenResponse;
        if (!payload.token || !payload.url) {
          setConnectionError("Configuracion de LiveKit invalida.");
          return;
        }

        const room = new Room({
          adaptiveStream: true,
          dynacast: true,
        });
        roomRef.current = room;

        const onParticipantChanged = () => {
          syncParticipantsFromRoom();
        };

        room
          .on(RoomEvent.Connected, () => {
            if (cancelled) {
              return;
            }
            setSocketConnected(true);
            setReconnectAttempt(0);
            setConnectionError("");
            syncParticipantsFromRoom();
          })
          .on(RoomEvent.Reconnecting, () => {
            if (cancelled) {
              return;
            }
            setSocketConnected(false);
            setReconnectAttempt((current) => current + 1);
          })
          .on(RoomEvent.Reconnected, () => {
            if (cancelled) {
              return;
            }
            setSocketConnected(true);
            setReconnectAttempt(0);
            syncParticipantsFromRoom();
          })
          .on(RoomEvent.Disconnected, () => {
            if (cancelled) {
              return;
            }
            setSocketConnected(false);
          })
          .on(RoomEvent.ParticipantConnected, onParticipantChanged)
          .on(RoomEvent.ParticipantDisconnected, onParticipantChanged)
          .on(RoomEvent.ParticipantMetadataChanged, onParticipantChanged)
          .on(RoomEvent.TrackMuted, onParticipantChanged)
          .on(RoomEvent.TrackUnmuted, onParticipantChanged)
          .on(RoomEvent.TrackPublished, onParticipantChanged)
          .on(RoomEvent.TrackUnpublished, onParticipantChanged)
          .on(RoomEvent.LocalTrackPublished, onParticipantChanged)
          .on(RoomEvent.LocalTrackUnpublished, onParticipantChanged)
          .on(RoomEvent.DataReceived, (raw, sender) => {
            let parsed: ChatPayload | null = null;
            try {
              parsed = JSON.parse(new TextDecoder().decode(raw)) as ChatPayload;
            } catch {
              return;
            }

            if (!parsed || parsed.type !== "chat_message" || !parsed.id) {
              return;
            }
            if (messageIDSetRef.current.has(parsed.id)) {
              return;
            }
            messageIDSetRef.current.add(parsed.id);

            const senderMeta = parseParticipantMetadata(sender?.metadata);
            const senderName = (senderMeta.name || sender?.name || senderMeta.username || sender?.identity || "Participante").trim();
            setMessages((current) => [
              ...current,
              {
                id: parsed.id,
                authorName: senderName,
                body: parsed.body,
                createdAt: parsed.createdAt,
              },
            ]);
          });

        await room.connect(payload.url, payload.token);
        await updateLocalMetadata(false);
        syncParticipantsFromRoom();
      } catch {
        if (!cancelled) {
          setConnectionError("No se pudo conectar con LiveKit Cloud.");
          setSocketConnected(false);
        }
      }
    };

    void connectRoom();

    return () => {
      cancelled = true;
      const room = roomRef.current;
      roomRef.current = null;
      if (room) {
        room.disconnect();
      }
      setSocketConnected(false);
      setReconnectAttempt(0);
      participantMapRef.current.clear();
    };
  }, [loadingSession, selectedRoomID, syncParticipantsFromRoom, updateLocalMetadata, user]);

  useEffect(() => {
    if (loadingSession || !user || !selectedRoomID) {
      setRoomRecordings([]);
      return;
    }

    void loadRoomRecordings();
    const handle = window.setInterval(() => {
      void loadRoomRecordings();
    }, 15000);

    return () => {
      window.clearInterval(handle);
    };
  }, [loadRoomRecordings, loadingSession, selectedRoomID, user]);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsStageFullscreen(Boolean(document.fullscreenElement));
    };

    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", onFullscreenChange);
    };
  }, []);

  useEffect(() => {
    if (!selfVideoRef.current || !user) {
      return;
    }
    attachStream(selfVideoRef.current, user.id, Track.Source.Camera);
  }, [attachStream, camOn, participants, user]);

  useEffect(() => {
    if (!selfShareVideoRef.current || !user) {
      return;
    }
    attachStream(selfShareVideoRef.current, user.id, Track.Source.ScreenShare);
  }, [attachStream, participants, shareOn, user]);

  const remoteSharingParticipant = useMemo(() => {
    if (!user) {
      return undefined;
    }
    return participants.find((item) => item.shareOn && item.userId !== user.id);
  }, [participants, user]);

  useEffect(() => {
    if (!remoteShareVideoRef.current || !remoteSharingParticipant) {
      if (remoteShareVideoRef.current) {
        remoteShareVideoRef.current.srcObject = null;
      }
      return;
    }
    attachStream(remoteShareVideoRef.current, remoteSharingParticipant.userId, Track.Source.ScreenShare);
  }, [attachStream, remoteSharingParticipant]);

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
        // Ignore fullscreen API failures.
      });
    }

    const room = roomRef.current;
    roomRef.current = null;
    if (room) {
      room.disconnect();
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
    setMicOn(false);
    setCamOn(false);
    setShareOn(false);
    setVoiceRequested(false);
    setCameraError("");
    setShareError("");
    setConnectionError("");
    setRecordingError("");
    setRoomRecordings([]);
    participantMapRef.current.clear();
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
      // Ignore fullscreen API failures.
    }
  }, []);

  const canUseCamera = user?.role === "admin" || user?.role === "instructor";
  const canShareScreen = user?.role === "admin" || user?.role === "instructor";
  const canRequestVoice = user?.role === "user";
  const isLearnerUser = user?.role === "user";
  const canManageRecording = user?.role === "admin" || user?.role === "instructor";

  const toggleMic = async () => {
    const room = roomRef.current;
    if (!room) {
      return;
    }

    const next = !micOn;
    try {
      await room.localParticipant.setMicrophoneEnabled(next);
      setCameraError("");
      syncParticipantsFromRoom();
    } catch {
      setCameraError("No se pudo actualizar tu microfono.");
    }
  };

  const toggleCamera = async () => {
    if (!canUseCamera) {
      return;
    }

    const room = roomRef.current;
    if (!room) {
      return;
    }

    const next = !camOn;
    try {
      await room.localParticipant.setCameraEnabled(next);
      setCameraError("");
      syncParticipantsFromRoom();
    } catch {
      setCameraError("No se pudo activar la camara local.");
    }
  };

  const toggleShare = async () => {
    if (!canShareScreen) {
      return;
    }

    const room = roomRef.current;
    if (!room) {
      return;
    }

    const next = !shareOn;
    try {
      await room.localParticipant.setScreenShareEnabled(next);
      setShareError("");
      syncParticipantsFromRoom();
    } catch {
      setShareError("No se pudo iniciar la comparticion de pantalla.");
    }
  };

  const toggleVoiceRequest = async () => {
    if (!canRequestVoice) {
      return;
    }

    const room = roomRef.current;
    if (!room) {
      return;
    }

    const next = !voiceRequested;
    try {
      await updateLocalMetadata(next);
      setVoiceRequested(next);
      syncParticipantsFromRoom();
    } catch {
      // Keep UI unchanged when metadata update fails.
    }
  };

  const onSendChat = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const form = event.currentTarget;
    const payload = new FormData(form);
    const content = String(payload.get("chat") || "").trim();
    if (!content) {
      return;
    }

    const room = roomRef.current;
    if (!room || !user) {
      return;
    }

    const chatPayload: ChatPayload = {
      type: "chat_message",
      id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      body: content,
      createdAt: new Date().toISOString(),
    };

    try {
      const encoded = new TextEncoder().encode(JSON.stringify(chatPayload));
      await room.localParticipant.publishData(encoded, { reliable: true });
      messageIDSetRef.current.add(chatPayload.id);
      setMessages((current) => [
        ...current,
        {
          id: chatPayload.id,
          authorName: user.name || user.username || "Tu",
          body: content,
          createdAt: chatPayload.createdAt,
        },
      ]);
    } catch {
      // Ignore transient send issues; user can retry.
    }

    form.reset();
  };

  const activeRecording = roomRecordings.find((item) => item.status === "recording");

  const startRecording = async () => {
    if (!canManageRecording || !selectedRoomID) {
      return;
    }

    setRecordingActionBusy(true);
    setRecordingError("");
    try {
      const response = await fetch(`${API_URL}/live/rooms/${selectedRoomID}/recordings/start`, {
        method: "POST",
        credentials: "include",
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => ({ error: "No se pudo iniciar la grabacion." }))) as { error?: string };
        setRecordingError(payload.error || "No se pudo iniciar la grabacion.");
        return;
      }

      await loadRoomRecordings();
    } catch {
      setRecordingError("No se pudo iniciar la grabacion.");
    } finally {
      setRecordingActionBusy(false);
    }
  };

  const stopRecording = async () => {
    if (!canManageRecording || !selectedRoomID || !activeRecording) {
      return;
    }

    setRecordingActionBusy(true);
    setRecordingError("");
    try {
      const response = await fetch(`${API_URL}/live/rooms/${selectedRoomID}/recordings/${activeRecording.id}/finish`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => ({ error: "No se pudo finalizar la grabacion." }))) as { error?: string };
        setRecordingError(payload.error || "No se pudo finalizar la grabacion.");
        return;
      }

      await loadRoomRecordings();
    } catch {
      setRecordingError("No se pudo finalizar la grabacion.");
    } finally {
      setRecordingActionBusy(false);
    }
  };

  const recordingPlaybackURL = (item: LiveRoomRecording) => {
    const value = (item.playbackUrl || "").trim();
    if (!value) {
      return "";
    }
    if (value.startsWith("http://") || value.startsWith("https://")) {
      return value;
    }
    if (value.startsWith("/")) {
      return `${API_URL}${value}`;
    }
    return `${API_URL}/${value}`;
  };

  const currentRoom = roomCatalog.find((item) => item.roomId === selectedRoomID);
  const roomTitle = currentRoom?.title || selectedRoomTitle || "Monitoria en vivo";
  const roomTopic = currentRoom?.topic || selectedRoomTopic || "Sesion tecnica en vivo";

  const selfParticipant = participants.find((item) => item.userId === user?.id);
  const sharingParticipants = participants.filter((item) => item.shareOn);
  const voiceRequestParticipants = participants.filter((item) => item.voiceRequested);
  const selfIsSharing = Boolean(selfParticipant?.shareOn);
  const hasShareFocus = Boolean(selfParticipant?.shareOn || remoteSharingParticipant);

  const renderParticipantTile = (item: LiveParticipant, options?: { compact?: boolean; single?: boolean }) => {
    const compact = Boolean(options?.compact);
    const singleTilePage = Boolean(options?.single);
    const isSelf = item.userId === user?.id;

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
          {item.camOn ? (
            <video
              ref={(node) => {
                if (!node) {
                  return;
                }
                const targetID = isSelf && user ? user.id : item.userId;
                attachStream(node, targetID, Track.Source.Camera);
              }}
              autoPlay
              playsInline
              muted={isSelf}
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
      {(user?.role === "instructor" || user?.role === "admin")
        ? <MonitorHeader user={user} />
        : <PlatformHeader user={user} />}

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
                {reconnectAttempt > 0 ? <Badge variant="outline">intento {reconnectAttempt}</Badge> : null}
              </div>
            </div>

            {connectionError ? <p className="mb-3 text-xs text-amber-300">{connectionError}</p> : null}
            {recordingError ? <p className="mb-3 text-xs text-amber-300">{recordingError}</p> : null}

            <Card className="mb-4 border-border/60 bg-card/40">
              <CardContent className="space-y-3 pt-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-foreground">Grabaciones de monitoria</p>
                    <p className="text-xs text-muted-foreground">Control de sesion y videos guardados por sala.</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button type="button" variant="outline" onClick={() => void loadRoomRecordings()} disabled={recordingsLoading || recordingActionBusy}>
                      Actualizar
                    </Button>
                    {canManageRecording ? (
                      activeRecording ? (
                        <Button type="button" variant="destructive" onClick={() => void stopRecording()} disabled={recordingActionBusy}>
                          <Square className="mr-1.5 h-4 w-4" /> Finalizar grabacion
                        </Button>
                      ) : (
                        <Button type="button" onClick={() => void startRecording()} disabled={recordingActionBusy}>
                          <Circle className="mr-1.5 h-4 w-4" /> Iniciar grabacion
                        </Button>
                      )
                    ) : null}
                  </div>
                </div>

                {activeRecording ? (
                  <div className="rounded border border-red-400/40 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                    Grabacion activa desde {formatClock(activeRecording.startedAt)}
                  </div>
                ) : null}

                {recordingsLoading ? (
                  <p className="text-xs text-muted-foreground">Cargando grabaciones...</p>
                ) : roomRecordings.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Aun no hay videos guardados en esta sala.</p>
                ) : (
                  <div className="space-y-2">
                    {roomRecordings.map((item) => {
                      const playableURL = recordingPlaybackURL(item);
                      return (
                        <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-border/50 bg-background/50 px-3 py-2">
                          <div className="min-w-[220px] flex-1">
                            <p className="text-xs font-semibold text-foreground">{item.id}</p>
                            <p className="text-[11px] text-muted-foreground">
                              {item.status === "recording" ? "Grabando" : "Listo"} · Inicio {formatRelative(item.startedAt)}
                            </p>
                          </div>
                          {playableURL ? (
                            <a href={playableURL} target="_blank" rel="noreferrer" className="text-xs text-primary underline underline-offset-4">
                              Ver video
                            </a>
                          ) : (
                            <span className="text-xs text-muted-foreground">Procesando</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="mb-4 border-border/60 bg-card/40">
              <CardContent className="flex flex-wrap items-center justify-between gap-2 pt-6">
                <div className="flex flex-wrap items-center gap-2">
                  <Button type="button" variant={micOn ? "default" : "outline"} onClick={() => void toggleMic()}>
                    {micOn ? <Mic className="mr-1.5 h-4 w-4" /> : <MicOff className="mr-1.5 h-4 w-4" />} Audio
                  </Button>
                  {!isLearnerUser ? (
                    <>
                      <Button type="button" variant={camOn ? "default" : "outline"} disabled={!canUseCamera} onClick={() => void toggleCamera()}>
                        {camOn ? <Camera className="mr-1.5 h-4 w-4" /> : <CameraOff className="mr-1.5 h-4 w-4" />} {canUseCamera ? "Camara" : "Camara (solo monitor)"}
                      </Button>
                      <Button type="button" variant={shareOn ? "default" : "outline"} disabled={!canShareScreen} onClick={() => void toggleShare()}>
                        {shareOn ? <ScreenShare className="mr-1.5 h-4 w-4" /> : <ScreenShareOff className="mr-1.5 h-4 w-4" />} {canShareScreen ? "Compartir" : "Compartir (solo monitor)"}
                      </Button>
                    </>
                  ) : null}
                  <Button type="button" variant={voiceRequested ? "default" : "outline"} disabled={!canRequestVoice} onClick={() => void toggleVoiceRequest()}>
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
                        {selfIsSharing && user ? (
                          <video ref={selfShareVideoRef} autoPlay playsInline muted className="h-full w-full object-contain" />
                        ) : remoteSharingParticipant ? (
                          <>
                            <video ref={remoteShareVideoRef} autoPlay playsInline className="h-full w-full object-contain" />
                            <div className="pointer-events-none absolute inset-0 hidden items-center justify-center bg-black/10 sm:flex" />
                          </>
                        ) : null}

                        {remoteSharingParticipant && !selfIsSharing ? (
                          <div className="absolute left-3 top-3 rounded-full bg-black/55 px-3 py-1 text-xs text-white">
                            Pantalla compartida por @{remoteSharingParticipant.username}
                          </div>
                        ) : (
                          <div className="absolute left-3 top-3 rounded-full bg-black/55 px-3 py-1 text-xs text-white">
                            {selfIsSharing ? "Pantalla compartida (Tu)" : "Pantalla compartida"}
                          </div>
                        )}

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
                      <Button type="button" size="sm" variant="outline" onClick={() => setParticipantPage((current) => Math.max(1, current - 1))} disabled={participantPage <= 1}>
                        <ChevronLeft className="h-4 w-4" />
                      </Button>
                      <Button type="button" size="sm" variant="outline" onClick={() => setParticipantPage((current) => Math.min(totalPages, current + 1))} disabled={participantPage >= totalPages}>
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
                      <Button type="button" variant="ghost" size="sm" className="h-8 w-8 p-0" aria-label="Ocultar chat" onClick={() => setChatCollapsed(true)}>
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

                    <form className="flex gap-2" onSubmit={(event) => void onSendChat(event)}>
                      <Input name="chat" placeholder="Escribe tu mensaje..." />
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

                    <form className="flex gap-2" onSubmit={(event) => void onSendChat(event)}>
                      <Input name="chat" placeholder="Escribe tu mensaje..." />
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
