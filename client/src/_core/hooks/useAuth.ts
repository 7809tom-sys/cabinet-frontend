import { getLoginUrl } from "@/const";
import { supabase } from "@/lib/supabase";
import { clearTabSessionHints } from "@/lib/tabSession";
import { trpc } from "@/lib/trpc";
import { TRPCClientError } from "@trpc/client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type UseAuthOptions = {
  redirectOnUnauthenticated?: boolean;
  redirectPath?: string;
};

export function useAuth(options?: UseAuthOptions) {
  const { redirectOnUnauthenticated = false, redirectPath = getLoginUrl() } =
    options ?? {};
  const utils = trpc.useUtils();

  const meQuery = trpc.auth.me.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
  });
  // The last profile auth.me actually returned. A later null — an access token
  // that expired a moment before refresh, a blip that made the server see no
  // user — must not flip the designer to "signed out" while the refresh token
  // is still in storage. Explicit sign-out clears it.
  const rememberedUser = useRef<NonNullable<typeof meQuery.data> | null>(null);
  const [explicitSignOut, setExplicitSignOut] = useState(false);
  const recoveryAttempt = useRef<string | null>(null);
  const refetchMe = useRef(meQuery.refetch);
  refetchMe.current = meQuery.refetch;

  const logoutMutation = trpc.auth.logout.useMutation({
    onSuccess: () => {
      utils.auth.me.setData(undefined, null);
    },
  });

  const logout = useCallback(async () => {
    setExplicitSignOut(true);
    rememberedUser.current = null;
    try {
      clearTabSessionHints();
      // Scope is explicit: the supabase-js default is 'global', which revokes
      // every refresh token this user has and signs them out of the main site,
      // affiliate /store/:slug stores, admin, and contractor portals at once.
      // 'local' ends this browser's session only. Other devices keep theirs.
      // The session record is shared by every tab of this browser, so they
      // sign out together; that is the same session, not a second one.
      await supabase.auth.signOut({ scope: "local" });
      // Also clears any legacy session cookie.
      await logoutMutation.mutateAsync();
    } catch (error: unknown) {
      if (
        error instanceof TRPCClientError &&
        error.data?.code === "UNAUTHORIZED"
      ) {
        return;
      }
      setExplicitSignOut(false);
      throw error;
    } finally {
      utils.auth.me.setData(undefined, null);
      await utils.auth.me.invalidate();
    }
  }, [logoutMutation, utils]);

  useEffect(() => {
    const authApi = supabase.auth as {
      onAuthStateChange?: (callback: (event: string) => void) => { data: { subscription: { unsubscribe: () => void } } };
    };
    if (!authApi.onAuthStateChange) return;
    const { data } = authApi.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        setExplicitSignOut(true);
        rememberedUser.current = null;
        return;
      }
      if (event === "SIGNED_IN") {
        setExplicitSignOut(false);
        recoveryAttempt.current = null;
      } else if (event === "TOKEN_REFRESHED") {
        recoveryAttempt.current = null;
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (explicitSignOut || meQuery.isLoading || meQuery.data) return;
    const getSession = supabase.auth.getSession;
    if (!getSession) return;
    let cancelled = false;
    void getSession()
      .then((result) => {
        if (cancelled) return;
        const token = result?.data?.session?.access_token;
        if (!token || recoveryAttempt.current === token) return;
        recoveryAttempt.current = token;
        void refetchMe.current();
      })
      .catch(() => {
        // A storage read failure is not a sign-out. The remembered profile stays.
      });
    return () => {
      cancelled = true;
    };
  }, [explicitSignOut, meQuery.data, meQuery.isLoading]);

  if (explicitSignOut) {
    rememberedUser.current = null;
  } else if (meQuery.data) {
    rememberedUser.current = meQuery.data;
  }
  const user = explicitSignOut ? null : (meQuery.data ?? rememberedUser.current ?? null);

  const state = useMemo(() => {
    return {
      user,
      loading: (meQuery.isLoading && !user) || logoutMutation.isPending,
      error: meQuery.error ?? logoutMutation.error ?? null,
      isAuthenticated: Boolean(user),
    };
  }, [
    user,
    meQuery.error,
    meQuery.isLoading,
    logoutMutation.error,
    logoutMutation.isPending,
  ]);

  useEffect(() => {
    if (!redirectOnUnauthenticated) return;
    if (meQuery.isLoading || logoutMutation.isPending) return;
    if (state.user) return;
    if (typeof window === "undefined") return;
    if (window.location.pathname === redirectPath) return;

    window.location.href = redirectPath
  }, [
    redirectOnUnauthenticated,
    redirectPath,
    logoutMutation.isPending,
    meQuery.isLoading,
    state.user,
  ]);

  return {
    ...state,
    refresh: () => meQuery.refetch(),
    logout,
  };
}
