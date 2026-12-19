import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync(new URL("./DesignTool.tsx", import.meta.url), "utf8");
const designActionsSource = readFileSync(new URL("../components/design/DesignActions.tsx", import.meta.url), "utf8");
const roomSizeSource = readFileSync(new URL("../components/design/RoomSizeControl.tsx", import.meta.url), "utf8");
const planCanvasSource = readFileSync(new URL("../components/design/PlanCanvas.tsx", import.meta.url), "utf8");

describe("designer toolbar layout", () => {
  it("keeps the More-menu portal state hook inside the Design Tool component", () => {
    const hook = source.indexOf("const [moreToolsPortalElement, setMoreToolsPortalElement] = useState");
    const verifiedGate = source.indexOf("if (!verified)");

    expect(hook).toBeGreaterThan(-1);
    expect(hook).toBeLessThan(verifiedGate);
  });

  it("keeps one AI consultant control and one labeled primary 3D switch", () => {
    expect(source.match(/<ConsultantRoomControl/g)).toHaveLength(1);
    expect(source.match(/data-testid="switch-to-3d-view"/g)).toHaveLength(1);
    expect(source).not.toContain('> 3D</Button>');
    expect(source).not.toContain('title="Show the synchronized 3D designer canvas"');
  });

  it("uses the labeled Wall dropdown instead of duplicate wall tabs and an icon-only auto-fill button", () => {
    expect(source.match(/data-testid="compact-workspace-wall-selector"/g)).toHaveLength(1);

    const desktopToolbarStart = source.indexOf("{/* Wall selection lives in the labeled Wall dropdown above. */}");
    const desktopToolbarEnd = source.indexOf("{/* Save Design", desktopToolbarStart);
    const desktopToolbar = source.slice(desktopToolbarStart, desktopToolbarEnd);

    expect(desktopToolbarStart).toBeGreaterThan(-1);
    expect(desktopToolbarEnd).toBeGreaterThan(desktopToolbarStart);
    expect(desktopToolbar).not.toContain("room.customWalls.map");
    expect(desktopToolbar).not.toContain("onClick={autoFillActiveWall}");
  });

  it("removes the highlighted duplicate Hybrid, Corner, Save, and selected-delete desktop controls", () => {
    expect(source).not.toContain('onClick={() => setViewMode("hybrid")}');
    expect(source).not.toContain('onClick={() => setViewMode("corner")}');
    expect(designActionsSource).not.toContain('title={t("dt_act_save_btn")}');

    const desktopActionsStart = source.indexOf("{/* Desktop action cluster */}");
    const desktopActionsEnd = source.indexOf("{/* Lock Cabs */}", desktopActionsStart);
    const desktopSelectedActions = source.slice(desktopActionsStart, desktopActionsEnd);
    expect(desktopSelectedActions).not.toContain("onClick={deleteSelected}");

    expect(source).toContain('title="Save design"');
    expect(source).toContain("onClick={clearCurrentDesign}");
    expect(source).toContain("onRemoveCabinet={deleteCabinet}");
  });

  it("renders the desktop More menu into the slot beside the distributor selector", () => {
    const distributorRow = source.indexOf("Distributor selector and relocated desktop More menu");
    const slot = source.indexOf('data-testid="catalog-more-tools-slot"');
    const portal = source.indexOf("moreToolsPortalElement && createPortal(");
    const trigger = source.indexOf('title="More tools"');

    expect(distributorRow).toBeGreaterThan(-1);
    expect(slot).toBeGreaterThan(distributorRow);
    expect(portal).toBeGreaterThan(-1);
    expect(trigger).toBeGreaterThan(portal);
  });

  it("keeps one Wall tab and removes the redundant visible Wall By Ht tab", () => {
    const tabsStart = source.indexOf("{/* Catalog tabs.");
    const tabsEnd = source.indexOf(").map((tab) => (", tabsStart);
    const visibleTabs = source.slice(tabsStart, tabsEnd);

    expect(visibleTabs).toContain('"wall"');
    expect(visibleTabs).not.toContain('"wallht"');
    // Preserve the legacy internal mapping so a hot-reloaded old selection still
    // resolves to the normal Wall catalog rather than issuing an invalid query.
    expect(source).toContain('paletteType === "wallht"');
  });

  it("removes redundant desktop cabinet adjustment controls while preserving the attributes workflow", () => {
    const contextualStart = source.indexOf("{/* Contextual row:");
    const contextualEnd = source.indexOf("{isBaseBlindCorner(selectedCab)", contextualStart);
    const desktopSelectedStrip = source.slice(contextualStart, contextualEnd);

    expect(desktopSelectedStrip).not.toContain("<WallPicker");
    expect(desktopSelectedStrip).not.toContain("<DimStepper");
    expect(desktopSelectedStrip).not.toContain("adjustMountHeight(");
    expect(source).toContain("<CabinetAttributesDialog");
    expect(source).toContain("onMoveCabinet={cabinetsLocked ? undefined : moveCabinetFrom3D}");
  });

  it("keeps Materials & Parts as direct toolbar actions and removes every More-menu duplicate", () => {
    // Three direct desktop/mobile actions plus the tablet Workspace row use the
    // same all-items opener; the red count remains a separate shortcut.
    expect(source).toContain('const openMaterialsList = (initialConflictsOnly = false) => {');
    expect(source).toContain('data-testid="compact-workspace-materials-trigger"');
    expect(source).toContain('data-testid="tablet-more-materials-trigger"');
    expect(source).toContain('ariaLabel="Materials"');
    expect(source).toContain('DesignerToolbarStackedLabel text="Materials & Parts"');
    expect(source).not.toContain("Materials &amp; Parts List");
  });

  it("keeps island placement controls in a collapsed side panel instead of over the canvas", () => {
    expect(source).toContain("const [islandPlacementPanelExpanded, setIslandPlacementPanelExpanded]");
    expect(source).toContain('data-testid="island-placement-panel-toggle"');
    expect(source).toContain('aria-controls="island-placement-side-panel"');
    expect(source).toContain('data-testid="island-placement-side-panel"');
    expect(source).toContain('className="absolute right-3 top-14 z-40 flex max-h-[calc(100%-4.5rem)] flex-col items-end gap-2 overflow-y-auto overscroll-contain sm:top-16"');
    expect(source).not.toContain('sm:left-1/2 sm:right-auto sm:-translate-x-1/2');
  });

	it("keeps Room Size visible in compact desktop workspace and reachable on mobile", () => {
	  expect(source).toContain('className={`${isTabletWorkspace ? "hidden" : "hidden lg:block"}`} title={roomPlanLockTitle} data-testid="toolbar-room-size"');
  // Tablets fold Room Size into the More tools sheet instead.
  expect(source).toContain('data-testid="tablet-more-room-size"');
	  expect(roomSizeSource).toContain('aria-label="Open room size"');
	  expect(roomSizeSource).toContain('<DesignerToolbarStackedLabel text="Room size" />');
	  expect(source).toContain("<RoomSizeControl");
	});

	  it("ghosts Layout and Room size while a design is on the plan", () => {
	    expect(source).toContain("const designInProgress = placed.length > 0;");
	    expect(source).toContain("const roomPlanLocked = layoutLocked || designInProgress;");
	    expect(source).toContain('"Clear the design to change the layout or room size."');
	    expect(source).toContain('data-testid="toolbar-room-layout"');
	    expect(source).toContain("disabled={roomPlanLocked}");
	    expect(source).toContain("title={roomPlanLockTitle}");
	    const layoutButton = source.slice(source.indexOf('data-testid="toolbar-room-layout"') - 120, source.indexOf('data-testid="toolbar-room-layout"') + 280);
	    expect(layoutButton).toContain("onClick={() => setLayoutStarterOpen(true)}");
	    expect(layoutButton).toContain("disabled={roomPlanLocked}");
	    // Color, then layout, then room size still open on an empty plan. Those
	    // openers are not gated on the toolbar lock.
	    const colorFollowUp = source.slice(source.indexOf("if (followUp === \"room-layout\") {"), source.indexOf("toast.success(\"Catalog ready."));
	    expect(colorFollowUp).toContain("setLayoutStarterOpen(true);");
	    expect(colorFollowUp).not.toContain("roomPlanLocked");
	    expect(source).toContain("const revealRoomSizePrompt = useCallback(() => {");
	    expect(source).toContain("setRoomSizePromptOpen(true)");
	  });

	  it("keeps Plan, 3D, front view, and split together in the desktop view switch", () => {
	    const viewSwitch = source.indexOf('data-testid="primary-floor-plan-3d-switch"');
	    const colorPicker = source.indexOf("<ColorStyleQuickPicker", viewSwitch);
	    const group = source.slice(viewSwitch, colorPicker);
	    const plan = group.indexOf('data-testid="switch-to-floor-plan"');
	    const threeD = group.indexOf('data-testid="switch-to-3d-view"');
	    const front = group.indexOf('aria-label={t("dt_sh_front_view")}');
	    const split = group.indexOf('aria-label={t("dt_sh_split")}');
	    expect(viewSwitch).toBeGreaterThan(-1);
	    expect(colorPicker).toBeGreaterThan(viewSwitch);
	    expect(plan).toBeGreaterThan(-1);
	    expect(threeD).toBeGreaterThan(plan);
	    expect(front).toBeGreaterThan(threeD);
	    expect(split).toBeGreaterThan(front);
	    expect(group).toContain('title={t("dt_sh_front_view")}');
	    expect(group).toContain('title={t("dt_sh_split")}');
	    expect(group).toContain('designer-toolbar-short-label"><DesignerToolbarStackedLabel text="Front"');
	    expect(group).toContain('designer-toolbar-short-label"><DesignerToolbarStackedLabel text="Split"');
	    expect(source).not.toContain("bg-muted/30 p-0.5 gap-0.5");
	  });

	  it("gives every compact top-toolbar icon a hover label and accessible name", () => {
	  const iconControlsStart = source.indexOf("{/* Elevation, split, and island-only precision views. */}");
	  const iconControlsEnd = source.indexOf("{/* Mobile: icon-only compact buttons in top bar */}", iconControlsStart);
	  const iconControls = source.slice(iconControlsStart, iconControlsEnd);

	  expect(iconControls).toContain('title={t("dt_sh_front_view")}');
	  expect(iconControls).toContain('aria-label={t("dt_sh_front_view")}');
	  expect(iconControls).toContain('title={t("dt_sh_split")}');
	  expect(iconControls).toContain('aria-label={t("dt_sh_split")}');
	  expect(iconControls).toContain('title={currentSavedDesignId != null ? "Update this saved design" : "Save this design"}');
	  expect(iconControls).toContain('aria-label={currentSavedDesignId != null ? "Update design" : "Save design"}');
	  expect(iconControls).toContain('title="Start new design (clears all cabinets)"');
	  expect(iconControls).toContain('aria-label="Start new design and clear all cabinets"');
	  expect(iconControls).toContain('title="Export high-resolution Floor Plan image"');
	  expect(iconControls).toContain('aria-label="Export high-resolution Floor Plan image"');
	  expect(iconControls).toContain('title="Export dimensioned Floor Plan as PDF"');
	  expect(iconControls).toContain('aria-label="Export dimensioned Floor Plan as PDF"');
	});

	  it("offers one-click whole-drawing rotation in the Floor Plan canvas for explicit custom wall rooms", () => {
	    expect(source).toContain("onRotateDrawing={isPolygonRoom ? rotateDrawingClockwise : undefined}");
	    expect(source).toContain("drawingRotationDisabled={layoutLocked}");
	    expect(source).toContain("rotateCustomPlanClockwise({");
	    const rotationHandler = source.slice(source.indexOf("const rotateDrawingClockwise"), source.indexOf("// Backsplash material"));
	    expect(rotationHandler).toContain("roomRef.current = rotated.room;");
	    expect(rotationHandler.indexOf("roomRef.current = rotated.room;")).toBeLessThan(rotationHandler.indexOf("setPlaced(rotated.cabinets);"));
	  });


	  it("keeps wall visibility in the one responsive Floor Plan action rail", () => {
	    // Two PlanCanvas call sites plus the synchronized 3D-view visibility control.
	    expect(source.match(/onToggleWallLayer=\{\(\) => setShowWallLayer/g)).toHaveLength(3);
	    expect(source).not.toContain('data-testid="floor-plan-wall-layer-control"');
	    expect(planCanvasSource).toContain('data-testid="floor-plan-wall-layer-toggle"');
	    expect(planCanvasSource).toContain('aria-label={showWallLayer ? "Hide wall cabinets in this Floor Plan view" : "Show wall cabinets in this Floor Plan view"}');
	    expect(planCanvasSource).toContain('<span className="max-[300px]:hidden sm:hidden">Walls</span>');
	    expect(planCanvasSource).toContain('<span className="hidden min-[360px]:inline">Measurements</span>');
	    expect(planCanvasSource).toContain('<RotateCw className="h-4 w-4" /> <span className="max-[300px]:hidden">Rotate</span>');
	  });

	  it("gives the pricing door card a full name, side-by-side actions, and a quiet sold-by line", () => {
	    const cardStart = source.indexOf('data-testid="pricing-door-card"');
	    const cardEnd = source.indexOf('id="door-style-picker-card"', cardStart);
	    const card = source.slice(cardStart, cardEnd);
	    expect(cardStart).toBeGreaterThan(-1);
	    expect(card).toContain('data-testid="pricing-door-name"');
	    expect(card).toContain("h-16 w-14");
	    expect(card).not.toContain("dt_bs_door_sample");
	    expect(card).toContain("Sample door");
	    expect(card).toContain('data-testid="catalog-style-specifications-trigger"');
	    expect(card).not.toContain("Manufacturer construction details are available");
	    expect(card).toContain("Sold by");
	    expect(card).toContain('data-testid="pricing-door-change-distributor"');
	    expect(card).toContain('[data-testid="catalog-distributor-picker"] button');
	    expect(source).toContain("plainTitle");
	    expect(source).toContain("} pricing`");
	  });

	  it("moves selected-cabinet controls into the tan toolbar and drops the Selected line and pricing-header vendor button", () => {
	    expect(source).not.toContain("selectedCabInfoBarDescription");
	    expect(source).not.toContain('title="Choose cabinet company"');
	    expect(source).not.toContain("All Companies");
	    expect(source).toContain('data-testid="selected-cabinet-toolbar"');
	    expect(source).toContain('data-testid="designer-selected-cabinet-dock"');
	    expect(source).toContain('data-testid="mobile-selected-cabinet-toolbar"');
	    expect(source).toContain("selectedCabinetDockHost={selectedCabinetDockHost}");
	    expect(source).toContain('data-testid="catalog-distributor-picker"');
	    expect(source).toContain('data-testid="fresh-room-distributor-step"');
	    expect(source).toContain("chooseCatalogDistributor");
	    const renderer = readFileSync(new URL("../components/design/InteractiveRoom3D.tsx", import.meta.url), "utf8");
	    expect(renderer).toContain("return selectedCabinetDockHost ? createPortal(card, selectedCabinetDockHost) : card;");
	    expect(renderer).toContain('data-testid="three-d-selected-cabinet-dpad"');
	    expect(renderer).toContain('data-testid="three-d-move-increment"');
	    expect(renderer).toContain('data-testid="three-d-collapse-cabinet-attributes"');
	    // Tom, Dec 11 2026: "Remove this button." The 3D "Cabinet attributes" button is gone; End panels and the right-click Edit still open the dialog.
	    expect(renderer).not.toContain('data-testid="three-d-edit-cabinet"');
	    expect(renderer).toContain('data-testid="three-d-end-panel-treatment"');
	    expect(renderer).toContain("onEdit={onOpenCabinetEditor ?");
	    // Tom, Dec 11 2026: one Edit Config, admin only. The 3D row's "Admin: Edit Config" is gone;
	    // the header-row Edit Config stays, built only when isAdmin.
	    expect(renderer).not.toContain('data-testid="three-d-admin-edit-config"');
	    expect(renderer).not.toContain("Admin: Edit Config");
	    // Tom, Dec 11 2026: Lock, Collapse and Remove are icon-only, named by tooltip and aria-label.
	    expect(renderer).toContain('data-testid="three-d-collapse-cabinet-attributes" aria-expanded="true" aria-label="Collapse"');
	    expect(renderer).toContain('<TooltipContent side="bottom">Collapse</TooltipContent>');
	    expect(renderer).not.toContain('rotate-180" />Collapse</button>');
	    expect(renderer).toContain('data-testid="three-d-remove-cabinet" aria-label={fittedFillerWidthText ? "Remove filler" : "Remove"}');
	    expect(renderer).toContain('<Trash2 className="h-4 w-4" aria-hidden="true" /></button>');
	    expect(source).toContain('<TooltipContent side="bottom">{selectedCab.locked ? "Unlock" : "Lock"}</TooltipContent>');
	    expect(source).not.toContain('<LockOpen className="h-3.5 w-3.5" />}\n                  {selectedCab.locked ? "Unlock" : "Lock"}');
	    expect(source).toMatch(/const editConfigHref = isAdmin\s*\?\s*cabinetEditConfigHref\(selectedCab\.masterCode, selectedCab\.cabinetId\)\s*:\s*null;/);
	    expect(renderer).toContain('data-testid="three-d-remove-cabinet"');
	    expect(renderer).toContain('data-testid="three-d-active-wall-clearance"');
	  });

	  it("keeps mobile Door & hardware editing direct without a large layout graphic", () => {
    const sheetStart = source.indexOf("{isMobile && selectedCab && !drawMode && !measureMode && !sinkFlowCoversSelectedCabinetSheet({");
    const sheetEnd = source.indexOf("<WallPicker", sheetStart);
    const mobileCabinetSheet = source.slice(sheetStart, sheetEnd);

    expect(sheetStart).toBeGreaterThan(-1);
    expect(sheetEnd).toBeGreaterThan(sheetStart);
    expect(mobileCabinetSheet).toContain('data-testid="mobile-cabinet-door-hardware"');
    expect(mobileCabinetSheet).toContain("Door &amp; hardware");
    expect(mobileCabinetSheet).toContain('data-testid="mobile-remove-door"');
    expect(mobileCabinetSheet).toContain('aria-label={selectedCab.noDoor ? "Add door back" : "Remove door"}');
    expect(mobileCabinetSheet).toContain("supportsCenteredTopDoorPull(selectedCab)");
    expect(mobileCabinetSheet).toContain("usesRaisedFloorWallDoorPull(selectedCab)");
    expect(mobileCabinetSheet).not.toContain("DoorDrawerDiagram");
  });
});
