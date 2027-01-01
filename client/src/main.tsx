import { trpc } from "@/lib/trpc";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { CartProvider } from "@/contexts/CartContext";
import { CartViewerTierSync } from "@/contexts/CartViewerTierSync";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { ImageCustomerDialog } from "@/components/imageCustomer/ImageCustomerDialog";
import { imageCustomerRetryLink } from "@/lib/imageCustomerRetryLink";
import { httpBatchLink, httpLink, splitLink } from "@trpc/client";
import { TRPCClientError } from "@trpc/client";
import { createRoot } from "react-dom/client";
import superjson from "superjson";
import { toast } from "sonner";
import App from "./App";
import { getLoginUrl } from "./const";
import { isUnauthorizedClientError, shouldRedirectToLoginOnError, unauthorizedNavigation } from "./lib/authRedirect";
import { createTabAuthFetch } from "./lib/trpcAuthFetch";
import { TRPC_QUERY_METHOD_OVERRIDE } from "./lib/trpcTransport";
import { installHistoryIndex } from "./lib/browserHistoryNav";
import { supabase } from "./lib/supabase";
import { apiUrl } from "./lib/apiBase";
import { installStaleChunkReload, recoverFromStaleChunk } from "./lib/staleChunkReload";
import { isBenignWindowError } from "./lib/benignWindowError";
import "./index.css";

installStaleChunkReload();

// Start counting in-app history entries before the first navigation, so the
// Designer's Back button knows an in-app click left a real page behind it.
installHistoryIndex();

/**
 * Temporary production diagnostics: a red banner for uncaught errors, so a
 * broken deploy or a stale tab can be identified from a screenshot instead of
 * the browser console. The build stamp is in lib/buildBadge.ts and is shown to
 * admins only (App.tsx AdminBuildBadge).
 */

function showFatal(message: string) {
  try {
    if (document.getElementById("cd-fatal-banner")) return;
    const banner = document.createElement("div");
    banner.id = "cd-fatal-banner";
    banner.style.cssText =
      "position:fixed;z-index:2147483647;top:0;left:0;right:0;background:#b00020;color:#fff;" +
      "padding:10px 14px;font:12px/1.4 monospace;white-space:pre-wrap";
    banner.textContent = `App error: ${message}`;
    document.body.appendChild(banner);
  } catch {
    /* diagnostics must never break the app */
  }
}

window.addEventListener("error", (event) => {
  if (isBenignWindowError(event.message)) return;
  if (recoverFromStaleChunk(event.error ?? event.message)) return;
  showFatal(event.message || "Unknown error");
});
window.addEventListener("unhandledrejection", (event) => {
  const reason = event.reason;
  if (recoverFromStaleChunk(reason)) {
    event.preventDefault();
    return;
  }
  showFatal(reason instanceof Error ? reason.message : String(reason));
});

const queryClient = new QueryClient();

function respondToUnauthorized(error: unknown, source: "query" | "mutation", authMeUser: unknown) {
  if (typeof window === "undefined") return;
  void (async () => {
    let sessionStillPresent = false;
    try {
      const { data } = await supabase.auth.getSession();
      sessionStillPresent = Boolean(data.session);
    } catch {
      sessionStillPresent = false;
    }
    if (unauthorizedNavigation(error, source, authMeUser, sessionStillPresent) !== "signin") {
      if (sessionStillPresent && isUnauthorizedClientError(error)) {
        // The browser still has a refreshable session. Reloading the profile
        // picks up the new access token; sending the designer to /signin here
        // is what made a refresh look like a logout.
        void queryClient.invalidateQueries({ queryKey: [["auth", "me"]] });
      }
      return;
    }
    // getLoginUrl() without an explicit connected provider resolves to the
    // Old Guys Cabinetry-owned /signin page, never the external OAuth broker.
    window.location.href = getLoginUrl();
  })();
}

queryClient.getQueryCache().subscribe(event => {
  if (event.type === "updated" && event.action.type === "error") {
    const error = event.query.state.error;
    // Background QUERY errors NEVER force a redirect (see authRedirect.ts): a
    // guest browsing public pages can trigger a protected query that 401s, and
    // redirecting mid-browse corrupts history so the browser Back button breaks.
    if (shouldRedirectToLoginOnError(error, "query")) respondToUnauthorized(error, "query", null);
    console.error("[API Query Error]", error);
  }
});

function cachedAuthMeUser(): unknown {
  const rows = queryClient.getQueriesData({ queryKey: [["auth", "me"]] });
  return rows.find(([, data]) => data != null)?.[1] ?? null;
}

queryClient.getMutationCache().subscribe(event => {
  if (event.type === "updated" && event.action.type === "error") {
    const error = event.mutation.state.error;
    const me = cachedAuthMeUser();
    // Redirect only when auth.me itself has no user. Any other 401 stays on
    // the form; the server message is the toast.
    if (shouldRedirectToLoginOnError(error, "mutation", me)) respondToUnauthorized(error, "mutation", me);
    else if (isUnauthorizedClientError(error) && me != null) {
      const message = error instanceof TRPCClientError ? error.message : "Please sign in again.";
      toast.error(message, { id: "trpc-unauthorized" });
    }
    console.error("[API Mutation Error]", error);
  }
});

const trpcHttpOptions = {
  url: apiUrl("/api/trpc"),
  transformer: superjson,
  methodOverride: TRPC_QUERY_METHOD_OVERRIDE,
  // Every request carries this tab's own access token as a bearer header, so
  // two tabs signed in as different people reach the API as different people.
  fetch: createTabAuthFetch(supabase.auth),
};

const trpcClient = trpc.createClient({
  links: [
    imageCustomerRetryLink() as never,
    // kitchenRules.parameters is live (cabinet-backend PR #133) and the Designer
    // applies what it returns. It still goes out on its own request, not in the
    // Designer load batch, so a slow or failing rules read (a database hiccup, a
    // missing table) can never fail the cabinets, prices, and scene queries that
    // share that batch. If it fails, the Designer keeps the code defaults.
    // pelican.createProduct is kept separate until cabinet-backend PR #68 is deployed:
    // the catalog page probes it, and that NOT_FOUND must not fail the product list.
    // design.priceForCabinetsByStyles can price a whole cabinet line. A batch
    // answers only when its slowest query is done, so it must not share one with
    // the scene and product queries.
    splitLink({
      condition: (op) => op.path === "kitchenRules.parameters" || op.path === "pelican.createProduct" || op.path === "design.priceForCabinetsByStyles",
      true: httpLink(trpcHttpOptions),
      false: httpBatchLink(trpcHttpOptions),
    }),
  ],
});

// Sign-in, sign-out and token refreshes change who the server sees.
supabase.auth.onAuthStateChange((event) => {
  // TOKEN_REFRESHED is the moment a long or idle session gets a new access
  // token. The profile query has to run again with that token, or the UI
  // keeps the empty result from the request that raced the refresh.
  if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED" || event === "TOKEN_REFRESHED") {
    void queryClient.invalidateQueries({ queryKey: [["auth", "me"]] });
  }
});

createRoot(document.getElementById("root")!).render(
  <trpc.Provider client={trpcClient} queryClient={queryClient}>
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <CartProvider>
          <CartViewerTierSync />
          <App />
          <ImageCustomerDialog />
        </CartProvider>
      </LanguageProvider>
    </QueryClientProvider>
  </trpc.Provider>
);
