import { flipConfidenceBand } from "@shared/flipLayout";

const BAND_CLASS: Record<"low" | "medium" | "high", string> = {
  low: "border-rose-300 bg-rose-50 text-rose-800",
  medium: "border-amber-300 bg-amber-50 text-amber-900",
  high: "border-emerald-300 bg-emerald-50 text-emerald-800",
};

export function FlipConfidenceBadge({
  confidence,
  source = "ai",
  className = "",
}: {
  confidence: number;
  source?: "ai" | "customer";
  className?: string;
}) {
  const band = flipConfidenceBand(confidence);
  const percent = Math.round(Math.min(1, Math.max(0, confidence)) * 100);
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${BAND_CLASS[band]} ${className}`}
      title={
        source === "customer"
          ? "This item was entered or corrected by you."
          : "The AI's confidence in the original detection. Editing it does not change this number."
      }
    >
      {source === "customer" ? `You · ${percent}%` : `AI ${percent}%`}
    </span>
  );
}
