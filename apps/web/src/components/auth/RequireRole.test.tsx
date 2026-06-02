/**
 * Tests for RequireRole — the unified route guard that reads from AuthContext
 * (no extra network fetch). Each test provides a mock AuthContext value so no
 * real API calls are made.
 */

import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import React from "react";

import RequireRole from "@/components/auth/RequireRole";
import { AuthContext } from "@/contexts/AuthContext";
import type { User } from "@/contexts/AuthContext";

// ---------------------------------------------------------------------------
// Helper: build a minimal AuthContext value
// ---------------------------------------------------------------------------

const makeAuth = (role: User["role"] | null, loading = false) => ({
  user: role
    ? ({
        id: "test-id",
        name: "Test User",
        username: "testuser",
        email: "test@example.com",
        role,
        plan: "base" as const,
      } satisfies User)
    : null,
  loading,
  error: null,
  refreshUser: async () => {},
  logout: async () => {},
});

const renderWithAuth = (
  authValue: ReturnType<typeof makeAuth>,
  element: React.ReactElement,
  extraRoutes?: React.ReactElement,
) =>
  render(
    <AuthContext.Provider value={authValue}>
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Routes>
          <Route path="/dashboard" element={element} />
          <Route path="/login" element={<div>Página de login</div>} />
          <Route path="/monitor/dashboard" element={<div>Monitor dashboard page</div>} />
          <Route path="/admin/dashboard" element={<div>Admin dashboard page</div>} />
          {extraRoutes}
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("RequireRole", () => {
  it("renders children when the user role is in the allowed list", async () => {
    renderWithAuth(
      makeAuth("user"),
      <RequireRole roles={["user"]}>
        <div>Dashboard usuario</div>
      </RequireRole>,
    );

    await waitFor(() => {
      expect(screen.getByText("Dashboard usuario")).toBeInTheDocument();
    });
  });

  it("redirects to /login when there is no authenticated user", async () => {
    renderWithAuth(
      makeAuth(null),
      <RequireRole roles={["user"]}>
        <div>Dashboard usuario</div>
      </RequireRole>,
    );

    await waitFor(() => {
      expect(screen.getByText("Página de login")).toBeInTheDocument();
    });
  });

  it("redirects instructor to /monitor/dashboard when accessing a learner-only route", async () => {
    renderWithAuth(
      makeAuth("instructor"),
      <RequireRole roles={["user"]}>
        <div>Dashboard usuario</div>
      </RequireRole>,
    );

    await waitFor(() => {
      expect(screen.getByText("Monitor dashboard page")).toBeInTheDocument();
    });
  });

  it("redirects admin to /admin/dashboard when accessing a learner-only route", async () => {
    renderWithAuth(
      makeAuth("admin"),
      <RequireRole roles={["user"]}>
        <div>Dashboard usuario</div>
      </RequireRole>,
    );

    await waitFor(() => {
      expect(screen.getByText("Admin dashboard page")).toBeInTheDocument();
    });
  });

  it("allows admin when admin is in the allowed roles list", async () => {
    renderWithAuth(
      makeAuth("admin"),
      <RequireRole roles={["user", "admin", "instructor"]}>
        <div>Comunidad admin</div>
      </RequireRole>,
    );

    await waitFor(() => {
      expect(screen.getByText("Comunidad admin")).toBeInTheDocument();
    });
  });

  it("allows instructor when instructor is in the allowed roles list", async () => {
    renderWithAuth(
      makeAuth("instructor"),
      <RequireRole roles={["user", "admin", "instructor"]}>
        <div>Perfil monitor</div>
      </RequireRole>,
    );

    await waitFor(() => {
      expect(screen.getByText("Perfil monitor")).toBeInTheDocument();
    });
  });

  it("renders nothing (no flash) while AuthContext is still loading", () => {
    const { container } = renderWithAuth(
      makeAuth(null, true),
      <RequireRole roles={["user"]}>
        <div>Dashboard usuario</div>
      </RequireRole>,
    );

    // During loading, RequireRole must not render children or redirect.
    expect(screen.queryByText("Dashboard usuario")).not.toBeInTheDocument();
    expect(screen.queryByText("Página de login")).not.toBeInTheDocument();
    // Container has no visible content during loading.
    expect(container.textContent?.trim()).toBe("");
  });
});
