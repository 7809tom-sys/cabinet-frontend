import { ArrowDownToLine, ChevronsDown, Layers } from "lucide-react";
import { FloatingColumnButton, FloatingColumnLabel } from "./floatingColumn";

export type CanvasStackExtrasProps = {
  /** False when a wall cabinet is selected and can be dropped. */
  dropDisabled: boolean;
  /** Shown as the tooltip while the drop actions do not apply. */
  dropDisabledTitle?: string;
  /** Full name, used as the accessible name and the enabled tooltip. */
  countertopLabel: string;
  countertopTitle?: string;
  floorLabel: string;
  floorTitle?: string;
  onDropToCountertop: () => void;
  onDropToFloor: () => void;
  stackersOpen: boolean;
  onToggleStackers: () => void;
};

/**
 * Drop-to-countertop, drop-to-floor, and the glass-stacker opener.
 *
 * These are the same square buttons as the rest of the right-edge column:
 * an icon, a short visible label, and a tooltip with the full action name.
 * They own no placement rules. The page passes the handlers the old
 * horizontal buttons already called.
 */
export function CanvasStackExtras({
  dropDisabled,
  dropDisabledTitle,
  countertopLabel,
  countertopTitle,
  floorLabel,
  floorTitle,
  onDropToCountertop,
  onDropToFloor,
  stackersOpen,
  onToggleStackers,
}: CanvasStackExtrasProps) {
  const countertopTooltip = dropDisabled
    ? dropDisabledTitle ?? countertopLabel
    : countertopTitle
      ? `${countertopLabel} — ${countertopTitle}`
      : countertopLabel;
  const floorTooltip = dropDisabled
    ? dropDisabledTitle ?? floorLabel
    : floorTitle
      ? `${floorLabel} — ${floorTitle}`
      : floorLabel;

  return (
    <>
      <FloatingColumnButton
        data-testid="designer-drop-to-countertop"
        label={countertopLabel}
        tooltip={countertopTooltip}
        disabled={dropDisabled}
        onClick={onDropToCountertop}
      >
        <ArrowDownToLine className="h-5 w-5" aria-hidden="true" />
        <FloatingColumnLabel>Countertop</FloatingColumnLabel>
      </FloatingColumnButton>
      <FloatingColumnButton
        data-testid="designer-drop-to-floor"
        label={floorLabel}
        tooltip={floorTooltip}
        disabled={dropDisabled}
        onClick={onDropToFloor}
      >
        <ChevronsDown className="h-5 w-5" aria-hidden="true" />
        <FloatingColumnLabel>Floor</FloatingColumnLabel>
      </FloatingColumnButton>
      <FloatingColumnButton
        data-testid="designer-glass-stackers"
        label="Add glass stackers"
        tooltip="Add glass stackers — put a 12, 15, or 18 in glass stacker on the wall cabinets"
        aria-expanded={stackersOpen}
        aria-controls="glass-stacker-panel"
        onClick={onToggleStackers}
      >
        <Layers className="h-5 w-5" aria-hidden="true" />
        <FloatingColumnLabel>Stackers</FloatingColumnLabel>
      </FloatingColumnButton>
    </>
  );
}
