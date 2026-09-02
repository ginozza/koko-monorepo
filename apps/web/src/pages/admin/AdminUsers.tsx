import { useState, useMemo } from "react";
import { useAdminUsers } from "@/hooks/useAdminData";
import { useSetUserStatus, useHardDeleteUser, useCreateUser } from "@/hooks/useAdminMutations";
import { AdminDataTable, type Column } from "@/components/admin/AdminDataTable";
import { AdminStatusBadge } from "@/components/admin/AdminStatusBadge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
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
import { Search, UserX, UserCheck, Trash2, Plus } from "lucide-react";
import type { AdminUser } from "@/hooks/useAdminData";
import { Label } from "@/components/ui/label";

type PendingAction = {
  userId: string;
  username: string;
  kind: "status" | "delete";
  isActive?: boolean;
} | null;

export default function AdminUsers() {
  const { data: users, isLoading, error } = useAdminUsers();
  const setStatus = useSetUserStatus();
  const hardDelete = useHardDeleteUser();
  const createUser = useCreateUser();
  const [search, setSearch] = useState("");
  const [pending, setPending] = useState<PendingAction>(null);
  
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: "",
    username: "",
    email: "",
    password: "",
    role: "user",
    plan: "base",
  });

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createUser.mutate(createForm, {
      onSuccess: () => {
        setIsCreateOpen(false);
        setCreateForm({ name: "", username: "", email: "", password: "", role: "user", plan: "base" });
      },
    });
  };

  const filtered = useMemo(() => {
    if (!users) return [];
    const q = search.toLowerCase().trim();
    if (!q) return users.filter((u) => u.role === "user");
    return users.filter(
      (u) =>
        u.role === "user" &&
        (u.username.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.name.toLowerCase().includes(q))
    );
  }, [users, search]);

  const handleConfirm = () => {
    if (!pending) return;
    if (pending.kind === "status") {
      setStatus.mutate({ userId: pending.userId, isActive: pending.isActive ?? false });
    } else {
      hardDelete.mutate(pending.userId);
    }
    setPending(null);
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
    { key: "email", header: "Email", render: (u) => u.email },
    {
      key: "plan",
      header: "Plan",
      render: (u) => <AdminStatusBadge status={u.plan} />,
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
      render: (u) => (
        <div className="flex items-center gap-1">
          {u.isActive ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setPending({ userId: u.id, username: u.username, kind: "status", isActive: false })}
            >
              <UserX className="h-3.5 w-3.5" />
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setPending({ userId: u.id, username: u.username, kind: "status", isActive: true })}
            >
              <UserCheck className="h-3.5 w-3.5" />
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setPending({ userId: u.id, username: u.username, kind: "delete" })}
          >
            <Trash2 className="h-3.5 w-3.5 text-red-500" />
          </Button>
        </div>
      ),
      className: "w-24",
    },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Gestion de Usuarios</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {filtered.length} estudiantes encontrados
        </p>
      </div>

      <div className="flex items-center justify-between">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por username, email o nombre..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8"
          />
        </div>
        <Button onClick={() => setIsCreateOpen(true)} className="ml-4 gap-2">
          <Plus className="h-4 w-4" />
          Crear Usuario
        </Button>
      </div>

      <AdminDataTable
        columns={columns}
        data={filtered}
        keyField="id"
        loading={isLoading}
        error={error ? "Error al cargar usuarios." : undefined}
        emptyMessage="No se encontraron usuarios."
      />

      <AlertDialog open={!!pending} onOpenChange={() => setPending(null)}>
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
                ? `¿Estas seguro de eliminar permanentemente a @${pending?.username}? Esta accion no se puede deshacer.`
                : pending?.isActive
                  ? `¿Reactivar a @${pending?.username}?`
                  : `¿Desactivar a @${pending?.username}? No podra acceder a la plataforma.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirm} disabled={setStatus.isPending || hardDelete.isPending}>
              Confirmar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Crear Nuevo Usuario</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateSubmit} className="space-y-4 mt-4">
            <div className="grid gap-2">
              <Label>Nombre completo</Label>
              <Input required value={createForm.name} onChange={(e) => setCreateForm({...createForm, name: e.target.value})} placeholder="Ej: Juan Perez" />
            </div>
            <div className="grid gap-2">
              <Label>Username</Label>
              <Input required value={createForm.username} onChange={(e) => setCreateForm({...createForm, username: e.target.value})} placeholder="juanperez" />
            </div>
            <div className="grid gap-2">
              <Label>Correo electrónico</Label>
              <Input required type="email" value={createForm.email} onChange={(e) => setCreateForm({...createForm, email: e.target.value})} placeholder="juan@ejemplo.com" />
            </div>
            <div className="grid gap-2">
              <Label>Contraseña (Mínimo 12 caracteres, mayúscula, número, símbolo)</Label>
              <Input required type="password" value={createForm.password} onChange={(e) => setCreateForm({...createForm, password: e.target.value})} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Rol</Label>
                <select 
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  value={createForm.role} 
                  onChange={(e) => setCreateForm({...createForm, role: e.target.value})}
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
                  onChange={(e) => setCreateForm({...createForm, plan: e.target.value})}
                >
                  <option value="base">Base</option>
                  <option value="guided">Guiado</option>
                </select>
              </div>
            </div>
            {createUser.isError && (
              <p className="text-sm text-red-500 mt-2">Error al crear usuario. Verifica los datos y la contraseña.</p>
            )}
            <DialogFooter className="mt-6">
              <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)}>Cancelar</Button>
              <Button type="submit" disabled={createUser.isPending}>
                {createUser.isPending ? "Creando..." : "Crear Usuario"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
