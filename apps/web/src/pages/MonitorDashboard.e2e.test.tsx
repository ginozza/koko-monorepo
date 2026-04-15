import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import MonitorDashboard from "@/pages/MonitorDashboard";

const apiResponse = (payload: unknown, ok = true, status = 200) =>
  Promise.resolve({
    ok,
    status,
    json: async () => payload,
  } as Response);

describe("MonitorDashboard e2e role guard", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("redirects learner role to learner dashboard", async () => {
    const calledUrls: string[] = [];

    vi.spyOn(global, "fetch").mockImplementation((input, init) => {
      const url = String(input);
      const method = init?.method || "GET";
      calledUrls.push(`${method}:${url}`);

      if (url.endsWith("/auth/me") && method === "GET") {
        return apiResponse({ role: "user" });
      }

      if (url.endsWith("/telemetry/access-attempts") && method === "POST") {
        return apiResponse({ status: "accepted" }, true, 202);
      }

      return apiResponse({}, false, 404);
    });

    render(
      <MemoryRouter initialEntries={["/monitor/dashboard"]}>
        <Routes>
          <Route path="/monitor/dashboard" element={<MonitorDashboard />} />
          <Route path="/dashboard" element={<div>Learner dashboard page</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("Learner dashboard page")).toBeInTheDocument();
    });
    expect(calledUrls.some((entry) => entry.includes("POST:http://localhost:8080/telemetry/access-attempts"))).toBe(true);
  });
});
