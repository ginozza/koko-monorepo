import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import LabWorkspace from "./LabWorkspace";

vi.mock("@xterm/xterm", () => {
  class MockTerminal {
    open = vi.fn();
    loadAddon = vi.fn();
    writeln = vi.fn();
    write = vi.fn();
    dispose = vi.fn();
  }
  return {
    Terminal: MockTerminal,
  };
});

vi.mock("@xterm/addon-fit", () => {
  class MockFitAddon {
    fit = vi.fn();
  }
  return {
    FitAddon: MockFitAddon,
  };
});

vi.mock("@/components/common/KokoEditor", () => ({
  KokoEditor: ({ value, onChange }: { value?: string; onChange?: (v: string) => void }) => (
    <textarea data-testid="koko-editor" value={value} onChange={(e) => onChange?.(e.target.value)} />
  ),
}));

function mockApiResponse(payload: unknown, ok = true, status = 200) {
  return Promise.resolve({
    ok,
    status,
    json: async () => payload,
  } as Response);
}

const mockChallenge = {
  id: "parcial-invertir",
  title: "Invertir Cadena in-place",
  topic: "c_fundamentals",
  difficulty: "easy",
  prompt: "Invierte una cadena de caracteres in-place en C.",
  starter_code: "void reverse(char* s) { /* TODO */ }",
  unlocked: true,
};

function renderLabWorkspace(challengeId = "parcial-invertir") {
  return render(
    <HelmetProvider>
      <MemoryRouter initialEntries={[`/lab/workspace/${challengeId}`]}>
        <Routes>
          <Route path="/lab/workspace/:id" element={<LabWorkspace />} />
        </Routes>
      </MemoryRouter>
    </HelmetProvider>
  );
}

describe("LabWorkspace Hints Feature", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders the Pista button when challenge is loaded", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.includes("/api/lab/catalog")) {
        return mockApiResponse({ challenges: [mockChallenge] });
      }
      return Promise.reject(new Error("unknown url: " + url));
    });

    renderLabWorkspace();

    await waitFor(() => {
      expect(screen.getByText("Invertir Cadena in-place")).toBeInTheDocument();
    });

    const pistaButton = screen.getByRole("button", { name: /pista/i });
    expect(pistaButton).toBeInTheDocument();
    expect(pistaButton).not.toBeDisabled();
  });

  it("requests a hint and displays it in the hint banner upon clicking Pista", async () => {
    let hintRequested = false;

    vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
      const url = String(input);
      if (url.includes("/api/lab/catalog")) {
        return mockApiResponse({ challenges: [mockChallenge] });
      }
      if (url.includes("/api/lab/hint/parcial-invertir")) {
        hintRequested = true;
        const body = JSON.parse(String(init?.body || "{}"));
        expect(body.code).toBe("void reverse(char* s) { /* TODO */ }");
        return mockApiResponse({
          hint: "Itera solo hasta la mitad de la cadena para no revertir los cambios.",
        });
      }
      return Promise.reject(new Error("unknown url: " + url));
    });

    renderLabWorkspace();

    await waitFor(() => {
      expect(screen.getByText("Invertir Cadena in-place")).toBeInTheDocument();
    });

    const pistaButton = screen.getByRole("button", { name: /pista/i });
    fireEvent.click(pistaButton);

    await waitFor(() => {
      expect(hintRequested).toBe(true);
      expect(
        screen.getByText(/Itera solo hasta la mitad de la cadena para no revertir los cambios./i)
      ).toBeInTheDocument();
    });

    // Dismiss the hint
    const closeButton = screen.getByTitle("Ocultar pista");
    fireEvent.click(closeButton);

    await waitFor(() => {
      expect(
        screen.queryByText(/Itera solo hasta la mitad de la cadena para no revertir los cambios./i)
      ).not.toBeInTheDocument();
    });
  });

  it("displays an error banner if the hint request fails", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.includes("/api/lab/catalog")) {
        return mockApiResponse({ challenges: [mockChallenge] });
      }
      if (url.includes("/api/lab/hint/parcial-invertir")) {
        return mockApiResponse({ error: "espera 2.5 segundos antes de pedir otra pista" }, false, 429);
      }
      return Promise.reject(new Error("unknown url: " + url));
    });

    renderLabWorkspace();

    await waitFor(() => {
      expect(screen.getByText("Invertir Cadena in-place")).toBeInTheDocument();
    });

    const pistaButton = screen.getByRole("button", { name: /pista/i });
    fireEvent.click(pistaButton);

    await waitFor(() => {
      expect(screen.getByText(/espera 2.5 segundos antes de pedir otra pista/i)).toBeInTheDocument();
    });
  });

  it("handles non-JSON error responses gracefully without crashing", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.includes("/api/lab/catalog")) {
        return mockApiResponse({ challenges: [mockChallenge] });
      }
      if (url.includes("/api/lab/hint/parcial-invertir")) {
        return Promise.resolve({
          ok: false,
          status: 502,
          json: async () => {
            throw new Error("Unexpected token < in JSON at position 0");
          },
        } as unknown as Response);
      }
      return Promise.reject(new Error("unknown url: " + url));
    });

    renderLabWorkspace();

    await waitFor(() => {
      expect(screen.getByText("Invertir Cadena in-place")).toBeInTheDocument();
    });

    const pistaButton = screen.getByRole("button", { name: /pista/i });
    fireEvent.click(pistaButton);

    await waitFor(() => {
      expect(screen.getByText(/Error 502/i)).toBeInTheDocument();
    });
  });

  it("disables Pista button while code execution is running", async () => {
    let resolveExecute: (val: unknown) => void = () => {};
    const executePromise = new Promise((resolve) => {
      resolveExecute = resolve;
    });

    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.includes("/api/lab/catalog")) {
        return mockApiResponse({ challenges: [mockChallenge] });
      }
      if (url.includes("/api/lab/execute/parcial-invertir")) {
        return executePromise.then(() => mockApiResponse({ output: "done", exitCode: 0 }));
      }
      return Promise.reject(new Error("unknown url: " + url));
    });

    renderLabWorkspace();

    await waitFor(() => {
      expect(screen.getByText("Invertir Cadena in-place")).toBeInTheDocument();
    });

    const runButton = screen.getByRole("button", { name: /ejecutar/i });
    const pistaButton = screen.getByRole("button", { name: /pista/i });

    expect(pistaButton).not.toBeDisabled();
    fireEvent.click(runButton);

    // During execution, Pista button must be disabled to prevent terminal race condition
    await waitFor(() => {
      expect(pistaButton).toBeDisabled();
    });

    // Finish execution
    resolveExecute(true);
    await waitFor(() => {
      expect(pistaButton).not.toBeDisabled();
    });
  });
});
