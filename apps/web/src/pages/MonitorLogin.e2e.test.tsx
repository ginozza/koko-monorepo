import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import MonitorLogin from "@/pages/MonitorLogin";

const apiResponse = (payload: unknown, ok = true, status = 200) =>
  Promise.resolve({
    ok,
    status,
    json: async () => payload,
  } as Response);

describe("MonitorLogin e2e role gates", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("blocks learner credentials and keeps user out of monitor dashboard", async () => {
    const calledUrls: string[] = [];

    vi.spyOn(global, "fetch").mockImplementation((input, init) => {
      const url = String(input);
      const method = init?.method || "GET";
      calledUrls.push(`${method}:${url}`);

      if (url.endsWith("/auth/me") && method === "GET") {
        return apiResponse({}, false, 401);
      }

      if (url.endsWith("/auth/monitor/login") && method === "POST") {
        return apiResponse({ error: "insufficient role" }, false, 403);
      }

      return apiResponse({}, false, 404);
    });

    render(
      <MemoryRouter initialEntries={["/monitor/login"]}>
        <Routes>
          <Route path="/monitor/login" element={<MonitorLogin />} />
          <Route path="/monitor/dashboard" element={<div>Monitor dashboard page</div>} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText("Correo"), { target: { value: "user@bajonivel.dev" } });
    fireEvent.change(screen.getByLabelText("Contraseña"), { target: { value: "user123" } });
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));

    await screen.findByText("Este acceso es solo para monitores.");
    expect(screen.queryByText("Monitor dashboard page")).not.toBeInTheDocument();
  });

  it("allows instructor credentials and redirects to monitor dashboard", async () => {
    vi.spyOn(global, "fetch").mockImplementation((input, init) => {
      const url = String(input);
      const method = init?.method || "GET";

      if (url.endsWith("/auth/me") && method === "GET") {
        return apiResponse({}, false, 401);
      }

      if (url.endsWith("/auth/monitor/login") && method === "POST") {
        return apiResponse({ user: { role: "instructor" } });
      }

      return apiResponse({}, false, 404);
    });

    render(
      <MemoryRouter initialEntries={["/monitor/login"]}>
        <Routes>
          <Route path="/monitor/login" element={<MonitorLogin />} />
          <Route path="/monitor/dashboard" element={<div>Monitor dashboard page</div>} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText("Correo"), { target: { value: "instructor@bajonivel.dev" } });
    fireEvent.change(screen.getByLabelText("Contraseña"), { target: { value: "instructor123" } });
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));

    await waitFor(() => {
      expect(screen.getByText("Monitor dashboard page")).toBeInTheDocument();
    });
  });
});
