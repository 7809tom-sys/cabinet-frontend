import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, ImageIcon, Loader2, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { TableCell, TableRow } from "@/components/ui/table";
import { PelicanAdminMarkupNote } from "@/components/admin/PelicanAdminMarkupNote";
import { authorizedSurfacePriceBasis } from "@shared/surfacePricing";
import { buildCatalogRowSave, catalogPriceText, catalogRowSaveBody } from "@/lib/pelicanCatalogRowSave";
import { isPelicanSinkCatalogRow, measurementDraftForProduct, pelicanSinkSpecSheetUrl, sinkBowlSizeMissing } from "@/lib/pelicanSinkReference";
import { avifUploadErrorMessage, JPEG_PNG_WEBP_AVIF_ACCEPT, prepareImageUploadFile } from "@/lib/avifUpload";
import type { PelicanSinkMeasurementDraft } from "@/lib/pelicanSinkMeasurements";
import { useAdminCopy } from "@/hooks/useAdminCopy";


const money = (n: number | null | undefined) => (n == null ? "—" : `$${Number(n).toFixed(2)}`);

function fieldClass(dirty: boolean, width = "w-full") {
  return `mt-0.5 h-7 ${width} rounded border px-1.5 text-right text-xs text-foreground ${dirty ? "border-amber-500 bg-amber-50" : "border-border bg-transparent"}`;
}

export type PelicanCatalogRowItem = {
  id: number;
  name: string;
  pelicanCode: string;
  description?: string | null;
  category: string;
  subCategory?: string | null;
  imageUrl?: string | null;
  yourCost?: string | number | null;
  listPrice?: string | number | null;
  sellPrice?: number | null;
  markupBps?: number | null;
  msrp?: string | number | null;
  isActive?: boolean;
  showInCatalog?: boolean;
  showInDesigner?: boolean;
  isPopular?: boolean;
  popularRank?: number | null;
  coverageSqFt?: string | number | null;
  unsupportedOverhangLimitIn?: string | number | null;
  materialImageUrl?: string | null;
  exteriorWidthIn?: number | string | null;
  exteriorDepthIn?: number | string | null;
  exteriorHeightIn?: number | string | null;
  minimumCabinetWidthIn?: number | string | null;
  bowlCount?: number | string | null;
  bowlWidthIn?: number | string | null;
  bowlDepthIn?: number | string | null;
  bowlHeightIn?: number | string | null;
  bowl2WidthIn?: number | string | null;
  bowl2DepthIn?: number | string | null;
  bowl2HeightIn?: number | string | null;
};

export function PelicanCatalogTableRow({
  item,
  readiness,
  saving,
  onSave,
  onDirtyChange,
  onVisibility,
  onPopular,
  onCoverage,
  onOverhang,
  onMaterialImage,
}: {
  item: PelicanCatalogRowItem;
  readiness?: { evidenceComplete: boolean; role: string | null; blockers: string[] } | null;
  saving: boolean;
  onSave: (body: ReturnType<typeof catalogRowSaveBody>, photoFile: File | null) => Promise<void>;
  onDirtyChange: (id: number, dirty: boolean) => void;
  onVisibility: (patch: { isActive?: boolean; showInCatalog?: boolean; showInDesigner?: boolean }) => void;
  onPopular: () => void;
  onCoverage: (coverageSqFt: number | null) => void;
  onOverhang: (unsupportedOverhangLimitIn: number | null) => void;
  onMaterialImage: (materialImageUrl: string | null) => void;
}) {
  const { tx } = useAdminCopy();
  const sink = isPelicanSinkCatalogRow(item);
  const serverMeasurements = useMemo(() => measurementDraftForProduct(item), [item]);
  const [cost, setCost] = useState(() => catalogPriceText(item.yourCost));
  const [listPrice, setListPrice] = useState(() => catalogPriceText(item.listPrice));
  const [measurements, setMeasurements] = useState<PelicanSinkMeasurementDraft>(serverMeasurements);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const serverKey = JSON.stringify({
    cost: catalogPriceText(item.yourCost),
    list: catalogPriceText(item.listPrice),
    measurements: serverMeasurements,
    imageUrl: item.imageUrl ?? "",
  });

  useEffect(() => {
    setCost(catalogPriceText(item.yourCost));
    setListPrice(catalogPriceText(item.listPrice));
    setMeasurements(measurementDraftForProduct(item));
    setPhotoFile(null);
    setPhotoPreview(null);
    setError(null);
  }, [serverKey]);

  const built = buildCatalogRowSave({ item, cost, listPrice, measurements, photoSelected: photoFile != null });
  const dirty = !built.ok || built.value.dirty;
  useEffect(() => {
    onDirtyChange(item.id, dirty);
    return () => onDirtyChange(item.id, false);
  }, [item.id, dirty, onDirtyChange]);

  const setMeasure = (patch: Partial<PelicanSinkMeasurementDraft>) => setMeasurements((current) => ({ ...current, ...patch }));
  const sourceBasis = authorizedSurfacePriceBasis({
    yourCost: item.yourCost == null || item.yourCost === "" ? null : String(item.yourCost),
    listPrice: item.listPrice == null || item.listPrice === "" ? null : String(item.listPrice),
  });
  const hasQuoteReference = Number(item.msrp) > 0;
  const specUrl = sink ? pelicanSinkSpecSheetUrl(item.pelicanCode) : null;
  const missingBowl = sink && sinkBowlSizeMissing(item.pelicanCode, item);

  const save = async () => {
    if (!built.ok) {
      setError(built.message);
      return;
    }
    if (!built.value.dirty) return;
    setError(null);
    await onSave(catalogRowSaveBody(item.id, built.value), photoFile);
    setPhotoFile(null);
    setPhotoPreview(null);
  };

  const choosePhoto = async (file: File | null) => {
    if (!file) {
      setPhotoFile(null);
      setPhotoPreview((current) => {
        if (current) URL.revokeObjectURL(current);
        return null;
      });
      return;
    }
    try {
      const prepared = await prepareImageUploadFile(file);
      setPhotoFile(prepared);
      setPhotoPreview((current) => {
        if (current) URL.revokeObjectURL(current);
        return URL.createObjectURL(prepared);
      });
    } catch (error) {
      setPhotoFile(null);
      window.alert(avifUploadErrorMessage(error));
    }
  };

  return (
    <TableRow data-testid={`pelican-catalog-row-${item.id}`} data-dirty={dirty ? "true" : "false"} className={dirty ? "bg-amber-50/50" : undefined}>
      <TableCell className="min-w-[220px] align-top">
        <div className="flex gap-2">
          <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded border bg-muted">
            {(photoPreview || item.imageUrl) ? (
              <img src={photoPreview || item.imageUrl || ""} alt="" className="h-full w-full object-contain" />
            ) : (
              <div className="flex h-full items-center justify-center text-muted-foreground"><ImageIcon className="h-4 w-4" /></div>
            )}
          </div>
          <div className="min-w-0">
            <div className="font-medium">{item.name}</div>
            <div className="text-xs text-muted-foreground">{item.pelicanCode}</div>
            {item.description ? <p className="mt-1 line-clamp-2 max-w-xs text-xs text-muted-foreground">{item.description}</p> : null}
            <PelicanAdminMarkupNote product={item} />
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" data-testid={`pelican-catalog-photo-${item.id}`} onClick={() => fileRef.current?.click()}>
                {item.imageUrl || photoPreview ? tx("Replace photo") : tx("Upload photo")}
              </Button>
              {specUrl && (
                <a href={specUrl} target="_blank" rel="noreferrer" className="text-xs font-medium text-[#1d4e89] underline-offset-2 hover:underline">{tx("Spec sheet")}</a>
              )}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept={JPEG_PNG_WEBP_AVIF_ACCEPT}
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0] ?? null;
                event.target.value = "";
                void choosePhoto(file);
              }}
            />
            {photoFile && <p className="text-[10px] text-amber-800">{tx("Photo selected. It uploads when you save this row.")}</p>}
          </div>
        </div>
      </TableCell>
      <TableCell className="align-top text-sm text-muted-foreground">
        <div>{item.category}</div>
        {item.subCategory ? <div className="text-xs">{item.subCategory}</div> : null}
      </TableCell>
      <TableCell className="align-top text-right text-muted-foreground">
        {!sourceBasis && (
          <div data-testid={`pelican-price-required-${item.id}`} className="mb-2 rounded-md border border-amber-300 bg-amber-50 px-2 py-1.5 text-left text-[10px] leading-snug text-amber-900">
            <div className="flex items-center gap-1 font-semibold"><AlertTriangle className="h-3 w-3 shrink-0" />{tx("Needs authorized price")}</div>
            <div className="mt-0.5">
              {hasQuoteReference
                ? tx("Public reference only — enter a verified cost or supplier list. This item remains quote-only and outside the Designer.")
                : tx("Enter a verified cost or supplier list before this item can be sold or placed in the Designer.")}
            </div>
          </div>
        )}
        <div>{money(sourceBasis?.amount)}</div>
        {sourceBasis && (
          <div className="mt-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
            {sourceBasis.kind === "landed_cost" ? tx("Verified cost") : tx("Supplier list")}
          </div>
        )}
        <div className="mt-2 grid grid-cols-2 gap-1.5 text-left">
          <label className="text-[10px] font-medium text-muted-foreground">
            {tx("Cost")}
            <input
              aria-label={tx("Verified cost for {0}", { "0": item.name })}
              type="number"
              min="0"
              step="0.01"
              className={fieldClass(catalogPriceText(cost) !== catalogPriceText(item.yourCost) && cost.trim() !== "")}
              value={cost}
              placeholder="—"
              onChange={(event) => setCost(event.target.value)}
            />
          </label>
          <label className="text-[10px] font-medium text-muted-foreground">
            {tx("List")}
            <input
              aria-label={tx("Supplier list price for {0}", { "0": item.name })}
              type="number"
              min="0"
              step="0.01"
              className={fieldClass(catalogPriceText(listPrice) !== catalogPriceText(item.listPrice) && listPrice.trim() !== "")}
              value={listPrice}
              placeholder="—"
              onChange={(event) => setListPrice(event.target.value)}
            />
          </label>
        </div>
        <p className="mt-1 text-[10px] leading-snug text-muted-foreground">{tx("Blank keeps the existing source value. Saving both fields as 0 makes the item unavailable.")}</p>
      </TableCell>
      <TableCell className="align-top text-right font-semibold">
        {money(item.sellPrice)}
        {typeof item.markupBps === "number" && (
          <Badge variant="outline" className="ml-1 text-[10px]">{(item.markupBps / 100).toFixed(0)}%</Badge>
        )}
        <p className="mt-1 text-[10px] font-normal text-muted-foreground">{tx("Sell updates from cost and the category markup after save.")}</p>
      </TableCell>
      <TableCell className="align-top text-center"><Switch checked={!!item.isActive} onCheckedChange={(value) => onVisibility({ isActive: value })} /></TableCell>
      <TableCell className="align-top text-center"><Switch checked={!!item.showInCatalog} onCheckedChange={(value) => onVisibility({ showInCatalog: value })} /></TableCell>
      <TableCell className="align-top text-center"><Switch checked={!!item.showInDesigner} onCheckedChange={(value) => onVisibility({ showInDesigner: value })} /></TableCell>
      <TableCell className="align-top">
        {readiness ? (
          <div className="space-y-0.5">
            <Badge variant={readiness.evidenceComplete ? "default" : "outline"} className={`text-[10px] ${readiness.evidenceComplete ? "bg-emerald-600 hover:bg-emerald-600" : "border-amber-300 text-amber-800"}`}>
              {readiness.evidenceComplete ? tx("Evidence complete") : tx("Evidence needed")}
            </Badge>
            <div className="line-clamp-2 text-[10px] leading-snug text-muted-foreground">
              {readiness.evidenceComplete ? tx("{0} · verified", { "0": readiness.role }) : readiness.blockers[0] ?? tx("Review source evidence")}
            </div>
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">{tx("Not configured")}</span>
        )}
      </TableCell>
      <TableCell className="align-top text-center">
        <Button size="sm" variant={item.isPopular ? "default" : "outline"} className="h-8 w-8 p-0" onClick={onPopular} title={item.isPopular ? tx("Unfeature") : tx("Feature")}>
          <Star className={`h-4 w-4 ${item.isPopular ? "fill-current" : ""}`} />
        </Button>
      </TableCell>
      <TableCell className="align-top text-right">
        <input
          type="number"
          step="0.1"
          min="0"
          className="w-16 rounded border border-border bg-transparent px-1.5 py-0.5 text-right text-xs"
          defaultValue={item.coverageSqFt ? parseFloat(String(item.coverageSqFt)) : ""}
          placeholder="—"
          onBlur={(event) => {
            const val = event.target.value.trim();
            const num = val ? parseFloat(val) : null;
            if (num !== (item.coverageSqFt ? parseFloat(String(item.coverageSqFt)) : null)) onCoverage(num && num > 0 ? num : null);
          }}
        />
      </TableCell>
      <TableCell className="align-top text-right">
        {item.category === "Quartz Slabs (Countertops)" ? (
          <input
            aria-label={tx("Verified unsupported overhang for {0}", { "0": item.name })}
            type="number"
            step="0.125"
            min="0"
            max="36"
            className="w-20 rounded border border-border bg-transparent px-1.5 py-0.5 text-right text-xs"
            defaultValue={item.unsupportedOverhangLimitIn == null ? "" : Number(item.unsupportedOverhangLimitIn)}
            placeholder={tx("Unverified")}
            onBlur={(event) => {
              const value = event.target.value.trim();
              const next = value === "" ? null : Number(value);
              const current = item.unsupportedOverhangLimitIn == null ? null : Number(item.unsupportedOverhangLimitIn);
              if (next !== current) onOverhang(next != null && Number.isFinite(next) ? next : null);
            }}
          />
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        )}
      </TableCell>
      <TableCell className="align-top">
        <Input
          className="h-8 min-w-[180px] text-xs"
          type="url"
          defaultValue={item.materialImageUrl ?? ""}
          placeholder={tx("Approved repeatable material image URL")}
          onBlur={(event) => {
            const nextValue = event.target.value.trim() || null;
            if (nextValue !== (item.materialImageUrl ?? null)) onMaterialImage(nextValue);
          }}
        />
      </TableCell>
      <TableCell className="min-w-[280px] align-top">
        {sink ? (
          <div className="space-y-1.5" data-testid={`pelican-catalog-measurements-${item.id}`}>
            {missingBowl && <p className="text-[10px] font-medium text-amber-800">{tx("No bowl size — the Designer hides this sink until you save one.")}</p>}
            <div className="grid grid-cols-4 gap-1">
              <Measure id={`w-${item.id}`} label={tx("W")} value={measurements.exteriorWidthIn} dirty={measurements.exteriorWidthIn !== serverMeasurements.exteriorWidthIn} onChange={(value) => setMeasure({ exteriorWidthIn: value })} />
              <Measure id={`d-${item.id}`} label={tx("D")} value={measurements.exteriorDepthIn} dirty={measurements.exteriorDepthIn !== serverMeasurements.exteriorDepthIn} onChange={(value) => setMeasure({ exteriorDepthIn: value })} />
              <Measure id={`h-${item.id}`} label={tx("H")} value={measurements.exteriorHeightIn} dirty={measurements.exteriorHeightIn !== serverMeasurements.exteriorHeightIn} onChange={(value) => setMeasure({ exteriorHeightIn: value })} />
              <Measure id={`cab-${item.id}`} label={tx("Min cab")} value={measurements.minimumCabinetWidthIn} dirty={measurements.minimumCabinetWidthIn !== serverMeasurements.minimumCabinetWidthIn} onChange={(value) => setMeasure({ minimumCabinetWidthIn: value })} />
            </div>
            <div className="flex gap-1">
              <Button type="button" size="sm" variant={measurements.bowlCount === 1 ? "default" : "outline"} className="h-6 px-2 text-[10px]" onClick={() => setMeasure({ bowlCount: 1 })}>{tx("1 bowl")}</Button>
              <Button type="button" size="sm" variant={measurements.bowlCount === 2 ? "default" : "outline"} className="h-6 px-2 text-[10px]" onClick={() => setMeasure({ bowlCount: 2 })}>{tx("2 bowls")}</Button>
            </div>
            <div className="grid grid-cols-3 gap-1">
              <Measure id={`bw-${item.id}`} label={measurements.bowlCount === 2 ? tx("Bowl 1 W") : tx("Bowl W")} value={measurements.bowlWidthIn} dirty={measurements.bowlWidthIn !== serverMeasurements.bowlWidthIn} onChange={(value) => setMeasure({ bowlWidthIn: value })} />
              <Measure id={`bd-${item.id}`} label={measurements.bowlCount === 2 ? tx("Bowl 1 D") : tx("Bowl D")} value={measurements.bowlDepthIn} dirty={measurements.bowlDepthIn !== serverMeasurements.bowlDepthIn} onChange={(value) => setMeasure({ bowlDepthIn: value })} />
              <Measure id={`bh-${item.id}`} label={measurements.bowlCount === 2 ? tx("Bowl 1 H") : tx("Bowl H")} value={measurements.bowlHeightIn} dirty={measurements.bowlHeightIn !== serverMeasurements.bowlHeightIn} onChange={(value) => setMeasure({ bowlHeightIn: value })} />
            </div>
            {measurements.bowlCount === 2 && (
              <div className="grid grid-cols-3 gap-1">
                <Measure id={`b2w-${item.id}`} label={tx("Bowl 2 W")} value={measurements.bowl2WidthIn} dirty={measurements.bowl2WidthIn !== serverMeasurements.bowl2WidthIn} onChange={(value) => setMeasure({ bowl2WidthIn: value })} />
                <Measure id={`b2d-${item.id}`} label={tx("Bowl 2 D")} value={measurements.bowl2DepthIn} dirty={measurements.bowl2DepthIn !== serverMeasurements.bowl2DepthIn} onChange={(value) => setMeasure({ bowl2DepthIn: value })} />
                <Measure id={`b2h-${item.id}`} label={tx("Bowl 2 H")} value={measurements.bowl2HeightIn} dirty={measurements.bowl2HeightIn !== serverMeasurements.bowl2HeightIn} onChange={(value) => setMeasure({ bowl2HeightIn: value })} />
              </div>
            )}
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        )}
        {error && <p className="mt-1 text-[10px] text-destructive">{error}</p>}
        <Button type="button" size="sm" className="mt-2 h-8" data-testid={`pelican-catalog-row-save-${item.id}`} disabled={!dirty || saving} onClick={() => void save()}>
          {saving && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
          {tx("Save")}
        </Button>
      </TableCell>
    </TableRow>
  );
}

function Measure({ id, label, value, dirty, onChange }: { id: string; label: string; value: string; dirty: boolean; onChange: (value: string) => void }) {
  return (
    <label className="text-[10px] font-medium text-muted-foreground" htmlFor={id}>
      {label}
      <input id={id} inputMode="decimal" value={value} aria-label={label} className={fieldClass(dirty)} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}
