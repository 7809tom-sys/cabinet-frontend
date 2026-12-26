// @vitest-environment jsdom
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { FlipDoubleCheckList } from "./FlipDoubleCheckList";
import type { FlipLayoutItemDraft } from "./flipLayoutDraft";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const draft = (key: string, left: string, width: string): FlipLayoutItemDraft => ({
  key, id: null, kind: "wall_cabinet", label: `Upper ${key}`, leftText: left, widthText: width, heightText: "30", bottomText: "54",
  confidence: 0.9, source: "ai", needsInput: false, needsInputReason: "", tapeConfirmed: false, notes: null, bbox: null, fronts: [],
});
let root: Root | null = null;
let host: HTMLElement;
let saved: FlipLayoutItemDraft[] = [];
function Page() {
  const [items, setItems] = useState([draft("a", "0", "12"), draft("b", "12", "30")]);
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
});
