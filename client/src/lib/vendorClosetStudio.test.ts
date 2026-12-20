import { describe, expect, it } from "vitest";
import {
  addStudioBay, addStudioBasketPlacement, addStudioBasketReference, addStudioConnectedCorner, addStudioCornerShelf, canStageStudioPart, changeStudioFinish, configureStudioBayCut, createStudioDesign, createStudioReviewDemo, MODE_RECOMMENDATIONS, moveStudioBasketPlacement, moveStudioCornerShelf, moveStudioItem, removeStudioBasketPlacement, removeStudioBasketReference, snapStudioBasketPlacement, studioCornerShelfSku, studioTowerFootprint, updateStudioBasketPlacement,
  restoreStudioDesign, snapStudioPart, STUDIO_FINISHES, studioBayCut, studioBays, studioCollision, studioCornerShelvesForWall, studioPartReferences, studioStockWidth, STUDIO_STOCK_WIDTHS, studioTakeoff, studioWallLength, studioWallOccupancy, studioWidthForWall, studioWidth, switchStudioWall,
  autoBuildStudio, autoBuildStudioDesign, createKidsStudioDesign, kidsAgeBand, kidsGuidance, kidsRodHeightIn, KIDS_UPPER_ROD_IN, MODE_AUTO_BUILD_DEFAULTS, STUDIO_MODES, studioFixedTop, studioPanelHeight, studioTowerFootprint as towerFootprint, type StudioAutoBuildOptions, type StudioWall,
  STUDIO_BASKET_REFERENCE_OPTIONS, STUDIO_BASKET_VISUAL_DEPTH_IN, STUDIO_CORNER_SHELF_NOMINAL_FOOTPRINT_IN, STUDIO_CORNER_SHELF_GEOMETRY_REVISION, STUDIO_ILLUSTRATIVE_SHOE_PITCH_DEG, studioBasketPlacementsForWall, studioBasketReferences, studioBasketSurface, studioCornerMeasuredGap, studioCornerPlanningFootprint, studioFitCapability, studioItemHeight,
  type StudioDesign,
} from "./vendorClosetStudio";
import { CLOZX_PARTS, clozxProduct, clozxPublicReferenceCatalog } from "./clozxCatalog";

describe("isolated vendor Closet Studio", () => {
  it("keeps each wall's towers and parts independent while preserving all walls, one shared corner identity, and legacy drafts", () => {
    const back = createStudioDesign();
    expect(studioBays(back, "back")).toHaveLength(1);
    expect(studioWallOccupancy(back).back).toMatchObject({ filled: true, usedSpanIn: 25.5, bayCount: 1 });
    expect(studioWallOccupancy(back).left).toMatchObject({ filled: false, usedSpanIn: 0, bayCount: 0 });

    const emptyLeft = switchStudioWall(back, "left");
    expect(emptyLeft.wall).toBe("left");
    expect(studioBays(emptyLeft)).toEqual([]);
    const addedLeft = addStudioBay(emptyLeft, 18);
    expect(addedLeft.ok).toBe(true);
    if (!addedLeft.ok) return;
    const leftShelf = snapStudioPart(addedLeft.design, 0, "shelf", 46, "left-shelf");
    expect(leftShelf.ok).toBe(true);
    if (!leftShelf.ok) return;

    const backAgain = switchStudioWall(leftShelf.design, "back");
    expect(studioBays(backAgain)).toHaveLength(1);
    expect(studioBays(backAgain)[0]?.items).toMatchObject([{ id: "shelf-1", wallId: "back" }]);
    const leftAgain = switchStudioWall(backAgain, "left");
    expect(studioBays(leftAgain)[0]?.items).toMatchObject([{ id: "left-shelf", wallId: "left" }]);
    expect(studioWallOccupancy(leftAgain)).toMatchObject({ back: { usedSpanIn: 25.5 }, left: { usedSpanIn: 19.5 }, right: { filled: false } });

    const corner = addStudioCornerShelf(backAgain, "back-right", "fixed", 36, "corner-shared");
    expect(corner.ok).toBe(true);
    if (!corner.ok) return;
    const rightView = switchStudioWall(corner.design, "right");
    expect(studioCornerShelvesForWall(rightView, "right").map((shelf) => shelf.id)).toEqual(["corner-shared"]);
    expect(studioCornerShelvesForWall(rightView, "back").map((shelf) => shelf.id)).toEqual(["corner-shared"]);
    expect(studioTakeoff(rightView).lines.find((line) => line.sku === "CLOZX-CORNER-FIX-SM10")?.qty).toBe(1);
    expect(studioTakeoff(rightView).lines.filter((line) => line.section === "panel").reduce((sum, line) => sum + line.qty, 0)).toBe(4);
    expect(restoreStudioDesign(JSON.stringify(rightView))).toEqual(rightView);

    const legacy = { version: 1, mode: "closet", mount: "floor", finish: "White Velvet", wall: "left", wallWidthIn: 120, roomDepthIn: 96, bays: [{ id: "legacy-bay", widthIn: 24, items: [{ id: "legacy-shelf", kind: "shelf", bottomIn: 38 }] }] };
    const migrated = restoreStudioDesign(JSON.stringify(legacy));
    expect(migrated?.version).toBe(2);
    expect(studioBays(migrated!, "left")[0]?.items[0]).toMatchObject({ id: "legacy-shelf", wallId: "left" });
    expect(studioBays(migrated!, "back")).toEqual([]);
  });

  it("adds only a source-SKU-linked 29.5-inch visual-planning curved corner envelope at a free two-wall corner", () => {
    const base = createStudioDesign();
    expect(STUDIO_CORNER_SHELF_NOMINAL_FOOTPRINT_IN).toBe(29.5);
    const fixed = addStudioCornerShelf(base, "back-right", "fixed", 36, "corner-fixed");
    expect(fixed.ok).toBe(true);
    if (!fixed.ok) return;
    const shelf = fixed.design.cornerShelves?.[0];
    expect(shelf).toMatchObject({ id: "corner-fixed", sku: "CLOZX-CORNER-FIX-SM10", finish: "White Velvet", mount: "fixed", profile: "curved-illustrative", cornerId: "back-right", wallIds: ["back", "right"], elevationIn: 36, nominalFootprintIn: 29.5, geometryRevision: STUDIO_CORNER_SHELF_GEOMETRY_REVISION });
    expect(studioCornerPlanningFootprint(fixed.design, shelf!)).toEqual({ xMin: 90.5, xMax: 120, zMin: 0, zMax: 29.5 });
    expect(studioCornerMeasuredGap(fixed.design, shelf!).towerGapIn).toBeGreaterThan(0);

    const bill = studioTakeoff(fixed.design);
    expect(bill.lines.some((line) => line.sku === "CLOZX-CORNER-FIX-SM10" && /2026 planning envelope.*reference only/i.test(line.label))).toBe(true);
    expect(bill.lines.some((line) => /H-Joint/i.test(line.label))).toBe(false);
    expect(bill.missing.some((line) => /29\.5.*planning envelope.*29¼/i.test(line))).toBe(true);
    expect(restoreStudioDesign(JSON.stringify(fixed.design))).toEqual(fixed.design);

    const overlap = addStudioCornerShelf(fixed.design, "back-right", "adjustable", 36, "corner-overlap");
    expect(overlap).toMatchObject({ ok: false });
    const raised = addStudioCornerShelf(fixed.design, "back-right", "adjustable", 40, "corner-adjustable");
    expect(raised.ok).toBe(true);
    if (!raised.ok) return;
    expect(raised.design.cornerShelves).toHaveLength(2);
    expect(moveStudioCornerShelf(raised.design, "corner-adjustable", 36).ok).toBe(false);
    expect(addStudioCornerShelf(base, "back-left", "fixed", 36, "tower-intersection")).toMatchObject({ ok: false });
    expect(addStudioCornerShelf({ ...base, mount: "hanging" }, "back-right", "fixed", 36, "hanging-corner")).toMatchObject({ ok: false });
  });

  it("starts a visual 29.5-inch pie corner atomically, aligns both incident tower runs to its conservative envelope, and retains the selected-finish source SKU", () => {
    const base: StudioDesign = { ...createStudioDesign(), finish: "Boardwalk" };
    expect(studioCornerShelfSku("Boardwalk", "adjustable")).toBe("CLOZX-CORNER-ADJ-W24");

    const connected = addStudioConnectedCorner(base, "back-right", "adjustable", 36, "connected-pie");
    expect(connected.ok).toBe(true);
    if (!connected.ok) return;

    expect(connected.shelf).toMatchObject({
      id: "connected-pie", sku: "CLOZX-CORNER-ADJ-W24", finish: "Boardwalk", mount: "adjustable",
      cornerId: "back-right", nominalFootprintIn: 29.5, towerConnection: "visualAligned",
    });
    expect(studioBays(connected.design, "back")).toHaveLength(1);
    expect(studioBays(connected.design, "right")).toHaveLength(1);
    expect(studioCornerPlanningFootprint(connected.design, connected.shelf)).toEqual({ xMin: 90.5, xMax: 120, zMin: 0, zMax: 29.5 });
    expect(studioTowerFootprint(connected.design, "back")).toMatchObject({ xMin: 65, xMax: 90.5, zMin: 0, zMax: 14 });
    expect(studioTowerFootprint(connected.design, "right")).toMatchObject({ xMin: 106, xMax: 120, zMin: 29.5, zMax: 55 });
    expect(studioCornerMeasuredGap(connected.design, connected.shelf).towerGapIn).toBe(0);
    expect(studioCornerMeasuredGap(switchStudioWall(connected.design, "right"), connected.shelf).towerGapIn).toBe(0);
    expect(studioTakeoff(connected.design).lines.find((line) => line.sku === "CLOZX-CORNER-ADJ-W24")?.qty).toBe(1);
    expect(studioTakeoff(connected.design).missing.some((line) => /visual tower alignment.*not.*connection/i.test(line))).toBe(true);
    expect(restoreStudioDesign(JSON.stringify(connected.design))).toEqual(connected.design);

    const tooSmall: StudioDesign = { ...base, wallWidthIn: 48, roomDepthIn: 48 };
    const rejected = addStudioConnectedCorner(tooSmall, "back-right", "fixed", 36, "too-small-corner");
    expect(rejected).toMatchObject({ ok: false });
    expect(tooSmall.cornerShelves ?? []).toEqual([]);
    expect(studioBays(tooSmall, "right")).toEqual([]);
  });

  it("replaces a placed corner pie shelf with the matching sourced finish SKU when the Studio finish changes", () => {
    const corner = addStudioCornerShelf(createStudioDesign(), "back-right", "fixed", 36, "finish-pie");
    expect(corner.ok).toBe(true);
    if (!corner.ok) return;

    const changed = changeStudioFinish(corner.design, "Boardwalk");
    expect(changed.ok).toBe(true);
    if (!changed.ok) return;
    expect(changed.design).toMatchObject({ finish: "Boardwalk", cornerShelves: [{ id: "finish-pie", finish: "Boardwalk", sku: "CLOZX-CORNER-FIX-W24" }] });
    expect(studioTakeoff(changed.design).lines.some((line) => line.sku === "CLOZX-CORNER-FIX-SM10")).toBe(false);
    expect(studioTakeoff(changed.design).lines.find((line) => line.sku === "CLOZX-CORNER-FIX-W24")?.qty).toBe(1);
    expect(restoreStudioDesign(JSON.stringify(changed.design))).toEqual(changed.design);
  });

  it("retains each historical basket as a source-only reference without inventing a fit, rail, motion, material line, or 2026 SKU substitution", () => {
    expect(STUDIO_BASKET_REFERENCE_OPTIONS).toHaveLength(9);
    expect(STUDIO_BASKET_REFERENCE_OPTIONS.find((option) => option.sku === "CLOZX-BASKET-17-24")).toMatchObject({ nominalHeightIn: 17, nominalWidthIn: 24, finish: "Matte Nickel" });
    expect(studioFitCapability("CLOZX-BASKET-17-24")).toMatchObject({ family: "basket", status: "visualPlanning" });
    expect(studioFitCapability("446812")).toBeUndefined();

    const added = addStudioBasketReference(createStudioDesign(), "CLOZX-BASKET-17-24", "basket-17x24");
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    expect(added.reference).toMatchObject({ id: "basket-17x24", sku: "CLOZX-BASKET-17-24", nominalHeightIn: 17, nominalWidthIn: 24, capability: "referenceOnly", sourceRevision: "floor-579554-p13-historical-reference-v1" });
    expect(studioBasketReferences(added.design)).toHaveLength(1);
    expect(studioTakeoff(added.design).lines.some((line) => line.sku === "CLOZX-BASKET-17-24")).toBe(false);
    expect(studioTakeoff(added.design).missing.some((line) => /CLOZX-BASKET-17-24.*not placed.*outer envelope.*extension travel/i.test(line))).toBe(true);
    expect(restoreStudioDesign(JSON.stringify(added.design))).toEqual(added.design);
    expect(addStudioBasketReference(createStudioDesign(), "446812").ok).toBe(false);
    expect(removeStudioBasketReference(added.design, "basket-17x24").basketReferences).toEqual([]);
  });

  it("places historical baskets as wall-owned visual planning envelopes without treating them as rails, slides, or a cuttable assembly", () => {
    const base = createStudioDesign();
    expect(STUDIO_BASKET_VISUAL_DEPTH_IN).toBe(14);
    const basket = addStudioBasketPlacement(base, 0, "CLOZX-BASKET-11-24", 42, "basket-back-11x24");
    expect(basket.ok).toBe(true);
    if (!basket.ok) return;
    expect(basket.placement).toMatchObject({ id: "basket-back-11x24", sku: "CLOZX-BASKET-11-24", finish: "Matte Nickel", nominalHeightIn: 11, nominalWidthIn: 24, nominalDepthIn: 14, bottomIn: 42, wallId: "back", bayId: "bay-1", capability: "visualPlanning" });
    expect(studioBasketPlacementsForWall(basket.design, "back")).toHaveLength(1);
    expect(studioBasketPlacementsForWall(basket.design, "left")).toEqual([]);
    expect(studioTakeoff(basket.design).lines.find((line) => line.sku === "CLOZX-BASKET-11-24")).toMatchObject({ qty: 1, section: "accessory" });
    expect(studioTakeoff(basket.design).missing.some((line) => /CLOZX-BASKET-11-24.*visual planning only.*rail.*clearance/i.test(line))).toBe(true);

    expect(addStudioBasketPlacement(base, 0, "CLOZX-BASKET-17-30", 42, "too-wide-17x30")).toMatchObject({ ok: false });
    expect(addStudioBasketPlacement(basket.design, 0, "CLOZX-BASKET-6-24", 46, "intersecting-basket")).toMatchObject({ ok: false });
    expect(studioCollision(basket.design, 0, { id: "basket-shelf", kind: "shelf", bottomIn: 48 })).toMatch(/intersects/i);
    const resized = updateStudioBasketPlacement(basket.design, "basket-back-11x24", "CLOZX-BASKET-6-24");
    expect(resized).toMatchObject({ ok: true, placement: { sku: "CLOZX-BASKET-6-24", nominalHeightIn: 6, nominalWidthIn: 24 } });
    const left = switchStudioWall(basket.design, "left");
    const leftTower = addStudioBay(left, 24);
    expect(leftTower.ok).toBe(true);
    if (!leftTower.ok) return;
    const leftBasket = addStudioBasketPlacement(leftTower.design, 0, "CLOZX-BASKET-11-24", 42, "basket-left-11x24");
    expect(leftBasket.ok).toBe(true);
    if (!leftBasket.ok) return;
    const backAgain = switchStudioWall(leftBasket.design, "back");
    expect(studioBasketPlacementsForWall(backAgain, "back").map((placement) => placement.id)).toEqual(["basket-back-11x24"]);
    expect(studioBasketPlacementsForWall(backAgain, "left").map((placement) => placement.id)).toEqual(["basket-left-11x24"]);
    expect(studioTakeoff(backAgain).lines.find((line) => line.sku === "CLOZX-BASKET-11-24")?.qty).toBe(2);
    expect(moveStudioBasketPlacement(backAgain, "basket-back-11x24", 38).ok).toBe(false);
    expect(removeStudioBasketPlacement(backAgain, "basket-back-11x24").basketPlacements).toHaveLength(1);
    expect(restoreStudioDesign(JSON.stringify(backAgain))).toEqual(backAgain);
  });

  it("snaps a 17 in shoe basket down from the fixed top shelf into the nearest open inch", () => {
    const design = createStudioDesign();
    const top = studioFixedTop(design);
    const snapped = snapStudioBasketPlacement(design, 0, "CLOZX-BASKET-17-24", top, "shoe-basket");
    expect(snapped.ok).toBe(true);
    if (!snapped.ok) return;
    expect(snapped.placement.nominalHeightIn).toBe(17);
    expect(snapped.placement.bottomIn + snapped.placement.nominalHeightIn).toBeLessThanOrEqual(top + 0.001);
    expect(snapped.placement.bottomIn).toBeLessThan(top - 16);
    const kept = snapStudioBasketPlacement(design, 0, "CLOZX-BASKET-11-24", 42, "kept-height");
    expect(kept).toMatchObject({ ok: true, placement: { bottomIn: 42, nominalHeightIn: 11 } });
    expect(snapStudioBasketPlacement(design, 0, "CLOZX-BASKET-17-30", 42, "too-wide").ok).toBe(false);
  });

  it("uses a solid placeholder liner because basket SKUs have a Chrome finish and no photo or liner color", () => {
    const surface = studioBasketSurface("CLOZX-BASKET-17-24");
    expect(surface.placeholder).toBe(true);
    expect(surface.fabricHex).toBe("#d7cfc3");
    expect(surface.frameHex).toBe("#b4b9b7");
    expect(surface.reason).toMatch(/CLOZX-BASKET-17-24.*Matte Nickel.*no liner color or product photo/i);
    expect(clozxProduct("CLOZX-BASKET-17-24")).toMatchObject({ description: "17 in. x 24 in. Basket", finish: "Matte Nickel" });
  });

  it("keeps every public CLOzX source record discoverable as a non-placeable List reference without private workbook fields", () => {
    const references = clozxPublicReferenceCatalog();
    expect(references).toHaveLength(CLOZX_PARTS.length);
    expect(references.find((part) => part.sku === "CLOZX-CORNER-FIX-SM10")).toMatchObject({ description: "Fixed Corner Shelf", finish: "White Velvet" });
    expect(references.find((part) => part.sku === "CLOZX-DOOR-PURE")).toMatchObject({ description: "24\" Slab Door", finish: "White Velvet" });
    expect(references.every((part) => "sourceRow" in part === false && "invoiceUsd" in part === false && "wholesaleUsd" in part === false)).toBe(true);
  });

  it("starts with one bay, sourced panels, two fixed shelves and cleat first, outside checkout", () => {
    const design = createStudioDesign();
    expect(design.bays).toHaveLength(1);
    expect(studioWidth(design)).toBe(25.5);
    const bill = studioTakeoff(design);
    expect(bill.lines[0].section).toBe("cleat");
    expect(bill.lines.filter((line) => line.section === "panel").map((line) => line.sku)).toEqual(["CLOZX-FLOOR-LEFTEND-86438-SM10", "CLOZX-FLOOR-RIGHTEND-86438-SM10"]);
    expect(bill.lines.some((line) => line.sku === "CLOZX-SHELF-FIX-24-SM10" && line.qty === 2)).toBe(true);
    expect(bill.lines.some((line) => line.sku === "CLOZX-SHELF-ADJ-24-SM10" && line.qty === 1)).toBe(true);
    expect(bill.lines.every((line) => CLOZX_PARTS.some((part) => part.sku === line.sku && part.listEachUsd >= 0))).toBe(true);
    expect(bill.missing.some((line) => line.includes("fasteners"))).toBe(true);
  });

  it("adds a neighboring tower and prices exactly one shared center upright, not two end panels", () => {
    const first = createStudioDesign();
    const result = addStudioBay(first);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(studioWidth(result.design)).toBe(50.25);
    const panels = studioTakeoff(result.design).lines.filter((line) => line.section === "panel");
    expect(panels.map((line) => line.sku)).toEqual(["CLOZX-FLOOR-CENTERUPRIGHT-86438-SM10", "CLOZX-FLOOR-LEFTEND-86438-SM10", "CLOZX-FLOOR-RIGHTEND-86438-SM10"]);
    expect(panels.reduce((sum, line) => sum + line.qty, 0)).toBe(3);
    expect(studioTakeoff(result.design).lines.find((line) => line.sku === "CLOZX-CLEAT-24-SM10")?.qty).toBe(2);
    expect(first.bays).toHaveLength(1);
  });

  it("snaps a sourced shoe and rod into the target bay and tallies two cups per rod by pack", () => {
    let design = createStudioDesign();
    const neighbor = addStudioBay(design);
    if (!neighbor.ok) throw new Error(neighbor.reason);
    design = neighbor.design;
    const shoe = snapStudioPart(design, 1, "shoe", 40, "shoe-1");
    expect(shoe.ok).toBe(true);
    if (!shoe.ok) return;
    expect(shoe.design.bays[0].items).toEqual(design.bays[0].items);
    const rod = snapStudioPart(shoe.design, 1, "rod", 64, "rod-1");
    expect(rod.ok).toBe(true);
    if (!rod.ok) return;
    const bill = studioTakeoff(rod.design);
    expect(bill.lines.some((line) => /Shoe Shelf/.test(line.label))).toBe(true);
    expect(bill.lines.find((line) => /Rod Cup/.test(line.label))?.packNote).toContain("2 cups required");
    expect(restoreStudioDesign(JSON.stringify(rod.design))).toEqual(rod.design);
  });

  it("uses the owner-approved 45-degree shoe presentation while reserving its full visual rise from nearby parts", () => {
    expect(STUDIO_ILLUSTRATIVE_SHOE_PITCH_DEG).toBe(45);
    expect(studioItemHeight("shoe")).toBeGreaterThan(9);
    const initial = createStudioDesign();
    const base: StudioDesign = { ...initial, bays: [{ ...initial.bays[0], items: [] }] };
    const shoe = snapStudioPart(base, 0, "shoe", 30, "shoe-45");
    expect(shoe.ok).toBe(true);
    if (!shoe.ok) return;
    expect(studioCollision(shoe.design, 0, { id: "nearby-shelf", kind: "shelf", bottomIn: 36 })).toMatch(/intersects/i);
    expect(studioCollision(shoe.design, 0, { id: "nearby-drawer", kind: "drawer", bottomIn: 35 })).toMatch(/intersects/i);
    expect(studioCollision(shoe.design, 0, { id: "nearby-shoe", kind: "shoe", bottomIn: 40 })).toMatch(/intersects/i);
    expect(studioCollision(base, 0, { id: "ceiling-shoe", kind: "shoe", bottomIn: 76 })).toMatch(/must fit/i);
    expect(restoreStudioDesign(JSON.stringify(shoe.design))).toEqual(shoe.design);

    const bill = studioTakeoff(shoe.design);
    const sourceParts = studioPartReferences(shoe.design, 0, "shoe") ?? [];
    expect(sourceParts).not.toHaveLength(0);
    expect(sourceParts.every((part) => bill.lines.some((line) => line.sku === part.sku && line.unitUsd === (part.packQty > 1 ? part.listPackUsd : part.listEachUsd)))).toBe(true);
    expect(bill.missing.some((line) => /45° pitch.*verify supplier fit/i.test(line))).toBe(true);
  });

  it("rejects overlapping slides and unsupported baskets without silently altering the design", () => {
    const first = createStudioDesign();
    const collision = studioCollision(first, 0, { id: "new", kind: "drawer", bottomIn: 38 });
    expect(collision).toContain("intersects");
    const failed = moveStudioItem(first, 0, "shelf-1", 3);
    expect(failed.ok).toBe(false);
    expect(first.bays[0].items[0].bottomIn).toBe(38);
    expect(canStageStudioPart(first, 0, "drawer")).toBeNull();
    expect(restoreStudioDesign(JSON.stringify({ ...first, bays: [{ ...first.bays[0], items: [{ id: "basket", kind: "basket", bottomIn: 30 }] }] }))).toBeNull();
  });

  it("hanging start lists the sourced cleat before real 80-inch hanging panels and flags unknown anchors", () => {
    const hanging: StudioDesign = { ...createStudioDesign(), mount: "hanging" };
    const bill = studioTakeoff(hanging);
    expect(bill.lines[0].sku).toBe("CLOZX-CLEAT-24-SM10");
    expect(bill.lines.filter((line) => line.section === "panel").map((line) => line.sku)).toEqual(["CLOZX-HANG-LEFTEND-86438-SM10", "CLOZX-HANG-RIGHTEND-86438-SM10"]);
    expect(bill.missing.some((line) => line.includes("Hanging-panel installation"))).toBe(true);
  });

  it("changes recommendations by mode without making any sourced SKU artificially exclusive", () => {
    const pantry = { ...createStudioDesign(), mode: "pantry" as const };
    expect(MODE_RECOMMENDATIONS.pantry[0]).toBe("shelf");
    expect(snapStudioPart(pantry, 0, "rod", 65, "pantry-rod").ok).toBe(true);
    expect(MODE_RECOMMENDATIONS.mudroom).toContain("shoe");
  });

  it("resolves all offered finish, bay-width and mount combinations to public structural SKUs", () => {
    for (const finish of STUDIO_FINISHES) for (const mount of ["floor", "hanging"] as const) for (const widthIn of [12, 18, 24, 30, 36, 42] as const) {
      const base = createStudioDesign();
      const design: StudioDesign = { ...base, finish, mount, bays: [{ id: "source-check", widthIn, items: [] }] };
      const bill = studioTakeoff(design);
      expect(bill.lines.filter((line) => line.section === "panel").reduce((sum, line) => sum + line.qty, 0)).toBe(2);
      expect(bill.lines.filter((line) => line.section === "shelf").reduce((sum, line) => sum + line.qty, 0)).toBe(2);
      expect(bill.lines.filter((line) => line.section === "cleat").reduce((sum, line) => sum + line.qty, 0)).toBe(1);
      expect(bill.missing.filter((line) => line.includes("SKU or exact assembly"))).toEqual([]);
    }
  });

  it("opens the exact mixed sample with a finish-matched CLOzX slab front and the real drawer box", () => {
    const demo = createStudioReviewDemo();
    expect(demo.finish).toBe("Boardwalk");
    expect(demo.bays).toHaveLength(2);
    expect(demo.bays[1].items.map((item) => item.kind)).toEqual(["shoe", "rod", "drawer"]);
    const lines = studioTakeoff(demo).lines;
    expect(lines.find((line) => line.sku === "CLOZX-DRAWER-FRONT-24-W24")?.label).toContain("Small Slab Drawer Front · Boardwalk");
    expect(lines.find((line) => line.sku === "CLOZX-DRAWER-24-W24")?.label).toContain("Small Drawer w/SC slides · Boardwalk");
    expect(lines.some((line) => line.section === "panel" && line.qty > 1)).toBe(false);
  });

  it("keeps the purchased fixed and adjustable 24-inch shelf SKUs and full dated List when a 22.5-inch bay is field-cut", () => {
    const fitted = configureStudioBayCut(createStudioDesign(), 0, 24, 22.5);
    expect(fitted.ok).toBe(true);
    if (!fitted.ok) return;

    expect(fitted.design.bays[0]).toMatchObject({ stockWidthIn: 24, widthIn: 22.5 });
    expect(studioBayCut(fitted.design.bays[0])).toEqual({ stockWidthIn: 24, installedWidthIn: 22.5, offcutIn: 1.5 });
    expect(studioPartReferences(fitted.design, 0, "shelf")?.[0].sku).toBe("CLOZX-SHELF-ADJ-24-SM10");
    expect(studioPartReferences(fitted.design, 0, "fixedShelf")?.[0].sku).toBe("CLOZX-SHELF-FIX-24-SM10");

    const bill = studioTakeoff(fitted.design);
    expect(bill.lines.find((line) => line.sku === "CLOZX-SHELF-FIX-24-SM10")).toMatchObject({ qty: 2, installedWidthIn: 22.5, stockWidthIn: 24, offcutIn: 1.5 });
    expect(bill.lines.find((line) => line.sku === "CLOZX-SHELF-ADJ-24-SM10")).toMatchObject({ qty: 1, installedWidthIn: 22.5, stockWidthIn: 24, offcutIn: 1.5 });
    expect(bill.lines.find((line) => line.sku === "CLOZX-SHELF-FIX-24-SM10")?.label).toContain("cut from 24″ stock");
    expect(bill.lines.find((line) => line.sku === "CLOZX-SHELF-FIX-24-SM10")?.packNote).toContain("planning difference");
    expect(restoreStudioDesign(JSON.stringify(fitted.design))).toEqual(fitted.design);
  });

  it("offers cut-to-fit only where every selected finish and 18/24/30 stock width resolves to real fixed and adjustable shelves", () => {
    for (const finish of STUDIO_FINISHES) for (const stockWidthIn of [12, 18, 24, 30, 36, 42] as const) {
      const initial: StudioDesign = { ...createStudioDesign(), finish, bays: [{ id: `cut-${finish}-${stockWidthIn}`, widthIn: 24, items: [] }] };
      if (stockWidthIn === 12) {
        const full = configureStudioBayCut(initial, 0, 12, 12);
        expect(full.ok).toBe(true);
        continue;
      }
      const fitted = configureStudioBayCut(initial, 0, stockWidthIn, stockWidthIn - 0.5);
      expect(fitted.ok).toBe(true);
      if (!fitted.ok) continue;
      expect(studioPartReferences(fitted.design, 0, "fixedShelf")?.[0].widthIn).toBe(stockWidthIn);
      expect(studioPartReferences(fitted.design, 0, "shelf")?.[0].widthIn).toBe(stockWidthIn);
    }
  });

  it("rejects unsupported stock, under-planning-width cuts, and cuts in bays that hold unverified drawer or shoe fit", () => {
    const base = createStudioDesign();
    expect(configureStudioBayCut(base, 0, 24, 24.25).ok).toBe(false);
    expect(configureStudioBayCut(base, 0, 24, 11.75).ok).toBe(false);
    expect(configureStudioBayCut(base, 0, 23 as 12 | 18 | 24 | 30 | 36 | 42, 22.5).ok).toBe(false);
    expect(configureStudioBayCut({ ...base, mount: "hanging" }, 0, 24, 22.5).ok).toBe(false);

    const drawer = snapStudioPart(base, 0, "drawer", 20, "drawer-cut-block");
    expect(drawer.ok).toBe(true);
    if (!drawer.ok) return;
    const rejected = configureStudioBayCut(drawer.design, 0, 24, 22.5);
    expect(rejected.ok).toBe(false);
    if (!rejected.ok) expect(rejected.reason).toMatch(/drawer|fit/i);
  });
});

const WALLS: StudioWall[] = ["back", "left", "right", "front"];
const placedItems = (design: StudioDesign) => WALLS.flatMap((wall) => studioBays(design, wall).flatMap((bay, bayIndex) => bay.items.map((item) => ({ wall, bayIndex, item }))));
const countKind = (design: StudioDesign, kind: string) => placedItems(design).filter(({ item }) => item.kind === kind).length;
/** Every placed part must still pass the same collision and fit check a manual placement would. */
const collisionErrors = (design: StudioDesign) => WALLS.flatMap((wall) => {
  const scoped = switchStudioWall(design, wall);
  return studioBays(scoped).flatMap((bay, index) => bay.items.map((item) => studioCollision(scoped, index, item, item.id))).filter(Boolean);
});
const room = (mode: "closet" | "pantry" | "mudroom" | "kids", wallWidthIn: number, roomDepthIn: number, extra: Partial<Parameters<typeof autoBuildStudio>[0]> = {}) =>
  autoBuildStudio({ mode, mount: "floor", finish: "White Velvet", wallWidthIn, roomDepthIn, roomHeightIn: 96, ...(mode === "kids" ? { kids: { ageYears: 4, heightIn: 40 } } : {}), ...extra });

describe("Closet Studio kids' closet mode", () => {
  it("adds kids as a fourth mode with rod, shelf and drawer recommendations", () => {
    expect(STUDIO_MODES).toEqual(["closet", "pantry", "mudroom", "kids"]);
    expect(MODE_RECOMMENDATIONS.kids).toEqual(["rod", "shelf", "drawer"]);
  });

  it("puts the child rod at about the child's height within the age band, and switches to the adult 40-inch rod from age 11", () => {
    expect(kidsRodHeightIn(4, 40)).toBe(36);
    expect(kidsRodHeightIn(4, 34)).toBe(34);
    expect(kidsRodHeightIn(7, 50)).toBe(45);
    expect(kidsRodHeightIn(9, 46)).toBe(48);
    expect(kidsRodHeightIn(11, 60)).toBe(40);
    expect(kidsRodHeightIn(12, 30)).toBe(40);
  });

  it("builds a starter design with an 80-inch rod, an adult double hang from age 11, and nothing above the child's reach", () => {
    for (const [age, height] of [[4, 40], [7, 50], [9, 46], [11, 60]] as const) {
      const design = createKidsStudioDesign(age, height);
      const band = kidsAgeBand(age);
      expect(design.mode).toBe("kids");
      expect(design.kids).toEqual({ ageYears: age, heightIn: height });
      const rods = placedItems(design).filter(({ item }) => item.kind === "rod").map(({ item }) => item.bottomIn).sort((a, b) => a - b);
      expect(rods).toEqual([kidsRodHeightIn(age, height), KIDS_UPPER_ROD_IN]);
      expect(collisionErrors(design)).toEqual([]);
      for (const { item } of placedItems(design)) {
        if ((item.kind === "rod" || item.kind === "shelf") && item.bottomIn >= KIDS_UPPER_ROD_IN) continue;
        expect(item.bottomIn + studioItemHeight(item.kind)).toBeLessThanOrEqual(item.kind === "rod" ? Math.max(band.maxReachIn, band.rodMaxIn) : band.maxReachIn);
      }
      expect(kidsGuidance(design).filter((line) => /reach warning/i.test(line))).toEqual([]);
      expect(restoreStudioDesign(JSON.stringify(design))).toEqual(design);
    }
    const teen = createKidsStudioDesign(11, 60);
    expect(placedItems(teen).filter(({ item }) => item.kind === "rod").map(({ item }) => item.bottomIn).sort((a, b) => a - b)).toEqual([40, 80]);
    expect(teen.bays).toHaveLength(1);
    expect(createKidsStudioDesign(4, 40).bays).toHaveLength(2);
    expect(countKind(createKidsStudioDesign(4, 40), "drawer")).toBe(3);
  });

  it("always tells parents to anchor, asks for a tip restraint only when drawers make a tall unit, and warns when a drawer is moved out of reach", () => {
    const small = createKidsStudioDesign(4, 40);
    const notes = kidsGuidance(small);
    expect(notes.some((line) => /Anchor every tall unit to studs/.test(line))).toBe(true);
    expect(notes.some((line) => /Tip restraint required on drawer units 27 in or taller \(ASTM F2057 \/ 16 CFR 1261\)/.test(line))).toBe(true);
    expect(notes[0]).toMatch(/Kids' reach: keep everything the child uses at or below 36 in \(ADA children's reach, ages 3–5\)/);
    expect(notes.some((line) => /Upper rod at 80 in holds off-season and next-size clothes/.test(line))).toBe(true);
    expect(notes.some((line) => /Toy bins and shoes go in floor-level open cubbies/.test(line))).toBe(true);
    expect(notes.some((line) => /24 in deep.*12 in deep.*14 in/.test(line))).toBe(true);
    expect(notes.some((line) => /3 ft walkway/.test(line))).toBe(false);
    expect(kidsGuidance({ ...small, roomDepthIn: 50 }).some((line) => /3 ft walkway/.test(line))).toBe(true);
    expect(kidsGuidance(createKidsStudioDesign(10, 55))[0]).toMatch(/at or below 44 in.*ages 9–12.*up to 54 in for taller kids/);

    const noDrawers = kidsGuidance(createKidsStudioDesign(11, 60));
    expect(noDrawers.some((line) => /Anchor every tall unit to studs/.test(line))).toBe(true);
    expect(noDrawers.some((line) => /Tip restraint/.test(line))).toBe(false);

    const drawer = placedItems(small).find(({ item }) => item.kind === "drawer")!;
    const moved = moveStudioItem(small, drawer.bayIndex, drawer.item.id, 40);
    expect(moved.ok).toBe(true);
    if (!moved.ok) return;
    expect(kidsGuidance(moved.design).some((line) => /Reach warning: drawer at 40 in.*Tower 2.*above the 36 in/.test(line))).toBe(true);
    const upper = placedItems(small).find(({ item }) => item.id === "kids-upper-rod")!;
    expect(upper.item.bottomIn).toBe(80);
    expect(kidsGuidance(small).some((line) => /Reach warning/.test(line))).toBe(false);
    expect(kidsGuidance(createStudioDesign())).toEqual([]);
  });

  it("appends the kids' notes to the unverified list without changing any material line or price", () => {
    const kids = createKidsStudioDesign(4, 40);
    const asCloset = { ...kids, mode: "closet" as const };
    const kidsBill = studioTakeoff(kids);
    const closetBill = studioTakeoff(asCloset);
    expect(kidsBill.lines).toEqual(closetBill.lines);
    expect(kidsBill.subtotalUsd).toBe(closetBill.subtotalUsd);
    expect(kidsBill.missing.slice(0, closetBill.missing.length)).toEqual(closetBill.missing);
    expect(kidsBill.missing.slice(closetBill.missing.length)).toEqual(kidsGuidance(kids));
    expect(kidsGuidance(asCloset)).toEqual([]);
  });

  it("restores kids drafts, rejects a kids draft with no valid child, and leaves older drafts alone", () => {
    const kids = createKidsStudioDesign(7, 48);
    expect(restoreStudioDesign(JSON.stringify(kids))).toEqual(kids);
    const switchedAway = { ...kids, mode: "pantry" as const };
    expect(restoreStudioDesign(JSON.stringify(switchedAway))).toEqual(switchedAway);
    expect(restoreStudioDesign(JSON.stringify({ ...kids, kids: undefined }))).toBeNull();
    expect(restoreStudioDesign(JSON.stringify({ ...kids, kids: { ageYears: 2, heightIn: 40 } }))).toBeNull();
    expect(restoreStudioDesign(JSON.stringify({ ...kids, kids: { ageYears: 13, heightIn: 40 } }))).toBeNull();
    expect(restoreStudioDesign(JSON.stringify({ ...kids, kids: { ageYears: 7, heightIn: 29 } }))).toBeNull();
    expect(restoreStudioDesign(JSON.stringify({ ...kids, kids: { ageYears: 7, heightIn: 67 } }))).toBeNull();
    expect(restoreStudioDesign(JSON.stringify({ ...createStudioDesign(), kids: { ageYears: 99, heightIn: 40 } }))).toBeNull();
    for (const mode of ["closet", "pantry", "mudroom"] as const) {
      const old = { ...createStudioDesign(), mode };
      expect(restoreStudioDesign(JSON.stringify(old))).toEqual(old);
    }
  });
});

describe("Closet Studio room height and auto-build", () => {
  it("uses the 94-inch floor upright only when the room leaves four inches of ceiling clearance, and restores drafts with or without a room height", () => {
    const base = createStudioDesign();
    expect(studioPanelHeight(base)).toBe(86.4375);
    expect(studioPanelHeight({ ...base, roomHeightIn: 96 })).toBe(86.4375);
    expect(studioPanelHeight({ ...base, roomHeightIn: 97 })).toBe(86.4375);
    expect(studioPanelHeight({ ...base, roomHeightIn: 98 })).toBe(86.4375);
    expect(studioPanelHeight({ ...base, roomHeightIn: 120 })).toBe(95.25);
    expect(studioPanelHeight({ ...base, mount: "hanging", roomHeightIn: 120 })).toBe(86.4375);
    expect(studioFixedTop({ ...base, roomHeightIn: 100 })).toBe(94.5);

    const tall: StudioDesign = { ...base, roomHeightIn: 100 };
    expect(studioTakeoff(tall).lines.filter((line) => line.section === "panel").map((line) => line.sku)).toEqual(["CLOZX-FLOOR-LEFTEND-95250-SM10", "CLOZX-FLOOR-RIGHTEND-95250-SM10"]);
    expect(studioTakeoff({ ...base, roomHeightIn: 96 }).lines.filter((line) => line.section === "panel").map((line) => line.sku)).toEqual(["CLOZX-FLOOR-LEFTEND-86438-SM10", "CLOZX-FLOOR-RIGHTEND-86438-SM10"]);
    expect(restoreStudioDesign(JSON.stringify(tall))).toEqual(tall);
    expect(restoreStudioDesign(JSON.stringify(base))).toEqual(base);
    expect(restoreStudioDesign(JSON.stringify({ ...base, roomHeightIn: 50 }))).toBeNull();
    expect(restoreStudioDesign(JSON.stringify({ ...base, roomHeightIn: 500 }))).toBeNull();
  });

  it("builds a reach-in closet on the back wall only when the room is too shallow for a walk-in, with no overlapping parts", () => {
    const { design, notices } = room("closet", 120, 24);
    expect(studioBays(design, "back").length).toBeGreaterThan(0);
    expect(studioBays(design, "left")).toEqual([]);
    expect(studioBays(design, "right")).toEqual([]);
    expect(design.cornerShelves ?? []).toEqual([]);
    expect(collisionErrors(design)).toEqual([]);
    expect(studioTakeoff(design).lines.length).toBeGreaterThan(0);
    // A 120 in wall is covered outright by real widths, so nothing is reported left over.
    expect(studioWidth(design) / 120).toBeGreaterThan(0.95);
    expect(design.version).toBe(2);
    expect(design.roomHeightIn).toBe(96);
    expect(restoreStudioDesign(JSON.stringify(design))).toEqual(design);
  });

  it("fills the back wall with real sourced tower widths instead of one 24 in tower", () => {
    // The owner's report: an 84 in back wall got a single 24 in tower and 60 in of bare wall.
    const { design, notices } = room("closet", 84, 24);
    const bays = studioBays(design, "back");
    expect(bays.length).toBeGreaterThan(1);
    // Every bay is a real CLOzX stock width, never an invented one.
    for (const bay of bays) {
      expect(STUDIO_STOCK_WIDTHS).toContain(bay.widthIn);
      expect(studioPartReferences(design, bays.indexOf(bay), "fixedShelf")).toBeTruthy();
    }
    expect(studioWidth(design) / 84).toBeGreaterThan(0.9);
    expect(notices.join(" ")).not.toMatch(/no room for/i);
    expect(collisionErrors(design)).toEqual([]);
    expect(restoreStudioDesign(JSON.stringify(design))).toEqual(design);
  });

  it("fills a walk-in's back and side walls, keeping a 36-inch walkway and real corner clearance", () => {
    const { design } = room("closet", 84, 108);
    expect(studioBays(design, "back").length).toBeGreaterThan(0);
    expect(studioBays(design, "left").length).toBeGreaterThan(0);
    expect(studioBays(design, "right").length).toBeGreaterThan(0);
    for (const wall of ["back", "left", "right"] as const) {
      // The owner's second complaint: side walls stopped short and left a gap by the corner.
      expect(studioWidthForWall(design, wall) / studioWallLength(design, wall)).toBeGreaterThan(0.75);
    }
    const walkway = towerFootprint(design, "right").xMin - towerFootprint(design, "left").xMax;
    expect(walkway).toBeGreaterThanOrEqual(36);
    // A side run starts past the back run's bay depth, so the two never interpenetrate at the corner.
    expect(towerFootprint(design, "left").zMin).toBeGreaterThanOrEqual(towerFootprint(design, "back").zMax);
    expect(towerFootprint(design, "right").zMin).toBeGreaterThanOrEqual(towerFootprint(design, "back").zMax);
    expect(collisionErrors(design)).toEqual([]);
    expect(restoreStudioDesign(JSON.stringify(design))).toEqual(design);

    const narrow = room("closet", 52, 96).design;
    expect(studioBays(narrow, "left").length > 0 && studioBays(narrow, "right").length > 0).toBe(false);
    const skipped = room("closet", 60, 96);
    expect(skipped.notices.some((line) => /walkway/i.test(line))).toBe(true);
    expect(towerFootprint(skipped.design, "left").xMax + 36).toBeLessThanOrEqual(60);
  });

  it("only reports a leftover gap, and never invents a cut tower just to absorb it", () => {
    // With 12–42 in 6-inch stock widths a wall is normally covered outright; a remaining gap is reported
    // rather than filled with an invented or auto-cut part.
    const tight = room("closet", 86, 24, { options: { rods: 8, shelves: 8, drawers: 3, shoes: 0 } });
    const leftoverBays = studioBays(tight.design, "back").filter((bay) => studioBayCut(bay));
    for (const bay of leftoverBays) expect(bay.items.every((item) => item.kind === "shelf")).toBe(true);
    expect(studioWidth(tight.design)).toBeLessThanOrEqual(86);
    expect(restoreStudioDesign(JSON.stringify(tight.design))).toEqual(tight.design);
    // Every bay width is still a real stock SKU (a field cut keeps its stock width too).
    for (const bay of studioBays(tight.design, "back")) expect(STUDIO_STOCK_WIDTHS).toContain(studioStockWidth(bay));

    // A wall that cannot be covered outright reports the gap; it never invents a part to absorb it.
    for (const width of [80, 84]) {
      const short = room("closet", width, 24);
      expect(short.notices.some((line) => /left over.*stays empty/i.test(line)), `a ${width} in wall should report its leftover`).toBe(true);
    }
  });

  it("places each mode's own template parts", () => {
    // A 120 in wall is covered by sourced towers, so spare shelving towers add shelves beyond the
    // template counts; every other part count still matches the mode's plan exactly.
    const closet = room("closet", 120, 24).design;
    // A 96 in ceiling uses the 87 in upright, so the anchor upper rod clamps just under 82 in.
    const closetRods = placedItems(closet).filter(({ item }) => item.kind === "rod").map(({ item }) => item.bottomIn).sort((a, b) => a - b);
    expect(closetRods).toEqual([40, 66, 80]);
    expect(countKind(closet, "drawer")).toBe(3);
    expect(countKind(closet, "shoe")).toBe(2);
    expect(countKind(closet, "shelf")).toBeGreaterThanOrEqual(4);
    expect(placedItems(closet).filter(({ item }) => item.kind === "drawer").map(({ item }) => item.bottomIn).sort((a, b) => a - b)[0]).toBeLessThan(10);

    const pantry = room("pantry", 120, 24).design;
    expect(countKind(pantry, "rod")).toBe(0);
    expect(countKind(pantry, "drawer")).toBe(3);
    expect(countKind(pantry, "shelf")).toBeGreaterThanOrEqual(8);

    const mudroom = room("mudroom", 120, 24).design;
    expect(countKind(mudroom, "shoe")).toBe(4);
    expect(placedItems(mudroom).filter(({ item }) => item.kind === "rod").map(({ item }) => item.bottomIn)).toEqual([60, 60]);
    expect(placedItems(mudroom).some(({ item }) => item.kind === "shelf" && item.bottomIn >= 70)).toBe(true);
    expect(placedItems(mudroom).filter(({ item }) => item.kind === "shoe").every(({ item }) => item.bottomIn < 40)).toBe(true);

    const kids = room("kids", 120, 24).design;
    expect(kids.mode).toBe("kids");
    expect(kids.kids).toEqual({ ageYears: 4, heightIn: 40 });
    const kidsRods = placedItems(kids).filter(({ item }) => item.kind === "rod").map(({ item }) => item.bottomIn).sort((a, b) => a - b);
    expect(kidsRods[0]).toBeLessThanOrEqual(36);
    expect(kidsRods).toContain(80);
    const reach = kidsAgeBand(4).maxReachIn;
    expect(placedItems(kids).filter(({ item }) => item.kind === "drawer").every(({ item }) => item.bottomIn + studioItemHeight("drawer") <= reach)).toBe(true);
    expect(kidsGuidance(kids).filter((line) => /reach warning/i.test(line))).toEqual([]);
  });

  it("changes the part counts with the options", () => {
    // Rods, drawers and shoes are exactly what was asked for; shelves can only grow, because a
    // spare tower the wall fill adds is a real shelving tower rather than an empty frame.
    const counts = (options: StudioAutoBuildOptions) => {
      const design = room("closet", 60, 24, { options }).design;
      return { rods: countKind(design, "rod"), shelves: countKind(design, "shelf"), drawers: countKind(design, "drawer"), shoes: countKind(design, "shoe") };
    };
    expect(counts({ rods: 1, shelves: 0, drawers: 0, shoes: 0 })).toMatchObject({ rods: 1, drawers: 0, shoes: 0 });
    expect(counts({ rods: 2, shelves: 0, drawers: 0, shoes: 0 }).rods).toBe(2);
    expect(counts({ rods: 0, shelves: 0, drawers: 3, shoes: 0 }).drawers).toBe(3);
    expect(counts({ rods: 0, shelves: 0, drawers: 0, shoes: 3 }).shoes).toBe(3);
    expect(counts({ rods: 0, shelves: 4, drawers: 0, shoes: 0 }).shelves).toBeGreaterThanOrEqual(4);
    expect(counts({ rods: 0, shelves: 0, drawers: 0, shoes: 0 })).toMatchObject({ rods: 0, drawers: 0, shoes: 0 });
    expect(counts({ rods: 4, shelves: 0, drawers: 0, shoes: 0 }).rods).toBeGreaterThan(counts({ rods: 2, shelves: 0, drawers: 0, shoes: 0 }).rods);
    expect(Object.keys(MODE_AUTO_BUILD_DEFAULTS).sort()).toEqual(["closet", "kids", "mudroom", "pantry"]);
    const clamped = room("closet", 120, 24, { options: { rods: 99, shelves: -4, drawers: 0, shoes: Number.NaN } }).design;
    expect(countKind(clamped, "rod")).toBeLessThanOrEqual(8);
    expect(countKind(clamped, "shoe")).toBe(0);
    expect(countKind(room("closet", 120, 24, { options: { rods: 0, shelves: 0, drawers: 2.4, shoes: 0 } }).design, "drawer")).toBe(2);
  });

  it("adapts rod heights to the panel instead of forcing a part the fit rules would reject", () => {
    // A hanging mount uses the 80 in panel, where an 80 in upper rod would leave no drop at all.
    // Rods are therefore derived from the panel and the part is placed, never forced: nothing is
    // silently dropped and the input object is untouched.
    const input = { mode: "closet" as const, mount: "hanging" as const, finish: "Grey Velvet" as const, wallWidthIn: 120, roomDepthIn: 96, roomHeightIn: 96 };
    const before = JSON.stringify(input);
    const result = autoBuildStudio(input);
    expect(JSON.stringify(input)).toBe(before);
    expect(collisionErrors(result.design)).toEqual([]);
    expect(placedItems(result.design).every(({ item }) => item.bottomIn <= studioFixedTop(result.design))).toBe(true);
    // Hanging mount plans the back wall only; side walls stay floor-mounted.
    expect(studioBays(result.design, "left")).toEqual([]);
    // Every rod fits inside the 80 in panel and leaves a real drop below the fixed top.
    const rods = placedItems(result.design).filter(({ item }) => item.kind === "rod");
    expect(rods.length).toBeGreaterThan(0);
    for (const { item } of rods) expect(item.bottomIn).toBeLessThanOrEqual(studioFixedTop(result.design));
    expect(autoBuildStudioDesign(input)).toEqual(result.design);
    expect(restoreStudioDesign(JSON.stringify(result.design))).toEqual(result.design);

    const tall = room("closet", 120, 24, { roomHeightIn: 100 }).design;
    expect(studioPanelHeight(tall)).toBe(95.25);
    expect(collisionErrors(tall)).toEqual([]);
    const ids = placedItems(room("closet", 120, 96).design).map(({ item }) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("skips a part the fit rules reject when the wall genuinely runs out of room", () => {
    // Narrow reach-in: the template asks for more parts than the wall can hold, and the builder
    // reports what it left out rather than forcing it into a collision.
    const result = room("closet", 40, 24);
    expect(collisionErrors(result.design)).toEqual([]);
    expect(result.notices.some((line) => /could not be placed|left out/i.test(line))).toBe(true);
  });
});

