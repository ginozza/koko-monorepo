import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/contexts/AuthContext";
import HowItWorksSection from "@/components/landing/HowItWorksSection";
import HeroSection from "@/components/landing/HeroSection";
import WhyDifferentSection from "@/components/landing/WhyDifferentSection";

function renderComponent(Component: React.ComponentType) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <Component />
        </AuthProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
}

describe("Landing Sections", () => {
  it("HeroSection renders main heading", () => {
    renderComponent(HeroSection);
    expect(screen.getByText(/Deja de ser un espectador/)).toBeInTheDocument();
  });

  it("HowItWorksSection renders section heading", () => {
    renderComponent(HowItWorksSection);
    expect(screen.getByText(/Diseñado para/)).toBeInTheDocument();
  });

  it("WhyDifferentSection renders section heading", () => {
    renderComponent(WhyDifferentSection);
    expect(screen.getByText(/Por qu. es diferente/)).toBeInTheDocument();
  });
});

