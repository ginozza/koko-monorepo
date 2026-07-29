import { useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface SearchableSelectProps<T = string> {
  options: T[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  disabled?: boolean;
  getOptionValue?: (option: T) => string;
  getOptionLabel?: (option: T) => string;
  renderOption?: (option: T) => React.ReactNode;
}

export function SearchableSelect<T = string>({
  options,
  value,
  onChange,
  placeholder = "Seleccionar...",
  searchPlaceholder = "Buscar...",
  emptyMessage = "Sin resultados.",
  disabled = false,
  getOptionValue = (o) => String(o),
  getOptionLabel = (o) => String(o),
  renderOption,
}: SearchableSelectProps<T>) {
  const [open, setOpen] = useState(false);

  const selected = options.find((o) => getOptionValue(o) === value);
  const selectedLabel = value && selected
    ? getOptionLabel(selected) || placeholder
    : placeholder;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between"
          disabled={disabled}
        >
          <span className={cn("truncate", !value && "text-muted-foreground")}>{selectedLabel}</span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
        <Command>
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList>
            <CommandEmpty>{emptyMessage}</CommandEmpty>
            <CommandGroup>
              {options.map((option) => {
                const optValue = getOptionValue(option);
                return (
                  <CommandItem
                    key={optValue}
                    value={optValue}
                    onSelect={() => {
                      onChange(optValue === value ? "" : optValue);
                      setOpen(false);
                    }}
                  >
                    <Check className={cn("mr-2 h-4 w-4", value === optValue ? "opacity-100" : "opacity-0")} />
                    {renderOption ? renderOption(option) : getOptionLabel(option)}
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
