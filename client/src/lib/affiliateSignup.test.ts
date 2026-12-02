import { describe, expect, it } from "vitest";
import { AUTH_STORAGE_KEY } from "./supabaseAuthStorage";
import { TAB_TEST_ACCOUNT_TOKEN_KEY } from "./trpcAuthFetch";
import {
  signupFieldErrors,
  signupHasFieldErrors,
  signupRateLimitMessage,
  signupRateLimitSeconds,
  tabMayBeSignedIn,
} from "./affiliateSignup";

describe("affiliate signup validation", () => {
  const blank = {
    requireName: true,
    requireAgreement: true,
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    agreementAccepted: false,
  };

  it("flags an empty name, a bad email, a short password, a mismatch, and a missing agreement", () => {
    const errors = signupFieldErrors({
      ...blank,
      email: "not-an-email",
      password: "short",
      confirmPassword: "other",
    });
    expect(errors.name).toBe("Name is required.");
    expect(errors.email).toBe("Enter a valid email address.");
    expect(errors.password).toBe("Password must be at least 8 characters.");
    expect(errors.confirm).toBe("Passwords do not match.");
    expect(errors.agreement).toMatch(/read and agree/);
    expect(signupHasFieldErrors(errors)).toBe(true);
  });

  it("accepts a complete affiliate signup", () => {
    const errors = signupFieldErrors({
      ...blank,
      name: "Ada Lovelace",
      email: "ada@example.com",
      password: "correct-horse",
      confirmPassword: "correct-horse",
      agreementAccepted: true,
    });
    expect(signupHasFieldErrors(errors)).toBe(false);
  });

  it("does not require a name or agreement outside the affiliate portal", () => {
    const errors = signupFieldErrors({
      ...blank,
      requireName: false,
      requireAgreement: false,
      email: "ada@example.com",
      password: "correct-horse",
      confirmPassword: "correct-horse",
    });
    expect(errors).toEqual({});
  });
});

describe("signup confirmation rate limit", () => {
  it("maps Supabase 429 to a 30 second wait and a friendly message", () => {
    expect(signupRateLimitSeconds({
      status: 429,
      message: "For security purposes, you can only request this after 30 seconds.",
    })).toBe(30);
    expect(signupRateLimitMessage(30)).toBe(
      "Please wait 30 seconds before requesting another confirmation email.",
    );
    expect(signupRateLimitMessage(1)).toBe(
      "Please wait 1 second before requesting another confirmation email.",
    );
  });

  it("leaves other signup failures alone", () => {
    expect(signupRateLimitSeconds({ status: 400, message: "Password should be at least 6 characters" })).toBeNull();
    expect(signupRateLimitSeconds(null)).toBeNull();
  });
});

describe("affiliate page session hint", () => {
  it("treats an empty tab as a guest and a stored session as possibly signed in", () => {
    const values = new Map<string, string>();
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
    };
    expect(tabMayBeSignedIn(storage)).toBe(false);
    values.set(AUTH_STORAGE_KEY, "{\"access_token\":\"x\"}");
    expect(tabMayBeSignedIn(storage)).toBe(true);
    values.delete(AUTH_STORAGE_KEY);
    values.set(TAB_TEST_ACCOUNT_TOKEN_KEY, "test");
    expect(tabMayBeSignedIn(storage)).toBe(true);
    expect(tabMayBeSignedIn(null)).toBe(false);
  });
});
