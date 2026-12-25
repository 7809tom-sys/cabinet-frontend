import {
  FLIP_ITEM_KIND_SHORT_LABELS,
  flipItemKindGroup,
  type FlipItemKind,
} from "@shared/flipLayout";
import { formatInches } from "@shared/flipMyKitchen";
import type { FlipLayoutPreviewItem } from "./flipLayoutDraft";

const CANVAS_WIDTH = 600;
const CANVAS_HEIGHT = 320;
const MARGIN_X = 24;
const MARGIN_Y = 26;

type KindPaint = {
  fill: string;
  stroke: string;
  text: string;
  dashed?: boolean;
};

const KIND_PAINT: Record<FlipItemKind, KindPaint> = {
  base_cabinet: { fill: "#EFE0C4", stroke: "#A16207", text: "#3F2A12" },
  wall_cabinet: { fill: "#DFE9F4", stroke: "#2F5D8A", text: "#1E293B" },
  tall_cabinet: { fill: "#E9DCC7", stroke: "#7C5A35", text: "#3F2A12" },
  base_filler: { fill: "#F5EAD6", stroke: "#B88A3D", text: "#5C3A16" },
  wall_filler: { fill: "#F5EAD6", stroke: "#B88A3D", text: "#5C3A16" },
  end_panel: { fill: "#EAD7B7", stroke: "#8A5A20", text: "#3F2A12" },
  door_opening: { fill: "#FFF7ED", stroke: "#9A5B28", text: "#7C2D12" },
  window: { fill: "#CFEAF7", stroke: "#2563EB", text: "#1E3A8A" },
  sink: { fill: "#D7EDF3", stroke: "#24708A", text: "#164E63" },
  range: { fill: "#E5E7EB", stroke: "#4B5563", text: "#1F2937" },
  refrigerator: { fill: "#E5E7EB", stroke: "#4B5563", text: "#1F2937" },
  dishwasher: { fill: "#E5E7EB", stroke: "#4B5563", text: "#1F2937" },
  hood: { fill: "#E5E7EB", stroke: "#4B5563", text: "#1F2937" },
  microwave: { fill: "#E5E7EB", stroke: "#4B5563", text: "#1F2937" },
  unknown: { fill: "#FCE7F3", stroke: "#BE185D", text: "#831843", dashed: true },
};

function fallbackBottom(kind: FlipItemKind): number {
  if (kind === "wall_cabinet" || kind === "wall_filler" || kind === "hood" || kind === "microwave") {
    return 54;
  }
  if (kind === "window") return 36;
  if (kind === "sink") return 27;
  return 0;
}

function drawOrder(kind: FlipItemKind): number {
  const group = flipItemKindGroup(kind);
  if (group === "opening") return 0;
  if (kind === "base_cabinet" || kind === "tall_cabinet") return 1;
  if (group === "appliance") return 2;
  if (kind === "wall_cabinet") return 3;
  if (group === "filler") return 4;
  return 5;
}

export function FlipWallElevation({
  wallLengthIn,
  wallHeightIn,
  items,
  className = "",
}: {
  wallLengthIn: number | null;
  wallHeightIn: number;
  items: readonly FlipLayoutPreviewItem[];
  className?: string;
}) {
  if (wallLengthIn == null || wallLengthIn <= 0 || wallHeightIn <= 0) {
    return (
      <div
        className={`flex min-h-48 items-center justify-center rounded-lg border border-dashed bg-muted/30 p-6 text-center text-xs text-muted-foreground ${className}`}
      >
        Add a tape-measured wall length to draw the layout.
      </div>
    );
  }

  const scale = Math.min(
    (CANVAS_WIDTH - MARGIN_X * 2) / wallLengthIn,
    (CANVAS_HEIGHT - MARGIN_Y * 2) / wallHeightIn,
  );
  const drawWidth = wallLengthIn * scale;
  const drawHeight = wallHeightIn * scale;
  const originX = (CANVAS_WIDTH - drawWidth) / 2;
  const originY = (CANVAS_HEIGHT - drawHeight) / 2;

  const drawable = items
    .filter(
      (item) =>
        item.leftIn != null &&
        item.widthIn != null &&
        item.heightIn != null &&
        item.widthIn > 0 &&
        item.heightIn > 0,
    )
    .sort((a, b) => drawOrder(a.kind) - drawOrder(b.kind));

  const ariaLabel = `Wall layout preview: ${formatInches(wallLengthIn)} inches wide, ${formatInches(
    wallHeightIn,
  )} inches high, ${drawable.length} items.`;

  return (
    <svg
      viewBox={`0 0 ${CANVAS_WIDTH} ${CANVAS_HEIGHT}`}
      className={`h-auto w-full rounded-lg border bg-[#fbf8f2] ${className}`}
      role="img"
      aria-label={ariaLabel}
    >
      <title>{ariaLabel}</title>
      <rect
        x={originX}
        y={originY}
        width={drawWidth}
        height={drawHeight}
        fill="#FBF8F2"
        stroke="#6B7280"
        strokeWidth={1}
      />
      <line
        x1={originX}
        y1={originY + drawHeight}
        x2={originX + drawWidth}
        y2={originY + drawHeight}
        stroke="#374151"
        strokeWidth={3}
      />
      <line
        x1={originX}
        y1={originY}
        x2={originX + drawWidth}
        y2={originY}
        stroke="#D1D5DB"
        strokeWidth={1}
      />
      {drawable.length === 0 && (
        <text
          x={CANVAS_WIDTH / 2}
          y={CANVAS_HEIGHT / 2}
          textAnchor="middle"
          fill="#6B7280"
          fontSize={13}
        >
          No sized items yet
        </text>
      )}
      {drawable.map((item) => {
        const left = item.leftIn ?? 0;
        const width = item.widthIn ?? 0;
        const height = item.heightIn ?? 0;
        const bottom = item.bottomIn ?? fallbackBottom(item.kind);
        const top = Math.max(0, wallHeightIn - bottom - height);
        const pixelX = originX + left * scale;
        const pixelWidth = width * scale;
        const pixelHeight = height * scale;
        const pixelY = originY + top * scale;
        const paint = KIND_PAINT[item.kind];
        const showLabel = pixelWidth >= 38 && pixelHeight >= 18;
        return (
          <g key={item.key}>
            <title>
              {`${item.label}: ${formatInches(width)} in wide × ${formatInches(height)} in high${
                item.needsInput ? " — needs your input" : ""
              }`}
            </title>
            <rect
              x={pixelX}
              y={pixelY}
              width={Math.max(1, pixelWidth)}
              height={Math.max(1, pixelHeight)}
              fill={paint.fill}
              stroke={paint.stroke}
              strokeWidth={1.2}
              strokeDasharray={paint.dashed ? "4 3" : undefined}
              rx={1.5}
            />
            {item.kind === "window" && pixelWidth > 8 && pixelHeight > 8 && (
              <>
                <line
                  x1={pixelX + pixelWidth / 2}
                  y1={pixelY}
                  x2={pixelX + pixelWidth / 2}
                  y2={pixelY + pixelHeight}
                  stroke={paint.stroke}
                  strokeWidth={0.7}
                  opacity={0.55}
                />
                <line
                  x1={pixelX}
                  y1={pixelY + pixelHeight / 2}
                  x2={pixelX + pixelWidth}
                  y2={pixelY + pixelHeight / 2}
                  stroke={paint.stroke}
                  strokeWidth={0.7}
                  opacity={0.55}
                />
              </>
            )}
            {showLabel && (
              <text
                x={pixelX + 4}
                y={pixelY + 12}
                fill={paint.text}
                fontSize={10}
                fontWeight={600}
                fontFamily="system-ui, sans-serif"
              >
                {FLIP_ITEM_KIND_SHORT_LABELS[item.kind]} {formatInches(width)}″
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
