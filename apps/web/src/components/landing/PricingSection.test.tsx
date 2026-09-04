import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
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

  it("renders total a pagar semestral when semester mode is selected", () => {
    renderComponent();
    const semesterButton = screen.getByRole("button", { name: /semestral/i });
    fireEvent.click(semesterButton);
    expect(screen.getAllByText(/total a pagar semestral/i).length).toBe(3);
    expect(screen.getByText("($318.600 total a pagar semestral)")).toBeInTheDocument();
  });

  it("renders total a pagar al mes por 2 cuentas when duo mode is selected", () => {
    renderComponent();
    const duoButton = screen.getByRole("button", { name: /en pareja/i });
    fireEvent.click(duoButton);
    expect(screen.getAllByText(/total a pagar al mes por 2 cuentas/i).length).toBe(3);
    expect(screen.getByText("($94.400 total a pagar al mes por 2 cuentas)")).toBeInTheDocument();
  });
});
