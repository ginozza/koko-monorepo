import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/contexts/AuthContext";
import FAQ from "@/pages/FAQ";

function renderFAQ() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter initialEntries={["/faq"]}>
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <FAQ />
        </AuthProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
}

describe("FAQ Page", () => {
  it("renders the page heading", async () => {
    renderFAQ();
    await waitFor(() => {
      expect(screen.getByText("PREGUNTAS FRECUENTES")).toBeInTheDocument();
    });
  });

  it("renders all FAQ questions", async () => {
    renderFAQ();
    await waitFor(() => {
      expect(screen.getByText(/Que es Koko/)).toBeInTheDocument();
      expect(screen.getByText(/Como funcionan los precios/)).toBeInTheDocument();
      expect(screen.getByText(/Hay periodo de prueba/)).toBeInTheDocument();
      expect(screen.getByText(/Que es el sandbox/)).toBeInTheDocument();
      expect(screen.getByText(/Quienes son los monitores/)).toBeInTheDocument();
    });
  });
});
