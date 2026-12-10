import { AFFILIATE_OPERATOR_NOTICE } from "@shared/affiliateOperatorNotice";

/**
 * Plain notice. It is not the website Terms & Conditions and it is not a warranty.
 * `onDark` is for a dark (navy) section: the muted grey text and light panel
 * have too little contrast there, so the panel and text use white tints instead.
 */
export default function AffiliateOperatorNotice({ compact = false, onDark = false }: { compact?: boolean; onDark?: boolean }) {
  const panel = onDark ? "border-white/20 bg-white/10" : "border-border bg-muted/40";
  return (
    <aside className={compact ? `rounded-lg border ${panel} p-4 text-sm` : `rounded-xl border ${panel} p-5`} data-testid="affiliate-operator-notice">
      <p className="font-semibold">Before you pay</p>
      <ul className={`mt-2 space-y-1 ${onDark ? "text-white/85" : "text-muted-foreground"}`}>
        <li>{AFFILIATE_OPERATOR_NOTICE.independent}</li>
        <li>{AFFILIATE_OPERATOR_NOTICE.paidOnCompletion}</li>
      </ul>
    </aside>
  );
}
