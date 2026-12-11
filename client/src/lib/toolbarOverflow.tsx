import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";

/**
 * Trailing desktop toolbar groups, lowest priority first.
 * The wide bar stays one row. Groups that do not fit are parked in More tools,
 * starting with the room-size hint and Help, then Delivery, then the icon tail.
 */
export const TOOLBAR_OVERFLOW_ORDER = ["help", "delivery", "files", "lock", "dimensions", "snap", "exports", "history"] as const;

export type ToolbarOverflowGroupId = (typeof TOOLBAR_OVERFLOW_ORDER)[number];

/** Width of the toolbar controls that are not parked groups and not the More button. */
export function toolbarFixedWidth(root: HTMLElement): number {
  const gap = 4;
  let fixed = 0;
  const walk = (el: HTMLElement) => {
    if (el.dataset.toolbarGroup || el.hasAttribute("data-toolbar-more")) return;
    if (!el.querySelector("[data-toolbar-group]")) {
      if (el.offsetWidth > 0) fixed += el.offsetWidth + gap;
      return;
    }
    for (const child of el.children) walk(child as HTMLElement);
  };
  for (const child of root.children) walk(child as HTMLElement);
  return fixed;
}

export function collapsedToolbarGroupIds(input: {
  clientWidth: number;
  /** Width of the controls that stay on the bar. */
  fixedWidth: number;
  /** Optional groups in hide-first order. */
  groups: { id: string; width: number }[];
  /** Width reserved for the More tools button once any group is parked. */
  moreWidth: number;
}): string[] {
  const optional = input.groups.reduce((sum, group) => sum + group.width, 0);
  if (input.fixedWidth + optional <= input.clientWidth) return [];
  let used = input.fixedWidth + optional + input.moreWidth;
  const hidden: string[] = [];
  for (const group of input.groups) {
    if (used <= input.clientWidth) break;
    used -= group.width;
    hidden.push(group.id);
  }
  return hidden;
}

/**
 * Measure the wide desktop toolbar and park trailing groups until the row fits.
 * Phone and tablet layouts pass `enabled: false` and keep every group on the bar.
 */
export function useToolbarOverflow(toolbarRef: RefObject<HTMLElement | null>, enabled: boolean): string[] {
  const [hidden, setHidden] = useState<string[]>([]);
  const widths = useRef(new Map<string, number>());

  useLayoutEffect(() => {
    if (!enabled) {
      setHidden((prev) => (prev.length === 0 ? prev : []));
      return;
    }
    const bar = toolbarRef.current;
    if (!bar) return;

    const measure = () => {
      const root = toolbarRef.current;
      if (!root) return;
      for (const el of root.querySelectorAll<HTMLElement>("[data-toolbar-group]")) {
        const id = el.dataset.toolbarGroup;
        if (!id || el.offsetWidth <= 0) continue;
        widths.current.set(id, el.offsetWidth + 4);
      }
      const more = root.querySelector<HTMLElement>("[data-toolbar-more]");
      const moreInFlow = more && more.offsetWidth > 0 ? more.offsetWidth + 4 : 0;
      const moreWidth = Math.max(moreInFlow, 112);
      // Sum the controls that are actually on the bar. scrollWidth equals the
      // window once the row fits, so it cannot tell us how wide the row is.
      const fixedWidth = toolbarFixedWidth(root);
      const groups = TOOLBAR_OVERFLOW_ORDER
        .filter((id) => (widths.current.get(id) ?? 0) > 0)
        .map((id) => ({ id, width: widths.current.get(id)! }));
      const next = collapsedToolbarGroupIds({
        clientWidth: root.clientWidth,
        fixedWidth,
        groups,
        moreWidth,
      });
      setHidden((prev) => (prev.join("|") === next.join("|") ? prev : next));
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(bar);
    return () => observer.disconnect();
  }, [enabled, toolbarRef]);

  return hidden;
}

/** One toolbar cluster. When parked, it renders inside the More tools panel. */
export function ToolbarOverflowGroup({
  id,
  label,
  parked,
  menu,
  children,
}: {
  id: ToolbarOverflowGroupId;
  label: string;
  parked: boolean;
  menu: HTMLElement | null;
  children: ReactNode;
}) {
  const node = (
    <div
      data-toolbar-group={id}
      className={parked ? "flex flex-col gap-1 border-b border-border py-2 last:border-b-0" : "flex shrink-0 items-center gap-1"}
    >
      {parked ? <p className="px-1 text-[11px] font-semibold text-muted-foreground">{label}</p> : null}
      <div className={parked ? "flex flex-wrap items-center gap-1" : "contents"}>
        {children}
      </div>
    </div>
  );
  if (parked && menu) return createPortal(node, menu);
  return node;
}
