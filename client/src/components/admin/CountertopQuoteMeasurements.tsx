/**
 * Countertop quote measurements on the admin card.
 *
 * A quote created from an order starts at 0 sq ft (the order does not measure
 * the top), so the header showed "0.0 sq ft · Slabs needed: -" and the invoice
 * line was blocked with "No square feet on this quote", even when the saved
 * design measures 52.3 sq ft. Measuring the design needs the designer's
 * geometry, which lives in the browser, so the card measures it here and saves
 * the numbers with design.setCountertopQuoteMeasurements (admin-only, scoped to
 * the request's store). The admin can also type the numbers by hand.
 */
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import { quoteFabricationSheet, type CountertopQuoteSnapshot } from "@/lib/countertopLineArt";

export type QuoteMeasurements = { squareFeet: number; linearFeet: number };

type MeasurementsInput = QuoteMeasurements & { id: number; source: "design" | "manual" };
type MeasurementsResult = { id: number; source: "design" | "manual"; before: QuoteMeasurements; after: QuoteMeasurements };

/** Until the frontend's AppRouter type lists the new procedure. */
type Procedures = {
  design: {
    setCountertopQuoteMeasurements: {
      useMutation: (options?: {
        onSuccess?: (result: MeasurementsResult) => void;
        onError?: (error: { message: string }) => void;
      }) => { mutate: (input: MeasurementsInput) => void; isPending: boolean };
    };
  };
};

function procedures(): Procedures {
  return trpc as unknown as Procedures;
}

const positive = (value: unknown): number | null => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
};

/**
 * The saved design's footage, measured from the snapshot stored on the quote
 * (the layout the quote was priced against), or null when there is no
 * countertop run to measure.
 */
export function designMeasurements(quote: CountertopQuoteSnapshot): QuoteMeasurements | null {
  let sheet: ReturnType<typeof quoteFabricationSheet>;
  try {
    sheet = quoteFabricationSheet(quote);
  } catch {
    return null;
  }
  if (!sheet || sheet.empty) return null;
  const squareFeet = positive(sheet.totals.squareFeet);
  if (squareFeet == null) return null;
  return { squareFeet, linearFeet: positive(sheet.totals.linearFeet) ?? 0 };
}

/** The quote's saved footage, 0 when none. */
export function savedMeasurements(quote: { squareFeet?: unknown; linearFeet?: unknown }): QuoteMeasurements {
  return { squareFeet: positive(quote.squareFeet) ?? 0, linearFeet: positive(quote.linearFeet) ?? 0 };
}

/** Offer the design's numbers when they differ from what is saved (0.1 sq ft precision). */
export function designDiffersFromSaved(design: QuoteMeasurements | null, saved: QuoteMeasurements): boolean {
  if (!design) return false;
  return Math.abs(design.squareFeet - saved.squareFeet) >= 0.05 || Math.abs(design.linearFeet - saved.linearFeet) >= 0.05;
}

const fmt = (n: number) => n.toFixed(1);

export function CountertopQuoteMeasurements({
  quote,
  onSaved,
}: {
  quote: CountertopQuoteSnapshot & { squareFeet?: unknown; linearFeet?: unknown };
  onSaved: () => void;
}) {
  const design = useMemo(() => designMeasurements(quote), [quote]);
  const saved = savedMeasurements(quote);
  const missing = saved.squareFeet <= 0;
  const offerDesign = designDiffersFromSaved(design, saved);
  const [editing, setEditing] = useState(false);
  const [sqFt, setSqFt] = useState("");
  const [linFt, setLinFt] = useState("");

  const save = procedures().design.setCountertopQuoteMeasurements.useMutation({
    onSuccess: (result) => {
      setEditing(false);
      onSaved();
      toast.success(`Measurements saved: ${fmt(result.after.squareFeet)} sq ft · ${fmt(result.after.linearFeet)} lin ft`);
    },
    onError: (error) => toast.error(error.message),
  });

  const startEditing = () => {
    setSqFt(saved.squareFeet > 0 ? fmt(saved.squareFeet) : "");
    setLinFt(saved.linearFeet > 0 ? fmt(saved.linearFeet) : "");
    setEditing(true);
  };
  const manualSqFt = Number(sqFt);
  const manualLinFt = linFt.trim() === "" ? 0 : Number(linFt);
  const manualValid = Number.isFinite(manualSqFt) && manualSqFt > 0 && Number.isFinite(manualLinFt) && manualLinFt >= 0;

  return (
    <div
      className={`flex flex-wrap items-center gap-2 rounded-md px-3 py-2 text-sm ${missing ? "border border-amber-300 bg-amber-50 text-amber-950" : "text-muted-foreground"}`}
      data-testid={`countertop-quote-measurements-${quote.id}`}
    >
      {missing && (
        <span data-testid={`countertop-quote-measurements-missing-${quote.id}`}>
          {design
            ? `No measurements saved on this quote. The design measures ${fmt(design.squareFeet)} sq ft.`
            : "No measurements saved on this quote, and the saved design has no countertop run to measure. Enter them by hand."}
        </span>
      )}
      {offerDesign && design && (
        <Button
          size="sm"
          variant={missing ? "default" : "outline"}
          disabled={save.isPending}
          onClick={() => save.mutate({ id: quote.id, ...design, source: "design" })}
          data-testid={`countertop-quote-use-design-${quote.id}`}
        >
          Use design measurements ({fmt(design.squareFeet)} sq ft · {fmt(design.linearFeet)} lin ft)
        </Button>
      )}
      {!editing ? (
        <Button size="sm" variant="ghost" onClick={startEditing} data-testid={`countertop-quote-edit-measurements-${quote.id}`}>
          Edit measurements
        </Button>
      ) : (
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (!manualValid) return;
            save.mutate({ id: quote.id, squareFeet: manualSqFt, linearFeet: manualLinFt, source: "manual" });
          }}
        >
          <label className="flex items-center gap-1">
            <Input className="h-8 w-24" inputMode="decimal" value={sqFt} onChange={(e) => setSqFt(e.target.value)} aria-label="Square feet" data-testid={`countertop-quote-sqft-${quote.id}`} />
            sq ft
          </label>
          <label className="flex items-center gap-1">
            <Input className="h-8 w-24" inputMode="decimal" value={linFt} onChange={(e) => setLinFt(e.target.value)} aria-label="Linear feet" data-testid={`countertop-quote-linft-${quote.id}`} />
            lin ft
          </label>
          <Button size="sm" type="submit" disabled={!manualValid || save.isPending} data-testid={`countertop-quote-save-measurements-${quote.id}`}>
            Save measurements
          </Button>
          <Button size="sm" type="button" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
        </form>
      )}
    </div>
  );
}
