import { fetchAnalytics, breakdownName, type AnalyticsBreakdown } from "@/lib/analytics";
import { useQuery } from "@tanstack/react-query";
import { AdminKpiCard } from "@/components/admin/AdminKpiCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from "recharts";
import { Globe, MousePointer, Users, Eye, ExternalLink, TrendingUp, Monitor, Smartphone } from "lucide-react";
import { Link } from "react-router-dom";

const PROXY = "/api/admin/analytics";
const SITE = import.meta.env.VITE_PLAUSIBLE_SITE || (typeof window !== "undefined" && window.location.hostname !== "localhost" ? "kokoacademy.xyz" : "localhost");
const PLAUSIBLE_DASHBOARD_URL = import.meta.env.VITE_PLAUSIBLE_URL || (typeof window !== "undefined" && window.location.hostname !== "localhost" ? "https://plausible.kokoacademy.xyz" : "http://localhost:8000");
const PERIOD = "30d";
const COLORS = ["#6366f1", "#14b8a6", "#f59e0b", "#ef4444", "#8b5cf6", "#3b82f6", "#ec4899", "#22c55e"];

interface TimeseriesPoint { date: string; visitors: number; }
type BreakdownItem = AnalyticsBreakdown;
interface AggregateResult { results: { visitors: { value: number }; pageviews: { value: number }; bounce_rate: { value: number }; visit_duration: { value: number } } };
type RealtimeResult = number | { results: number[] };

export default function AdminAnalytics() {
  const { data: aggregate, isLoading: aggLoading, error: aggError } = useQuery<AggregateResult>({
    queryKey: ["analytics", "aggregate"],
    queryFn: () => fetchAnalytics<AggregateResult>(`${PROXY}/aggregate?site_id=${SITE}&period=${PERIOD}&metrics=visitors,pageviews,bounce_rate,visit_duration`),
    staleTime: 60_000,
  });

  const { data: timeseries, isLoading: tsLoading, error: tsError } = useQuery<{ results: TimeseriesPoint[] }>({
    queryKey: ["analytics", "timeseries"],
    queryFn: () => fetchAnalytics<{ results: TimeseriesPoint[] }>(`${PROXY}/timeseries?site_id=${SITE}&period=${PERIOD}&interval=date`),
    staleTime: 60_000,
  });

  const { data: topPages, error: pagesError } = useQuery<{ results: BreakdownItem[] }>({
    queryKey: ["analytics", "pages"],
    queryFn: () => fetchAnalytics<{ results: BreakdownItem[] }>(`${PROXY}/breakdown?site_id=${SITE}&period=${PERIOD}&property=event:page&limit=8`),
    staleTime: 60_000,
  });

  const { data: sources, error: sourcesError } = useQuery<{ results: BreakdownItem[] }>({
    queryKey: ["analytics", "sources"],
    queryFn: () => fetchAnalytics<{ results: BreakdownItem[] }>(`${PROXY}/breakdown?site_id=${SITE}&period=${PERIOD}&property=visit:source&limit=8`),
    staleTime: 60_000,
  });

  const { data: countries, error: countriesError } = useQuery<{ results: BreakdownItem[] }>({
    queryKey: ["analytics", "countries"],
    queryFn: () => fetchAnalytics<{ results: BreakdownItem[] }>(`${PROXY}/breakdown?site_id=${SITE}&period=${PERIOD}&property=visit:country&limit=8`),
    staleTime: 5 * 60_000,
  });

  const { data: devices, error: devicesError } = useQuery<{ results: BreakdownItem[] }>({
    queryKey: ["analytics", "devices"],
    queryFn: () => fetchAnalytics<{ results: BreakdownItem[] }>(`${PROXY}/breakdown?site_id=${SITE}&period=${PERIOD}&property=visit:device&limit=5`),
    staleTime: 5 * 60_000,
  });

  const { data: browsers, error: browsersError } = useQuery<{ results: BreakdownItem[] }>({
    queryKey: ["analytics", "browsers"],
    queryFn: () => fetchAnalytics<{ results: BreakdownItem[] }>(`${PROXY}/breakdown?site_id=${SITE}&period=${PERIOD}&property=visit:browser&limit=6`),
    staleTime: 5 * 60_000,
  });

  const { data: realtime, error: realtimeError } = useQuery<RealtimeResult>({
    queryKey: ["analytics", "realtime"],
    queryFn: () => fetchAnalytics<RealtimeResult>(`${PROXY}/realtime/visitors?site_id=${SITE}`),
    staleTime: 30_000,
    refetchInterval: 30_000,
  });

  const analyticsError = [aggError, tsError, pagesError, sourcesError, countriesError, devicesError, browsersError, realtimeError].find(Boolean);
  const a = aggregate?.results;

  const pageData = (topPages?.results ?? []).map(p => ({ name: breakdownName(p, "page").replace(/\/$/, "") || "/", visitas: p.visitors }));
  const sourceData = (sources?.results ?? []).map(s => ({ name: breakdownName(s, "source") || "Directo", visitas: s.visitors }));
  const countryData = (countries?.results ?? []).map(c => ({ name: breakdownName(c, "country"), visitas: c.visitors }));
  const deviceData = (devices?.results ?? []).map(d => ({ name: breakdownName(d, "device") === "Mobile" ? "Celular" : breakdownName(d, "device") === "Desktop" ? "Escritorio" : breakdownName(d, "device"), visitas: d.visitors }));
  const browserData = (browsers?.results ?? []).map(b => ({ name: breakdownName(b, "browser"), visitas: b.visitors }));

  const formatDuration = (s: number) => { const m = Math.floor(s / 60); return `${m}m ${Math.floor(s % 60)}s`; };
  const realtimeVisitors = typeof realtime === "number" ? realtime : realtime?.results?.[0] ?? null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Analitica Web</h1>
          <p className="text-sm text-muted-foreground mt-1">Trafico del sitio publico — ultimos {PERIOD}</p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <a href={PLAUSIBLE_DASHBOARD_URL} target="_blank" rel="noopener noreferrer">
            <ExternalLink className="h-3.5 w-3.5 mr-1" /> Abrir Plausible
          </a>
        </Button>
      </div>

      {analyticsError && <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm">
        <p className="font-semibold">No se pudo cargar la analítica</p>
        <p className="mt-1">{analyticsError instanceof Error ? analyticsError.message : "Revisa la configuración de Plausible."}</p>
        <p className="mt-1 text-muted-foreground">Los gráficos vacíos no significan que no haya visitas.</p>
      </div>}

      {/* KPI cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <AdminKpiCard title="Visitantes unicos" value={a?.visitors?.value?.toLocaleString() ?? "-"} icon={Users} loading={aggLoading} />
        <AdminKpiCard title="Pageviews" value={a?.pageviews?.value?.toLocaleString() ?? "-"} icon={Eye} loading={aggLoading} />
        <AdminKpiCard title="Tasa de rebote" value={a ? `${a.bounce_rate.value}%` : "-"} icon={MousePointer} loading={aggLoading} />
        <AdminKpiCard title="Tiempo medio" value={a ? formatDuration(a.visit_duration.value) : "-"} icon={TrendingUp} loading={aggLoading} />
        <AdminKpiCard title="Ahora" value={realtimeVisitors != null ? realtimeVisitors : "-"} icon={Globe} subtitle="en linea" loading={false} />
      </div>

      {/* Timeseries + Sources */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Visitas Diarias</CardTitle></CardHeader>
          <CardContent>
            {tsLoading ? <Skeleton className="h-64 w-full" /> : !timeseries?.results?.length ? (
              <div className="flex items-center justify-center h-64 text-sm text-muted-foreground bg-muted/30 rounded-xl">Esperando primeras visitas...</div>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={timeseries.results}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="visitors" name="Visitantes" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Fuentes de Trafico</CardTitle></CardHeader>
          <CardContent>
            {!sourceData.length ? <Skeleton className="h-64 w-full" /> : (
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie data={sourceData} cx="50%" cy="50%" outerRadius={70} dataKey="visitas" nameKey="name">
                    {sourceData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Pages + Devices + Browsers */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Paginas mas Visitadas</CardTitle></CardHeader>
          <CardContent>
            {!pageData.length ? <Skeleton className="h-48 w-full" /> : (
              <div className="space-y-2">
                {pageData.map(p => (
                  <div key={p.name} className="flex items-center justify-between text-sm">
                    <Link to={p.name === "/" ? "/" : p.name} className="text-primary hover:underline truncate max-w-[70%]">{p.name}</Link>
                    <span className="font-medium tabular-nums">{p.visitas}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium"><Monitor className="h-3.5 w-3.5 inline mr-1" /> Dispositivos</CardTitle></CardHeader>
          <CardContent>
            {!deviceData.length ? <Skeleton className="h-48 w-full" /> : (
              <div className="space-y-2">
                {deviceData.map(d => (
                  <div key={d.name} className="flex items-center justify-between text-sm">
                    <span>{d.name === "Celular" ? <Smartphone className="h-3.5 w-3.5 inline mr-1" /> : <Monitor className="h-3.5 w-3.5 inline mr-1" />}{d.name}</span>
                    <span className="font-medium tabular-nums">{d.visitas}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Navegadores</CardTitle></CardHeader>
          <CardContent>
            {!browserData.length ? <Skeleton className="h-48 w-full" /> : (
              <div className="space-y-2">
                {browserData.map(b => (
                  <div key={b.name} className="flex items-center justify-between text-sm">
                    <span>{b.name}</span>
                    <span className="font-medium tabular-nums">{b.visitas}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Countries */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Paises</CardTitle></CardHeader>
        <CardContent>
          {!countryData.length ? <Skeleton className="h-20 w-full" /> : (
            <div className="flex flex-wrap gap-3">
              {countryData.map(c => (
                <div key={c.name} className="flex items-center gap-1.5 bg-muted/40 rounded-full px-3 py-1 text-xs">
                  <span>{c.name}</span>
                  <span className="font-medium">{c.visitas}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
