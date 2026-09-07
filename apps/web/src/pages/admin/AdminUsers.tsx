import { useState, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useAdminUsers } from "@/hooks/useAdminData";
import {
  useSetUserStatus,
  useHardDeleteUser,
  useCreateUser,
  useUpdateUserPlan,
} from "@/hooks/useAdminMutations";
import { AdminDataTable, type Column } from "@/components/admin/AdminDataTable";
import { AdminStatusBadge } from "@/components/admin/AdminStatusBadge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { StyledSelect } from "@/components/ui/StyledSelect";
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Search, UserX, UserCheck, Trash2, Plus, Calendar, Shield } from "lucide-react";
import type { AdminUser } from "@/hooks/useAdminData";
import { Label } from "@/components/ui/label";

type PendingAction = {
  userId: string;
  username: string;
  kind: "status" | "delete";
  isActive?: boolean;
} | null;

function calculateExpiration(duration: string, customDate: string): string | null {
  if (duration === "custom" && customDate) {
    return new Date(`${customDate}T23:59:59Z`).toISOString();
  }
  const days = parseInt(duration, 10);
  if (!isNaN(days) && days > 0) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString();
  }
  return null;
}

export default function AdminUsers() {
  const { data: users, isLoading, error } = useAdminUsers();
  const setStatus = useSetUserStatus();
  const hardDelete = useHardDeleteUser();
  const createUser = useCreateUser();
  const updatePlan = useUpdateUserPlan();

  const { user: currentUser } = useAuth();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [pending, setPending] = useState<PendingAction>(null);
  const [actionError, setActionError] = useState("");

  // Modal Crear Usuario
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: "",
    username: "",
    email: "",
    password: "",
    role: "user",
    plan: "base",
    duration: "indefinite",
    customDate: "",
  });

  // Modal Modificar Plan
  const [selectedUserForPlan, setSelectedUserForPlan] = useState<AdminUser | null>(null);
  const [planForm, setPlanForm] = useState({
    plan: "base",
    duration: "indefinite",
    customDate: "",
  });

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const planExpiresAt =
      createForm.plan === "guided"
        ? calculateExpiration(createForm.duration, createForm.customDate)
        : null;

    createUser.mutate(
      {
        name: createForm.name,
        username: createForm.username,
        email: createForm.email,
        password: createForm.password,
        role: createForm.role,
        plan: createForm.plan,
        planExpiresAt,
      },
      {
        onSuccess: () => {
          setIsCreateOpen(false);
          setCreateForm({
            name: "",
            username: "",
            email: "",
            password: "",
            role: "user",
            plan: "base",
            duration: "indefinite",
            customDate: "",
          });
        },
      }
    );
  };

  const handlePlanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserForPlan) return;

    const planExpiresAt =
      planForm.plan === "guided"
        ? calculateExpiration(planForm.duration, planForm.customDate)
        : null;

    updatePlan.mutate(
      {
        userId: selectedUserForPlan.id,
        plan: planForm.plan,
        planExpiresAt,
      },
      {
        onSuccess: () => {
          setSelectedUserForPlan(null);
        },
      }
    );
  };

  const openPlanDialog = (u: AdminUser) => {
    setSelectedUserForPlan(u);
    const isGuided = u.plan === "pro" || u.plan === "guided";
    let duration = "indefinite";
    let customDate = "";
    if (u.planExpiresAt) {
      duration = "custom";
      customDate = new Date(u.planExpiresAt).toISOString().split("T")[0];
    }
    setPlanForm({
      plan: isGuided ? "guided" : "base",
      duration,
      customDate,
    });
  };

  const filtered = useMemo(() => {
    if (!users) return [];
    const q = search.toLowerCase().trim();
    return users.filter((u) => {
      const role = u.role || "user";
      const matchesRole =
        roleFilter === "all" ||
        role === roleFilter ||
        (roleFilter === "user" && role === "learner");
      const matchesSearch =
        !q ||
        (u.username && u.username.toLowerCase().includes(q)) ||
        (u.email && u.email.toLowerCase().includes(q)) ||
        (u.name && u.name.toLowerCase().includes(q));
      return matchesRole && matchesSearch;
    });
  }, [users, search, roleFilter]);

  const handleConfirm = async () => {
    if (!pending) return;
    setActionError("");
    try {
      if (pending.kind === "status") {
        await setStatus.mutateAsync({ userId: pending.userId, isActive: pending.isActive ?? false });
      } else {
        await hardDelete.mutateAsync(pending.userId);
      }
      setPending(null);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "No se pudo completar la operación.");
    }
  };

  const columns: Column<AdminUser>[] = [
    {
      key: "username",
      header: "Usuario",
      render: (u) => (
        <div>
          <span className="font-medium">@{u.username}</span>
          {u.name && <span className="text-xs text-muted-foreground block">{u.name}</span>}
        </div>
      ),
    },
    {
      key: "role",
      header: "Rol",
      render: (u) => {
        if (u.role === "admin") {
          return (
            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
              Admin
            </span>
          );
        }
        if (u.role === "instructor") {
          return (
            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
              Monitor
            </span>
          );
        }
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
            Estudiante
          </span>
        );
      },
    },
    { key: "email", header: "Email", render: (u) => u.email },
    {
      key: "plan",
      header: "Plan",
      render: (u) => {
        const isGuided = u.plan === "pro" || u.plan === "guided";
        const isExpired = u.planExpiresAt && new Date(u.planExpiresAt).getTime() < Date.now();
        const expiresFormatted = u.planExpiresAt
          ? new Date(u.planExpiresAt).toLocaleDateString()
          : null;

        return (
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5">
              <AdminStatusBadge status={u.plan} />
              {isExpired && (
                <span className="text-[10px] bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300 font-semibold px-1.5 py-0.5 rounded border border-red-200 dark:border-red-900">
                  Vencido
                </span>
              )}
            </div>
            {expiresFormatted && (
              <span className="text-[11px] text-muted-foreground block font-mono">
                {isExpired ? `Venció: ${expiresFormatted}` : `Vence: ${expiresFormatted}`}
              </span>
            )}
            {!u.planExpiresAt && isGuided && (
              <span className="text-[11px] text-muted-foreground block">Permanente</span>
            )}
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Estado",
      render: (u) => <AdminStatusBadge status={u.isActive ? "active" : "inactive"} />,
    },
    {
      key: "xp",
      header: "XP",
      render: (u) => u.globalXp.toLocaleString(),
      className: "text-right",
    },
    {
      key: "actions",
      header: "Acciones",
      render: (u) => {
        const isSelf = currentUser?.id === u.id;
        return (
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              title="Modificar plan y vigencia"
              onClick={() => openPlanDialog(u)}
            >
              <Calendar className="h-3.5 w-3.5 text-purple-600 dark:text-purple-400" />
            </Button>
            {!isSelf && (
              u.isActive ? (
                <Button
                  variant="ghost"
                  size="sm"
                  title="Suspender cuenta"
                  onClick={() =>
                    setPending({ userId: u.id, username: u.username, kind: "status", isActive: false })
                  }
                >
                  <UserX className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                </Button>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  title="Reactivar cuenta"
                  onClick={() =>
                    setPending({ userId: u.id, username: u.username, kind: "status", isActive: true })
                  }
                >
                  <UserCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                </Button>
              )
            )}
            {!isSelf && (
              <Button
                variant="ghost"
                size="sm"
                title="Eliminar permanentemente"
                onClick={() => setPending({ userId: u.id, username: u.username, kind: "delete" })}
              >
                <Trash2 className="h-3.5 w-3.5 text-red-500" />
              </Button>
            )}
          </div>
        );
      },
      className: "w-28",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Gestión de Usuarios</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Gestiona cuentas de administradores, monitores y estudiantes en la plataforma.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-44">
            <StyledSelect
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
            >
              <option value="all">Todos los roles</option>
              <option value="user">Estudiantes</option>
              <option value="instructor">Monitores</option>
              <option value="admin">Administradores</option>
            </StyledSelect>
          </div>
          <div className="relative w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por nombre, usuario o email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Button onClick={() => setIsCreateOpen(true)} className="gap-2">
            <Plus className="h-4 w-4" />
            Nuevo Usuario
          </Button>
        </div>
      </div>

      <AdminDataTable
        columns={columns}
        data={filtered}
        keyField="id"
        isLoading={isLoading}
        error={error ? "Error al cargar usuarios." : undefined}
        emptyMessage="No se encontraron usuarios."
      />

      {/* Confirmación Suspender / Reactivar / Borrar */}
      <AlertDialog open={!!pending} onOpenChange={(open) => {
        if (!open && !setStatus.isPending && !hardDelete.isPending) { setPending(null); setActionError(""); }
      }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pending?.kind === "delete"
                ? "Eliminar permanentemente"
                : pending?.isActive
                  ? "Reactivar usuario"
                  : "Desactivar usuario"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pending?.kind === "delete"
                ? `¿Estás seguro de eliminar permanentemente a @${pending?.username}? Esta acción no se puede deshacer.`
                : pending?.isActive
                  ? `¿Reactivar a @${pending?.username}? Podrá volver a ingresar a la plataforma.`
                  : `¿Desactivar a @${pending?.username}? No podrá acceder a la plataforma mientras esté suspendido.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {actionError && <p role="alert" className="text-sm text-destructive">{actionError}</p>}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={setStatus.isPending || hardDelete.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => { event.preventDefault(); void handleConfirm(); }}
              disabled={setStatus.isPending || hardDelete.isPending}
            >
              {setStatus.isPending || hardDelete.isPending ? "Procesando..." : "Confirmar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Modal Crear Usuario */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Crear Nuevo Usuario</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateSubmit} className="space-y-4 mt-2">
            <div className="grid gap-2">
              <Label>Nombre completo</Label>
              <Input
                required
                value={createForm.name}
                onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                placeholder="Ej: Juan Pérez"
              />
            </div>
            <div className="grid gap-2">
              <Label>Username</Label>
              <Input
                required
                value={createForm.username}
                onChange={(e) => setCreateForm({ ...createForm, username: e.target.value })}
                placeholder="juanperez"
              />
            </div>
            <div className="grid gap-2">
              <Label>Correo electrónico</Label>
              <Input
                required
                type="email"
                value={createForm.email}
                onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                placeholder="juan@ejemplo.com"
              />
            </div>
            <div className="grid gap-2">
              <Label>Contraseña (Mínimo 12 caracteres, mayúscula, número, símbolo)</Label>
              <Input
                required
                type="password"
                value={createForm.password}
                onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Rol</Label>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  value={createForm.role}
                  onChange={(e) => setCreateForm({ ...createForm, role: e.target.value })}
                >
                  <option value="user">Usuario (Estudiante)</option>
                  <option value="admin">Administrador</option>
                  <option value="instructor">Instructor</option>
                </select>
              </div>
              <div className="grid gap-2">
                <Label>Plan</Label>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  value={createForm.plan}
                  onChange={(e) => setCreateForm({ ...createForm, plan: e.target.value })}
                >
                  <option value="base">Base</option>
                  <option value="guided">Guiado (Pro)</option>
                </select>
              </div>
            </div>

            {createForm.plan === "guided" && (
              <div className="space-y-3 p-3.5 bg-muted/40 rounded-lg border border-border/60">
                <div className="grid gap-2">
                  <Label>Duración del Plan Guiado</Label>
                  <select
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    value={createForm.duration}
                    onChange={(e) => setCreateForm({ ...createForm, duration: e.target.value })}
                  >
                    <option value="indefinite">Indefinido / Sin vencimiento</option>
                    <option value="30">30 días (1 mes)</option>
                    <option value="90">90 días (3 meses)</option>
                    <option value="180">180 días (6 meses)</option>
                    <option value="365">365 días (1 año)</option>
                    <option value="custom">Fecha límite personalizada</option>
                  </select>
                </div>

                {createForm.duration === "custom" && (
                  <div className="grid gap-2">
                    <Label>Fecha de vencimiento</Label>
                    <Input
                      type="date"
                      required
                      min={new Date().toISOString().split("T")[0]}
                      value={createForm.customDate}
                      onChange={(e) =>
                        setCreateForm({ ...createForm, customDate: e.target.value })
                      }
                    />
                  </div>
                )}
              </div>
            )}

            {createUser.isError && (
              <p className="text-sm text-red-500 mt-2">
                Error al crear usuario. Verifica los datos y la contraseña.
              </p>
            )}
            <DialogFooter className="mt-6">
              <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={createUser.isPending}>
                {createUser.isPending ? "Creando..." : "Crear Usuario"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Modificar Plan de Usuario Existente */}
      <Dialog
        open={!!selectedUserForPlan}
        onOpenChange={(open) => !open && setSelectedUserForPlan(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Modificar Plan de @{selectedUserForPlan?.username}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handlePlanSubmit} className="space-y-4 mt-2">
            <div className="grid gap-2">
              <Label>Plan</Label>
              <select
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                value={planForm.plan}
                onChange={(e) => setPlanForm({ ...planForm, plan: e.target.value })}
              >
                <option value="base">Base</option>
                <option value="guided">Guiado (Pro)</option>
              </select>
            </div>

            {planForm.plan === "guided" && (
              <div className="space-y-3 p-3.5 bg-muted/40 rounded-lg border border-border/60">
                <div className="grid gap-2">
                  <Label>Duración del Plan Guiado</Label>
                  <select
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    value={planForm.duration}
                    onChange={(e) => setPlanForm({ ...planForm, duration: e.target.value })}
                  >
                    <option value="indefinite">Indefinido / Permanente</option>
                    <option value="30">30 días (1 mes a partir de hoy)</option>
                    <option value="90">90 días (3 meses a partir de hoy)</option>
                    <option value="180">180 días (6 meses a partir de hoy)</option>
                    <option value="365">365 días (1 año a partir de hoy)</option>
                    <option value="custom">Fecha límite específica</option>
                  </select>
                </div>

                {planForm.duration === "custom" && (
                  <div className="grid gap-2">
                    <Label>Fecha de vencimiento</Label>
                    <Input
                      type="date"
                      required
                      min={new Date().toISOString().split("T")[0]}
                      value={planForm.customDate}
                      onChange={(e) =>
                        setPlanForm({ ...planForm, customDate: e.target.value })
                      }
                    />
                  </div>
                )}
              </div>
            )}

            {updatePlan.isError && (
              <p className="text-sm text-red-500 mt-2">Error al actualizar el plan del usuario.</p>
            )}

            <DialogFooter className="mt-6">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSelectedUserForPlan(null)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={updatePlan.isPending}>
                {updatePlan.isPending ? "Guardando..." : "Guardar Plan"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
