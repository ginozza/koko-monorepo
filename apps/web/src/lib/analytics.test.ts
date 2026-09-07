import { afterEach, describe, expect, it, vi } from "vitest";
import { breakdownName, fetchAnalytics } from "./analytics";

afterEach(() => vi.unstubAllGlobals());

describe("Plausible responses", () => {
  it("surfaces server errors instead of treating them as empty visits", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: "DNS no disponible" }), { status: 502 })));
    await expect(fetchAnalytics("/api/admin/analytics/aggregate")).rejects.toThrow("DNS no disponible");
  });
  it("accepts a realtime visitor count of zero", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("0")));
    await expect(fetchAnalytics("/api/admin/analytics/realtime/visitors")).resolves.toBe(0);
  });
  it("rejects HTML returned with a successful status", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<html>login</html>")));
    await expect(fetchAnalytics("/api/admin/analytics/aggregate")).rejects.toThrow("respuesta inválida");
  });
  it("reads the dimension keys used by Stats API v1", () => {
    expect(breakdownName({ page: "/cursos", visitors: 3 }, "page")).toBe("/cursos");
    expect(breakdownName({ source: "Google", visitors: 3 }, "source")).toBe("Google");
    expect(breakdownName({ country: "CO", visitors: 3 }, "country")).toBe("CO");
    expect(breakdownName({ device: "Mobile", visitors: 3 }, "device")).toBe("Mobile");
  });
});
