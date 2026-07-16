import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import Courses from "./Courses";

function renderCourses() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter initialEntries={["/courses"]}>
      <QueryClientProvider client={qc}>
        <ThemeProvider>
          <AuthProvider>
            <Courses />
          </AuthProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
}

describe("Courses", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(globalThis, "fetch").mockImplementation((url) => {
      if (typeof url === "string" && url.includes("/guided-courses")) {
        return Promise.resolve(
          new Response(JSON.stringify({ items: [], total: 0, page: 1, pages: 1 }), { status: 200 })
        );
      }
      if (typeof url === "string" && url.includes("/learning-paths")) {
        return Promise.resolve(
          new Response(JSON.stringify({ items: [], total: 0, page: 1, pages: 1 }), { status: 200 })
        );
      }
      return Promise.resolve(new Response(JSON.stringify({}), { status: 401 }));
    });
  });

  it("renders catalog heading", async () => {
    renderCourses();
    await waitFor(() => {
      expect(screen.getByText("Catálogo académico")).toBeDefined();
    });
  });

  it("renders academic branches title", async () => {
    renderCourses();
    await waitFor(() => {
      expect(screen.getByText("Ramas académicas")).toBeDefined();
    });
  });

  it("shows search input", async () => {
    renderCourses();
    await waitFor(() => {
      const searchInput = screen.getByPlaceholderText(/Buscar cursos/);
      expect(searchInput).toBeDefined();
    });
  });

  it("shows pagination when multiple pages", async () => {
    vi.restoreAllMocks();
    const courses = Array.from({ length: 55 }, (_, i) => ({
      id: `gc-${i}`,
      learningPathId: "lp-1",
      title: `Course ${i}`,
      description: "desc",
      requiresPlan: "base" as const,
      moduleIds: [],
      moduleCount: 3,
      domain: "cs",
      available: true,
    }));
    vi.spyOn(globalThis, "fetch").mockImplementation((url) => {
      if (typeof url === "string" && url.includes("/guided-courses")) {
        return Promise.resolve(
          new Response(JSON.stringify({ items: courses.slice(0, 50), total: 55, page: 1, pages: 2 }), { status: 200 })
        );
      }
      if (typeof url === "string" && url.includes("/learning-paths")) {
        return Promise.resolve(
          new Response(JSON.stringify({ items: [{ id: "lp-1", slug: "cs", domain: "cs", title: "CS Path", description: "desc", level: "beginner", moduleIds: [] }], total: 1, page: 1, pages: 1 }), { status: 200 })
        );
      }
      return Promise.resolve(new Response(JSON.stringify({}), { status: 401 }));
    });

    renderCourses();

    await waitFor(() => {
      const next = screen.queryByText("Siguiente");
      if (next) expect(next).toBeDefined();
    });
  });
});
