// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_ROOM } from "@/lib/design";
import { autoDesignWallWidthRows } from "@/lib/autoDesignAutoBuild";
import { AutoDesignDialog } from "./AutoDesignDialog";

afterEach(cleanup);

describe("AutoDesignDialog", () => {
  it("does not build until new or old construction is answered (15-rule spec, rule 11)", () => {
    const onBuild = vi.fn((): { ok: true } => ({ ok: true }));
    render(<AutoDesignDialog open onOpenChange={vi.fn()} onBuild={onBuild} />);
    fireEvent.click(screen.getByTestId("auto-design-build-submit"));
    expect(onBuild).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId("intake-construction-old"));
    fireEvent.click(screen.getByTestId("auto-design-build-submit"));
    expect(onBuild).toHaveBeenCalledWith(expect.objectContaining({ intake: expect.objectContaining({ construction: "old" }) }));
  });

  it("explains the required build order and excludes automatic specialty-base selection", () => {
    render(<AutoDesignDialog open onOpenChange={vi.fn()} onBuild={() => ({ ok: true })} />);
    const order = screen.getByTestId("auto-design-build-order").textContent ?? "";
    expect(order).toContain("1. Measured appliances and sink base");
    expect(order).toContain("2. Place the required corner cabinets automatically before any other cabinets on those walls");
    expect(order).toContain("3. Fill remaining runs with the largest practical regular base cabinets");
    expect(order).toContain("4. Place source-sized, aligned wall cabinets above");
    expect(order).toContain("Specialty bases are not selected automatically");
  });

  it("submits a skipped kitchen-use answer when the customer does not pick one", () => {
    const onBuild = vi.fn((): { ok: true } => ({ ok: true }));
    render(<AutoDesignDialog open onOpenChange={vi.fn()} onBuild={onBuild} />);
    fireEvent.click(screen.getByTestId("intake-construction-new"));
    fireEvent.click(screen.getByTestId("auto-design-build-submit"));
    expect(onBuild).toHaveBeenCalledWith(expect.objectContaining({
      kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
    }));
  });

  it("stores lots of baking with the build and does not require an answer", () => {
    const onBuild = vi.fn((): { ok: true } => ({ ok: true }));
    render(<AutoDesignDialog open onOpenChange={vi.fn()} onBuild={onBuild} />);
    fireEvent.click(screen.getByLabelText("Lots of baking"));
    fireEvent.click(screen.getByTestId("intake-construction-new"));
    fireEvent.click(screen.getByTestId("auto-design-build-submit"));
    expect(onBuild).toHaveBeenCalledWith(expect.objectContaining({
      kitchenUsage: { uses: ["baking"], skipped: false, acceptedSuggestionIds: [] },
    }));
  });

  it("submits the selected wall-cabinet height as a real build input", () => {
    const onBuild = vi.fn((): { ok: true } => ({ ok: true }));
    render(<AutoDesignDialog open onOpenChange={vi.fn()} onBuild={onBuild} />);

    expect(screen.getByText("Wall-cabinet height")).toBeTruthy();
    fireEvent.click(screen.getByTestId("intake-construction-new"));
    fireEvent.click(screen.getByTestId("auto-design-build-submit"));

    expect(onBuild).toHaveBeenCalledWith(expect.objectContaining({
      wallCabinetHeightIn: 30,
      sinkBaseWidthIn: 36,
      dishwasherSide: "right",
      skipDishwasher: false,
    }));
  });

  it("submits no dishwasher when that side is chosen and still offers left and right", () => {
    const onBuild = vi.fn((): { ok: true } => ({ ok: true }));
    const onDishwasherSideChange = vi.fn();
    render(<AutoDesignDialog open onOpenChange={vi.fn()} onBuild={onBuild} onDishwasherSideChange={onDishwasherSideChange} />);

    fireEvent.click(screen.getByLabelText("Dishwasher side"));
    expect(screen.getByRole("option", { name: "Left of sink" })).toBeTruthy();
    expect(screen.getByRole("option", { name: "Right of sink" })).toBeTruthy();
    fireEvent.click(screen.getByRole("option", { name: "No dishwasher" }));
    fireEvent.click(screen.getByTestId("intake-construction-new"));
    fireEvent.click(screen.getByTestId("auto-design-build-submit"));

    expect(onDishwasherSideChange).toHaveBeenCalledWith("none");
    expect(onBuild).toHaveBeenCalledWith(expect.objectContaining({
      dishwasher: null,
      skipDishwasher: true,
      dishwasherSide: "none",
    }));
    // New construction skips the appliance center questions (Tom, Dec 21 2026).
    expect(document.getElementById("auto-design-dishwasher-center")).toBeNull();
  });

  it("builds a regular sink base unless the admin explicitly chooses farmhouse", () => {
    const onBuild = vi.fn((): { ok: true } => ({ ok: true }));
    render(<AutoDesignDialog open onOpenChange={vi.fn()} onBuild={onBuild} />);
    expect(screen.getByText("Sink base style")).toBeTruthy();
    fireEvent.click(screen.getByTestId("intake-construction-new"));
    fireEvent.click(screen.getByTestId("auto-design-build-submit"));
    expect(onBuild).toHaveBeenCalledWith(expect.objectContaining({ sinkBaseKind: "regular" }));
  });

  it("hides Wall 4 when the layout is a U-shape, even if the room still has that wall", () => {
    render(<AutoDesignDialog open onOpenChange={vi.fn()} onBuild={() => ({ ok: true })} room={DEFAULT_ROOM} wallCount={4} />);
    expect(screen.getByTestId("auto-design-wall-width-wall-4")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Layout type"));
    fireEvent.click(screen.getByRole("option", { name: "U-shape" }));
    expect(screen.queryByTestId("auto-design-wall-width-wall-4")).toBeNull();
    expect(screen.getByTestId("auto-design-wall-width-wall-1")).toBeTruthy();
    expect(screen.getByTestId("auto-design-wall-width-wall-3")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Layout type"));
    fireEvent.click(screen.getByRole("option", { name: "L-shape" }));
    expect(screen.getByTestId("auto-design-wall-width-wall-4")).toBeTruthy();
  });

  it("offers Wall 1 through Wall 6 and submits an explicit no-appliance choice without guessing placements", () => {
    const onBuild = vi.fn((): { ok: true } => ({ ok: true }));
    render(<AutoDesignDialog open onOpenChange={vi.fn()} onBuild={onBuild} wallCount={6} />);

    fireEvent.click(screen.getByLabelText("Sink base — place on wall"));
    expect(screen.getByRole("option", { name: "Wall 5" })).toBeTruthy();
    expect(screen.getByRole("option", { name: "Wall 6" })).toBeTruthy();
    fireEvent.click(screen.getByRole("option", { name: "Wall 5" }));

    for (const [label, omission] of [
      ["Range / stove — place on wall", "Do not add Range / stove"],
      ["Dishwasher — place on wall when using an exact center", "Do not add Dishwasher"],
      ["Refrigerator — place on wall", "Do not add Refrigerator"],
    ]) {
      fireEvent.click(screen.getByLabelText(label));
      fireEvent.click(screen.getByRole("option", { name: omission }));
    }
    expect(screen.queryByTestId("auto-design-refrigerator-options")).toBeNull();
    expect((screen.getByLabelText("Dishwasher side") as HTMLButtonElement).disabled).toBe(true);
    // Old construction keeps the customer's placed sink wall.
    fireEvent.click(screen.getByTestId("intake-construction-old"));
    fireEvent.click(screen.getByTestId("auto-design-build-submit"));

    expect(onBuild).toHaveBeenCalledWith(expect.objectContaining({
      sink: expect.objectContaining({ wallLabel: "Wall 5" }),
      stove: null,
      dishwasher: null,
      skipDishwasher: true,
      refrigerator: null,
    }));
  });

  it("labels each setup wall with its live width and updates when the room changes", () => {
    const room = { ...DEFAULT_ROOM, width: 144, depth: 120 };
    const view = render(<AutoDesignDialog open onOpenChange={vi.fn()} onBuild={() => ({ ok: true })} room={room} />);
    const expected = autoDesignWallWidthRows(room, "left", "right").map((row) => row.text);
    expect(expected.some((text) => text === 'Wall 1: 144"' || text === 'Wall 1: 120"')).toBe(true);
    for (const text of expected) expect(screen.getAllByText(text).length).toBeGreaterThan(0);
    expect(screen.getByTestId("auto-design-wall-widths").textContent).toContain("Wall 1:");

    const wider = { ...room, width: 180, depth: 96 };
    view.rerender(<AutoDesignDialog open onOpenChange={vi.fn()} onBuild={() => ({ ok: true })} room={wider} />);
    for (const text of autoDesignWallWidthRows(wider, "left", "right").map((row) => row.text)) {
      expect(screen.getAllByText(text).length).toBeGreaterThan(0);
    }
    expect(screen.queryByText(expected[0] ?? "missing-width")).toBeNull();
  });

  it("keeps the colored Floor Plan wall key synchronized with the selected starting corner and run direction", () => {
    const onWallGuideChange = vi.fn();
    render(<AutoDesignDialog open onOpenChange={vi.fn()} onBuild={() => ({ ok: true })} wallCount={6} onWallGuideChange={onWallGuideChange} />);

    expect(screen.getByTestId("auto-design-floor-plan-wall-key").textContent).toContain("Colored Wall 1–6 markers");
    expect(onWallGuideChange).toHaveBeenLastCalledWith({ originCorner: "left", runDirection: "right" });

    fireEvent.click(screen.getByLabelText("Run direction"));
    fireEvent.click(screen.getByRole("option", { name: "To the left" }));
    expect(onWallGuideChange).toHaveBeenLastCalledWith({ originCorner: "left", runDirection: "left" });

    fireEvent.click(screen.getByLabelText("Starting corner"));
    fireEvent.click(screen.getByRole("option", { name: "Right corner" }));
    expect(onWallGuideChange).toHaveBeenLastCalledWith({ originCorner: "right", runDirection: "left" });
  });

  it("offers an explicit blank six-wall sample room action for staff training without building a kitchen", () => {
    const onLoadSixWallTrainingRoom = vi.fn((): { ok: true } => ({ ok: true }));
    const onBuild = vi.fn((): { ok: true } => ({ ok: true }));
    render(
      <AutoDesignDialog
        open
        onOpenChange={vi.fn()}
        onBuild={onBuild}
        onLoadSixWallTrainingRoom={onLoadSixWallTrainingRoom}
      />,
    );

    fireEvent.click(screen.getByTestId("auto-design-load-six-wall-training-room"));

    expect(onLoadSixWallTrainingRoom).toHaveBeenCalledTimes(1);
    expect(onBuild).not.toHaveBeenCalled();
    expect(screen.getByText("Load six-wall training room")).toBeTruthy();
  });

  it("does not render a blocking modal backdrop so the colored Floor Plan wall tips remain hoverable", () => {
    render(<AutoDesignDialog open onOpenChange={vi.fn()} onBuild={() => ({ ok: true })} />);

    expect(document.querySelector('[data-slot="dialog-overlay"]')).toBeNull();
  });

  it("docks on the wide desktop edge so the colored Floor Plan guide stays visible during Auto-Design entry", () => {
    render(<AutoDesignDialog open onOpenChange={vi.fn()} onBuild={() => ({ ok: true })} />);
    const dialog = screen.getByTestId("auto-design-auto-build-dialog");
    expect(dialog.className).toContain("2xl:!right-4");
    expect(dialog.className).toContain("2xl:!left-auto");
  });

  it("keeps a failed submit visible in the dialog with its exact blocker rather than appearing inert", () => {
    const onBuild = vi.fn(() => ({
      ok: false as const,
      message: "The selected cabinet catalog is still loading. Wait for its source-priced items, then try again.",
    }));
    render(<AutoDesignDialog open onOpenChange={vi.fn()} onBuild={onBuild} />);

    fireEvent.click(screen.getByTestId("intake-construction-new"));
    fireEvent.click(screen.getByTestId("auto-design-build-submit"));

    expect(onBuild).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("alert").textContent).toContain("selected cabinet catalog is still loading");
    expect((screen.getByTestId("auto-design-build-submit") as HTMLButtonElement).disabled).toBe(false);
  });

  it("shows source-priced catalog loading and disables the build action until it is ready", () => {
    const onBuild = vi.fn((): { ok: true } => ({ ok: true }));
    render(<AutoDesignDialog open catalogLoading onOpenChange={vi.fn()} onBuild={onBuild} />);

    expect(screen.getByTestId("auto-design-catalog-loading").textContent).toContain("Loading the selected line’s source-priced cabinets");
    const build = screen.getByTestId("auto-design-build-submit") as HTMLButtonElement;
    expect(build.disabled).toBe(true);
    fireEvent.click(build);
    expect(onBuild).not.toHaveBeenCalled();
  });

  it("places an accessible window checkbox with a check icon next to the sink measurement", () => {
    render(<AutoDesignDialog open onOpenChange={vi.fn()} onBuild={() => ({ ok: true })} />);
    const checkbox = screen.getByTestId("auto-design-sink-window");
    const label = screen.getByTestId("auto-design-sink-window-label");
    expect(label.textContent).toMatch(/window/i);
    expect(label.getAttribute("for")).toBe("auto-design-sink-window");
    expect(checkbox.getAttribute("id")).toBe("auto-design-sink-window");
    expect(checkbox.getAttribute("aria-label")).toBe("window");
    expect(screen.getByLabelText("Sink base center from selected wall start in inches")).toBeTruthy();
    // The separate "window above the sink" center field is gone; the checkbox
    // next to the sink measurement is the only window control.
    expect(screen.queryByLabelText(/Window above the sink/i)).toBeNull();
    expect(screen.queryByTestId("auto-design-window-help")).toBeNull();
    fireEvent.click(checkbox);
    expect(screen.queryByLabelText(/Window above the sink/i)).toBeNull();
    expect(screen.queryByTestId("auto-design-window-center")).toBeNull();
    expect(screen.queryByTestId("auto-design-window-help")).toBeNull();
  });

  it("submits sinkWindowCenter when the window box is checked and clears it when unchecked", () => {
    const onBuild = vi.fn((): { ok: true } => ({ ok: true }));
    render(<AutoDesignDialog open onOpenChange={vi.fn()} onBuild={onBuild} />);
    fireEvent.click(screen.getByTestId("intake-construction-old"));
    fireEvent.click(screen.getByTestId("auto-design-sink-window"));
    fireEvent.click(screen.getByTestId("auto-design-build-submit"));
    expect(onBuild).toHaveBeenCalledWith(expect.objectContaining({
      sinkWindowCenter: expect.objectContaining({ wallLabel: "Wall 1", centerOffsetIn: Number((screen.getByLabelText("Sink base center from selected wall start in inches") as HTMLInputElement).value) }),
    }));
    onBuild.mockClear();
    fireEvent.click(screen.getByTestId("auto-design-sink-window"));
    fireEvent.click(screen.getByTestId("auto-design-build-submit"));
    expect(onBuild).toHaveBeenCalledWith(expect.objectContaining({ sinkWindowCenter: null }));
  });

  it("defaults the window center to the current sink measurement, including after the sink value changes", () => {
    const onBuild = vi.fn((): { ok: true } => ({ ok: true }));
    render(<AutoDesignDialog open onOpenChange={vi.fn()} onBuild={onBuild} />);
    fireEvent.click(screen.getByTestId("intake-construction-old"));
    fireEvent.click(screen.getByTestId("auto-design-sink-window"));
    fireEvent.change(screen.getByLabelText("Sink base center from selected wall start in inches"), { target: { value: "36" } });
    fireEvent.click(screen.getByTestId("auto-design-build-submit"));
    expect(onBuild).toHaveBeenCalledWith(expect.objectContaining({
      sinkWindowCenter: expect.objectContaining({ wallLabel: "Wall 1", centerOffsetIn: 36 }),
      sink: expect.objectContaining({ wallLabel: "Wall 1", centerOffsetIn: 36 }),
    }));
  });
});

describe("AutoDesignDialog new construction skips utility questions (Tom, Dec 21 2026)", () => {
  it("hides the utility questions and the appliance wall/center questions for new construction", () => {
    render(<AutoDesignDialog open onOpenChange={vi.fn()} onBuild={() => ({ ok: true })} />);
    // Before a choice, and for old construction, the questions are shown.
    expect(screen.getByTestId("intake-utilities-step")).toBeTruthy();
    expect(screen.getByLabelText("Sink base center from selected wall start in inches")).toBeTruthy();
    fireEvent.click(screen.getByTestId("intake-construction-old"));
    expect(screen.getByTestId("intake-move-plumbing-no")).toBeTruthy();
    expect(screen.getByLabelText("Range / stove — place on wall")).toBeTruthy();

    fireEvent.click(screen.getByTestId("intake-construction-new"));
    expect(screen.queryByTestId("intake-utilities-step")).toBeNull();
    expect(screen.queryByTestId("intake-move-plumbing-no")).toBeNull();
    expect(screen.getByTestId("intake-utilities-skipped-new-construction")).toBeTruthy();
    expect(screen.queryByLabelText("Sink base center from selected wall start in inches")).toBeNull();
    expect(screen.queryByLabelText("Range / stove — place on wall")).toBeNull();
    expect(screen.queryByLabelText("Refrigerator — place on wall")).toBeNull();
    expect(screen.getByTestId("auto-design-new-construction-appliances")).toBeTruthy();
    // Step 3 (customer wants) stays.
    expect(screen.getByTestId("intake-preferences-trigger")).toBeTruthy();

    // Switching back to old construction brings the questions back.
    fireEvent.click(screen.getByTestId("intake-construction-old"));
    expect(screen.getByTestId("intake-utilities-step")).toBeTruthy();
    expect(screen.getByLabelText("Sink base center from selected wall start in inches")).toBeTruthy();
  });

  it("builds new construction from Auto-Design's own placements, ignoring earlier typed positions", () => {
    const onBuild = vi.fn((): { ok: true } => ({ ok: true }));
    render(<AutoDesignDialog open onOpenChange={vi.fn()} onBuild={onBuild} wallCount={6} />);
    fireEvent.click(screen.getByLabelText("Sink base — place on wall"));
    fireEvent.click(screen.getByRole("option", { name: "Wall 5" }));
    fireEvent.change(screen.getByLabelText("Sink base center from selected wall start in inches"), { target: { value: "30" } });
    fireEvent.click(screen.getByTestId("intake-construction-new"));
    fireEvent.click(screen.getByTestId("auto-design-sink-window"));
    fireEvent.click(screen.getByTestId("auto-design-build-submit"));
    expect(onBuild).toHaveBeenCalledTimes(1);
    const built = ((onBuild.mock.calls[0] as unknown as unknown[])[0]) as { sink: { wallLabel: string; centerOffsetIn: number }; sinkWindowCenter: { wallLabel: string; centerOffsetIn: number } | null };
    expect(built.sink.wallLabel).not.toBe("Wall 5");
    expect(built.sink.centerOffsetIn).not.toBe(30);
    expect(built.sinkWindowCenter).toEqual(built.sink);
  });

  it("still lets new construction leave out the range or refrigerator", () => {
    const onBuild = vi.fn((): { ok: true } => ({ ok: true }));
    render(<AutoDesignDialog open onOpenChange={vi.fn()} onBuild={onBuild} />);
    fireEvent.click(screen.getByTestId("intake-construction-new"));
    fireEvent.click(screen.getByTestId("auto-design-new-construction-refrigerator"));
    fireEvent.click(screen.getByRole("option", { name: "Do not add Refrigerator" }));
    fireEvent.click(screen.getByTestId("auto-design-new-construction-stove"));
    fireEvent.click(screen.getByRole("option", { name: "Do not add Range / stove" }));
    expect(screen.queryByTestId("auto-design-refrigerator-options")).toBeNull();
    fireEvent.click(screen.getByTestId("auto-design-build-submit"));
    expect(onBuild).toHaveBeenCalledWith(expect.objectContaining({ stove: null, refrigerator: null }));
  });
});

describe("AutoDesignDialog child pickers", () => {
  const outside = () => {
    const el = document.createElement("button");
    document.body.appendChild(el);
    return el;
  };

  it("stays open when focus or a click lands outside while a child picker is open", async () => {
    const onOpenChange = vi.fn();
    render(<AutoDesignDialog open childPickerOpen onOpenChange={onOpenChange} onBuild={() => ({ ok: true })} />);
    const el = outside();
    await new Promise((r) => setTimeout(r, 20));
    el.focus();
    el.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
    await new Promise((r) => setTimeout(r, 20));
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
    el.remove();
  });

  it("still closes on an outside click when no child picker is open", async () => {
    const onOpenChange = vi.fn();
    render(<AutoDesignDialog open onOpenChange={onOpenChange} onBuild={() => ({ ok: true })} />);
    const el = outside();
    await new Promise((r) => setTimeout(r, 20));
    el.focus();
    await new Promise((r) => setTimeout(r, 20));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    el.remove();
  });

  it("still closes from its own Cancel button", () => {
    const onOpenChange = vi.fn();
    render(<AutoDesignDialog open childPickerOpen onOpenChange={onOpenChange} onBuild={() => ({ ok: true })} />);
    fireEvent.click(screen.getByText("Cancel"));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
