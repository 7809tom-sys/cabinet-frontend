import { PREVIEW_PURCHASES_DISABLED_NOTICE, purchasesDisabled } from "@/lib/previewPurchaseGuard";

/** Visible only when this build is not the Vercel production deployment. */
export function PreviewPurchasesDisabledNotice({ className = "" }: { className?: string }) {
  if (!purchasesDisabled()) return null;
  return (
    <div
      role="status"
      data-testid="preview-purchases-disabled"
      className={`rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 ${className}`.trim()}
    >
      <p className="font-semibold">{PREVIEW_PURCHASES_DISABLED_NOTICE}</p>
      <p className="mt-0.5 text-xs text-amber-900">
        Checkout, place order, and payment are turned off on this preview. The live site is not affected.
      </p>
    </div>
  );
}
