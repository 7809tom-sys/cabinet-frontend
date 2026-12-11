import { useEffect, useRef, useState } from "react";
import { Ruler } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { RoomData } from "@/lib/design";
import { ROOM_MIN_IN } from "@/lib/design";
import {
  applyRoomSizeDraft,
  clampRoomSpan,
  clampWallLength,
  isShapedRoom,
  roomWallLengths,
  scaleRoomBox,
  type RoomWallLength,
} from "@/lib/roomSizePrompt";

interface StarterLayoutChoice {
  id: string;
  name: string;
}

interface Props {
  open: boolean;
  room: RoomData;
  /** Closet reach-in depth can be 24 in. Other rooms keep the standard minimum. */
  minimumDepthIn?: number;
  /** Shown only when the applied kitchen shape has more than one starter layout. */
  starterLayouts?: StarterLayoutChoice[];
  selectedLayoutId?: string | null;
  onLayoutChange?: (layoutId: string) => void;
  /** Kitchen only. Applies the size, then opens Auto-Design without the color popup when Color 1 is already saved. */
  autoDesign?: { enabled: boolean; title?: string; note?: string | null; onClick: () => void };
  onOpenChange: (open: boolean) => void;
  onApply: (room: RoomData) => void;
}

function feetInches(inches: number): string {
  if (!Number.isFinite(inches)) return "";
  const feet = Math.floor(inches / 12);
  const rest = Math.round((inches - feet * 12) * 8) / 8;
  return rest === 0 ? `${feet} ft` : `${feet} ft ${rest} in`;
}

function parseInches(value: string): number | null {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function RoomSizePromptDialog({ open, room, minimumDepthIn, starterLayouts, selectedLayoutId, onLayoutChange, autoDesign, onOpenChange, onApply }: Props) {
  const minimumDepth = minimumDepthIn ?? ROOM_MIN_IN;
  const shaped = isShapedRoom(room);
  const baseRef = useRef(room);
  const wasOpen = useRef(false);
  const editedWalls = useRef(new Set<string>());
  const [width, setWidth] = useState(String(room.width));
  const [depth, setDepth] = useState(String(room.depth));
  const [walls, setWalls] = useState<RoomWallLength[]>(() => roomWallLengths(room));

  useEffect(() => {
    if (open && !wasOpen.current) {
      baseRef.current = room;
      editedWalls.current = new Set();
      setWidth(String(room.width));
      setDepth(String(room.depth));
      setWalls(roomWallLengths(room));
    }
    wasOpen.current = open;
  }, [open, room]);

  const widthValue = parseInches(width);
  const depthValue = parseInches(depth);
  const widthOk = widthValue != null && widthValue >= ROOM_MIN_IN;
  const depthOk = depthValue != null && depthValue >= minimumDepth;
  const wallsOk = walls.every((wall) => wall.length >= 6);

  const previewWalls = (nextWidth: number, nextDepth: number) => {
    editedWalls.current = new Set();
    setWalls(roomWallLengths(scaleRoomBox(baseRef.current, nextWidth, nextDepth, minimumDepth)));
  };

  const apply = (then?: () => void) => {
    if (widthValue == null || depthValue == null || !widthOk || !depthOk || !wallsOk) return;
    const next = applyRoomSizeDraft(baseRef.current, {
      width: clampRoomSpan(widthValue),
      depth: clampRoomSpan(depthValue, minimumDepth),
      walls: shaped ? walls.filter((wall) => editedWalls.current.has(wall.id)).map((wall) => ({ ...wall, length: clampWallLength(wall.length) })) : undefined,
    }, minimumDepth);
    onApply(next);
    onOpenChange(false);
    then?.();
  };
  const layoutChoices = (starterLayouts ?? []).filter((layout) => layout.id && layout.name);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="room-size-prompt" className="max-w-[420px] gap-3 p-4 sm:max-w-[420px]">
        <DialogHeader className="gap-1 pr-8 text-left">
          <DialogTitle className="flex items-center gap-1.5 font-serif text-base leading-5">
            <Ruler className="h-4 w-4 text-[#a87f33]" aria-hidden="true" /> Room size
          </DialogTitle>
          <DialogDescription className="text-xs leading-4">
            {shaped ? "Set the overall size, then adjust any wall." : "Enter the finished width and depth."}
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label htmlFor="room-size-width" className="text-xs">Width</Label>
            <Input
              id="room-size-width"
              data-testid="room-size-width"
              inputMode="decimal"
              value={width}
              onChange={(event) => {
                setWidth(event.target.value);
                const parsed = parseInches(event.target.value);
                if (shaped && parsed != null && parsed >= ROOM_MIN_IN && depthValue != null && depthValue >= minimumDepth) previewWalls(parsed, depthValue);
              }}
              className="h-8"
            />
            <p className="text-[11px] leading-4 text-muted-foreground">{widthValue == null ? "Inches" : feetInches(widthValue)}</p>
          </div>
          <div className="space-y-1">
            <Label htmlFor="room-size-depth" className="text-xs">Depth</Label>
            <Input
              id="room-size-depth"
              data-testid="room-size-depth"
              inputMode="decimal"
              value={depth}
              onChange={(event) => {
                setDepth(event.target.value);
                const parsed = parseInches(event.target.value);
                if (shaped && parsed != null && parsed >= minimumDepth && widthValue != null && widthValue >= ROOM_MIN_IN) previewWalls(widthValue, parsed);
              }}
              className="h-8"
            />
            <p className="text-[11px] leading-4 text-muted-foreground">{depthValue == null ? "Inches" : feetInches(depthValue)}</p>
          </div>
        </div>
        {shaped && (
          <div className="space-y-1.5">
            <p className="text-xs font-semibold leading-4">Wall lengths</p>
            <div className="grid grid-cols-2 gap-1.5">
              {walls.map((wall) => (
                <label key={wall.id} className="flex items-center gap-1.5 rounded-md border px-2 py-1">
                  <span className="min-w-0 flex-1 truncate text-[11px] leading-4">{wall.label}</span>
                  <Input
                    aria-label={`${wall.label} length`}
                    data-testid={`room-size-wall-${wall.id}`}
                    inputMode="decimal"
                    value={String(wall.length)}
                    onChange={(event) => {
                      const parsed = parseInches(event.target.value);
                      editedWalls.current.add(wall.id);
                      setWalls((current) => current.map((item) => item.id === wall.id ? { ...item, length: parsed ?? Number.NaN } : item));
                    }}
                    className="h-7 w-16 px-1.5 text-xs"
                  />
                </label>
              ))}
            </div>
          </div>
        )}
        {layoutChoices.length > 1 && (
          <div className="space-y-1">
            <p className="text-xs font-semibold leading-4">Starter layout</p>
            <div className="flex flex-wrap gap-1" role="group" aria-label="Starter layout">
              {layoutChoices.map((layout) => {
                const selected = layout.id === selectedLayoutId;
                return (
                  <button
                    key={layout.id}
                    type="button"
                    data-testid={`room-size-layout-${layout.id}`}
                    aria-pressed={selected}
                    onClick={() => onLayoutChange?.(layout.id)}
                    className={`rounded-full border px-2 py-0.5 text-[11px] leading-4 ${selected ? "border-[#192432] bg-[#f3efe6] font-semibold" : "border-border bg-white"}`}
                  >
                    {layout.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {autoDesign ? (
          <div className="space-y-1.5">
            <Button
              type="button"
              data-testid="room-size-auto-design"
              className="h-9 w-full"
              disabled={!widthOk || !depthOk || !wallsOk || !autoDesign.enabled}
              title={autoDesign.title}
              onClick={() => apply(autoDesign.onClick)}
            >
              Auto-Design
            </Button>
            <Button
              type="button"
              variant="outline"
              data-testid="room-size-done"
              className="h-9 w-full"
              disabled={!widthOk || !depthOk || !wallsOk}
              onClick={() => apply()}
            >
              I'll design it myself
            </Button>
            {!autoDesign.enabled && autoDesign.note ? <p className="text-xs leading-4 text-amber-800">{autoDesign.note}</p> : null}
          </div>
        ) : (
          <Button
            type="button"
            data-testid="room-size-apply"
            className="h-9 w-full"
            disabled={!widthOk || !depthOk || !wallsOk}
            onClick={() => apply()}
          >
            Apply room size
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
