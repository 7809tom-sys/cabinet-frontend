import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { ElevationView } from "./ElevationView";

/**
 * A blind corner base is seated at its blind-pull distance from the room corner
 * (up to 6 in, 3-6 in by the catalog rule), never exactly at offset 0. The
 * elevation used to treat only an offset of 2 in or less as "corner on the left",
 * so the 6-in seat drew the hidden blind panel on the exposed side and put the
 * door against the corner. The physical rule is shared with the saved door swing.
 */
const ROOM = { width: 144, depth: 120, ceilingHeight: 96 };
function render(wall: "back" | "right" | "front" | "left", cabinet: Record<string, unknown>) {
  return renderToStaticMarkup(
    createElement(
      LanguageProvider,
      null,
      createElement(ElevationView, {
        room: ROOM,
        cabinets: [{
          uid: "bbc", cabinetId: 9390015, category: "Base", subCategory: "Blind Corner Base", placement: "base",
          masterCode: "BBC36", description: '36" Blind Corner Base Cabinet', width: 36, height: 34.5, depth: 24,
          cornerType: "blind-corner", blindPull: 6, numberOfDoors: 1, numberOfDrawers: 1, ...cabinet,
        }] as never,
        selectedUid: null,
        onSelect: () => undefined,
        wall,
        countertopMaterialId: "white-quartz",
        hardwareStyleId: "bar-pull",
      } as never),
    ),
  );
}
/** The hatched hidden-panel box's inline style, as rendered. */
function blindPanelStyle(markup: string): string {
  const match = markup.match(/data-blind-blank-panel="true"[^>]*style="([^"]*)"/)
    ?? markup.match(/<div class="absolute top-0 bottom-0"[^>]*style="([^"]*)"><div class="absolute inset-\[2px\][^"]*" style="background:repeating-linear-gradient\(135deg/);
  if (!match) throw new Error("blind panel not rendered");
  return match[1]!;
}

describe("blind corner base elevation: the blind panel sits in the room corner", () => {
  it("right wall, seated 6 in from the top-right corner: blind panel on the LEFT (corner end), door on the right", () => {
    const style = blindPanelStyle(render("right", { x: 120, y: 6, rotation: 90, wallId: "right", wallOffset: 6, swing: "right" }));
    expect(style).toMatch(/left:\s*0/);
    expect(style).not.toMatch(/right:\s*0/);
  });

  it("right wall, seated exactly at the corner (offset 0): unchanged, blind panel on the left", () => {
    const style = blindPanelStyle(render("right", { x: 120, y: 0, rotation: 90, wallId: "right", wallOffset: 0, swing: "right" }));
    expect(style).toMatch(/left:\s*0/);
  });

  it("back wall, seated 6 in from the far corner: blind panel on the RIGHT end, door on the left", () => {
    // 144-wide wall: a 36-in box ending 6 in short of the right corner occupies 102-138.
    const style = blindPanelStyle(render("back", { x: 102, y: 0, rotation: 0, wallId: "top", wallOffset: 102, swing: "left" }));
    expect(style).toMatch(/right:\s*0/);
    expect(style).not.toMatch(/left:\s*0/);
  });

  it("a blind corner in the middle of a wall keeps the legacy near-start test (no corner to hide in)", () => {
    const style = blindPanelStyle(render("back", { x: 60, y: 0, rotation: 0, wallId: "top", wallOffset: 60, swing: "left" }));
    expect(style).toMatch(/right:\s*0/);
  });
});

describe("blind corner base elevation: the door pull sits on the visible door, at its exposed edge", () => {
  const wrapperOf = (markup: string) => {
    const match = markup.match(/<div[^>]*data-blind-door-hardware="(left|right)"[^>]*style="([^"]*)"[^>]*>/);
    return match ? { corner: match[1]!, style: match[2]! } : null;
  };
  const pullsIn = (markup: string) => {
    const start = markup.indexOf("data-blind-door-hardware");
    return start < 0 ? [] : (markup.slice(start).match(/<div[^>]*data-cabinet-hardware="door-pull"[^>]*>/g) ?? []);
  };

  it("corner on the left (right wall, seated at 6 in): the pull overlay covers the 11.5 in door, pull on the open edge", () => {
    const markup = render("right", { x: 120, y: 6, rotation: 90, wallId: "right", wallOffset: 6, swing: "right" });
    const wrapper = wrapperOf(markup);
    expect(wrapper?.corner).toBe("left");
    expect(wrapper?.style).toMatch(/right:\s*0/);
    expect(wrapper?.style).toMatch(/width:\s*31\.94/);
    const pulls = pullsIn(markup);
    expect(pulls).toHaveLength(1);
    // Door hinges from the blind panel, so the pull sits on the open edge.
    expect(pulls[0]).toContain('data-hardware-position="right"');
  });

  it("corner on the right (back wall, seated 6 in short of the corner): overlay covers the 11.5 in door, pull on the open edge", () => {
    const markup = render("back", { x: 102, y: 0, rotation: 0, wallId: "top", wallOffset: 102, swing: "left" });
    const wrapper = wrapperOf(markup);
    expect(wrapper?.corner).toBe("right");
    expect(wrapper?.style).toMatch(/left:\s*0/);
    expect(wrapper?.style).toMatch(/width:\s*31\.94/);
    expect(pullsIn(markup)[0]).toContain('data-hardware-position="left"');
  });

  it("an ordinary base cabinet gets no blind-door wrapper", () => {
    const markup = renderToStaticMarkup(
      createElement(LanguageProvider, null, createElement(ElevationView, {
        room: ROOM,
        cabinets: [{ uid: "b", cabinetId: 1, category: "Base", placement: "base", masterCode: "B24", description: '24" Base', x: 0, y: 0, width: 24, height: 34.5, depth: 24, rotation: 0 }] as never,
        selectedUid: null, onSelect: () => undefined, wall: "back", countertopMaterialId: "white-quartz", hardwareStyleId: "bar-pull",
      } as never)),
    );
    expect(markup).not.toContain("data-blind-door-hardware");
  });
});


describe("blind corner elevation: door and drawer face only on the open half", () => {
  it("left-hand (blind on the left): blank panel on the left, door + drawer on the right open half only", () => {
    const markup = render("right", { x: 120, y: 6, rotation: 90, wallId: "right", wallOffset: 6, swing: "right", numberOfDrawers: 1 });
    expect(markup).toMatch(/data-blind-blank-panel="true"[^>]*data-blind-blank-side="left"/);
    expect(markup).toMatch(/data-blind-open-face="true"[^>]*data-blind-open-side="right"/);
    expect(markup).toContain('data-blind-open-door="true"');
    expect(markup).toContain('data-blind-open-drawer="true"');
    // The blank half has no door or drawer markup inside it.
    const blank = markup.match(/data-blind-blank-panel="true"[^>]*>[\s\S]*?<\/div>/);
    expect(blank?.[0] ?? "").not.toContain("data-blind-open-door");
    expect(blank?.[0] ?? "").not.toContain("data-blind-open-drawer");
  });

  it("right-hand (blind on the right): blank panel on the right, door + drawer on the left open half only", () => {
    const markup = render("back", { x: 102, y: 0, rotation: 0, wallId: "top", wallOffset: 102, swing: "left", numberOfDrawers: 1 });
    expect(markup).toMatch(/data-blind-blank-panel="true"[^>]*data-blind-blank-side="right"/);
    expect(markup).toMatch(/data-blind-open-face="true"[^>]*data-blind-open-side="left"/);
    expect(markup).toContain('data-blind-open-door="true"');
    expect(markup).toContain('data-blind-open-drawer="true"');
  });

  it("a blind with no drawers still draws only a door on the open half and a blank panel on the buried half", () => {
    const markup = render("right", { x: 120, y: 6, rotation: 90, wallId: "right", wallOffset: 6, swing: "right", numberOfDrawers: 0 });
    expect(markup).toContain('data-blind-blank-panel="true"');
    expect(markup).toContain('data-blind-open-door="true"');
    expect(markup).not.toContain('data-blind-open-drawer="true"');
  });

  it("a catalog layoutSpec cannot paint one full-width door over the blind panel", () => {
    const markup = render("right", {
      x: 120, y: 6, rotation: 90, wallId: "right", wallOffset: 6, swing: "right",
      layoutSpec: '{"baseType":"toe-kick","sections":[{"type":"door","count":1,"height":31}]}',
    });
    expect(markup).toContain('data-blind-blank-panel="true"');
    expect(markup).toContain('data-blind-open-door="true"');
    expect(markup).toMatch(/data-blind-open-face="true"[^>]*style="[^"]*width:\s*31\.94/);
  });

  it("a stale automatic swing still puts the door on the open side after the cabinet moves", () => {
    const markup = render("right", {
      x: 120, y: 81, rotation: 90, wallId: "right", wallOffset: 81, swing: "right", numberOfDrawers: 1,
    });
    expect(markup).toMatch(/data-blind-blank-panel="true"[^>]*data-blind-blank-side="right"/);
    expect(markup).toMatch(/data-blind-open-face="true"[^>]*data-blind-open-side="left"/);
  });

  it("front wall, seated at the start: blind panel on the left, door on the open right", () => {
    const markup = render("front", { x: 6, y: 96, rotation: 180, wallId: "bottom", wallOffset: 6, swing: "left", numberOfDrawers: 1 });
    expect(markup).toMatch(/data-blind-blank-panel="true"[^>]*data-blind-blank-side="left"/);
    expect(markup).toMatch(/data-blind-open-face="true"[^>]*data-blind-open-side="right"/);
  });

  it("left wall, seated at the end: blind panel on the right, door on the open left", () => {
    const markup = render("left", { x: 0, y: 78, rotation: 270, wallId: "left", wallOffset: 78, swing: "right", numberOfDrawers: 1 });
    expect(markup).toMatch(/data-blind-blank-panel="true"[^>]*data-blind-blank-side="right"/);
    expect(markup).toMatch(/data-blind-open-face="true"[^>]*data-blind-open-side="left"/);
  });

  it("a hand-flipped swing keeps the door on the chosen side", () => {
    const markup = render("right", {
      x: 120, y: 6, rotation: 90, wallId: "right", wallOffset: 6, swing: "left", swingManual: true, numberOfDrawers: 1,
    });
    expect(markup).toMatch(/data-blind-blank-panel="true"[^>]*data-blind-blank-side="right"/);
    expect(markup).toMatch(/data-blind-open-face="true"[^>]*data-blind-open-side="left"/);
  });

  it("a wall blind corner keeps the previous 60% door face", () => {
    const markup = renderToStaticMarkup(
      createElement(
        LanguageProvider,
        null,
        createElement(ElevationView, {
          room: ROOM,
          cabinets: [{
            uid: "wbc", cabinetId: 2, category: "Wall", subCategory: "Blind Corner Wall", placement: "wall",
            masterCode: "WBC2730", description: '27" Wall Blind Corner Cabinet', width: 27, height: 30, depth: 12,
            x: 0, y: 6, rotation: 90, wallId: "left", wallOffset: 6, cornerType: "blind-corner",
            numberOfDoors: 1, numberOfDrawers: 0, mountBottom: 54, swing: "right",
          }] as never,
          selectedUid: null,
          onSelect: () => undefined,
          wall: "left",
          countertopMaterialId: "white-quartz",
          hardwareStyleId: "bar-pull",
        } as never),
      ),
    );
    expect(markup).toMatch(/data-blind-open-face="true"[^>]*style="[^"]*width:\s*60%/);
  });
});
