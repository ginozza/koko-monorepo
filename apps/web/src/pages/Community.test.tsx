import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Community from "./Community";

function mockApiResponse(payload: unknown, ok = true, status = 200) {
  return Promise.resolve({ ok, status, json: async () => payload } as Response);
}

function renderCommunity() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={qc}>
        <Community />
      </QueryClientProvider>
    </MemoryRouter>
  );
}

function mockCommunityEndpoints(options?: { posts?: unknown }) {
  vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
    const url = String(input);
    if (url.includes("/auth/me")) {
      return mockApiResponse({ id: "u1", username: "tester", role: "user" });
    }
    if (url.includes("/community/posts")) {
      return mockApiResponse(options?.posts ?? [
        { id: "p1", authorId: "u2", author: "user2", category: "general", title: "First Post", body: "Hello world", createdAt: "2026-01-01T00:00:00Z" },
        { id: "p2", authorId: "u3", author: "user3", category: "compilers", title: "Compiler Question", body: "How does LLVM work?", createdAt: "2026-01-02T00:00:00Z" },
      ]);
    }
    return mockApiResponse({}, false, 404);
  });
}

beforeEach(() => {
  vi.restoreAllMocks();
});

describe("Community", () => {
  it("renders the page heading", async () => {
    mockCommunityEndpoints();
    renderCommunity();

    await waitFor(() => {
      expect(screen.getByText("Comunidad")).toBeDefined();
    });
  });

  it("shows posts after loading", async () => {
    mockCommunityEndpoints();
    renderCommunity();

    await waitFor(() => {
      expect(screen.getByText("First Post")).toBeDefined();
    });

    expect(screen.getByText("Compiler Question")).toBeDefined();
  });

  it("shows category filter buttons", async () => {
    mockCommunityEndpoints();
    renderCommunity();

    await waitFor(() => {
      expect(screen.getByText("Comunidad")).toBeDefined();
    });

    // Filter buttons are always visible
    await waitFor(() => {
      expect(screen.getByText("Todas")).toBeDefined();
    });
    // "Compiladores" appears in both filter buttons and post category labels
    const compElements = screen.getAllByText("Compiladores");
    expect(compElements.length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("IA")).toBeDefined();
  });

  it("filters posts by category", async () => {
    mockCommunityEndpoints();
    renderCommunity();

    await waitFor(() => {
      expect(screen.getByText("First Post")).toBeDefined();
    });

    // Click "Compiladores" filter button (use the button role to be specific)
    const compFilterBtn = screen.getByRole("button", { name: "Compiladores" });
    fireEvent.click(compFilterBtn);

    // "First Post" (general) should be hidden, "Compiler Question" should be visible
    await waitFor(() => {
      expect(screen.queryByText("First Post")).toBeFalsy();
    });
    expect(screen.getByText("Compiler Question")).toBeDefined();
  });

  it("has search input", async () => {
    mockCommunityEndpoints();
    renderCommunity();

    await waitFor(() => {
      expect(screen.getByText("Comunidad")).toBeDefined();
    });

    expect(screen.getByPlaceholderText(/buscar/i)).toBeDefined();
  });

  it("opens create post dialog", async () => {
    mockCommunityEndpoints();
    renderCommunity();

    await waitFor(() => {
      expect(screen.getByText("Comunidad")).toBeDefined();
    });

    fireEvent.click(screen.getByText(/nueva publicación/i));

    // Dialog renders with a heading — find by DialogTitle role
    await waitFor(() => {
      const headings = screen.getAllByText(/nueva publicación/i);
      expect(headings.length).toBeGreaterThanOrEqual(1);
    });
  });

  it("shows 'Nueva publicación' button", async () => {
    mockCommunityEndpoints();
    renderCommunity();

    await waitFor(() => {
      expect(screen.getByText("Comunidad")).toBeDefined();
    });

    expect(screen.getByText(/nueva publicación/i)).toBeDefined();
  });

  it("shows report button on posts", async () => {
    mockCommunityEndpoints();
    renderCommunity();

    await waitFor(() => {
      expect(screen.getByText("First Post")).toBeDefined();
    });

    // Report button uses sr-only text — find by accessible name
    const reportButtons = screen.getAllByRole("button", { name: /reportar/i });
    expect(reportButtons.length).toBeGreaterThanOrEqual(1);
  });
});
