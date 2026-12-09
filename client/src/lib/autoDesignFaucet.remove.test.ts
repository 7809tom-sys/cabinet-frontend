import { describe, expect, it } from "vitest";
import { applyChosenAutoDesignFaucet, removeChosenFaucet, sinkFaucetIsSatisfied, type AutoDesignFaucetProduct } from "./autoDesignFaucet";
import { ensureMandatorySinkFaucets } from "./autoDesignFaucet";
import type { SinkFixture } from "./design";

const faucet: AutoDesignFaucetProduct = {
  id: 8231,
  pelicanCode: "PL-8231 CHR",
  name: "StoneCreek PL-8231 Chrome",
  category: "Sinks & Faucets",
  subCategory: "Faucets",
  sellPrice: 189,
};

function sink(): SinkFixture {
  return {
    uid: "sink-1",
    type: "single",
    x: 10,
    y: 10,
    width: 30,
    depth: 18,
    faucet: true,
    pelicanFaucetProductId: 8231,
    pelicanFaucetProductName: "StoneCreek PL-8231 Chrome",
    faucetForm: "pull-down",
    faucetOverallHeight: 15,
    faucetSpoutLength: 8,
    faucetSpoutHeight: 6,
  };
}

describe("removeChosenFaucet", () => {
  it("clears a chosen faucet and keeps the mandatory pass from putting one back", () => {
    const removed = removeChosenFaucet(sink());
    expect(removed.faucet).toBe(false);
    expect(removed.faucetRemoved).toBe(true);
    expect(removed.pelicanFaucetProductId).toBeUndefined();
    expect(sinkFaucetIsSatisfied(removed)).toBe(true);
    const refilled = ensureMandatorySinkFaucets([removed], [faucet]);
    expect(refilled.attachedUids).toEqual([]);
    expect(refilled.sinks[0]?.faucet).toBe(false);
  });

  it("lets a later catalog pick replace the removal and bill again", () => {
    const picked = applyChosenAutoDesignFaucet(removeChosenFaucet(sink()), faucet);
    expect(picked.faucetRemoved).toBeUndefined();
    expect(picked.pelicanFaucetProductId).toBe(8231);
    expect(picked.faucetAutoFilled).toBeUndefined();
    expect(sinkFaucetIsSatisfied(picked)).toBe(true);
  });
});
