import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("./DesignTool.tsx", import.meta.url), "utf8");

describe("Designer Compact Workspace", () => {
  it("automatically converts desktop sidebars into drawers on small laptop widths", () => {
    expect(source).toContain("const isSmallLaptop = useIsMobile(1440)");
    expect(source).toContain("const panelDrawerMode = isMobile || isCompactWorkspace");
    expect(source).toContain("isMobile={panelDrawerMode}");
  });

  it("keeps manual canvas, catalog, and price controls available in compact mode", () => {
    expect(source).toContain("Focus canvas");
    expect(source).toContain("Show panels");
    expect(source).toContain('data-testid="compact-workspace-show-panels-trigger"');
    expect(source).toContain('aria-label={isCompactWorkspace ? "Show Catalog and Price & cart panels beside the canvas"');
    expect(source).toContain('paletteType === "closetparts" ? "Add closet parts" : "Add cabinet"');
    expect(source).toContain(') : "Catalog"}');
    expect(source).toContain('data-testid="tablet-running-total"');
    expect(source).toContain('DesignerToolbarStackedLabel text="Price & cart"');
    expect(source).not.toContain('DesignerToolbarStackedLabel text="2022 List"');
    expect(source).not.toContain('DesignerToolbarStackedLabel text="MasterTrac List"');
    expect(source).not.toContain('data-testid="tablet-mastertrac-reference-total"');
  });

  it("routes positioned Closet drawer/shoe/rod mixes to their own 3D/elevation", () => {
    expect(source).toContain('board.masterTracStorageItems?.some((item) => item.kind !== "shelf")');
    expect(source).toContain('if (rodTowerBoard) return <MasterTracRod3D');
    expect(source).toContain('rodTowerBoard ? <MasterTracRodElevation');
    expect(source).toContain('const total = useMemo(() => calculateCartSubtotal(cartableLines)');
    expect(source).not.toContain('data-testid="mastertrac-list-subtotal"');
    expect(source).not.toContain("2022 List · reference");
  });

  it("reveals the design after a successful connected Closet tower placement on a phone or tablet", () => {
    const start = source.indexOf("const commitMasterTracTower = useCallback(");
    const end = source.indexOf("const interactive3dOrderSummary", start);
    expect(start).toBeGreaterThan(0);
    expect(end).toBeGreaterThan(start);
    const commit = source.slice(start, end);
    expect(commit).toContain('if (isMobile) { justPlacedRef.current = true; setCabEditSheetOpen(false); }');
    expect(commit).toContain('setViewMode("threeD");');
    expect(commit).toContain('setTowerDialog(null);\n    if (panelDrawerMode) setMobilePanel(null);');
  });

  it("navigates a Closet selection on /design straight to Closet Studio without listing MasterTrac parts", () => {
    const chooser = source.slice(source.indexOf("{ROOM_TYPES.map((rt) => ("), source.indexOf('data-testid="closet-studio-handoff"'));
    expect(chooser).toContain('if (rt.value === "closet")');
    expect(chooser).toContain("openClosetStudio()");
    expect(source).toContain("navigate(closetStudioHref);");
    expect(source).toContain('const closetStudioHref = affiliateSlug ? `/store/${encodeURIComponent(affiliateSlug)}/closet` : "/closet"');
    expect(source).toContain("onClosetSelect={() => {");
    expect(source).toContain('if (requestedDesignerRoom(search) !== "closet") return;');
    expect(source).toContain("if (loadDesignId != null) return;");
    expect(source).toContain('data-testid="closet-studio-handoff"');
    expect(source).toContain('data-testid="open-closet-studio-from-legacy"');
    expect(source).toContain("Open Closet Studio");
    expect(source).toContain('const showClosetStudioHandoff = roomType === "closet" || paletteType === "closetparts"');
    expect(source).toContain('if (paletteType === "closetparts") return null;');
    expect(source).not.toContain('data-testid="mastertrac-palette-header"');
    expect(source).not.toContain("WoodTrac MasterTrac");
    expect(source).not.toContain("454 manufacturer SKUs");
    expect(source).not.toContain('data-testid="mastertrac-palette-about"');
    expect(source).not.toContain("Plan connected towers");
    expect(source).not.toContain("Choose a bedroom closet room template");
    expect(source).not.toContain('aria-label="MasterTrac finish filter"');
    expect(source).not.toContain('data-testid={`mastertrac-sku-${product.sku}`}');
    expect(source).not.toContain('(["closetparts", "base", "corner", "wall", "tall", "appliance", "opening", "panel", "accessory"] as const)');
    expect(source).toContain('data-testid="catalog-distributor-picker"');
  });

  it("keeps the compact desktop toolbar non-scrolling and preserves direct materials and surfaces access", () => {
    expect(source).toContain('designer-top-toolbar border-b border-border bg-card px-2 py-1 flex flex-wrap');
    expect(source).toContain('data-testid="compact-workspace-materials-trigger"');
    expect(source).toContain('title="View every cabinet, material, fixture, and part in this design"');
    expect(source).toContain('data-testid="compact-workspace-surfaces-trigger"');
    expect(source).toContain('title="Choose flooring, countertops, backsplash, faucets, and sinks"');
    expect(source).toContain('onClick={() => openMaterialsList()}');
    expect(source).toContain('setPaletteType("surfaces");');
    expect(source).toContain('setMobilePanel("catalog");');
  });

  it("keeps the active placement wall and every floor-plan view reachable in compact mode", () => {
    expect(source).toContain('data-testid="compact-workspace-wall-selector"');
    expect(source).toContain('aria-label="Placement wall"');
    expect(source).toContain('data-testid="compact-workspace-view-selector"');
    expect(source).toContain('aria-label="Floor plan view"');
    expect(source).toContain('<option value="plan">Plan</option>');
    expect(source).toContain('<option value="elevation">Elevation</option>');
    expect(source).toContain('<option value="threeD"');
    expect(source).not.toContain('<option value="split">Split</option>');
  });

  it("keeps More and Island Zone visible in the compact toolbar while removing the duplicate 3D shortcut", () => {
    expect(source).toContain('data-testid="compact-workspace-more-trigger"');
    expect(source).toContain('data-testid="compact-workspace-island-zone-trigger"');
    expect(source).toContain("onClick={openOrCreateIsland}");
    expect(source).toContain("onClick={() => setMoreSheetOpen((open) => !open)}");
    expect(source).toContain('data-testid="compact-workspace-more-trigger"\n              className={`hidden lg:inline-flex shrink-0');
    expect(source).toContain('data-testid="compact-workspace-island-zone-trigger"\n              className={`${isTabletWorkspace ? "hidden" : "hidden lg:inline-flex"} shrink-0`}');
    expect(source).toContain("!isCompactWorkspace && moreToolsPortalElement");
  });

  it("gives a selected movable cabinet an explicit, keyboard-reachable Move entry in compact mode", () => {
    expect(source).toContain('data-testid="compact-workspace-move-trigger"');
    expect(source).toContain('aria-controls="compact-workspace-move-controls"');
    expect(source).toContain('data-testid="compact-workspace-move-controls"');
    expect(source).toContain('aria-label="Move selected cabinet directions"');
    expect(source).toContain("canShowCompactMoveControl && compactMoveControlsOpen");
  });

  it("keeps the complete cabinet Attributes editor directly reachable on every tablet and desktop touch workspace", () => {
    expect(source).toContain('data-testid="desktop-touch-attributes-trigger"');
    expect(source).toContain("!isMobile && !measureMode");
    expect(source).toContain("onClick={() => openAttributes(selectedCab.uid)}");
    expect(source).toContain("Open every property for this cabinet, including exact wall position and corner clearance");
  });

  it("puts a touch-safe Lock/Unlock action beside the selected cabinet controls", () => {
    expect(source).toContain('data-testid="tablet-cabinet-lock-toggle"');
    expect(source).toContain("!measureMode && (");
    expect(source).toContain("aria-pressed={Boolean(selectedCab.locked)}");
    expect(source).toContain("toggleCabinetLock(selectedCab.uid)");
    expect(source).toContain('selectedCab.locked ? "Unlock" : "Lock"');
    expect(source).toContain("if (cabinet.locked)");
    expect(source).toContain("if (current.locked)");
  });

  it("keeps Save design on the main toolbar and does not repeat it on the selected cabinet", () => {
    const contextualStart = source.indexOf("{/* Contextual row:");
    const contextualEnd = source.indexOf("{isBaseBlindCorner(selectedCab)", contextualStart);
    const contextualRow = source.slice(contextualStart, contextualEnd);

    expect(contextualStart).toBeGreaterThan(-1);
    expect(contextualEnd).toBeGreaterThan(contextualStart);
    expect(contextualRow).not.toContain('data-testid="selected-cabinet-save-design"');
    expect(contextualRow).not.toContain("Save design");
    expect(source).toContain('data-testid="designer-save-design"');
    expect(source).toContain('title="Save design"');
  });

  it("shows the exact live placement-conflict count on every Materials launcher without hiding the action", () => {
    expect(source).toContain('const materialsConflictCount = conflictUids.size;');
    expect(source).toContain('data-testid="materials-conflict-count-badge"');
    expect(source).toContain('function MaterialsConflictShortcut({');
    expect(source).toContain('data-testid="compact-workspace-materials-trigger"');
    expect(source).toContain('<MaterialsConflictShortcut count={materialsConflictCount}');
    expect(source).toContain('data-testid="tablet-more-materials-trigger"');
  });

  it("opens conflicts-only when the visible Materials conflict badge is tapped, while the Materials label still opens every row", () => {
    expect(source).toContain('const openMaterialsList = (initialConflictsOnly = false) => {');
    expect(source).toContain('setMaterialsListInitialConflictsOnly(initialConflictsOnly);');
    expect(source).toContain('data-materials-conflict-badge="true"');
    expect(source).toContain('onOpenConflicts={() => openMaterialsList(true)}');
    expect(source).toContain('aria-label={`Open Materials & Parts with ${conflictLabel} only`}');
    expect(source).toContain('initialConflictsOnly={materialsListInitialConflictsOnly}');
  });

  it("keeps the automatic-save timestamp compact and accessible in the Designer toolbar", () => {
    expect(source).toContain('data-testid="designer-automatic-save-status"');
    expect(source).toContain('role="status"');
    expect(source).toContain('aria-live="polite"');
    expect(source).toContain("Saved automatically {new Date(automaticSaveAt).toLocaleTimeString");
  });

  it("shows readable door thumbnails in each selected-cabinet Match design choice", () => {
    const contextualStart = source.indexOf("{/* Contextual row:");
    const contextualEnd = source.indexOf("{isBaseBlindCorner(selectedCab)", contextualStart);
    const contextualRow = source.slice(contextualStart, contextualEnd);

    expect(contextualStart).toBeGreaterThan(-1);
    expect(contextualEnd).toBeGreaterThan(contextualStart);
    expect(contextualRow).toContain('data-testid="selected-cabinet-finish-option"');
    expect(contextualRow).toContain('<DoorStyleSwatch style={s} className="h-12 w-9 shrink-0 rounded border border-border object-cover" />');
    expect(contextualRow).toContain('aria-label={`${affiliateStyleName(s)} door thumbnail`}');
  });

  it("uses a broad tablet overlay and two-column cabinet browsing instead of a narrow catalog panel", () => {
    expect(source).toContain('w-[min(840px,96vw)]');
    expect(source).toContain("sm:max-w-[min(840px,96vw)]");
    expect(source).toContain('className={isCompactWorkspace ? "grid grid-cols-1 gap-2 @min-[32rem]:grid-cols-2" : undefined}');
    expect(source).toContain("Cabinet catalog — tablet view");
  });
});
