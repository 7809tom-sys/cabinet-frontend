import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("affiliate admin actions", () => {
  const source = readFileSync(resolve(process.cwd(), "client/src/components/admin/AffiliatesAdmin.tsx"), "utf8");

  it("offers explicit Suspend and Delete actions per affiliate", () => {
    expect(source).toContain("adminDelete.useMutation");
    expect(source).toContain("status: \"paused\", storefrontEnabled: false");
    expect(source).toContain("Suspended");
    expect(source).toContain("Delete affiliate");
    expect(source).toContain("deleteTarget");
  });

  it("explains why a store with history must be suspended instead", () => {
    expect(source).toContain("the delete is refused");
    expect(source).toContain("suspend it instead");
  });
});
