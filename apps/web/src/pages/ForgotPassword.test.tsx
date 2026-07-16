import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import ForgotPassword from "./ForgotPassword";

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter initialEntries={["/forgot-password"]}>
      <QueryClientProvider client={qc}>
        <ThemeProvider>
          <AuthProvider>
            <ForgotPassword />
          </AuthProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
}

describe("ForgotPassword", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({}), { status: 200 })
    );
  });

  it("renders heading", () => {
    renderPage();
    expect(screen.getByText("Recuperar contraseña")).toBeDefined();
  });

  it("renders email input", () => {
    renderPage();
    expect(screen.getByLabelText("Correo")).toBeDefined();
  });

  it("renders submit button", () => {
    renderPage();
    expect(screen.getByText("Enviar")).toBeDefined();
  });

  it("has link to login page", () => {
    renderPage();
    const link = screen.getByText("Iniciar sesión");
    expect(link).toBeDefined();
    expect(link.getAttribute("href")).toBe("/login");
  });

  it("sends reset password request on submit", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({}), { status: 200 })
    );
    renderPage();

    fireEvent.change(screen.getByLabelText("Correo"), { target: { value: "user@koko.dev" } });
    fireEvent.click(screen.getByText("Enviar"));

    await waitFor(() => {
      const calls = fetchSpy.mock.calls;
      const resetCall = calls.find((c) =>
        (c[0] as string).includes("/auth/forgot-password")
      );
      expect(resetCall).toBeTruthy();
      const body = JSON.parse((resetCall?.[1] as RequestInit).body as string);
      expect(body.email).toBe("user@koko.dev");
    });
  });

  it("shows error on failed submission", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("Network error"));
    renderPage();

    fireEvent.change(screen.getByLabelText("Correo"), { target: { value: "bad@koko.dev" } });
    fireEvent.click(screen.getByText("Enviar"));

    await waitFor(() => {
      expect(screen.getByText(/no fue posible/i)).toBeDefined();
    });
  });
});
