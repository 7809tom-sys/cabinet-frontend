// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";

const KEY = "shakerEdges.v1";

async function loadFreshPolicy() {
  vi.resetModules();
  return import("./shakerFrameOutline");
}

afterEach(() => {
  localStorage.clear();
  vi.resetModules();
});

describe("shaker door-edge default", () => {
  it("starts a new drawing off and does not copy that default into storage", async () => {
    localStorage.clear();
    const policy = await loadFreshPolicy();
    expect(policy.getShakerOutlinePolicy().enabled).toBe(false);
    policy.setShakerOutlinePolicy({ tier: "high" });
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(policy.getShakerOutlinePolicy().enabled).toBe(false);
    expect(policy.getShakerOutlinePolicy().tier).toBe("high");
  });

  it("ignores the old default that a tier refresh copied in as bare on", async () => {
    localStorage.setItem(KEY, "on");
    const policy = await loadFreshPolicy();
    expect(policy.getShakerOutlinePolicy().enabled).toBe(false);
    policy.setShakerOutlinePolicy({ tier: "mobile" });
    expect(localStorage.getItem(KEY)).toBe("on");
  });

  it("keeps an explicit off, and remembers the next pill choice", async () => {
    localStorage.setItem(KEY, "off");
    expect((await loadFreshPolicy()).getShakerOutlinePolicy().enabled).toBe(false);

    localStorage.setItem(KEY, "explicit:off");
    expect((await loadFreshPolicy()).getShakerOutlinePolicy().enabled).toBe(false);

    localStorage.setItem(KEY, "explicit:on");
    const kept = await loadFreshPolicy();
    expect(kept.getShakerOutlinePolicy().enabled).toBe(true);

    localStorage.removeItem(KEY);
    const fresh = await loadFreshPolicy();
    fresh.setShakerOutlinePolicy({ enabled: true });
    expect(localStorage.getItem(KEY)).toBe("explicit:on");
    expect((await loadFreshPolicy()).getShakerOutlinePolicy().enabled).toBe(true);

    const turnedOff = await loadFreshPolicy();
    turnedOff.setShakerOutlinePolicy({ enabled: false });
    expect(localStorage.getItem(KEY)).toBe("explicit:off");
    expect((await loadFreshPolicy()).getShakerOutlinePolicy().enabled).toBe(false);
  });
});
