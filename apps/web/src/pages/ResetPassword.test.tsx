import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import ResetPassword from "./ResetPassword";

function renderPage(token = "valid-token", email = "test@koko.dev") {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter initialEntries={[`/reset-password?token=${token}&email=${email}`]}>
      <QueryClientProvider client={qc}>
        <ThemeProvider>
          <AuthProvider>
            <ResetPassword />
          </AuthProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
}

describe("ResetPassword", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({}), { status: 200 })
    );
  });

  it("renders heading", () => {
    renderPage();
    expect(screen.getByText("Nueva contraseña")).toBeDefined();
  });

  it("renders password input", () => {
    renderPage();
    expect(screen.getByLabelText("Contraseña")).toBeDefined();
  });

  it("renders confirm password input", () => {
    renderPage();
    expect(screen.getByLabelText(/Confirmar contraseña/)).toBeDefined();
  });

  it("renders submit button", () => {
    renderPage();
    expect(screen.getByRole("button", { name: "Actualizar contraseña" })).toBeDefined();
  });

  it("has link back to login", () => {
    renderPage();
    const link = screen.getByText("Iniciar sesión");
    expect(link).toBeDefined();
    expect(link.getAttribute("href")).toBe("/login");
  });

  it("shows error when passwords do not match", async () => {
    renderPage();
    const pwInput = screen.getByLabelText("Contraseña");
    const confirmInput = screen.getByLabelText(/Confirmar contraseña/);
    const submit = screen.getByRole("button", { name: "Actualizar contraseña" });

    fireEvent.change(pwInput, { target: { value: "StrongPass1!" } });
    fireEvent.change(confirmInput, { target: { value: "Different1!" } });
    fireEvent.click(submit);

    await waitFor(() => {
      expect(screen.getByText("Las contraseñas no coinciden.")).toBeDefined();
    });
  });

  it("shows error for weak password", async () => {
    renderPage();
    const pwInput = screen.getByLabelText("Contraseña");
    const confirmInput = screen.getByLabelText(/Confirmar contraseña/);
    const submit = screen.getByRole("button", { name: "Actualizar contraseña" });

    fireEvent.change(pwInput, { target: { value: "weak" } });
    fireEvent.change(confirmInput, { target: { value: "weak" } });
    fireEvent.click(submit);

    await waitFor(() => {
      expect(screen.queryByText(/mayúscula/i) || screen.queryByText(/12/i)).toBeTruthy();
    });
  });

  it("submits successfully with strong matching passwords", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({}), { status: 200 })
    );
    renderPage();
    const pwInput = screen.getByLabelText("Contraseña");
    const confirmInput = screen.getByLabelText(/Confirmar contraseña/);
    const submit = screen.getByRole("button", { name: "Actualizar contraseña" });

    fireEvent.change(pwInput, { target: { value: "ValidPass123!@" } });
    fireEvent.change(confirmInput, { target: { value: "ValidPass123!@" } });
    fireEvent.click(submit);

    await waitFor(() => {
      const calls = fetchSpy.mock.calls;
      const resetCall = calls.find((c) => (c[0] as string).includes("/auth/reset-password"));
      expect(resetCall).toBeTruthy();
      const body = JSON.parse((resetCall?.[1] as RequestInit).body as string);
      expect(body.newPassword).toBe("ValidPass123!@");
      expect(body.email).toBe("test@koko.dev");
      expect(body.token).toBe("valid-token");
    });
  });
});
