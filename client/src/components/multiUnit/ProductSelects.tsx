import { useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { MultiUnitProductRef } from "@shared/multiUnitBuilder";

export interface SurfaceSelection {
  id: string;
  name: string;
  code: string | null;
  category?: string | null;
  subCategory?: string | null;
  size?: string | null;
}

function surfaceToProduct(item: Record<string, unknown>): SurfaceSelection {
  return {
    id: String(item.id),
    name: String(item.name ?? "Product"),
    code: item.pelicanCode != null ? String(item.pelicanCode) : null,
    category: item.category != null ? String(item.category) : null,
    subCategory: item.subCategory != null ? String(item.subCategory) : null,
    size: item.size != null ? String(item.size) : null,
  };
}

/** A Pelican surface/fixture already sold in the Designer. No prices are shown. */
export function SurfaceOptionSelect({
  role,
  value,
  onChange,
  id,
  ariaLabel,
}: {
  role: "countertop" | "backsplash" | "sink" | "faucet" | "flooring";
  value: MultiUnitProductRef | SurfaceSelection | null;
  onChange: (value: SurfaceSelection | null) => void;
  id?: string;
  ariaLabel: string;
}) {
  const query = (trpc as any).surfaces.recommended.useQuery(
    { role, limit: 200 },
    { staleTime: 5 * 60_000 },
  );
  const items = (query.data ?? []) as Array<Record<string, unknown>>;
  const options = useMemo(() => {
    const mapped = items.map(surfaceToProduct);
    if (value && !mapped.some((item) => item.id === value.id)) {
      mapped.unshift({
        id: value.id,
        name: value.name,
        code: value.code ?? null,
        category: (value as SurfaceSelection).category ?? null,
        subCategory: (value as SurfaceSelection).subCategory ?? null,
        size: (value as SurfaceSelection).size ?? null,
      });
    }
    return mapped;
  }, [items, value]);
  return (
    <Select
      value={value?.id ?? "none"}
      onValueChange={(next) => {
        if (next === "none") {
          onChange(null);
          return;
        }
        const item = options.find((option) => option.id === next);
        if (item) onChange(item);
      }}
    >
      <SelectTrigger id={id} aria-label={ariaLabel} disabled={query.isLoading}>
        <SelectValue placeholder={query.isLoading ? "Loading catalog…" : "Select a product"} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="none">Not selected</SelectItem>
        {options.map((item) => (
          <SelectItem key={item.id} value={item.id}>
            {item.name}{item.code ? ` · ${item.code}` : ""}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** A Hardware Resources pull or knob from the existing hardware catalog. */
export function HardwareOptionSelect({
  mode,
  value,
  onChange,
  id,
  ariaLabel,
}: {
  mode: "pull" | "knob";
  value: MultiUnitProductRef | null;
  onChange: (value: MultiUnitProductRef | null) => void;
  id?: string;
  ariaLabel: string;
}) {
  const query = (trpc as any).hardware.list.useQuery(
    { search: mode === "pull" ? "pull" : "knob", limit: 60 },
    { staleTime: 5 * 60_000 },
  );
  const items = (query.data?.items ?? []) as Array<Record<string, unknown>>;
  const options = useMemo(() => {
    const mapped: MultiUnitProductRef[] = items.map((item) => ({
      id: String(item.id),
      name: String(item.name ?? "Hardware"),
      code: item.sku != null ? String(item.sku) : null,
      category: item.category != null ? String(item.category) : null,
      subCategory: item.productType != null ? String(item.productType) : null,
      size: item.finish != null ? String(item.finish) : null,
    }));
    if (value && !mapped.some((item) => item.id === value.id)) mapped.unshift(value);
    return mapped;
  }, [items, value]);
  return (
    <Select
      value={value?.id ?? "none"}
      onValueChange={(next) => {
        if (next === "none") {
          onChange(null);
          return;
        }
        const item = options.find((option) => option.id === next);
        if (item) onChange(item);
      }}
    >
      <SelectTrigger id={id} aria-label={ariaLabel} disabled={query.isLoading}>
        <SelectValue placeholder={query.isLoading ? "Loading hardware…" : "Select hardware"} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="none">Not selected</SelectItem>
        {options.map((item) => (
          <SelectItem key={item.id} value={item.id}>
            {item.name}{item.size ? ` · ${item.size}` : ""}{item.code ? ` · ${item.code}` : ""}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

