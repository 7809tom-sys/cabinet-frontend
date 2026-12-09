// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STALE_CHUNK_RELOAD_FLAG } from "./staleChunkReload";

const indexHtml = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");
const guardScript = indexHtml.match(/<script>\s*([\s\S]*?cabinetdealz\.staleChunkReload[\s\S]*?)<\/script>/)?.[1] ?? "";

function failStylesheet(marked: boolean, href = "/assets/index-OLD.css") {
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = href;
  if (marked) link.setAttribute("data-cd-reload-on-error", "");
  document.head.appendChild(link);
  link.dispatchEvent(new Event("error"));
}

describe("index.html stylesheet reload guard", () => {
  let replace: ReturnType<typeof vi.fn>;
  let listeners: Array<[string, EventListenerOrEventListenerObject, boolean | AddEventListenerOptions | undefined]>;

  beforeEach(() => {
    vi.useFakeTimers();
    window.sessionStorage.clear();
    replace = vi.fn();
    vi.stubGlobal("location", { href: "https://www.cabinetdealz.com/design?x=1", replace, reload: vi.fn() });
    listeners = [];
    const add = window.addEventListener.bind(window);
    vi.spyOn(window, "addEventListener").mockImplementation((type, fn, opts) => {
      listeners.push([type, fn, opts]);
      add(type, fn, opts);
    });
    new Function(guardScript)();
  });

  afterEach(() => {
    for (const [type, fn, opts] of listeners) window.removeEventListener(type, fn, opts);
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
    document.head.innerHTML = "";
  });

  it("is present and shares the stale-chunk reload key", () => {
    expect(guardScript).toContain(`"${STALE_CHUNK_RELOAD_FLAG}"`);
    expect(listeners.some(([type, , opts]) => type === "error" && opts === true)).toBe(true);
  });

  it("reloads once, cache-busted, when a build stylesheet fails", () => {
    failStylesheet(true);
    vi.runAllTimers();
    expect(replace).toHaveBeenCalledTimes(1);
    expect(String(replace.mock.calls[0]![0])).toMatch(/^https:\/\/www\.cabinetdealz\.com\/design\?x=1&_reload=\d+$/);
    expect(JSON.parse(window.sessionStorage.getItem(STALE_CHUNK_RELOAD_FLAG)!)).toMatchObject({
      surface: "page-css",
      reason: "css-load",
    });

    failStylesheet(true);
    vi.runAllTimers();
    expect(replace).toHaveBeenCalledTimes(1);
  });

  it("does not reload when a chunk reload already used the guard", () => {
    window.sessionStorage.setItem(STALE_CHUNK_RELOAD_FLAG, JSON.stringify({ surface: "page", reason: "chunk-load" }));
    failStylesheet(true);
    vi.runAllTimers();
    expect(replace).not.toHaveBeenCalled();
  });

  it("ignores stylesheets the build did not mark (fonts, lazy-route CSS)", () => {
    failStylesheet(false, "https://fonts.googleapis.com/css2?family=Inter");
    failStylesheet(false, "/assets/DesignTool-OLD.css");
    vi.runAllTimers();
    expect(replace).not.toHaveBeenCalled();
    expect(window.sessionStorage.getItem(STALE_CHUNK_RELOAD_FLAG)).toBeNull();
  });
});
