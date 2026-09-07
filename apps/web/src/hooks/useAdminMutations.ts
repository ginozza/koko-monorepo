import { useMutation, useQueryClient } from "@tanstack/react-query";
import { csrfHeaders } from "@/lib/csrf";

const API = "/api/admin";

async function fetchJSON(url: string, opts?: RequestInit) {
  const res = await fetch(url, {
    ...opts,
    credentials: "include",
    headers: { ...csrfHeaders(), ...(opts?.headers as Record<string, string> || {}) },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(typeof body?.error === "string" ? body.error : `No se pudo completar la operación (HTTP ${res.status}).`);
  }
  return res.json();
}

// ── User status ──

export function useSetUserStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, isActive }: { userId: string; isActive: boolean }) =>
      fetchJSON(`${API}/users/${userId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "users"] });
      qc.invalidateQueries({ queryKey: ["admin", "metrics"] });
    },
  });
}

export function useHardDeleteUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) =>
      fetchJSON(`${API}/users/${userId}`, { method: "DELETE" }),
    onSuccess: (_data, userId) => {
      qc.setQueryData<Array<{ id: string }>>(["admin", "users"], (users) => users?.filter((user) => user.id !== userId));
      qc.invalidateQueries({ queryKey: ["admin", "users"] });
      qc.invalidateQueries({ queryKey: ["admin", "metrics"] });
    },
  });
}

export interface CreateUserInput {
  name: string;
  username: string;
  email: string;
  password?: string;
  plan?: string;
  role?: string;
  planExpiresAt?: string | null;
}

export function useCreateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateUserInput) =>
      fetchJSON(`${API}/users`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "users"] });
      qc.invalidateQueries({ queryKey: ["admin", "metrics"] });
    },
  });
}

export interface UpdateUserPlanInput {
  userId: string;
  plan: string;
  planExpiresAt?: string | null;
}

export function useUpdateUserPlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, plan, planExpiresAt }: UpdateUserPlanInput) =>
      fetchJSON(`${API}/users/${userId}/plan`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan, planExpiresAt }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "users"] });
      qc.invalidateQueries({ queryKey: ["admin", "metrics"] });
    },
  });
}

// ── Monitors ──

export interface CreateMonitorInput {
  name: string;
  username: string;
  email: string;
  password: string;
  university?: string;
  courseIds: string[];
}

export function useCreateMonitor() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateMonitorInput) =>
      fetchJSON(`${API}/monitors`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "monitors"] });
      qc.invalidateQueries({ queryKey: ["admin", "monitors", "metrics"] });
    },
  });
}

export function useUpdateMonitor() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...rest }: { id: string; courseIds?: string[]; password?: string }) =>
      fetchJSON(`${API}/monitors/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(rest),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "monitors"] });
      qc.invalidateQueries({ queryKey: ["admin", "monitors", "metrics"] });
    },
  });
}

export function useDeleteMonitor() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      fetchJSON(`${API}/monitors/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "monitors"] });
      qc.invalidateQueries({ queryKey: ["admin", "monitors", "metrics"] });
    },
  });
}

// ── Moderation ──

export function useResolveReport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      fetchJSON(`/api/instructor/reports/${id}/resolve`, { method: "POST" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["instructor", "reviews"] });
    },
  });
}

export function useDismissReport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      fetchJSON(`/api/instructor/reports/${id}/dismiss`, { method: "POST" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["instructor", "reviews"] });
    },
  });
}

// ── Proposals ──

export function useApproveProposal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, note }: { id: string; note: string }) =>
      fetchJSON(`${API}/proposals/${id}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewNote: note }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "proposals"] });
    },
  });
}

export function useRejectProposal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, note }: { id: string; note: string }) =>
      fetchJSON(`${API}/proposals/${id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewNote: note }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "proposals"] });
    },
  });
}

// ── Rate limits ──

export function useUpdateRateLimit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (config: { windowSeconds: number; maxEvents: number }) =>
      fetchJSON(`${API}/rate-limit/auth`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "rateLimit"] });
    },
  });
}

// ── Costs ──

export function useUpdateCosts() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (costs: { infraCost: number; servicesCost: number; marketingCost: number }) =>
      fetchJSON(`${API}/costs`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(costs),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "timeseries"] });
    },
  });
}

// ── Catalog ──

export function usePublishCatalog() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ version, reason }: { version: number; reason: string }) =>
      fetchJSON(`${API}/content/catalog/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version, reason }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "catalog"] });
    },
  });
}

export function useRollbackCatalog() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ version, reason }: { version: number; reason: string }) =>
      fetchJSON(`${API}/content/catalog/rollback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version, reason }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "catalog"] });
    },
  });
}
