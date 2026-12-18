import { describe, expect, it } from "vitest";
import { stackToolbarLabel } from "./ToolbarStackedLabel";

describe("toolbar stacked labels", () => {
  it("splits the approved multi-word toolbar actions onto two lines", () => {
    expect(stackToolbarLabel("Auto-Design")).toEqual(["Auto-", "Design"]);
    expect(stackToolbarLabel("Edit door")).toEqual(["Edit", "door"]);
    expect(stackToolbarLabel("Edit window")).toEqual(["Edit", "window"]);
    expect(stackToolbarLabel("Room size")).toEqual(["Room", "size"]);
    expect(stackToolbarLabel("Tablet preview")).toEqual(["Tablet", "preview"]);
    expect(stackToolbarLabel("Save design")).toEqual(["Save", "design"]);
    expect(stackToolbarLabel("More tools")).toEqual(["More", "tools"]);
    expect(stackToolbarLabel("Update design")).toEqual(["Update", "design"]);
    expect(stackToolbarLabel("Show panels")).toEqual(["Show", "panels"]);
    expect(stackToolbarLabel("Island zone")).toEqual(["Island", "zone"]);
    expect(stackToolbarLabel("Price & cart")).toEqual(["Price", "& cart"]);
  });

  it("leaves single-word toolbar labels on one line", () => {
    expect(stackToolbarLabel("Plan")).toBeNull();
    expect(stackToolbarLabel("Focus")).toBeNull();
    expect(stackToolbarLabel("Materials")).toBeNull();
  });
});
