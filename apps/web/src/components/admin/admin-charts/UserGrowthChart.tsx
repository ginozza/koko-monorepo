import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import type { MonthlyCount } from "@/hooks/useAdminData";

interface UserGrowthChartProps {
  data: MonthlyCount[];
  loading?: boolean;
}

export function UserGrowthChart({ data, loading }: UserGrowthChartProps) {
  if (loading) {
    return <div className="h-64 bg-muted/30 rounded-xl animate-pulse" />;
  }

  if (!data.length) {
    return (
      <div className="flex items-center justify-center h-64 text-sm text-muted-foreground bg-muted/30 rounded-xl">
        Sin datos de registros aun
      </div>
    );
  }

  const chartData = data.map((d) => ({
    month: d.month,
    Registros: d.count,
  }));

  return (
    <div className="bg-muted/30 rounded-xl p-4">
      <h3 className="text-sm font-medium text-muted-foreground mb-3">Crecimiento de Usuarios</h3>
      <ResponsiveContainer width="100%" height={220}>
        <AreaChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="month" tick={{ fontSize: 12 }} />
          <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
          <Tooltip />
          <Area type="monotone" dataKey="Registros" stroke="hsl(var(--primary))" fill="hsl(var(--primary) / 0.2)" strokeWidth={2} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
