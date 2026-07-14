import { Children, isValidElement, type ReactElement } from "react";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface StyledSelectProps {
  value: string;
  onChange: (event: { target: { value: string } }) => void;
  children: React.ReactNode;
  className?: string;
  disabled?: boolean;
  placeholder?: string;
  size?: "default" | "sm";
}

function extractOptions(children: React.ReactNode): { value: string; label: string }[] {
  const opts: { value: string; label: string }[] = [];
  Children.forEach(children, (child) => {
    if (isValidElement(child)) {
      const el = child as ReactElement<{ value?: string; children?: React.ReactNode }>;
      const raw = el.props.value;
      if (raw !== undefined && raw !== "") {
        opts.push({ value: String(raw), label: String(el.props.children ?? raw) });
      }
    }
  });
  return opts;
}

const sizeStyles: Record<"default" | "sm", { trigger: string; item: string }> = {
  default: { trigger: "h-10 px-3 py-2 text-sm", item: "py-1.5 pl-8 pr-2 text-sm" },
  sm: { trigger: "h-7 px-2 py-1 text-xs", item: "py-1 pl-6 pr-2 text-xs" },
};

export function StyledSelect({ value, onChange, children, className, disabled, placeholder, size = "default" }: StyledSelectProps) {
  const options = extractOptions(children);
  const s = sizeStyles[size];
  const selection = (options.find((o) => o.value === value) || options[0])?.label || placeholder || value;

  return (
    <Select value={value} onValueChange={(v) => onChange({ target: { value: v } })} disabled={disabled}>
      <SelectTrigger className={cn("w-full rounded-xl", s.trigger, className)}>
        <SelectValue placeholder={placeholder}>{selection}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {options.map((opt) => (
          <SelectItem key={opt.value} value={opt.value} className={s.item}>
            {opt.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
