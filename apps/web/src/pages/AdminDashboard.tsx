import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { csrfHeaders } from "@/lib/csrf";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ClipboardList,
  Database,
  FileClock,
  GitPullRequest,
  HandCoins,
  Loader2,
  ShieldAlert,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { GuidedCourse } from "@/hooks/use-catalog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

import { useAuth } from "@/contexts/AuthContext";

const API_URL = "/api";

type MetricsPayload = {
  counts: Record<string, number>;
  averageGlobalXp: number;
  roles?: { admin: number; monitor: number; learner: number };
  plans: { base: number; pro: number; plus: number; free_trial: number };
};

type AdminUser = {
  id: string;
  name: string;
  username: string;
  email: string;
  role: string;
  plan: string;
  isActive?: boolean;
  monitorCourseIds?: string[];
  hoursTaught?: number;
  globalXp: number;
  level: number;
  streak: number;
};

type MonitorPerformance = {
  monitorId: string;
  name: string;
  username: string;
  email: string;
  plan: string;
  hoursTaught: number;
  courseIds: string[];
  courseCount: number;
  studentsInDesignedCourses: number;
  activeRoomParticipations: number;
};

type PaymentEvent = {
  id: string;
  userId: string;
  plan: string;
  amountCop: number;
  status: string;
  createdAt: string;
};

type AuditLog = {
  id: string;
  actorId: string;
  action: string;
  entity: string;
  entityId: string;
  meta?: Record<string, string>;
  createdAt: string;
};

type ReviewTicket = {
  ticketId: string;
  source: string;
  topic: string;
  postId?: string;
  replyId?: string;
  reporter?: string;
  createdAt: string;
  priority?: string;
  needsAction?: boolean;
};

type ReportHistoryItem = {
  id: string;
  reason: string;
  status: "open" | "resolved" | "dismissed";
  createdAt: string;
};

type ProposalTarget = "learning_path" | "guided_course" | "module" | "lesson" | "content" | "xp_config" | "catalog_course";
type ProposalOperation = "create" | "update" | "delete" | "rollout";

type ContentProposal = {
  id: string;
  authorId: string;
  authorName: string;
  target: ProposalTarget;
  operation: ProposalOperation;
  entityId: string;
  title: string;
  summary: string;
  status: "pending" | "approved" | "rejected";
  reviewNote?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  updatedAt: string;
  learningPath?: Record<string, unknown>;
  guidedCourse?: Record<string, unknown>;
  module?: Record<string, unknown>;
  lesson?: Record<string, unknown>;
  content?: Record<string, unknown>;
  xpConfig?: Record<string, unknown>;
};

type AuthRateLimitConfig = {
  windowSeconds: number;
  maxEvents: number;
};

type CatalogVersion = {
  version: number;
  actorId: string;
  createdAt: string;
};

type CatalogState = {
  latestVersion: number;
  publishedVersion: number;
};

type CatalogComparison = {
  baseVersion: number;
  targetVersion: number;
  base: { courseCount: number; classCount: number; activityCount: number };
  target: { courseCount: number; classCount: number; activityCount: number };
  addedCourseIds: string[];
  removedCourseIds: string[];
  modifiedCourseIds: string[];
};

type PendingUserStatusChange = {
  userID: string;
  username: string;
  kind: "status" | "hard-delete";
  isActive?: boolean;
  source: "monitor" | "learner";
};

const formatDate = (value: string) => new Date(value).toLocaleString("es-CO");

const formatCOP = (value: number) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(value || 0);

const statusTone = (status: string) => {
  const normalized = (status || "").toLowerCase();
  if (normalized === "paid" || normalized === "resolved") {
    return "text-emerald-300";
  }
  if (normalized === "pending" || normalized === "open") {
    return "text-amber-300";
  }
  if (normalized === "dismissed") {
    return "text-slate-300";
  }
  return "text-muted-foreground";
};

const proposalTargetLabel: Record<ProposalTarget, string> = {
  learning_path: "Ruta",
  guided_course: "Curso guiado",
  module: "Modulo",
  lesson: "Leccion",
  content: "Actividad",
  xp_config: "Configuracion XP",
  catalog_course: "Curso de Catálogo (Editor LMS)",
};

const proposalOperationLabel: Record<ProposalOperation, string> = {
  create: "Crear",
  update: "Editar",
  delete: "Borrar",
  rollout: "Rollout",
};

const proposalStatusTone = (status: ContentProposal["status"]) => {
  if (status === "approved") {
    return "bg-emerald-500/15 text-emerald-300";
  }
  if (status === "rejected") {
    return "bg-destructive/15 text-destructive";
  }
  return "bg-amber-500/15 text-amber-300";
};

const proposalPayloadLabel = (item: ContentProposal) => {
  switch (item.target) {
    case "learning_path":
      return "Ruta";
    case "guided_course":
      return "Curso guiado";
    case "module":
      return "Modulo";
    case "lesson":
      return "Leccion";
    case "content":
      return "Contenido";
    case "xp_config":
      return "Config XP";
    default:
      return "Detalle";
  }
};

const proposalPayload = (item: ContentProposal): Record<string, unknown> | null => {
  switch (item.target) {
    case "learning_path":
      return item.learningPath || null;
    case "guided_course":
      return item.guidedCourse || null;
    case "module":
      return item.module || null;
    case "lesson":
      return item.lesson || null;
    case "content":
      return item.content || null;
    case "xp_config":
      return item.xpConfig || null;
    default:
      return null;
  }
};

const auditDetail = (item: AuditLog) => {
  if (item.action === "publish_content_catalog_version" || item.action === "rollback_content_catalog_version") {
    const from = item.meta?.previousPublishedVersion || "-";
    const to = item.meta?.newPublishedVersion || "-";
    const reason = item.meta?.reason || "sin razon";
    return `v${from} -> v${to} · ${reason}`;
  }

  if (item.action === "award_course_activity_xp") {
    const xp = item.meta?.xpAwarded || "0";
    return `XP otorgado: ${xp}`;
  }

  return "-";
};

const AdminDashboard = () => {
  const { user, loading } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [guidedCourses, setGuidedCourses] = useState<GuidedCourse[]>([]);

  const [metrics, setMetrics] = useState<MetricsPayload | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [payments, setPayments] = useState<PaymentEvent[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [reviewQueue, setReviewQueue] = useState<ReviewTicket[]>([]);
  const [reportHistory, setReportHistory] = useState<ReportHistoryItem[]>([]);
  const [proposals, setProposals] = useState<ContentProposal[]>([]);
  const [catalogVersions, setCatalogVersions] = useState<CatalogVersion[]>([]);
  const [catalogState, setCatalogState] = useState<CatalogState | null>(null);
  const [monitors, setMonitors] = useState<AdminUser[]>([]);
  const [monitorMetrics, setMonitorMetrics] = useState<MonitorPerformance[]>([]);
  const [authRateLimit, setAuthRateLimit] = useState<AuthRateLimitConfig>({
    windowSeconds: 300,
    maxEvents: 20,
  });

  const [monitorName, setMonitorName] = useState("");
  const [monitorUsername, setMonitorUsername] = useState("");
  const [monitorEmail, setMonitorEmail] = useState("");
  const [monitorPassword, setMonitorPassword] = useState("");
  const [monitorUniversity, setMonitorUniversity] = useState("");
  const [monitorCourseIDs, setMonitorCourseIDs] = useState<string[]>([]);
  const [monitorSaving, setMonitorSaving] = useState(false);
  const [monitorFeedback, setMonitorFeedback] = useState("");
  const [monitorCoursesByID, setMonitorCoursesByID] = useState<Record<string, string>>({});
  const [monitorUpdateBusyByID, setMonitorUpdateBusyByID] = useState<Record<string, boolean>>({});
  const [monitorDeleteBusyByID, setMonitorDeleteBusyByID] = useState<Record<string, boolean>>({});
  const [userStatusBusyByID, setUserStatusBusyByID] = useState<Record<string, boolean>>({});
  const [userDeleteBusyByID, setUserDeleteBusyByID] = useState<Record<string, boolean>>({});
  const [pendingUserStatusChange, setPendingUserStatusChange] = useState<PendingUserStatusChange | null>(null);

  const [incidentError, setIncidentError] = useState("");
  const [ticketActionByID, setTicketActionByID] = useState<Record<string, boolean>>({});
  const [proposalActionByID, setProposalActionByID] = useState<Record<string, boolean>>({});
  const [proposalReviewNoteByID, setProposalReviewNoteByID] = useState<Record<string, string>>({});
  const [expandedProposalByID, setExpandedProposalByID] = useState<Record<string, boolean>>({});
  const [proposalStatusFilter, setProposalStatusFilter] = useState<"all" | "pending" | "approved" | "rejected">("pending");
  const [proposalError, setProposalError] = useState("");
  const [catalogDiffError, setCatalogDiffError] = useState("");
  const [catalogDiffLoading, setCatalogDiffLoading] = useState(false);
  const [catalogActionLoading, setCatalogActionLoading] = useState(false);
  const [catalogActionFeedback, setCatalogActionFeedback] = useState("");
  const [catalogActionReason, setCatalogActionReason] = useState("");
  const [catalogActionConfirm, setCatalogActionConfirm] = useState("");
  const [catalogComparison, setCatalogComparison] = useState<CatalogComparison | null>(null);
  const [selectedBaseVersion, setSelectedBaseVersion] = useState<number | null>(null);
  const [selectedTargetVersion, setSelectedTargetVersion] = useState<number | null>(null);
  const [rateLimitSaving, setRateLimitSaving] = useState(false);
  const [rateLimitFeedback, setRateLimitFeedback] = useState("");

  const refreshAdminData = useCallback(async () => {
    setRefreshing(true);
    try {
      const [
        metricsResponse,
        usersResponse,
        monitorsResponse,
        monitorMetricsResponse,
        paymentsResponse,
        logsResponse,
        queueResponse,
        historyResponse,
        proposalsResponse,
        catalogVersionsResponse,
        catalogStateResponse,
        rateLimitResponse,
      ] = await Promise.all([
        fetch(`${API_URL}/admin/metrics`, { method: "GET", credentials: "include" }),
        fetch(`${API_URL}/admin/users`, { method: "GET", credentials: "include" }),
        fetch(`${API_URL}/admin/monitors`, { method: "GET", credentials: "include" }),
        fetch(`${API_URL}/admin/monitors/metrics`, { method: "GET", credentials: "include" }),
        fetch(`${API_URL}/admin/payments`, { method: "GET", credentials: "include" }),
        fetch(`${API_URL}/admin/audit-logs`, { method: "GET", credentials: "include" }),
        fetch(`${API_URL}/instructor/reviews?page=1&pageSize=8`, { method: "GET", credentials: "include" }),
        fetch(`${API_URL}/instructor/reports/history?status=all&days=30&page=1&pageSize=8`, { method: "GET", credentials: "include" }),
        fetch(`${API_URL}/admin/proposals?status=all`, { method: "GET", credentials: "include" }),
        fetch(`${API_URL}/admin/content/catalog/versions?limit=30`, { method: "GET", credentials: "include" }),
        fetch(`${API_URL}/admin/content/catalog/state`, { method: "GET", credentials: "include" }),
        fetch(`${API_URL}/admin/rate-limit/auth`, { method: "GET", credentials: "include" }),
      ]);

      if (metricsResponse.ok) {
        setMetrics((await metricsResponse.json()) as MetricsPayload);
      }
      if (usersResponse.ok) {
        setUsers(((await usersResponse.json()) as AdminUser[]) || []);
      }
      if (monitorsResponse.ok) {
        setMonitors(((await monitorsResponse.json()) as AdminUser[]) || []);
      }
      if (monitorMetricsResponse.ok) {
        setMonitorMetrics(((await monitorMetricsResponse.json()) as MonitorPerformance[]) || []);
      }
      if (paymentsResponse.ok) {
        setPayments(((await paymentsResponse.json()) as PaymentEvent[]) || []);
      }
      if (logsResponse.ok) {
        setAuditLogs(((await logsResponse.json()) as AuditLog[]) || []);
      }
      if (queueResponse.ok) {
        setReviewQueue(((await queueResponse.json()) as ReviewTicket[]) || []);
      }
      if (historyResponse.ok) {
        setReportHistory(((await historyResponse.json()) as ReportHistoryItem[]) || []);
      }
      if (proposalsResponse.ok) {
        setProposals(((await proposalsResponse.json()) as ContentProposal[]) || []);
      }
      if (catalogVersionsResponse.ok) {
        setCatalogVersions(((await catalogVersionsResponse.json()) as CatalogVersion[]) || []);
      }
      if (catalogStateResponse.ok) {
        setCatalogState((await catalogStateResponse.json()) as CatalogState);
      }
      if (rateLimitResponse.ok) {
        setAuthRateLimit((await rateLimitResponse.json()) as AuthRateLimitConfig);
      }
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (catalogVersions.length === 0) {
      setSelectedBaseVersion(null);
      setSelectedTargetVersion(null);
      setCatalogComparison(null);
      return;
    }

    if (!selectedTargetVersion) {
      setSelectedTargetVersion(catalogVersions[0].version);
    }

    if (!selectedBaseVersion) {
      const fallback = catalogVersions[1]?.version || catalogVersions[0].version;
      setSelectedBaseVersion(fallback);
    }
  }, [catalogVersions, selectedBaseVersion, selectedTargetVersion]);

  const loadCatalogComparison = useCallback(async () => {
    if (!selectedBaseVersion || !selectedTargetVersion) {
      return;
    }

    setCatalogDiffError("");
    setCatalogDiffLoading(true);
    try {
      const response = await fetch(`${API_URL}/admin/content/catalog/compare?base=${selectedBaseVersion}&target=${selectedTargetVersion}`, {
        method: "GET",
        credentials: "include",
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        setCatalogDiffError(payload.error || "No fue posible comparar versiones del catalogo.");
        return;
      }

      setCatalogComparison((await response.json()) as CatalogComparison);
    } finally {
      setCatalogDiffLoading(false);
    }
  }, [selectedBaseVersion, selectedTargetVersion]);

  const applyCatalogVersionAction = useCallback(async (endpoint: "publish" | "rollback", version: number, successMessage: string) => {
    setCatalogDiffError("");
    setCatalogActionFeedback("");

    const trimmedReason = catalogActionReason.trim();
    if (trimmedReason.length < 12) {
      setCatalogDiffError("Incluye una razon operativa de al menos 12 caracteres.");
      return;
    }

    const requiredConfirm = endpoint === "publish" ? "PUBLICAR" : "ROLLBACK";
    if (catalogActionConfirm.trim().toUpperCase() !== requiredConfirm) {
      setCatalogDiffError(`Confirma la accion escribiendo exactamente ${requiredConfirm}.`);
      return;
    }

    setCatalogActionLoading(true);
    try {
      const response = await fetch(`${API_URL}/admin/content/catalog/${endpoint}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          version,
          expectedPublishedVersion: catalogState?.publishedVersion || 0,
          reason: trimmedReason,
          confirm: requiredConfirm,
        }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        setCatalogDiffError(payload.error || "No fue posible actualizar el estado publicado del catalogo.");
        return;
      }

      setCatalogActionFeedback(successMessage);
      setCatalogActionReason("");
      setCatalogActionConfirm("");
      await refreshAdminData();
    } finally {
      setCatalogActionLoading(false);
    }
  }, [catalogActionConfirm, catalogActionReason, catalogState?.publishedVersion, refreshAdminData]);

  const onPublishTargetVersion = async () => {
    if (!selectedTargetVersion) {
      setCatalogDiffError("Selecciona una version objetivo para publicar.");
      return;
    }
    await applyCatalogVersionAction("publish", selectedTargetVersion, `Version v${selectedTargetVersion} publicada correctamente.`);
  };

  const onRollbackBaseVersion = async () => {
    if (!selectedBaseVersion) {
      setCatalogDiffError("Selecciona una version base para ejecutar rollback.");
      return;
    }
    await applyCatalogVersionAction("rollback", selectedBaseVersion, `Rollback aplicado hacia v${selectedBaseVersion}.`);
  };

  useEffect(() => {
    setMonitorCoursesByID((current) => {
      const next: Record<string, string> = { ...current };
      monitors.forEach((item) => {
        if (next[item.id] !== undefined) {
          return;
        }
        next[item.id] = (item.monitorCourseIds || []).join(", ");
      });
      return next;
    });
  }, [monitors]);

  useEffect(() => {
    if (user?.role === "admin") {
      refreshAdminData();
    }
  }, [user, refreshAdminData]);

  useEffect(() => {
    const loadGuidedCourses = async () => {
      try {
        const response = await fetch(`${API_URL}/guided-courses`, {
          method: "GET",
          credentials: "include",
        });

        if (!response.ok) {
          return;
        }

        const payload = (await response.json()) as Array<{ id: string; title: string; requiresPlan: string }>;
        setGuidedCourses(payload);
      } catch {
        // Leave the options empty if the backend is unavailable.
      }
    };

    void loadGuidedCourses();
  }, []);

  const onReviewTicket = async (ticketID: string, decision: "resolve" | "dismiss") => {
    setIncidentError("");
    setTicketActionByID((current) => ({ ...current, [ticketID]: true }));
    try {
      const endpoint = decision === "resolve" ? "resolve" : "dismiss";
      const response = await fetch(`${API_URL}/instructor/reports/${ticketID}/${endpoint}`, {
        method: "POST",
        credentials: "include",
      });

      if (!response.ok) {
        setIncidentError("No fue posible actualizar el reporte seleccionado.");
        return;
      }

      await refreshAdminData();
    } finally {
      setTicketActionByID((current) => ({ ...current, [ticketID]: false }));
    }
  };

  const onReviewProposal = async (proposalID: string, decision: "approve" | "reject") => {
    setProposalError("");
    setProposalActionByID((current) => ({ ...current, [proposalID]: true }));
    try {
      const response = await fetch(`${API_URL}/admin/proposals/${proposalID}/${decision}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ note: proposalReviewNoteByID[proposalID] || "" }),
      });

      if (!response.ok) {
        setProposalError("No fue posible actualizar la solicitud LMS seleccionada.");
        return;
      }

      await refreshAdminData();
    } finally {
      setProposalActionByID((current) => ({ ...current, [proposalID]: false }));
    }
  };

  const onSaveRateLimit = async () => {
    setRateLimitFeedback("");
    setRateLimitSaving(true);
    try {
      const response = await fetch(`${API_URL}/admin/rate-limit/auth`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          windowSeconds: Number(authRateLimit.windowSeconds),
          maxEvents: Number(authRateLimit.maxEvents),
        }),
      });

      if (!response.ok) {
        setRateLimitFeedback("No fue posible guardar la configuracion de rate limiting.");
        return;
      }

      const payload = (await response.json()) as AuthRateLimitConfig;
      setAuthRateLimit(payload);
      setRateLimitFeedback("Configuracion de rate limiting actualizada.");
    } finally {
      setRateLimitSaving(false);
    }
  };

  const monitorCourseOptions = useMemo(
    () =>
      guidedCourses.map((item) => ({
        id: item.id,
        label: `${item.title} (${item.requiresPlan})`,
      })),
    [guidedCourses],
  );

  const toggleMonitorCourseID = (courseID: string) => {
    setMonitorCourseIDs((current) => {
      if (current.includes(courseID)) {
        return current.filter((item) => item !== courseID);
      }
      return [...current, courseID];
    });
  };

  const parseCourseIDs = (raw: string) =>
    raw
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

  const onCreateMonitor = async () => {
    setMonitorFeedback("");
    setMonitorSaving(true);
    try {
      const response = await fetch(`${API_URL}/admin/monitors`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          name: monitorName,
          username: monitorUsername,
          email: monitorEmail,
          password: monitorPassword,
          university: monitorUniversity,
          courseIds: monitorCourseIDs,
          links: [],
        }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        setMonitorFeedback(payload.error || "No fue posible crear la cuenta monitor.");
        return;
      }

      setMonitorName("");
      setMonitorUsername("");
      setMonitorEmail("");
      setMonitorPassword("");
      setMonitorUniversity("");
      setMonitorCourseIDs([]);
      setMonitorFeedback("Cuenta monitor creada correctamente.");
      await refreshAdminData();
    } finally {
      setMonitorSaving(false);
    }
  };

  const onUpdateMonitor = async (monitorID: string) => {
    setMonitorFeedback("");
    setMonitorUpdateBusyByID((current) => ({ ...current, [monitorID]: true }));
    try {
      const response = await fetch(`${API_URL}/admin/monitors/${monitorID}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          courseIds: parseCourseIDs(monitorCoursesByID[monitorID] || ""),
        }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        setMonitorFeedback(payload.error || "No fue posible actualizar monitor.");
        return;
      }

      setMonitorFeedback("Cuenta monitor actualizada.");
      await refreshAdminData();
    } finally {
      setMonitorUpdateBusyByID((current) => ({ ...current, [monitorID]: false }));
    }
  };

  const onDeleteMonitor = (monitorID: string, username: string) => {
    setPendingUserStatusChange({ userID: monitorID, username, kind: "status", isActive: false, source: "monitor" });
  };

  const onSetUserStatus = (userID: string, username: string, isActive: boolean) => {
    setPendingUserStatusChange({ userID, username, kind: "status", isActive, source: "learner" });
  };

  const onHardDeleteUser = (userID: string, username: string, source: "monitor" | "learner") => {
    setPendingUserStatusChange({ userID, username, kind: "hard-delete", source });
  };

  const onConfirmUserStatusChange = async () => {
    if (!pendingUserStatusChange) {
      return;
    }

    const { userID, username, isActive, source, kind } = pendingUserStatusChange;
    const action = isActive ? "reactivar" : "desactivar";
    setPendingUserStatusChange(null);
    if (source === "monitor" && kind === "status") {
      setMonitorDeleteBusyByID((current) => ({ ...current, [userID]: true }));
    }
    if (kind === "status") {
      setUserStatusBusyByID((current) => ({ ...current, [userID]: true }));
    } else {
      setUserDeleteBusyByID((current) => ({ ...current, [userID]: true }));
    }

    try {
      const response = kind === "status"
        ? await fetch(`${API_URL}/admin/users/${userID}/status`, {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json", ...csrfHeaders() },
          body: JSON.stringify({ isActive }),
        })
        : await fetch(`${API_URL}/admin/users/${userID}`, {
          method: "DELETE",
          credentials: "include",
        });

      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        setMonitorFeedback(payload.error || (kind === "status" ? `No fue posible ${action} la cuenta.` : "No fue posible borrar la cuenta permanentemente."));
        return;
      }

      if (kind === "status") {
        setMonitorFeedback(`Cuenta @${username} ${isActive ? "reactivada" : "desactivada"}.`);
      } else {
        setMonitorFeedback(`Cuenta @${username} eliminada permanentemente.`);
      }
      await refreshAdminData();
    } finally {
      if (source === "monitor" && kind === "status") {
        setMonitorDeleteBusyByID((current) => ({ ...current, [userID]: false }));
      }
      if (kind === "status") {
        setUserStatusBusyByID((current) => ({ ...current, [userID]: false }));
      } else {
        setUserDeleteBusyByID((current) => ({ ...current, [userID]: false }));
      }
    }
  };

  const usersByID = useMemo(
    () => users.reduce<Record<string, AdminUser>>((acc, item) => {
      acc[item.id] = item;
      return acc;
    }, {}),
    [users],
  );

  const reportTickets = useMemo(
    () => reviewQueue.filter((item) => item.source === "community-report"),
    [reviewQueue],
  );

  const pendingPayments = useMemo(
    () => payments.filter((item) => item.status.toLowerCase() !== "paid").length,
    [payments],
  );

  const learners = useMemo(
    () => users.filter((item) => item.role === "user").sort((a, b) => (a.username || "").localeCompare(b.username || "")),
    [users],
  );

  const recentClientErrors = useMemo(
    () => auditLogs.filter((item) => item.action === "client_error").slice(0, 8),
    [auditLogs],
  );
  const pendingProposals = useMemo(
    () => proposals.filter((item) => item.status === "pending").length,
    [proposals],
  );
  const approvedProposals = useMemo(
    () => proposals.filter((item) => item.status === "approved").length,
    [proposals],
  );
  const rejectedProposals = useMemo(
    () => proposals.filter((item) => item.status === "rejected").length,
    [proposals],
  );
  const visibleProposals = useMemo(() => {
    const filtered = proposalStatusFilter === "all"
      ? proposals
      : proposals.filter((item) => item.status === proposalStatusFilter);
    return filtered.slice(0, 14);
  }, [proposals, proposalStatusFilter]);

  return (
    <div className="bn-page">
      <main className="bn-container py-8 md:py-10">
        <section className="bn-hero-block mb-8 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <div>
            <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-primary/15 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              <ShieldAlert className="h-3.5 w-3.5" /> Centro de operaciones
            </p>
            <h1 className="text-3xl font-bold leading-tight md:text-5xl">
              Dashboard Admin
            </h1>
            <p className="mt-2 text-sm text-muted-foreground md:text-base">
              Monitorea incidentes, auditoria, pagos y estado academico desde una sola vista operativa.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Button asChild>
                <Link to="/community">Moderar comunidad</Link>
              </Button>
              <Button asChild variant="secondary">
                <Link to="/live/monitorias">Abrir monitorias</Link>
              </Button>
              <Button type="button" variant="outline" onClick={() => void refreshAdminData()} disabled={refreshing}>
                {refreshing ? "Actualizando..." : "Refrescar datos"}
              </Button>
            </div>
          </div>

          <aside className="rounded-2xl border border-border/35 bg-background/40 p-5">
            <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Admin activo</p>
            <p className="mt-1 text-lg font-semibold text-foreground">@{user?.username || "admin"}</p>
            <div className="mt-4 space-y-2 text-sm">
              <p className="inline-flex items-center gap-2 text-primary">
                <AlertTriangle className="h-4 w-4" /> {reportTickets.length} reportes abiertos
              </p>
              <p className="inline-flex items-center gap-2 text-foreground">
                <HandCoins className="h-4 w-4 text-primary" /> {pendingPayments} pagos en seguimiento
              </p>
              <p className="inline-flex items-center gap-2 text-foreground">
                <GitPullRequest className="h-4 w-4 text-primary" /> {pendingProposals} solicitudes LMS pendientes
              </p>
              <p className="inline-flex items-center gap-2 text-muted-foreground">
                <FileClock className="h-4 w-4 text-primary" /> {recentClientErrors.length} errores cliente recientes
              </p>
            </div>
          </aside>
        </section>

        {loading ? (
          <AdminDashboardSkeleton />
        ) : (
          <section className="grid gap-5 lg:grid-cols-12">
            <article className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-3">
              <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Usuarios</p>
              <p className="mt-1 text-3xl font-bold text-foreground">{metrics?.counts?.users || users.length}</p>
            </article>

            <article className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-3">
              <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Reportes</p>
              <p className="mt-1 text-3xl font-bold text-foreground">{reportTickets.length}</p>
            </article>

            <article className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-3">
              <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Monitores activos</p>
              <p className="mt-1 text-3xl font-bold text-foreground">{metrics?.roles?.monitor || monitors.length}</p>
            </article>

            <article className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-3">
              <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Pagos pendientes</p>
              <p className="mt-1 text-3xl font-bold text-foreground">{pendingPayments}</p>
            </article>

            <article className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-3">
              <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Promedio XP</p>
              <p className="mt-1 text-3xl font-bold text-foreground">{metrics?.averageGlobalXp || 0}</p>
            </article>

            <article className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-7">
              <h2 className="mb-3 inline-flex items-center gap-2 text-xl font-bold text-foreground">
                <ClipboardList className="h-5 w-5 text-primary" /> Incidentes y moderacion
              </h2>
              {incidentError ? <p className="mb-3 text-sm text-destructive">{incidentError}</p> : null}

              <div className="overflow-x-auto rounded-xl border border-border/30">
                <table className="min-w-full text-left text-sm">
                  <thead className="bg-background/60 text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2">Ticket</th>
                      <th className="px-3 py-2">Tema</th>
                      <th className="px-3 py-2">Origen</th>
                      <th className="px-3 py-2">Fecha</th>
                      <th className="px-3 py-2">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reportTickets.length === 0 ? (
                      <tr>
                        <td className="px-3 py-3 text-muted-foreground" colSpan={5}>Sin reportes abiertos.</td>
                      </tr>
                    ) : (
                      reportTickets.map((ticket) => (
                        <tr key={ticket.ticketId} className="border-t border-border/20">
                          <td className="px-3 py-2 font-medium text-foreground">{ticket.ticketId}</td>
                          <td className="px-3 py-2 text-foreground">{ticket.topic}</td>
                          <td className="px-3 py-2 text-muted-foreground">{ticket.source}</td>
                          <td className="px-3 py-2 text-muted-foreground">{formatDate(ticket.createdAt)}</td>
                          <td className="px-3 py-2">
                            <div className="flex gap-2">
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => void onReviewTicket(ticket.ticketId, "resolve")}
                                disabled={ticketActionByID[ticket.ticketId]}
                              >
                                {ticketActionByID[ticket.ticketId] ? (
                                  <span className="inline-flex items-center gap-2">
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                    Procesando...
                                  </span>
                                ) : "Resolver"}
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => void onReviewTicket(ticket.ticketId, "dismiss")}
                                disabled={ticketActionByID[ticket.ticketId]}
                              >
                                {ticketActionByID[ticket.ticketId] ? (
                                  <span className="inline-flex items-center gap-2">
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                    Procesando...
                                  </span>
                                ) : "Descartar"}
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {reportHistory.slice(0, 6).map((item) => (
                  <div key={item.id} className="rounded-xl border border-border/20 bg-background/45 px-3 py-2">
                    <p className="truncate text-sm text-foreground">{item.reason}</p>
                    <p className={`text-xs ${statusTone(item.status)}`}>Estado: {item.status}</p>
                  </div>
                ))}
              </div>
            </article>

            <article className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-12">
              <h2 className="mb-3 inline-flex items-center gap-2 text-xl font-bold text-foreground">
                <GitPullRequest className="h-5 w-5 text-primary" /> Solicitudes LMS
              </h2>
              {proposalError ? <p className="mb-3 text-sm text-destructive">{proposalError}</p> : null}

              <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
                <Button
                  type="button"
                  size="sm"
                  variant={proposalStatusFilter === "pending" ? "default" : "outline"}
                  onClick={() => setProposalStatusFilter("pending")}
                >
                  Pendientes ({pendingProposals})
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={proposalStatusFilter === "approved" ? "default" : "outline"}
                  onClick={() => setProposalStatusFilter("approved")}
                >
                  Aprobadas ({approvedProposals})
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={proposalStatusFilter === "rejected" ? "default" : "outline"}
                  onClick={() => setProposalStatusFilter("rejected")}
                >
                  Rechazadas ({rejectedProposals})
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={proposalStatusFilter === "all" ? "default" : "outline"}
                  onClick={() => setProposalStatusFilter("all")}
                >
                  Todas ({proposals.length})
                </Button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-border/30">
                <table className="min-w-full text-left text-sm">
                  <thead className="bg-background/60 text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2">Titulo</th>
                      <th className="px-3 py-2">Autor</th>
                      <th className="px-3 py-2">Operacion</th>
                      <th className="px-3 py-2">Entidad ID</th>
                      <th className="px-3 py-2">Tipo</th>
                      <th className="px-3 py-2">Estado</th>
                      <th className="px-3 py-2">Nota admin</th>
                      <th className="px-3 py-2">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleProposals.length === 0 ? (
                      <tr>
                        <td className="px-3 py-3 text-muted-foreground" colSpan={8}>Sin solicitudes LMS registradas.</td>
                      </tr>
                    ) : (
                      visibleProposals.map((item) => {
                        const disabled = item.status !== "pending" || proposalActionByID[item.id];
                        const payload = proposalPayload(item);
                        const isExpanded = Boolean(expandedProposalByID[item.id]);
                        return (
                          <Fragment key={item.id}>
                            <tr className="border-t border-border/20 align-top">
                              <td className="px-3 py-2">
                                <p className="font-medium text-foreground">{item.title}</p>
                                <p className="text-xs text-muted-foreground">{item.summary}</p>
                                <p className="mt-1 text-[11px] text-muted-foreground">Actualizado: {formatDate(item.updatedAt)}</p>
                              </td>
                              <td className="px-3 py-2 text-foreground">{usersByID[item.authorId]?.username || item.authorName}</td>
                              <td className="px-3 py-2 text-muted-foreground">{proposalOperationLabel[item.operation || "update"]}</td>
                              <td className="px-3 py-2 text-muted-foreground">{item.entityId || "-"}</td>
                              <td className="px-3 py-2 text-muted-foreground">{proposalTargetLabel[item.target]}</td>
                              <td className="px-3 py-2">
                                <span className={`rounded-full px-2 py-1 text-xs font-medium ${proposalStatusTone(item.status)}`}>
                                  {item.status}
                                </span>
                              </td>
                              <td className="px-3 py-2">
                                <textarea
                                  className="min-h-16 w-56 rounded-lg border border-border/35 bg-background/70 px-2 py-1.5 text-xs text-foreground"
                                  placeholder="Nota de revision"
                                  value={proposalReviewNoteByID[item.id] || item.reviewNote || ""}
                                  onChange={(event) => setProposalReviewNoteByID((current) => ({
                                    ...current,
                                    [item.id]: event.target.value,
                                  }))}
                                  disabled={item.status !== "pending"}
                                />
                              </td>
                              <td className="px-3 py-2">
                                <div className="flex flex-col gap-2">
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setExpandedProposalByID((current) => ({
                                      ...current,
                                      [item.id]: !current[item.id],
                                    }))}
                                  >
                                    {isExpanded ? "Ocultar detalle" : "Ver detalle"}
                                  </Button>
                                  <div className="flex gap-2">
                                    <Button
                                      type="button"
                                      size="sm"
                                      onClick={() => void onReviewProposal(item.id, "approve")}
                                      disabled={disabled}
                                    >
                                      Aprobar
                                    </Button>
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="outline"
                                      onClick={() => void onReviewProposal(item.id, "reject")}
                                      disabled={disabled}
                                    >
                                      Rechazar
                                    </Button>
                                  </div>
                                </div>
                              </td>
                            </tr>
                            {isExpanded ? (
                              <tr className="border-t border-border/10 bg-background/30">
                                <td className="px-3 py-2" colSpan={8}>
                                  <p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                                    Detalle tecnico: {proposalPayloadLabel(item)}
                                  </p>
                                  {payload ? (
                                    <pre className="max-h-72 overflow-auto rounded-lg border border-border/25 bg-background/70 p-3 text-xs text-foreground">{JSON.stringify(payload, null, 2)}</pre>
                                  ) : (
                                    <p className="text-xs text-muted-foreground">No hay payload tecnico adjunto en esta solicitud.</p>
                                  )}
                                </td>
                              </tr>
                            ) : null}
                          </Fragment>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </article>

            <article className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-12">
              <h2 className="mb-3 inline-flex items-center gap-2 text-xl font-bold text-foreground">
                <Database className="h-5 w-5 text-primary" /> Versionado del catalogo LMS
              </h2>
              {catalogDiffError ? <p className="mb-3 text-sm text-destructive">{catalogDiffError}</p> : null}
              {catalogActionFeedback ? <p className="mb-3 text-sm text-emerald-300">{catalogActionFeedback}</p> : null}

              <div className="mb-3 grid gap-2 rounded-xl border border-border/25 bg-background/45 p-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <p className="uppercase tracking-[0.12em] text-muted-foreground">Version mas reciente</p>
                  <p className="mt-1 text-base font-semibold text-foreground">v{catalogState?.latestVersion || 0}</p>
                </div>
                <div>
                  <p className="uppercase tracking-[0.12em] text-muted-foreground">Version publicada</p>
                  <p className="mt-1 text-base font-semibold text-foreground">v{catalogState?.publishedVersion || 0}</p>
                </div>
                <div className="sm:col-span-2 lg:col-span-2">
                  <p className="uppercase tracking-[0.12em] text-muted-foreground">Acciones de release</p>
                  <textarea
                    className="mt-2 w-full rounded-lg border border-border/35 bg-background/70 px-3 py-2 text-xs text-foreground"
                    rows={2}
                    placeholder="Razon operativa (ej. rollback por error en laboratorios de compiladores)"
                    value={catalogActionReason}
                    onChange={(event) => setCatalogActionReason(event.target.value)}
                  />
                  <input
                    className="mt-2 w-full rounded-lg border border-border/35 bg-background/70 px-3 py-2 text-xs text-foreground"
                    placeholder="Escribe PUBLICAR o ROLLBACK segun accion"
                    value={catalogActionConfirm}
                    onChange={(event) => setCatalogActionConfirm(event.target.value)}
                  />
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => void onPublishTargetVersion()}
                      disabled={catalogActionLoading || !selectedTargetVersion}
                    >
                      {catalogActionLoading ? (
                        <span className="inline-flex items-center gap-2">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Procesando...
                        </span>
                      ) : `Publicar v${selectedTargetVersion || ""}`}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void onRollbackBaseVersion()}
                      disabled={catalogActionLoading || !selectedBaseVersion}
                    >
                      {catalogActionLoading ? (
                        <span className="inline-flex items-center gap-2">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Procesando...
                        </span>
                      ) : `Rollback a v${selectedBaseVersion || ""}`}
                    </Button>
                  </div>
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-3">
                <div>
                  <label className="block text-xs uppercase tracking-[0.12em] text-muted-foreground">Version base</label>
                  <select
                    className="mt-1 w-full rounded-lg border border-border/35 bg-background/70 px-3 py-2 text-sm text-foreground"
                    value={selectedBaseVersion || ""}
                    onChange={(event) => setSelectedBaseVersion(Number(event.target.value) || null)}
                  >
                    {catalogVersions.map((item) => (
                      <option key={`base-${item.version}`} value={item.version}>
                        v{item.version} - {item.actorId || "sistema"} - {formatDate(item.createdAt)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-[0.12em] text-muted-foreground">Version objetivo</label>
                  <select
                    className="mt-1 w-full rounded-lg border border-border/35 bg-background/70 px-3 py-2 text-sm text-foreground"
                    value={selectedTargetVersion || ""}
                    onChange={(event) => setSelectedTargetVersion(Number(event.target.value) || null)}
                  >
                    {catalogVersions.map((item) => (
                      <option key={`target-${item.version}`} value={item.version}>
                        v{item.version} - {item.actorId || "sistema"} - {formatDate(item.createdAt)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-end">
                  <Button type="button" onClick={() => void loadCatalogComparison()} disabled={catalogDiffLoading || !selectedBaseVersion || !selectedTargetVersion}>
                    {catalogDiffLoading ? (
                      <span className="inline-flex items-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Comparando...
                      </span>
                    ) : "Comparar versiones"}
                  </Button>
                </div>
              </div>

              {catalogComparison ? (
                <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                  <div className="rounded-xl border border-border/25 bg-background/45 p-3">
                    <p className="text-xs uppercase tracking-[0.12em] text-muted-foreground">Cursos</p>
                    <p className="mt-1 text-lg font-semibold text-foreground">{catalogComparison.base.courseCount} {"->"} {catalogComparison.target.courseCount}</p>
                  </div>
                  <div className="rounded-xl border border-border/25 bg-background/45 p-3">
                    <p className="text-xs uppercase tracking-[0.12em] text-muted-foreground">Clases</p>
                    <p className="mt-1 text-lg font-semibold text-foreground">{catalogComparison.base.classCount} {"->"} {catalogComparison.target.classCount}</p>
                  </div>
                  <div className="rounded-xl border border-border/25 bg-background/45 p-3">
                    <p className="text-xs uppercase tracking-[0.12em] text-muted-foreground">Actividades</p>
                    <p className="mt-1 text-lg font-semibold text-foreground">{catalogComparison.base.activityCount} {"->"} {catalogComparison.target.activityCount}</p>
                  </div>
                  <div className="rounded-xl border border-border/25 bg-background/45 p-3">
                    <p className="text-xs uppercase tracking-[0.12em] text-muted-foreground">Cambios en cursos</p>
                    <p className="mt-1 text-lg font-semibold text-foreground">{catalogComparison.addedCourseIds.length + catalogComparison.removedCourseIds.length + catalogComparison.modifiedCourseIds.length}</p>
                  </div>

                  <div className="rounded-xl border border-border/25 bg-background/45 p-3">
                    <p className="mb-2 text-xs uppercase tracking-[0.12em] text-emerald-300">Agregados</p>
                    {catalogComparison.addedCourseIds.length === 0 ? <p className="text-xs text-muted-foreground">Sin cursos agregados.</p> : (
                      <div className="space-y-1">
                        {catalogComparison.addedCourseIds.map((id) => <p key={`added-${id}`} className="text-xs text-foreground">{id}</p>)}
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-border/25 bg-background/45 p-3">
                    <p className="mb-2 text-xs uppercase tracking-[0.12em] text-amber-300">Modificados</p>
                    {catalogComparison.modifiedCourseIds.length === 0 ? <p className="text-xs text-muted-foreground">Sin cursos modificados.</p> : (
                      <div className="space-y-1">
                        {catalogComparison.modifiedCourseIds.map((id) => <p key={`mod-${id}`} className="text-xs text-foreground">{id}</p>)}
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-border/25 bg-background/45 p-3">
                    <p className="mb-2 text-xs uppercase tracking-[0.12em] text-destructive">Eliminados</p>
                    {catalogComparison.removedCourseIds.length === 0 ? <p className="text-xs text-muted-foreground">Sin cursos eliminados.</p> : (
                      <div className="space-y-1">
                        {catalogComparison.removedCourseIds.map((id) => <p key={`removed-${id}`} className="text-xs text-foreground">{id}</p>)}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <p className="mt-4 text-sm text-muted-foreground">Selecciona dos versiones y presiona comparar para ver el diff del catalogo.</p>
              )}
            </article>

            <article className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-7">
              <h2 className="mb-3 inline-flex items-center gap-2 text-xl font-bold text-foreground">
                <Users className="h-5 w-5 text-primary" /> Gestion de cuentas monitor
              </h2>
              {monitorFeedback ? <p className="mb-3 text-sm text-muted-foreground">{monitorFeedback}</p> : null}

              <div className="rounded-xl border border-border/25 bg-background/45 p-3">
                <p className="text-sm font-semibold text-foreground">Crear monitor</p>
                <div className="mt-3 grid gap-2 md:grid-cols-2">
                  <input
                    className="rounded-lg border border-border/35 bg-background/70 px-2 py-1.5 text-sm text-foreground"
                    placeholder="Nombre"
                    value={monitorName}
                    onChange={(event) => setMonitorName(event.target.value)}
                  />
                  <input
                    className="rounded-lg border border-border/35 bg-background/70 px-2 py-1.5 text-sm text-foreground"
                    placeholder="Username"
                    value={monitorUsername}
                    onChange={(event) => setMonitorUsername(event.target.value)}
                  />
                  <input
                    className="rounded-lg border border-border/35 bg-background/70 px-2 py-1.5 text-sm text-foreground"
                    placeholder="Email"
                    value={monitorEmail}
                    onChange={(event) => setMonitorEmail(event.target.value)}
                  />
                  <input
                    className="rounded-lg border border-border/35 bg-background/70 px-2 py-1.5 text-sm text-foreground"
                    type="password"
                    placeholder="Password"
                    value={monitorPassword}
                    onChange={(event) => setMonitorPassword(event.target.value)}
                  />
                  <input
                    className="rounded-lg border border-border/35 bg-background/70 px-2 py-1.5 text-sm text-foreground"
                    placeholder="Universidad"
                    value={monitorUniversity}
                    onChange={(event) => setMonitorUniversity(event.target.value)}
                  />
                </div>

                <div className="mt-3">
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {monitorCourseOptions.map((item) => (
                      <label key={item.id} className="flex items-center gap-2 rounded-lg border border-border/25 bg-background/60 px-2 py-1.5 text-xs text-foreground">
                        <input
                          type="checkbox"
                          checked={monitorCourseIDs.includes(item.id)}
                          onChange={() => toggleMonitorCourseID(item.id)}
                        />
                        <span>{item.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="mt-3">
                  <Button type="button" size="sm" onClick={() => void onCreateMonitor()} disabled={monitorSaving}>
                    {monitorSaving ? "Creando..." : "Crear cuenta monitor"}
                  </Button>
                </div>
              </div>

              <div className="mt-4 overflow-x-auto rounded-xl border border-border/30">
                <table className="min-w-full text-left text-sm">
                  <thead className="bg-background/60 text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2">Monitor</th>
                      <th className="px-3 py-2">Cursos</th>
                      <th className="px-3 py-2">Accion</th>
                    </tr>
                  </thead>
                  <tbody>
                    {monitors.length === 0 ? (
                      <tr>
                        <td className="px-3 py-3 text-muted-foreground" colSpan={3}>No hay cuentas monitor registradas.</td>
                      </tr>
                    ) : (
                      monitors.map((item) => (
                        <tr key={item.id} className="border-t border-border/20 align-top">
                          <td className="px-3 py-2">
                            <p className="font-medium text-foreground">@{item.username}</p>
                            <p className="text-xs text-muted-foreground">{item.email}</p>
                          </td>
                          <td className="px-3 py-2">
                            <input
                              className="w-64 rounded-md border border-border/35 bg-background/70 px-2 py-1 text-xs text-foreground"
                              placeholder="course-id-1, course-id-2"
                              value={monitorCoursesByID[item.id] ?? (item.monitorCourseIds || []).join(", ")}
                              onChange={(event) => setMonitorCoursesByID((current) => ({
                                ...current,
                                [item.id]: event.target.value,
                              }))}
                            />
                          </td>
                          <td className="px-3 py-2">
                            <div className="flex items-center gap-2">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => void onUpdateMonitor(item.id)}
                                disabled={monitorUpdateBusyByID[item.id] || monitorDeleteBusyByID[item.id]}
                              >
                                {monitorUpdateBusyByID[item.id] ? "Guardando..." : "Guardar"}
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="destructive"
                                onClick={() => onDeleteMonitor(item.id, item.username)}
                                disabled={monitorUpdateBusyByID[item.id] || monitorDeleteBusyByID[item.id] || userStatusBusyByID[item.id] || userDeleteBusyByID[item.id]}
                              >
                                {(monitorDeleteBusyByID[item.id] || userStatusBusyByID[item.id]) ? "Desactivando..." : "Desactivar"}
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="destructive"
                                onClick={() => onHardDeleteUser(item.id, item.username, "monitor")}
                                disabled={monitorUpdateBusyByID[item.id] || monitorDeleteBusyByID[item.id] || userStatusBusyByID[item.id] || userDeleteBusyByID[item.id]}
                              >
                                {userDeleteBusyByID[item.id] ? "Borrando..." : "Borrado permanente"}
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </article>

            <article className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-12">
              <h2 className="mb-3 inline-flex items-center gap-2 text-xl font-bold text-foreground">
                <Users className="h-5 w-5 text-primary" /> Gestion de cuentas learner
              </h2>
              <div className="overflow-x-auto rounded-xl border border-border/30">
                <table className="min-w-full text-left text-sm">
                  <thead className="bg-background/60 text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2">Usuario</th>
                      <th className="px-3 py-2">Plan</th>
                      <th className="px-3 py-2">Estado</th>
                      <th className="px-3 py-2">Accion</th>
                    </tr>
                  </thead>
                  <tbody>
                    {learners.length === 0 ? (
                      <tr>
                        <td className="px-3 py-3 text-muted-foreground" colSpan={4}>No hay cuentas learner registradas.</td>
                      </tr>
                    ) : (
                      learners.map((item) => {
                        const active = item.isActive !== false;
                        return (
                          <tr key={`learner-${item.id}`} className="border-t border-border/20 align-top">
                            <td className="px-3 py-2">
                              <p className="font-medium text-foreground">@{item.username}</p>
                              <p className="text-xs text-muted-foreground">{item.email}</p>
                            </td>
                            <td className="px-3 py-2 text-foreground">{item.plan || "base"}</td>
                            <td className="px-3 py-2">
                              <span className={`rounded-full px-2 py-1 text-xs font-medium ${active ? "bg-emerald-500/20 text-emerald-300" : "bg-destructive/20 text-destructive"}`}>
                                {active ? "Activo" : "Inactivo"}
                              </span>
                            </td>
                            <td className="px-3 py-2">
                              <div className="flex items-center gap-2">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant={active ? "destructive" : "outline"}
                                  onClick={() => onSetUserStatus(item.id, item.username, !active)}
                                  disabled={userStatusBusyByID[item.id] || userDeleteBusyByID[item.id]}
                                >
                                  {userStatusBusyByID[item.id] ? "Guardando..." : active ? "Desactivar" : "Reactivar"}
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="destructive"
                                  onClick={() => onHardDeleteUser(item.id, item.username, "learner")}
                                  disabled={userStatusBusyByID[item.id] || userDeleteBusyByID[item.id]}
                                >
                                  {userDeleteBusyByID[item.id] ? "Borrando..." : "Borrado permanente"}
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </article>

            <article className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-5">
              <h2 className="mb-3 inline-flex items-center gap-2 text-xl font-bold text-foreground">
                <FileClock className="h-5 w-5 text-primary" /> Metricas de monitoria
              </h2>
              <div className="space-y-2">
                {monitorMetrics.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Sin metricas de monitores disponibles.</p>
                ) : (
                  monitorMetrics.map((item) => (
                    <div key={item.monitorId} className="rounded-xl border border-border/20 bg-background/45 px-3 py-2">
                      <p className="text-sm font-semibold text-foreground">@{item.username}</p>
                      <p className="text-xs text-muted-foreground">
                        {item.studentsInDesignedCourses} estudiantes · {item.courseCount} cursos
                      </p>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        Cursos: {item.courseIds.length ? item.courseIds.join(", ") : "Sin asignacion"}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </article>

            <article className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-5">
              <h2 className="mb-3 inline-flex items-center gap-2 text-xl font-bold text-foreground">
                <HandCoins className="h-5 w-5 text-primary" /> Pagos
              </h2>
              <div className="overflow-x-auto rounded-xl border border-border/30">
                <table className="min-w-full text-left text-sm">
                  <thead className="bg-background/60 text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2">Usuario</th>
                      <th className="px-3 py-2">Plan</th>
                      <th className="px-3 py-2">Monto</th>
                      <th className="px-3 py-2">Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.length === 0 ? (
                      <tr>
                        <td className="px-3 py-3 text-muted-foreground" colSpan={4}>Sin eventos de pago.</td>
                      </tr>
                    ) : (
                      payments.map((payment) => (
                        <tr key={payment.id} className="border-t border-border/20">
                          <td className="px-3 py-2 text-foreground">{usersByID[payment.userId]?.username || payment.userId}</td>
                          <td className="px-3 py-2 text-muted-foreground">{payment.plan}</td>
                          <td className="px-3 py-2 text-foreground">{formatCOP(payment.amountCop)}</td>
                          <td className={`px-3 py-2 ${statusTone(payment.status)}`}>{payment.status}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </article>

            <article className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-8">
              <h2 className="mb-3 inline-flex items-center gap-2 text-xl font-bold text-foreground">
                <Database className="h-5 w-5 text-primary" /> Auditoria y logs
              </h2>
              <div className="overflow-x-auto rounded-xl border border-border/30">
                <table className="min-w-full text-left text-sm">
                  <thead className="bg-background/60 text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2">Fecha</th>
                      <th className="px-3 py-2">Actor</th>
                      <th className="px-3 py-2">Accion</th>
                      <th className="px-3 py-2">Entidad</th>
                      <th className="px-3 py-2">ID</th>
                      <th className="px-3 py-2">Detalle</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditLogs.slice(0, 16).map((log) => (
                      <tr key={log.id} className="border-t border-border/20">
                        <td className="px-3 py-2 text-muted-foreground">{formatDate(log.createdAt)}</td>
                        <td className="px-3 py-2 text-foreground">{usersByID[log.actorId]?.username || log.actorId}</td>
                        <td className="px-3 py-2 text-foreground">{log.action}</td>
                        <td className="px-3 py-2 text-muted-foreground">{log.entity}</td>
                        <td className="px-3 py-2 text-muted-foreground">{log.entityId || "-"}</td>
                        <td className="px-3 py-2 text-muted-foreground">{auditDetail(log)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>

            <article className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-4">
              <h2 className="mb-3 inline-flex items-center gap-2 text-xl font-bold text-foreground">
                <Users className="h-5 w-5 text-primary" /> Usuarios
              </h2>
              <div className="space-y-2">
                {users.slice(0, 10).map((item) => (
                  <div key={item.id} className="rounded-xl border border-border/20 bg-background/45 px-3 py-2">
                    <p className="text-sm font-semibold text-foreground">@{item.username}</p>
                    <p className="text-xs text-muted-foreground">{item.role} · {item.plan} · {item.globalXp} XP</p>
                  </div>
                ))}
              </div>
            </article>

            <article className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-12">
              <h2 className="mb-3 inline-flex items-center gap-2 text-xl font-bold text-foreground">
                <SlidersHorizontal className="h-5 w-5 text-primary" /> Controles operativos
              </h2>
              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-border/20 bg-background/45 p-3">
                  <p className="text-sm font-semibold text-foreground">Rate limiting</p>
                  <p className="mt-1 text-xs text-muted-foreground">Controla ventana y maximo de intentos para /auth/login, /auth/register y recuperacion.</p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <label className="text-xs text-muted-foreground" htmlFor="auth-window-seconds">Ventana (segundos)</label>
                    <label className="text-xs text-muted-foreground" htmlFor="auth-max-events">Intentos maximos</label>
                    <input
                      id="auth-window-seconds"
                      type="number"
                      min={30}
                      max={3600}
                      className="rounded-lg border border-border/35 bg-background/70 px-2 py-1.5 text-sm text-foreground"
                      value={authRateLimit.windowSeconds}
                      onChange={(event) => setAuthRateLimit((current) => ({
                        ...current,
                        windowSeconds: Number(event.target.value),
                      }))}
                    />
                    <input
                      id="auth-max-events"
                      type="number"
                      min={3}
                      max={500}
                      className="rounded-lg border border-border/35 bg-background/70 px-2 py-1.5 text-sm text-foreground"
                      value={authRateLimit.maxEvents}
                      onChange={(event) => setAuthRateLimit((current) => ({
                        ...current,
                        maxEvents: Number(event.target.value),
                      }))}
                    />
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <Button type="button" size="sm" onClick={() => void onSaveRateLimit()} disabled={rateLimitSaving}>
                      {rateLimitSaving ? "Guardando..." : "Guardar rate limit"}
                    </Button>
                    {rateLimitFeedback ? <p className="text-xs text-muted-foreground">{rateLimitFeedback}</p> : null}
                  </div>
                </div>
                <div className="rounded-xl border border-border/20 bg-background/45 p-3">
                  <p className="text-sm font-semibold text-foreground">Flujo de solicitudes LMS de contenido</p>
                  <p className="mt-1 text-xs text-muted-foreground">Los cambios de cursos, lecciones y actividades se publican solo cuando admin aprueba la solicitud.</p>
                  <div className="mt-3 rounded-lg border border-border/25 bg-background/60 p-2.5 text-xs text-muted-foreground">
                    Pendientes: <span className="font-semibold text-foreground">{pendingProposals}</span>
                    {" · "}Aprobadas: <span className="font-semibold text-foreground">{proposals.filter((item) => item.status === "approved").length}</span>
                    {" · "}Rechazadas: <span className="font-semibold text-foreground">{proposals.filter((item) => item.status === "rejected").length}</span>
                  </div>
                  <Button asChild size="sm" variant="outline" className="mt-3">
                    <Link to="/courses">Revisar cursos actuales</Link>
                  </Button>
                </div>
              </div>
            </article>
            <AdminLabEditor />

            

          </section>
        )}
      </main>

      <AlertDialog open={Boolean(pendingUserStatusChange)} onOpenChange={(open) => {
        if (!open) {
          setPendingUserStatusChange(null);
        }
      }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pendingUserStatusChange?.kind === "hard-delete"
                ? "Borrado permanente"
                : pendingUserStatusChange?.isActive ? "Reactivar cuenta" : "Desactivar cuenta"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pendingUserStatusChange?.kind === "hard-delete"
                ? `La cuenta @${pendingUserStatusChange?.username} se eliminara de forma permanente. Esta accion no se puede deshacer.`
                : pendingUserStatusChange?.isActive
                ? `La cuenta @${pendingUserStatusChange?.username} volvera a poder iniciar sesion y acceder al contenido.`
                : `La cuenta @${pendingUserStatusChange?.username} quedara inactiva y no podra iniciar sesion. Esta accion no borra datos y se puede revertir.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                void onConfirmUserStatusChange();
              }}
              className={pendingUserStatusChange?.isActive && pendingUserStatusChange?.kind !== "hard-delete" ? undefined : "bg-destructive text-destructive-foreground hover:bg-destructive/90"}
            >
              {pendingUserStatusChange?.kind === "hard-delete"
                ? "Si, borrar permanentemente"
                : pendingUserStatusChange?.isActive ? "Si, reactivar" : "Si, desactivar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};



  const updateChallenge = (index: number, field: string, value: string) => {
    setChallenges(prev => {
      const clone = [...prev];
      clone[index] = { ...clone[index], [field]: value };
      return clone;
    });
  };

  const removeChallenge = (index: number) => {
    if(!confirm("¿Eliminar este reto?")) return;
    setChallenges(prev => {
      const clone = [...prev];
      clone.splice(index, 1);
      return clone;
    });
  };

  const saveCatalog = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/lab/catalog", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(challenges)
      });
      if (!res.ok) throw new Error("Fallo al guardar");
      alert("Catálogo guardado exitosamente");
    } catch(err) {
      alert("Error al guardar: " + err);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div>Cargando Koko Lab...</div>;

  return (
    <article className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-12">
      <div className="flex justify-between items-center mb-6">
        <h2 className="inline-flex items-center gap-2 text-xl font-bold text-foreground">
          <Database className="h-5 w-5 text-primary" /> Editor de Koko Lab
        </h2>
        <div className="flex gap-2">
          <Button variant="outline" onClick={addChallenge}>Añadir Reto</Button>
          <Button onClick={saveCatalog} disabled={saving}>{saving ? "Guardando..." : "Guardar Catálogo"}</Button>
        </div>
      </div>

      <div className="space-y-6">
        {challenges.map((c, i) => (
          <div key={i} className="p-4 border border-border/20 rounded-xl bg-background/50 flex flex-col gap-4">
            <div className="flex justify-between items-center">
              <h3 className="font-bold">Reto: {c.title || c.id}</h3>
              <Button variant="destructive" size="sm" onClick={() => removeChallenge(i)}>Eliminar</Button>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-muted-foreground">ID</label>
                <input className="w-full bg-background rounded border p-2" value={c.id} onChange={e => updateChallenge(i, 'id', e.target.value)} />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Título</label>
                <input className="w-full bg-background rounded border p-2" value={c.title} onChange={e => updateChallenge(i, 'title', e.target.value)} />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Tema</label>
                <input className="w-full bg-background rounded border p-2" value={c.topic} onChange={e => updateChallenge(i, 'topic', e.target.value)} />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Dificultad</label>
                <input className="w-full bg-background rounded border p-2" value={c.difficulty} onChange={e => updateChallenge(i, 'difficulty', e.target.value)} />
              </div>
            </div>

            <div>
              <label className="text-xs text-muted-foreground">Prompt (Markdown)</label>
              <textarea className="w-full h-32 font-mono text-sm bg-background rounded border p-2" value={c.prompt} onChange={e => updateChallenge(i, 'prompt', e.target.value)} />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-muted-foreground">Código Base</label>
                <textarea className="w-full h-40 font-mono text-sm bg-background rounded border p-2" value={c.starter_code} onChange={e => updateChallenge(i, 'starter_code', e.target.value)} />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Código Solución</label>
                <textarea className="w-full h-40 font-mono text-sm bg-background rounded border p-2" value={c.solution_code} onChange={e => updateChallenge(i, 'solution_code', e.target.value)} />
              </div>
            </div>

            <div>
              <label className="text-xs text-muted-foreground">Validation Script (Bash)</label>
              <textarea className="w-full h-64 font-mono text-sm bg-background rounded border p-2 text-green-400" value={c.validation_script} onChange={e => updateChallenge(i, 'validation_script', e.target.value)} />
            </div>
          </div>
        ))}
        {challenges.length === 0 && <p className="text-muted-foreground">No hay retos en el catálogo.</p>}
      </div>
    </article>
  );
};


const AdminLabEditor = () => {
  const [challenges, setChallenges] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/lab/catalog", { credentials: "include" })
      .then(res => res.json())
      .then(data => {
        setChallenges(data.challenges || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const addChallenge = () => {
    setChallenges(prev => [...prev, {
      id: `new-challenge-${Date.now()}`,
      title: "Nuevo Reto",
      topic: "Señales e IPC",
      difficulty: "Normal",
      prompt: "",
      starter_code: "",
      solution_code: "",
      evaluation_type: "script",
      validation_script: "",
      test_cases: []
    }]);
  };

  const updateChallenge = (index: number, field: string, value: any) => {
    setChallenges(prev => {
      const clone = [...prev];
      clone[index] = { ...clone[index], [field]: value };
      return clone;
    });
  };

  const removeChallenge = (index: number) => {
    if(!confirm("¿Eliminar este reto?")) return;
    setChallenges(prev => {
      const clone = [...prev];
      clone.splice(index, 1);
      return clone;
    });
  };

  const addTestCase = (cIndex: number) => {
    setChallenges(prev => {
      const clone = [...prev];
      const tc = clone[cIndex].test_cases || [];
      clone[cIndex] = { ...clone[cIndex], test_cases: [...tc, { input: "", expectedOutput: "" }] };
      return clone;
    });
  };

  const updateTestCase = (cIndex: number, tcIndex: number, field: string, value: string) => {
    setChallenges(prev => {
      const clone = [...prev];
      const tc = [...(clone[cIndex].test_cases || [])];
      tc[tcIndex] = { ...tc[tcIndex], [field]: value };
      clone[cIndex] = { ...clone[cIndex], test_cases: tc };
      return clone;
    });
  };

  const removeTestCase = (cIndex: number, tcIndex: number) => {
    setChallenges(prev => {
      const clone = [...prev];
      const tc = [...(clone[cIndex].test_cases || [])];
      tc.splice(tcIndex, 1);
      clone[cIndex] = { ...clone[cIndex], test_cases: tc };
      return clone;
    });
  };

  const saveCatalog = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/lab/catalog", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(challenges)
      });
      if (!res.ok) throw new Error("Fallo al guardar");
      alert("Catálogo guardado exitosamente");
    } catch(err) {
      alert("Error al guardar: " + err);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div>Cargando Koko Lab...</div>;

  return (
    <article className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-12">
      <div className="flex justify-between items-center mb-6">
        <h2 className="inline-flex items-center gap-2 text-xl font-bold text-foreground">
          <Database className="h-5 w-5 text-primary" /> Editor de Koko Lab
        </h2>
        <div className="flex gap-2">
          <Button variant="outline" onClick={addChallenge}>Añadir Reto</Button>
          <Button onClick={saveCatalog} disabled={saving}>{saving ? "Guardando..." : "Guardar Catálogo"}</Button>
        </div>
      </div>

      <div className="space-y-6">
        {challenges.map((c, i) => (
          <div key={i} className="p-4 border border-border/20 rounded-xl bg-background/50 flex flex-col gap-4">
            <div className="flex justify-between items-center">
              <h3 className="font-bold">Reto: {c.title || c.id}</h3>
              <Button variant="destructive" size="sm" onClick={() => removeChallenge(i)}>Eliminar</Button>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-muted-foreground">ID</label>
                <input className="w-full bg-background rounded border p-2" value={c.id} onChange={e => updateChallenge(i, 'id', e.target.value)} />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Título</label>
                <input className="w-full bg-background rounded border p-2" value={c.title} onChange={e => updateChallenge(i, 'title', e.target.value)} />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Tema</label>
                <input className="w-full bg-background rounded border p-2" value={c.topic} onChange={e => updateChallenge(i, 'topic', e.target.value)} />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Dificultad</label>
                <input className="w-full bg-background rounded border p-2" value={c.difficulty} onChange={e => updateChallenge(i, 'difficulty', e.target.value)} />
              </div>
            </div>

            <div>
              <label className="text-xs text-muted-foreground">Prompt (Markdown)</label>
              <textarea className="w-full h-32 font-mono text-sm bg-background rounded border p-2" value={c.prompt} onChange={e => updateChallenge(i, 'prompt', e.target.value)} />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-muted-foreground">Código Base</label>
                <textarea className="w-full h-40 font-mono text-sm bg-background rounded border p-2" value={c.starter_code} onChange={e => updateChallenge(i, 'starter_code', e.target.value)} />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Código Solución</label>
                <textarea className="w-full h-40 font-mono text-sm bg-background rounded border p-2" value={c.solution_code} onChange={e => updateChallenge(i, 'solution_code', e.target.value)} />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-foreground block mb-2">Modo de Evaluación</label>
              <select 
                className="w-full bg-background rounded border p-2 mb-4" 
                value={c.evaluation_type || 'script'} 
                onChange={e => updateChallenge(i, 'evaluation_type', e.target.value)}
              >
                <option value="script">Script Avanzado (strace, llamadas al sistema)</option>
                <option value="test_cases">Test Cases (I/O estándar)</option>
              </select>

              {(c.evaluation_type === 'script' || !c.evaluation_type) ? (
                <div>
                  <label className="text-xs text-muted-foreground">Validation Script (Bash)</label>
                  <textarea className="w-full h-64 font-mono text-sm bg-background rounded border p-2 text-green-400" value={c.validation_script || ''} onChange={e => updateChallenge(i, 'validation_script', e.target.value)} />
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex justify-between">
                    <label className="text-xs text-muted-foreground">Test Cases</label>
                    <Button variant="outline" size="sm" onClick={() => addTestCase(i)}>Añadir Test Case</Button>
                  </div>
                  {(c.test_cases || []).map((tc: any, tcIdx: number) => (
                    <div key={tcIdx} className="grid grid-cols-[1fr_1fr_auto] gap-2 items-start border border-border/20 p-2 rounded bg-background/80">
                      <div>
                        <label className="text-xs text-muted-foreground">Input</label>
                        <textarea className="w-full font-mono text-xs bg-background rounded border p-1" rows={3} value={tc.input || ''} onChange={e => updateTestCase(i, tcIdx, 'input', e.target.value)} />
                      </div>
                      <div>
                        <label className="text-xs text-muted-foreground">Expected Output</label>
                        <textarea className="w-full font-mono text-xs bg-background rounded border p-1" rows={3} value={tc.expectedOutput || ''} onChange={e => updateTestCase(i, tcIdx, 'expectedOutput', e.target.value)} />
                      </div>
                      <Button variant="ghost" size="sm" onClick={() => removeTestCase(i, tcIdx)}>X</Button>
                    </div>
                  ))}
                  {(c.test_cases || []).length === 0 && <p className="text-xs text-muted-foreground">No hay test cases. Añade al menos uno.</p>}
                </div>
              )}
            </div>
          </div>
        ))}
        {challenges.length === 0 && <p className="text-muted-foreground">No hay retos en el catálogo.</p>}
      </div>
    </article>
  );
};

const AdminDashboardSkeleton = () => {
  return (
    <section className="grid gap-5 lg:grid-cols-12">
      <div className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-3">
        <Skeleton className="h-4 w-20 rounded-md" />
        <Skeleton className="mt-2 h-8 w-16 rounded-md" />
      </div>
      <div className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-3">
        <Skeleton className="h-4 w-20 rounded-md" />
        <Skeleton className="mt-2 h-8 w-16 rounded-md" />
      </div>
      <div className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-3">
        <Skeleton className="h-4 w-28 rounded-md" />
        <Skeleton className="mt-2 h-8 w-16 rounded-md" />
      </div>
      <div className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-3">
        <Skeleton className="h-4 w-28 rounded-md" />
        <Skeleton className="mt-2 h-8 w-16 rounded-md" />
      </div>
      <div className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-12">
        <Skeleton className="mb-4 h-6 w-56 rounded-md" />
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-12 w-full rounded-lg" />
          ))}
        </div>
      </div>
    </section>
  );
};

export default AdminDashboard;
