import { formatInches } from "@shared/flipMyKitchen";

/**
 * Provisional room outline for the Phase 1 check screen. It is drawn from the
 * back-wall width and side-wall depth the customer just tape-measured. The
 * detector in the next phase replaces this with the measured wall shape.
 */
export function FlipRoomSketch({
  widthIn,
  depthIn,
  widthIsDefault = false,
  depthIsDefault = false,
}: {
  widthIn: number | null;
  depthIn: number | null;
  widthIsDefault?: boolean;
  depthIsDefault?: boolean;
}) {
  if (!widthIn || !depthIn || widthIn <= 0 || depthIn <= 0) {
    return (
      <div className="flex h-64 items-center justify-center rounded-lg border border-dashed bg-muted/40 px-4 text-center text-xs text-muted-foreground">
        Enter a back-wall length and a side-wall length to see the room outline.
      </div>
    );
  }

  const viewWidth = 360;
  const viewHeight = 250;
  const padding = 54;
  const availableWidth = viewWidth - padding * 2;
  const availableHeight = viewHeight - padding * 2;
  const scale = Math.min(availableWidth / widthIn, availableHeight / depthIn);
  const rectWidth = Math.max(24, widthIn * scale);
  const rectHeight = Math.max(24, depthIn * scale);
  const x = (viewWidth - rectWidth) / 2;
  const y = (viewHeight - rectHeight) / 2;

  return (
    <svg
      viewBox={`0 0 ${viewWidth} ${viewHeight}`}
      role="img"
      aria-label={`Room outline, ${formatInches(widthIn)} inches wide by ${formatInches(depthIn)} inches deep${depthIsDefault ? "; side depth is a default you can change" : ""}`}
      className="h-64 w-full"
    >
      <rect x={x} y={y} width={rectWidth} height={rectHeight} rx={4} fill="#fff7e6" stroke="#1e293b" strokeWidth={2} />
      <rect x={x} y={y} width={rectWidth} height={rectHeight} rx={4} fill="none" stroke="#d4a75a" strokeWidth={6} strokeDasharray="2 8" />
      <text x={x + rectWidth / 2} y={y - 14} textAnchor="middle" fontSize={12} fill="#334155" fontWeight={600}>
        Back wall {formatInches(widthIn)}&quot;{widthIsDefault ? " (default)" : ""}
      </text>
      <text
        transform={`translate(${x - 16}, ${y + rectHeight / 2}) rotate(-90)`}
        textAnchor="middle"
        fontSize={12}
        fill="#334155"
        fontWeight={600}
      >
        {depthIsDefault ? "Default depth" : "Side"} {formatInches(depthIn)}&quot;
      </text>
      <text x={x + rectWidth / 2} y={y + rectHeight / 2} textAnchor="middle" fontSize={12} fill="#64748b">
        {formatInches(widthIn)}&quot; × {formatInches(depthIn)}&quot;
        {depthIsDefault ? " · depth not entered" : ""}
      </text>
    </svg>
  );
}
