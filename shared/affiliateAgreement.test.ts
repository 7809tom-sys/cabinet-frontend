import { describe, expect, it } from "vitest";
import { AFFILIATE_MEMBERSHIP } from "./affiliate";
import {
  AFFILIATE_AGREEMENT_VERSION,
  agreementMentionsForbiddenWords,
  affiliateAgreementDisplayVersion,
  affiliateAgreementVersionLabel,
  buildAffiliateAgreementText,
  checkoutAcknowledgementsValid,
} from "./affiliateAgreement";
import { AFFILIATE_OPERATOR_NOTICE } from "./affiliateOperatorNotice";
import { buildSalesRepAgreementText } from "./salesRepAgreement";

describe("affiliate agreement", () => {
  const text = buildAffiliateAgreementText();

  it("is a completed agreement and records a version", () => {
    expect(text.startsWith("Affiliate Agreement")).toBe(true);
    expect(text).not.toMatch(/draft/i);
    expect(text).not.toContain("Tom");
    expect(text).toContain(affiliateAgreementVersionLabel(AFFILIATE_AGREEMENT_VERSION));
    expect(affiliateAgreementDisplayVersion()).toBe("Version 1.0");
    expect(affiliateAgreementDisplayVersion("affiliate-agreement@2.1")).toBe("Version 2.1");
    expect(text).toContain("governed by the laws of the State of Florida");
    expect(text).toContain("courts located in Sarasota County, Florida");
    expect(text).not.toContain("TODO: Tom and his attorney will choose the governing law");
  });

  it("covers the commercial points and both membership prices", () => {
    expect(text).toContain("not an employee, agent, joint venturer, or partner of Old Guys Cabinetry");
    expect(text).toContain("solely responsible for its own taxes");
    expect(text).toContain("no authority to bind Old Guys Cabinetry");
    expect(text).toContain("when an order is completed");
    expect(text).toContain(`$${AFFILIATE_MEMBERSHIP.priceUsd.toLocaleString("en-US")}`);
    expect(text).toContain(`$${AFFILIATE_MEMBERSHIP.monthlyPriceUsd}`);
    expect(text).toContain(`${AFFILIATE_MEMBERSHIP.monthlyMinimumMonths} paid months`);
    expect(text).toContain("approved sales representative");
    expect(text).toContain("material sales");
    expect(text).toContain("excludes freight, shipping, tax, fees, and affiliate-only cost fees");
    expect(text).toContain("does not replace the website Terms & Conditions");
  });

  it("does not mention inventory or stock", () => {
    expect(agreementMentionsForbiddenWords(text)).toEqual([]);
  });
});

describe("checkout acknowledgements", () => {
  const now = "2026-11-11T15:00:00.000Z";

  it("requires both boxes, a time, and the agreement version", () => {
    expect(checkoutAcknowledgementsValid({
      operatorNoticeAccepted: false,
      operatorNoticeAcceptedAt: now,
      agreementAccepted: true,
      agreementAcceptedAt: now,
      agreementVersion: AFFILIATE_AGREEMENT_VERSION,
    }).ok).toBe(false);

    const ready = checkoutAcknowledgementsValid({
      operatorNoticeAccepted: true,
      operatorNoticeAcceptedAt: now,
      agreementAccepted: true,
      agreementAcceptedAt: now,
      agreementVersion: affiliateAgreementVersionLabel(),
    });
    expect(ready.ok).toBe(true);
    if (ready.ok) expect(ready.agreementVersion).toContain("affiliate-agreement@");
  });

  it("sets Florida law and Sarasota County venue on the sales rep draft too", () => {
    const text = buildSalesRepAgreementText();
    expect(text.startsWith("DRAFT")).toBe(true);
    expect(text).toContain("material sales");
    expect(text).toContain("Freight, shipping, tax, fees, and affiliate-only cost fees are not included");
    expect(text).toContain("governed by the laws of the State of Florida");
    expect(text).toContain("courts of Sarasota County, Florida");
    expect(text).not.toContain("TODO: Tom and his attorney will choose the governing law");
  });

  it("uses the plain operator sentences", () => {
    expect(AFFILIATE_OPERATOR_NOTICE.independent).toMatch(/independent operator/i);
    expect(AFFILIATE_OPERATOR_NOTICE.independent).toMatch(/not an employee/i);
    expect(AFFILIATE_OPERATOR_NOTICE.paidOnCompletion).toMatch(/paid on completion of an order/i);
  });
});
