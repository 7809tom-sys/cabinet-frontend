import { ArrowLeft, ArrowRight } from "lucide-react";
import { useLocation } from "wouter";
import { useLanguage } from "@/contexts/LanguageContext";
import { Button } from "@/components/ui/button";
import { useHistoryNavigation } from "@/lib/browserHistoryNav";
import { affiliateStorefrontPath } from "@/lib/affiliateStorefrontUrl";

type DesignerHistoryNavProps = {
  /**
   * Where Back goes when this tab has no previous entry — a direct link, a
   * bookmark, or the tab's first page. Defaults to the Old Guys Cabinetry front page,
   * or the affiliate storefront when `affiliateSlug` is set.
   */
  fallbackHref?: string;
  /** Storefront this designer belongs to. Used only when `fallbackHref` is omitted. */
  affiliateSlug?: string | null;
  /**
   * `toolbar` matches the desktop icon buttons beside Undo/Redo.
   * `tablet` matches the tablet undo buttons. `phone` matches the bottom bar.
   */
  size?: "toolbar" | "tablet" | "phone";
};

/**
 * Browser-style Back and Forward for the Designer toolbar. One shared control, so
 * the kitchen and bathroom workspaces always match (they are the same page, with
 * the room type chosen inside it).
 *
 * Back returns to the previous page. When the tab has no previous page to return
 * to, it goes to the fallback instead, so a direct link is never a dead end.
 * Forward undoes a Back exactly like the browser's own button, and is disabled
 * whenever there is nothing ahead to return to.
 */
export default function DesignerHistoryNav({
  fallbackHref,
  affiliateSlug,
  size = "toolbar",
}: DesignerHistoryNavProps) {
  const { t } = useLanguage();
  const [, navigate] = useLocation();
  const { canGoBack, canGoForward } = useHistoryNavigation();
  const resolvedFallback = fallbackHref ?? (affiliateSlug ? affiliateStorefrontPath(affiliateSlug) : "/");
  const backLabel = t("dt_nav_back");
  const forwardLabel = t("dt_nav_forward");

  const goBack = () => {
    if (canGoBack) {
      window.history.back();
      return;
    }
    // No entry behind this page. Replace it so the front page does not keep a
    // dead designer entry on its own Back stack.
    navigate(resolvedFallback, { replace: true });
  };

  if (size === "phone") {
    const phoneClass = "relative flex h-full w-16 min-w-16 shrink-0 flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-foreground transition-colors active:scale-95 disabled:opacity-40";
    return (
      <div
        data-testid="designer-history-nav"
        className="flex h-full shrink-0"
        role="group"
        aria-label={t("dt_nav_history_group")}
      >
        <button
          type="button"
          data-testid="designer-history-back"
          onClick={goBack}
          title={backLabel}
          aria-label={backLabel}
          className={phoneClass}
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          {backLabel}
        </button>
        <button
          type="button"
          data-testid="designer-history-forward"
          onClick={() => window.history.forward()}
          disabled={!canGoForward}
          aria-disabled={!canGoForward}
          title={forwardLabel}
          aria-label={forwardLabel}
          className={phoneClass}
        >
          <ArrowRight className="h-5 w-5" aria-hidden="true" />
          {forwardLabel}
        </button>
      </div>
    );
  }

  const buttonClass = size === "tablet" ? "h-10 w-11" : "h-7 w-7";
  const iconClass = size === "tablet" ? "h-4 w-4" : "h-3.5 w-3.5";

  return (
    <div
      data-testid="designer-history-nav"
      className="inline-flex shrink-0 items-center gap-1"
      role="group"
      aria-label={t("dt_nav_history_group")}
    >
      <Button
        type="button"
        variant="outline"
        size="icon"
        data-testid="designer-history-back"
        onClick={goBack}
        title={backLabel}
        aria-label={backLabel}
        className={buttonClass}
      >
        <ArrowLeft className={iconClass} aria-hidden="true" />
      </Button>
      <Button
        type="button"
        variant="outline"
        size="icon"
        data-testid="designer-history-forward"
        onClick={() => window.history.forward()}
        disabled={!canGoForward}
        aria-disabled={!canGoForward}
        title={forwardLabel}
        aria-label={forwardLabel}
        className={buttonClass}
      >
        <ArrowRight className={iconClass} aria-hidden="true" />
      </Button>
    </div>
  );
}
