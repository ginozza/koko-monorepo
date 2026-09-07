import { afterEach, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import AdminUsers from "./AdminUsers";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "admin", role: "admin" } }) }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("keeps confirmation pending, displays deletion errors, and removes the row only after success", async () => {
  const student = { id: "student", username: "student", name: "Estudiante de prueba", email: "student@example.test", role: "user", plan: "base", isActive: true, globalXp: 0 };
  let deleted = false;
  let respond: (response: Response) => void = () => {};
  vi.stubGlobal("fetch", vi.fn((_url, options) => {
    if (options?.method === "DELETE") return new Promise<Response>(resolve => { respond = resolve; });
    return Promise.resolve(new Response(JSON.stringify(deleted ? [] : [student])));
  }));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(<QueryClientProvider client={client}><AdminUsers /></QueryClientProvider>);
  fireEvent.click(await screen.findByTitle("Eliminar permanentemente"));
  fireEvent.click(screen.getByText("Confirmar"));
  expect(await screen.findByText("Procesando...")).toBeDisabled();
  expect(screen.getByRole("alertdialog")).toBeInTheDocument();
  await act(async () => respond(new Response(JSON.stringify({ error: "No se pudo eliminar la cuenta." }), { status: 500 })));
  expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo eliminar la cuenta.");
  expect(screen.getByText("Estudiante de prueba")).toBeInTheDocument();
  fireEvent.click(screen.getByText("Confirmar"));
  await waitFor(() => expect(screen.getByText("Procesando...")).toBeDisabled());
  deleted = true;
  await act(async () => respond(new Response(JSON.stringify({ ok: true }))));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  await waitFor(() => expect(screen.queryByText("Estudiante de prueba")).not.toBeInTheDocument());
  client.clear();
});
