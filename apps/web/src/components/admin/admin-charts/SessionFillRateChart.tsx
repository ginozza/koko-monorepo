import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

interface SessionFillRateChartProps {
  totalSessions: number;
  avgFillRate: number;
  loading?: boolean;
}

export function SessionFillRateChart({ totalSessions, avgFillRate, loading }: SessionFillRateChartProps) {
  if (loading) {
    return <div className="h-48 bg-muted/30 rounded-xl animate-pulse" />;
  }

  const pct = Math.round(avgFillRate * 100);
  const data = [{ name: "Ocupacion", value: pct }];

  return (
    <div className="bg-muted/30 rounded-xl p-4">
      <h3 className="text-sm font-medium text-muted-foreground mb-3">Sesiones de Mentoria</h3>
      <div className="flex items-baseline gap-2 mb-2">
        <span className="text-3xl font-bold">{totalSessions}</span>
        <span className="text-sm text-muted-foreground">sesiones finalizadas</span>
      </div>
      <div className="mb-2">
        <span className="text-sm text-muted-foreground">Ocupacion promedio: </span>
        <span className="text-sm font-semibold">{pct}%</span>
      </div>
      <ResponsiveContainer width="100%" height={40}>
        <BarChart data={data} layout="vertical">
          <CartesianGrid strokeDasharray="3 3" horizontal={false} />
          <XAxis type="number" domain={[0, 100]} hide />
          <YAxis type="category" dataKey="name" hide />
          <Tooltip formatter={(v: number) => [`${v}%`, "Ocupacion"]} />
          <Bar dataKey="value" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
