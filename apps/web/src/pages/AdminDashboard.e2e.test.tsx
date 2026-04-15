import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import AdminDashboard from "@/pages/AdminDashboard";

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
          name: "Admin BAJONIVEL",
          username: "nucleocatedratico",
          role: "admin",
          plan: "guided",
          avatarPreset: 0,
        });
      }

      if (url.endsWith("/admin/metrics")) {
        return apiResponse({
          counts: { users: 5, communityReports: 2 },
          averageGlobalXp: 320,
          plans: { base: 3, guided: 2 },
        });
      }

      if (url.endsWith("/admin/users")) {
        return apiResponse([
          {
            id: "u-admin",
            name: "Admin BAJONIVEL",
            username: "nucleocatedratico",
            email: "admin@bajonivel.dev",
            role: "admin",
            plan: "guided",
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
            plan: "guided",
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

    render(
      <MemoryRouter>
        <AdminDashboard />
      </MemoryRouter>,
    );

    await screen.findByText("Dashboard Admin");
    expect(screen.getByText("Pagos")).toBeInTheDocument();
    expect(screen.getByText("Auditoria y logs")).toBeInTheDocument();
    expect(screen.getByText("Solicitudes LMS monitor a admin")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Resolver" }));
    fireEvent.click(screen.getByRole("button", { name: "Aprobar" }));
    fireEvent.click(screen.getByRole("button", { name: "Guardar rate limit" }));

    await waitFor(() => {
      expect(calledUrls.some((item) => item.includes("POST:http://localhost:8080/instructor/reports/r-1/resolve"))).toBe(true);
      expect(calledUrls.some((item) => item.includes("POST:http://localhost:8080/admin/proposals/proposal-1/approve"))).toBe(true);
      expect(calledUrls.some((item) => item.includes("PATCH:http://localhost:8080/admin/rate-limit/auth"))).toBe(true);
    });
  });
});
