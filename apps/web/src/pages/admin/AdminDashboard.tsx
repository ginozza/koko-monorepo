import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useState, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useAdminMetrics, useAdminTimeSeries, useAdminPayments, useExpiringSubscriptions } from "@/hooks/useAdminData";
import { useUpdateCosts } from "@/hooks/useAdminMutations";
import { AdminKpiCard } from "@/components/admin/AdminKpiCard";
import { AdminStatusBadge } from "@/components/admin/AdminStatusBadge";
import { RevenueOverTimeChart } from "@/components/admin/admin-charts/RevenueOverTimeChart";
import { UserGrowthChart } from "@/components/admin/admin-charts/UserGrowthChart";
import { PlanDistributionChart } from "@/components/admin/admin-charts/PlanDistributionChart";
import { SessionFillRateChart } from "@/components/admin/admin-charts/SessionFillRateChart";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import {
  Users, HandCoins, GraduationCap, TrendingUp,
  AlertTriangle, RefreshCw, ExternalLink,
  Activity, Target, Ban, MousePointer, Monitor, BookOpen,
} from "lucide-react";

const formatCOP = (v: number) =>
  new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(v);

function CostCell({ label, value, field }: { label: string; value: number; field: "infraCost" | "servicesCost" | "marketingCost" }) {
  const [editing, setEditing] = useState(false);
  const [v, setV] = useState(String(value));
  const updateCosts = useUpdateCosts();

  const save = useCallback(() => {
    const num = parseInt(v.replace(/\D/g, ""), 10);
    if (isNaN(num) || num < 0) { setEditing(false); return; }
    updateCosts.mutate({ infraCost: 0, servicesCost: 0, marketingCost: 0, [field]: num } as never, {
      onSuccess: () => setEditing(false),
    });
  }, [v, field, updateCosts]);

  return (
    <div onClick={() => { if (!editing) { setEditing(true); setV(String(value)); } }}>
      <span className="text-muted-foreground text-xs">{label}</span>
      {editing ? (
        <input
          className="text-lg font-bold text-red-600 bg-transparent border-none outline-none p-0 m-0 w-full"
          value={v}
          onChange={e => setV(e.target.value)}
          onBlur={save}
          onKeyDown={e => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); if (e.key === "Escape") setEditing(false); }}
          autoFocus
        />
      ) : (
        <div className="text-lg font-bold text-red-600 cursor-pointer hover:opacity-70">{formatCOP(value)}</div>
      )}
    </div>
  );
}

export default function AdminDashboard() {
  const { user } = useAuth();
  const { data: metrics, isLoading: metricsLoading } = useAdminMetrics();
  const { data: ts, isLoading: tsLoading } = useAdminTimeSeries(12);
  const { data: payments, isLoading: paymentsLoading } = useAdminPayments();
  const { data: expiring } = useExpiringSubscriptions(7);

  const mrr = useMemo(() => ts?.monthlyRevenue?.length ? ts.monthlyRevenue[ts.monthlyRevenue.length - 1].total : 0, [ts]);
  const lastPayments = useMemo(() => payments?.slice(0, 5) ?? [], [payments]);
  const pendingPayments = useMemo(() => payments?.filter(p => p.status === "pending").length ?? 0, [payments]);

  const conversionRate = useMemo(() => {
    if (!metrics) return 0;
    const total = metrics.plans.base + metrics.plans.pro + metrics.plans.plus + metrics.plans.free_trial;
    if (!total) return 0;
    return Math.round(((metrics.plans.base + metrics.plans.pro + metrics.plans.plus) / total) * 100);
  }, [metrics]);

  // Course completion chart data
  const courseData = useMemo(() =>
    (ts?.topCourses ?? []).map(c => ({ name: c.title || c.courseId, Inscritos: c.enrollments, Completados: c.completions })),
  [ts]);

  // Client errors chart data
  const errorData = useMemo(() =>
    (ts?.clientErrorsByRoute ?? []).map(e => ({ name: e.route, Errores: e.count })),
  [ts]);

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Centro de operaciones</span>
          <h1 className="text-2xl font-bold">Dashboard Admin</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {user?.name ? `Bienvenido, ${user.name}` : "Monitorea la plataforma en tiempo real."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link to="/admin/analytics"><ExternalLink className="h-3.5 w-3.5 mr-1" /> Analytics Web</Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link to="/community"><ExternalLink className="h-3.5 w-3.5 mr-1" /> Comunidad</Link>
          </Button>
          <Button variant="secondary" size="sm" onClick={() => window.location.reload()}>
            <RefreshCw className="h-3.5 w-3.5 mr-1" /> Refrescar
          </Button>
        </div>
      </div>

      {/* KPI Cards — Row 1: Users & Growth */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <AdminKpiCard title="Usuarios" value={metrics?.counts?.users ?? "-"} icon={Users} loading={metricsLoading} />
        <AdminKpiCard title="DAU" value={ts?.dau ?? "-"} icon={Activity} subtitle="ultimas 24h" loading={tsLoading} />
        <AdminKpiCard title="MAU" value={ts?.mau ?? "-"} icon={Users} subtitle="ultimos 30d" loading={tsLoading} />
        <AdminKpiCard title="MRR" value={formatCOP(mrr)} icon={HandCoins} subtitle="este mes" loading={tsLoading} />
        <AdminKpiCard title="Conversion" value={`${conversionRate}%`} icon={TrendingUp} subtitle="free → pago" loading={metricsLoading} />
        <AdminKpiCard title="Monitores" value={metrics?.roles?.monitor ?? "-"} icon={GraduationCap} loading={metricsLoading} />
      </div>

      {/* KPI Cards — Row 2: Health */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <AdminKpiCard title="MRR Growth" value={`${(ts?.mrrGrowthRate ?? 0).toFixed(1)}%`} icon={TrendingUp}
          trend={ts?.mrrGrowthRate != null ? { value: Math.abs(ts.mrrGrowthRate), positive: ts.mrrGrowthRate >= 0 } : undefined} loading={tsLoading} />
        <AdminKpiCard title="Churn Rate" value={`${(ts?.churnRate ?? 0).toFixed(1)}%`} icon={Ban}
          trend={ts?.churnRate != null ? { value: ts.churnRate, positive: false } : undefined} loading={tsLoading} />
        <AdminKpiCard title="ARPU" value={formatCOP(ts?.arpu ?? 0)} icon={Target} subtitle="/mes" loading={tsLoading} />
        <AdminKpiCard title="Completacion" value={`${(ts?.courseCompletionRate ?? 0).toFixed(0)}%`} icon={BookOpen} subtitle="cursos" loading={tsLoading} />
        <AdminKpiCard title="Pagos pend." value={pendingPayments} icon={AlertTriangle} loading={paymentsLoading} />
        <AdminKpiCard title="Expiran pronto" value={expiring?.length ?? "-"} icon={AlertTriangle} subtitle="en 7 dias" />
      </div>

      {/* Cash Flow & Reinvestment */}
      <Card className="border-primary/30 bg-primary/5">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <HandCoins className="h-4 w-4" /> Flujo de Caja Mensual
          </CardTitle>
        </CardHeader>
        <CardContent>
          {tsLoading ? <Skeleton className="h-20 w-full" /> : (
            <div className="grid grid-cols-2 md:grid-cols-6 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">Ingresos (MRR)</span>
                <div className="text-lg font-bold text-green-700">{formatCOP(mrr)}</div>
              </div>
              <CostCell label="Infra" value={ts?.monthlyInfraCost ?? 0} field="infraCost" />
              <CostCell label="Servicios" value={ts?.monthlyServicesCost ?? 0} field="servicesCost" />
              <CostCell label="Marketing" value={ts?.monthlyMarketingCost ?? 0} field="marketingCost" />
              <div>
                <span className="text-muted-foreground">Ganancia Neta</span>
                <div className={`text-lg font-bold ${(ts?.netProfit ?? 0) >= 0 ? 'text-green-700' : 'text-red-600'}`}>
                  {formatCOP(ts?.netProfit ?? 0)}
                </div>
              </div>
              <div>
                <span className="text-muted-foreground">Margen</span>
                <div className={`text-lg font-bold ${(ts?.profitMargin ?? 0) >= 0 ? 'text-green-700' : 'text-red-600'}`}>
                  {(ts?.profitMargin ?? 0).toFixed(1)}%
                </div>
              </div>
            </div>
          )}
          {ts?.reinvestmentRecommendation && !tsLoading && (
            <div className="mt-3 p-3 bg-muted/50 rounded-lg text-sm text-muted-foreground border">
              <span className="font-medium text-foreground">Recomendacion: </span>
              {ts.reinvestmentRecommendation}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Charts row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <RevenueOverTimeChart data={ts?.monthlyRevenue ?? []} loading={tsLoading} />
        <UserGrowthChart data={ts?.monthlyRegistrations ?? []} loading={tsLoading} />
      </div>

      {/* Charts row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <PlanDistributionChart data={ts?.planDistribution ?? {}} loading={tsLoading} />
        <SessionFillRateChart totalSessions={ts?.totalSessions ?? 0} avgFillRate={ts?.avgSessionFillRate ?? 0} loading={tsLoading} />
        {/* Course completions */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Completacion por Curso</CardTitle></CardHeader>
          <CardContent>
            {tsLoading ? <Skeleton className="h-40 w-full" /> : !courseData.length ? (
              <p className="text-sm text-muted-foreground text-center py-8">Sin datos de cursos aun.</p>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={courseData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 10 }} />
                  <YAxis type="category" dataKey="name" width={100} tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Bar dataKey="Inscritos" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bottom row: Client errors + Expiring + Payments */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Client errors */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Errores Cliente (30d)</CardTitle></CardHeader>
          <CardContent>
            {tsLoading ? <Skeleton className="h-40 w-full" /> : !errorData.length ? (
              <p className="text-sm text-muted-foreground text-center py-8">Sin errores recientes.</p>
            ) : (
              <div className="space-y-2">
                {errorData.map(e => (
                  <div key={e.name} className="flex items-center justify-between text-xs">
                    <span className="font-mono text-muted-foreground truncate max-w-[75%]">{e.name}</span>
                    <span className="font-medium text-red-600">{e.Errores}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Expiring */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Suscripciones por Expirar</CardTitle></CardHeader>
          <CardContent>
            {!expiring ? <Skeleton className="h-40 w-full" /> : expiring.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">Sin suscripciones por expirar.</p>
            ) : (
              <div className="space-y-2">
                {expiring.slice(0, 6).map(u => (
                  <div key={u.id} className="flex items-center justify-between text-sm border-b pb-2 last:border-0">
                    <span className="font-medium">@{u.username}</span>
                    <AdminStatusBadge status={u.plan} />
                  </div>
                ))}
                {expiring.length > 6 && <p className="text-xs text-muted-foreground">+{expiring.length - 6} mas...</p>}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Latest payments */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Ultimas Transacciones</CardTitle></CardHeader>
          <CardContent>
            {paymentsLoading ? <Skeleton className="h-40 w-full" /> : !lastPayments.length ? (
              <p className="text-sm text-muted-foreground text-center py-8">Sin transacciones aun.</p>
            ) : (
              <div className="space-y-2">
                {lastPayments.map(p => (
                  <div key={p.id} className="flex items-center justify-between text-sm border-b pb-2 last:border-0">
                    <div>
                      <span className="font-medium">{formatCOP(p.amountCop)}</span>
                      <span className="text-muted-foreground ml-2">- {p.plan}</span>
                    </div>
                    <AdminStatusBadge status={p.status} />
                  </div>
                ))}
              </div>
            )}
            <Button variant="ghost" size="sm" asChild className="mt-2 w-full text-xs">
              <Link to="/admin/payments">Ver todos los pagos</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
