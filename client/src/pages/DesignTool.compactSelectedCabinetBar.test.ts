import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync(new URL("./DesignTool.tsx", import.meta.url), "utf8");
const renderer = readFileSync(new URL("../components/design/InteractiveRoom3D.tsx", import.meta.url), "utf8");

describe("compact selected-cabinet tan toolbar", () => {
  it("keeps the desktop selected-cabinet dock on the same tan row instead of forcing a second full-width strip", () => {
    const dock = source.slice(source.indexOf('data-testid="designer-selected-cabinet-dock"') - 80, source.indexOf('data-testid="designer-selected-cabinet-dock"') + 180);
    expect(source).toContain('data-testid="selected-cabinet-toolbar"');
    expect(dock).toContain("flex min-w-0 flex-1 flex-wrap items-center gap-1");
    expect(dock).not.toContain("basis-full");
    expect(source).toContain('className="flex shrink-0 flex-wrap items-center gap-1 border-b border-[#d4a75a]/35 bg-[#f7f5f0] px-2 py-0.5"');
  });

  it("uses one compact door thumbnail in the tan toolbar and keeps readable finish-menu samples", () => {
    expect(source).toContain('compact\n                    photoUrl={identity.photoUrl}');
    expect(source).toContain('h-7 w-7 rounded border border-neutral-200 bg-white object-contain');
    expect(source).toContain('<SelectValue placeholder={t("dt_cx_match_design")}>');
    expect(source).toContain('<DoorStyleSwatch style={s} className="h-12 w-9 shrink-0 rounded border border-border object-cover" />');
  });

  it("starts the docked cabinet inspector collapsed, keeps one delete control, and hides customer placement telemetry", () => {
    expect(renderer).toContain("const [selectedCabinetInspectorExpanded, setSelectedCabinetInspectorExpanded] = useState(false);");
    expect(renderer).toContain("showSelectedCabinetTelemetry = false");
    expect(renderer).toContain("const staffTelemetryOpen = Boolean(showSelectedCabinetTelemetry && selectedCabinetInspectorExpanded);");
    expect(renderer).toContain("{wallFitText && wallFit && (!dockInToolbar || staffTelemetryOpen) &&");
    expect(renderer).toContain('data-testid="three-d-remove-cabinet"');
    expect(renderer).not.toContain('data-testid="three-d-delete-selected"');
    expect(renderer).not.toContain('data-testid="three-d-delete-selected-compact"');
    expect(source).toContain("showSelectedCabinetTelemetry={isAdmin}");
  });
});
