import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const app = source("../App.tsx");
const designer = source("./DesignTool.tsx");
const nav = source("../components/TopNav.tsx");
const home = source("./Home.tsx");
const studio = source("./VendorClosetStudio.tsx");

describe("public Closet Studio replacement boundary", () => {
  it("provides one canonical Closet route while leaving the kitchen Designer and old studio preview alias intact", () => {
    expect(app).toContain('<Route path="/closet">');
    expect(app).toContain('<Route path="/design">');
    expect(app).toContain('<Route path="/vendor/closet-studio">');
    expect(app).toContain('<VendorClosetStudio />');
  });

  it("sends a Closet selection on /design straight to Closet Studio without MasterTrac catalog UI", () => {
    const chooser = designer.slice(designer.indexOf("{ROOM_TYPES.map((rt) => ("), designer.indexOf('data-testid="closet-studio-handoff"'));
    expect(chooser).toContain('setRoomType(rt.value)');
    expect(chooser).toContain('rt.value === "closet"');
    expect(chooser).toContain("openClosetStudio()");
    expect(chooser).not.toContain('rt.value === "closet"\n                        ? "closetparts"');
    expect(designer).toContain("const openClosetStudio = useCallback(() => {");
    expect(designer).toContain("navigate(closetStudioHref);");
    expect(designer).toContain('if (requestedDesignerRoom(search) !== "closet") return;');
    expect(designer).toContain("if (loadDesignId != null) return;");
    expect(designer).toContain("onClosetSelect={() => {");
    expect(designer).toContain('data-testid="open-closet-studio-from-legacy"');
    expect(designer).toContain('href={closetStudioHref}');
    expect(designer).toContain('const closetStudioHref = affiliateSlug ? `/store/${encodeURIComponent(affiliateSlug)}/closet` : "/closet"');
    expect(designer).toContain("Open Closet Studio");
    expect(designer).not.toContain("WoodTrac MasterTrac");
    expect(designer).not.toContain('data-testid="open-mastertrac-tower-planner"');
    expect(designer).not.toContain('(["closetparts", "base", "corner", "wall", "tall", "appliance", "opening", "panel", "accessory"] as const)');
  });

  it("advertises the canonical route on Home, desktop More and the phone menu without changing kitchen navigation", () => {
    expect(home).toContain('<Link href="/closet">');
    expect(home).toContain("Plan a Closet");
    expect(nav).toContain('{ key: "nav_closet_studio", href: "/closet" }');
    expect(nav).toContain('{ key: "nav_design_tool", href: "/design" }');
    expect(nav).toContain('const ALL_LINKS: NavLink[] = [...PRIMARY_LINKS, ...MORE_LINKS]');
  });

  it("offers a labeled Kitchen Designer return from both Studio screens without removing the room-choice back action", () => {
    expect((studio.match(/data-testid="closet-to-kitchen"/g) ?? [])).toHaveLength(2);
    expect((studio.match(/href="\/design"/g) ?? [])).toHaveLength(2);
    expect(studio).toContain("Kitchen Designer");
    expect(studio).toContain('aria-label="Back to room choice"');
    expect(studio).toContain('const storageKey = affiliateSlug ? `${STORAGE_KEY}:${affiliateSlug}` : STORAGE_KEY;');
    expect(studio).toContain("if (isReviewDemo) return;");
    expect(studio).toContain("sessionStorage.setItem(closetStudioTabStorageKey(storageKey), JSON.stringify(design));");
  });

  it("keeps source-priced reference outside checkout and sample mode outside personal local drafts", () => {
    expect(studio).toContain('const storageKey = affiliateSlug ? `${STORAGE_KEY}:${affiliateSlug}` : STORAGE_KEY;');
    expect(studio).toContain("if (isReviewDemo) return;");
    expect(studio).toContain("sessionStorage.setItem(closetStudioTabStorageKey(storageKey), JSON.stringify(design));");
    expect(studio).toContain('Not checkout pricing');
    expect(studio).toContain('href="/closet" className="shrink-0 underline underline-offset-2"');
    expect(studio).not.toContain("Invoice (dealer)");
  });
});
