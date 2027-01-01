import { formatInches } from "@shared/flipMyKitchen";
import type { FlipRefaceMaterial } from "@shared/flipPricingConfig";
import { REFACE_DOORS, refaceMaterialAdvice, refaceMaterialsFor, withRefaceFinish, type RefaceDoorChoice, type RefaceDoorId } from "@/lib/refaceDoorChoice";

const card = (on: boolean) => `rounded-md border-2 p-3 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${on ? "border-green-600 bg-green-50 text-slate-900" : "border-border bg-background hover:border-slate-400"}`;

function DoorPicture({ id, frameIn }: { id: RefaceDoorId; frameIn: number | null }) {
  // A 15 by 20 inch door, drawn to scale.
  const frame = frameIn ?? 0;
  return (
    <svg viewBox="0 0 15 20" className="h-20 w-16 shrink-0" aria-hidden="true">
      <rect x="0.15" y="0.15" width="14.7" height="19.7" fill="#f8fafc" stroke="#334155" strokeWidth="0.3" />
      {frameIn ? <rect x={frame} y={frame} width={15 - frame * 2} height={20 - frame * 2} fill="#e2e8f0" stroke="#334155" strokeWidth="0.25" /> : null}
      {id === "raised_panel" ? <rect x={frame + 1.25} y={frame + 1.25} width={15 - (frame + 1.25) * 2} height={20 - (frame + 1.25) * 2} fill="#f8fafc" stroke="#334155" strokeWidth="0.25" /> : null}
    </svg>
  );
}

/** Door, then paint or stain, then the material that suits it. */
export function RefaceDoorPicker({ choice, materials, onChange }: {
  choice: RefaceDoorChoice;
  materials: readonly FlipRefaceMaterial[];
  onChange: (next: RefaceDoorChoice) => void;
}) {
  const offered = choice.finish ? refaceMaterialsFor(choice.finish, materials) : [];
  return (
    <section className="space-y-5 rounded-lg border border-border p-4" aria-label="Pick the new door" data-testid="reface-door-picker">
      <div>
        <h3 className="mb-2 font-semibold">1. Which door do you want?</h3>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {REFACE_DOORS.map((door) => (
            <button key={door.id} type="button" aria-pressed={choice.door === door.id} className={`flex gap-3 ${card(choice.door === door.id)}`} onClick={() => onChange({ ...choice, door: door.id })}>
              <DoorPicture id={door.id} frameIn={door.frameIn} />
              <span><span className="block font-medium">{door.name}</span>
                <span className="block text-xs">{door.frameIn ? `${formatInches(door.frameIn)} inch frame` : "No frame"}</span>
                <span className="mt-1 block text-xs">{door.about}</span></span>
            </button>
          ))}
        </div>
      </div>
      <div>
        <h3 className="mb-2 font-semibold">2. Painted or stained?</h3>
        <div className="grid gap-2 sm:grid-cols-2">
          {([["paint", "Painted", "A solid color. You don't see the wood."], ["stain", "Stained", "The wood grain shows, so you pick the wood next."]] as const).map(([id, name, about]) => (
            <button key={id} type="button" aria-pressed={choice.finish === id} className={card(choice.finish === id)} onClick={() => onChange(withRefaceFinish(choice, id, materials))}>
              <span className="block font-medium">{name}</span><span className="block text-xs">{about}</span>
            </button>
          ))}
        </div>
      </div>
      {choice.finish ? (
        <div>
          <h3 className="mb-2 font-semibold">{choice.finish === "paint" ? "3. What should it be made of?" : "3. Which wood?"}</h3>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {offered.map((material) => (
              <button key={material.id} type="button" aria-pressed={choice.materialId === material.id} className={card(choice.materialId === material.id)} onClick={() => onChange({ ...choice, materialId: material.id })}>
                <span className="block font-medium">{material.name}</span>
                <span className="mt-1 block text-xs">{refaceMaterialAdvice(material.id, choice.finish!)}</span>
              </button>
            ))}
          </div>
          {choice.finish === "paint" ? <p className="mt-2 text-xs text-muted-foreground">Want walnut, cherry or oak? Those cost more for a grain that paint would cover up. Pick Stained to see them.</p> : null}
        </div>
      ) : null}
    </section>
  );
}
