import { describe, expect, it } from "vitest";
import { parsePaymentLinkAmount } from "./paymentLinkAmount";

describe("payment link amount input", () => {
  it("accepts dollars and cents", () => {
    expect(parsePaymentLinkAmount("500", 1490.62)).toEqual({ ok: true, cents: 50000 });
    expect(parsePaymentLinkAmount("500.5", 1490.62)).toEqual({ ok: true, cents: 50050 });
    expect(parsePaymentLinkAmount("$1,490.62", 1490.62)).toEqual({ ok: true, cents: 149062 });
    expect(parsePaymentLinkAmount(" 644.24 ", 1490.62)).toEqual({ ok: true, cents: 64424 });
  });

  it("refuses an empty, malformed, or non-positive amount", () => {
    expect(parsePaymentLinkAmount("", 100)).toMatchObject({ ok: false });
    expect(parsePaymentLinkAmount("abc", 100)).toMatchObject({ ok: false });
    expect(parsePaymentLinkAmount("10.001", 100)).toMatchObject({ ok: false });
    expect(parsePaymentLinkAmount("0", 100)).toMatchObject({ ok: false });
    expect(parsePaymentLinkAmount("-5", 100)).toMatchObject({ ok: false });
  });

  it("caps the amount at the order's amount due", () => {
    expect(parsePaymentLinkAmount("100.01", 100)).toMatchObject({ ok: false });
    expect(parsePaymentLinkAmount("100", 100)).toEqual({ ok: true, cents: 10000 });
    expect(parsePaymentLinkAmount("50", 0)).toMatchObject({ ok: false });
  });
});
