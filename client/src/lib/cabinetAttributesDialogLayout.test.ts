import { describe, expect, it } from "vitest";
import { CABINET_ATTRIBUTES_DIALOG_CLASS } from "./cabinetAttributesDialogLayout";

describe("Cabinet Attributes dialog responsive layout", () => {
  it("keeps a compact mobile width while allowing a wide laptop workspace", () => {
    expect(CABINET_ATTRIBUTES_DIALOG_CLASS).toContain("max-w-[min(640px,calc(100%-1.5rem))]");
    expect(CABINET_ATTRIBUTES_DIALOG_CLASS).toContain("max-h-[min(92dvh,640px)]");
  });

  it("prevents horizontal scrolling while keeping long forms vertically usable", () => {
    expect(CABINET_ATTRIBUTES_DIALOG_CLASS).toContain("overflow-x-hidden");
    expect(CABINET_ATTRIBUTES_DIALOG_CLASS).toContain("overflow-y-auto");
    expect(CABINET_ATTRIBUTES_DIALOG_CLASS).toContain("min-w-0");
  });
});
