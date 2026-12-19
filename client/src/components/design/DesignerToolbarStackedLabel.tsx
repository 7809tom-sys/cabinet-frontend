import { designerToolbarLabelLines } from "@/lib/designerToolbarStackedLabel";

/** Two-line stacked label used by Designer toolbar buttons. */
export function DesignerToolbarStackedLabel({ text }: { text: string }) {
  const lines = designerToolbarLabelLines(text);
  return (
    <span className="designer-toolbar-stacked-label">
      {lines.map((line) => (
        <span key={line}>{line}</span>
      ))}
    </span>
  );
}
