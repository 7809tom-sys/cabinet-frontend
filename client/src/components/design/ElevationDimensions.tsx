import { useId, type ReactElement } from "react";
import { formatEighthInches } from "@/lib/design";
import type { ElevationDimensionPlan, ElevationDimensionSegment, ElevationVerticalDimension } from "@/lib/elevationDimensions";

const INK = "#1a2744";
const HALO = "#f7f4ee";

/**
 * Architectural dimension strings for the wall elevation.
 * Lines live in the gutters and in the open band above the uppers, so they
 * stay off the cabinet faces. Coordinates are inches times pixels-per-inch,
 * so the strings grow and shrink with the elevation.
 */
export function ElevationDimensions({
  plan,
  pixelsPerInch,
  sideGutter,
  topGutter,
  floorPad,
  wallWidthPx,
  wallHeightPx,
  upperInside,
  mirror = false,
}: {
  plan: ElevationDimensionPlan;
  pixelsPerInch: number;
  sideGutter: number;
  topGutter: number;
  floorPad: number;
  wallWidthPx: number;
  wallHeightPx: number;
  upperInside: boolean;
  mirror?: boolean;
}) {
  const markerId = `elev-dim-arrow-${useId().replace(/:/g, "")}`;
  const fontSize = Math.max(8, Math.min(11, 7 + pixelsPerInch * 0.6));
  const xAt = (along: number) => sideGutter + along * pixelsPerInch;
  const yAt = (inchesFromFloor: number) => topGutter + (plan.ceilingHeight - inchesFromFloor) * pixelsPerInch;
  const wallLeft = sideGutter;
  const wallBottom = topGutter + wallHeightPx;
  const pieceY = wallBottom + Math.min(13, Math.max(8, floorPad * 0.32));
  const overallY = wallBottom + Math.min(28, Math.max(18, floorPad * 0.68));
  const width = wallWidthPx + sideGutter * 2;
  const height = wallHeightPx + floorPad + topGutter;

  const label = (text: string, x: number, y: number, rotate = 0) => (
    <text
      x={mirror ? 0 : x}
      y={mirror ? 0 : y}
      transform={mirror ? `translate(${x} ${y}) scale(-1 1)${rotate ? ` rotate(${rotate})` : ""}` : rotate ? `rotate(${rotate} ${x} ${y})` : undefined}
      textAnchor="middle"
      dominantBaseline="middle"
      fontSize={fontSize}
      fontFamily="ui-sans-serif, system-ui, sans-serif"
      fill={INK}
      stroke={HALO}
      strokeWidth={3}
      paintOrder="stroke"
      strokeLinejoin="round"
      style={{ fontWeight: 600 }}
    >
      {text}
    </text>
  );

  const horizontalLabel = (segment: ElevationDimensionSegment, y: number, roomBelow: number) => {
    const text = formatEighthInches(segment.length);
    const center = xAt(segment.start + segment.length / 2);
    const spanPx = segment.length * pixelsPerInch;
    const needed = Math.max(18, text.length * fontSize * 0.62);
    const rotatedHeight = text.length * fontSize * 0.56;
    const rotate = spanPx < needed && rotatedHeight <= roomBelow;
    return label(text, center, rotate ? y + 1 : y - fontSize * 0.72, rotate ? -90 : 0);
  };

  const stringGraphics = (segments: ElevationDimensionSegment[], y: number, testId: string) => {
    const pieces = segments.filter((segment) => segment.kind === "piece");
    if (pieces.length === 0) return null;
    const stations = [segments[0]!.start, ...segments.map((segment) => segment.start + segment.length)];
    const first = stations[0]!;
    const last = stations[stations.length - 1]!;
    return (
      <g data-testid={testId}>
        {stations.map((station) => (
          <line key={`ext-${testId}-${station}`} x1={xAt(station)} y1={wallBottom} x2={xAt(station)} y2={y} stroke={INK} strokeWidth={0.6} strokeOpacity={0.55} />
        ))}
        <line x1={xAt(first)} y1={y} x2={xAt(last)} y2={y} stroke={INK} strokeWidth={0.8} />
        {stations.map((station) => (
          <line key={`tick-${testId}-${station}`} x1={xAt(station)} y1={y - 4} x2={xAt(station)} y2={y + 4} stroke={INK} strokeWidth={0.8} />
        ))}
        {segments.map((segment) => (
          <g
            key={`${testId}-${segment.kind}-${segment.start}-${segment.uid ?? "gap"}`}
            data-testid="elevation-dim-segment"
            data-layer={testId.endsWith("upper") ? "upper" : "base"}
            data-kind={segment.kind}
            data-length={segment.length}
            data-master-code={segment.masterCode}
          >
            {horizontalLabel(segment, y, overallY - y - 6)}
          </g>
        ))}
      </g>
    );
  };

  const upperY = (() => {
    if (!plan.upperChain || plan.maxUpperTop == null) return null;
    if (upperInside) {
      const gapTop = plan.ceilingHeight;
      const gapBottom = plan.maxUpperTop;
      return yAt(gapBottom + (gapTop - gapBottom) * 0.62);
    }
    return 14;
  })();

  const verticalLine = (dim: ElevationVerticalDimension) => {
    const x = wallLeft - 10 - dim.lane * 16;
    const y1 = yAt(dim.to);
    const y2 = yAt(dim.from);
    const arrows = (dim.role === "countertop" || dim.role === "top-of-uppers" || dim.role === "ceiling") && (y2 - y1) > 28;
    const text = formatEighthInches(dim.length);
    const midY = (y1 + y2) / 2;
    const spanPx = y2 - y1;
    const textWidth = text.length * fontSize * 0.58;
    const upright = spanPx >= textWidth + 2;
    return (
      <g key={dim.id} data-testid={`elevation-dim-${dim.role}`} data-length={dim.length} data-from={dim.from} data-to={dim.to} aria-label={verticalName(dim, text)}>
        <line x1={wallLeft} y1={y1} x2={x} y2={y1} stroke={INK} strokeWidth={0.6} strokeOpacity={0.45} />
        <line x1={wallLeft} y1={y2} x2={x} y2={y2} stroke={INK} strokeWidth={0.6} strokeOpacity={0.45} />
        <line
          x1={x}
          y1={y1}
          x2={x}
          y2={y2}
          stroke={INK}
          strokeWidth={0.8}
          markerStart={arrows ? `url(#${markerId})` : undefined}
          markerEnd={arrows ? `url(#${markerId})` : undefined}
        />
        {!arrows && (
          <>
            <line x1={x - 4} y1={y1} x2={x + 4} y2={y1} stroke={INK} strokeWidth={0.8} />
            <line x1={x - 4} y1={y2} x2={x + 4} y2={y2} stroke={INK} strokeWidth={0.8} />
          </>
        )}
        {label(text, x, upright ? midY : y1 - fontSize * 0.9, upright ? -90 : 0)}
      </g>
    );
  };

  const overallText = formatEighthInches(plan.wallLength);
  return (
    <svg
      data-testid="elevation-dimensions"
      className="pointer-events-none absolute left-0 top-0 z-[4] overflow-visible"
      width={width}
      height={height}
      role="img"
      aria-label="Elevation dimensions"
    >
      <defs>
        <marker id={markerId} viewBox="0 0 8 6" markerWidth="7" markerHeight="6" refX="7" refY="3" orient="auto-start-reverse">
          <path d="M0,0 L8,3 L0,6 Z" fill={INK} />
        </marker>
      </defs>
      {stringGraphics(plan.baseChain, pieceY, "elevation-dim-base")}
      {plan.wallLength > 0.05 && (
        <g data-testid="elevation-dim-overall" data-length={plan.wallLength} aria-label={`Overall ${overallText}`}>
          <line x1={xAt(0)} y1={wallBottom} x2={xAt(0)} y2={overallY} stroke={INK} strokeWidth={0.6} strokeOpacity={0.55} />
          <line x1={xAt(plan.wallLength)} y1={wallBottom} x2={xAt(plan.wallLength)} y2={overallY} stroke={INK} strokeWidth={0.6} strokeOpacity={0.55} />
          <line
            x1={xAt(0)}
            y1={overallY}
            x2={xAt(plan.wallLength)}
            y2={overallY}
            stroke={INK}
            strokeWidth={0.9}
            markerStart={`url(#${markerId})`}
            markerEnd={`url(#${markerId})`}
          />
          {label(overallText, xAt(plan.wallLength / 2), overallY - fontSize * 0.72)}
        </g>
      )}
      {plan.upperChain && upperY != null && (
        <g data-testid="elevation-dim-upper">
          {upperString(plan.upperChain, upperY, upperInside, xAt, yAt, label, fontSize)}
        </g>
      )}
      {plan.vertical.map(verticalLine)}
    </svg>
  );
}

function upperString(
  segments: ElevationDimensionSegment[],
  y: number,
  inside: boolean,
  xAt: (along: number) => number,
  yAt: (inchesFromFloor: number) => number,
  label: (text: string, x: number, y: number, rotate?: number) => ReactElement,
  fontSize: number,
) {
  const pieces = segments.filter((segment) => segment.kind === "piece");
  if (pieces.length === 0) return null;
  const stations = [segments[0]!.start, ...segments.map((segment) => segment.start + segment.length)];
  return (
    <>
      <line x1={xAt(stations[0]!)} y1={y} x2={xAt(stations[stations.length - 1]!)} y2={y} stroke={INK} strokeWidth={0.8} />
      {stations.map((station) => (
        <line key={`upper-tick-${station}`} x1={xAt(station)} y1={y - 4} x2={xAt(station)} y2={y + 4} stroke={INK} strokeWidth={0.8} />
      ))}
      {inside && pieces.map((segment) => {
        const top = segment.elevTop;
        if (top == null) return null;
        // Stop at the cabinet top so the witness stays in the open band above the face.
        const stop = yAt(top);
        return (
          <g key={`upper-witness-${segment.uid ?? segment.start}`}>
            <line x1={xAt(segment.start)} y1={y} x2={xAt(segment.start)} y2={stop} stroke={INK} strokeWidth={0.6} strokeOpacity={0.45} />
            <line x1={xAt(segment.start + segment.length)} y1={y} x2={xAt(segment.start + segment.length)} y2={stop} stroke={INK} strokeWidth={0.6} strokeOpacity={0.45} />
          </g>
        );
      })}
      {segments.map((segment) => {
        const text = formatEighthInches(segment.length);
        const center = xAt(segment.start + segment.length / 2);
        const widthPx = Math.abs(xAt(segment.start + segment.length) - xAt(segment.start));
        const tight = widthPx < Math.max(18, text.length * fontSize * 0.62);
        return (
          <g
            key={`upper-label-${segment.kind}-${segment.start}-${segment.uid ?? "gap"}`}
            data-testid="elevation-dim-segment"
            data-layer="upper"
            data-kind={segment.kind}
            data-length={segment.length}
            data-master-code={segment.masterCode}
          >
            {label(text, center, tight ? y : y - fontSize * 0.85)}
          </g>
        );
      })}
    </>
  );
}

function verticalName(dim: ElevationVerticalDimension, text: string): string {
  const names: Record<ElevationVerticalDimension["role"], string> = {
    "toe-kick": "Toe kick",
    "base-cabinet": "Base cabinet height",
    countertop: "Countertop height",
    "counter-to-upper": "Counter to upper",
    "upper-cabinet": "Upper cabinet height",
    "top-of-uppers": "Top of uppers",
    ceiling: "Ceiling height",
  };
  return `${names[dim.role]} ${text}`;
}
