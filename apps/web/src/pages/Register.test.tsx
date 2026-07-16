import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import Register from "./Register";

function renderRegister() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter initialEntries={["/register"]}>
      <QueryClientProvider client={qc}>
        <ThemeProvider>
          <AuthProvider>
            <Register />
          </AuthProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
}

describe("Register", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({}), { status: 401 })
    );
  });

  it("renders email input", () => {
    renderRegister();
    expect(screen.getByLabelText("Correo")).toBeDefined();
  });

  it("renders password input", () => {
    renderRegister();
    expect(screen.getByLabelText(/Contraseña/)).toBeDefined();
  });

  it("renders submit button", () => {
    renderRegister();
    expect(screen.getByRole("button", { name: "Crear cuenta" })).toBeDefined();
  });

  it("has link to login page", () => {
    renderRegister();
    const loginLink = screen.getByText("Inicia sesión");
    expect(loginLink).toBeDefined();
    expect(loginLink.getAttribute("href")).toBe("/login");
  });

  it("shows OAuth section or disabled message", () => {
    renderRegister();
    const hasOAuth = document.querySelector(".min-h-11") !== null ||
      screen.queryByText(/OAuth/) !== null;
    expect(hasOAuth).toBe(true);
  });

  it("allows typing email", () => {
    renderRegister();
    const emailInput = screen.getByLabelText("Correo") as HTMLInputElement;
    fireEvent.change(emailInput, { target: { value: "test@koko.dev" } });
    expect(emailInput.value).toBe("test@koko.dev");
  });

  it("allows typing password", () => {
    renderRegister();
    const pwInput = screen.getByLabelText(/Contraseña/) as HTMLInputElement;
    fireEvent.change(pwInput, { target: { value: "StrongPass1!" } });
    expect(pwInput.value).toBe("StrongPass1!");
  });
});
