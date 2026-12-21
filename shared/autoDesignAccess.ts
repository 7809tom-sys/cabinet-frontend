// Who may RUN an Auto Design (issue #460, on the Nov 29, 2026 designer plans).
//
// Browsing is always open; only the Build action is gated, and only while the
// gate flag is on (client/src/lib/autoDesignAccessFlag.ts; default OFF).
//
// The rules live in cabinet-backend (designerAccess): 3 free designs per
// verified phone, $9.99 for 5 more, or an unlimited plan. A design is counted
// when it is SAVED, so a run spends nothing. This is UX only; the server
// enforces the allowance on save.

export interface AutoDesignAccessStatus {
  phoneVerified: boolean;
  unlimited: boolean;
  /** null when unlimited. */
  designsRemaining: number | null;
  /** Staff and affiliates are not counted against the consumer allowance. */
  exempt?: boolean;
}

export type AutoDesignRunBlockReason = "sign_in" | "verify_phone" | "subscribe";

export type AutoDesignRunDecision =
  | { allowed: true }
  | { allowed: false; reason: AutoDesignRunBlockReason; message: string };

export function decideAutoDesignRun(
  gateEnabled: boolean,
  signedIn: boolean,
  status: AutoDesignAccessStatus | null | undefined,
): AutoDesignRunDecision {
  if (!gateEnabled) return { allowed: true };
  if (!signedIn) {
    return { allowed: false, reason: "sign_in", message: "Sign in to run Auto Design. You can keep browsing the Designer without an account." };
  }
  // Status not loaded or unavailable: let the run through; saving is still enforced.
  if (!status || status.exempt || status.unlimited) return { allowed: true };
  if (!status.phoneVerified) {
    return { allowed: false, reason: "verify_phone", message: "Verify your mobile number to run Auto Design. Each phone number gets 3 free designs." };
  }
  if ((status.designsRemaining ?? 0) > 0) return { allowed: true };
  return { allowed: false, reason: "subscribe", message: "You've used your designs. Buy 5 more or go unlimited to keep designing." };
}

/** Customer-facing explanation of the 90-day credit. */
export const AUTO_DESIGN_CREDIT_COPY: readonly string[] = [
  "The $9.99 five-design pack comes back to you once: save a kitchen design within 90 days of paying and $9.99 is credited on your first kitchen order.",
  "Unlimited plans do not earn the credit.",
  "Designs and credit are tied to your verified mobile number.",
];
