// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BacksplashAttributesDialog } from "./BacksplashAttributesDialog";
import type { ThreeDBacksplashHit } from "./InteractiveRoom3D";

const pickerSource = readFileSync(resolve(process.cwd(), "client/src/components/design/SurfacesPickerDialog.tsx"), "utf8");
const designerSource = readFileSync(resolve(process.cwd(), "client/src/pages/DesignTool.tsx"), "utf8");
const elevationSource = readFileSync(resolve(process.cwd(), "client/src/components/design/ElevationView.tsx"), "utf8");

const hit: ThreeDBacksplashHit = { id: "backsplash:generated:right:0:102:36:54", side: "right", start: 0, end: 102, bottom: 36, top: 54, source: "generated" };

afterEach(cleanup);

describe("backsplash extent choice controls", () => {
  it("shows Upper cabinets / End of base cabinets in the backsplash dialog and reports the choice", () => {
    const onExtentChange = vi.fn();
    render(
      <BacksplashAttributesDialog hit={hit} open onOpenChange={vi.fn()} materialName="Tile" tileSize={null} heightMode="standard" onHeightModeChange={vi.fn()} extentMode="uppers" onExtentChange={onExtentChange} onChangeTile={vi.fn()} onDelete={vi.fn()} />,
    );
    expect(screen.getByTestId("backsplash-attributes-extent").textContent).toContain("Backsplash runs to:");
    expect(screen.getByTestId("backsplash-attributes-extent-uppers").getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByTestId("backsplash-attributes-extent-bases").getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(screen.getByText("End of base cabinets"));
    expect(onExtentChange).toHaveBeenCalledWith("bases");
  });

  it("hides the dialog control when no handler is wired", () => {
    render(<BacksplashAttributesDialog hit={hit} open onOpenChange={vi.fn()} materialName="Tile" tileSize={null} heightMode="standard" onHeightModeChange={vi.fn()} onChangeTile={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.queryByTestId("backsplash-attributes-extent")).toBeNull();
  });

  it("puts the same two-button choice next to wall tile coverage in the Surfaces picker, hidden when the backsplash is Off", () => {
    expect(pickerSource).toContain('data-testid="backsplash-extent-control"');
    expect(pickerSource).toContain("Backsplash runs to:");
    expect(pickerSource).toContain('onBacksplashExtentModeChange("uppers")}>Upper cabinets</Button>');
    expect(pickerSource).toContain('onBacksplashExtentModeChange("bases")}>End of base cabinets</Button>');
    expect(pickerSource).toContain("{onBacksplashExtentModeChange && (isBathroom || backsplashEnabled) && (");
    expect(pickerSource.indexOf("Wall tile coverage")).toBeLessThan(pickerSource.indexOf("Backsplash runs to:"));
  });

  it("saves, restores, undoes, resets and prices the choice with the design (default upper cabinets)", () => {
    expect(designerSource).toContain('const [backsplashExtentMode, setBacksplashExtentMode] = useState<BacksplashExtentMode>("uppers");');
    // Saved with the 3D presentation and the local draft, restored by every load path with a missing value meaning uppers.
    expect(designerSource).toMatch(/threeDPresentationForSave = useMemo\(\(\) => \(\{[\s\S]{0,400}backsplashExtentMode,/);
    expect(designerSource).toContain("setBacksplashExtentMode(normalizeBacksplashExtentMode(savedPresentation?.backsplashExtentMode));");
    expect(designerSource).toContain("setBacksplashExtentMode(normalizeBacksplashExtentMode(d.threeDPresentation?.backsplashExtentMode));");
    expect(designerSource).toContain("setBacksplashExtentMode(normalizeBacksplashExtentMode(d.backsplashExtentMode));");
    expect(designerSource).toContain("setBacksplashExtentMode(normalizeBacksplashExtentMode(snapshot.backsplashExtentMode));");
    expect(designerSource).toContain('setBacksplashExtentMode("uppers");');
    // Both takeoff calls follow the choice.
    expect(designerSource.match(/countertopBacksplashHeightIn,\s*backsplashExtentMode,\s*\)\)/g)?.length).toBe(2);
    // Both 3D mounts, both elevation mounts, the picker and the dialog receive it.
    expect(designerSource.match(/backsplashExtentMode=\{backsplashExtentMode\}/g)?.length).toBe(5);
    expect(designerSource).toContain("onBacksplashExtentModeChange={setBacksplashExtentMode}");
    expect(designerSource).toContain("onExtentChange={setBacksplashExtentMode}");
    expect(elevationSource).toContain("threeDBacksplashCoverageIntervals(elevationCabinets, room, side, openings, backsplashExtentMode)");
  });
});
