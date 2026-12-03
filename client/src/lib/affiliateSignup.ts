import { AUTH_STORAGE_KEY } from "./supabaseAuthStorage";
import { TAB_TEST_ACCOUNT_TOKEN_KEY } from "./trpcAuthFetch";

/** Supabase blocks another confirmation email for this long after one is sent. */
export const SIGNUP_EMAIL_COOLDOWN_SECONDS = 30;

export type SignupFieldErrors = {
  name?: string;
  email?: string;
  password?: string;
  confirm?: string;
  agreement?: string;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function signupFieldErrors(input: {
  requireName: boolean;
  requireAgreement: boolean;
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
  agreementAccepted: boolean;
}): SignupFieldErrors {
  const errors: SignupFieldErrors = {};
  if (input.requireName && !input.name.trim()) {
    errors.name = "Name is required.";
  }
  const email = input.email.trim();
  if (!email || !EMAIL_PATTERN.test(email)) {
    errors.email = "Enter a valid email address.";
  }
  if (input.password.length < 8) {
    errors.password = "Password must be at least 8 characters.";
  }
  if (input.password !== input.confirmPassword) {
    errors.confirm = "Passwords do not match.";
  }
  if (input.requireAgreement && !input.agreementAccepted) {
    errors.agreement = "Check the box to confirm you have read and agree.";
  }
  return errors;
}

export function signupHasFieldErrors(errors: SignupFieldErrors): boolean {
  return Object.values(errors).some((message) => Boolean(message));
}

/**
 * Supabase answers a second confirmation request with HTTP 429 and
 * "For security purposes, you can only request this after 30 seconds."
 * Returns the wait, in seconds, or null when this is some other failure.
 */
export function signupRateLimitSeconds(error: unknown): number | null {
  if (!error || typeof error !== "object") return null;
  const status = "status" in error ? Number((error as { status?: unknown }).status) : NaN;
  const message = "message" in error ? String((error as { message?: unknown }).message ?? "") : "";
  const limited = status === 429
    || /only request this after/i.test(message)
    || /too many requests/i.test(message)
    || /rate limit/i.test(message);
  if (!limited) return null;
  const matched = message.match(/after\s+(\d+)\s+seconds/i);
  const seconds = matched ? Number(matched[1]) : SIGNUP_EMAIL_COOLDOWN_SECONDS;
  return Number.isFinite(seconds) && seconds > 0 ? seconds : SIGNUP_EMAIL_COOLDOWN_SECONDS;
}

export function signupRateLimitMessage(secondsLeft: number): string {
  const seconds = Math.max(1, Math.ceil(secondsLeft));
  return `Please wait ${seconds} ${seconds === 1 ? "second" : "seconds"} before requesting another confirmation email.`;
}

/**
 * A stored Supabase session or test-account token means this tab may already
 * be signed in. The public affiliate page uses that to decide whether it can
 * paint marketing copy before auth.me returns. An empty store is a guest.
 */
export function tabMayBeSignedIn(storage: Pick<Storage, "getItem"> | null | undefined): boolean {
  if (!storage) return false;
  try {
    return Boolean(storage.getItem(AUTH_STORAGE_KEY) || storage.getItem(TAB_TEST_ACCOUNT_TOKEN_KEY));
  } catch {
    return false;
  }
}
