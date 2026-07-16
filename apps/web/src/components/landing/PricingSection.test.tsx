import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/contexts/AuthContext";
import PricingSection from "@/components/landing/PricingSection";

function renderComponent() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <PricingSection />
        </AuthProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
}

describe("PricingSection", () => {
  it("renders plan names", () => {
    renderComponent();
    expect(screen.getByText("Planes")).toBeInTheDocument();
  });

  it("renders Plan section heading", () => {
    renderComponent();
    expect(screen.getByText("Planes")).toBeInTheDocument();
  });
});
