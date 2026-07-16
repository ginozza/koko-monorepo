import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { useCatalog } from "./use-catalog";

describe("useCatalog", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns loading state initially", () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(() =>
      Promise.resolve(new Response(JSON.stringify([]), { status: 200 }))
    );

    const { result } = renderHook(() => useCatalog());
    expect(result.current.loading).toBe(true);
    expect(result.current.guidedCourses).toEqual([]);
    expect(result.current.learningPaths).toEqual([]);
  });

  it("fetches and returns guided courses and learning paths", async () => {
    const mockCourses = [{ id: "gc-1", learningPathId: "lp-1", title: "Test Course", description: "desc", requiresPlan: "base", moduleIds: [] }];
    const mockPaths = [{ id: "lp-1", slug: "test", domain: "cs", title: "Test Path", description: "desc", level: "beginner", moduleIds: [] }];

    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = typeof input === "string" ? input : (input as Request).url;
      if (url.includes("/guided-courses")) {
        return Promise.resolve(new Response(JSON.stringify({ items: mockCourses, total: 1, page: 1, pages: 1 }), { status: 200 }));
      }
      return Promise.resolve(new Response(JSON.stringify({ items: mockPaths, total: 1, page: 1, pages: 1 }), { status: 200 }));
    });

    const { result } = renderHook(() => useCatalog());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.guidedCourses).toEqual(mockCourses);
    expect(result.current.learningPaths).toEqual(mockPaths);
  });

  it("handles fetch errors gracefully", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("Network error"));

    const { result } = renderHook(() => useCatalog());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.error).toBe("Network error");
    expect(result.current.guidedCourses).toEqual([]);
  });

  it("handles non-ok responses gracefully", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(null, { status: 500 })
    );

    const { result } = renderHook(() => useCatalog());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });
  });

  it("exposes getter functions", () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(() =>
      Promise.resolve(new Response(JSON.stringify([]), { status: 200 }))
    );

    const { result } = renderHook(() => useCatalog());
    expect(typeof result.current.getGuidedCourse).toBe("function");
    expect(typeof result.current.getLearningPath).toBe("function");
    expect(typeof result.current.getModule).toBe("function");
    expect(typeof result.current.getLesson).toBe("function");
    expect(typeof result.current.getContent).toBe("function");
  });
});
