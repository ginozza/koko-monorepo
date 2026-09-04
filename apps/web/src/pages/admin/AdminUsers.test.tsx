import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/contexts/AuthContext";
import AdminUsers from "./AdminUsers";

const mockUsers = [
  {
    id: "u-admin",
    name: "Admin Principal",
    username: "admin",
    email: "admin@kokoacademy.xyz",
    role: "admin",
    plan: "pro",
    isActive: true,
    globalXp: 1000,
    level: 5,
    streak: 10,
    hoursTaught: 0,
    monitorCourseIds: [],
  },
  {
    id: "u-monitor-1",
    name: "Juan Monitor",
    username: "jsimancas.monitor",
    email: "jsimancas+monitor@kokoacademy.xyz",
    role: "instructor",
    plan: "base",
    isActive: true,
    globalXp: 500,
    level: 3,
    streak: 4,
    hoursTaught: 12,
    monitorCourseIds: ["c-os"],
  },
  {
    id: "u-monitor-2",
    name: "Segundo Monitor",
    username: "instructor",
    email: "instructor@koko.edu",
    role: "instructor",
    plan: "base",
    isActive: true,
    globalXp: 200,
    level: 2,
    streak: 1,
    hoursTaught: 5,
    monitorCourseIds: [],
  },
  {
    id: "u-student-1",
    name: "Estudiante Normal",
    username: "estudiante1",
    email: "student@koko.edu",
    role: "user",
    plan: "base",
    isActive: true,
    globalXp: 50,
    level: 1,
    streak: 2,
    hoursTaught: 0,
    monitorCourseIds: [],
  },
];

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
    const url = String(input);
    if (url.includes("/api/admin/users")) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => mockUsers,
      } as Response);
    }
    if (url.includes("/api/auth/me")) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => ({
          id: "u-admin",
          username: "admin",
          role: "admin",
        }),
      } as Response);
    }
    return Promise.resolve({
      ok: true,
      status: 200,
      json: async () => ({}),
    } as Response);
  });
});

function renderAdminUsers() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <AdminUsers />
        </AuthProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
}

describe("AdminUsers", () => {
  it("renders all user roles including admin and monitors by default", async () => {
    renderAdminUsers();

    await waitFor(() => {
      expect(screen.getByText("@admin")).toBeInTheDocument();
      expect(screen.getByText("@jsimancas.monitor")).toBeInTheDocument();
      expect(screen.getByText("@instructor")).toBeInTheDocument();
      expect(screen.getByText("@estudiante1")).toBeInTheDocument();
    });

    // Verifies role badges
    expect(screen.getByText("Admin")).toBeInTheDocument();
    expect(screen.getAllByText("Monitor").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("Estudiante")).toBeInTheDocument();
  });
});
