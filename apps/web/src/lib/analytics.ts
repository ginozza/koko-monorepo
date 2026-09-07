export async function fetchAnalytics<T>(url: string): Promise<T> {
  const response = await fetch(url, { credentials: "include" });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(typeof body?.error === "string" ? body.error : `No se pudo consultar Plausible (HTTP ${response.status}).`);
  if (body === null) throw new Error("Plausible devolvió una respuesta inválida.");
  return body as T;
}

export interface AnalyticsBreakdown {
  name?: string;
  page?: string;
  source?: string;
  country?: string;
  device?: string;
  browser?: string;
  visitors: number;
}

export function breakdownName(item: AnalyticsBreakdown, property: keyof AnalyticsBreakdown): string {
  return String(item[property] ?? item.name ?? "");
}
