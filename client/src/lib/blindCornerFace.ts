import {
  blindCornerDoorSide,
  blindCornerNominalWidth,
  isBlindCorner,
  type PlacedCabinet,
  type RoomData,
} from "./design";
import { isWallBlindCornerCabinet } from "./cabinetGraphics";

/**
 * Full-overlay door widths for a blind corner base, keyed by the nominal run
 * the designer draws. Catalog `openingWidth` is the face opening, not the door,
 * and the live BBC42 row stores 11.50 there, which is neither a 42-inch opening
 * nor a 42-inch door. These widths follow the framed full-overlay charts
 * (Lily Ann / Cabinet Parts): the door is about 2-1/2 inches wider than the
 * opening, and it hangs from the blind panel.
 */
const BASE_FULL_OVERLAY_DOOR_IN: Record<number, number> = {
  33: 8.5,
  36: 11.5,
  39: 14.5,
  42: 17.5,
};

/** Full-overlay door width, in inches, for the blind-corner face the designer draws. */
export function blindCornerDrawnDoorWidthIn(
  cabinet: Pick<PlacedCabinet, "masterCode" | "description" | "width" | "nominalWidth" | "placement" | "openingWidth">,
): number | null {
  if (!isBlindCorner(cabinet.masterCode, cabinet.description ?? undefined)) return null;
  if (isWallBlindCornerCabinet(cabinet) || cabinet.placement === "wall") return null;
  const nominal = Math.round(blindCornerNominalWidth(cabinet));
  const published = BASE_FULL_OVERLAY_DOOR_IN[nominal];
  if (published) return published;
  const opening = Number(cabinet.openingWidth);
  // A stored opening is usable only when it is a plausible face opening for
  // this run. Add the usual full-overlay growth so the drawn door covers it.
  if (Number.isFinite(opening) && opening >= 6 && opening <= nominal * 0.45) {
    return Math.round((opening + 2.5) * 2) / 2;
  }
  return null;
}

/**
 * Door side in plan coordinates. "right" is toward the higher wall offset.
 * A swing the person flipped by hand wins. An automatic swing from the first
 * placement does not: after the cabinet moves to the other end of the wall,
 * the door still has to face the open run.
 */
export function blindCornerPlanDoorSide(
  cabinet: PlacedCabinet,
  room?: RoomData | null,
  placed?: readonly PlacedCabinet[],
): "left" | "right" | null {
  if (!isBlindCorner(cabinet.masterCode, cabinet.description ?? undefined, cabinet.cornerType ?? null)) return null;
  if (cabinet.swingManual && (cabinet.swing === "left" || cabinet.swing === "right")) return cabinet.swing;
  if (room) {
    const physical = blindCornerDoorSide(cabinet, room, placed);
    if (physical) return physical;
  }
  if (cabinet.swing === "left" || cabinet.swing === "right") return cabinet.swing;
  return null;
}

/**
 * Map a plan door side onto the cabinet's local +X face.
 * Local +X follows the plan run on the back and right walls, and reverses on
 * the front and left walls after the room-facing turn.
 */
export function threeDLocalDoorSide(
  planDoorSide: "left" | "right",
  rotationY: number,
): "left" | "right" {
  const localPlusX = { x: Math.cos(rotationY), z: -Math.sin(rotationY) };
  const front = { x: Math.sin(rotationY), z: Math.cos(rotationY) };
  // Increasing wall offset runs +X on the back/front walls and +Z on the side walls.
  const planRight = Math.abs(front.z) >= Math.abs(front.x) ? { x: 1, z: 0 } : { x: 0, z: 1 };
  const aligned = localPlusX.x * planRight.x + localPlusX.z * planRight.z;
  if (aligned >= 0) return planDoorSide;
  return planDoorSide === "left" ? "right" : "left";
}

/** Hinge sits on the stile beside the blind panel, so the pull is on the open edge. */
export function blindCornerHingeSide(doorSide: "left" | "right"): "left" | "right" {
  return doorSide === "right" ? "left" : "right";
}

/**
 * Share of the elevation face used by the door and drawer.
 * Base blinds use the full-overlay door width. Wall blinds keep the previous
 * 60% face until a catalog door width is confirmed.
 */
export function blindCornerElevationDoorPct(
  cabinet: Pick<PlacedCabinet, "masterCode" | "description" | "width" | "nominalWidth" | "placement" | "openingWidth">,
): number {
  const doorIn = blindCornerDrawnDoorWidthIn(cabinet);
  const widthIn = Math.max(1, blindCornerNominalWidth(cabinet));
  if (doorIn == null || !(widthIn > 0)) return 60;
  return Math.max(18, Math.min(50, (doorIn / widthIn) * 100));
}
