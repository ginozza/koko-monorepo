import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import Dashboard from "@/pages/Dashboard";

const apiResponse = (payload: unknown, ok = true, status = 200) =>
  Promise.resolve({
    ok,
    status,
    json: async () => payload,
  } as Response);

describe("Dashboard e2e role flows", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows learner dashboard with rankings and shop actions", async () => {
    vi.spyOn(global, "fetch").mockImplementation((input) => {
      const url = String(input);

      if (url.endsWith("/auth/me")) {
        return apiResponse({
          id: "u-1",
          name: "Aprendiz",
          username: "aprendizbn",
          role: "user",
          plan: "base",
          avatarPreset: 1,
        });
      }
      if (url.endsWith("/progress/me")) {
        return apiResponse({ globalXp: 120, level: 2, streak: 3, achievements: [] });
      }
      if (url.endsWith("/progress/courses")) {
        return apiResponse([
          { courseId: "compilers-base-text", completed: false, updatedAt: "2026-04-12T10:00:00Z" },
        ]);
      }
      if (url.endsWith("/community/posts")) {
        return apiResponse([{ id: "p-1" }, { id: "p-2" }]);
      }
      if (url.includes("/progress/rankings")) {
        return apiResponse([
          {
            rank: 1,
            userId: "u-1",
            name: "Aprendiz",
            username: "aprendizbn",
            avatarPreset: 1,
            globalXp: 120,
          },
        ]);
      }
      if (url.endsWith("/shop/me")) {
        return apiResponse({
          xp: 120,
          items: [
            { id: "badge-1", name: "Badge 1", xpPrice: 200 },
            { id: "frame-1", name: "Frame 1", xpPrice: 90 },
          ],
          unlockedItems: ["frame-1"],
        });
      }
      if (url.includes("/progress/activity/me")) {
        return apiResponse([
          {
            id: "a-1",
            action: "save_course_progress",
            entityId: "compilers-base-text",
            createdAt: "2026-04-12T11:00:00Z",
          },
        ]);
      }

      return apiResponse({}, false, 404);
    });

    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>,
    );

    await screen.findByText("Top rankings");
    expect(screen.getByText("Gastar XP en tienda")).toBeInTheDocument();
    expect(screen.getByText("Ranking actual: #1")).toBeInTheDocument();
  });

  it("shows instructor dashboard without shop and rankings", async () => {
    const calledUrls: string[] = [];

    vi.spyOn(global, "fetch").mockImplementation((input) => {
      const url = String(input);
      calledUrls.push(url);

      if (url.endsWith("/auth/me")) {
        return apiResponse({
          id: "m-1",
          name: "Monitor",
          username: "monitorbn",
          role: "instructor",
          plan: "guided",
          avatarPreset: 2,
        });
      }
      if (url.includes("/instructor/reviews")) {
        return apiResponse([
          {
            ticketId: "r-1",
            source: "community-report",
            topic: "Posible plagio en solucion",
            createdAt: "2026-04-12T09:00:00Z",
          },
        ]);
      }
      if (url.includes("/instructor/reports/history")) {
        return apiResponse([
          {
            id: "h-1",
            reason: "Contenido fuera de lineamientos",
            status: "resolved",
            createdAt: "2026-04-10T15:00:00Z",
          },
        ]);
      }
      if (url.endsWith("/live/rooms")) {
        return apiResponse([
          {
            roomId: "os-live-1",
            title: "Mentoria SO",
            topic: "Deadlocks",
            participantCount: 8,
            updatedAt: "2026-04-12T12:00:00Z",
          },
        ]);
      }
      if (url.includes("/instructor/proposals/mine")) {
        return apiResponse([
          {
            id: "proposal-1",
            operation: "update",
            entityId: "content-so-fairness",
            target: "content",
            title: "Solicitud LMS Editar Contenido: Lab fairness",
            summary: "Agregar ejercicios sobre fairness.",
            status: "pending",
            updatedAt: "2026-04-12T12:00:00Z",
            createdAt: "2026-04-12T12:00:00Z",
          },
        ]);
      }
      if (url.endsWith("/instructor/proposals")) {
        return apiResponse({ status: "pending" });
      }

      return apiResponse({}, false, 404);
    });

    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>,
    );

    await screen.findByText("Cola de revision");
    expect(screen.getByText("Accesos del monitor")).toBeInTheDocument();
    expect(screen.getByText("Solicitudes LMS de contenido")).toBeInTheDocument();
    expect(screen.queryByText("Top rankings")).not.toBeInTheDocument();
    expect(screen.queryByText("Gastar XP en tienda")).not.toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText("ID tecnico (ej: content-so-scheduler-2)"), {
      target: { value: "content-so-fairness" },
    });
    fireEvent.change(screen.getByPlaceholderText("Titulo de la propuesta"), {
      target: { value: "Lab fairness scheduler" },
    });
    fireEvent.change(screen.getByPlaceholderText("IDs monitor separados por coma (ej: u-instructor,monitor.comp)"), {
      target: { value: "u-instructor,monitor-ops" },
    });
    fireEvent.change(screen.getByPlaceholderText("Resume objetivo, alcance y criterio de aprobacion para la solicitud LMS."), {
      target: { value: "Propuesta para laboratorio de fairness con casos comparativos." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Enviar solicitud LMS" }));

    await waitFor(() => {
      expect(calledUrls.some((url) => url.includes("/instructor/proposals"))).toBe(true);
      expect(calledUrls.some((url) => url.includes("/shop/me"))).toBe(false);
      expect(calledUrls.some((url) => url.includes("/progress/rankings"))).toBe(false);
    });
  });
});
