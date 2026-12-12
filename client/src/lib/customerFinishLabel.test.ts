import { describe, expect, it } from "vitest";
import { doorStyleCardSubtitle, isHexColorCode } from "./customerFinishLabel";

describe("doorStyleCardSubtitle", () => {
  const airDawn = {
    doorStyle: "Slim Shaker",
    color: "#b9a281",
    finish: "#b7a07e",
    resolvedHex: "#b7a07e",
  };

  it("hides every hex from customers and keeps the profile name", () => {
    expect(doorStyleCardSubtitle({ ...airDawn, name: "Air Dawn", finish: "Air Dawn (Preston)", showHex: false })).toBe("Slim Shaker");
    expect(isHexColorCode("#b9a281")).toBe(true);
    expect(isHexColorCode("Slim Shaker")).toBe(false);
  });

  it("shows staff the one resolved hex, not the raw catalog color", () => {
    expect(doorStyleCardSubtitle({ ...airDawn, showHex: true })).toBe("Slim Shaker · #b7a07e");
  });

  it("keeps a named finish for customers", () => {
    expect(doorStyleCardSubtitle({
      doorStyle: "Shaker",
      color: "Stone Gray",
      finish: null,
      resolvedHex: "#8d8f92",
      showHex: false,
    })).toBe("Shaker · Stone Gray");
  });
});
