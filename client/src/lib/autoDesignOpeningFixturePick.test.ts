import { describe, expect, it } from "vitest";
import { postBuildFixturePrompts, productFromOpeningPick, savedSinkLabel, withPreBuildFaucet, withPreBuildSink } from "./autoDesignOpeningFixturePick";

describe("postBuildFixturePrompts", () => {
  it("asks for both sink and faucet at the end when the opening pop-up was skipped", () => {
    expect(postBuildFixturePrompts({ sinkId: null, faucetId: null })).toEqual({ askSink: true, askFaucet: true });
    expect(postBuildFixturePrompts(null)).toEqual({ askSink: true, askFaucet: true });
  });

  it("does not ask again when the shopper already picked a sink and a faucet at the start", () => {
    expect(postBuildFixturePrompts({ sinkId: 11, faucetId: 22 })).toEqual({ askSink: false, askFaucet: false });
  });

  it("still asks only for the fixture that was not chosen at the start", () => {
    expect(postBuildFixturePrompts({ sinkId: 11, faucetId: null })).toEqual({ askSink: false, askFaucet: true });
    expect(postBuildFixturePrompts({ sinkId: null, faucetId: 22 })).toEqual({ askSink: true, askFaucet: false });
  });
});

describe("productFromOpeningPick", () => {
  const products = [{ id: 11, name: "Sink A" }, { id: 22, name: "Faucet B" }];

  it("returns the catalog row for the opening pick so the layout can use it", () => {
    expect(productFromOpeningPick(products, 22)?.name).toBe("Faucet B");
  });

  it("returns null when nothing was picked or the row is gone", () => {
    expect(productFromOpeningPick(products, null)).toBeNull();
    expect(productFromOpeningPick(products, 99)).toBeNull();
  });
});

describe("pre-build sink and faucet picks from the Auto-Design dialog (Tom, Dec 9 2026)", () => {
  it("saves the sink and keeps an earlier faucet, so the build skips both questions", () => {
    const afterSink = withPreBuildSink({ sinkId: null, faucetId: null }, 11);
    expect(afterSink).toEqual({ sinkId: 11, faucetId: null });
    expect(postBuildFixturePrompts(afterSink)).toEqual({ askSink: false, askFaucet: true });
    const afterFaucet = withPreBuildFaucet(afterSink, 22);
    expect(afterFaucet).toEqual({ sinkId: 11, faucetId: 22 });
    expect(postBuildFixturePrompts(afterFaucet)).toEqual({ askSink: false, askFaucet: false });
    expect(withPreBuildSink({ sinkId: 5, faucetId: 22 }, 11)).toEqual({ sinkId: 11, faucetId: 22 });
  });

  it("still asks after the build when nothing was picked", () => {
    expect(postBuildFixturePrompts(withPreBuildFaucet(null, 22))).toEqual({ askSink: true, askFaucet: false });
  });

  it("names the saved sink in the dialog, else the last placed one", () => {
    const sinks = [{ id: 11, name: "Sink A" }];
    expect(savedSinkLabel(sinks, { sinkId: 11, faucetId: null }, "Older")).toBe("Sink A");
    expect(savedSinkLabel(sinks, { sinkId: null, faucetId: null }, "Older")).toBe("Older");
    expect(savedSinkLabel(sinks, null, null)).toBeNull();
  });
});
