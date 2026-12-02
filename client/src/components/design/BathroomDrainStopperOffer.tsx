/**
 * Pelican pop-up drain add-on row under a bathroom sink (Tom, Dec 2 2026).
 *
 * On by default when a bathroom faucet is on the sink; one click removes it and
 * one click adds it back. The drain is finish-matched to the faucet and picked
 * by the sink's overflow (PL-44 with overflow, PL-38 without). The price shown
 * is the catalog row's own sell price, the same number the cart line uses.
 */
import { drainStopperCatalogRow, drainStopperForSink, drainStopperNote } from "@/lib/bathroomDrainStopper";
import type { SinkFixture } from "@/lib/design";
import { money } from "./SinkGridPackageOffer";
import type { SelectedSurface } from "./SurfacesPickerDialog";

export function BathroomDrainStopperOffer({
  sink,
  catalogRows,
  catalogLoaded,
  onToggle,
}: {
  sink: SinkFixture;
  catalogRows: readonly SelectedSurface[];
  catalogLoaded: boolean;
  onToggle: (sinkUid: string, on: boolean) => void;
}) {
  const pick = drainStopperForSink(sink);
  if (pick.status === "not-eligible") return null;
  const note = drainStopperNote(pick);
  const row = drainStopperCatalogRow(pick, catalogRows);
  const label = pick.model === "PL-44" ? "Overflow pop-up drain" : "Pop-up drain";
  const code = pick.model && pick.finish ? `${pick.model} ${pick.finish}` : null;

  if (pick.status === "no-finish-match") {
    return (
      <p data-testid={`bath-drain-stopper-${sink.uid}`} data-status="no-finish-match" className="rounded-md border border-dashed border-amber-400 bg-amber-50 px-2 py-1 text-[11px] text-amber-800">
        Drain stopper: {note}
      </p>
    );
  }

  const on = pick.status === "on";
  const missingRow = catalogLoaded && !row;
  return (
    <div
      data-testid={`bath-drain-stopper-${sink.uid}`}
      data-status={pick.status}
      className={`space-y-0.5 rounded-md border px-2 py-1 text-[11px] ${on ? "border-[#a87f33]/40 bg-[#fffaf0] text-[#7a5c24]" : "border-dashed border-border text-muted-foreground"}`}
    >
      <div className="flex items-center gap-1.5">
        <span className="font-semibold">{on ? "Drain stopper" : "No drain stopper"}</span>
        {code && <span className="font-mono text-[10px]">{code}</span>}
        <span className="truncate">{label}</span>
        {on && row?.sellPrice != null && <span className="ml-auto font-semibold">+{money(row.sellPrice)}</span>}
        <button
          type="button"
          data-testid={`bath-drain-stopper-toggle-${sink.uid}`}
          className={`${on && row?.sellPrice != null ? "" : "ml-auto "}shrink-0 font-medium underline ${on ? "text-destructive" : "text-[#1a2744]"}`}
          onClick={() => onToggle(sink.uid, !on)}
          aria-label={on ? `Remove the ${code ?? ""} drain stopper` : `Add the ${code ?? ""} drain stopper back`}
        >
          {on ? "Remove" : "Add back"}
        </button>
      </div>
      {on && missingRow && (
        <p className="text-amber-700">The catalog has no active {code} row right now, so no drain line is in the cart.</p>
      )}
      {note && <p className="text-amber-700">{note}</p>}
    </div>
  );
}
