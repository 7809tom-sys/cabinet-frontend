// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AUTH_STORAGE_KEY } from "@/lib/supabaseAuthStorage";

const authState = vi.hoisted(() => ({ isAuthenticated: false, loading: true }));

vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({ ...authState, user: null, logout: vi.fn() }),
}));

import AffiliateEntry from "./AffiliateEntry";

describe("affiliate page first paint", () => {
  afterEach(() => {
    cleanup();
    authState.isAuthenticated = false;
    authState.loading = true;
    window.sessionStorage.clear();
    window.localStorage.clear();
    window.history.replaceState({}, "", "/affiliate");
  });

  it("shows the marketing page while auth is still loading for a guest", () => {
    window.history.replaceState({}, "", "/affiliate");
    render(<AffiliateEntry />);
    expect(screen.getByRole("heading", { name: /Launch Your Own/ })).toBeTruthy();
    expect(screen.queryByRole("status", { name: "Loading" })).toBeNull();
    expect(screen.getByRole("link", { name: /Apply Now/ }).getAttribute("href")).toBe(
      "/signin?portal=affiliate&returnTo=%2Faffiliate&tab=signup",
    );
    expect(screen.getByRole("link", { name: /Apply to Join/ }).getAttribute("href")).toBe(
      "/signin?portal=affiliate&returnTo=%2Faffiliate&tab=signup",
    );
  });

  it("waits for auth when this tab already has a session", () => {
    window.localStorage.setItem(AUTH_STORAGE_KEY, "{\"access_token\":\"present\"}");
    render(<AffiliateEntry />);
    expect(screen.getByRole("status", { name: "Loading" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: /Launch Your Own/ })).toBeNull();
  });
});
