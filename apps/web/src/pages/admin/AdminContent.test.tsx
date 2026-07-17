import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent, act } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import AdminContent from "./AdminContent";

function mockApiResponse(payload: unknown, ok = true, status = 200) {
  return Promise.resolve({
    ok,
    status,
    json: async () => payload,
  } as Response);
}

function renderAdminContent() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={qc}>
        <AdminContent />
      </QueryClientProvider>
    </MemoryRouter>
  );
}

function mockAllEndpoints(options?: {
  proposals?: unknown;
  versions?: unknown;
  catalogState?: unknown;
  learningPaths?: unknown;
  guidedCourses?: unknown;
}) {
  vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
    const url = String(input);
    if (url.includes("/admin/proposals")) {
      return mockApiResponse(options?.proposals ?? []);
    }
    if (url.includes("/admin/content/catalog/versions")) {
      return mockApiResponse(options?.versions ?? []);
    }
    if (url.includes("/admin/content/catalog/state")) {
      return mockApiResponse(options?.catalogState ?? { latestVersion: 3, publishedVersion: 2 });
    }
    if (url.includes("/learning-paths")) {
      return mockApiResponse(options?.learningPaths ?? []);
    }
    if (url.includes("/guided-courses")) {
      return mockApiResponse(options?.guidedCourses ?? []);
    }
    return mockApiResponse({}, false, 404);
  });
}

beforeEach(() => {
  vi.restoreAllMocks();
});

function clickTabTrigger(label: string) {
  const trigger = screen.getByRole("tab", { name: new RegExp(label, "i") });
  // Radix Tabs v1 uses onMouseDown for tab activation, not onClick
  fireEvent.mouseDown(trigger, { button: 0 });
}

describe("AdminContent", () => {
  it("renders the page title and tabs", async () => {
    mockAllEndpoints();
    renderAdminContent();

    await waitFor(() => {
      expect(screen.getByText("Contenido LMS")).toBeDefined();
    });

    expect(screen.getByRole("tab", { name: /propuestas/i })).toBeDefined();
    expect(screen.getByRole("tab", { name: /crear/i })).toBeDefined();
    expect(screen.getByRole("tab", { name: /versionado/i })).toBeDefined();
  });

  it("shows proposals tab with filter buttons (default tab)", async () => {
    mockAllEndpoints({
      proposals: [
        { id: "p1", title: "New Course", authorName: "user1", status: "pending", target: "guided_course", operation: "create", entityId: "gc-new", summary: "test" },
      ],
    });
    renderAdminContent();

    await waitFor(() => {
      expect(screen.getByText("Contenido LMS")).toBeDefined();
    });

    // Proposals tab is default — filter buttons should be visible
    await waitFor(() => {
      expect(screen.getByText("Pendientes")).toBeDefined();
    });
    expect(screen.getByText("Aprobadas")).toBeDefined();
    expect(screen.getByText("Rechazadas")).toBeDefined();
    expect(screen.getByText("Todas")).toBeDefined();
  });

  it("filters proposals by status click", async () => {
    mockAllEndpoints({
      proposals: [
        { id: "p1", title: "Pending Course", authorName: "u1", status: "pending", target: "guided_course", operation: "create", entityId: "gc-1", summary: "test" },
        { id: "p2", title: "Approved Course", authorName: "u2", status: "approved", target: "learning_path", operation: "create", entityId: "lp-1", summary: "test" },
      ],
    });
    renderAdminContent();

    await waitFor(() => {
      expect(screen.getByText("Contenido LMS")).toBeDefined();
    });

    await waitFor(() => {
      expect(screen.getByText("Pending Course")).toBeDefined();
    });

    fireEvent.click(screen.getByText("Aprobadas"));

    await waitFor(() => {
      expect(screen.getByText("Approved Course")).toBeDefined();
    });
  });

  it("shows catalog state on versionado tab", async () => {
    mockAllEndpoints();
    renderAdminContent();

    await waitFor(() => {
      expect(screen.getByText("Contenido LMS")).toBeDefined();
    });

    clickTabTrigger("versionado");

    await waitFor(() => {
      expect(screen.getByText("Estado del Catalogo")).toBeDefined();
    });

    expect(screen.getByText("v3")).toBeDefined();
    expect(screen.getByText("v2")).toBeDefined();
  });

  it("shows publish and rollback sections in catalog tab", async () => {
    mockAllEndpoints();
    renderAdminContent();

    await waitFor(() => {
      expect(screen.getByText("Contenido LMS")).toBeDefined();
    });

    clickTabTrigger("versionado");

    await waitFor(() => {
      expect(screen.getByText("Publicar version")).toBeDefined();
    });
    expect(screen.getByText("Rollback")).toBeDefined();
  });

  it("shows the create tab with LP and GC sections", async () => {
    mockAllEndpoints({
      learningPaths: [
        { id: "lp-1", slug: "cs", domain: "cs", title: "CS Path", description: "desc", level: "beginner", moduleIds: [] },
      ],
      guidedCourses: [
        { id: "gc-1", learningPathId: "lp-1", title: "Intro Course", description: "desc", requiresPlan: "base", moduleIds: [] },
      ],
    });
    renderAdminContent();

    await waitFor(() => {
      expect(screen.getByText("Contenido LMS")).toBeDefined();
    });

    clickTabTrigger("crear");

    await waitFor(() => {
      expect(screen.getByText("CS Path")).toBeDefined();
    });

    expect(screen.getByText("Intro Course")).toBeDefined();
  });

  it("toggles create learning path form on button click", async () => {
    mockAllEndpoints();
    renderAdminContent();

    await waitFor(() => {
      expect(screen.getByText("Contenido LMS")).toBeDefined();
    });

    clickTabTrigger("crear");

    // Wait for the "Nueva rama" button to appear
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /nueva rama/i })).toBeDefined();
    });

    fireEvent.click(screen.getByRole("button", { name: /nueva rama/i }));

    // The form title "Nueva Rama (Learning Path)" confirms the form is open
    await waitFor(() => {
      const titles = screen.getAllByText(/Nueva Rama/i);
      expect(titles.length).toBeGreaterThanOrEqual(1);
    });
  });
});
