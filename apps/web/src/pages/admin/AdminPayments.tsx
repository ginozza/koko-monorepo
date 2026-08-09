import { useMemo, useState } from "react";
import { useAdminPayments, useAdminWompiTransactions, useAdminTimeSeries } from "@/hooks/useAdminData";
import { AdminDataTable, type Column } from "@/components/admin/AdminDataTable";
import { AdminStatusBadge } from "@/components/admin/AdminStatusBadge";
import { AdminKpiCard } from "@/components/admin/AdminKpiCard";
import { RevenueOverTimeChart } from "@/components/admin/admin-charts/RevenueOverTimeChart";
import type { PaymentEvent, WompiTransaction } from "@/hooks/useAdminData";
import { HandCoins, DollarSign, AlertTriangle, CheckCircle, CreditCard } from "lucide-react";

const formatCOP = (v: number) =>
  new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(v);

const formatDate = (d: string) =>
  new Date(d).toLocaleDateString("es-CO", { year: "numeric", month: "short", day: "numeric" });

export default function AdminPayments() {
  const { data: payments, isLoading, error } = useAdminPayments();
  const { data: timeseries, isLoading: tsLoading } = useAdminTimeSeries(12);
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const filtered = useMemo(() => {
    if (!payments) return [];
    if (statusFilter === "all") return payments;
    return payments.filter((p) => p.status === statusFilter);
  }, [payments, statusFilter]);

  const summary = useMemo(() => {
    if (!payments) return { total: 0, completed: 0, pending: 0, refunded: 0 };
    return {
      total: payments.reduce((s, p) => s + (p.status === "completed" ? p.amountCop : 0), 0),
      completed: payments.filter((p) => p.status === "completed").length,
      pending: payments.filter((p) => p.status === "pending").length,
      refunded: payments.filter((p) => p.status === "refunded").length,
    };
  }, [payments]);

  const columns: Column<PaymentEvent>[] = [
    {
      key: "user",
      header: "Usuario",
      render: (p) => <span className="text-xs font-mono">{p.userId.slice(0, 8)}...</span>,
    },
    {
      key: "plan",
      header: "Plan",
      render: (p) => <AdminStatusBadge status={p.plan} />,
    },
    {
      key: "amount",
      header: "Monto",
      render: (p) => <span className="font-medium">{formatCOP(p.amountCop)}</span>,
    },
    {
      key: "status",
      header: "Estado",
      render: (p) => <AdminStatusBadge status={p.status} />,
    },
    {
      key: "date",
      header: "Fecha",
      render: (p) => formatDate(p.createdAt),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Pagos e Ingresos</h1>
        <p className="text-sm text-muted-foreground mt-1">Historial de transacciones y metricas de revenue</p>
      </div>

      {/* Revenue summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <AdminKpiCard title="Revenue Total" value={formatCOP(summary.total)} icon={DollarSign} />
        <AdminKpiCard title="Completados" value={summary.completed} icon={CheckCircle} />
        <AdminKpiCard title="Pendientes" value={summary.pending} icon={AlertTriangle} />
        <AdminKpiCard title="Reembolsados" value={summary.refunded} icon={HandCoins} />
      </div>

      {/* Revenue chart */}
      <RevenueOverTimeChart data={timeseries?.monthlyRevenue ?? []} loading={tsLoading} />

      {/* Payments table */}
      <div className="flex items-center gap-2">
        {["all", "completed", "pending", "failed", "refunded"].map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`px-3 py-1 text-xs rounded-full border ${
              statusFilter === s
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-background text-muted-foreground border-border hover:bg-muted"
            }`}
          >
            {s === "all" ? "Todos" : s.charAt(0).toUpperCase() + s.slice(1)}
          </button>
        ))}
      </div>

      <AdminDataTable
        columns={columns}
        data={filtered}
        keyField="id"
        loading={isLoading}
        error={error ? "Error al cargar pagos." : undefined}
        emptyMessage="Sin eventos de pago."
      />

      {/* Wompi Transactions */}
      <WompiTransactionsSection />
    </div>
  );
}

function WompiTransactionsSection() {
  const { data: txs, isLoading, error } = useAdminWompiTransactions();
  const [typeFilter, setTypeFilter] = useState<string>("all");

  const filtered = useMemo(() => {
    if (!txs) return [];
    if (typeFilter === "all") return txs;
    return txs.filter((t) => t.paymentType === typeFilter);
  }, [txs, typeFilter]);

  const wompiColumns: Column<WompiTransaction>[] = [
    {
      key: "user",
      header: "Usuario",
      render: (t) => <span className="text-xs font-mono">{t.userId.slice(0, 8)}...</span>,
    },
    {
      key: "reference",
      header: "Referencia",
      render: (t) => <span className="text-xs font-mono">{t.reference.slice(0, 12)}...</span>,
    },
    {
      key: "type",
      header: "Tipo",
      render: (t) => (
        <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${
          t.paymentType === "mentoring"
            ? "bg-amber-100 text-amber-800 border-amber-200"
            : "bg-blue-100 text-blue-800 border-blue-200"
        }`}>
          {t.paymentType === "mentoring" ? "Mentoría" : "Plan"}
        </span>
      ),
    },
    {
      key: "plan",
      header: "Plan / Sesión",
      render: (t) => (
        <span className="text-xs">
          {t.paymentType === "mentoring" && t.sessionId
            ? `Sesión ${t.sessionId.slice(0, 8)}...`
            : t.plan}
        </span>
      ),
    },
    {
      key: "amount",
      header: "Monto",
      render: (t) => <span className="font-medium">{formatCOP(t.amountCop)}</span>,
    },
    {
      key: "status",
      header: "Estado",
      render: (t) => <AdminStatusBadge status={t.status} />,
    },
    {
      key: "date",
      header: "Fecha",
      render: (t) => formatDate(t.createdAt),
    },
  ];

  return (
    <div className="space-y-4 pt-8 border-t border-border/50">
      <div>
        <h2 className="text-xl font-bold flex items-center gap-2">
          <CreditCard className="h-5 w-5 text-primary" />
          Transacciones Wompi
        </h2>
        <p className="text-sm text-muted-foreground mt-1">Pagos procesados a través de la pasarela Wompi</p>
      </div>

      <div className="flex items-center gap-2">
        {["all", "plan", "mentoring"].map((s) => (
          <button
            key={s}
            onClick={() => setTypeFilter(s)}
            className={`px-3 py-1 text-xs rounded-full border ${
              typeFilter === s
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-background text-muted-foreground border-border hover:bg-muted"
            }`}
          >
            {s === "all" ? "Todos" : s === "plan" ? "Planes" : "Mentorías"}
          </button>
        ))}
      </div>

      <AdminDataTable
        columns={wompiColumns}
        data={filtered}
        keyField="id"
        loading={isLoading}
        error={error ? "Error al cargar transacciones." : undefined}
        emptyMessage="Sin transacciones Wompi."
      />
    </div>
  );
}
