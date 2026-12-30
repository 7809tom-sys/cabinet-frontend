// @vitest-environment jsdom
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { FlipDoubleCheckList } from "./FlipDoubleCheckList";
import { setFrontCounts } from "@/lib/refaceFronts";
import type { FlipLayoutItemDraft } from "./flipLayoutDraft";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const draft = (key: string, left: string, width: string): FlipLayoutItemDraft => ({
  key, id: null, kind: "wall_cabinet", label: `Upper ${key}`, leftText: left, widthText: width, heightText: "30", bottomText: "54",
  confidence: 0.9, source: "ai", needsInput: false, needsInputReason: "", tapeConfirmed: false, notes: null, bbox: null, fronts: [],
});
let root: Root | null = null;
let host: HTMLElement;
let saved: FlipLayoutItemDraft[] = [];
let start = () => [draft("a", "0", "12"), draft("b", "12", "30")];
function Page() {
  const [items, setItems] = useState(start);
  saved = items;
  return <FlipDoubleCheckList walls={[{ id: 1, label: "Wall 1", items }]} ceilingIn={96} onPatch={(_wall, key, patch) => setItems((now) => now.map((item) => (item.key === key ? { ...item, ...patch } : item)))} />;
}
const render = () => { host = document.body.appendChild(document.createElement("div")); root = createRoot(host); act(() => root!.render(<Page />)); };
const lines = () => Array.from(host.querySelectorAll("li"));
const type = (input: HTMLInputElement, value: string) => act(() => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
});
afterEach(() => { act(() => root?.unmount()); host.remove(); });

describe("Flip double-check list", () => {
  it("starts red and turns green on Correct without changing the size", () => {
    render();
    expect(lines().map((line) => line.dataset.confirmed)).toEqual(["false", "false"]);
    act(() => lines()[0]!.querySelector("button")!.click());
    expect(lines().map((line) => line.dataset.confirmed)).toEqual(["true", "false"]);
    expect(saved[0]!.widthText).toBe("12");
    expect(host.textContent).toContain("1 of 2 confirmed");
  });
  it("turns green by itself after a right size is typed, and stays red for a bad one", () => {
    render();
    const input = lines()[1]!.querySelector("input")!;
    act(() => input.focus());
    type(input, "abc");
    act(() => input.blur());
    expect(lines()[1]!.dataset.confirmed).toBe("false");
    act(() => input.focus());
    type(input, "33 1/2");
    act(() => input.blur());
    expect(saved[1]).toMatchObject({ widthText: "33 1/2", tapeConfirmed: true });
  });
  it("lights up the matching cabinet on the drawing", () => {
    render();
    act(() => { lines()[1]!.dispatchEvent(new MouseEvent("mouseover", { bubbles: true })); });
    expect(host.querySelector("g[data-active] text")?.textContent).toBe("2");
  });
  it("makes every door and drawer its own line, and tapping one in the drawing opens its size", () => {
    const before = start;
    start = () => [{ ...draft("b36", "0", "36"), kind: "base_cabinet" as const, heightText: "34 1/2", bottomText: "0", fronts: setFrontCounts([], 1, 2) }];
    render();
    start = before;
    const fronts = () => Array.from(host.querySelectorAll<HTMLElement>("[data-front]"));
    expect(fronts().map((front) => front.dataset.confirmed)).toEqual(["false", "false", "false"]);
    expect(host.textContent).toContain("0 of 4 confirmed");
    act(() => host.querySelector("[data-front-shape]")!.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    const [width, height] = Array.from(fronts()[0]!.querySelectorAll("input"));
    expect(document.activeElement).toBe(width);
    type(width!, "35 1/2");
    type(height!, "6");
    act(() => height!.focus());
    act(() => height!.blur());
    expect(saved[0]!.fronts[0]).toMatchObject({ kind: "drawer_front", widthText: "35 1/2", heightText: "6", tapeConfirmed: true });
    expect(saved[0]!.tapeConfirmed).toBe(false);
    const drawers = host.querySelector<HTMLSelectElement>("select")!;
    act(() => { drawers.value = "2"; drawers.dispatchEvent(new Event("change", { bubbles: true })); });
    expect(saved[0]!.fronts.map((front) => front.widthText)).toEqual(["35 1/2", "", "", ""]);
  });
});
