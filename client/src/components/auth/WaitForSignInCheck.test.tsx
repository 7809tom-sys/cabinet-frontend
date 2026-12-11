// @vitest-environment jsdom
/**
 * A signed-in person opening a store design must not see the guest email form
 * while auth.me is still answering; a failed auth.me must not leave a spinner
 * forever. Covers WaitForSignInCheck, EmailGate's own wait, and the route.
 */
import React from "react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ loading: true, user: null as null | { email: string; name?: string } }));
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ loading: auth.loading, user: auth.user, isAuthenticated: Boolean(auth.user) }) }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ t: (key: string) => key }) }));

import { WaitForSignInCheck } from "./WaitForSignInCheck";
import { EmailGate } from "../design/EmailGate";

afterEach(() => {
  cleanup();
  auth.loading = true;
  auth.user = null;
});

describe("WaitForSignInCheck", () => {
  it("shows a spinner, not the page, while auth.me has not answered", () => {
    render(<WaitForSignInCheck><p>designer</p></WaitForSignInCheck>);
    expect(screen.getByTestId("waiting-for-sign-in-check")).toBeTruthy();
    expect(screen.queryByText("designer")).toBeNull();
  });

  it("shows the page once auth.me has answered, signed in or not", () => {
    auth.loading = false;
    render(<WaitForSignInCheck><p>designer</p></WaitForSignInCheck>);
    expect(screen.getByText("designer")).toBeTruthy();
    expect(screen.queryByTestId("waiting-for-sign-in-check")).toBeNull();
  });
});

describe("EmailGate while the sign-in check runs", () => {
  const emailField = () => screen.queryByPlaceholderText("dt_gate_email_ph");

  it("never shows the email form while auth.me is still answering", () => {
    const onVerified = vi.fn();
    render(<EmailGate onVerified={onVerified} />);
    expect(screen.getByTestId("email-gate-checking-sign-in")).toBeTruthy();
    expect(emailField()).toBeNull();
    expect(onVerified).not.toHaveBeenCalled();
  });

  it("lets a signed-in person straight through with their account email", () => {
    auth.loading = false;
    auth.user = { email: "rep@example.com", name: "Rep" };
    const onVerified = vi.fn();
    const { container } = render(<EmailGate onVerified={onVerified} />);
    expect(container.innerHTML).toBe("");
    expect(onVerified).toHaveBeenCalledWith({ email: "rep@example.com", name: "Rep" });
  });

  it("shows a guest the form after auth.me FAILS, not a spinner forever", () => {
    // useAuth reports loading=false once auth.me errors (see useAuth.failedCheck.test.tsx).
    auth.loading = false;
    auth.user = null;
    render(<EmailGate onVerified={vi.fn()} />);
    expect(screen.queryByTestId("email-gate-checking-sign-in")).toBeNull();
    expect(emailField()).toBeTruthy();
  });
});

describe("store designer route", () => {
  it("waits for the sign-in check before rendering the designer", () => {
    const app = readFileSync(resolve(process.cwd(), "client/src/App.tsx"), "utf8");
    const route = app.slice(app.indexOf('<Route path="/store/:slug/design">'), app.indexOf('<Route path="/store/:slug/signin">'));
    expect(route).toMatch(/<WaitForSignInCheck>[\s\S]*<DesignTool affiliateSlug=\{params\.slug\} \/>[\s\S]*<\/WaitForSignInCheck>/);
  });
});
