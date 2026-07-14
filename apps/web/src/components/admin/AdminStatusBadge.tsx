import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const statusStyles: Record<string, string> = {
  active: "bg-green-100 text-green-800 border-green-200",
  inactive: "bg-gray-100 text-gray-800 border-gray-200",
  completed: "bg-green-100 text-green-800 border-green-200",
  pending: "bg-yellow-100 text-yellow-800 border-yellow-200",
  failed: "bg-red-100 text-red-800 border-red-200",
  refunded: "bg-purple-100 text-purple-800 border-purple-200",
  open: "bg-orange-100 text-orange-800 border-orange-200",
  resolved: "bg-green-100 text-green-800 border-green-200",
  dismissed: "bg-gray-100 text-gray-800 border-gray-200",
  approved: "bg-green-100 text-green-800 border-green-200",
  rejected: "bg-red-100 text-red-800 border-red-200",
  base: "bg-blue-100 text-blue-800 border-blue-200",
  pro: "bg-indigo-100 text-indigo-800 border-indigo-200",
  plus: "bg-violet-100 text-violet-800 border-violet-200",
  free_trial: "bg-teal-100 text-teal-800 border-teal-200",
};

const statusLabels: Record<string, string> = {
  active: "Activo",
  inactive: "Inactivo",
  completed: "Completado",
  pending: "Pendiente",
  failed: "Fallido",
  refunded: "Reembolsado",
  open: "Abierto",
  resolved: "Resuelto",
  dismissed: "Descartado",
  approved: "Aprobado",
  rejected: "Rechazado",
  base: "Base",
  pro: "Pro",
  plus: "Plus",
  free_trial: "Prueba",
};

interface AdminStatusBadgeProps {
  status: string;
  className?: string;
}

export function AdminStatusBadge({ status, className }: AdminStatusBadgeProps) {
  const key = status.toLowerCase();
  const style = statusStyles[key] || statusStyles.inactive;
  const label = statusLabels[key] || status;

  return (
    <Badge variant="outline" className={cn("text-xs", style, className)}>
      {label}
    </Badge>
  );
}
