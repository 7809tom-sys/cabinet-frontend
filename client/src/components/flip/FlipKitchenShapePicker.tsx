import {
  FLIP_KITCHEN_SHAPE_LABELS,
  FLIP_KITCHEN_SHAPES,
  suggestedFlipWallsForShape,
  type FlipKitchenShape,
} from "@shared/flipKitchenShape";

export function FlipKitchenShapePicker({
  value,
  inferred,
  onChange,
}: {
  value: FlipKitchenShape | null;
  inferred: FlipKitchenShape;
  onChange: (shape: FlipKitchenShape) => void;
}) {
  const selected = value ?? inferred;
  const suggestions = suggestedFlipWallsForShape(selected);

  return (
    <div className="space-y-3" data-testid="flip-kitchen-shape-picker">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Kitchen Shape</p>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">
          Pick the room shape so Flip can suggest wall types and corner connections.
          {value == null ? ` Suggested from your walls: ${FLIP_KITCHEN_SHAPE_LABELS[inferred]}.` : ""}
        </p>
      </div>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Kitchen Shape">
        {FLIP_KITCHEN_SHAPES.map((shape) => {
          const active = selected === shape;
          return (
            <button
              key={shape}
              type="button"
              role="radio"
              aria-checked={active}
              data-testid={`flip-kitchen-shape-${shape}`}
              onClick={() => onChange(shape)}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                active
                  ? "border-[#b88a3d] bg-[#fbf6ea] text-[#8b6427]"
                  : "border-border bg-background text-foreground hover:bg-muted/40"
              }`}
            >
              {FLIP_KITCHEN_SHAPE_LABELS[shape]}
            </button>
          );
        })}
      </div>
      <p className="text-xs leading-5 text-muted-foreground" data-testid="flip-kitchen-shape-suggestion">
        Suggested walls: {suggestions.map((wall) => wall.label).join(" · ")}
        {selected === "continuous" ? " · optional Island" : ""}
      </p>
    </div>
  );
}
