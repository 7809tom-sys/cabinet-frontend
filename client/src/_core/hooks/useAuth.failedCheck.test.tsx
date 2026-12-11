// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

/**
 * When auth.me fails (server down, network error), useAuth must stop reporting
 * "loading" so pages that wait on it show their guest view instead of a spinner
 * forever. While auth.me is still in flight it reports loading.
 */
const state = vi.hoisted(() => ({
  data: undefined as unknown,
  isLoading: true,
  error: null as Error | null,
}));

vi.mock("@/lib/supabase", () => ({
  supabase: { auth: { signOut: vi.fn(async () => ({ error: null })), getSession: vi.fn(async () => ({ data: { session: null }, error: null })) } },
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({ auth: { me: { setData: vi.fn(), invalidate: vi.fn(async () => undefined) } } }),
    auth: {
      me: { useQuery: () => ({ data: state.data, isLoading: state.isLoading, error: state.error, refetch: vi.fn() }) },
      logout: { useMutation: () => ({ mutateAsync: vi.fn(async () => undefined), isPending: false, error: null }) },
    },
  },
}));

import { useAuth } from "./useAuth";

describe("useAuth when the sign-in check fails", () => {
  it("reports loading while auth.me is in flight", () => {
    state.isLoading = true;
    state.error = null;
    const { result } = renderHook(() => useAuth());
    expect(result.current.loading).toBe(true);
  });

  it("stops loading and reports no user once auth.me errors", () => {
    state.isLoading = false;
    state.data = undefined;
    state.error = new Error("Failed to fetch");
    const { result } = renderHook(() => useAuth());
    expect(result.current.loading).toBe(false);
    expect(result.current.user).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
  });
});
