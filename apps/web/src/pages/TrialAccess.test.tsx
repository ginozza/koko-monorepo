import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import CourseWorkspace from "./CourseWorkspace";
import { RequireLabPlan } from "@/components/UpgradePlanDialog";

const auth = vi.hoisted(() => ({ user: { id: "trial", username: "trial", role: "user", plan: "free_trial" }, loading: false }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => auth }));
vi.mock("@/lib/sound", () => ({ playSound: vi.fn() }));
vi.mock("@/components/courses/ActivityRenderer", () => ({ default: ({ activity, onComplete }: { activity: { id: string }; onComplete: (id: string, score: number) => void }) =>
  <button onClick={() => onComplete(activity.id, 100)}>Completar primera actividad</button> }));

beforeEach(() => {
  vi.restoreAllMocks();
  auth.user.plan = "free_trial";
  auth.user.role = "user";
});

describe("Trial access", () => {
  it("allows completing the full first class, ignores old progress and opens the upgrade modal after finishing", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      let data: unknown = {};
      if (url.includes("guided-courses")) data = { id: "c-os-fundamentals-2026", title: "Fundamentos de C", requiresPlan: "base", moduleIds: ["m1", "m2"] };
      if (url.endsWith("/modules/m1")) data = { id: "m1", order: 1, lessonIds: ["l1"] };
      if (url.endsWith("/modules/m2")) data = { id: "m2", order: 2, lessonIds: ["l2"] };
      if (url.endsWith("/lessons/l1")) data = { id: "l1", title: "Clase 1: Introducción", contentIds: ["c1", "c2"] };
      if (url.endsWith("/content/c1")) data = { id: "c1", title: "Lectura inicial", type: "reading", lessonId: "l1" };
      if (url.endsWith("/content/c2")) data = { id: "c2", title: "Código Hola Mundo", type: "code", lessonId: "l1" };
      if (url.includes("/progress/") && init?.method !== "PUT") data = { classIndex: 1, pageIndex: 8, activityScores: { c2: 100 }, completed: true };
      return { ok: true, status: 200, json: async () => data } as Response;
    });
    render(<MemoryRouter initialEntries={["/courses/c-os-fundamentals-2026"]}><Routes><Route path="/courses/:courseID" element={<CourseWorkspace />} /></Routes></MemoryRouter>);
    fireEvent.click(await screen.findByRole("button", { name: "Completar primera actividad" }, { timeout: 10000 }));
    await waitFor(() => {
      const saved = fetchMock.mock.calls.find(([, init]) => init?.method === "PUT");
      expect(saved).toBeDefined();
      expect(JSON.parse(String(saved?.[1]?.body))).toMatchObject({ classIndex: 0, completed: false });
    });
    // First activity advances to second activity in class 1
    fireEvent.click(screen.getByRole("button", { name: /Siguiente/ }));
    // In second activity (last activity of class 1), clicking next opens upgrade modal
    fireEvent.click(screen.getByRole("button", { name: /Siguiente/ }));
    expect(await screen.findByRole("dialog")).toHaveTextContent("Mejora tu plan para continuar");
    expect(screen.getByRole("link", { name: "Mejorar mi plan" })).toHaveAttribute("href", "/billing");
  }, 20000);

  it.each(["/lab", "/lab/preview/partial", "/lab/workspace/partial"])("blocks direct Lab entry at %s before mounting content", async (path) => {
    const mount = vi.fn();
    function PrivateContent() { mount(); return <div>Enunciado privado</div>; }
    render(<MemoryRouter initialEntries={[path]}><RequireLabPlan><PrivateContent /></RequireLabPlan></MemoryRouter>);
    expect(await screen.findByRole("dialog")).toHaveTextContent("parciales de Koko Lab");
    expect(mount).not.toHaveBeenCalled();
    expect(screen.queryByText("Enunciado privado")).toBeNull();
  });

  it.each(["base", "pro", "plus"])("preserves Lab access for %s", (plan) => {
    auth.user.plan = plan;
    render(<MemoryRouter><RequireLabPlan><div>Contenido de Lab</div></RequireLabPlan></MemoryRouter>);
    expect(screen.getByText("Contenido de Lab")).toBeVisible();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
