import { useState } from "react";
import { useLocation } from "wouter";
import {
  STORE_EMBED_SANDBOX,
  storeEmbedAllowedOnPath,
  storeEmbedFrameDocument,
} from "@/lib/storeEmbedRoutes";

/**
 * An affiliate's published third-party widget (chat, reviews, booking).
 *
 * It runs SEALED: inside a sandboxed frame with its own blank origin, never in
 * our page. From there it cannot read the sign-in session, browser storage,
 * cookies or anything on the page, and cannot call our API as the visitor.
 * It only appears on public shop pages (see storeEmbedRoutes.ts), in a fixed
 * corner panel the visitor can hide.
 */
export function StorefrontEmbed({ code }: { code?: string | null }) {
  const [location] = useLocation();
  const [open, setOpen] = useState(true);
  const snippet = (code ?? "").trim();
  const pathname = typeof window !== "undefined" ? window.location.pathname : location;

  if (!snippet || !storeEmbedAllowedOnPath(pathname)) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-1"
      data-testid="store-embed-panel"
    >
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="rounded-full border bg-background/95 px-2.5 py-0.5 text-xs text-muted-foreground shadow-sm hover:text-foreground"
      >
        {open ? "Hide store widget" : "Show store widget"}
      </button>
      {open ? (
        <iframe
          title="Store widget"
          sandbox={STORE_EMBED_SANDBOX}
          srcDoc={storeEmbedFrameDocument(snippet)}
          referrerPolicy="no-referrer"
          className="h-[min(560px,70vh)] w-[min(380px,calc(100vw-2rem))] rounded-lg border-0 bg-transparent"
        />
      ) : null}
    </div>
  );
}
