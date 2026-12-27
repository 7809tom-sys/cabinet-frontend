/**
 * Consume a Flip My Kitchen session handoff and map detected walls into
 * Designer room + placed-item objects. Pure helpers only — DesignTool applies
 * the result to React state.
 */

import { applyFlipDesignerRules } from "@/lib/flipDesignerRules";
import {
  APPLIANCES,
  STD,
  makeSinkForCabinet,
  makeUid,
  wallPlacementAt,
  wallRunCornerPlacement,
  wallRunFrame,
  type PlacedCabinet,
  type RoomData,
  type SinkFixture,
  type WallOpening,
  type WallSide,
} from "@/lib/design";
import { applyFlipCornerRule, flipCornerClass, flipCornerCode } from "@/lib/flipCornerBase";
import type { AutoDesignInputs } from "@/lib/autoDesignAutoBuild";
import { emptyAutoDesignIntake } from "@/lib/autoDesignFifteenRules";
import {
  FLIP_ADA_BASE_HEIGHT_IN,
  FLIP_ADA_NOTICE,
  FLIP_DESIGNER_HANDOFF_KEY,
  FLIP_STANDARD_BASE_HEIGHT_IN,
  type FlipDesignerHandoffPayload,
  type FlipDesignerMode,
  type FlipDesignerWallPayload,
  type FlipLayoutItem,
  type FlipRoomType,
  dropStaleClampedEdgeDoorways,
} from "@/lib/flipPhase3Quote";
import { normalizeFlipWallKind } from "@shared/flipMyKitchen";

export const FLIP_PLACED_REASON = "flip-my-kitchen";

export type FlipDesignCorrection = { wall: string; message: string };

export type FlipDesignerConsumedHandoff = {
  /** What the design rules changed, in plain words. */
  corrections: FlipDesignCorrection[];
  /** The walls as the designer receives them, after the design rules. */
  walls: FlipDesignerHandoffPayload["walls"];
  payload: FlipDesignerHandoffPayload;
  room: RoomData;
  roomType: FlipRoomType;
  placed: PlacedCabinet[];
  openings: WallOpening[];
  sinks: SinkFixture[];
  isAda: boolean;
  mode: FlipDesignerMode;
  adaNotice: string | null;
};

const WALL_KIND_TO_SIDE: Record<string, WallSide> = {
  back: "top",
  front: "bottom",
  left: "left",
  right: "right",
};

/** Designer sides in the same walk order as a rectangular Flip kitchen. */
const FLIP_DESIGNER_KIND_ORDER = ["back", "right", "front", "left"] as const;
const FLIP_DESIGNER_SIDE_ORDER: WallSide[] = FLIP_DESIGNER_KIND_ORDER.map(
  (kind) => WALL_KIND_TO_SIDE[kind]!,
);

const PLACEABLE_KINDS = new Set([
  "base_cabinet",
  "wall_cabinet",
  "tall_cabinet",
  "base_filler",
  "wall_filler",
  "end_panel",
  "refrigerator",
  "range",
  "microwave",
  "hood",
  "dishwasher",
  "sink",
]);

function finitePositive(value: unknown): number | null {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : null;
}

function finiteNumber(value: unknown): number | null {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function parseFlipDesignerHandoff(raw: string | null | undefined): FlipDesignerHandoffPayload | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<FlipDesignerHandoffPayload>;
    if (parsed.source !== "flip-my-kitchen") return null;
    if (!parsed.room || !Number.isFinite(parsed.room.width) || !Number.isFinite(parsed.room.depth)) return null;
    if (parsed.roomType !== "kitchen" && parsed.roomType !== "bathroom") return null;
    if (parsed.mode !== "reface" && parsed.mode !== "new_construction") return null;
    return {
      version: 1,
      source: "flip-my-kitchen",
      projectId: typeof parsed.projectId === "number" ? parsed.projectId : null,
      isAda: parsed.isAda === true,
      mode: parsed.mode,
      roomType: parsed.roomType,
      adaNotice: parsed.isAda === true ? FLIP_ADA_NOTICE : null,
      baseHeightIn: parsed.isAda === true ? FLIP_ADA_BASE_HEIGHT_IN : FLIP_STANDARD_BASE_HEIGHT_IN,
      counterHeightIn: parsed.isAda === true ? 34 : 36,
      walls: Array.isArray(parsed.walls) ? parsed.walls : [],
      room: {
        width: parsed.room.width,
        depth: parsed.room.depth,
        ceilingHeight: finitePositive(parsed.room.ceilingHeight) ?? 96,
      },
      layoutPresetId: typeof parsed.layoutPresetId === "string" ? parsed.layoutPresetId : "flip-my-kitchen",
    };
  } catch {
    return null;
  }
}

export function consumeFlipDesignerHandoff(
  storage: Pick<Storage, "getItem" | "removeItem"> | null | undefined = typeof sessionStorage === "undefined" ? null : sessionStorage,
): FlipDesignerHandoffPayload | null {
  if (!storage) return null;
  const raw = storage.getItem(FLIP_DESIGNER_HANDOFF_KEY);
  storage.removeItem(FLIP_DESIGNER_HANDOFF_KEY);
  return parseFlipDesignerHandoff(raw);
}

export function flipWallSide(kind: string | null | undefined): WallSide | null {
  if (!kind) return null;
  return WALL_KIND_TO_SIDE[kind] ?? null;
}

function resolvedHandoffWallKind(wall: Pick<FlipDesignerWallPayload, "kind" | "label">): string {
  return normalizeFlipWallKind(wall.kind, wall.label);
}

function wallIsActiveForHandoff(wall: FlipDesignerWallPayload): boolean {
  if ((wall.items?.length ?? 0) > 0) return true;
  return finitePositive(wall.lengthIn) != null;
}

/**
 * Map Flip walls onto Designer sides. Explicit back/right/front/left kinds keep
 * their current sides. Neutral `kind: "other"` walls take unused sides in
 * back → right → front → left order, starting with the first active wall.
 */
export function assignFlipHandoffWallSides(
  walls: readonly FlipDesignerWallPayload[],
): Map<number, WallSide> {
  const assigned = new Map<number, WallSide>();
  const usedSides = new Set<WallSide>();

  for (const wall of walls) {
    const kind = resolvedHandoffWallKind(wall);
    const side = flipWallSide(kind);
    if (!side || usedSides.has(side)) continue;
    assigned.set(wall.id, side);
    usedSides.add(side);
  }

  const unusedSides = FLIP_DESIGNER_SIDE_ORDER.filter((side) => !usedSides.has(side));
  const otherWalls = walls.filter((wall) => {
    if (assigned.has(wall.id)) return false;
    const kind = resolvedHandoffWallKind(wall);
    return kind !== "island" && kind !== "peninsula" && flipWallSide(kind) == null;
  });
  const orderedOtherWalls = [
    ...otherWalls.filter(wallIsActiveForHandoff),
    ...otherWalls.filter((wall) => !wallIsActiveForHandoff(wall)),
  ];

  for (const wall of orderedOtherWalls) {
    const side = unusedSides.shift();
    if (!side) break;
    assigned.set(wall.id, side);
  }

  return assigned;
}

export function flipAlongOffset(input: {
  side: WallSide;
  wallLengthIn: number;
  leftIn: number;
  widthIn: number;
}): number {
  const wall = Math.max(0, input.wallLengthIn);
  const width = Math.max(0, input.widthIn);
  const left = Math.max(0, input.leftIn);
  const mirrored = input.side === "bottom" || input.side === "left";
  const along = mirrored ? wall - left - width : left;
  return Math.max(0, Math.min(Math.max(0, wall - width), along));
}

function defaultWidth(kind: string): number {
  if (kind === "wall_cabinet" || kind === "hood" || kind === "microwave" || kind === "range") return 30;
  if (kind === "refrigerator" || kind === "sink") return kind === "sink" ? 33 : 36;
  if (kind === "dishwasher") return 24;
  if (kind === "end_panel") return 0.75;
  if (kind === "base_filler" || kind === "wall_filler") return 3;
  if (kind === "tall_cabinet") return 24;
  return 24;
}

function defaultHeight(kind: string, isAda: boolean): number {
  if (kind === "base_cabinet" || kind === "base_filler" || kind === "dishwasher") {
    return isAda ? FLIP_ADA_BASE_HEIGHT_IN : FLIP_STANDARD_BASE_HEIGHT_IN;
  }
  if (kind === "wall_cabinet" || kind === "wall_filler") return STD.WALL_HEIGHT;
  if (kind === "tall_cabinet" || kind === "end_panel") return STD.TALL_HEIGHT;
  if (kind === "refrigerator") return 70;
  if (kind === "range") return 36;
  if (kind === "microwave") return 16;
  if (kind === "hood") return 18;
  if (kind === "sink") return 6;
  return isAda ? FLIP_ADA_BASE_HEIGHT_IN : FLIP_STANDARD_BASE_HEIGHT_IN;
}

function defaultDepth(kind: string): number {
  if (kind === "wall_cabinet" || kind === "wall_filler") return STD.WALL_DEPTH;
  if (kind === "refrigerator") return 30;
  if (kind === "range") return 25;
  if (kind === "microwave") return 15;
  if (kind === "hood") return 18;
  if (kind === "sink") return 22;
  if (kind === "dishwasher") return 24;
  if (kind === "tall_cabinet" || kind === "end_panel") return STD.TALL_DEPTH;
  return STD.BASE_DEPTH;
}

function applianceCode(kind: string, width: number): string | null {
  if (kind === "refrigerator") return width >= 40 ? "FRIDGE-42" : width <= 31 ? "FRIDGE-30" : "FRIDGE-36";
  if (kind === "range") return "RANGE-30";
  if (kind === "dishwasher") return "DW-24";
  if (kind === "microwave") return "MW-30";
  if (kind === "hood") return width >= 34 ? "HOOD-36" : "HOOD-30";
  if (kind === "sink") return "SINK-33";
  return null;
}

function cabinetCode(kind: string, width: number): string {
  const rounded = Math.max(9, Math.round(width));
  if (kind === "wall_cabinet") return `W${rounded}`;
  if (kind === "tall_cabinet") return `T${rounded}`;
  if (kind === "base_filler") return `BF${rounded}`;
  if (kind === "wall_filler") return `WF${rounded}`;
  if (kind === "end_panel") return `EP${rounded}`;
  return `B${rounded}`;
}

function placementFor(kind: string): PlacedCabinet["placement"] {
  if (kind === "wall_cabinet" || kind === "wall_filler" || kind === "hood" || kind === "microwave") return kind === "hood" || kind === "microwave" ? "appliance" : "wall";
  if (kind === "tall_cabinet" || kind === "end_panel") return kind === "end_panel" ? "tall" : "tall";
  if (kind === "refrigerator" || kind === "range" || kind === "dishwasher" || kind === "sink") return "appliance";
  return "base";
}

function mountBottomFor(kind: string, item: FlipLayoutItem, isAda: boolean): number | null {
  const detected = finiteNumber(item.bottomIn);
  if (detected != null && detected >= 0) return detected;
  if (kind === "wall_cabinet" || kind === "wall_filler") return STD.WALL_MOUNT_BOTTOM;
  if (kind === "microwave") return 54;
  if (kind === "hood") return 66;
  if (kind === "sink") return isAda ? 28 : 30;
  return null;
}

function applianceRoleFor(kind: string): PlacedCabinet["applianceRole"] {
  if (kind === "dishwasher") return "base-height";
  if (kind === "sink") return "countertop-opening";
  if (kind === "range" || kind === "refrigerator") return "freestanding";
  return null;
}

const HAIRLINE_OVERLAP_MAX_IN = 0.5;
const FLIP_BASE_ROW_KINDS = new Set([
  "base_cabinet",
  "tall_cabinet",
  "base_filler",
  "end_panel",
  "refrigerator",
  "range",
  "dishwasher",
]);

/**
 * The designer refuses an item that overlaps its neighbour by even 1/16 in.
 * Slide items past hairline overlaps so rounding never deletes a cabinet.
 */
function healHairlineOverlaps(items: readonly FlipLayoutItem[]): FlipLayoutItem[] {
  const healed = items.map((item) => ({ ...item }));
  const heal = (row: FlipLayoutItem[]) => {
    row.sort((a, b) => Number(a.leftIn) - Number(b.leftIn));
    for (let index = 1; index < row.length; index += 1) {
      const end = Number(row[index - 1]!.leftIn) + Number(row[index - 1]!.widthIn);
      const overlap = end - Number(row[index]!.leftIn);
      if (overlap > 0.0005 && overlap <= HAIRLINE_OVERLAP_MAX_IN) row[index]!.leftIn = Math.round(end * 1000) / 1000;
    }
  };
  const sized = healed.filter((item) => typeof item.leftIn === "number" && finitePositive(item.widthIn) != null);
  heal(sized.filter((item) => FLIP_BASE_ROW_KINDS.has(String(item.kind))));
  heal(sized.filter((item) => item.kind === "wall_cabinet" || item.kind === "wall_filler"));
  return healed;
}

export function mapFlipHandoffToDesigner(payload: FlipDesignerHandoffPayload): FlipDesignerConsumedHandoff {
  const room: RoomData = {
    width: payload.room.width,
    depth: payload.room.depth,
    ceilingHeight: payload.room.ceilingHeight,
  };
  const placed: PlacedCabinet[] = [];
  const openings: WallOpening[] = [];
  const sinks: SinkFixture[] = [];
  const isAda = payload.isAda === true;
  const wallSides = assignFlipHandoffWallSides(payload.walls);

  const corrections: FlipDesignCorrection[] = [];
  const cornerWalls = payload.walls.flatMap((wall) => {
    const side = wallSides.get(wall.id) ?? flipWallSide(wall.kind);
    if (!side) return [];
    const lengthIn = finitePositive(wall.lengthIn) ?? (side === "top" || side === "bottom" ? room.width : room.depth);
    return [{ id: wall.id, side, lengthIn, items: dropStaleClampedEdgeDoorways(wall.items ?? [], lengthIn) }];
  });
  // Corners first, then the other design rules, which fit the run around them.
  const corneredItems = new Map(
    applyFlipCornerRule(cornerWalls).map((wall) => {
      const source = payload.walls.find((entry) => entry.id === wall.id)!;
      const note = (message: string) => corrections.push({ wall: source.label, message });
      const before = cornerWalls.find((entry) => entry.id === wall.id)!.items.map((item) => flipCornerClass(item)).filter(Boolean);
      const after = wall.items.map((item) => flipCornerClass(item)).filter(Boolean);
      if (after.length > before.length) note("Put the right corner cabinet in the corner.");
      if (["island", "peninsula"].includes(source.kind)) return [wall.id, wall.items] as const;
      const ruled = applyFlipDesignerRules(wall.items, wall.lengthIn, payload.mode);
      ruled.corrections.forEach(note);
      return [wall.id, ruled.items] as const;
    }),
  );

  for (const wall of payload.walls) {
    const side = wallSides.get(wall.id) ?? flipWallSide(wall.kind);
    if (!side) continue;
    const wallLength = finitePositive(wall.lengthIn) ?? (side === "top" || side === "bottom" ? room.width : room.depth);
    let cursor = 0;
    // Already-saved detections can still carry a partial edge doorway that was
    // clamped inward over the cabinets, so drop it here too.
    const wallItems = healHairlineOverlaps(corneredItems.get(wall.id) ?? []);
    // Tier 1: a cabinet or appliance is never placed across a door opening.
    const doorSpans: Array<{ start: number; width: number }> = [];
    {
      let doorCursor = 0;
      for (const item of wallItems) {
        const kind = String(item.kind ?? "");
        const width = finitePositive(item.widthIn) ?? defaultWidth(kind);
        const left = finiteNumber(item.leftIn) ?? doorCursor;
        doorCursor = left + width;
        if (kind === "door_opening") doorSpans.push({ start: left, width });
      }
    }
    const overlapsDoor = (start: number, width: number) =>
      doorSpans.some((door) => start < door.start + door.width - 0.01 && door.start < start + width - 0.01);
    for (const item of wallItems) {
      const kind = String(item.kind ?? "");
      const width = finitePositive(item.widthIn) ?? defaultWidth(kind);
      const detectedLeft = finiteNumber(item.leftIn);
      const left = detectedLeft ?? cursor;
      cursor = left + width;
      const along = flipAlongOffset({ side, wallLengthIn: wallLength, leftIn: left, widthIn: width });

      if (kind === "door_opening" || kind === "window") {
        const height = finitePositive(item.heightIn) ?? (kind === "window" ? 48 : 80);
        const sill = kind === "window" ? Math.max(0, finiteNumber(item.bottomIn) ?? 36) : 0;
        openings.push({
          uid: makeUid(),
          kind: kind === "window" ? "window" : "door",
          label: (item.label ?? "").trim() || (kind === "window" ? "Window" : "Door"),
          side,
          offset: along,
          width,
          height,
          sill,
        });
        continue;
      }

      if (!PLACEABLE_KINDS.has(kind)) continue;
      if (overlapsDoor(left, width)) continue;

      const height =
        kind === "base_cabinet" || kind === "base_filler" || kind === "dishwasher"
          ? isAda
            ? FLIP_ADA_BASE_HEIGHT_IN
            : FLIP_STANDARD_BASE_HEIGHT_IN
          : finitePositive(item.heightIn) ?? defaultHeight(kind, isAda);
      const depth = defaultDepth(kind);
      const spot = wallPlacementAt(along, width, depth, side, room);
      const appliance = applianceCode(kind, width);
      const applianceDef = appliance ? APPLIANCES.find((entry) => entry.masterCode === appliance) : null;
      const cornerKind = flipCornerClass(item);
      const placedItem: PlacedCabinet = {
        uid: makeUid(),
        cabinetId: 0,
        masterCode: appliance ?? (cornerKind ? flipCornerCode(cornerKind, width) : cabinetCode(kind, width)),
        description: (item.label ?? "").trim() || applianceDef?.description || `${kind.replace(/_/g, " ")} ${width}"`,
        category: appliance ? "Appliance" : kind.includes("filler") ? "Filler" : kind === "end_panel" ? "Panel" : "Cabinet",
        subCategory: null,
        placement: placementFor(kind),
        x: spot.x,
        y: spot.y,
        width,
        depth,
        height,
        rotation: spot.rotation,
        wallId: spot.wallId ?? side,
        wallOffset: spot.wallOffset ?? along,
        numberOfDoors: kind.includes("cabinet") ? (width >= 24 ? 2 : 1) : 0,
        numberOfDrawers: 0,
        autoPlacedReason: FLIP_PLACED_REASON,
        catalogImageUrl: applianceDef?.catalogImageUrl ?? null,
        ...(mountBottomFor(kind, item, isAda) != null ? { mountBottom: mountBottomFor(kind, item, isAda) } : {}),
        // A measured upper height is real. Without this flag the designer re-hangs
        // the cabinet at the standard line and lifts a hutch off its counter.
        ...(kind === "wall_cabinet" &&
        finiteNumber(item.bottomIn) != null &&
        item.bottomIn != null &&
        Math.abs(Number(item.bottomIn) - STD.WALL_MOUNT_BOTTOM) > 0.5
          ? { mountBottomAdjusted: true }
          : {}),
        ...(applianceRoleFor(kind) ? { applianceRole: applianceRoleFor(kind) } : {}),
      };
      if (cornerKind && cornerKind !== "blind-corner") {
        // An easy reach or lazy Susan is a square L body seated in the room corner.
        const runLength = side === "top" || side === "bottom" ? room.width : room.depth;
        const at = along <= 3 ? "start" : along + width >= runLength - 3 ? "end" : null;
        const frame = at ? wallRunFrame(side, room) : null;
        const body = { ...placedItem, depth: width };
        const seat = at && frame ? wallRunCornerPlacement(body, frame, at, room) : null;
        if (seat) Object.assign(placedItem, seat, { depth: width, cornerType: cornerKind });
      }
      placed.push(placedItem);
      if (kind === "sink") {
        sinks.push(makeSinkForCabinet("single", placedItem, room, { width, depth: Math.min(depth, 22) }));
      }
    }
  }

  return {
    payload,
    corrections,
    walls: payload.walls.map((wall) => ({ ...wall, items: corneredItems.get(wall.id) ?? wall.items })),
    room,
    roomType: payload.roomType,
    placed,
    openings,
    sinks,
    isAda,
    mode: payload.mode,
    adaNotice: isAda ? FLIP_ADA_NOTICE : null,
  };
}

export function applyFlipHandoffToAutoDesignInput(
  input: AutoDesignInputs,
  handoff: Pick<FlipDesignerConsumedHandoff, "isAda" | "mode"> | null | undefined,
): AutoDesignInputs & { isAda?: boolean; flipMode?: FlipDesignerMode } {
  if (!handoff) return input;
  const intake = {
    ...(input.intake ?? emptyAutoDesignIntake()),
    construction:
      handoff.mode === "new_construction"
        ? "new"
        : input.intake?.construction ?? (handoff.mode === "reface" ? "old" : input.intake?.construction ?? null),
  };
  return {
    ...input,
    intake,
    isAda: handoff.isAda === true,
    flipMode: handoff.mode,
  };
}

export function flipImportedPlacements(items: readonly PlacedCabinet[]): PlacedCabinet[] {
  return items.filter((item) => item.autoPlacedReason === FLIP_PLACED_REASON);
}
