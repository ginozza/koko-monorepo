import { useState, useMemo, useEffect } from "react";
import { Check, ChevronsUpDown, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BadgeRemovable } from "@/components/ui/BadgeRemovable";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { getCSRFToken } from "@/lib/csrf";

interface MonitorAccount {
  id: string;
  name: string;
  username: string;
  email: string;
}

interface MonitorMultiSelectProps {
  value: string;
  onChange: (value: string) => void;
  excludeUsername?: string;
}

export function MonitorMultiSelect({ value, onChange, excludeUsername }: MonitorMultiSelectProps) {
  const [open, setOpen] = useState(false);
  const [monitors, setMonitors] = useState<MonitorAccount[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isError, setIsError] = useState(false);

  const filtered = excludeUsername
    ? monitors.filter((m) => m.username !== excludeUsername)
    : monitors;

  useEffect(() => {
    const token = getCSRFToken();
    fetch("/api/instructor/monitors", {
      credentials: "include",
      headers: token ? { "X-CSRF-Token": token } : {},
    })
      .then((res) => (res.ok ? res.json() : Promise.reject(res)))
      .then((data) => { setMonitors(Array.isArray(data) ? data : []); setIsLoading(false); })
      .catch(() => { setIsError(true); setIsLoading(false); });
  }, []);

  const selected = useMemo(() => {
    if (!value) return [];
    return value.split(",").map((s) => s.trim()).filter(Boolean);
  }, [value]);

  const toggleMonitor = (username: string) => {
    const next = selected.includes(username)
      ? selected.filter((u) => u !== username)
      : [...selected, username];
    onChange(next.join(","));
  };

  const removeMonitor = (username: string) => {
    onChange(selected.filter((u) => u !== username).join(","));
  };

  const selectedNames: Record<string, string> = useMemo(() => {
    const map: Record<string, string> = {};
    if (monitors) {
      for (const m of monitors) {
        if (selected.includes(m.username)) {
          map[m.username] = m.name;
        }
      }
    }
    for (const u of selected) {
      if (!map[u]) map[u] = u;
    }
    return map;
  }, [monitors, selected]);

  const monitorCount = selected.length;

  return (
    <div className="space-y-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className="w-full justify-between font-normal"
          >
            <span className={cn(!monitorCount && "text-muted-foreground")}>
              {monitorCount > 0
                ? `${monitorCount} monitor${monitorCount !== 1 ? "es" : ""} seleccionado${monitorCount !== 1 ? "s" : ""}`
                : "Seleccionar monitores..."}
            </span>
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
          <Command>
            <CommandInput placeholder="Buscar monitor..." />
            <CommandList>
              {isLoading && (
                <div className="space-y-1 p-2">
                  <Skeleton className="h-9 w-full rounded-md" />
                  <Skeleton className="h-9 w-full rounded-md" />
                  <Skeleton className="h-9 w-full rounded-md" />
                </div>
              )}
              {isError && !isLoading && (
                <p className="p-4 text-center text-sm text-destructive">
                  Error al cargar monitores.
                </p>
              )}
              {!isLoading && !isError && filtered.length === 0 && (
                <CommandEmpty>{monitors.length === 0 ? "No hay monitores disponibles." : "No hay otros monitores disponibles."}</CommandEmpty>
              )}
              {!isLoading && !isError && filtered.length > 0 && (
                <CommandGroup>
                  {filtered.map((m) => {
                    const isSelected = selected.includes(m.username);
                    return (
                      <CommandItem
                        key={m.id}
                        value={`${m.name} ${m.username}`}
                        onSelect={() => toggleMonitor(m.username)}
                        className="cursor-pointer"
                      >
                        <Checkbox checked={isSelected} className="mr-2 pointer-events-none" />
                        <div className="flex flex-col">
                          <span>{m.name}</span>
                          <span className="text-xs text-muted-foreground">@{m.username}</span>
                        </div>
                        {isSelected && <Check className="ml-auto h-4 w-4 text-primary" />}
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      {monitorCount > 0 && (
        <div className="flex flex-wrap gap-1">
          {selected.map((username) => (
            <BadgeRemovable
              key={username}
              label={selectedNames[username] || username}
              onRemove={() => removeMonitor(username)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
