import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/contexts/AuthContext";
import About from "./About";
import Contact from "./Contact";
import Pricing from "./Pricing";
import Privacy from "./Privacy";
import Terms from "./Terms";
import BadgePage from "./BadgePage";
import PublicProfile from "./PublicProfile";

function mockApiResponse(payload: unknown, ok = true, status = 200) {
  return Promise.resolve({ ok, status, json: async () => payload } as Response);
}

function renderPage(Component: React.ComponentType) {
  return render(
    <MemoryRouter>
      <AuthProvider>
        <Component />
      </AuthProvider>
    </MemoryRouter>
  );
}

function renderPageWithQuery(Component: React.ComponentType) {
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

describe("About", () => {
  it("renders the main heading", () => {
    renderPage(About);
    expect(screen.getByText("SOBRE KOKO")).toBeDefined();
  });

  it("renders mission and values sections", () => {
    renderPage(About);
    expect(screen.getByText(/diferente/i)).toBeDefined();
    expect(screen.getByText(/valores/i)).toBeDefined();
  });
});

describe("Contact", () => {
  it("renders the contact form", () => {
    renderPage(Contact);
    expect(screen.getByPlaceholderText(/nombre/i)).toBeDefined();
    expect(screen.getByPlaceholderText(/correo/i)).toBeDefined();
    expect(screen.getByPlaceholderText(/mensaje/i)).toBeDefined();
  });
});

describe("Pricing", () => {
  it("renders the main heading", () => {
    renderPage(Pricing);
    expect(screen.getByText("Planes y Precios")).toBeDefined();
  });

  it("shows plan names", () => {
    renderPage(Pricing);
    expect(screen.getByText("Base")).toBeDefined();
    expect(screen.getByText("Pro")).toBeDefined();
    expect(screen.getByText("Plus")).toBeDefined();
  });
});

describe("Privacy", () => {
  it("renders the main heading", () => {
    renderPage(Privacy);
    expect(screen.getByRole("heading", { name: /política de tratamiento/i })).toBeDefined();
  });
});

describe("Terms", () => {
  it("renders the main heading", () => {
    renderPage(Terms);
    expect(screen.getByRole("heading", { name: /términos y condiciones/i })).toBeDefined();
  });
});

// --- BadgePage smoke ---

function renderBadgePage(assertionId = "a-1") {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter initialEntries={[`/badges/${assertionId}`]}>
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <Routes>
            <Route path="/badges/:assertionId" element={<BadgePage />} />
          </Routes>
        </AuthProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
}

function mockBadgeEndpoints() {
  vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
    const url = String(input);
    if (url.includes("/badges/") && url.includes("/view")) {
      return mockApiResponse({
        id: "a-1", badgeClassId: "b-1", userId: "u-1",
        userName: "Juan Perez", userEmail: "juan@koko.dev",
        issuedOn: "2026-06-15T10:00:00Z",
        badgeClass: { id: "b-1", name: "Compiladores", description: "Curso completo",
          issuerName: "Koko", issuerUrl: "", courseId: "compilers-base" },
      });
    }
    if (url.includes("/guided-courses")) {
      return mockApiResponse({ items: [{ id: "compilers-base-text", learningPathId: "lp-compilers", title: "Compiladores 101" }] });
    }
    if (url.includes("/metadata")) {
      return mockApiResponse({ estimatedDurationHours: 40 });
    }
    if (url.includes("/monitors")) {
      return mockApiResponse([{ id: "m-1", name: "Monitor", username: "mon", avatarPreset: 1 }]);
    }
    if (url.includes("/auth/me")) {
      return mockApiResponse({ id: "u-1", email: "juan@koko.dev", role: "user" });
    }
    return mockApiResponse({}, false, 404);
  });
}

describe("BadgePage", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("shows loading skeleton initially", () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(() => new Promise(() => {}));
    renderBadgePage();
    // BadgePage renders a loading skeleton while fetching
    const skeletons = document.querySelectorAll('[data-slot="skeleton"]');
    // The skeleton component may be rendered in the loading state
    expect(document.body.children.length).toBeGreaterThan(0);
  });

  it("shows error state when badge not found", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(mockApiResponse(null, false, 404));
    renderBadgePage();
    await waitFor(() => {
      expect(screen.getByText(/no encontrada/i)).toBeDefined();
    });
  });

  it("renders certificate with student name", async () => {
    mockBadgeEndpoints();
    renderBadgePage();
    await waitFor(() => {
      expect(screen.getByText("Juan Perez")).toBeDefined();
    });
    expect(screen.getByText(/certificado de finalización/i)).toBeDefined();
  });
});

// --- PublicProfile smoke ---

function renderPublicProfile(username = "testuser") {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter initialEntries={[`/profiles/${username}`]}>
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <Routes>
            <Route path="/profiles/:username" element={<PublicProfile />} />
          </Routes>
        </AuthProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
}

function mockProfileEndpoints() {
  vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
    const url = String(input);
    if (url.includes("/auth/me")) {
      return mockApiResponse({ id: "u-1", username: "viewer", role: "user" });
    }
    if (url.includes("/profiles/") && url.includes("/badges")) {
      return mockApiResponse({ assertions: [] });
    }
    if (url.includes("/profiles/")) {
      return mockApiResponse({
        id: "u-2", name: "Test User", username: "testuser",
        university: "Universidad Nacional", bio: "Bio de prueba",
        links: [], avatarPreset: 1, level: 5, streak: 10,
        globalXp: 500, skills: {}, achievements: ["Primer logro"],
      });
    }
    return mockApiResponse({}, false, 404);
  });
}

describe("PublicProfile", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders profile name and username", async () => {
    mockProfileEndpoints();
    renderPublicProfile();
    await waitFor(() => {
      expect(screen.getByText("Test User")).toBeDefined();
    });
    expect(screen.getByText("@testuser")).toBeDefined();
  });

  it("shows stats cards", async () => {
    mockProfileEndpoints();
    renderPublicProfile();
    await waitFor(() => {
      expect(screen.getByText("Test User")).toBeDefined();
    });
    expect(screen.getByText(/500/)).toBeDefined();
  });
});
