import { X } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface BadgeRemovableProps {
  label: string;
  onRemove: () => void;
  ariaLabel?: string;
}

export function BadgeRemovable({ label, onRemove, ariaLabel }: BadgeRemovableProps) {
  return (
    <Badge variant="secondary" className="gap-1 pr-1">
      {label}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onRemove();
        }}
        className="ml-0.5 rounded-full p-0.5 hover:bg-muted-foreground/20"
        aria-label={ariaLabel || `Eliminar ${label}`}
      >
        <X className="h-3 w-3" />
      </button>
    </Badge>
  );
}
