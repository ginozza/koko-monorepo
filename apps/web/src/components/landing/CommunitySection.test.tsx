import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/contexts/AuthContext";
import CommunitySection from "@/components/landing/CommunitySection";

function renderComponent() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <CommunitySection />
        </AuthProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
}

describe("CommunitySection", () => {
  it("renders without crashing", () => {
    renderComponent();
    expect(screen.getByText(/comunidad que aprende/)).toBeInTheDocument();
  });
});
