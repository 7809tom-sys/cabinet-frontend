import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const designTool = readFileSync(resolve(process.cwd(), "client/src/pages/DesignTool.tsx"), "utf8");
const emailGate = readFileSync(resolve(process.cwd(), "client/src/components/design/EmailGate.tsx"), "utf8");

describe("designer launch lead capture", () => {
  it("records the lead from the frozen DesignTool page after EmailGate verifies contact", () => {
    expect(emailGate).toContain("onVerified({");
    expect(emailGate).not.toContain("captureLead");
    expect(designTool).toContain("trpc.design.captureLead.useMutation()");
    expect(designTool).toContain("captureLead.mutate({");
    expect(designTool).toContain("email: contact.email");
    expect(designTool).toContain("name: contact.name");
    expect(designTool).toContain("phone: contact.phone");
    expect(designTool).toContain("affiliateSlug: affiliateSlug ?? undefined");
    expect(designTool).toContain("featuredStyleId: featuredStyleIdForAttribution");
  });
});
