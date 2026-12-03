import { useEffect, useRef, useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  ADDITIONAL_FLOORING_ROOM_PRESETS,
  normalizeAdditionalFlooringRooms,
  type AdditionalFlooringRoom,
} from "@/lib/additionalFlooringRooms";

type RoomRow = {
  key: string;
  presetLabel: string | null;
  checked: boolean;
  area: string;
  customLabel: string;
};

export type AdditionalFlooringRoomsDraft = {
  rooms: AdditionalFlooringRoom[];
  incomplete: boolean;
};

function rowsFromRooms(rooms: readonly AdditionalFlooringRoom[]): RoomRow[] {
  const normalized = normalizeAdditionalFlooringRooms(rooms);
  const rows: RoomRow[] = ADDITIONAL_FLOORING_ROOM_PRESETS.map((label) => {
    const match = normalized.find((room) => room.roomLabel.toLowerCase() === label.toLowerCase());
    return {
      key: label,
      presetLabel: label,
      checked: match != null,
      area: match ? String(match.areaSqft) : "",
      customLabel: "",
    };
  });
  const custom = normalized.find(
    (room) => !ADDITIONAL_FLOORING_ROOM_PRESETS.some((label) => label.toLowerCase() === room.roomLabel.toLowerCase()),
  );
  rows.push({
    key: "Other",
    presetLabel: null,
    checked: custom != null,
    area: custom ? String(custom.areaSqft) : "",
    customLabel: custom?.roomLabel ?? "",
  });
  return rows;
}

function draftFromRows(rows: readonly RoomRow[]): AdditionalFlooringRoomsDraft {
  const pending: AdditionalFlooringRoom[] = [];
  let incomplete = false;
  for (const row of rows) {
    if (!row.checked) continue;
    const label = row.presetLabel ?? (row.customLabel.trim() || "Other");
    const area = Number(row.area);
    if (label.toLowerCase() === "kitchen" || !Number.isFinite(area) || area <= 0) {
      incomplete = true;
      continue;
    }
    pending.push({ roomLabel: label, areaSqft: area });
  }
  return { rooms: normalizeAdditionalFlooringRooms(pending), incomplete };
}

export function AdditionalFlooringRoomsFields({
  initialRooms,
  onChange,
  idPrefix = "extra-floor-room",
}: {
  initialRooms: readonly AdditionalFlooringRoom[];
  onChange: (draft: AdditionalFlooringRoomsDraft) => void;
  idPrefix?: string;
}) {
  const [rows, setRows] = useState(() => rowsFromRooms(initialRooms));
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    onChangeRef.current(draftFromRows(rows));
  }, [rows]);

  const update = (key: string, patch: Partial<RoomRow>) => {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  };

  return (
    <div className="space-y-2" data-testid="additional-flooring-rooms-fields">
      {rows.map((row) => {
        const inputId = `${idPrefix}-${row.key.toLowerCase().replace(/\s+/g, "-")}`;
        const label = row.presetLabel ?? "Other";
        return (
          <div key={row.key} className="rounded-md border border-border bg-background px-3 py-2">
            <div className="flex items-center gap-2">
              <Checkbox
                id={inputId}
                checked={row.checked}
                onCheckedChange={(checked) => update(row.key, { checked: checked === true })}
              />
              <Label htmlFor={inputId} className="text-sm font-medium">{label}</Label>
            </div>
            {row.checked && (
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {row.presetLabel == null && (
                  <div className="space-y-1">
                    <Label htmlFor={`${inputId}-label`} className="text-xs text-muted-foreground">Room name</Label>
                    <Input
                      id={`${inputId}-label`}
                      value={row.customLabel}
                      placeholder="e.g. Sunroom"
                      maxLength={40}
                      onChange={(event) => update(row.key, { customLabel: event.target.value })}
                    />
                  </div>
                )}
                <div className="space-y-1">
                  <Label htmlFor={`${inputId}-sqft`} className="text-xs text-muted-foreground">Approx. sq ft</Label>
                  <Input
                    id={`${inputId}-sqft`}
                    type="number"
                    min={0}
                    step="0.1"
                    inputMode="decimal"
                    aria-label={`${label} approximate square feet`}
                    value={row.area}
                    placeholder="e.g. 120"
                    onChange={(event) => update(row.key, { area: event.target.value })}
                  />
                </div>
              </div>
            )}
          </div>
        );
      })}
      <p className="text-[11px] leading-relaxed text-muted-foreground">
        Leave these unchecked to keep the kitchen only. Checked rooms use the same floor, layout, and waste, and count only after you enter square feet.
      </p>
    </div>
  );
}
