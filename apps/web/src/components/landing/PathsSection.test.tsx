import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/contexts/AuthContext";
import PathsSection from "@/components/landing/PathsSection";

function renderPathsSection() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <PathsSection />
        </AuthProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
}

describe("PathsSection", () => {
  it("renders the section heading", () => {
    renderPathsSection();
    expect(screen.getByText("Rutas de aprendizaje")).toBeInTheDocument();
  });

  it("renders all three learning paths", () => {
    renderPathsSection();
    expect(screen.getByText("Sistemas Operativos")).toBeInTheDocument();
    expect(screen.getByText("Compiladores")).toBeInTheDocument();
    expect(screen.getByText("Inteligencia Artificial")).toBeInTheDocument();
  });

  it("shows Sistemas Operativos as featured", () => {
    renderPathsSection();
    expect(screen.getByText("Sistemas Operativos")).toBeInTheDocument();
  });

  it("shows module counts", () => {
    renderPathsSection();
    expect(screen.getByText("6 Módulos")).toBeInTheDocument();
    expect(screen.getByText("4 Módulos")).toBeInTheDocument();
    expect(screen.getByText("5 Módulos")).toBeInTheDocument();
  });
});


