// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A null auth.me while the Supabase session is still in storage is a refresh
 * race, not a logout. The open designer has to keep the profile it already
 * loaded until the person actually signs out.
 */

const state = vi.hoisted(() => {
  const profile = { id: 7, role: "user", email: "designer@example.com" };
  return {
    profile,
    data: profile as { id: number; role: string; email: string } | null,
    isLoading: false,
    refetch: vi.fn(),
    getSession: vi.fn(async () => ({ data: { session: null as { access_token: string } | null }, error: null })),
  };
});

vi.mock("@/lib/supabase", () => ({
  supabase: {
    auth: {
      signOut: vi.fn(async () => ({ error: null })),
      getSession: () => state.getSession(),
    },
  },
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      auth: {
        me: {
          setData: vi.fn(),
          invalidate: vi.fn(async () => undefined),
        },
      },
    }),
    auth: {
      me: {
        useQuery: () => ({
          data: state.data,
          isLoading: state.isLoading,
          error: null,
          refetch: state.refetch,
        }),
      },
      logout: {
        useMutation: () => ({ mutateAsync: vi.fn(async () => undefined), isPending: false, error: null }),
      },
    },
  },
}));

import { useAuth } from "./useAuth";

describe("useAuth holds the profile across a null auth.me", () => {
  beforeEach(() => {
    state.data = state.profile;
    state.isLoading = false;
    state.refetch.mockReset();
    state.getSession.mockReset();
    state.getSession.mockResolvedValue({ data: { session: null }, error: null });
  });

  it("keeps the signed-in profile when auth.me comes back empty", () => {
    const { result, rerender } = renderHook(() => useAuth());
    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.user).toMatchObject({ id: 7 });

    state.data = null;
    rerender();

    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.user).toMatchObject({ id: 7 });
  });

  it("clears the profile on an explicit sign-out", async () => {
    const { result, rerender } = renderHook(() => useAuth());

    await act(async () => {
      await result.current.logout();
    });
    state.data = null;
    rerender();

    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.user).toBeNull();
  });
});
