import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/contexts/AuthContext";
import LiveMentoring from "./LiveMentoring";

function mockApiResponse(payload: unknown, ok = true, status = 200) {
  return Promise.resolve({ ok, status, json: async () => payload } as Response);
}

function renderLiveMentoring() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <LiveMentoring />
        </AuthProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
}

function mockMentoringEndpoints(options?: {
  user?: unknown;
  sessions?: unknown;
}) {
  vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
    const url = String(input);
    if (url.includes("/auth/me")) {
      return mockApiResponse(options?.user ?? {
        id: "u1", email: "test@koko.dev", role: "user", plan: "pro", name: "Test User",
      });
    }
    if (url.includes("/sessions") && url.includes("/poll")) {
      return mockApiResponse({ options: [] });
    }
    if (url.includes("/sessions")) {
      return mockApiResponse(options?.sessions ?? []);
    }
    return mockApiResponse({}, false, 404);
  });
}

beforeEach(() => {
  vi.restoreAllMocks();
});

describe("LiveMentoring", () => {
  it("renders the page heading after loading", async () => {
    mockMentoringEndpoints();
    renderLiveMentoring();

    await waitFor(() => {
      expect(screen.getByText(/mentorías universitarias/i)).toBeDefined();
    });
  });

  it("shows empty state when no sessions", async () => {
    mockMentoringEndpoints({ sessions: [] });
    renderLiveMentoring();

    await waitFor(() => {
      expect(screen.getByText(/mentorías universitarias/i)).toBeDefined();
    });

    await waitFor(() => {
      expect(screen.getByText(/no hay sesiones/i)).toBeDefined();
    });
  });

  it("shows session cards with titles", async () => {
    mockMentoringEndpoints({
      sessions: [
        {
          id: "s1", monitorId: "m1", monitorName: "Monitor Uno", monitorUsername: "mon1",
          courseId: "gc-1", title: "Sesión de Compiladores", description: "Repaso de parsing",
          platform: "meet", sessionUrl: "https://meet.google.com/abc",
          scheduledAt: new Date(Date.now() + 86400000).toISOString(),
          durationMinutes: 60, status: "upcoming",
        },
        {
          id: "s2", monitorId: "m2", monitorName: "Monitor Dos", monitorUsername: "mon2",
          courseId: "gc-2", title: "Sesión de SO", description: "Procesos e hilos",
          platform: "zoom", sessionUrl: "https://zoom.us/j/123",
          scheduledAt: new Date(Date.now() - 86400000).toISOString(),
          durationMinutes: 90, status: "ended", recordingUrl: "https://youtube.com/watch?v=abc",
        },
      ],
    });
    renderLiveMentoring();

    await waitFor(() => {
      expect(screen.getByText(/mentorías universitarias/i)).toBeDefined();
    });

    await waitFor(() => {
      expect(screen.getByText("Sesión de Compiladores")).toBeDefined();
    });

    expect(screen.getByText("Sesión de SO")).toBeDefined();
  });

  it("shows 'Grabaciones Anteriores' section for past sessions", async () => {
    mockMentoringEndpoints({
      sessions: [
        {
          id: "s-old", monitorId: "m1", monitorName: "Monitor", monitorUsername: "mon",
          courseId: "gc-1", title: "Old Session", description: "Past",
          platform: "meet", sessionUrl: "https://meet.google.com/old",
          scheduledAt: new Date(Date.now() - 86400000 * 7).toISOString(),
          durationMinutes: 60, status: "ended", recordingUrl: "https://youtube.com/watch?v=old",
        },
      ],
    });
    renderLiveMentoring();

    await waitFor(() => {
      expect(screen.getByText(/mentorías universitarias/i)).toBeDefined();
    });

    await waitFor(() => {
      expect(screen.getByText(/grabaciones anteriores/i)).toBeDefined();
    });
  });

  it("shows 'Agendar sesión' button for admin users", async () => {
    mockMentoringEndpoints({
      user: { id: "admin1", email: "admin@koko.dev", role: "admin", plan: "pro", name: "Admin" },
    });
    renderLiveMentoring();

    await waitFor(() => {
      expect(screen.getByText(/mentorías universitarias/i)).toBeDefined();
    });

    await waitFor(() => {
      expect(screen.getByText(/agendar sesión/i)).toBeDefined();
    });
  });

  it("shows 'Agendar sesión' button for instructor users", async () => {
    mockMentoringEndpoints({
      user: { id: "instructor1", email: "inst@koko.dev", role: "instructor", plan: "pro", name: "Instructor" },
    });
    renderLiveMentoring();

    await waitFor(() => {
      expect(screen.getByText(/mentorías universitarias/i)).toBeDefined();
    });

    await waitFor(() => {
      expect(screen.getByText(/agendar sesión/i)).toBeDefined();
    });
  });

  it("does not show 'Agendar sesión' for regular users", async () => {
    mockMentoringEndpoints();
    renderLiveMentoring();

    await waitFor(() => {
      expect(screen.getByText(/mentorías universitarias/i)).toBeDefined();
    });

    await waitFor(() => {
      expect(screen.queryByText(/agendar sesión/i)).toBeFalsy();
    });
  });
});
