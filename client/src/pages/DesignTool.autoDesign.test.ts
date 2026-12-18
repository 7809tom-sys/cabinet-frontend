import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const pageSource = readFileSync(resolve(process.cwd(), "client/src/pages/DesignTool.tsx"), "utf8");
const layoutSource = readFileSync(resolve(process.cwd(), "client/src/lib/autoDesignLayout.ts"), "utf8");
const anchorSource = readFileSync(resolve(process.cwd(), "client/src/lib/autoDesignRefrigeratorAnchor.ts"), "utf8");
const dialogSource = readFileSync(resolve(process.cwd(), "client/src/components/design/AutoDesignDialog.tsx"), "utf8");
const availabilitySource = readFileSync(resolve(process.cwd(), "client/src/lib/autoDesignAvailability.ts"), "utf8");

describe("public Auto-Design Designer wiring", () => {
  it("exposes the action to everyone in a kitchen and disables it on a non-empty plan", () => {
    // The audience gate is gone: any visitor, signed in or not, on the public
    // Designer or a storefront, gets Auto-Design. Only the kitchen room gate
    // remains, because the build asks for kitchen appliances.
    expect(pageSource).not.toContain("autoDesignAudienceAllowed");
    expect(pageSource).toContain('const autoDesignAvailable = roomType === "kitchen";');
    // Nothing may reintroduce an admin/affiliate condition on the feature.
    expect(pageSource).not.toContain("isAdmin || Boolean(affiliateSlug)");
    expect(pageSource).not.toContain("Auto-Design layout is available in affiliate Designers and for Old Guys Cabinetry admins.");
    // The old toolbar buttons are gone: Auto-Design opens from the Kitchen section
    // of the "Start with a room layout" popup, on the same shared control.
    expect(pageSource).not.toContain('data-testid="admin-auto-design-auto-build"');
    expect(pageSource).toContain("<RoomLayoutPopupPicker");
    expect(pageSource).toContain("enabled: autoDesignControl.enabled");
    expect(pageSource).toContain("buildAutoDesignLayout");
    expect(pageSource).toContain("runAutoDesignLayout");
  });

  it("keeps one Auto-Design trigger at the left end of the toolbar, left of the view switch", () => {
    const toolbar = pageSource.indexOf('data-testid="designer-toolbar"');
    const button = pageSource.indexOf('data-testid="toolbar-auto-design-auto-build"', toolbar);
    const viewSwitch = pageSource.indexOf('data-testid="primary-floor-plan-3d-switch"', toolbar);
    expect(toolbar).toBeGreaterThan(-1);
    expect(button).toBeGreaterThan(toolbar);
    expect(viewSwitch).toBeGreaterThan(button);
    // Kitchen only, on the one shared gate every other Auto-Design surface uses.
    const gate = pageSource.lastIndexOf("{autoDesignAvailable && (", button);
    expect(gate).toBeGreaterThan(-1);
    expect(button - gate).toBeLessThan(200);
    const control = pageSource.slice(button, button + 700);
    expect(control).toContain("onClick={openAutoDesign}");
    expect(control).toContain("disabled={!autoDesignControl.enabled}");
    expect(control).toContain("title={autoDesignControl.title}");
    expect(control).toContain('aria-label="Auto-Design"');
  });

  it("keeps the empty-plan rule as the only way to gray it out", () => {
    expect(availabilitySource).toContain("export function autoDesignControlState(input: {");
    expect(availabilitySource).toContain("if (!input.audienceAllowed) {");
    expect(availabilitySource).toContain('AUTO_DESIGN_EMPTY_PLAN_NOTE = "Needs an empty plan"');
    // A refrigerator is a fixed anchor, never a reason to disable the control.
    expect(availabilitySource).not.toMatch(/isn't available with a refrigerator/i);
    expect(availabilitySource).toContain("AUTO_DESIGN_REFRIGERATOR_ANCHOR_NOTE");
    expect(pageSource).toContain("refrigeratorAnchor: layoutHasRefrigerator,");
    // The page hands the shared control a room-only availability flag, so the
    // audience branch in the helper is always satisfied in the Designer.
    expect(pageSource).toContain("audienceAllowed: autoDesignAvailable,");
  });

  it("treats a placed refrigerator as a fixed anchor instead of refusing to build", () => {
    // The old refusal is gone from the build path.
    expect(pageSource).not.toMatch(/return fail\(AUTO_DESIGN_REFRIGERATOR_NOTE\)/);
    // The build reads the refrigerator off the plan and hands it to the layout.
    expect(pageSource).toContain("anchoredRefrigeratorOf(preExistingPlacements)");
    expect(pageSource).toContain("anchoredRefrigerator,");
    expect(layoutSource).toContain("anchoredRefrigerator?: PlacedCabinet | null");
    expect(layoutSource).toContain("buildAnchoredRefrigeratorBay({");
    expect(anchorSource).toContain("export function buildAnchoredRefrigeratorBay(");
    // Its floor space is reserved and nothing is allowed to move it.
    expect(anchorSource).toContain("refrigeratorFloorReservation");
    // Rule 2 (Nov 13 2026): utilities the customer says cannot move are fixed alongside the anchored refrigerator.
    expect(layoutSource).toContain("const fixedAnchorUids = Array.from(new Set([...anchoredUids, ...lockedUids]));");
    expect(layoutSource).toContain("fixedUids: fixedAnchorUids,");
    expect(layoutSource).toContain("fixedRefrigeratorUids: anchoredUids,");
    expect(layoutSource).toContain("immovableApplianceUids: anchoredUids,");
  });

  it("requires the four measured anchors and explicit layout controls in the popup", () => {
    expect(dialogSource).toContain("layoutType");
    expect(dialogSource).toContain("originCorner");
    expect(dialogSource).toContain("runDirection");
    expect(dialogSource).toContain("sink");
    expect(dialogSource).toContain("stove");
    expect(dialogSource).toContain("dishwasher");
    expect(dialogSource).toContain("refrigerator");
    expect(dialogSource).toContain('data-testid="auto-design-build-submit"');
  });

  it("makes the wall choice and its measurement datum explicit for every appliance row", () => {
    expect(dialogSource).toContain("Place on wall");
    expect(dialogSource).toContain("Center from selected wall start (in.)");
    expect(dialogSource).toContain("Choose from up to six real room walls for each appliance");
    expect(dialogSource).toContain("Sink base — place on wall");
    expect(dialogSource).toContain("Refrigerator — place on wall");
    expect(dialogSource).not.toContain("RUN / X");
    expect(dialogSource).not.toContain("DEPTH / Y");
  });

  it("shows the same colored Wall 1–6 map on the Floor Plan only while Auto-Design setup is open", () => {
    expect(pageSource).toContain("buildAutoDesignWallGuides");
    expect(pageSource).toContain("autoDesignWallGuides");
    expect(pageSource).toContain("onWallGuideChange");
    expect(pageSource).toContain("setViewMode(\"plan\")");
  });

  it("keeps the six-wall sample room inside the admin-only empty-plan Auto-Design workflow", () => {
    expect(pageSource).toContain("makeAutoDesignSixWallTrainingRoom");
    expect(pageSource).toContain("loadAutoDesignSixWallTrainingRoom");
    expect(pageSource).toContain("onLoadSixWallTrainingRoom={isAdmin ? loadAutoDesignSixWallTrainingRoom : undefined}");
    expect(pageSource).toContain("The six-wall training room is available only to an unlocked admin kitchen Designer.");
    expect(pageSource).toContain("A training room can only be loaded into an empty Designer");
    expect(dialogSource).toContain("auto-design-load-six-wall-training-room");
  });

  it("keeps the sink-base workflow required but allows an explicitly omitted range, dishwasher, or refrigerator without forcing a palette or refrigerator bay", () => {
    expect(dialogSource).toContain("Do not add Range / stove");
    expect(dialogSource).toContain("Do not add Dishwasher");
    expect(dialogSource).toContain("Do not add Refrigerator");
    expect(layoutSource).toContain('const refrigeratorRequested = plan.plan.anchors.some((anchor) => anchor.kind === "refrigerator")');
    // The measured bay still needs its source-priced parts; a refrigerator that
    // is already on the plan is a fixed anchor and needs no palette row.
    expect(layoutSource).toContain("if (refrigeratorRequested && !anchoredRefrigerator && (!args.refrigeratorCaps.length || !args.refrigeratorEndPanels.length))");
    expect(layoutSource).toContain("if (refrigerator && anchoredRefrigerator) {");
    expect(layoutSource).toContain("} else if (refrigerator) {");
  });

  it("offers a left or right sink-adjacent dishwasher choice when no exact center is entered", () => {
    expect(dialogSource).toContain("Dishwasher side");
    expect(dialogSource).toContain("Left of sink");
    expect(dialogSource).toContain("Right of sink");
    expect(dialogSource).toContain("No dishwasher");
    expect(dialogSource).toContain("dishwasherSide");
    // The desktop toolbar copy is gone; the dialog (and the phone top actions) keep it.
    expect(pageSource).toContain("onDishwasherSideChange={setDishwasherSidePreference}");
    expect(pageSource).toContain("dishwasherSide: dishwasherSidePreference");
    expect(dialogSource).toContain("Optional exact dishwasher center");
  });

  it("collects a selected sink base and documents the selected refrigerator enclosure instead of using generic floor appliances", () => {
    expect(dialogSource).toContain("Sink base size");
    expect(dialogSource).toContain("SB{width}");
    expect(dialogSource).toContain("{refrigeratorWidth}″ refrigerator");
    expect(dialogSource).toContain("Two source-priced side panels");
    expect(dialogSource).toContain("Matching source-priced {refrigeratorWidth}″ cabinet above");
    expect(layoutSource).toContain("No source-priced SB${sinkBaseWidth} sink base");
    // The basin is seated centered on its own sink base with the approved 2"–2½"
    // front setback; the measured (neutral) basin comes from the same geometry.
    expect(layoutSource).toContain("makeSinkForCabinet(defaultSinkType, sinkBase, room");
    expect(layoutSource).toContain("frontSetbackIn: setbackIn");
    expect(layoutSource).toContain("buildMandatoryAutoDesignRefrigeratorBay");
  });

  it("collects the requested 30, 36, or 42 inch wall-cabinet height and keeps submit failures visible", () => {
    expect(dialogSource).toContain("Wall-cabinet height");
    expect(dialogSource).toContain("([30, 36, 42] as const)");
    expect(dialogSource).toContain("height}″ wall cabinets");
    expect(dialogSource).toContain("30″, 36″, or 42″");
    expect(dialogSource).toContain("wallCabinetHeightIn");
    expect(dialogSource).toContain('data-testid="auto-design-build-error"');
  });

  it("resolves the selected SB width only to a straight sink base and never fills a wall gap with a corner SKU", () => {
    expect(layoutSource).toContain("const straightBaseCatalog = autoBuildStraightBaseCatalog(pool);");
    // The sink base is chosen by the shared picker: REGULAR by default (never the farmhouse apron-front base,
    // a vanity or a corner sink box) and farmhouse only on an explicit request.
    expect(layoutSource).toContain("pickAutoDesignSinkBase(pool, sinkBaseWidth, sinkBaseKind)");
    expect(layoutSource).toContain('input.sinkBaseKind ?? "regular"');
    // The largest-first fill now runs through the range-aware planner (which calls autoFillSpan with the same strategy and
    // the same straight-base catalog) so a range always gets a 15-inch-or-wider cabinet on each side.
    expect(pageSource).toContain("planAutoDesignBaseSegment({");
    expect(pageSource).toContain("catalog: stage.straightBaseCatalog");
    expect(pageSource).not.toContain('autoFillSpan(segment.length, "kitchen", pool)');
  });

  it("uses the existing wall and collision engines for selected-wall fill, never a hard-coded bottom-wall run", () => {
    expect(pageSource).toContain("freeSegmentsOnWall(");
    expect(pageSource).toContain("wallPlacementAt(along, width, depth, wallId, room)");
    expect(pageSource).toContain("appendCollisionFreePlacements(working, [candidate], room)");
    expect(pageSource).toContain("subtractAnchorRunReservations");
    expect(pageSource).toContain("refrigeratorReservation.start");
    expect(pageSource).toContain("refrigeratorReservation.end");
    expect(pageSource).not.toContain("y: room.depth - STD.BASE_DEPTH");
  });

  it("seats the measured appliances, then places catalog corners automatically before filling the remaining runs", () => {
    expect(pageSource).toContain("seatAutoDesignCornerFromCatalog");
    expect(layoutSource).toContain("autoDesignCornerSlots(input.layoutType, {");
    expect(layoutSource).toContain("wallIds: selectedWalls, room, originCorner: input.originCorner, runDirection: input.runDirection");
    expect(pageSource).toContain("finishAutoDesignLayoutRef.current");
    expect(pageSource).toContain("completeAutoDesignLayout");
    // The corner CHOICE is the homeowner's (type, then size), so the chooser must
    // be rendered. PR #114 removed it once; this pins it back in place.
    expect(pageSource).toContain("<AutoDesignCornerDialog");
    expect(pageSource).toContain("autoDesignRunWallIds");
  });

  it("runs aligned source-priced wall cabinets only after required corners and regular base runs", () => {
    const completion = pageSource.slice(pageSource.indexOf("const completeAutoDesignLayout"), pageSource.indexOf("finishAutoDesignLayoutRef.current = completeAutoDesignLayout"));
    const corners = completion.indexOf("for (const slot of stage.slots)");
    const bases = completion.indexOf("planAutoDesignBaseSegment({");
    const seams = completion.indexOf("fillAutoDesignLowerSeams({");
    const walls = completion.indexOf("buildAutoDesignWallCabinets({");
    const commit = completion.indexOf("setPlaced(working)");
    expect(corners).toBeGreaterThanOrEqual(0);
    expect(bases).toBeGreaterThan(corners);
    // Gap-closing filler comes after the base runs and before the wall boxes are matched to the finished lower runs.
    expect(seams).toBeGreaterThan(bases);
    expect(walls).toBeGreaterThan(seams);
    expect(completion).toContain("closeSeams: true");
    expect(commit).toBeGreaterThan(walls);
    expect(completion).toContain("catalog: stage.wallPool");
    expect(completion).toContain("wallCabinetHeightIn: stage.input.wallCabinetHeightIn ?? 30");
    expect(completion).toContain("upperResult.skipped");
  });
});
