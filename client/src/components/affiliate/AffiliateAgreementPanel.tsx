import { useState } from "react";
import { AFFILIATE_AGREEMENT_NOTICE, AFFILIATE_AGREEMENT_VERSION, affiliateAgreementDisplayVersion, buildAffiliateAgreementText } from "@shared/affiliateAgreement";

export default function AffiliateAgreementPanel({ version, body }: { version: string; body?: string | null }) {
  const [open, setOpen] = useState(false);
  const text = body?.trim() ? body : buildAffiliateAgreementText(AFFILIATE_AGREEMENT_VERSION);
  return (
    <div className="rounded-xl border border-border bg-muted/20 p-4" data-testid="affiliate-agreement-panel">
      <p className="text-sm font-semibold text-foreground">Affiliate Agreement</p>
      <p className="mt-1 text-sm text-muted-foreground">
        {AFFILIATE_AGREEMENT_NOTICE} The version you accept is{" "}
        <span className="font-medium text-foreground">{affiliateAgreementDisplayVersion(version)}</span>.
      </p>
      <div className="mt-3 flex flex-wrap gap-3 text-sm">
        <button type="button" className="font-semibold underline underline-offset-4" onClick={() => setOpen((value) => !value)}>
          {open ? "Hide the agreement" : "Read the full agreement"}
        </button>
        <a className="font-semibold underline underline-offset-4" href="/affiliate-agreement">
          Open the agreement page
        </a>
      </div>
      {open && (
        <pre className="mt-4 max-h-80 overflow-auto whitespace-pre-wrap rounded-lg bg-muted/50 p-4 text-sm leading-relaxed" data-testid="affiliate-agreement-text">
          {text}
        </pre>
      )}
    </div>
  );
}
