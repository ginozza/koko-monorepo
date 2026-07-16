import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import Shop from "./Shop";

function renderShop() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter initialEntries={["/shop"]}>
      <QueryClientProvider client={qc}>
        <ThemeProvider>
          <AuthProvider>
            <Shop />
          </AuthProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
}

describe("Shop", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(globalThis, "fetch").mockImplementation((url) => {
      if (typeof url === "string" && url.includes("/shop/items")) {
        return Promise.resolve(new Response(JSON.stringify([]), { status: 200 }));
      }
      if (typeof url === "string" && url.includes("/shop/state")) {
        return Promise.resolve(new Response(JSON.stringify({ owned: [], equipped: {} }), { status: 200 }));
      }
      return Promise.resolve(new Response(JSON.stringify({}), { status: 200 }));
    });
  });

  it("renders shop page without crashing", async () => {
    renderShop();
    await waitFor(() => { expect(document.body.textContent).toBeTruthy(); });
  });
});
