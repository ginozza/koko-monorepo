import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import {
  useAdminMetrics,
  useAdminTimeSeries,
  useAdminUsers,
  useAdminMonitors,
  useMonitorMetrics,
  useAdminPayments,
  useAdminAuditLogs,
  useFilteredAuditLogs,
  useAdminProposals,
  useExpiringSubscriptions,
  useAuthRateLimitConfig,
  useCatalogVersions,
  useCatalogState,
  useCatalogComparison,
} from "./useAdminData";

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

describe("useAdminMetrics", () => {
  it("returns loading state initially", () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(() => new Promise(() => {}));
    const { result } = renderHook(() => useAdminMetrics(), { wrapper });
    expect(result.current.isLoading).toBe(true);
  });

  it("returns metrics on success", async () => {
    const data = { counts: { users: 10 }, averageGlobalXp: 42, roles: {}, plans: {} };
    vi.spyOn(globalThis, "fetch").mockResolvedValue(mockFetchResponse(data));
    const { result } = renderHook(() => useAdminMetrics(), { wrapper });
    await waitFor(() => { expect(result.current.isSuccess).toBe(true); });
    expect(result.current.data).toEqual(data);
  });

  it("returns error on failure", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(mockFetchResponse(null, false, 500));
    const { result } = renderHook(() => useAdminMetrics(), { wrapper });
    await waitFor(() => { expect(result.current.isError).toBe(true); });
  });
});

describe("useAdminTimeSeries", () => {
  it("returns loading initially", () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(() => new Promise(() => {}));
    const { result } = renderHook(() => useAdminTimeSeries(), { wrapper });
    expect(result.current.isLoading).toBe(true);
  });

  it("fetches with default 12 months", async () => {
    const data = { dau: 5, mau: 20, churnRate: 0.1, monthlyRevenue: [] };
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(mockFetchResponse(data));
    const { result } = renderHook(() => useAdminTimeSeries(), { wrapper });
    await waitFor(() => { expect(result.current.isSuccess).toBe(true); });
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringContaining("months=12"),
      expect.anything(),
    );
  });

  it("passes custom months param", async () => {
    const data = { dau: 0, mau: 0, churnRate: 0, monthlyRevenue: [] };
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(mockFetchResponse(data));
    renderHook(() => useAdminTimeSeries(6), { wrapper });
    await waitFor(() => { expect(fetchSpy).toHaveBeenCalled(); });
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringContaining("months=6"),
      expect.anything(),
    );
  });
});

describe("useAdminUsers", () => {
  it("returns users on success", async () => {
    const users = [{ id: "1", name: "Test", email: "test@koko.dev" }];
    vi.spyOn(globalThis, "fetch").mockResolvedValue(mockFetchResponse(users));
    const { result } = renderHook(() => useAdminUsers(), { wrapper });
    await waitFor(() => { expect(result.current.isSuccess).toBe(true); });
    expect(result.current.data).toHaveLength(1);
    expect(result.current.data?.[0].name).toBe("Test");
  });

  it("returns error on failure", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(mockFetchResponse(null, false, 500));
    const { result } = renderHook(() => useAdminUsers(), { wrapper });
    await waitFor(() => { expect(result.current.isError).toBe(true); });
  });
});

describe("useAdminMonitors", () => {
  it("returns monitors on success", async () => {
    const monitors = [{ id: "m1", name: "Monitor 1", email: "m@koko.dev" }];
    vi.spyOn(globalThis, "fetch").mockResolvedValue(mockFetchResponse(monitors));
    const { result } = renderHook(() => useAdminMonitors(), { wrapper });
    await waitFor(() => { expect(result.current.isSuccess).toBe(true); });
    expect(result.current.data).toHaveLength(1);
  });
});

describe("useMonitorMetrics", () => {
  it("returns monitor performance data", async () => {
    const perf = [{ monitorId: "m1", name: "M1", hoursTaught: 10, courseCount: 3, studentsInDesignedCourses: 15 }];
    vi.spyOn(globalThis, "fetch").mockResolvedValue(mockFetchResponse(perf));
    const { result } = renderHook(() => useMonitorMetrics(), { wrapper });
    await waitFor(() => { expect(result.current.isSuccess).toBe(true); });
    expect(result.current.data?.[0].monitorId).toBe("m1");
  });
});

describe("useAdminPayments", () => {
  it("returns payments on success", async () => {
    const payments = [{ id: "p1", userId: "u1", plan: "pro", amountCop: 50000, status: "approved" }];
    vi.spyOn(globalThis, "fetch").mockResolvedValue(mockFetchResponse(payments));
    const { result } = renderHook(() => useAdminPayments(), { wrapper });
    await waitFor(() => { expect(result.current.isSuccess).toBe(true); });
    expect(result.current.data).toHaveLength(1);
  });
});

describe("useAdminAuditLogs", () => {
  it("returns audit logs", async () => {
    const logs = [{ id: "a1", actorId: "u1", action: "login", entity: "user", entityId: "u1", meta: {}, createdAt: "2026-01-01" }];
    vi.spyOn(globalThis, "fetch").mockResolvedValue(mockFetchResponse(logs));
    const { result } = renderHook(() => useAdminAuditLogs(), { wrapper });
    await waitFor(() => { expect(result.current.isSuccess).toBe(true); });
    expect(result.current.data?.[0].action).toBe("login");
  });
});

describe("useFilteredAuditLogs", () => {
  it("passes filter params", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(mockFetchResponse([]));
    renderHook(() => useFilteredAuditLogs("login", 7, 50), { wrapper });
    await waitFor(() => { expect(fetchSpy).toHaveBeenCalled(); });
    const url = (fetchSpy.mock.calls[0] as [string])[0];
    expect(url).toContain("action=login");
    expect(url).toContain("days=7");
    expect(url).toContain("limit=50");
  });

  it("omits action param when undefined", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(mockFetchResponse([]));
    renderHook(() => useFilteredAuditLogs(), { wrapper });
    await waitFor(() => { expect(fetchSpy).toHaveBeenCalled(); });
    const url = (fetchSpy.mock.calls[0] as [string])[0];
    expect(url).not.toContain("action=");
  });
});

describe("useAdminProposals", () => {
  it("fetches proposals with status param", async () => {
    const proposals = [{ id: "pr1", title: "Proposal 1", status: "pending" }];
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(mockFetchResponse(proposals));
    const { result } = renderHook(() => useAdminProposals("pending"), { wrapper });
    await waitFor(() => { expect(result.current.isSuccess).toBe(true); });
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringContaining("status=pending"),
      expect.anything(),
    );
  });

  it("defaults to status=all", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(mockFetchResponse([]));
    renderHook(() => useAdminProposals(), { wrapper });
    await waitFor(() => { expect(fetchSpy).toHaveBeenCalled(); });
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringContaining("status=all"),
      expect.anything(),
    );
  });
});

describe("useExpiringSubscriptions", () => {
  it("fetches with custom days param", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(mockFetchResponse([]));
    renderHook(() => useExpiringSubscriptions(14), { wrapper });
    await waitFor(() => { expect(fetchSpy).toHaveBeenCalled(); });
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringContaining("days=14"),
      expect.anything(),
    );
  });
});

describe("useAuthRateLimitConfig", () => {
  it("returns config on success", async () => {
    const config = { windowSeconds: 300, maxEvents: 10 };
    vi.spyOn(globalThis, "fetch").mockResolvedValue(mockFetchResponse(config));
    const { result } = renderHook(() => useAuthRateLimitConfig(), { wrapper });
    await waitFor(() => { expect(result.current.isSuccess).toBe(true); });
    expect(result.current.data).toEqual(config);
  });
});

describe("useCatalogVersions", () => {
  it("returns versions", async () => {
    const versions = [{ version: 1, actorId: "u1", createdAt: "2026-01-01" }];
    vi.spyOn(globalThis, "fetch").mockResolvedValue(mockFetchResponse(versions));
    const { result } = renderHook(() => useCatalogVersions(), { wrapper });
    await waitFor(() => { expect(result.current.isSuccess).toBe(true); });
    expect(result.current.data).toHaveLength(1);
  });
});

describe("useCatalogState", () => {
  it("returns catalog state", async () => {
    const state = { latestVersion: 5, publishedVersion: 3 };
    vi.spyOn(globalThis, "fetch").mockResolvedValue(mockFetchResponse(state));
    const { result } = renderHook(() => useCatalogState(), { wrapper });
    await waitFor(() => { expect(result.current.isSuccess).toBe(true); });
    expect(result.current.data?.publishedVersion).toBe(3);
  });
});

describe("useCatalogComparison", () => {
  it("disabled when base <= 0", () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(mockFetchResponse({}));
    const { result } = renderHook(() => useCatalogComparison(0, 3), { wrapper });
    expect(result.current.fetchStatus).toBe("idle");
  });

  it("disabled when target <= 0", () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(mockFetchResponse({}));
    const { result } = renderHook(() => useCatalogComparison(1, 0), { wrapper });
    expect(result.current.fetchStatus).toBe("idle");
  });

  it("disabled when base === target", () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(mockFetchResponse({}));
    const { result } = renderHook(() => useCatalogComparison(3, 3), { wrapper });
    expect(result.current.fetchStatus).toBe("idle");
  });

  it("fetches when valid params", async () => {
    const comparison = {
      baseVersion: 1,
      targetVersion: 2,
      base: { courseCount: 1, classCount: 2, activityCount: 3 },
      target: { courseCount: 2, classCount: 2, activityCount: 3 },
      addedCourseIds: ["c2"],
      removedCourseIds: [],
      modifiedCourseIds: [],
    };
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(mockFetchResponse(comparison));
    const { result } = renderHook(() => useCatalogComparison(1, 2), { wrapper });
    await waitFor(() => { expect(result.current.isSuccess).toBe(true); });
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringContaining("base=1"),
      expect.anything(),
    );
  });
});
