import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/contexts/AuthContext";
import FAQSection from "@/components/landing/FAQSection";

function renderFAQSection() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <FAQSection />
        </AuthProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
}

describe("FAQSection", () => {
  it("renders the FAQ heading", async () => {
    renderFAQSection();
    await waitFor(() => {
      expect(screen.getByText("Preguntas frecuentes")).toBeInTheDocument();
    });
  });

  it("renders multiple FAQ items", async () => {
    renderFAQSection();
    await waitFor(() => {
      expect(screen.getByText(/Koko y cómo funciona/)).toBeInTheDocument();
      expect(screen.getByText(/Cómo funcionan los planes/)).toBeInTheDocument();
      expect(screen.getByText(/Hay periodo de prueba/)).toBeInTheDocument();
    });
  });
});
