import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import AdminDashboard from "@/pages/AdminDashboard";
import { AuthContext } from "@/contexts/AuthContext";
import type { User } from "@/contexts/AuthContext";

const adminUser: User = {
  id: "u-admin",
  name: "Admin Koko",
  username: "nucleocatedratico",
  email: "admin@koko.dev",
  role: "admin",
  plan: "pro",
  avatarPreset: 0,
};

const mockAuth = (user: User | null = adminUser, loading = false) => ({
  user,
  loading,
  error: null,
  refreshUser: async () => {},
  logout: async () => {},
});

const renderWithAuth = (ui: React.ReactElement) =>
  render(
    <AuthContext.Provider value={mockAuth()}>
      <MemoryRouter>{ui}</MemoryRouter>
    </AuthContext.Provider>,
  );

const apiResponse = (payload: unknown, ok = true, status = 200) =>
  Promise.resolve({
    ok,
    status,
    json: async () => payload,
  } as Response);

describe("AdminDashboard e2e", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders admin operational tables and resolves incident tickets", async () => {
    const calledUrls: string[] = [];

    vi.spyOn(global, "fetch").mockImplementation((input, init) => {
      const url = String(input);
      const method = init?.method || "GET";
      calledUrls.push(`${method}:${url}`);

      if (url.endsWith("/auth/me") && method === "GET") {
        return apiResponse({
          id: "u-admin",
          name: "Admin Koko",
          username: "nucleocatedratico",
          role: "admin",
          plan: "pro",
          avatarPreset: 0,
        });
      }

      if (url.endsWith("/admin/metrics")) {
        return apiResponse({
          counts: { users: 5, communityReports: 2 },
          averageGlobalXp: 320,
          plans: { base: 3, pro: 2, plus: 0, free_trial: 0 },
        });
      }

      if (url.endsWith("/admin/users")) {
        return apiResponse([
          {
            id: "u-admin",
            name: "Admin Koko",
            username: "nucleocatedratico",
            email: "admin@koko.dev",
            role: "admin",
            plan: "pro",
            globalXp: 1200,
            level: 5,
            streak: 21,
          },
        ]);
      }

      if (url.endsWith("/admin/payments")) {
        return apiResponse([
          {
            id: "pay-1",
            userId: "u-admin",
            plan: "pro",
            amountCop: 89000,
            status: "pending",
            createdAt: "2026-04-12T12:00:00Z",
          },
        ]);
      }

      if (url.endsWith("/admin/audit-logs")) {
        return apiResponse([
          {
            id: "audit-1",
            actorId: "u-admin",
            action: "client_error",
            entity: "frontend",
            entityId: "/live/monitorias",
            createdAt: "2026-04-12T13:00:00Z",
          },
        ]);
      }

      if (url.includes("/admin/proposals") && method === "GET") {
        return apiResponse([
          {
            id: "proposal-1",
            authorId: "u-admin",
            authorName: "@nucleocatedratico",
            target: "content",
            operation: "update",
            entityId: "content-so-scheduler-lab",
            title: "Solicitud LMS Editar Contenido: Lab scheduler",
            summary: "Agregar laboratorio guiado sobre fairness del scheduler.",
            status: "pending",
            updatedAt: "2026-04-12T14:10:00Z",
          },
        ]);
      }

      if (url.endsWith("/admin/rate-limit/auth") && method === "GET") {
        return apiResponse({ windowSeconds: 300, maxEvents: 20 });
      }

      if (url.endsWith("/admin/rate-limit/auth") && method === "PATCH") {
        return apiResponse({ windowSeconds: 180, maxEvents: 12 });
      }

      if (url.includes("/instructor/reviews")) {
        return apiResponse([
          {
            ticketId: "r-1",
            source: "community-report",
            topic: "Contenido ofensivo",
            createdAt: "2026-04-12T14:00:00Z",
          },
        ]);
      }

      if (url.includes("/instructor/reports/history")) {
        return apiResponse([
          {
            id: "h-1",
            reason: "Contenido ofensivo",
            status: "open",
            createdAt: "2026-04-12T14:00:00Z",
          },
        ]);
      }

      if (url.includes("/instructor/reports/r-1/resolve") && method === "POST") {
        return apiResponse({ status: "resolved" });
      }

      if (url.includes("/admin/proposals/proposal-1/approve") && method === "POST") {
        return apiResponse({ status: "approved" });
      }

      return apiResponse({}, false, 404);
    });

    renderWithAuth(<AdminDashboard />);

    await screen.findByText("Dashboard Admin");
    expect(screen.getByText("Pagos")).toBeInTheDocument();
    expect(screen.getByText("Auditoria y logs")).toBeInTheDocument();
    expect(screen.getByText(/solicitudes LMS pendientes/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Resolver" }));
    fireEvent.click(screen.getByRole("button", { name: "Aprobar" }));
    fireEvent.click(screen.getByRole("button", { name: "Guardar rate limit" }));

    await waitFor(() => {
      expect(calledUrls.some((item) => item.includes("POST:/api/instructor/reports/r-1/resolve"))).toBe(true);
      expect(calledUrls.some((item) => item.includes("POST:/api/admin/proposals/proposal-1/approve"))).toBe(true);
      expect(calledUrls.some((item) => item.includes("PATCH:/api/admin/rate-limit/auth"))).toBe(true);
    });
  });

  it("publishes target version and rollbacks base version from catalog panel", async () => {
    const calledUrls: string[] = [];
    let publishedVersion = 0;

    vi.spyOn(global, "fetch").mockImplementation((input, init) => {
      const url = String(input);
      const method = init?.method || "GET";
      calledUrls.push(`${method}:${url}`);

      if (url.endsWith("/auth/me") && method === "GET") {
        return apiResponse({
          id: "u-admin",
          name: "Admin Koko",
          username: "nucleocatedratico",
          role: "admin",
          plan: "pro",
          avatarPreset: 0,
        });
      }

      if (url.endsWith("/admin/metrics")) {
        return apiResponse({
          counts: { users: 2, communityReports: 0 },
          averageGlobalXp: 180,
          plans: { base: 1, pro: 1, plus: 0, free_trial: 0 },
        });
      }

      if (url.endsWith("/admin/users")) {
        return apiResponse([
          {
            id: "u-admin",
            name: "Admin Koko",
            username: "nucleocatedratico",
            email: "admin@koko.dev",
            role: "admin",
            plan: "pro",
            globalXp: 1200,
            level: 5,
            streak: 21,
          },
        ]);
      }

      if (url.endsWith("/admin/monitors")) {
        return apiResponse([]);
      }

      if (url.endsWith("/admin/monitors/metrics")) {
        return apiResponse([]);
      }

      if (url.endsWith("/admin/payments")) {
        return apiResponse([]);
      }

      if (url.endsWith("/admin/audit-logs")) {
        return apiResponse([]);
      }

      if (url.includes("/instructor/reviews")) {
        return apiResponse([]);
      }

      if (url.includes("/instructor/reports/history")) {
        return apiResponse([]);
      }

      if (url.includes("/admin/proposals") && method === "GET") {
        return apiResponse([]);
      }

      if (url.includes("/admin/content/catalog/versions") && method === "GET") {
        return apiResponse([
          { version: 2, actorId: "u-admin", createdAt: "2026-04-14T12:00:00Z" },
          { version: 1, actorId: "u-admin", createdAt: "2026-04-13T12:00:00Z" },
        ]);
      }

      if (url.endsWith("/admin/content/catalog/state") && method === "GET") {
        return apiResponse({ latestVersion: 2, publishedVersion });
      }

      if (url.includes("/admin/content/catalog/compare") && method === "GET") {
        return apiResponse({
          baseVersion: 1,
          targetVersion: 2,
          base: { courseCount: 1, classCount: 1, activityCount: 1 },
          target: { courseCount: 2, classCount: 2, activityCount: 3 },
          addedCourseIds: ["compilers-intro"],
          removedCourseIds: [],
          modifiedCourseIds: ["so-core"],
        });
      }

      if (url.endsWith("/admin/content/catalog/publish") && method === "POST") {
        publishedVersion = 2;
        return apiResponse({ status: "ok" });
      }

      if (url.endsWith("/admin/content/catalog/rollback") && method === "POST") {
        publishedVersion = 1;
        return apiResponse({ status: "ok" });
      }

      if (url.endsWith("/admin/rate-limit/auth") && method === "GET") {
        return apiResponse({ windowSeconds: 300, maxEvents: 20 });
      }

      return apiResponse({}, false, 404);
    });

    renderWithAuth(<AdminDashboard />);

    await screen.findByText("Versionado del catalogo LMS");

    fireEvent.change(screen.getByPlaceholderText("Razon operativa (ej. rollback por error en laboratorios de compiladores)"), {
      target: { value: "Publicacion controlada para despliegue academico." },
    });
    fireEvent.change(screen.getByPlaceholderText("Escribe PUBLICAR o ROLLBACK segun accion"), {
      target: { value: "PUBLICAR" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Publicar v2" }));
    await waitFor(() => {
      expect(calledUrls.some((item) => item.includes("POST:/api/admin/content/catalog/publish"))).toBe(true);
    });

    fireEvent.change(screen.getByPlaceholderText("Razon operativa (ej. rollback por error en laboratorios de compiladores)"), {
      target: { value: "Rollback por ajuste de secuencia en clases." },
    });
    fireEvent.change(screen.getByPlaceholderText("Escribe PUBLICAR o ROLLBACK segun accion"), {
      target: { value: "ROLLBACK" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Rollback a v1" }));
    await waitFor(() => {
      expect(calledUrls.some((item) => item.includes("POST:/api/admin/content/catalog/rollback"))).toBe(true);
    });

    await waitFor(() => {
      expect(screen.getByText("Rollback aplicado hacia v1.")).toBeInTheDocument();
    });
  });
});
