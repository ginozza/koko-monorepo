import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/contexts/AuthContext";
import NotFound from "@/pages/NotFound";

function renderNotFound() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter initialEntries={["/not-found"]}>
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <NotFound />
        </AuthProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
}

describe("NotFound Page", () => {
  it("renders 404 message", () => {
    renderNotFound();
    expect(screen.getByText("404")).toBeInTheDocument();
    expect(screen.getByText(/Página no encontrada/)).toBeInTheDocument();
  });
});
