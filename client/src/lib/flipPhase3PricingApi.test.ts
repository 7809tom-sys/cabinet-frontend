import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { resolveFlipPhase3PricingApi } from "./flipPhase3PricingApi";

const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

describe("Flip Phase 3 pricing config path", () => {
  it("calls flipMyKitchen.projects.getPricingConfig and keeps a local fallback", () => {
    const apiSource = read("client/src/lib/flipPhase3PricingApi.ts");
    const materialsSource = read("client/src/lib/flipRefaceMaterials.ts");
    expect(apiSource).toContain("projects?.getPricingConfig");
    expect(materialsSource).toContain("flipMyKitchen.projects.getPricingConfig");
    expect(materialsSource).toContain("FLIP_DEFAULT_PRICING_CONFIG");
    expect(materialsSource).toContain("missingPricingQuery");

    const nestedQuery = { useQuery: vi.fn() };
    const legacyQuery = { useQuery: vi.fn() };
    const resolved = resolveFlipPhase3PricingApi({
      getPricingConfig: legacyQuery,
      projects: { getPricingConfig: nestedQuery },
    });
    expect(resolved.getPricingConfig).toBe(nestedQuery);
    expect(resolveFlipPhase3PricingApi({ getPricingConfig: legacyQuery }).getPricingConfig).toBe(legacyQuery);
    expect(resolveFlipPhase3PricingApi(undefined).getPricingConfig).toBeUndefined();
  });
});
