// Affiliate Agreement. Admin can replace the published text from the
// Operations legal-page slot. Checkout records the version the affiliate
// accepted. This document is separate from the website Terms & Conditions and
// from any product warranty.

import { AFFILIATE_MEMBERSHIP, membershipOptionsLabel } from "./affiliate";

export const AFFILIATE_AGREEMENT_SLUG = "affiliate-agreement";
export const AFFILIATE_AGREEMENT_VERSION = "1.0";

export const AFFILIATE_AGREEMENT_NOTICE =
  "Please review the Affiliate Agreement before creating your account or paying the membership fee. This Agreement is separate from the website Terms & Conditions and does not modify any product warranty.";

export function affiliateAgreementVersionLabel(version: string = AFFILIATE_AGREEMENT_VERSION): string {
  return `${AFFILIATE_AGREEMENT_SLUG}@${version}`;
}

/** Human-readable version for the signup copy, e.g. "Version 1.0". */
export function affiliateAgreementDisplayVersion(versionLabel: string = affiliateAgreementVersionLabel()): string {
  const separator = versionLabel.lastIndexOf("@");
  const version = separator >= 0 ? versionLabel.slice(separator + 1) : versionLabel;
  return `Version ${version.trim()}`;
}

export function buildAffiliateAgreementText(version: string = AFFILIATE_AGREEMENT_VERSION): string {
  const prices = membershipOptionsLabel();
  return [
    "Affiliate Agreement",
    `Version: ${affiliateAgreementVersionLabel(version)}`,
    "",
    "This Affiliate Agreement (this “Agreement”) is entered into between Old Guys Cabinetry (“Old Guys Cabinetry,” “we,” “us,” or “our”) and you (“Affiliate,” “you,” or “your”). By creating an affiliate account or paying the membership fee, you agree to the terms of this Agreement.",
    "",
    "1. Independent Contractor",
    "Affiliate is an independent contractor and is not an employee, agent, joint venturer, or partner of Old Guys Cabinetry. Affiliate is solely responsible for its own taxes, expenses, and business operations. Affiliate has no authority to bind Old Guys Cabinetry, enter into contracts on its behalf, or make representations on its behalf. As an affiliate, you operate a branded Old Guys Cabinetry storefront and are expected to actively sell Old Guys Cabinetry products.",
    "",
    "2. Compensation",
    "Commission is earned when an order is completed. For purposes of this program, an order is completed when its status is confirmed. An order that is not confirmed does not earn commission.",
    "",
    "3. Membership Fee",
    `The membership fee is ${prices}.`,
    `Annual plan: $${AFFILIATE_MEMBERSHIP.priceUsd.toLocaleString("en-US")} per year, covering a twelve-month term. The plan renews only upon payment for a subsequent year. Amounts paid are non-refundable, and access continues through the end of the paid term.`,
    `Monthly plan: $${AFFILIATE_MEMBERSHIP.monthlyPriceUsd} per month, billed monthly. The first ${AFFILIATE_MEMBERSHIP.monthlyMinimumMonths} paid months are a minimum commitment. Cancellation before the minimum is not available in your account; if billing is stopped in Stripe before the commitment is satisfied, the remaining minimum months will still be billed through the commitment date. After the minimum, you may cancel and billing stops at the end of the month already paid.`,
    "",
    "4. Sales Representative Credit",
    "If you select an approved sales representative when you pay, that representative will be credited with the sale of your affiliate account. The representative's flat fee and residual are the amounts then saved in Old Guys Cabinetry's commission settings and will apply to your account notwithstanding later changes to those settings. The residual applies only to material sales, meaning the merchandise subtotal of your confirmed orders, and excludes freight, shipping, tax, fees, and affiliate-only cost fees. If an order has no separate material subtotal, it will be flagged and no residual will be calculated.",
    "",
    "5. Brand and Storefront License",
    "Old Guys Cabinetry grants you a limited, non-exclusive, non-transferable license to operate a storefront under your own name and to use the Old Guys Cabinetry name solely as described in this program. You may not copy the software, hold yourself out as Old Guys Cabinetry, or promise terms that Old Guys Cabinetry has not approved.",
    "",
    "6. Conduct",
    "You will not make false or misleading claims about products, pricing, availability, or delivery dates. You will comply with this Agreement and will not bind Old Guys Cabinetry to any promise or representation.",
    "",
    "7. Fulfillment",
    "You sell through your storefront. Old Guys Cabinetry and its suppliers will fulfill and ship orders to customers. You will not ship orders yourself.",
    "",
    "8. Termination",
    "Old Guys Cabinetry may terminate this Agreement if you breach it and may disable your storefront. You may terminate this Agreement after satisfying the membership commitment described in Section 3. Amounts already earned and the limitations of liability in this Agreement survive termination.",
    "",
    "9. Limitation of Liability",
    "To the maximum extent permitted by law, Old Guys Cabinetry will not be liable for indirect, incidental, special, or consequential damages arising from your use of the storefront. Old Guys Cabinetry's aggregate liability to you arising from the membership will not exceed the membership fees you paid during the three months preceding the claim.",
    "",
    "10. Governing Law and Venue",
    "This Agreement is governed by the laws of the State of Florida, without regard to conflict-of-law principles. The parties agree to exclusive venue in the state or federal courts located in Sarasota County, Florida.",
    "",
    "11. Separate Document",
    "This Agreement is solely between Old Guys Cabinetry and Affiliate. It does not replace the website Terms & Conditions, the Privacy Policy, or any manufacturer warranty.",
  ].join("\n");
}

export function agreementMentionsForbiddenWords(text: string): string[] {
  const found: string[] = [];
  if (/\binventory\b/i.test(text)) found.push("inventory");
  if (/\bstock\b/i.test(text)) found.push("stock");
  return found;
}

export type CheckoutAcknowledgementInput = {
  operatorNoticeAccepted: boolean;
  operatorNoticeAcceptedAt: string | null;
  agreementAccepted: boolean;
  agreementAcceptedAt: string | null;
  agreementVersion: string | null;
};

export function checkoutAcknowledgementsValid(
  input: CheckoutAcknowledgementInput,
): { ok: true; operatorNoticeAcceptedAt: string; agreementAcceptedAt: string; agreementVersion: string } | { ok: false; message: string } {
  if (!input.operatorNoticeAccepted) {
    return { ok: false, message: "Check the box that you are an independent operator and that you are paid on completion of an order." };
  }
  if (!input.agreementAccepted) {
    return { ok: false, message: "Check the box that you agree to the Affiliate Agreement." };
  }
  const operatorNoticeAcceptedAt = parseTimestamp(input.operatorNoticeAcceptedAt);
  if (!operatorNoticeAcceptedAt) {
    return { ok: false, message: "The independent-operator acknowledgement needs a time." };
  }
  const agreementAcceptedAt = parseTimestamp(input.agreementAcceptedAt);
  if (!agreementAcceptedAt) {
    return { ok: false, message: "The agreement acknowledgement needs a time." };
  }
  const agreementVersion = (input.agreementVersion ?? "").trim();
  if (!agreementVersion) {
    return { ok: false, message: "The agreement version is missing." };
  }
  return { ok: true, operatorNoticeAcceptedAt, agreementAcceptedAt, agreementVersion };
}

function parseTimestamp(value: string | null): string | null {
  if (!value) return null;
  const time = Date.parse(value);
  if (!Number.isFinite(time)) return null;
  return new Date(time).toISOString();
}
