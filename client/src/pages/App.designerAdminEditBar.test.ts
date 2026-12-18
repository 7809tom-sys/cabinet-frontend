import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(resolve(process.cwd(), "client/src/App.tsx"), "utf8");

describe("Admin edit-mode banner", () => {
  it("does not render the purple admin strip on any shell", () => {
    expect(source).not.toContain("AdminEditModeBar");
    expect(source).not.toContain("hideAdminEditModeBar");
    expect(source).not.toContain("adminChrome");
    const layout = source.slice(source.indexOf("function AppLayout"), source.indexOf("function CartWithLayout"));
    expect(layout).toContain("<TopNav />");
    const homeRoute = source.slice(source.indexOf('<Route path="/">'), source.indexOf("{/* Branded affiliate storefront"));
    expect(homeRoute).toContain("<Home />");
    expect(homeRoute).not.toContain("AdminEditModeBar");
  });
});
