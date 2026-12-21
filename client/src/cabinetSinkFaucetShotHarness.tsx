/**
 * Screenshot harness for width-aware sink and faucet selection in cabinet
 * Attributes. Loaded only by client/dev/cabinet-sink-faucet-shot.html.
 */
import { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { httpBatchLink } from "@trpc/client";
import superjson from "superjson";
import "@/index.css";
import { trpc } from "@/lib/trpc";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { DEFAULT_ROOM, type PlacedCabinet, type RoomData, type SinkFixture } from "@/lib/design";
import { CabinetAttributesDialog } from "@/components/design/CabinetAttributesDialog";
import { InteractiveRoom3D, type InteractiveRoomScene } from "@/components/design/InteractiveRoom3D";
import { DEMO_FAUCETS, DEMO_SINKS } from "@/lib/demoDistributor";
import {
  applyAttributeFaucet,
  applyAttributeSink,
  removeAttributeFaucet,
  sinksForCabinetAttributes,
} from "@/lib/attributeSinkFaucet";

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

function cabinet(partial: Partial<PlacedCabinet> & Pick<PlacedCabinet, "uid" | "masterCode" | "width">): PlacedCabinet {
  return {
    cabinetId: 1,
    description: `${partial.width}" Base Cabinet`,
    category: "Base",
    subCategory: "Base",
    placement: "base",
    x: 24,
    y: 0,
    depth: 24,
    height: 34.5,
    rotation: 0,
    numberOfDoors: partial.width >= 24 ? 2 : 1,
    numberOfDrawers: 1,
    wallId: "top",
    wallOffset: 24,
    nominalWidth: partial.width,
    ...partial,
  } as PlacedCabinet;
}

const B21 = cabinet({ uid: "b21", masterCode: "B21", width: 21 });
const B36 = cabinet({ uid: "b36", masterCode: "B36", width: 36, x: 60, wallOffset: 60 });

const params = new URLSearchParams(window.location.search);
const startCode = (params.get("cabinet") ?? "B21").toUpperCase();
const startView = params.get("view") ?? "attrs";

const trpcClient = trpc.createClient({
  links: [httpBatchLink({ url: "/api/trpc", transformer: superjson })],
});
const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
});

function Harness() {
  const [placed] = useState<PlacedCabinet[]>([B21, B36]);
  const [attrUid, setAttrUid] = useState<string | null>(startView === "3d" ? null : (startCode === "B36" ? "b36" : "b21"));
  const [sinks, setSinks] = useState<SinkFixture[]>(() => {
    if (startView !== "3d") return [];
    const product = sinksForCabinetAttributes(DEMO_SINKS, B21, "kitchen")[0];
    const faucet = DEMO_FAUCETS.find((row) => row.pelicanCode === "PL-8237 BN") ?? DEMO_FAUCETS[0];
    if (!product) return [];
    const placedSink = applyAttributeSink({ cabinet: B21, room: ROOM, roomType: "kitchen", product, faucet: null });
    if (!placedSink.ok) return [];
    const withFaucet = faucet ? applyAttributeFaucet({ sink: placedSink.sink, faucet }) : placedSink;
    return withFaucet.ok ? [withFaucet.sink] : [];
  });
  const [show3d, setShow3d] = useState(startView === "3d");
  const cabinet = placed.find((item) => item.uid === attrUid) ?? null;
  const currentSink = cabinet ? sinks.find((sink) => sink.cabinetUid === cabinet.uid) ?? null : null;
  const fittingB21 = useMemo(() => sinksForCabinetAttributes(DEMO_SINKS, B21, "kitchen"), []);

  const seedB21Sink = () => {
    const product = fittingB21[0];
    const faucet = DEMO_FAUCETS.find((row) => row.pelicanCode === "PL-8237 BN") ?? DEMO_FAUCETS[0];
    if (!product) return;
    const placedSink = applyAttributeSink({ cabinet: B21, room: ROOM, roomType: "kitchen", product, faucet: null });
    if (!placedSink.ok) return;
    const withFaucet = faucet ? applyAttributeFaucet({ sink: placedSink.sink, faucet }) : placedSink;
    if (!withFaucet.ok) return;
    setSinks([withFaucet.sink]);
    setShow3d(true);
    setAttrUid(null);
  };

  return (
    <div className="flex h-[100dvh] w-screen flex-col overflow-hidden bg-background" data-testid="cabinet-sink-faucet-shot">
      <div className="flex h-12 shrink-0 items-center gap-2 overflow-x-auto border-b px-2">
        <button type="button" data-testid="edit-b21" className="h-9 shrink-0 rounded-md border px-2 text-xs font-semibold" onClick={() => { setShow3d(false); setAttrUid("b21"); }}>
          Edit B21
        </button>
        <button type="button" data-testid="edit-b36" className="h-9 shrink-0 rounded-md border px-2 text-xs font-semibold" onClick={() => { setShow3d(false); setAttrUid("b36"); }}>
          Edit B36
        </button>
        <button type="button" data-testid="show-3d-b21" className="h-9 shrink-0 rounded-md border px-2 text-xs font-semibold" onClick={seedB21Sink}>
          Show B21 sink in 3D
        </button>
      </div>
      <div className="min-h-0 flex-1">
        <InteractiveRoom3D
          embedded
          scene={SCENE}
          placed={placed}
          roomOverride={ROOM}
          sinks={sinks}
          hardwareStyleId="bar-pull"
          className="h-full min-h-0"
        />
      </div>
      {!show3d && (
        <CabinetAttributesDialog
          cabinet={cabinet}
          open={cabinet != null}
          onOpenChange={(open) => { if (!open) setAttrUid(null); }}
          customFee={0}
          onSetWidth={() => {}}
          onSetHeight={() => {}}
          onSetDepth={() => {}}
          mountBottom={null}
          maxMountBottom={72}
          onSetMountBottom={() => {}}
          onResetSize={() => {}}
          onSetSwing={() => {}}
          onSetNoDoor={() => {}}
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
          roomType="kitchen"
          attributeSinkProducts={DEMO_SINKS}
          attributeFaucetProducts={DEMO_FAUCETS}
          attributeCurrentSink={currentSink}
          onSelectAttributeSink={(productId) => {
            if (!cabinet) return;
            const product = DEMO_SINKS.find((row) => row.id === productId);
            if (!product) return;
            const placedSink = applyAttributeSink({
              cabinet,
              room: ROOM,
              roomType: "kitchen",
              product,
              existingSink: currentSink,
            });
            if (!placedSink.ok) return;
            setSinks((current) => [...current.filter((sink) => sink.cabinetUid !== cabinet.uid), placedSink.sink]);
          }}
          onSelectAttributeFaucet={(productId) => {
            if (!currentSink) return;
            const faucet = DEMO_FAUCETS.find((row) => row.id === productId);
            if (!faucet) return;
            const next = applyAttributeFaucet({ sink: currentSink, faucet });
            if (!next.ok) return;
            setSinks((current) => current.map((sink) => sink.uid === currentSink.uid ? next.sink : sink));
          }}
          onRemoveAttributeSink={() => {
            if (!cabinet) return;
            setSinks((current) => current.filter((sink) => sink.cabinetUid !== cabinet.uid));
          }}
          onRemoveAttributeFaucet={() => {
            if (!currentSink) return;
            const cleared = removeAttributeFaucet(currentSink);
            setSinks((current) => current.map((sink) => sink.uid === currentSink.uid ? cleared.sink : sink));
          }}
        />
      )}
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
