import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/contexts/AuthContext";
import LandingFooter from "@/components/landing/LandingFooter";

function renderComponent() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <LandingFooter />
        </AuthProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
}

describe("LandingFooter", () => {
  it("renders footer without crashing", () => {
    renderComponent();
    expect(screen.getByText(/Koko|Academy|Términos|Privacidad|FAQ/)).toBeInTheDocument();
  });
});
