import { existsSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const read = (path: string) => readFileSync(resolve(root, path), "utf8");
const hub = read("client/src/components/affiliate/AffiliateMarketingHub.tsx");
const kbisPublicDir = resolve(root, "client/public/marketing/kbis-2027");

const RETIRED_KBIS_FILES = [
  "cabinetdealz-kbis-booth-closets.jpg",
  "cabinetdealz-kbis-booth-final.jpg",
  "cabinetdealz-kbis-booth-pop.png",
  "cabinetdealz-kbis-booth-concept.jpg",
  "cabinetdealz-kbis-2027-opportunity-deck.pdf",
];

describe("retired KBIS 2027 Cabinetdealz assets", () => {
  it("does not ship the old booth renders or opportunity deck", () => {
    for (const file of RETIRED_KBIS_FILES) {
      expect(existsSync(resolve(kbisPublicDir, file)), file).toBe(false);
    }
    if (existsSync(kbisPublicDir)) {
      expect(readdirSync(kbisPublicDir)).toEqual([]);
    }
  });

  it("does not keep a leftover booth panel, harness, or screenshot spec", () => {
    expect(existsSync(resolve(root, "client/src/components/affiliate/KbisBoothAssetsPanel.tsx"))).toBe(false);
    expect(existsSync(resolve(root, "client/src/kbisBoothScreenshotHarness.tsx"))).toBe(false);
    expect(existsSync(resolve(root, "client/dev/kbis-booth-shot.html"))).toBe(false);
    expect(existsSync(resolve(root, "e2e/kbis-booth-panel.spec.ts"))).toBe(false);
    expect(existsSync(resolve(root, "shared/kbisBoothAssets.ts"))).toBe(false);
  });

  it("is not shown in the affiliate Marketing Hub", () => {
    expect(hub).not.toContain("KbisBoothAssetsPanel");
    expect(hub).not.toContain('value="booth"');
    expect(hub).not.toContain("kbis-booth-tab");
    expect(hub).not.toContain("KBIS 2027 Booth");
    expect(hub).not.toContain("/marketing/kbis-2027/");
  });
});

describe("affiliate Welcome Guide PDF on the public site", () => {
  it("ships the rebranded file from client/public so Vercel can serve it", () => {
    const pdf = resolve(root, "client/public/old-guys-cabinetry-affiliate-welcome-guide.pdf");
    expect(existsSync(pdf)).toBe(true);
    const bytes = readFileSync(pdf);
    expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
    expect(bytes.length).toBeGreaterThan(1000);
  });

  it("rewrites the welcome guide before the SPA catch-all", () => {
    const vercel = JSON.parse(read("vercel.json")) as {
      rewrites: Array<{ source: string; destination: string }>;
    };
    const welcome = vercel.rewrites.find(
      (rule) => rule.source === "/old-guys-cabinetry-affiliate-welcome-guide.pdf",
    );
    expect(welcome?.destination).toContain("/old-guys-cabinetry-affiliate-welcome-guide.pdf");
    const welcomeIndex = vercel.rewrites.indexOf(welcome!);
    const spaIndex = vercel.rewrites.findIndex((rule) => rule.destination === "/index.html");
    expect(welcomeIndex).toBeGreaterThanOrEqual(0);
    expect(spaIndex).toBeGreaterThan(welcomeIndex);
  });
});
