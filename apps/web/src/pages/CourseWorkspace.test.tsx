import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { AuthProvider } from "@/contexts/AuthContext";
import CourseWorkspace from "./CourseWorkspace";

function mockApiResponse(payload: unknown, ok = true, status = 200) {
  return Promise.resolve({
    ok,
    status,
    json: async () => payload,
  } as Response);
}

function renderCourseWorkspace(courseID = "gc-test") {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter initialEntries={[`/courses/${courseID}`]}>
      <QueryClientProvider client={qc}>
        <ThemeProvider>
          <AuthProvider>
            <Routes>
              <Route path="/courses/:courseID" element={<CourseWorkspace />} />
            </Routes>
          </AuthProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
}

function mockCourseData() {
  vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
    const url = String(input);
    if (url.includes("/auth/me")) {
      return mockApiResponse({ id: "u1", email: "test@koko.dev", role: "user", plan: "pro" });
    }
    if (url.includes("/guided-courses/")) {
      return mockApiResponse({
        id: "gc-test",
        title: "Curso de Prueba",
        description: "Descripción del curso",
        requiresPlan: "base",
        moduleIds: ["mod-1", "mod-2"],
      });
    }
    if (url.includes("/modules/")) {
      return mockApiResponse({
        id: "mod-1",
        title: "Módulo 1",
        order: 0,
        lessonIds: ["les-1"],
      });
    }
    if (url.includes("/lessons/")) {
      return mockApiResponse({
        id: "les-1",
        title: "Lección 1",
        summary: "Resumen",
        theory: "Teoría",
        contentIds: ["c-1"],
      });
    }
    if (url.includes("/content/") && !url.includes("/submit")) {
      return mockApiResponse({
        id: "c-1",
        lessonId: "les-1",
        type: "reading",
        title: "Lectura de prueba",
        statement: "Lee este contenido",
        readingContent: "Contenido de lectura",
        xpReward: 10,
      });
    }
    return mockApiResponse({}, false, 404);
  });
}

beforeEach(() => {
  vi.restoreAllMocks();
});

describe("CourseWorkspace", () => {
  it("renders without crashing", () => {
    mockCourseData();
    renderCourseWorkspace();
    waitFor(() => {
      expect(document.querySelector(".bn-page")).toBeTruthy();
    }, { timeout: 5000 });
  });

  it("renders course title after loading", async () => {
    mockCourseData();
    renderCourseWorkspace();
    await waitFor(() => {
      expect(screen.getByText("Curso de Prueba")).toBeDefined();
    }, { timeout: 5000 });
  });

  it("renders the module list", async () => {
    mockCourseData();
    renderCourseWorkspace();
    await waitFor(() => {
      expect(screen.getByText("Módulo 1")).toBeDefined();
    }, { timeout: 5000 });
  });

  it("shows next step button", async () => {
    mockCourseData();
    renderCourseWorkspace();
    await waitFor(() => {
      const buttons = screen.getAllByRole("button");
      const hasNext = buttons.some((b) =>
        b.textContent?.includes("Siguiente") || b.getAttribute("aria-label")?.includes("Siguiente")
      );
      if (!hasNext) {
        expect(screen.getByText(/siguiente/i)).toBeDefined();
      }
    }, { timeout: 5000 });
  });
});
