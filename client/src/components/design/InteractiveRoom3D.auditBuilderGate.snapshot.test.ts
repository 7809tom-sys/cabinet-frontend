// @vitest-environment jsdom
/**
 * Doors that do not score 10 AND carry an approval stay on the existing Designer
 * code, byte-identical to origin/main 3a493cb. The fixture was written on
 * unmodified 3a493cb with WRITE_NON_QUALIFYING_SNAPSHOTS=1.
 */
import { describe, expect, it } from "vitest";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { FIXTURES, snapshotNonQualifying } from "./auditBuilderGate.testkit";

const FIXTURE = join(FIXTURES, "non-qualifying-doors.main-3a493cb.json");

describe("non-qualifying doors are unchanged from origin/main 3a493cb", () => {
  it("serializes every non-qualifying cabinet exactly as main did", () => {
    const current = snapshotNonQualifying();
    if (process.env.WRITE_NON_QUALIFYING_SNAPSHOTS === "1") {
      writeFileSync(FIXTURE, `${JSON.stringify(current)}\n`);
      return;
    }
    const baseline = JSON.parse(readFileSync(FIXTURE, "utf8")) as Record<string, unknown>;
    expect(Object.keys(current).sort()).toEqual(Object.keys(baseline).sort());
    for (const key of Object.keys(baseline)) {
      expect(JSON.stringify(current[key]), key).toBe(JSON.stringify(baseline[key]));
    }
  });
});
