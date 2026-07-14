import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from "recharts";

interface PlanDistributionChartProps {
  data: Record<string, number>;
  loading?: boolean;
}

const COLORS: Record<string, string> = {
  base: "#3b82f6",
  pro: "#6366f1",
  plus: "#8b5cf6",
  free_trial: "#14b8a6",
};

const LABELS: Record<string, string> = {
  base: "Base",
  pro: "Pro",
  plus: "Plus",
  free_trial: "Prueba",
};

export function PlanDistributionChart({ data, loading }: PlanDistributionChartProps) {
  if (loading) {
    return <div className="h-64 bg-muted/30 rounded-xl animate-pulse" />;
  }

  const chartData = Object.entries(data)
    .filter(([, count]) => count > 0)
    .map(([plan, count]) => ({
      name: LABELS[plan] || plan,
      value: count,
      color: COLORS[plan] || "#6b7280",
    }));

  if (!chartData.length) {
    return (
      <div className="flex items-center justify-center h-64 text-sm text-muted-foreground bg-muted/30 rounded-xl">
        Sin datos de planes
      </div>
    );
  }

  return (
    <div className="bg-muted/30 rounded-xl p-4">
      <h3 className="text-sm font-medium text-muted-foreground mb-3">Distribucion de Planes</h3>
      <ResponsiveContainer width="100%" height={220}>
        <PieChart>
          <Pie data={chartData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={2} dataKey="value">
            {chartData.map((entry, i) => (
              <Cell key={i} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip formatter={(v: number) => [v, "Usuarios"]} />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
