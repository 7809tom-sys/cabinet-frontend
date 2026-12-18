/**
 * Two-line labels for the Designer top toolbar. Multi-word actions keep the
 * same 48px button height and take less horizontal room than a single line.
 */
export function stackToolbarLabel(text: string): [string, string] | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  if (trimmed === "Auto-Design") return ["Auto-", "Design"];
  if (trimmed === "Multi-Unit Builder") return ["Multi-Unit", "Builder"];
  const space = trimmed.indexOf(" ");
  if (space <= 0 || space === trimmed.length - 1) return null;
  return [trimmed.slice(0, space), trimmed.slice(space + 1)];
}

export function ToolbarStackedLabel({ text }: { text: string }) {
  const stacked = stackToolbarLabel(text);
  if (!stacked) return <>{text}</>;
  return (
    <span className="designer-toolbar-stacked-label">
      <span>{stacked[0]}</span>
      <span>{stacked[1]}</span>
    </span>
  );
}
