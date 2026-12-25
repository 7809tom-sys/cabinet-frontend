import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Flip My Kitchen -> 3D Designer handoff must not be overwritten by the
// localStorage auto-save draft restore (or stopped by the crash-draft prompt).
const source = readFileSync(new URL("./DesignTool.tsx", import.meta.url), "utf8");

function sliceBetween(start: string, end: string): string {
  const from = source.indexOf(start);
  expect(from).toBeGreaterThan(-1);
  const to = source.indexOf(end, from);
  expect(to).toBeGreaterThan(from);
  return source.slice(from, to);
}

describe("Flip handoff skips the saved-kitchen draft restore", () => {
  const handoffEffect = sliceBetween(
    "const flipDesignerHandoffAppliedRef = useRef(false);",
    "Undo / Redo for cabinet and room-layout snapshots",
  );
  const restoreEffect = sliceBetween(
    "// Restore once, after verification, unless we're loading a saved design.",
    "let restoredDesignedKitchen = false;",
  );

  it("marks the draft as restored when the Flip handoff is applied", () => {
    const applied = handoffEffect.indexOf("flipDesignerHandoffAppliedRef.current = true;");
    const skip = handoffEffect.indexOf("draftRestoredRef.current = true;");
    const applyRoom = handoffEffect.indexOf("setRoom(mapped.room);");
    expect(applied).toBeGreaterThan(-1);
    expect(skip).toBeGreaterThan(applied);
    expect(applyRoom).toBeGreaterThan(skip);
    // Only set once a payload was actually consumed.
    const consumed = handoffEffect.indexOf("if (!payload) return;");
    expect(consumed).toBeGreaterThan(-1);
    expect(applied).toBeGreaterThan(consumed);
  });

  it("guards the draft restore with the Flip handoff flag", () => {
    expect(restoreEffect).toContain(
      "if (loadDesignId != null || bundleIdParam != null || flipDesignerHandoffAppliedRef.current) {",
    );
  });

  it("returns before the crash-draft check and before reading the saved draft", () => {
    const earlyReturn = restoreEffect.indexOf("if (!verified || draftRestoredRef.current) return;");
    const guard = restoreEffect.indexOf("flipDesignerHandoffAppliedRef.current) {");
    const crashCheck = restoreEffect.indexOf("localStorage.getItem(crashDraftKey)");
    expect(earlyReturn).toBeGreaterThan(-1);
    expect(guard).toBeGreaterThan(earlyReturn);
    expect(crashCheck).toBeGreaterThan(guard);
    // The handoff effect is declared before the restore effect, so it runs first.
    expect(source.indexOf("const flipDesignerHandoffAppliedRef = useRef(false);")).toBeLessThan(
      source.indexOf("// Restore once, after verification, unless we're loading a saved design."),
    );
    expect(source.indexOf("const draftRestoredRef = useRef(false);")).toBeLessThan(
      source.indexOf("const flipDesignerHandoffAppliedRef = useRef(false);"),
    );
  });
});
