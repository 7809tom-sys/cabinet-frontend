import { describe, expect, it } from "vitest";
import { buildCatalogRowSave, catalogRowSaveBody } from "./pelicanCatalogRowSave";
import { emptyPelicanSinkMeasurementDraft } from "./pelicanSinkMeasurements";

const sink = {
  pelicanCode: "PL-SU3018S",
  name: "PL-SU3018S",
  subCategory: "Sinks",
  yourCost: "48.60",
  listPrice: "50.00",
  description: "Granite composite sink",
};

describe("Pelican catalog row save", () => {
  it("writes cost, list, and measurements only when those fields changed, and never markup", () => {
    const draft = emptyPelicanSinkMeasurementDraft();
    draft.exteriorWidthIn = "30";
    draft.exteriorDepthIn = "18";
    draft.exteriorHeightIn = "9";
    draft.minimumCabinetWidthIn = "30";
    draft.bowlWidthIn = "28";
    draft.bowlDepthIn = "16";
    draft.bowlHeightIn = "8";
    const built = buildCatalogRowSave({ item: sink, cost: "49.00", listPrice: "50", measurements: draft, photoSelected: false });
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    const body = catalogRowSaveBody(12, built.value);
    expect(body).toMatchObject({ id: 12, yourCost: 49, exteriorWidthIn: 30, bowlWidthIn: 28, bowlCount: 1 });
    expect(body).not.toHaveProperty("listPrice");
    expect(body).not.toHaveProperty("markupBps");
    expect(body).not.toHaveProperty("markupPercent");
    expect(body).not.toHaveProperty("retailPrice");
    expect(sink.description).not.toContain("Markup:");
  });

  it("rejects a bowl larger than the overall size and a negative cost", () => {
    const draft = emptyPelicanSinkMeasurementDraft();
    draft.exteriorWidthIn = "20";
    draft.exteriorDepthIn = "16";
    draft.exteriorHeightIn = "8";
    draft.minimumCabinetWidthIn = "21";
    draft.bowlWidthIn = "28";
    draft.bowlDepthIn = "16";
    draft.bowlHeightIn = "8";
    const bowl = buildCatalogRowSave({ item: sink, cost: "48.60", listPrice: "50", measurements: draft, photoSelected: false });
    expect(bowl.ok).toBe(false);
    const cost = buildCatalogRowSave({
      item: sink,
      cost: "-1",
      listPrice: "50",
      measurements: emptyPelicanSinkMeasurementDraft(),
      photoSelected: false,
    });
    expect(cost.ok).toBe(false);
  });

  it("treats a chosen photo as a row change without writing prices that were not edited", () => {
    const built = buildCatalogRowSave({
      item: sink,
      cost: "48.60",
      listPrice: "50",
      measurements: emptyPelicanSinkMeasurementDraft(),
      photoSelected: true,
    });
    expect(built.ok && built.value.dirty && built.value.photoSelected).toBe(true);
    if (!built.ok) return;
    expect(catalogRowSaveBody(3, built.value)).toEqual({ id: 3 });
  });

  it("asks for a second bowl on a double", () => {
    const draft = emptyPelicanSinkMeasurementDraft();
    draft.bowlCount = 2;
    draft.exteriorWidthIn = "32";
    draft.exteriorDepthIn = "18";
    draft.exteriorHeightIn = "9";
    draft.minimumCabinetWidthIn = "33";
    draft.bowlWidthIn = "14";
    draft.bowlDepthIn = "16";
    draft.bowlHeightIn = "9";
    const missing = buildCatalogRowSave({ item: sink, cost: "48.60", listPrice: "50", measurements: draft, photoSelected: false });
    expect(missing.ok).toBe(false);
    draft.bowl2WidthIn = "14";
    draft.bowl2DepthIn = "16";
    draft.bowl2HeightIn = "9";
    const ready = buildCatalogRowSave({ item: sink, cost: "48.60", listPrice: "50", measurements: draft, photoSelected: false });
    expect(ready.ok).toBe(true);
    if (!ready.ok) return;
    expect(catalogRowSaveBody(1, ready.value).bowlCount).toBe(2);
  });
});
