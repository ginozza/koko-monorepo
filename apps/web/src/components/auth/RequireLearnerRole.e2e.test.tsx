import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import RequireLearnerRole from "@/components/auth/RequireLearnerRole";

const apiResponse = (payload: unknown, ok = true, status = 200) =>
  Promise.resolve({
    ok,
    status,
    json: async () => payload,
  } as Response);

describe("RequireLearnerRole e2e", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("redirects instructor role to monitor dashboard and reports attempt", async () => {
    const calledUrls: string[] = [];

    vi.spyOn(global, "fetch").mockImplementation((input, init) => {
      const url = String(input);
      const method = init?.method || "GET";
      calledUrls.push(`${method}:${url}`);

      if (url.endsWith("/auth/me") && method === "GET") {
        return apiResponse({ role: "instructor" });
      }

      if (url.endsWith("/telemetry/access-attempts") && method === "POST") {
        return apiResponse({ status: "accepted" }, true, 202);
      }

      return apiResponse({}, false, 404);
    });

    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Routes>
          <Route
            path="/dashboard"
            element={
              <RequireLearnerRole target="/dashboard">
                <div>Dashboard usuario</div>
              </RequireLearnerRole>
            }
          />
          <Route path="/monitor/dashboard" element={<div>Monitor dashboard page</div>} />
          <Route path="/admin/dashboard" element={<div>Admin dashboard page</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("Monitor dashboard page")).toBeInTheDocument();
    });

    expect(calledUrls.some((entry) => entry.includes("/api/telemetry/access-attempts"))).toBe(true);
  });

  it("redirects admin role to admin dashboard and reports attempt", async () => {
    const calledUrls: string[] = [];

    vi.spyOn(global, "fetch").mockImplementation((input, init) => {
      const url = String(input);
      const method = init?.method || "GET";
      calledUrls.push(`${method}:${url}`);

      if (url.endsWith("/auth/me") && method === "GET") {
        return apiResponse({ role: "admin" });
      }

      if (url.endsWith("/telemetry/access-attempts") && method === "POST") {
        return apiResponse({ status: "accepted" }, true, 202);
      }

      return apiResponse({}, false, 404);
    });

    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Routes>
          <Route
            path="/dashboard"
            element={
              <RequireLearnerRole target="/dashboard">
                <div>Dashboard usuario</div>
              </RequireLearnerRole>
            }
          />
          <Route path="/monitor/dashboard" element={<div>Monitor dashboard page</div>} />
          <Route path="/admin/dashboard" element={<div>Admin dashboard page</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("Admin dashboard page")).toBeInTheDocument();
    });

    expect(calledUrls.some((entry) => entry.includes("/api/telemetry/access-attempts"))).toBe(true);
  });

  it("allows learner role to keep user route", async () => {
    vi.spyOn(global, "fetch").mockImplementation((input, init) => {
      const url = String(input);
      const method = init?.method || "GET";

      if (url.endsWith("/auth/me") && method === "GET") {
        return apiResponse({ role: "user" });
      }

      return apiResponse({}, false, 404);
    });

    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Routes>
          <Route
            path="/dashboard"
            element={
              <RequireLearnerRole target="/dashboard">
                <div>Dashboard usuario</div>
              </RequireLearnerRole>
            }
          />
          <Route path="/monitor/dashboard" element={<div>Monitor dashboard page</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("Dashboard usuario")).toBeInTheDocument();
    });
  });

  it("allows admin role when allowAdmin is enabled", async () => {
    vi.spyOn(global, "fetch").mockImplementation((input, init) => {
      const url = String(input);
      const method = init?.method || "GET";

      if (url.endsWith("/auth/me") && method === "GET") {
        return apiResponse({ role: "admin" });
      }

      return apiResponse({}, false, 404);
    });

    render(
      <MemoryRouter initialEntries={["/community"]}>
        <Routes>
          <Route
            path="/community"
            element={
              <RequireLearnerRole target="/community" allowAdmin>
                <div>Comunidad admin</div>
              </RequireLearnerRole>
            }
          />
          <Route path="/admin/dashboard" element={<div>Admin dashboard page</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("Comunidad admin")).toBeInTheDocument();
    });
  });

  it("allows instructor role when allowInstructor is enabled", async () => {
    vi.spyOn(global, "fetch").mockImplementation((input, init) => {
      const url = String(input);
      const method = init?.method || "GET";

      if (url.endsWith("/auth/me") && method === "GET") {
        return apiResponse({ role: "instructor" });
      }

      return apiResponse({}, false, 404);
    });

    render(
      <MemoryRouter initialEntries={["/profile"]}>
        <Routes>
          <Route
            path="/profile"
            element={
              <RequireLearnerRole target="/profile" allowInstructor>
                <div>Perfil monitor</div>
              </RequireLearnerRole>
            }
          />
          <Route path="/monitor/dashboard" element={<div>Monitor dashboard page</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("Perfil monitor")).toBeInTheDocument();
    });
  });
});
