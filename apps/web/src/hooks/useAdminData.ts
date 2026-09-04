import { useQuery } from "@tanstack/react-query";
import { csrfHeaders } from "@/lib/csrf";

const API = "/api/admin";

async function fetchJSON(url: string, opts?: RequestInit) {
  const res = await fetch(url, {
    ...opts,
    credentials: "include",
    headers: { ...csrfHeaders(), ...(opts?.headers as Record<string, string> || {}) },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

// ── Snapshot metrics ──

export interface MetricsPayload {
  counts: Record<string, number>;
  averageGlobalXp: number;
  roles: { admin: number; monitor: number; learner: number };
  plans: { base: number; pro: number; plus: number; free_trial: number };
}

export function useAdminMetrics() {
  return useQuery<MetricsPayload>({
    queryKey: ["admin", "metrics"],
    queryFn: () => fetchJSON(`${API}/metrics`),
    staleTime: 60_000,
  });
}

// ── Time-series ──

export interface MonthlyAggregation {
  month: string;
  total: number;
  count: number;
}

export interface MonthlyCount {
  month: string;
  count: number;
}

export interface CourseEnrollmentStat {
  courseId: string;
  title: string;
  enrollments: number;
  completions: number;
}

export interface RouteErrorStat {
  route: string;
  count: number;
}

export interface AdminTimeSeries {
  monthlyRevenue: MonthlyAggregation[];
  monthlyRegistrations: MonthlyCount[];
  planDistribution: Record<string, number>;
  paymentSummary: Record<string, number>;
  totalSessions: number;
  avgSessionFillRate: number;
  dau: number;
  mau: number;
  churnRate: number;
  courseCompletionRate: number;
  mrrGrowthRate: number;
  arpu: number;
  topCourses: CourseEnrollmentStat[];
  clientErrorsByRoute: RouteErrorStat[];
  monthlyInfraCost: number;
  monthlyServicesCost: number;
  monthlyMarketingCost: number;
  netProfit: number;
  profitMargin: number;
  reinvestmentRecommendation: string;
}

export function useAdminTimeSeries(months = 12) {
  return useQuery<AdminTimeSeries>({
    queryKey: ["admin", "timeseries", months],
    queryFn: () => fetchJSON(`${API}/timeseries?months=${months}`),
    staleTime: 5 * 60_000,
  });
}

// ── Users ──

export interface AdminUser {
  id: string;
  name: string;
  username: string;
  email: string;
  role: string;
  plan: string;
  isActive: boolean;
  monitorCourseIds: string[];
  hoursTaught: number;
  globalXp: number;
  level: number;
  streak: number;
  planExpiresAt?: string | null;
}

export function useAdminUsers() {
  return useQuery<AdminUser[]>({
    queryKey: ["admin", "users"],
    queryFn: () => fetchJSON(`${API}/users`),
    staleTime: 5 * 60_000,
  });
}

// ── Monitors ──

export interface MonitorAccount {
  id: string;
  name: string;
  username: string;
  email: string;
  plan: string;
  monitorCourseIds: string[];
  hoursTaught: number;
  password?: string;
  isActive?: boolean;
}

export function useAdminMonitors() {
  return useQuery<MonitorAccount[]>({
    queryKey: ["admin", "monitors"],
    queryFn: () => fetchJSON(`${API}/monitors`),
    staleTime: 5 * 60_000,
  });
}

export interface MonitorPerformance {
  monitorId: string;
  name: string;
  username: string;
  email: string;
  plan: string;
  hoursTaught: number;
  courseIds: string[];
  courseCount: number;
  studentsInDesignedCourses: number;
  activeRoomParticipations?: number;
}

export function useMonitorMetrics() {
  return useQuery<MonitorPerformance[]>({
    queryKey: ["admin", "monitors", "metrics"],
    queryFn: () => fetchJSON(`${API}/monitors/metrics`),
    staleTime: 5 * 60_000,
  });
}

// ── Payments ──

export interface PaymentEvent {
  id: string;
  userId: string;
  plan: string;
  amountCop: number;
  status: string;
  createdAt: string;
}

export function useAdminPayments() {
  return useQuery<PaymentEvent[]>({
    queryKey: ["admin", "payments"],
    queryFn: () => fetchJSON(`${API}/payments`),
    staleTime: 5 * 60_000,
  });
}

// ── Wompi Transactions ──

export interface WompiTransaction {
  id: string;
  userId: string;
  reference: string;
  wompiTransactionId?: string;
  amountCop: number;
  plan: string;
  status: string;
  sessionId?: string;
  paymentType: string;
  createdAt: string;
  updatedAt: string;
}

export function useAdminWompiTransactions() {
  return useQuery<WompiTransaction[]>({
    queryKey: ["admin", "wompi-transactions"],
    queryFn: () => fetchJSON(`${API}/transactions`),
    staleTime: 60_000,
  });
}

// ── Audit Logs ──

export interface AuditLog {
  id: string;
  actorId: string;
  action: string;
  entity: string;
  entityId: string;
  meta: Record<string, string>;
  createdAt: string;
}

export function useAdminAuditLogs() {
  return useQuery<AuditLog[]>({
    queryKey: ["admin", "auditLogs"],
    queryFn: () => fetchJSON(`${API}/audit-logs`),
    staleTime: 60_000,
  });
}

export function useFilteredAuditLogs(action?: string, days = 7, limit = 100) {
  const params = new URLSearchParams();
  if (action) params.set("action", action);
  params.set("days", String(days));
  params.set("limit", String(limit));
  return useQuery<AuditLog[]>({
    queryKey: ["admin", "auditLogs", "filtered", action, days, limit],
    queryFn: () => fetchJSON(`${API}/audit-logs/filtered?${params}`),
    staleTime: 60_000,
  });
}

// ── Proposals ──

export interface ContentProposal {
  id: string;
  authorId: string;
  authorName: string;
  target: string;
  operation: string;
  entityId: string;
  title: string;
  summary: string;
  status: string;
  reviewNote?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  updatedAt?: string;
  createdAt: string;
}

export function useAdminProposals(status = "all") {
  return useQuery<ContentProposal[]>({
    queryKey: ["admin", "proposals", status],
    queryFn: () => fetchJSON(`${API}/proposals?status=${status}`),
    staleTime: 60_000,
  });
}

// ── Expiring subscriptions ──

export function useExpiringSubscriptions(days = 7) {
  return useQuery<AdminUser[]>({
    queryKey: ["admin", "expiring", days],
    queryFn: () => fetchJSON(`/api/admin/subscriptions/expiring?days=${days}`),
    staleTime: 5 * 60_000,
  });
}

// ── Rate limit config ──

export interface AuthRateLimitConfig {
  windowSeconds: number;
  maxEvents: number;
}

export function useAuthRateLimitConfig() {
  return useQuery<AuthRateLimitConfig>({
    queryKey: ["admin", "rateLimit"],
    queryFn: () => fetchJSON(`${API}/rate-limit/auth`),
    staleTime: 5 * 60_000,
  });
}

// ── Catalog ──

export interface CatalogVersion {
  version: number;
  actorId: string;
  createdAt: string;
}

export interface CatalogState {
  latestVersion: number;
  publishedVersion: number;
}

export interface CatalogComparison {
  baseVersion: number;
  targetVersion: number;
  base: { courseCount: number; classCount: number; activityCount: number };
  target: { courseCount: number; classCount: number; activityCount: number };
  addedCourseIds: string[];
  removedCourseIds: string[];
  modifiedCourseIds: string[];
}

export function useCatalogVersions() {
  return useQuery<CatalogVersion[]>({
    queryKey: ["admin", "catalog", "versions"],
    queryFn: () => fetchJSON(`${API}/content/catalog/versions?limit=30`),
    staleTime: 5 * 60_000,
  });
}

export function useCatalogState() {
  return useQuery<CatalogState>({
    queryKey: ["admin", "catalog", "state"],
    queryFn: () => fetchJSON(`${API}/content/catalog/state`),
    staleTime: 60_000,
  });
}

export function useCatalogComparison(base: number, target: number) {
  return useQuery<CatalogComparison>({
    queryKey: ["admin", "catalog", "compare", base, target],
    queryFn: () => fetchJSON(`${API}/content/catalog/compare?base=${base}&target=${target}`),
    enabled: base > 0 && target > 0 && base !== target,
    staleTime: 5 * 60_000,
  });
}
