/**
 * Screenshot harness for the door-cabinet-to-wall filler rule.
 * Admin shot mounts the shipped KitchenRulesAdmin table. Layout shot runs the
 * real Auto Design wall-clearance pass on a catalog plan.
 */
import { useEffect } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { httpBatchLink } from "@trpc/client";
import superjson from "superjson";
import "@/index.css";
import { trpc } from "@/lib/trpc";
import { LanguageProvider } from "@/contexts/LanguageContext";
import KitchenRulesAdmin from "@/components/admin/KitchenRulesAdmin";
import live from "@/lib/__fixtures__/aeroSolsticeLive390019.json";
import { isWallClearanceFiller, seatWallClearanceFillers } from "@/lib/autoDesignWallClearanceFillers";
import {
  cabinetWall,
  isFillerItem,
  wallPlacementAt,
  wallRunOffset,
  wallRunSpan,
  type PlacedCabinet,
  type RoomData,
} from "@/lib/design";

const LIVE = live as any;
const params = new URLSearchParams(window.location.search);
const shot = params.get("shot") === "layout" ? "layout" : "admin";

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const trpcClient = trpc.createClient({
  links: [httpBatchLink({ url: "/api/trpc", transformer: superjson })],
});

function AdminShot() {
  useEffect(() => {
    const input = document.querySelector('input[aria-label="Search kitchen rules"]') as HTMLInputElement | null;
    if (!input) return;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    setter?.call(input, "wall filler");
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }, []);
  return (
    <div data-testid="kitchen-rules-shot">
      <KitchenRulesAdmin />
    </div>
  );
}

function LayoutShot() {
  const room = { width: 180, depth: 144, ceilingHeight: 96, openWallPath: false } as RoomData;
  let uid = 0;
  const seat = (code: string, placement: "base" | "wall" | "tall", wall: "top" | "right", along: number, width: number, extra: Record<string, unknown> = {}) => ({
    uid: code + "-" + wall + "-" + along,
    cabinetId: 1,
    masterCode: code,
    description: code,
    placement,
    ...wallPlacementAt(along, width, placement === "wall" ? 12 : 24, wall, room),
    width,
    depth: placement === "wall" ? 12 : 24,
    height: placement === "tall" ? 84 : placement === "wall" ? 30 : 34.5,
    mountBottom: placement === "wall" ? 54 : 0,
    wallId: wall,
    numberOfDoors: placement === "tall" ? 4 : 2,
    ...extra,
  }) as unknown as PlacedCabinet;
  const demo = seatWallClearanceFillers({
    placed: [
      seat("U248424", "tall", "top", 0, 24, { subCategory: "Pantry", description: "Utility Pantry" }),
      seat("B30", "base", "top", 24, 30),
      seat("F342", "base", "top", 54, 3),
      seat("B24", "base", "top", 57, 24),
      seat("W3030", "wall", "top", 24, 30),
      seat("W2430", "wall", "top", 57, 24),
      seat("B24", "base", "right", 81, 24),
      seat("F342", "base", "right", 105, 3),
      seat("B36", "base", "right", 108, 36),
      seat("W2430", "wall", "right", 81, 24),
      seat("W3630", "wall", "right", 108, 36),
    ],
    room,
    fillers: LIVE.accessory,
    styleId: 390019,
    makeUid: () => "demo-" + (++uid),
  });
  const placed = demo.placed;
  const fillers = placed.filter((item) => isWallClearanceFiller(item) || (isFillerItem(item) && item.placement === "wall" && String(item.fillerPieceGroupId ?? "").includes("wall-match")));
  const scale = Math.min((window.innerWidth - 48) / room.width, (window.innerHeight - 220) / room.depth);
  const color = (item: PlacedCabinet) => {
    if (isWallClearanceFiller(item) || String(item.fillerPieceGroupId ?? "").includes("wall-match")) return "#c2410c";
    if (item.placement === "wall") return "#dbeafe";
    if (item.placement === "tall") return "#fde68a";
    return "#e8e2d6";
  };

  return (
    <div data-testid="auto-design-layout-shot">
      <h1 style={{ fontFamily: "Georgia, serif", fontSize: 20, margin: "0 0 8px" }}>Auto Design · pantry and base against a wall</h1>
      <p style={{ margin: "0 0 12px", fontSize: 13, color: "#475569" }}>
        Orange boards are the wall fillers from the Auto Design wall-clearance pass. A double-door pantry or base uses 2 in so the handle clears the wall. The wall cabinet above the base gets a matching filler.
      </p>
      <svg data-testid="auto-design-plan" width={room.width * scale} height={room.depth * scale} viewBox={`0 0 ${room.width} ${room.depth}`} style={{ background: "#fff", border: "1px solid #d6d3cd" }}>
        <rect x={0} y={0} width={room.width} height={room.depth} fill="#fafaf9" stroke="#1a2744" strokeWidth={1.5} />
        {placed.filter((item) => item.placement !== "wall").map((item) => (
          <g key={item.uid}>
            <rect x={Number(item.x)} y={Number(item.y)} width={Number(item.width)} height={Number(item.depth)} fill={color(item)} stroke="#44403c" strokeWidth={0.4} />
            <text x={Number(item.x) + Number(item.width) / 2} y={Number(item.y) + Number(item.depth) / 2} textAnchor="middle" dominantBaseline="middle" fontSize={3.4} fill="#1c1917">
              {isWallClearanceFiller(item) ? `${Math.round(Number(item.width) * 100) / 100}"` : item.masterCode}
            </text>
          </g>
        ))}
      </svg>
      <ul data-testid="wall-filler-legend" style={{ fontSize: 13, paddingLeft: 18 }}>
        {demo.notes.map((note) => <li key={note}>{note}</li>)}
        {fillers.map((item) => (
          <li key={item.uid}>
            {item.masterCode} · {Math.round(Number(item.width) * 100) / 100} in · {item.placement} · {cabinetWall(item, room)} at {Math.round(wallRunOffset(item, cabinetWall(item, room), room) * 100) / 100}–{Math.round((wallRunOffset(item, cabinetWall(item, room), room) + wallRunSpan(item, cabinetWall(item, room), room)) * 100) / 100}
          </li>
        ))}
      </ul>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <trpc.Provider client={trpcClient} queryClient={queryClient}>
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        {shot === "layout" ? <LayoutShot /> : <AdminShot />}
      </LanguageProvider>
    </QueryClientProvider>
  </trpc.Provider>,
);

(window as unknown as { __wallFillerShot?: string }).__wallFillerShot = shot;
