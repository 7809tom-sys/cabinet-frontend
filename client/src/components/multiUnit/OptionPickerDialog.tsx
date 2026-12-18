import { useEffect, useMemo, useState } from "react";
import { Check, Search } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export interface PickerOption {
  value: string;
  label: string;
  sublabel?: string;
  hex?: string | null;
  code?: string | null;
}

const MAX_VISIBLE = 160;

export function OptionPickerDialog({
  open,
  onOpenChange,
  title,
  description,
  options,
  value,
  onSelect,
  emptyText = "Nothing matches that search.",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  options: PickerOption[];
  value: string | null | undefined;
  onSelect: (value: string, option: PickerOption) => void;
  emptyText?: string;
}) {
  const [search, setSearch] = useState("");
  useEffect(() => {
    if (open) setSearch("");
  }, [open]);
  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return options;
    return options.filter((option) =>
      `${option.label} ${option.sublabel ?? ""} ${option.code ?? ""}`.toLowerCase().includes(needle));
  }, [options, search]);
  const visible = filtered.slice(0, MAX_VISIBLE);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl">{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name or code"
            className="pl-9"
            autoFocus
          />
        </div>
        <div className="max-h-[56vh] space-y-1 overflow-y-auto pr-1">
          {visible.length === 0 ? (
            <p className="rounded-lg border border-dashed border-stone-200 p-8 text-center text-sm text-stone-500">{emptyText}</p>
          ) : visible.map((option) => {
            const selected = option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  onSelect(option.value, option);
                  onOpenChange(false);
                }}
                className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors ${
                  selected
                    ? "border-amber-300 bg-amber-50"
                    : "border-transparent hover:border-stone-200 hover:bg-stone-50"
                }`}
              >
                {option.hex ? (
                  <span
                    className="h-8 w-8 shrink-0 rounded-md border border-black/10 shadow-inner"
                    style={{ backgroundColor: option.hex }}
                  />
                ) : (
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-stone-100 text-xs font-semibold text-stone-500">
                    {option.label.slice(0, 2).toUpperCase()}
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-stone-900">{option.label}</span>
                  {option.sublabel ? <span className="block truncate text-xs text-stone-500">{option.sublabel}</span> : null}
                </span>
                {selected ? <Check className="h-4 w-4 shrink-0 text-amber-700" /> : null}
              </button>
            );
          })}
        </div>
        <div className="flex items-center justify-between gap-3 text-xs text-stone-500">
          <span>
            {filtered.length > MAX_VISIBLE
              ? `Showing ${visible.length} of ${filtered.length}. Search to narrow the list.`
              : `${filtered.length} option${filtered.length === 1 ? "" : "s"}`}
          </span>
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>Close</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

