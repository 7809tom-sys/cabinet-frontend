import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync(new URL("./DesignTool.tsx", import.meta.url), "utf8");

describe("single door style picker", () => {
  it("does not show the duplicate left-sidebar \"Pick a door style to start\" callout", () => {
    expect(source).not.toContain('t("dt_pl_need_style_title")');
    expect(source).not.toContain('t("dt_pl_need_style_body")');
    expect(source).not.toContain('t("dt_pl_need_style_cta")');
    expect(source).not.toContain("Pick a distributor, then a door style");
    expect(source).not.toContain("Door-style-first prompt");
  });

  it("keeps the right-hand door style picker card with COLOR 1 / COLOR 2", () => {
    expect(source.match(/id="door-style-picker-card"/g)).toHaveLength(1);
    const cardStart = source.indexOf('id="door-style-picker-card"');
    const card = source.slice(cardStart, cardStart + 6000);
    expect(card).toContain("<ColorSlotButton");
    expect(card).toContain('label={t("dt_bs_color_1")}');
    expect(card).toContain('label={t("dt_bs_color_2")}');
  });
});
