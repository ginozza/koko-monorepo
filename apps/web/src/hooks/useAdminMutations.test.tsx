import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import {
  useSetUserStatus,
  useHardDeleteUser,
  useCreateMonitor,
  useUpdateMonitor,
  useDeleteMonitor,
  useResolveReport,
  useDismissReport,
  useApproveProposal,
  useRejectProposal,
  useUpdateRateLimit,
  useUpdateCosts,
  usePublishCatalog,
  useRollbackCatalog,
} from "./useAdminMutations";

function wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

function mockFetchResponse(payload: unknown, ok = true, status = 200) {
  return Promise.resolve({
    ok,
    status,
    json: async () => payload,
  } as Response);
}

beforeEach(() => {
  vi.restoreAllMocks();
});

describe("useSetUserStatus", () => {
  it("sends PATCH with correct body", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(mockFetchResponse({}));
    const { result } = renderHook(() => useSetUserStatus(), { wrapper });
    result.current.mutate({ userId: "u1", isActive: false });
    await waitFor(() => { expect(fetchSpy).toHaveBeenCalled(); });
    const [url, opts] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/users/u1/status");
    expect(opts.method).toBe("PATCH");
    expect(JSON.parse(opts.body as string)).toEqual({ isActive: false });
  });

  it("handles network error", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("Network error"));
    const { result } = renderHook(() => useSetUserStatus(), { wrapper });
    result.current.mutate({ userId: "u1", isActive: true });
    await waitFor(() => { expect(result.current.isError).toBe(true); });
    expect(result.current.error).toBeDefined();
  });
});

describe("useHardDeleteUser", () => {
  it("sends DELETE with correct URL", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(mockFetchResponse({}));
    const { result } = renderHook(() => useHardDeleteUser(), { wrapper });
    result.current.mutate("u-delete");
    await waitFor(() => { expect(fetchSpy).toHaveBeenCalled(); });
    const [url, opts] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/users/u-delete");
    expect(opts.method).toBe("DELETE");
  });

  it("handles error on 403", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(mockFetchResponse({ error: "forbidden" }, false, 403));
    const { result } = renderHook(() => useHardDeleteUser(), { wrapper });
    result.current.mutate("u-protected");
    await waitFor(() => { expect(result.current.isError).toBe(true); });
  });
});

describe("useCreateMonitor", () => {
  it("sends POST with monitor data", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(mockFetchResponse({ id: "m-new" }));
    const { result } = renderHook(() => useCreateMonitor(), { wrapper });
    const input = { name: "New Monitor", username: "newmon", email: "new@koko.dev", password: "pass123", courseIds: ["c1"] };
    result.current.mutate(input);
    await waitFor(() => { expect(fetchSpy).toHaveBeenCalled(); });
    const [, opts] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(opts.method).toBe("POST");
    const body = JSON.parse(opts.body as string);
    expect(body.name).toBe("New Monitor");
    expect(body.courseIds).toEqual(["c1"]);
  });
});

describe("useUpdateMonitor", () => {
  it("sends PATCH with courseIds", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(mockFetchResponse({}));
    const { result } = renderHook(() => useUpdateMonitor(), { wrapper });
    result.current.mutate({ id: "m1", courseIds: ["c1", "c2"] });
    await waitFor(() => { expect(fetchSpy).toHaveBeenCalled(); });
    const [url, opts] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/monitors/m1");
    expect(opts.method).toBe("PATCH");
  });
});

describe("useDeleteMonitor", () => {
  it("sends DELETE", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(mockFetchResponse({}));
    const { result } = renderHook(() => useDeleteMonitor(), { wrapper });
    result.current.mutate("m-del");
    await waitFor(() => { expect(fetchSpy).toHaveBeenCalled(); });
    const [url, opts] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/monitors/m-del");
    expect(opts.method).toBe("DELETE");
  });
});

describe("useResolveReport", () => {
  it("sends POST to resolve endpoint", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(mockFetchResponse({}));
    const { result } = renderHook(() => useResolveReport(), { wrapper });
    result.current.mutate("r1");
    await waitFor(() => { expect(fetchSpy).toHaveBeenCalled(); });
    const [url, opts] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/instructor/reports/r1/resolve");
    expect(opts.method).toBe("POST");
  });
});

describe("useDismissReport", () => {
  it("sends POST to dismiss endpoint", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(mockFetchResponse({}));
    const { result } = renderHook(() => useDismissReport(), { wrapper });
    result.current.mutate("r2");
    await waitFor(() => { expect(fetchSpy).toHaveBeenCalled(); });
    const [url] = fetchSpy.mock.calls[0] as [string];
    expect(url).toContain("/instructor/reports/r2/dismiss");
  });
});

describe("useApproveProposal", () => {
  it("sends POST with reviewNote", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(mockFetchResponse({}));
    const { result } = renderHook(() => useApproveProposal(), { wrapper });
    result.current.mutate({ id: "pr1", note: "Looks good" });
    await waitFor(() => { expect(fetchSpy).toHaveBeenCalled(); });
    const [, opts] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(opts.body as string)).toEqual({ reviewNote: "Looks good" });
  });
});

describe("useRejectProposal", () => {
  it("sends POST with reviewNote", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(mockFetchResponse({}));
    const { result } = renderHook(() => useRejectProposal(), { wrapper });
    result.current.mutate({ id: "pr2", note: "Needs revision" });
    await waitFor(() => { expect(fetchSpy).toHaveBeenCalled(); });
    const [, opts] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(opts.body as string)).toEqual({ reviewNote: "Needs revision" });
  });
});

describe("useUpdateRateLimit", () => {
  it("sends PATCH with config", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(mockFetchResponse({}));
    const { result } = renderHook(() => useUpdateRateLimit(), { wrapper });
    result.current.mutate({ windowSeconds: 600, maxEvents: 20 });
    await waitFor(() => { expect(fetchSpy).toHaveBeenCalled(); });
    const [, opts] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(opts.method).toBe("PATCH");
    expect(JSON.parse(opts.body as string)).toEqual({ windowSeconds: 600, maxEvents: 20 });
  });
});

describe("useUpdateCosts", () => {
  it("sends PATCH with cost values", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(mockFetchResponse({}));
    const { result } = renderHook(() => useUpdateCosts(), { wrapper });
    result.current.mutate({ infraCost: 100, servicesCost: 200, marketingCost: 50 });
    await waitFor(() => { expect(fetchSpy).toHaveBeenCalled(); });
    const [, opts] = fetchSpy.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(opts.body as string);
    expect(body.infraCost).toBe(100);
    expect(body.servicesCost).toBe(200);
    expect(body.marketingCost).toBe(50);
  });
});

describe("usePublishCatalog", () => {
  it("sends POST with version and reason", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(mockFetchResponse({}));
    const { result } = renderHook(() => usePublishCatalog(), { wrapper });
    result.current.mutate({ version: 3, reason: "Ready for prod" });
    await waitFor(() => { expect(fetchSpy).toHaveBeenCalled(); });
    const [, opts] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(opts.method).toBe("POST");
    expect(JSON.parse(opts.body as string)).toEqual({ version: 3, reason: "Ready for prod" });
  });
});

describe("useRollbackCatalog", () => {
  it("sends POST with version and reason", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(mockFetchResponse({}));
    const { result } = renderHook(() => useRollbackCatalog(), { wrapper });
    result.current.mutate({ version: 2, reason: "Bug found" });
    await waitFor(() => { expect(fetchSpy).toHaveBeenCalled(); });
    const [url, opts] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/content/catalog/rollback");
    expect(opts.method).toBe("POST");
  });
});
