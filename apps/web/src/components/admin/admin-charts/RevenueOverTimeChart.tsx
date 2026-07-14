import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import type { MonthlyAggregation } from "@/hooks/useAdminData";

interface RevenueOverTimeChartProps {
  data: MonthlyAggregation[];
  loading?: boolean;
}

const formatCOP = (v: number) =>
  new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(v);

export function RevenueOverTimeChart({ data, loading }: RevenueOverTimeChartProps) {
  if (loading) {
    return <div className="h-64 bg-muted/30 rounded-xl animate-pulse" />;
  }

  if (!data.length) {
    return (
      <div className="flex items-center justify-center h-64 text-sm text-muted-foreground bg-muted/30 rounded-xl">
        Sin datos de ingresos aun
      </div>
    );
  }

  const chartData = data.map((d) => ({
    month: d.month,
    Ingresos: d.total,
  }));

  return (
    <div className="bg-muted/30 rounded-xl p-4">
      <h3 className="text-sm font-medium text-muted-foreground mb-3">Ingresos Mensuales</h3>
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="month" tick={{ fontSize: 12 }} />
          <YAxis tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 12 }} />
          <Tooltip formatter={(v: number) => [formatCOP(v), "Ingresos"]} />
          <Bar dataKey="Ingresos" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
