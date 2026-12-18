import { ChevronDown, Pencil } from "lucide-react";
import { stackToolbarLabel, ToolbarStackedLabel } from "@/components/design/ToolbarStackedLabel";

export type ColorStyleChoice = {
  id: number;
  name: string;
  /** Finish color shown as a small swatch. Optional so older callers stay valid. */
  swatch?: string | null;
};

/**
 * Compact door-style control for the Designer toolbar and the 3D front view.
 * The words "Color style" stay in the tooltip and accessible name. The closed
 * control shows a swatch and a short name; the menu still lists every name in full.
 */
export function ColorStyleQuickPicker({
  styles,
  value,
  onChange,
  disabled = false,
  testId = "color-style-quick-picker",
  editHref = null,
}: {
  styles: readonly ColorStyleChoice[];
  value: number | null;
  onChange: (styleId: number) => void;
  disabled?: boolean;
  testId?: string;
  /** Admin only: the door editor link for the chosen style. A pencil shows beside the control when set. */
  editHref?: string | null;
}) {
  const selected = styles.find((style) => style.id === value) ?? null;
  const title = selected
    ? `Color style: ${selected.name}`
    : "Change the door style and color for this design";
  const closedName = selected?.name ?? (styles.length === 0 ? "No color styles" : "Select a color style");
  const toolbarStacked = testId === "color-style-quick-picker";

  return (
    <label
      data-testid={testId}
      title={title}
      aria-label="Color style"
      className="relative inline-flex h-8 max-w-full shrink-0 items-center gap-0.5 rounded-md border border-[#d4a75a]/70 bg-[#fffaf1] px-1 text-[11px] font-medium text-[#1a2744]"
    >
      <span
        aria-hidden="true"
        data-testid={`${testId}-swatch`}
        className="h-3.5 w-3.5 shrink-0 rounded-sm border border-[#1a2744]/25"
        style={{ backgroundColor: selected?.swatch || "transparent" }}
      />
      {toolbarStacked ? (
        <>
          {closedName.trim().split(/\s+/).length === 2
            ? <ToolbarStackedLabel text={closedName} />
            : <span className="designer-toolbar-wrap-label" aria-hidden="true">{closedName}</span>}
          <ChevronDown className="h-3 w-3 shrink-0 text-[#1a2744]/70" aria-hidden="true" />
        </>
      ) : null}
      <select
        aria-label="Select a color style"
        data-testid={`${testId}-select`}
        value={value == null ? "" : String(value)}
        disabled={disabled || styles.length === 0}
        onChange={(event) => {
          const next = Number(event.target.value);
          if (Number.isFinite(next) && next > 0) onChange(next);
        }}
        className={toolbarStacked
          ? "absolute inset-0 cursor-pointer opacity-0 disabled:cursor-not-allowed"
          : "w-[6.75rem] max-w-[6.75rem] min-w-0 cursor-pointer truncate rounded border-0 bg-transparent px-0.5 text-[11px] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#a87f33] disabled:cursor-not-allowed max-[720px]:w-[5.25rem] max-[720px]:max-w-[5.25rem]"}
      >
        <option value="">{styles.length === 0 ? "No color styles" : "Select a color style"}</option>
        {styles.map((style) => (
          <option key={style.id} value={style.id}>{style.name}</option>
        ))}
      </select>
      {editHref && value != null && (
        <a
          href={editHref}
          data-testid={`${testId}-edit`}
          title="Edit this door style in the door editor"
          aria-label="Edit this door style in the door editor"
          className="relative z-10 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-[#1a2744] hover:bg-[#1a2744] hover:text-white"
        >
          <Pencil className="h-3 w-3" />
        </a>
      )}
    </label>
  );
}
