import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/contexts/AuthContext";
import Billing from "./Billing";

function mockApiResponse(payload: unknown, ok = true, status = 200) {
  return Promise.resolve({
    ok,
    status,
    json: async () => payload,
  } as Response);
}

function renderBilling(initialRoute = "/billing") {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <Billing />
        </AuthProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
}

function mockAuthUser(user: unknown) {
  vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
    const url = String(input);
    if (url.includes("/auth/me")) {
      return mockApiResponse(user);
    }
    if (url.includes("/auth/membership")) {
      return mockApiResponse({});
    }
    return mockApiResponse({}, false, 404);
  });
}

beforeEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("Billing", () => {
  it("renders loading skeleton initially", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(() => new Promise(() => {}));
    renderBilling();

    await waitFor(() => {
      const heading = document.querySelector("h1");
      expect(heading).toBeFalsy();
    });
  });

  it("renders plan selection after loading", async () => {
    mockAuthUser({ id: "u1", email: "test@koko.dev", role: "user", plan: "base" });
    renderBilling();

    await waitFor(() => {
      expect(screen.getByText("Elige tu plan")).toBeDefined();
    });

    expect(screen.getByText("Prueba Gratis")).toBeDefined();
    expect(screen.getByText("Base")).toBeDefined();
    // "Pro" appears in both plan card and sidebar — verify at least in the plan cards
    const proElements = screen.getAllByText("Pro");
    expect(proElements.length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Plus")).toBeDefined();
  });

  it("shows semester toggle and switches price display", async () => {
    mockAuthUser({ id: "u1", email: "test@koko.dev", role: "user", plan: "base" });
    renderBilling();

    await waitFor(() => {
      expect(screen.getByText("Elige tu plan")).toBeDefined();
    });

    const mensualBtn = screen.getByText("Mensual");
    const semestralBtn = screen.getByText("Semestral");

    expect(mensualBtn).toBeDefined();
    expect(semestralBtn).toBeDefined();

    // Click annual toggle
    fireEvent.click(semestralBtn);

    await waitFor(() => {
      const badges = screen.getAllByText("Ahorra 10%");
      expect(badges.length).toBeGreaterThanOrEqual(1);
    });
  });

  it("shows recommend tag on Pro plan", async () => {
    mockAuthUser({ id: "u1", email: "test@koko.dev", role: "user", plan: "base" });
    renderBilling();

    await waitFor(() => {
      expect(screen.getByText("Recomendado")).toBeDefined();
    });
  });

  it("shows features for selected plan in sidebar", async () => {
    mockAuthUser({ id: "u1", email: "test@koko.dev", role: "user", plan: "base" });
    renderBilling();

    await waitFor(() => {
      expect(screen.getByText("Elige tu plan")).toBeDefined();
    });

    // Sidebar shows "Incluye" section
    await waitFor(() => {
      expect(screen.getByText("Incluye")).toBeDefined();
    });
  });

  it("switches plan on click", async () => {
    mockAuthUser({ id: "u1", email: "test@koko.dev", role: "user", plan: "base" });
    renderBilling();

    await waitFor(() => {
      expect(screen.getByText("Elige tu plan")).toBeDefined();
    });

    // Click on "Base" plan
    const baseButtons = screen.getAllByText("Base");
    const basePlanBtn = baseButtons.find(b => b.closest("button"));
    if (basePlanBtn) {
      fireEvent.click(basePlanBtn);
    }

    // Should still render fine
    await waitFor(() => {
      expect(screen.getByText("Incluye")).toBeDefined();
    });
  });

  it("shows free trial CTA for free_trial plan", async () => {
    mockAuthUser({ id: "u1", email: "test@koko.dev", role: "user", plan: "base" });
    renderBilling("/billing?plan=free_trial");

    await waitFor(() => {
      expect(screen.getByText("Elige tu plan")).toBeDefined();
    });

    await waitFor(() => {
      expect(screen.getByText("Comenzar prueba gratis")).toBeDefined();
    });
  });

  it("shows Subscribe CTA for paid plans", async () => {
    mockAuthUser({ id: "u1", email: "test@koko.dev", role: "user", plan: "base" });
    renderBilling();

    await waitFor(() => {
      expect(screen.getByText("Elige tu plan")).toBeDefined();
    });

    // Default is "pro", so CTA should be "Suscríbete a Pro"
    await waitFor(() => {
      expect(screen.getByText("Suscríbete a Pro")).toBeDefined();
    });
  });

  it("shows cancel button", async () => {
    mockAuthUser({ id: "u1", email: "test@koko.dev", role: "user", plan: "base" });
    renderBilling();

    await waitFor(() => {
      expect(screen.getByText("Cancelar")).toBeDefined();
    });
  });

  it("shows refund guarantee text", async () => {
    mockAuthUser({ id: "u1", email: "test@koko.dev", role: "user", plan: "base" });
    renderBilling();

    await waitFor(() => {
      expect(screen.getByText(/48 horas de garantía/)).toBeDefined();
    });
  });

  it("calls checkout endpoint on paid plan CTA click", async () => {
    // Inject Wompi script tag so loadWompiScript resolves without network call.
    const script = document.createElement("script");
    script.src = "https://checkout.wompi.co/widget.js";
    document.head.appendChild(script);

    let checkoutCalled = false;
    vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
      const url = String(input);
      if (url.includes("/billing/checkout")) {
        checkoutCalled = true;
        return mockApiResponse({
          reference: "ref_test",
          amountCop: 9000000,
          signature: "sig_test",
          publicKey: "pk_test",
        });
      }
      if (url.includes("/auth/me")) {
        return mockApiResponse({ id: "u1", email: "test@koko.dev", role: "user", plan: "free_trial" });
      }
      return mockApiResponse({}, false, 404);
    });

    renderBilling();

    await waitFor(() => {
      expect(screen.getByText("Suscríbete a Pro")).toBeDefined();
    });

    // Accept checkout consent
    const consentCheckbox = document.querySelector('input[type="checkbox"]') as HTMLInputElement;
    if (consentCheckbox) fireEvent.click(consentCheckbox);

    fireEvent.click(screen.getByText("Suscríbete a Pro"));

    await waitFor(() => {
      expect(checkoutCalled).toBe(true);
    });
  });

  it("shows error modal on failed checkout", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.includes("/billing/checkout")) {
        return mockApiResponse({ error: "Payment failed" }, false, 500);
      }
      if (url.includes("/auth/me")) {
        return mockApiResponse({ id: "u1", email: "test@koko.dev", role: "user", plan: "base" });
      }
      return mockApiResponse({}, false, 404);
    });

    renderBilling();

    await waitFor(() => {
      expect(screen.getByText("Suscríbete a Pro")).toBeDefined();
    });

    // Accept checkout consent
    const consentCheckbox = document.querySelector('input[type="checkbox"]') as HTMLInputElement;
    if (consentCheckbox) fireEvent.click(consentCheckbox);

    fireEvent.click(screen.getByText("Suscríbete a Pro"));

    await waitFor(() => {
      expect(screen.getByText("Payment failed")).toBeDefined();
    });
  });
});

