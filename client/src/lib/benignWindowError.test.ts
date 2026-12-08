import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { isBenignWindowError } from "./benignWindowError";

describe("isBenignWindowError", () => {
  it("ignores the browser ResizeObserver loop warnings", () => {
    expect(isBenignWindowError("ResizeObserver loop completed with undelivered notifications.")).toBe(true);
    expect(isBenignWindowError("ResizeObserver loop limit exceeded")).toBe(true);
  });

  it("still reports real errors", () => {
    expect(isBenignWindowError("Cannot read properties of undefined (reading 'x')")).toBe(false);
    expect(isBenignWindowError("Uncaught ResizeObserver loop completed elsewhere")).toBe(false);
    expect(isBenignWindowError("")).toBe(false);
    expect(isBenignWindowError(undefined)).toBe(false);
  });

  it("is checked by the global error listener before the fatal banner", () => {
    const source = readFileSync(new URL("../main.tsx", import.meta.url), "utf8");
    expect(source).toContain("if (isBenignWindowError(event.message)) return;");
  });
});
