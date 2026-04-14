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

  it("redirects monitor role to monitor dashboard and reports attempt", async () => {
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
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("Monitor dashboard page")).toBeInTheDocument();
    });

    expect(calledUrls.some((entry) => entry.includes("POST:http://localhost:8080/telemetry/access-attempts"))).toBe(true);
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
});
