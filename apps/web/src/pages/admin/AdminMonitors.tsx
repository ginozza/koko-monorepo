import { useState } from "react";
import { useAdminMonitors, useMonitorMetrics } from "@/hooks/useAdminData";
import { useCreateMonitor, useUpdateMonitor, useDeleteMonitor } from "@/hooks/useAdminMutations";
import { AdminDataTable, type Column } from "@/components/admin/AdminDataTable";
import { AdminStatusBadge } from "@/components/admin/AdminStatusBadge";
import { AdminKpiCard } from "@/components/admin/AdminKpiCard";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { GraduationCap, Plus, Trash2, Users, Eye, EyeOff, Key } from "lucide-react";
import type { MonitorAccount } from "@/hooks/useAdminData";
import { useQuery } from "@tanstack/react-query";

export default function AdminMonitors() {
  const { data: monitors, isLoading, error } = useAdminMonitors();
  const { data: metrics } = useMonitorMetrics();
  const createMonitor = useCreateMonitor();
  const updateMonitor = useUpdateMonitor();
  const deleteMonitor = useDeleteMonitor();

  const [showCreate, setShowCreate] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [editingCourses, setEditingCourses] = useState<Record<string, string>>({});
  const [editingPassword, setEditingPassword] = useState<Record<string, string>>({});
  const [editingEmail, setEditingEmail] = useState<Record<string, string>>({});
  const [showPassword, setShowPassword] = useState<Record<string, boolean>>({});

  // Form state
  const [form, setForm] = useState({ name: "", username: "", email: "", password: "", university: "", courseIds: "" });

  // Fetch course options
  const { data: courses } = useQuery<{ id: string; title: string }[]>({
    queryKey: ["guided-courses"],
    queryFn: () => fetch("/api/guided-courses", { credentials: "include" }).then((r) => r.json()),
    staleTime: 5 * 60_000,
  });

  const handleCreate = () => {
    const courseIds = form.courseIds.split(",").map((s) => s.trim()).filter(Boolean);
    createMonitor.mutate(
      { name: form.name, username: form.username, email: form.email, password: form.password, university: form.university || undefined, courseIds },
      {
        onSuccess: () => {
          setShowCreate(false);
          setForm({ name: "", username: "", email: "", password: "", university: "", courseIds: "" });
        },
      }
    );
  };

  const handleSaveCourses = (id: string) => {
    const courseIds = (editingCourses[id] || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    updateMonitor.mutate(
      { id, courseIds },
      { onSuccess: () => setEditingCourses((prev) => { const n = { ...prev }; delete n[id]; return n; }) }
    );
  };

  const handleSavePassword = (id: string) => {
    const password = (editingPassword[id] || "").trim();
    if (!password) return;
    updateMonitor.mutate(
      { id, password },
      { onSuccess: () => setEditingPassword((prev) => { const n = { ...prev }; delete n[id]; return n; }) }
    );
  };

  const handleSaveEmail = (id: string) => {
    const email = (editingEmail[id] || "").trim();
    if (!email || !email.includes("@")) return;
    updateMonitor.mutate(
      { id, email },
      { onSuccess: () => setEditingEmail((prev) => { const n = { ...prev }; delete n[id]; return n; }) }
    );
  };

  const monitorColumns: Column<MonitorAccount>[] = [
    {
      key: "username",
      header: "Monitor",
      render: (m) => (
        <div>
          <span className="font-medium">@{m.username}</span>
          {m.name && <span className="text-xs text-muted-foreground block">{m.name}</span>}
        </div>
      ),
    },
    {
      key: "email",
      header: "Email",
      render: (m) => {
        const isEditing = m.id in editingEmail;
        return (
          <div className="flex items-center gap-2">
            {isEditing ? (
              <>
                <input
                  type="email"
                  className="w-44 rounded border border-border/50 bg-background px-2 py-1 text-xs"
                  value={editingEmail[m.id]}
                  onChange={(e) => setEditingEmail((p) => ({ ...p, [m.id]: e.target.value }))}
                  onKeyDown={(e) => { if (e.key === "Enter") handleSaveEmail(m.id); if (e.key === "Escape") setEditingEmail((p) => { const n = { ...p }; delete n[m.id]; return n; }); }}
                  placeholder="nuevo@email.com"
                  autoFocus
                />
                <button onClick={() => handleSaveEmail(m.id)} disabled={updateMonitor.isPending} className="text-green-600 hover:text-green-700 text-xs font-medium shrink-0">Guardar</button>
                <button onClick={() => setEditingEmail((p) => { const n = { ...p }; delete n[m.id]; return n; })} className="text-muted-foreground hover:text-foreground text-xs shrink-0">Cancelar</button>
              </>
            ) : (
              <span
                className="text-xs cursor-pointer hover:text-primary transition-colors"
                onClick={() => setEditingEmail((p) => ({ ...p, [m.id]: m.email }))}
                title="Clic para editar"
              >
                {m.email}
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Estado",
      render: (m) => <AdminStatusBadge status={m.isActive !== false ? "active" : "inactive"} />,
    },
    {
      key: "courses",
      header: "Cursos",
      render: (m) => {
        const isEditing = m.id in editingCourses;
        return (
          <div className="flex items-center gap-2">
            {isEditing ? (
              <input
                className="w-40 rounded border border-border/50 bg-background px-2 py-1 text-xs"
                value={editingCourses[m.id]}
                onChange={(e) => setEditingCourses((p) => ({ ...p, [m.id]: e.target.value }))}
                onKeyDown={(e) => { if (e.key === "Enter") handleSaveCourses(m.id); if (e.key === "Escape") setEditingCourses((p) => { const n = { ...p }; delete n[m.id]; return n; }); }}
                placeholder="ids separados por coma"
                autoFocus
              />
            ) : (
              <span className="text-xs text-muted-foreground">
                {(m.monitorCourseIds || []).join(", ") || "Sin cursos"}
              </span>
            )}
            {isEditing ? (
              <button onClick={() => handleSaveCourses(m.id)} disabled={updateMonitor.isPending} className="text-green-600 hover:text-green-700 text-xs font-medium">Guardar</button>
            ) : (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setEditingCourses((p) => ({ ...p, [m.id]: (m.monitorCourseIds || []).join(", ") }))}
              >
                Editar
              </Button>
            )}
          </div>
        );
      },
    },
    {
      key: "password",
      header: "Contraseña",
      render: (m) => {
        const isEditing = m.id in editingPassword;
        const isVisible = showPassword[m.id] || false;
        const hasPassword = !!m.password;
        return (
          <div className="flex items-center gap-1.5">
            {isEditing ? (
              <>
                <input
                  type="text"
                  className="w-32 rounded border border-border/50 bg-background px-2 py-1 text-xs"
                  value={editingPassword[m.id]}
                  onChange={(e) => setEditingPassword((p) => ({ ...p, [m.id]: e.target.value }))}
                  onKeyDown={(e) => { if (e.key === "Enter") handleSavePassword(m.id); if (e.key === "Escape") setEditingPassword((p) => { const n = { ...p }; delete n[m.id]; return n; }); }}
                  placeholder="Nueva contraseña"
                  autoFocus
                />
                <button onClick={() => handleSavePassword(m.id)} disabled={updateMonitor.isPending} className="text-green-600 hover:text-green-700 text-xs font-medium shrink-0">Guardar</button>
                <button onClick={() => setEditingPassword((p) => { const n = { ...p }; delete n[m.id]; return n; })} className="text-muted-foreground hover:text-foreground text-xs shrink-0">Cancelar</button>
              </>
            ) : (
              <>
                <span className={`text-xs font-mono ${hasPassword ? "text-foreground/80" : "text-muted-foreground/50"}`}>
                  {hasPassword && isVisible ? m.password : (hasPassword ? "••••••••" : "Sin registro")}
                </span>
                {hasPassword && (
                  <button
                    onClick={() => setShowPassword((p) => ({ ...p, [m.id]: !isVisible }))}
                    className="text-muted-foreground hover:text-foreground shrink-0"
                    title={isVisible ? "Ocultar" : "Mostrar"}
                  >
                    {isVisible ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                  </button>
                )}
                <button
                  onClick={() => setEditingPassword((p) => ({ ...p, [m.id]: "" }))}
                  className="text-muted-foreground hover:text-foreground shrink-0"
                  title="Cambiar contraseña"
                >
                  <Key className="h-3 w-3" />
                </button>
              </>
            )}
          </div>
        );
      },
    },
    {
      key: "hours",
      header: "Horas",
      render: (m) => `${m.hoursTaught || 0}h`,
      className: "text-right",
    },
    {
      key: "actions",
      header: "",
      render: (m) => (
        <Button variant="ghost" size="sm" onClick={() => setDeleteId(m.id)}>
          <Trash2 className="h-3.5 w-3.5 text-red-500" />
        </Button>
      ),
      className: "w-12",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Gestión de Monitores</h1>
          <p className="text-sm text-muted-foreground mt-1">Crear, editar y gestionar cuentas monitor</p>
        </div>
        <Button onClick={() => setShowCreate(true)}>
          <Plus className="h-4 w-4 mr-1" /> Nuevo Monitor
        </Button>
      </div>

      {/* Metrics cards */}
      {metrics && metrics.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {metrics.slice(0, 3).map((m) => (
            <AdminKpiCard
              key={m.monitorId}
              title={`@${m.username}`}
              value={`${m.studentsInDesignedCourses} est.`}
              subtitle={`${m.courseCount} cursos`}
              icon={Users}
            />
          ))}
        </div>
      )}

      {showCreate && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Crear cuenta monitor</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Input placeholder="Nombre" value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} />
              <Input placeholder="Username" value={form.username} onChange={(e) => setForm((p) => ({ ...p, username: e.target.value }))} />
              <Input placeholder="Email" type="email" value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))} />
              <Input placeholder="Password" type="password" value={form.password} onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))} />
              <Input placeholder="Universidad" value={form.university} onChange={(e) => setForm((p) => ({ ...p, university: e.target.value }))} />
              <Input
                placeholder="IDs de cursos (ej: cc-101,os-201)"
                value={form.courseIds}
                onChange={(e) => setForm((p) => ({ ...p, courseIds: e.target.value }))}
              />
            </div>
            {courses && (
              <p className="text-xs text-muted-foreground mt-2">
                Cursos disponibles: {courses.map((c) => `${c.id} (${c.title})`).join(", ")}
              </p>
            )}
            <div className="flex gap-2 mt-3">
              <Button onClick={handleCreate} disabled={createMonitor.isPending}>
                <GraduationCap className="h-4 w-4 mr-1" /> Crear
              </Button>
              <Button variant="ghost" onClick={() => setShowCreate(false)}>Cancelar</Button>
            </div>
            {createMonitor.isError && (
              <p className="text-sm text-red-600 mt-2">Error: {(createMonitor.error as Error)?.message}</p>
            )}
          </CardContent>
        </Card>
      )}

      <AdminDataTable
        columns={monitorColumns}
        data={monitors || []}
        keyField="id"
        loading={isLoading}
        error={error ? "Error al cargar monitores." : undefined}
        emptyMessage="No hay cuentas monitor registradas."
      />

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Desactivar monitor</AlertDialogTitle>
            <AlertDialogDescription>
              ¿Desactivar esta cuenta monitor? No podrá acceder a la plataforma.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteId && deleteMonitor.mutate(deleteId, { onSuccess: () => setDeleteId(null) })}>
              Confirmar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
