import { describe, it, expect } from "vitest";
import { TRPCClientError } from "@trpc/client";
import { UNAUTHED_ERR_MSG } from "@shared/const";
import { shouldRedirectToLoginOnError, unauthorizedNavigation } from "./authRedirect";

// Build a TRPCClientError with a chosen message (constructor takes the message).
function trpcErr(message: string): TRPCClientError<any> {
  return new TRPCClientError(message);
}

describe("shouldRedirectToLoginOnError (browser Back-trap guard)", () => {
  it("NEVER redirects on a background query error, even when unauthorized", () => {
    // This is the core fix: a guest browsing public pages can trigger a
    // protected query that 401s; redirecting here used to break the Back button.
    expect(shouldRedirectToLoginOnError(trpcErr(UNAUTHED_ERR_MSG), "query")).toBe(false);
  });

  it("does not redirect on a non-auth query error", () => {
    expect(shouldRedirectToLoginOnError(trpcErr("Something else broke"), "query")).toBe(false);
  });

  it("redirects on an unauthorized mutation only when auth.me has no user", () => {
    expect(shouldRedirectToLoginOnError(trpcErr(UNAUTHED_ERR_MSG), "mutation", null)).toBe(true);
    expect(shouldRedirectToLoginOnError(trpcErr(UNAUTHED_ERR_MSG), "mutation")).toBe(true);
  });

  it("leaves a procedure 401 on the form when auth.me already has a user", () => {
    expect(shouldRedirectToLoginOnError(trpcErr(UNAUTHED_ERR_MSG), "mutation", { id: 4, role: "admin" })).toBe(false);
  });

  it("does NOT redirect on a mutation error that is not the unauthorized message", () => {
    expect(shouldRedirectToLoginOnError(trpcErr("Validation failed"), "mutation", null)).toBe(false);
  });

  it("stays on the page when a session is still stored, and leaves only when it is gone", () => {
    const error = trpcErr(UNAUTHED_ERR_MSG);
    expect(unauthorizedNavigation(error, "mutation", null, true)).toBe("stay");
    expect(unauthorizedNavigation(error, "mutation", null, false)).toBe("signin");
    expect(unauthorizedNavigation(error, "mutation", { id: 4 }, false)).toBe("stay");
    expect(unauthorizedNavigation(error, "query", null, false)).toBe("stay");
  });

  it("ignores non-tRPC errors", () => {
    expect(shouldRedirectToLoginOnError(new Error(UNAUTHED_ERR_MSG), "mutation")).toBe(false);
    expect(shouldRedirectToLoginOnError("nope", "mutation")).toBe(false);
    expect(shouldRedirectToLoginOnError(null, "mutation")).toBe(false);
  });
});
