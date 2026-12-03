import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { extraFlooringSqFt, type AdditionalFlooringRoom } from "@/lib/additionalFlooringRooms";
import { formatPrice } from "@/lib/pelican";
import { computeBoxes } from "@/lib/surfaceSelection";
import { Package } from "lucide-react";
import { AdditionalFlooringRoomsFields } from "@/components/surfaces/AdditionalFlooringRoomsFields";

export function AreaCalculator({
  label,
  areaSqft,
  sqftPerBox,
  wastePct,
  pricePerBox,
  onChange,
  additionalRooms,
  onAdditionalRoomsChange,
  roomsResetKey = 0,
}: {
  label: string;
  areaSqft: number | null;
  sqftPerBox: number | null;
  wastePct: number;
  pricePerBox: number | null;
  onChange: (next: { areaSqft: number | null; sqftPerBox: number | null; wastePct: number }) => void;
  /** Other rooms that share this floor. Only the flooring step passes these. */
  additionalRooms?: readonly AdditionalFlooringRoom[];
  onAdditionalRoomsChange?: (rooms: AdditionalFlooringRoom[]) => void;
  /** Bump to reload the room checkboxes from additionalRooms, such as after a saved profile restores. */
  roomsResetKey?: number;
}) {
  const roomByRoom = onAdditionalRoomsChange != null;
  const extraSqFt = roomByRoom ? extraFlooringSqFt(additionalRooms) : 0;
  const coveredSqFt = (areaSqft ?? 0) + extraSqFt;
  const boxes = computeBoxes(coveredSqFt > 0 ? coveredSqFt : null, sqftPerBox, wastePct);
  const materialCost = boxes != null && pricePerBox != null ? boxes * pricePerBox : null;

  return (
    <div className="rounded-lg border border-border bg-muted/30 p-4">
      <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <Package className="h-4 w-4 text-[var(--color-gold)]" /> {label} coverage
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">{roomByRoom ? "Kitchen area (sq ft)" : "Area to cover (sq ft)"}</Label>
          <Input
            type="number"
            min={0}
            inputMode="decimal"
            value={areaSqft ?? ""}
            onChange={(e) =>
              onChange({
                areaSqft: e.target.value === "" ? null : Math.max(0, Number(e.target.value)),
                sqftPerBox,
                wastePct,
              })
            }
            placeholder="e.g. 180"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Sq ft per box</Label>
          <Input
            type="number"
            min={0.1}
            step={0.1}
            inputMode="decimal"
            value={sqftPerBox ?? ""}
            placeholder="—"
            onChange={(e) => {
              const raw = e.target.value.trim();
              const next = raw === "" ? null : Number(raw);
              onChange({
                areaSqft,
                sqftPerBox: next != null && Number.isFinite(next) && next > 0 ? next : null,
                wastePct,
              });
            }}
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Waste %</Label>
          <Input
            type="number"
            min={0}
            max={50}
            step={1}
            inputMode="numeric"
            value={Math.round(wastePct * 100)}
            onChange={(e) =>
              onChange({
                areaSqft,
                sqftPerBox,
                wastePct: Math.min(0.5, Math.max(0, (Number(e.target.value) || 0) / 100)),
              })
            }
          />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
        <span className="text-muted-foreground">
          Boxes needed:{" "}
          <span className="font-bold text-foreground">{boxes ?? "—"}</span>
        </span>
        {materialCost != null && (
          <span className="text-muted-foreground">
            Est. material:{" "}
            <span className="font-bold text-[var(--color-navy)] dark:text-foreground">
              {formatPrice(materialCost)}
            </span>
          </span>
        )}
      </div>
      {extraSqFt > 0 && (
        <p className="mt-2 text-[11px] text-muted-foreground" data-testid="flooring-room-area-breakdown">
          Kitchen {(areaSqft ?? 0).toFixed(1)} sq ft + other rooms {extraSqFt.toFixed(1)} sq ft.
        </p>
      )}
      <p className="mt-2 text-[11px] text-muted-foreground">
        Boxes = ceil(area × (1 + waste) ÷ sq ft per box). Adjust the per-box coverage to match the
        product spec — final quantities are confirmed at order.
      </p>
      {roomByRoom && onAdditionalRoomsChange && (
        <div className="mt-4 border-t border-border pt-4">
          <p className="text-sm font-semibold">Need this same floor in other rooms?</p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            Optional. Other rooms use the same product and the same waste. The 3D Designer keeps the drawn kitchen and adds these rooms on top, so a larger floor is not replaced by the kitchen width × depth.
          </p>
          <div className="mt-3">
            <AdditionalFlooringRoomsFields
              key={roomsResetKey}
              initialRooms={additionalRooms ?? []}
              onChange={(draft) => onAdditionalRoomsChange(draft.rooms)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
