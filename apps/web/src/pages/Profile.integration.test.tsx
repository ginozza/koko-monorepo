import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import Profile from "@/pages/Profile";

vi.mock("@/hooks/use-toast", () => ({
  toast: vi.fn(),
}));

const apiResponse = (payload: unknown, ok = true, status = 200) =>
  Promise.resolve({
    ok,
    status,
    json: async () => payload,
  } as Response);

describe("Profile integration", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders xp, skill hexagon and enrolled courses", async () => {
    const fetchMock = vi.spyOn(global, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.endsWith("/auth/me")) {
        return apiResponse({
          id: "u-base",
          name: "Estudiante Base",
          username: "hornoautomatamago",
          university: "Universidad del Valle",
          bio: "bio inicial",
          links: ["https://github.com/horno"],
          email: "user@koko.dev",
          role: "user",
          plan: "base",
          avatarPreset: 2,
        });
      }
      if (url.endsWith("/progress/me")) {
        return apiResponse({
          globalXp: 210,
          domainXp: {
            compilers: 120,
            "operating-systems": 60,
            ai: 30,
          },
          level: 2,
          streak: 5,
          achievements: ["Primer Commit Mental"],
        });
      }
      if (url.endsWith("/progress/courses")) {
        return apiResponse([
          {
            courseId: "compilers-introduccion-a-compiladores-9lfe2",
            completed: false,
            updatedAt: "2026-04-12T10:00:00Z",
          },
        ]);
      }
      if (url.endsWith("/guided-courses")) {
        return apiResponse({ items: [
          { id: "compilers-introduccion-a-compiladores-9lfe2", title: "Introducción a Compiladores" },
        ]});
      }
      return apiResponse({}, false, 404);
    });

    render(
      <MemoryRouter>
        <Profile />
      </MemoryRouter>,
    );

    await screen.findByText("XP Global");
    expect(screen.getAllByText("210").length).toBeGreaterThan(0);
    expect(screen.getByTestId("skill-hexagon")).toBeInTheDocument();
    expect(screen.getByText("Cursos inscritos actuales")).toBeInTheDocument();
    expect(screen.getByText("Introducción a Compiladores")).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalled();
  });

  it("submits editable profile data with Guardar", async () => {
    let capturedPatchBody: Record<string, unknown> | null = null;

    vi.spyOn(global, "fetch").mockImplementation((input, init) => {
      const url = String(input);
      const method = init?.method || "GET";

      if (url.endsWith("/auth/me") && method === "GET") {
        return apiResponse({
          id: "u-base",
          name: "Estudiante Base",
          username: "hornoautomatamago",
          university: "Universidad del Valle",
          bio: "bio inicial",
          links: ["https://github.com/horno"],
          email: "user@koko.dev",
          role: "user",
          plan: "base",
          avatarPreset: 2,
        });
      }
      if (url.endsWith("/progress/me") && method === "GET") {
        return apiResponse({
          globalXp: 210,
          domainXp: {
            compilers: 120,
            "operating-systems": 60,
            ai: 30,
          },
          level: 2,
          streak: 5,
          achievements: ["Primer Commit Mental"],
        });
      }
      if (url.endsWith("/progress/courses") && method === "GET") {
        return apiResponse([]);
      }
      if (url.endsWith("/auth/profile") && method === "PATCH") {
        capturedPatchBody = JSON.parse(String(init?.body || "{}"));
        return apiResponse({
          id: "u-base",
          name: capturedPatchBody.name,
          username: capturedPatchBody.username,
          university: capturedPatchBody.university,
          bio: capturedPatchBody.bio,
          links: capturedPatchBody.links,
          email: capturedPatchBody.email,
          role: "user",
          plan: "base",
          avatarPreset: capturedPatchBody.avatarPreset,
        });
      }

      return apiResponse({}, false, 404);
    });

    render(
      <MemoryRouter>
        <Profile />
      </MemoryRouter>,
    );

    await screen.findByText("Editar perfil");

    fireEvent.change(screen.getByLabelText("Nombre visible"), { target: { value: "Kernel Nomada" } });
    fireEvent.change(screen.getByLabelText("Correo"), { target: { value: "kernel@koko.dev" } });
    fireEvent.change(screen.getByLabelText("Universidad (opcional)"), { target: { value: "Universidad Nacional" } });
    fireEvent.change(screen.getByLabelText("Descripción"), { target: { value: "Aprendo sistemas con proyectos reales." } });

    const linkInputs = screen.getAllByPlaceholderText(/https:\/\/tu-link-/i);
    fireEvent.change(linkInputs[0], { target: { value: "https://github.com/kernel-nomada" } });

    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    await waitFor(() => {
      expect(capturedPatchBody).not.toBeNull();
    });

    expect(capturedPatchBody?.name).toBe("Kernel Nomada");
    expect(capturedPatchBody?.email).toBe("kernel@koko.dev");
    expect(capturedPatchBody?.university).toBe("Universidad Nacional");
    expect(capturedPatchBody?.bio).toBe("Aprendo sistemas con proyectos reales.");
    expect(capturedPatchBody?.links).toEqual(["https://github.com/kernel-nomada"]);
    expect(capturedPatchBody?.username).toBe("hornoautomatamago");
  });
});
