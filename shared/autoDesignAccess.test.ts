import { describe, expect, it } from "vitest";
import { decideAutoDesignRun, type AutoDesignAccessStatus } from "./autoDesignAccess";

const base: AutoDesignAccessStatus = { phoneVerified: true, unlimited: false, designsRemaining: 3 };
const reason = (signedIn: boolean, status: AutoDesignAccessStatus | null) => {
  const d = decideAutoDesignRun(true, signedIn, status);
  return d.allowed ? "allowed" : d.reason;
};

describe("Auto Design gate", () => {
  it("allows everything while the gate is off", () => {
    expect(decideAutoDesignRun(false, false, null).allowed).toBe(true);
  });
  it("asks for sign-in, then a phone, then more designs", () => {
    expect(reason(false, null)).toBe("sign_in");
    expect(reason(true, { ...base, phoneVerified: false })).toBe("verify_phone");
    expect(reason(true, { ...base, designsRemaining: 0 })).toBe("subscribe");
    expect(reason(true, base)).toBe("allowed");
  });
  it("never gates unlimited plans, staff or affiliates", () => {
    expect(reason(true, { ...base, unlimited: true, designsRemaining: null })).toBe("allowed");
    expect(reason(true, { ...base, phoneVerified: false, exempt: true })).toBe("allowed");
  });
});
