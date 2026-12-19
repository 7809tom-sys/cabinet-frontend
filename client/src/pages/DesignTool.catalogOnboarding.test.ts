import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync(new URL("./DesignTool.tsx", import.meta.url), "utf8");

describe("fresh room catalog onboarding", () => {
  it("opens the distributor and door-style gate after room selection", () => {
    expect(source).toContain("const [catalogSetupOpen, setCatalogSetupOpen] = useState(false);");
    expect(source).toContain("const handleRoomLayoutSelected = useCallback((layoutPresetId: string) => {");
    expect(source).toContain("window.setTimeout(() => setCatalogSetupOpen(true), 0);");
    expect(source).toContain("onLayoutSelected={handleRoomLayoutSelected}");
    expect(source).toContain('data-testid="fresh-room-catalog-setup"');
  });

  it("requires distributor before door style and blocks the designer until both are selected", () => {
    expect(source).toContain('data-testid="fresh-room-distributor-step"');
    expect(source).toContain('data-testid="fresh-room-door-style-step"');
    expect(source).toContain('aria-label="Choose cabinet distributor"');
    expect(source).toContain('aria-label="Choose door style"');
    expect(source).toContain("Choose your cabinet vendor and color");
    expect(source).toContain("Door style / color");
    expect(source).toContain("disabled={catalogDistributorId == null || displayUniqueDoorStyles.length === 0}");
    expect(source).toContain("disabled={catalogDistributorId == null || styleId == null}");
    // The gate is modal over the whole Designer, so it must never refuse its own
    // close paths. It used to swallow outside taps; it now closes on them, and
    // offers an explicit "Not now" for a customer who is not ready to choose.
    expect(source).toContain('data-testid="fresh-room-catalog-setup-skip"');
    const gateStart = source.indexOf('data-testid="fresh-room-catalog-setup"');
    const gateBlock = source.slice(gateStart, source.indexOf("</Dialog>", gateStart));
    expect(gateBlock).not.toContain("onPointerDownOutside");
  });

  it("pins the action buttons under the scrolling vendor and door content", () => {
    const gateStart = source.indexOf('data-testid="fresh-room-catalog-setup"');
    const gate = source.slice(gateStart, source.indexOf("</Dialog>", gateStart));
    expect(gate).toContain("flex max-h-[min(92dvh,900px)] w-full max-w-3xl flex-col gap-0 overflow-hidden p-0");
    expect(gate).toContain("min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-6 py-4");
    expect(gate).toContain("shrink-0 flex-row items-center gap-3 border-t bg-background px-6 py-4");
    expect(gate).not.toContain('className="w-full bg-[#a87f33]');
  });

  it("hands the chosen catalog into the normal cabinet catalog", () => {
    expect(source).toContain('setPaletteType("base");');
    expect(source).toContain('toast.success("Catalog ready. Choose a cabinet to begin your design.")');
  });

  it("shows a scrollable door-card grid and selects a style from the sample photo", () => {
    const selectorStart = source.indexOf('data-testid="fresh-room-door-style-step"');
    const selectorEnd = source.indexOf('data-testid="fresh-room-door-style-preview"', selectorStart);
    const selector = source.slice(selectorStart, selectorEnd);

    expect(selectorStart).toBeGreaterThan(-1);
    expect(selectorEnd).toBeGreaterThan(selectorStart);
    expect(selector).toContain('data-testid="fresh-room-door-style-option"');
    expect(selector).toContain('aria-label={`${name} door thumbnail`}');
    expect(selector).toContain('const photoUrl = preferredDoorReferenceUrl(style);');
    expect(selector).toContain('alt={`${name} door sample`}');
    expect(selector).toContain('setSlotStyle("A", style.id)');
    expect(selector).toContain('aria-pressed={selected}');
    expect(selector).toContain("overflow-y-auto");
    expect(selector).toContain("<DoorSamplePhoto url={photoUrl} alt={`${name} door sample`} className=\"h-36 w-full\" />");
    expect(selector).not.toContain("Choose a distributor first");
    expect(source).toContain("cabinetStyleStepCopy(cabinetStylePopupPurpose)");
    expect(source).not.toContain("Your room is ready");
    expect(source).toContain('loading="lazy"');
    expect(source).toContain("object-contain");
  });

  it("shows the selected door and drawer sample above the continue button", () => {
    const previewStart = source.indexOf('data-testid="fresh-room-door-style-preview"');
    const footerStart = source.indexOf("<DialogFooter>", previewStart);
    const preview = source.slice(previewStart, footerStart);

    expect(previewStart).toBeGreaterThan(-1);
    expect(footerStart).toBeGreaterThan(previewStart);
    expect(preview).toContain("<StyleSamplePreview");
    expect(preview).toContain("showImageCheck={isAdmin}");
    expect(preview).toContain("finish={activeFinish}");
    expect(preview).not.toContain("h-52");
    expect(preview).not.toContain("activeDrawerSampleUrl");
    expect(source).toContain("preferredDrawerReferenceUrl(style)");
  });

  it("stacks the selected cabinet door photo, style name, and distributor on desktop and mobile", () => {
    const identityCount = source.split('data-testid="selected-cabinet-door-identity"').length - 1;
    expect(identityCount).toBe(1);
    expect(source).toContain("<SelectedCabinetDoorIdentity");
    expect(source.split("<SelectedCabinetDoorIdentity").length - 1).toBe(2);
    expect(source).toContain("h-16 w-12 rounded border border-neutral-200 bg-white object-contain");
    expect(source).toContain('className={compact ? "h-7 w-7 rounded border border-neutral-200 bg-white object-contain" : "h-16 w-12 rounded border border-neutral-200 bg-white object-contain"}');
    expect(source).toContain("<SelectedCabinetDoorIdentity\n                    compact");
    expect(source).toContain('data-testid="selected-cabinet-door-distributor"');
    expect(source).toContain("text-[10px] leading-tight text-muted-foreground");
    expect(source).toContain("const activeStyleDistributorName = useMemo(");
    expect(source).toContain("distributorNameById.get(distributorId)");
    expect(source).toContain("styleDistributorId ?? catalogDistributorId");
    expect(source).toContain('data-testid="selected-cabinet-door-color-chip"');
    expect(source).not.toContain('className="h-9 w-9 rounded border border-border object-cover"');
    expect(source).not.toContain("hidden md:inline text-[10px] leading-tight text-muted-foreground");
  });
});
