/**
 * Refrigerator enclosure plan (Tom, Nov 29 2026).
 *
 * Confirmed spec, in the order the pieces sit:
 *  - The appliance does not move. The opening is the refrigerator's own width
 *    plus 1 in of clearance (1/2 in per side), so the panel and the refrigerator
 *    never touch and neither is damaged in use.
 *  - INSIDE the enclosure: a 1/2 in filler on the side that meets a wall, and a
 *    tall filler on that wall side. Fillers are inside; they are not an outside
 *    trim.
 *  - OUTSIDE: the end panel(s), on the open side(s). A wall side gets the tall
 *    filler instead of a panel.
 *  - OUTSIDE, at the run: a 1 in filler between the base cabinets and the wall so
 *    the base run's door can swing open past the wall.
 *
 * Pure inches, no three.js: the bay builder, the Designer and the takeoff read
 * the same numbers.
 */

/** Clearance split either side of the appliance: the opening is 1 in wider. */
export const REFRIGERATOR_EXTRA_OPENING_IN = 1;
/** Filler inside the enclosure, between the appliance and the board beside it. */
export const REFRIGERATOR_INSIDE_FILLER_IN = 0.5;
/** Filler outside the run, between the base cabinets and a wall, so the door opens. */
export const REFRIGERATOR_RUN_END_FILLER_IN = 1;

export type RefrigeratorPanelChoice = "left" | "right" | "both" | "none";
export type RefrigeratorSide = "left" | "right";

export type RefrigeratorEnclosurePlan = {
  /** Refrigerator width plus the 1 in clearance: the opening the enclosure frames. */
  openingIn: number;
  /** End panels, outside the enclosure, on the open sides only. */
  panelSides: RefrigeratorSide[];
  /** The side that meets a wall, if any: tall filler there, inside, no panel. */
  wallSide: RefrigeratorSide | null;
  /** Inside fillers: 1/2 in on the panel/wall side of the opening. */
  insideFillers: Array<{ side: RefrigeratorSide; widthIn: number }>;
  /** 1 in filler between the base run and the wall, when the run ends at a wall. */
  runEndFillerIn: number;
  notes: string[];
};

/**
 * Plan the enclosure for one refrigerator. `panelChoice` is the Designer's own
 * option; a wall side always converts to the tall filler, whatever was asked for
 * on that side.
 */
export function planRefrigeratorEnclosure(input: {
  fridgeWidthIn: number;
  /** The wall the bay's side sits against, if any. */
  wallSide?: RefrigeratorSide | null;
  panelChoice?: RefrigeratorPanelChoice;
  /** True when the base run ends at a wall and needs the 1 in door filler. */
  runEndsAtWall?: boolean;
}): RefrigeratorEnclosurePlan {
  const width = Math.max(0, Number(input.fridgeWidthIn) || 0);
  const wallSide = input.wallSide === "left" || input.wallSide === "right" ? input.wallSide : null;
  const requested = input.panelChoice ?? "both";
  const openingIn = Math.round((width + REFRIGERATOR_EXTRA_OPENING_IN) * 8) / 8;

  const openSides: RefrigeratorSide[] = wallSide === "left"
    ? ["right"]
    : wallSide === "right"
      ? ["left"]
      : requested === "both"
        ? ["left", "right"]
        : requested === "left"
          ? ["left"]
          : requested === "right"
            ? ["right"]
            : [];
  const panelSides = openSides.filter((side) => side !== wallSide);

  const fillerSides: RefrigeratorSide[] = wallSide ? [wallSide] : openSides;
  const insideFillers = fillerSides.map((side) => ({ side, widthIn: REFRIGERATOR_INSIDE_FILLER_IN }));

  const notes = [
    `Refrigerator enclosure: ${Math.round(openingIn)} in opening (the ${Math.round(width)} in appliance plus ${REFRIGERATOR_EXTRA_OPENING_IN} in of clearance), so the panel and the refrigerator never touch.`,
    panelSides.length ? `End panel${panelSides.length > 1 ? "s" : ""} outside, on the ${panelSides.join(" and ")} side.` : "No end panel requested.",
    wallSide ? `Wall on the ${wallSide}: tall filler inside on that side, no panel there.` : "No wall on either side: fillers inside, panels outside on both sides.",
    `Inside filler ${REFRIGERATOR_INSIDE_FILLER_IN} in ${wallSide ? `on the ${wallSide}` : `on the ${fillerSides.join(" and ")}`}.`,
    input.runEndsAtWall
      ? `${REFRIGERATOR_RUN_END_FILLER_IN} in filler between the base run and the wall, outside, so the door opens.`
      : "The base run does not end at a wall, so no door filler is added outside.",
  ];

  return {
    openingIn,
    panelSides,
    wallSide,
    insideFillers,
    runEndFillerIn: input.runEndsAtWall ? REFRIGERATOR_RUN_END_FILLER_IN : 0,
    notes,
  };
}
