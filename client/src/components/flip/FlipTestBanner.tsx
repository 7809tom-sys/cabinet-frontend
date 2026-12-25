import { FlaskConical } from "lucide-react";

/**
 * Shown on every Flip My Kitchen screen while the feature is in Test mode, and
 * on a test design when it opens in the existing Designer.
 */
export function FlipTestBanner({ className = "" }: { className?: string }) {
  return (
    <div
      role="status"
      data-testid="flip-test-banner"
      className={`flex items-center justify-center gap-2 border-b border-amber-300 bg-amber-100 px-3 py-2 text-xs font-semibold text-amber-950 ${className}`}
    >
      <FlaskConical className="h-4 w-4 shrink-0" />
      <span className="rounded bg-amber-950 px-1.5 py-0.5 text-[10px] font-black tracking-widest text-amber-50">TEST</span>
      <span>Private test. This kitchen is marked as a test and is excluded from live sales.</span>
    </div>
  );
}
