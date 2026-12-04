import { Switch } from "@/components/ui/switch";
import { CRYSTAL_GLASS_TYPES, type CrystalGlassType } from "@shared/crystalGlass";

const LABELS: Record<CrystalGlassType, string> = {
  ribbed: "Ribbed",
  clear: "Clear",
  frosted: "Frosted",
};

export function CrystalGlassControls({
  showGlassType,
  showLighting,
  glassType,
  interiorLight,
  onGlassTypeChange,
  onInteriorLightChange,
  note,
  idPrefix = "crystal-glass",
}: {
  showGlassType: boolean;
  showLighting: boolean;
  glassType: CrystalGlassType;
  interiorLight: boolean;
  onGlassTypeChange: (glassType: CrystalGlassType) => void;
  onInteriorLightChange: (on: boolean) => void;
  note?: string;
  idPrefix?: string;
}) {
  if (!showGlassType && !showLighting) return null;
  const typeLabelId = `${idPrefix}-type-label`;
  const lightingId = `${idPrefix}-lighting`;
  return (
    <div data-testid="crystal-glass-controls" className="space-y-2 rounded-md border border-border bg-muted/40 px-2.5 py-2">
      <p className="text-[11px] font-semibold text-foreground">Crystal Glass</p>
      {showGlassType ? (
        <div>
          <p id={typeLabelId} className="text-[10px] text-muted-foreground">Glass type for this style</p>
          <div role="radiogroup" aria-labelledby={typeLabelId} className="mt-1 grid grid-cols-3 gap-1">
            {CRYSTAL_GLASS_TYPES.map((type) => {
              const selected = glassType === type;
              return (
                <button
                  key={type}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  data-testid={`crystal-glass-type-${type}`}
                  onClick={() => onGlassTypeChange(type)}
                  className={`h-8 rounded-md border text-[11px] font-semibold ${selected ? "border-[#1a2744] bg-[#1a2744] text-white" : "border-border bg-background text-foreground hover:bg-muted"}`}
                >
                  {LABELS[type]}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
      {showLighting ? (
        <div className="flex items-center justify-between gap-3">
          <label htmlFor={lightingId} className="text-[11px] font-medium leading-snug text-foreground">
            Interior lighting
            <span className="mt-0.5 block text-[10px] font-normal text-muted-foreground">Warm glow in every Crystal Glass cabinet. Visual only, not priced.</span>
          </label>
          <Switch
            id={lightingId}
            data-testid="crystal-glass-lighting"
            checked={interiorLight}
            onCheckedChange={onInteriorLightChange}
            aria-label="Crystal Glass interior lighting"
          />
        </div>
      ) : null}
      {note ? <p className="text-[10px] leading-snug text-muted-foreground">{note}</p> : null}
    </div>
  );
}
