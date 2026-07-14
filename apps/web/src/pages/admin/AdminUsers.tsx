import { useState, useMemo } from "react";
import { useAdminUsers } from "@/hooks/useAdminData";
import { useSetUserStatus, useHardDeleteUser } from "@/hooks/useAdminMutations";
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
import { Search, UserX, UserCheck, Trash2 } from "lucide-react";
import type { AdminUser } from "@/hooks/useAdminData";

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
  const [search, setSearch] = useState("");
  const [pending, setPending] = useState<PendingAction>(null);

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

      <div className="relative max-w-sm">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Buscar por username, email o nombre..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-8"
        />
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
    </div>
  );
}
