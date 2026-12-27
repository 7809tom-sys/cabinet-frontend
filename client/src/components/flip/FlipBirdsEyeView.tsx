import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { checkFlipDesign } from "@/lib/flipDesignCheck";
import { placedCornerGeometryKind } from "@/lib/design";
import { mapFlipHandoffToDesigner } from "@/lib/flipDesignerHandoff";
import type { PlacedCabinet } from "@/lib/design";
import type { FlipDesignerHandoffPayload } from "@/lib/flipPhase3Quote";

const FILL: Record<string, string> = { base: "#e7c98f", tall: "#b98a4a", appliance: "#cbd5e1", wall: "none" };

/** Uppers, hoods and wall microwaves hang above the counter, so they are drawn as outlines. */
const hangsAbove = (item: PlacedCabinet) => item.placement === "wall" || /^(?:HOOD|MW)/.test(item.masterCode);

/** Top-down plan of every wall, drawn from the same data the 3D designer receives. */
export function FlipBirdsEyeView({ payload }: { payload: FlipDesignerHandoffPayload }) {
  const { room, placed, openings, walls, corrections } = mapFlipHandoffToDesigner(payload);
  if (placed.length === 0) return null;
  const flags = checkFlipDesign(walls);
  const pad = 16;
  const sideways = (side: unknown) => side === "left" || side === "right";
  const ordered = [...placed].sort((a, b) => Number(hangsAbove(a)) - Number(hangsAbove(b)));
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="font-serif text-lg">Bird&apos;s-eye view</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4 lg:grid-cols-2">
        <svg
          viewBox={`${-pad} ${-pad} ${room.width + pad * 2} ${room.depth + pad * 2}`}
          role="img"
          aria-label="Top-down view of the kitchen with its cabinets"
          className="max-h-[420px] w-full"
          data-testid="flip-birds-eye"
        >
          <rect x={0} y={0} width={room.width} height={room.depth} fill="#fffaf0" stroke="#1e293b" strokeWidth={2} />
          {ordered.map((item) => {
            const turned = sideways(item.wallId);
            const width = turned ? item.depth : item.width;
            const height = turned ? item.width : item.depth;
            const upper = hangsAbove(item);
            if (!upper && placedCornerGeometryKind(item) === "l-shape" && item.depth === item.width) {
              const size = item.width;
              const leg = Math.min(24, size);
              const turn = ((item.rotation % 360) + 360) % 360;
              const points = [[0, 0], [size, 0], [size, leg], [leg, leg], [leg, size], [0, size]]
                .map(([px, py]) => `${item.x + (turn === 90 || turn === 180 ? size - px! : px!)},${item.y + (turn === 180 || turn === 270 ? size - py! : py!)}`)
                .join(" ");
              return (
                <g key={item.uid} data-corner={item.masterCode}>
                  <title>{`${item.description} ${size} in on each wall`}</title>
                  <polygon points={points} fill={FILL.base} stroke="#475569" strokeWidth={0.8} />
                  <text x={item.x + (turn === 90 || turn === 180 ? size - 13 : 13)} y={item.y + (turn === 180 || turn === 270 ? size - 11 : 13)} textAnchor="middle" fontSize={6} fill="#0f172a">{item.masterCode}</text>
                </g>
              );
            }
            return (
              <g key={item.uid}>
                <title>{`${item.description} ${item.width} in`}</title>
                <rect x={item.x} y={item.y} width={width} height={height} fill={upper ? "none" : FILL[item.placement] ?? FILL.base} stroke={upper ? "#2563eb" : "#475569"} strokeWidth={0.8} strokeDasharray={upper ? "3 2" : undefined} />
                {!upper && item.width >= 9 && (
                  <text x={item.x + width / 2 + (item.wallId === "right" ? -5 : item.wallId === "left" ? 5 : 0)} y={item.y + height / 2 + (turned ? 2 : item.wallId === "bottom" ? -3 : 7)} textAnchor="middle" fontSize={item.width >= 18 ? 5 : 4} fill="#0f172a">
                    {item.masterCode.split("-")[0]}
                  </text>
                )}
              </g>
            );
          })}
          {openings.map((opening) => {
            const turned = sideways(opening.side);
            const x = opening.side === "right" ? room.width - 1.5 : opening.side === "left" ? -1.5 : opening.offset;
            const y = opening.side === "bottom" ? room.depth - 1.5 : opening.side === "top" ? -1.5 : opening.offset;
            return <rect key={opening.uid} x={x} y={y} width={turned ? 3 : opening.width} height={turned ? opening.width : 3} fill={opening.kind === "door" ? "#ffffff" : "#7dd3fc"} stroke="#1e293b" strokeWidth={0.6} />;
          })}
        </svg>
        <div className="space-y-2 text-sm" data-testid="flip-design-check">
          {corrections.length > 0 && (
            <div data-testid="flip-design-corrections">
              <p className="font-semibold">Corrected for you</p>
              <ul className="mb-3 mt-1 space-y-1">
                {corrections.map((entry) => (
                  <li key={`${entry.wall}-${entry.message}`} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /><span><strong>{entry.wall}:</strong> {entry.message}</span></li>
                ))}
              </ul>
            </div>
          )}
          <p className="font-semibold">Design check</p>
          {flags.length === 0 ? (
            <p className="flex gap-2 text-muted-foreground"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />No problems found.</p>
          ) : (
            <ul className="space-y-2">
              {flags.map((flag) => (
                <li key={flag.id} className="flex gap-2"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" /><span><strong>{flag.wall}:</strong> {flag.message}</span></li>
              ))}
            </ul>
          )}
          <p className="text-xs text-muted-foreground">Solid boxes sit on the floor. Dashed blue boxes are upper cabinets.</p>
        </div>
      </CardContent>
    </Card>
  );
}
