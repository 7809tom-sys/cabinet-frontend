/**
 * Screenshot harness for Remove door.
 *
 * Renders the real 3D viewer and the real cabinet edit popup around three
 * placed cabinets (base, wall, tall). The popup's Remove door button writes
 * the same noDoor flag the designer saves. Loaded only by
 * client/dev/remove-door-shot.html. Not part of the app bundle.
 */
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { httpBatchLink } from "@trpc/client";
import superjson from "superjson";
import "@/index.css";
import { trpc } from "@/lib/trpc";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { DEFAULT_ROOM, type PlacedCabinet, type RoomData } from "@/lib/design";
import { hardwareSchedule } from "@/lib/hardware";
import { CabinetAttributesDialog } from "@/components/design/CabinetAttributesDialog";
import { InteractiveRoom3D, type InteractiveRoomScene } from "@/components/design/InteractiveRoom3D";

const ROOM: RoomData = { ...DEFAULT_ROOM, width: 144, depth: 120, ceilingHeight: 108 };

const SCENE: InteractiveRoomScene = {
  roomShape: { id: "shot-room", name: "Screenshot room", defaultDimensions: ROOM, geometryTemplate: null },
  layout: { id: "shot-layout", name: "Single wall" },
  suggestions: [],
  materials: {
    cabinet: {
      publicName: "Shaker White",
      name: "Shaker White",
      color: "#e8e2d6",
      finish: "Painted",
      doorStyle: "Shaker",
      doorPanelType: "Recessed Panel",
    },
    defaults: { floor: "#d9c9a8", countertop: "#3d4245", backsplash: "#f2f0ea", wall: "#f7f5f0" },
  },
};

function cabinet(partial: Partial<PlacedCabinet> & Pick<PlacedCabinet, "uid" | "masterCode" | "placement" | "x" | "width" | "height" | "depth">): PlacedCabinet {
  return {
    cabinetId: 1,
    description: partial.masterCode,
    category: partial.placement === "base" ? "Base" : partial.placement === "wall" ? "Wall" : "Tall",
    y: 0,
    rotation: 0,
    numberOfDoors: partial.width >= 24 ? 2 : 1,
    numberOfDrawers: partial.placement === "base" ? 1 : 0,
    wallId: "top",
    wallOffset: partial.x,
    ...partial,
  } as PlacedCabinet;
}

const INITIAL: PlacedCabinet[] = [
  cabinet({ uid: "base", masterCode: "B18", description: "18 inch Base Cabinet", placement: "base", x: 0, width: 18, height: 34.5, depth: 24, numberOfDoors: 1, numberOfDrawers: 1 }),
  cabinet({ uid: "wall", masterCode: "W3030", description: "30 x 30 Wall Cabinet", placement: "wall", x: 18, width: 30, height: 30, depth: 12, numberOfDoors: 2, numberOfDrawers: 0, mountBottom: 54 }),
  cabinet({ uid: "tall", masterCode: "P1884", description: "18 x 84 Pantry Cabinet", placement: "tall", x: 48, width: 18, height: 84, depth: 24, numberOfDoors: 2, numberOfDrawers: 0 }),
];

const trpcClient = trpc.createClient({
  links: [httpBatchLink({ url: "/api/trpc", transformer: superjson })],
});
const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
});

function Harness() {
  const [placed, setPlaced] = useState(INITIAL);
  const [attrUid, setAttrUid] = useState<string | null>(null);
  const cabinet = placed.find((item) => item.uid === attrUid) ?? null;
  const pieces = hardwareSchedule(placed, "bar-pull").total;
  return (
    <div className="flex h-[100dvh] w-screen flex-col overflow-hidden bg-background">
      <div className="flex h-12 shrink-0 items-center gap-2 overflow-x-auto border-b px-2">
        {placed.map((item) => (
          <button key={item.uid} type="button" data-testid={`edit-${item.uid}`} className="h-9 shrink-0 rounded-md border px-2 text-xs font-semibold" onClick={() => setAttrUid(item.uid)}>
            Edit {item.masterCode}
          </button>
        ))}
        <span data-testid="hardware-count" className="ml-auto shrink-0 text-xs font-semibold">Door hardware: {pieces}</span>
      </div>
      <div className="min-h-0 flex-1">
        <InteractiveRoom3D
          embedded
          scene={SCENE}
          placed={placed}
          roomOverride={ROOM}
          hardwareStyleId="bar-pull"
          className="h-full min-h-0"
        />
      </div>
      <CabinetAttributesDialog
        cabinet={cabinet}
        open={cabinet != null}
        onOpenChange={(open) => { if (!open) setAttrUid(null); }}
        customFee={0}
        onSetWidth={() => {}}
        onSetHeight={() => {}}
        onSetDepth={() => {}}
        mountBottom={cabinet?.placement === "wall" ? 54 : null}
        maxMountBottom={72}
        onSetMountBottom={() => {}}
        onResetSize={() => {}}
        onSetSwing={() => {}}
        onSetNoDoor={(uid, noDoor) => {
          setPlaced((current) => current.map((item) => item.uid === uid ? { ...item, noDoor, ...(noDoor ? { glassDoor: false } : {}) } : item));
        }}
        onSetHandleSide={() => {}}
        designStyleId={null}
        distributorId={null}
        pricingTier="homeowner"
        onSetRolloutQty={() => {}}
        onSetGlassDoor={() => {}}
        onSetDecorativeEnd={() => {}}
        glassDoorAvailable={false}
        onAddGlassDoorToCart={() => {}}
        onSetBlindPull={() => {}}
        onSetWaterfall={() => {}}
        onSetCategory={() => {}}
        onSetCustomProfile={() => {}}
        onSetOvenType={() => {}}
        onSetIslandWallBaseTreatment={() => {}}
      />
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <trpc.Provider client={trpcClient} queryClient={queryClient}>
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <Harness />
      </LanguageProvider>
    </QueryClientProvider>
  </trpc.Provider>,
);
