import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync(new URL("./DesignTool.tsx", import.meta.url), "utf8");

describe("Designer entry contact requirement", () => {
  it("removes the optional ninety-second contact banner", () => {
    expect(source).not.toContain("OptionalContactNudge");
    expect(source).not.toContain("showOptionalContactNudge");
    expect(source).not.toContain("optionalContactDismissed");
    expect(source).not.toContain("90_000");
    expect(source).not.toContain('interaction: "contact_update"');
    expect(existsSync(new URL("../components/design/OptionalContactNudge.tsx", import.meta.url))).toBe(false);
  });

  it("still records the entry lead with the name and phone from the gate, and still skips staff lead rows", () => {
    expect(source).toContain("name: contact.name,");
    expect(source).toContain("phone: contact.phone,");
    expect(source).toContain("setVerifiedName(contact.name ?? \"\");");
    expect(source).toContain("setVerifiedPhone(contact.phone ?? \"\");");
    expect(source).toContain("if (skipsDesignerLeadGate(signedInRole)) return;");
  });
});
