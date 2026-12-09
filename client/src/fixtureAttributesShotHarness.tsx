/**
 * Dev-only view of Flooring, Sink, and Faucet attributes.
 * Loaded from client/dev/fixture-attributes-shot.html. Not a route in the app.
 */
import { useState } from "react";
import { createRoot } from "react-dom/client";
import "@/index.css";
import { FaucetAttributesDialog } from "@/components/design/FaucetAttributesDialog";
import { FlooringAttributesDialog, type FlooringCatalogOption } from "@/components/design/FlooringAttributesDialog";
import { SinkAttributesDialog } from "@/components/design/SinkAttributesDialog";

const FLOORS: FlooringCatalogOption[] = [
  { id: 44, name: "StoneCreek Oak Plank", pelicanCode: "FL-100", sellPrice: 3.49, size: '7" x 48"' },
  { id: 45, name: "StoneCreek Walnut Plank", pelicanCode: "FL-140", sellPrice: 3.89, size: '7" x 48"' },
];

const SINKS = [
  { id: 7, name: "Single bowl undermount", pelicanCode: "PL-3200", sellPrice: 220 },
  { id: 8, name: "Double bowl undermount", pelicanCode: "PL-3300", sellPrice: 310 },
];

const FAUCETS = [
  { id: 1, name: "StoneCreek PL-8231 Chrome", pelicanCode: "PL-8231 CHR", sellPrice: 189, category: "Sinks & Faucets", subCategory: "Faucets" },
  { id: 2, name: "StoneCreek PL-8231 Matte Black", pelicanCode: "PL-8231 MB", sellPrice: 199, category: "Sinks & Faucets", subCategory: "Faucets" },
];

type Which = "flooring" | "sink" | "faucet";

function Harness() {
  const params = new URLSearchParams(window.location.search);
  const initial = (params.get("open") as Which | null) ?? "flooring";
  const [which, setWhich] = useState<Which>(initial);
  const [floorId, setFloorId] = useState<number | null>(44);
  const [finishId, setFinishId] = useState<string | null>("oak-hardwood");
  const [sinkId, setSinkId] = useState<number | null>(7);
  const [faucetId, setFaucetId] = useState<number | null>(1);
  const [removed, setRemoved] = useState<string | null>(null);
  const floor = FLOORS.find((item) => item.id === floorId) ?? null;
  const sink = SINKS.find((item) => item.id === sinkId) ?? null;
  const faucet = FAUCETS.find((item) => item.id === faucetId) ?? null;

  return (
    <div className="min-h-screen bg-[#f6f3ed] p-4 text-[#1a2744]">
      <p data-testid="fixture-attributes-status" className="mb-3 text-sm">
        Floor: {floor?.name ?? "removed"} · finish {finishId ?? "default"} · Sink: {sink?.name ?? "removed"} · Faucet: {faucet?.name ?? "removed"}
        {removed ? ` · last remove: ${removed}` : ""}
      </p>
      <div className="flex gap-2">
        {(["flooring", "sink", "faucet"] as const).map((key) => (
          <button key={key} type="button" data-testid={`open-${key}-attributes`} className="rounded border bg-white px-3 py-1 text-sm" onClick={() => setWhich(key)}>
            {key}
          </button>
        ))}
      </div>
      <FlooringAttributesDialog
        open={which === "flooring"}
        onOpenChange={(open) => { if (!open) setWhich("sink"); }}
        materialName={floor?.name ?? null}
        finishId={finishId}
        catalog={FLOORS}
        catalogLoading={false}
        selectedCatalogId={floorId}
        onSelectFinish={setFinishId}
        onSelectCatalog={(option) => setFloorId(option.id)}
        onBrowseCatalog={() => undefined}
        onRemove={() => { setFloorId(null); setFinishId(null); setRemoved("flooring"); }}
        canRemove={floorId != null || finishId != null}
      />
      <SinkAttributesDialog
        open={which === "sink"}
        onOpenChange={(open) => { if (!open) setWhich("faucet"); }}
        currentName={sink?.name ?? null}
        sinks={SINKS}
        loading={false}
        selectedId={sinkId}
        onSelect={setSinkId}
        onRemove={() => { setSinkId(null); setRemoved("sink"); }}
      />
      <FaucetAttributesDialog
        open={which === "faucet"}
        onOpenChange={() => undefined}
        currentName={faucet?.name ?? null}
        faucets={FAUCETS}
        loading={false}
        selectedId={faucetId}
        onSelect={setFaucetId}
        onRemove={() => { setFaucetId(null); setRemoved("faucet"); }}
      />
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<Harness />);
