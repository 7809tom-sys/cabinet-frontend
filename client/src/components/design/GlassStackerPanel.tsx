import { formatInches } from "@/lib/design";
import type { GlassStackerBulkHeightOption, GlassStackerCeilingBlock } from "@/lib/glassStackerBulkPlacement";

export type GlassStackerPanelCeilingBlock = GlassStackerCeilingBlock & { stackerHeight: number };

export type GlassStackerPanelProps = {
  options: GlassStackerBulkHeightOption[];
  ceilingBlocks: GlassStackerPanelCeilingBlock[];
  removableCount: number;
  /** Shown when no height can be added. Null when the height buttons are the message. */
  notice: string | null;
  onAddHeight: (height: number) => void;
  onRemove: () => void;
  onClose: () => void;
};

/**
 * The glass-stacker card. It opens from the Stackers button on the right-edge
 * column, to the left of that column, so the column no longer covers it and
 * it is no longer invisible until a stacker already applies.
 */
export function GlassStackerPanel({
  options,
  ceilingBlocks,
  removableCount,
  notice,
  onAddHeight,
  onRemove,
  onClose,
}: GlassStackerPanelProps) {
  return (
    <div
      id="glass-stacker-panel"
      role="region"
      aria-label="Add glass stackers"
      data-testid="glass-stacker-toolbar"
      className="absolute right-[10.5rem] top-16 z-40 w-52 max-h-[calc(100%-5.5rem)] max-w-[calc(100vw-12rem)] overflow-y-auto overscroll-contain rounded-lg border border-[#b98d3e]/45 bg-white/95 p-2.5 text-xs font-semibold text-[#1a2744] shadow-lg backdrop-blur"
      onPointerDown={(event) => event.stopPropagation()}
      onPointerUp={(event) => event.stopPropagation()}
    >
      <div className="mb-1 flex items-start justify-between gap-2">
        <span className="text-[11px] text-muted-foreground">Glass stackers</span>
        <button
          type="button"
          onClick={onClose}
          className="rounded px-1.5 py-0.5 text-[11px] font-semibold text-[#7b5a20] hover:bg-[#fff8e8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a2744]"
          aria-label="Close glass stackers"
        >
          Close
        </button>
      </div>
      {notice && (
        <p data-testid="glass-stacker-panel-notice" className="text-[11px] font-normal leading-snug text-[#1a2744]">
          {notice}
        </p>
      )}
      {options.length > 0 && (
        <section data-testid="vendor-glass-stacker-controls">
          <span className="block text-[11px] text-muted-foreground">Add glass stackers</span>
          <p className="mt-0.5 text-[10px] font-normal text-muted-foreground">Add a 12, 15, or 18 in glass stacker on top of every compatible wall cabinet. Only heights this line sells are shown.</p>
          <div className="mt-1.5 grid grid-cols-2 gap-1.5">
            {options.map((option) => (
              <button
                key={option.height}
                type="button"
                data-testid={`add-vendor-glass-stacker-${option.height}`}
                onClick={() => onAddHeight(option.height)}
                className="rounded border border-[#b98d3e] px-2 py-1.5 text-[11px] text-[#7b5a20] hover:bg-[#fff8e8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a2744]"
              >{`Add ${option.height}" · ${option.candidates.length}`}</button>
            ))}
          </div>
          {ceilingBlocks.length > 0 && (
            <div className="mt-1.5 text-[10px] leading-snug text-amber-800" data-testid="glass-stacker-ceiling-blocks">
              {ceilingBlocks.map((block) => (
                <p key={`${block.parentUid}-${block.stackerHeight}`}>
                  {block.parentCode} already reaches the {formatInches(block.ceiling)} ceiling; a {formatInches(block.stackerHeight)} stacker would need {formatInches(block.requiredTop)}. Choose a shorter corner cabinet or raise the room ceiling.
                </p>
              ))}
            </div>
          )}
        </section>
      )}
      {removableCount > 0 && (
        <button
          type="button"
          data-testid="remove-glass-stackers"
          onClick={onRemove}
          className="mt-2 w-full rounded border border-rose-300 px-2 py-1.5 text-[11px] font-medium text-rose-700 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a2744]"
        >Remove Stackers · {removableCount}</button>
      )}
    </div>
  );
}
