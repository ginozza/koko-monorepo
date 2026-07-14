import { useState } from "react";
import { useAuthRateLimitConfig, useAdminAuditLogs, useFilteredAuditLogs } from "@/hooks/useAdminData";
import { useUpdateRateLimit, useResolveReport, useDismissReport } from "@/hooks/useAdminMutations";
import { AdminDataTable, type Column } from "@/components/admin/AdminDataTable";
import { AdminStatusBadge } from "@/components/admin/AdminStatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useQuery } from "@tanstack/react-query";
import type { AuditLog } from "@/hooks/useAdminData";
import { Settings2, Shield, FileClock, Check, X, RefreshCw } from "lucide-react";

function formatDate(d: string) {
  return new Date(d).toLocaleDateString("es-CO", { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

const auditDetail = (l: AuditLog) => {
  if (!l.meta) return l.action;
  if (l.meta.fromVersion && l.meta.toVersion) {
    return `v${l.meta.fromVersion} → v${l.meta.toVersion}`;
  }
  if (l.meta.amount) return `${l.meta.amount} XP`;
  return Object.values(l.meta).join(" ") || l.action;
};

export default function AdminSystem() {
  const { data: rateLimit } = useAuthRateLimitConfig();
  const { data: auditLogs, isLoading: auditLoading } = useAdminAuditLogs();
  const updateRateLimit = useUpdateRateLimit();
  const resolve = useResolveReport();
  const dismiss = useDismissReport();
  const [windowSec, setWindowSec] = useState("");
  const [maxEvents, setMaxEvents] = useState("");

  // Review queue
  const { data: reviewQueue } = useQuery<{
    tickets: { ticketId: string; source: string; topic: string; reporter: string; createdAt: string; priority: string }[];
  }>({
    queryKey: ["instructor", "reviews"],
    queryFn: () => fetch("/api/instructor/reviews?page=1&pageSize=20", { credentials: "include" }).then((r) => r.json()),
    staleTime: 30_000,
  });

  const tickets = reviewQueue?.tickets?.filter((t) => t.source === "community-report") ?? [];
  const visibleLogs = auditLogs?.slice(0, 50) ?? [];

  const auditColumns: Column<AuditLog>[] = [
    {
      key: "date",
      header: "Fecha",
      render: (l) => <span className="text-xs">{formatDate(l.createdAt)}</span>,
    },
    {
      key: "actor",
      header: "Actor",
      render: (l) => <span className="text-xs font-mono">{l.actorId.slice(0, 8)}...</span>,
    },
    {
      key: "action",
      header: "Accion",
      render: (l) => <span className="text-xs">{l.action}</span>,
    },
    {
      key: "detail",
      header: "Detalle",
      render: (l) => <span className="text-xs text-muted-foreground">{auditDetail(l)}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Sistema</h1>
        <p className="text-sm text-muted-foreground mt-1">Configuracion, auditoria y moderacion</p>
      </div>

      <Tabs defaultValue="audit">
        <TabsList>
          <TabsTrigger value="audit"><FileClock className="h-3.5 w-3.5 mr-1" /> Auditoria</TabsTrigger>
          <TabsTrigger value="moderation"><Shield className="h-3.5 w-3.5 mr-1" /> Moderacion</TabsTrigger>
          <TabsTrigger value="config"><Settings2 className="h-3.5 w-3.5 mr-1" /> Configuracion</TabsTrigger>
        </TabsList>

        <TabsContent value="audit" className="mt-4">
          <AdminDataTable
            columns={auditColumns}
            data={visibleLogs}
            keyField="id"
            loading={auditLoading}
            emptyMessage="Sin registros de auditoria."
          />
        </TabsContent>

        <TabsContent value="moderation" className="mt-4 space-y-4">
          {tickets.length === 0 ? (
            <p className="text-sm text-muted-foreground p-6 bg-muted/30 rounded-xl text-center">
              Sin reportes abiertos.
            </p>
          ) : (
            tickets.map((t) => (
              <Card key={t.ticketId}>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="text-sm font-medium">{t.topic}</p>
                    <p className="text-xs text-muted-foreground">
                      Reportado: {t.reporter || "anonimo"} &middot; {formatDate(t.createdAt)}
                    </p>
                    <AdminStatusBadge status={t.priority === "high" ? "open" : "pending"} />
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="ghost" onClick={() => resolve.mutate(t.ticketId)}>
                      <Check className="h-3.5 w-3.5 text-green-600 mr-1" /> Resolver
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => dismiss.mutate(t.ticketId)}>
                      <X className="h-3.5 w-3.5 text-red-600 mr-1" /> Descartar
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="config" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium">Rate Limiting de Auth</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {rateLimit && (
                <p className="text-sm text-muted-foreground">
                  Actual: {rateLimit.maxEvents} eventos / {rateLimit.windowSeconds}s
                </p>
              )}
              <div className="flex items-center gap-3">
                <input
                  className="text-sm bg-transparent border-b border-dashed border-muted-foreground/30 outline-none p-1 w-28 focus:border-primary"
                  placeholder="Ventana (s)"
                  value={windowSec}
                  onChange={(e) => setWindowSec(e.target.value)}
                />
                <input
                  className="text-sm bg-transparent border-b border-dashed border-muted-foreground/30 outline-none p-1 w-28 focus:border-primary"
                  placeholder="Max eventos"
                  value={maxEvents}
                  onChange={(e) => setMaxEvents(e.target.value)}
                />
                <Button
                  size="sm"
                  onClick={() => {
                    updateRateLimit.mutate({
                      windowSeconds: Number(windowSec) || rateLimit?.windowSeconds || 300,
                      maxEvents: Number(maxEvents) || rateLimit?.maxEvents || 20,
                    });
                  }}
                  disabled={updateRateLimit.isPending}
                >
                  <RefreshCw className="h-3.5 w-3.5 mr-1" /> Guardar
                </Button>
              </div>
              {updateRateLimit.isError && (
                <p className="text-sm text-red-600">Error al guardar.</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
