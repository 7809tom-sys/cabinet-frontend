import { useRef, useState } from "react";
import { FileText, ImageIcon, Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  measurementDraftForProduct,
  pelicanSinkCadFiles,
  pelicanSinkSpecSheetUrl,
  sinkBowlSizeMissing,
} from "@/lib/pelicanSinkReference";
import {
  pelicanSinkMeasurementPayload,
  validatePelicanSinkMeasurementDraft,
  type PelicanSinkMeasurementDraft,
  type PelicanSinkMeasurementInput,
  type PelicanSinkMeasurements,
} from "@/lib/pelicanSinkMeasurements";

export type PelicanSinkMeasurementProduct = {
  id: number;
  pelicanCode: string;
  name: string;
  /** Small catalog photo (`pelican_products.imageUrl`), not the dimension drawing. */
  imageUrl?: string | null;
} & PelicanSinkMeasurementInput;

function InchField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="grid gap-1 text-xs font-medium" htmlFor={id}>
      {label}
      <Input
        id={id}
        inputMode="decimal"
        value={value}
        placeholder="in"
        aria-label={label}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

/**
 * Shared sink measurement editor. Pelican Catalog and the supplier Edit item
 * dialog both render this so they read and write the same fields.
 */
export function PelicanSinkMeasurementEditor({
  product,
  onSave,
  saving = false,
  onReplacePhoto,
  photoReplacing = false,
}: {
  product: PelicanSinkMeasurementProduct;
  onSave: (value: PelicanSinkMeasurements) => void;
  saving?: boolean;
  /** Explicit product-photo replace. Never writes the spec-sheet PDF. */
  onReplacePhoto?: (file: File) => void;
  photoReplacing?: boolean;
}) {
  const [draft, setDraft] = useState<PelicanSinkMeasurementDraft>(() => measurementDraftForProduct(product));
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const specUrl = pelicanSinkSpecSheetUrl(product.pelicanCode);
  const cadFiles = specUrl ? [] : pelicanSinkCadFiles(product.pelicanCode);
  const missingBowl = sinkBowlSizeMissing(product.pelicanCode, product);
  const set = (patch: Partial<PelicanSinkMeasurementDraft>) => setDraft((current) => ({ ...current, ...patch }));

  const save = () => {
    const validated = validatePelicanSinkMeasurementDraft(draft);
    if (!validated.ok) {
      setError(validated.message);
      return;
    }
    setError(null);
    onSave(validated.value);
  };

  return (
    <section data-testid="pelican-sink-measurement-editor" className="grid gap-4 lg:grid-cols-[minmax(220px,280px)_1fr]">
      <div className="space-y-2">
        <div className="text-sm font-medium">Dimension reference</div>
        {specUrl ? (
          <div data-testid="pelican-sink-spec-sheet" className="space-y-2">
            <iframe
              title={`Spec sheet for ${product.pelicanCode}`}
              src={specUrl}
              className="h-72 w-full rounded-lg border bg-white"
            />
            <a
              href={specUrl}
              target="_blank"
              rel="noreferrer"
              data-testid="pelican-sink-spec-link"
              className="inline-flex items-center gap-1 text-sm font-medium text-[#1d4e89] underline-offset-2 hover:underline"
            >
              <FileText className="h-3.5 w-3.5" />
              Open spec sheet
            </a>
            <p className="text-xs text-muted-foreground">
              Pelican&apos;s specification PDF for this model (`specificationUrl`). Read the inches off this sheet. Saving measurements does not change the PDF.
            </p>
          </div>
        ) : (
          <div data-testid="pelican-sink-photo-fallback" className="space-y-2">
            <div className="flex h-40 items-center justify-center overflow-hidden rounded-lg border bg-muted">
              {product.imageUrl ? (
                <img src={product.imageUrl} alt={`Product photo for ${product.pelicanCode}`} className="h-full w-full object-contain" />
              ) : (
                <div className="flex flex-col items-center gap-1 text-xs text-muted-foreground">
                  <ImageIcon className="h-5 w-5" />
                  No product photo
                </div>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              No specification PDF is on file. This is the catalog photo (`imageUrl`), a small product picture, not a dimensioned drawing.
            </p>
            {cadFiles.length > 0 ? (
              <ul data-testid="pelican-sink-cad-links" className="space-y-1 text-sm">
                {cadFiles.map((file) => (
                  <li key={file.slug}>
                    <a href={file.cadUrl} download={file.sourceFileName} className="font-medium text-[#1d4e89] underline-offset-2 hover:underline">
                      {file.label} · {file.fileType.toUpperCase()}
                    </a>
                    <span className="ml-2 text-xs text-muted-foreground">{file.sourceFileName}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted-foreground">No manufacturer CAD file is on file for this model.</p>
            )}
          </div>
        )}
        {onReplacePhoto && (
          <div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 px-2 text-xs"
              data-testid="pelican-sink-photo-replace"
              disabled={photoReplacing}
              onClick={() => fileRef.current?.click()}
            >
              {photoReplacing ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Upload className="mr-1.5 h-3.5 w-3.5" />}
              Replace product photo
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif,.avif"
              className="hidden"
              data-testid="pelican-sink-photo-input"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) onReplacePhoto(file);
              }}
            />
            <p className="text-xs text-muted-foreground">Replaces the catalog photo only when you choose a file. The spec sheet stays as published.</p>
          </div>
        )}
      </div>
      <div className="space-y-3">
        <div>
          <div className="text-sm font-medium">Sink measurements (inches)</div>
          <p className="text-xs text-muted-foreground">
            Overall width, depth, and height, bowl size for each bowl, and the minimum cabinet width. The 3D Designer uses these numbers.
          </p>
          {missingBowl && (
            <p data-testid="pelican-sink-bowl-missing" className="mt-1 text-xs font-medium text-amber-800">
              This sink has no bowl size, so the 3D Designer hides it until these fields are saved.
            </p>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <InchField id="pelican-sink-overall-width" label="Overall width" value={draft.exteriorWidthIn} onChange={(value) => set({ exteriorWidthIn: value })} />
          <InchField id="pelican-sink-overall-depth" label="Overall depth" value={draft.exteriorDepthIn} onChange={(value) => set({ exteriorDepthIn: value })} />
          <InchField id="pelican-sink-overall-height" label="Overall height" value={draft.exteriorHeightIn} onChange={(value) => set({ exteriorHeightIn: value })} />
          <InchField id="pelican-sink-min-cabinet" label="Minimum cabinet width" value={draft.minimumCabinetWidthIn} onChange={(value) => set({ minimumCabinetWidthIn: value })} />
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Bowl count">
          <Button type="button" size="sm" variant={draft.bowlCount === 1 ? "default" : "outline"} data-testid="pelican-sink-bowl-single" onClick={() => set({ bowlCount: 1 })}>
            Single bowl
          </Button>
          <Button type="button" size="sm" variant={draft.bowlCount === 2 ? "default" : "outline"} data-testid="pelican-sink-bowl-double" onClick={() => set({ bowlCount: 2 })}>
            Double bowl
          </Button>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <InchField id="pelican-sink-bowl-width" label={draft.bowlCount === 2 ? "Bowl 1 width" : "Bowl width"} value={draft.bowlWidthIn} onChange={(value) => set({ bowlWidthIn: value })} />
          <InchField id="pelican-sink-bowl-depth" label={draft.bowlCount === 2 ? "Bowl 1 depth" : "Bowl depth"} value={draft.bowlDepthIn} onChange={(value) => set({ bowlDepthIn: value })} />
          <InchField id="pelican-sink-bowl-height" label={draft.bowlCount === 2 ? "Bowl 1 height" : "Bowl height"} value={draft.bowlHeightIn} onChange={(value) => set({ bowlHeightIn: value })} />
        </div>
        {draft.bowlCount === 2 && (
          <div className="grid grid-cols-3 gap-2" data-testid="pelican-sink-bowl-2">
            <InchField id="pelican-sink-bowl-2-width" label="Bowl 2 width" value={draft.bowl2WidthIn} onChange={(value) => set({ bowl2WidthIn: value })} />
            <InchField id="pelican-sink-bowl-2-depth" label="Bowl 2 depth" value={draft.bowl2DepthIn} onChange={(value) => set({ bowl2DepthIn: value })} />
            <InchField id="pelican-sink-bowl-2-height" label="Bowl 2 height" value={draft.bowl2HeightIn} onChange={(value) => set({ bowl2HeightIn: value })} />
          </div>
        )}
        {error && <p data-testid="pelican-sink-measurement-error" className="text-sm text-destructive">{error}</p>}
        <Button type="button" data-testid="pelican-sink-measurement-save" disabled={saving} onClick={save}>
          {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Save measurements
        </Button>
      </div>
    </section>
  );
}

export { pelicanSinkMeasurementPayload };
