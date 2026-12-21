import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync(new URL("./EmailGate.tsx", import.meta.url), "utf8");
const translations = readFileSync(new URL("../../lib/i18n/site.ts", import.meta.url), "utf8");

describe("Design Tool email gate", () => {
  it("labels email, name, and phone as required", () => {
    expect(source).toContain("Email address <span className=\"font-normal text-muted-foreground\">(required)</span>");
    expect(source).toContain("Name <span className=\"font-normal text-muted-foreground\">(required)</span>");
    expect(source).toContain("Phone <span className=\"font-normal text-muted-foreground\">(required)</span>");
    expect(source).not.toContain("Name (optional)");
    expect(source).not.toContain("Phone (optional)");
    expect(source).not.toContain("They are not required to open the Designer.");
  });

  it("does not continue until email, a trimmed name, and a valid phone are all present", () => {
    expect(source).toContain("const nameValid = name.trim().length > 0;");
    expect(source).toContain("const phoneValid = normalizePhone(phone) != null;");
    expect(source).toContain("const canContinue = valid && nameValid && phoneValid;");
    expect(source).toContain("if (!canContinue) return;");
    expect(source).toContain("name: name.trim(),");
    expect(source).toContain("phone: phone.trim(),");
  });

  it("keeps the placeholders from calling name or phone optional", () => {
    expect(translations).toContain('dt_gate_sub: "We’ll use your email to save your design and materials list."');
    expect(translations).not.toContain("Full name (optional)");
    expect(translations).not.toContain('dt_gate_phone_ph: "Phone (optional)"');
    expect(translations).not.toContain('dt_gate_name_ph: "Nombre completo (opcional)"');
    expect(translations).not.toContain('dt_gate_phone_ph: "Teléfono (opcional)"');
    expect(translations).not.toContain('dt_gate_name_ph: "全名（可选）"');
    expect(translations).not.toContain('dt_gate_phone_ph: "电话（可选）"');
  });

  it("still lets a signed-in user with an email skip the form", () => {
    expect(source).toContain("if (user?.email) {");
    expect(source).toContain("onVerified({ email: user.email, name: user.name ?? undefined });");
  });
});
