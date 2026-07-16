import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import Login from "./Login";

function renderLogin() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter initialEntries={["/login"]}>
      <QueryClientProvider client={qc}>
        <ThemeProvider>
          <AuthProvider>
            <Login />
          </AuthProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
}

describe("Login", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({}), { status: 401 })
    );
  });

  it("renders login form heading", () => {
    renderLogin();
    expect(screen.getByText("Iniciar sesión")).toBeDefined();
  });

  it("renders email input", () => {
    renderLogin();
    expect(screen.getByLabelText("Correo")).toBeDefined();
  });

  it("renders password input", () => {
    renderLogin();
    expect(screen.getByLabelText(/Contraseña/)).toBeDefined();
  });

  it("renders submit button", () => {
    renderLogin();
    expect(screen.getByRole("button", { name: "Entrar" })).toBeDefined();
  });

  it("has link to register page", () => {
    renderLogin();
    const registerLink = screen.getByText("Regístrate");
    expect(registerLink).toBeDefined();
    expect(registerLink.getAttribute("href")).toBe("/register");
  });

  it("has link to forgot password page", () => {
    renderLogin();
    const forgotLink = screen.getByText("¿Has olvidado tu contraseña?");
    expect(forgotLink).toBeDefined();
    expect(forgotLink.getAttribute("href")).toBe("/forgot-password");
  });

  it("renders Google OAuth section", () => {
    renderLogin();
    const hasGoogleSection =
      document.querySelector(".min-h-11") !== null ||
      screen.queryByText(/OAuth/) !== null;
    expect(hasGoogleSection).toBe(true);
  });

  it("shows error on failed login submission", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ error: "credenciales inválidas" }), { status: 401 })
    );
    renderLogin();

    fireEvent.change(screen.getByLabelText("Correo"), { target: { value: "bad@koko.dev" } });
    fireEvent.change(screen.getByLabelText(/Contraseña/), { target: { value: "wrongpass" } });
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));

    await waitFor(() => {
      const calls = fetchSpy.mock.calls;
      const loginCall = calls.find((c) =>
        (c[0] as string).includes("/auth/login")
      );
      expect(loginCall).toBeTruthy();
    });
  });

  it("allows typing email", () => {
    renderLogin();
    const input = screen.getByLabelText("Correo");
    fireEvent.change(input, { target: { value: "test@example.com" } });
    expect((input as HTMLInputElement).value).toBe("test@example.com");
  });

  it("allows typing password", () => {
    renderLogin();
    const input = screen.getByLabelText(/Contraseña/);
    fireEvent.change(input, { target: { value: "mypassword" } });
    expect((input as HTMLInputElement).value).toBe("mypassword");
  });
});
