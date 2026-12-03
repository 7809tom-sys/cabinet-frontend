// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({
  getSession: vi.fn(),
  signInWithOAuth: vi.fn(),
  signInWithPassword: vi.fn(),
  signUp: vi.fn(),
  resend: vi.fn(),
  resetPasswordForEmail: vi.fn(),
}));

vi.mock("@/lib/supabase", () => ({ supabase: { auth } }));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      auth: {
        me: { invalidate: vi.fn(), fetch: vi.fn() },
        signInDestination: { fetch: vi.fn() },
      },
    }),
    auth: {
      testAccountsEnabled: { useQuery: () => ({ data: { enabled: false } }) },
      testLogin: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
    },
    affiliates: {
      bySlug: { useQuery: () => ({ data: undefined }) },
    },
    legalPages: {
      published: {
        useQuery: () => ({ data: undefined, isLoading: false, isError: true, error: { message: "not found" }, refetch: () => undefined }),
      },
    },
  },
}));

vi.mock("@/contexts/LanguageContext", () => ({
  useLanguage: () => ({ t: (key: string) => key, lang: "en" }),
}));

vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

import SignIn from "./SignIn";
import { AFFILIATE_AGREEMENT_DRAFT_BANNER } from "@shared/affiliateAgreement";

function openAffiliateSignup() {
  window.history.replaceState({}, "", "/signin?portal=affiliate&returnTo=%2Faffiliate&tab=signup");
  render(<SignIn />);
}

function fillValidAccount() {
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Ada Lovelace" } });
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "ada@example.com" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "correct-horse" } });
  fireEvent.change(screen.getByLabelText("Confirm password"), { target: { value: "correct-horse" } });
  fireEvent.click(screen.getByRole("checkbox", { name: /I have read and agree/ }));
}

describe("affiliate create account", () => {
  beforeEach(() => {
    class ResizeObserverStub {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    vi.stubGlobal("ResizeObserver", ResizeObserverStub);
    auth.getSession.mockReset();
    auth.signUp.mockReset();
    auth.resend.mockReset();
    auth.getSession.mockResolvedValue({ data: { session: null } });
    auth.signUp.mockResolvedValue({
      data: { user: { identities: [{ id: "new" }] }, session: null },
      error: null,
    });
  });

  afterEach(() => {
    cleanup();
    window.history.replaceState({}, "", "/");
  });

  it("opens Create Account from tab=signup and shows the existing agreement", () => {
    openAffiliateSignup();
    expect(screen.getByRole("tab", { name: "Create Account" }).getAttribute("data-state")).toBe("active");
    expect(screen.getByText(AFFILIATE_AGREEMENT_DRAFT_BANNER)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Open the agreement page" }).getAttribute("href")).toBe("/affiliate-agreement");
  });

  it("shows inline errors, including an empty name, and does not submit", () => {
    openAffiliateSignup();
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "short" } });
    fireEvent.change(screen.getByLabelText("Confirm password"), { target: { value: "different" } });
    fireEvent.click(screen.getByRole("button", { name: "Create Account" }));
    const name = screen.getByLabelText("Name");
    expect(name.getAttribute("aria-invalid")).toBe("true");
    expect(name.getAttribute("aria-describedby")).toBe("signup-name-error");
    expect(document.getElementById("signup-name-error")?.textContent).toBe("Name is required.");
    expect(screen.getByLabelText("Email").getAttribute("aria-describedby")).toBe("signup-email-error");
    expect(document.getElementById("signup-password-error")?.textContent).toMatch(/at least 8/);
    expect(document.getElementById("signup-confirm-error")?.textContent).toMatch(/do not match/);
    expect(screen.getByRole("checkbox", { name: /I have read and agree/ }).getAttribute("aria-describedby")).toBe("signup-agreement-error");
    expect(auth.signUp).not.toHaveBeenCalled();
  });

  it("keeps a confirmation message with the address and disables another send", async () => {
    openAffiliateSignup();
    fillValidAccount();
    fireEvent.click(screen.getByRole("button", { name: "Create Account" }));
    expect(await screen.findByText("Check your email to confirm your account")).toBeTruthy();
    expect(screen.getByTestId("signup-confirmation").textContent).toContain("ada@example.com");
    const resend = screen.getByRole("button", { name: /Resend in/ }) as HTMLButtonElement;
    expect(resend.disabled).toBe(true);
    expect(screen.queryByRole("button", { name: "Create Account" })).toBeNull();
    const payload = auth.signUp.mock.calls[0]?.[0];
    expect(payload.email).toBe("ada@example.com");
    expect(payload.options.data.agreementVersion).toContain("affiliate-agreement@");
    expect(payload.options.data.agreementAcceptedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(payload.options.data.name).toBe("Ada Lovelace");
  });

  it("maps a 429 to a friendly countdown and keeps Create Account disabled", async () => {
    auth.signUp.mockResolvedValue({
      data: { user: null, session: null },
      error: { status: 429, message: "For security purposes, you can only request this after 30 seconds." },
    });
    openAffiliateSignup();
    fillValidAccount();
    fireEvent.click(screen.getByRole("button", { name: "Create Account" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(
      /Please wait \d+ seconds before requesting another confirmation email\./,
    );
    await waitFor(() => {
      expect((screen.getByRole("button", { name: "Create Account" }) as HTMLButtonElement).disabled).toBe(true);
    });
  });
});
