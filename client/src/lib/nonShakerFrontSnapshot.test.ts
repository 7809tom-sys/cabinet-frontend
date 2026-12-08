import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildNonShakerFrontSnapshot,
  withoutDrawerFacePieces,
} from "./nonShakerFrontSnapshot";

const FIXTURE = resolve(process.cwd(), "shared/fixtures/nonShakerFronts.3b6647a.json");

describe("non-shaker fronts stay byte-identical after the 1.6 in drawer-rail change", () => {
  it("matches the snapshot taken on unmodified origin/main @ 3b6647a", () => {
    const expected = JSON.parse(readFileSync(FIXTURE, "utf8"));
    const actual = buildNonShakerFrontSnapshot();

    expect(actual.capturedFrom).toBe(expected.capturedFrom);
    expect(actual.boxes).toEqual(expected.boxes);
    expect(actual.audit).toEqual(expected.audit);

    expect(actual.designer.slab).toEqual(expected.designer.slab);
    expect(actual.designer.raised).toEqual(expected.designer.raised);
    expect(actual.designer.slimShaker).toEqual(expected.designer.slimShaker);

    // Glass *doors* must not change. This snapshot profile is doorStyle Shaker
    // with panelConstruction glass and drawerFrontType five-piece-flat, so its
    // drawer fronts follow the five-piece-flat 1.6 in rail rule (they were 2 in
    // on main). Compare every non-drawer piece only.
    expect(withoutDrawerFacePieces(actual.designer.glass)).toEqual(
      withoutDrawerFacePieces(expected.designer.glass),
    );
  });
});
