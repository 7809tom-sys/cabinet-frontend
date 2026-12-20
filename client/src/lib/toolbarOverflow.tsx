import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

/**
 * Trailing desktop toolbar groups, lowest priority first.
 * The wide bar stays one row. Groups that do not fit are parked in More tools,
 * starting with the room-size hint and Help, then Delivery, then the icon tail.
 */
export const TOOLBAR_OVERFLOW_ORDER = [
  "help",
  "delivery",
  "files",
  "lock",
  "dimensions",
  "snap",
  "exports",
  "history",
] as const;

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
export function useToolbarOverflow(
  toolbarRef: RefObject<HTMLElement | null>,
  enabled: boolean,
): string[] {
  const [hidden, setHidden] = useState<string[]>([]);
  const widths = useRef(new Map<string, number>());

  useLayoutEffect(() => {
    if (!enabled) {
      setHidden((prev) => (prev.length === 0 ? prev : []));
      return;
    }
    const bar = toolbarRef.current;
    // The Designer email gate mounts this hook before the toolbar exists.
    // Returning without an observer left overflow unmeasured after verify, so
    // trailing groups were clipped and More tools never appeared for guests.
    if (!bar) return;

    const measure = () => {
      const root = toolbarRef.current;
      if (!root) return;
      for (const el of root.querySelectorAll<HTMLElement>(
        "[data-toolbar-group]",
      )) {
        const id = el.dataset.toolbarGroup;
        if (!id || el.offsetWidth <= 0) continue;
        widths.current.set(id, el.offsetWidth + 4);
      }
      const more = root.querySelector<HTMLElement>("[data-toolbar-more]");
      const moreInFlow =
        more && more.offsetWidth > 0 ? more.offsetWidth + 4 : 0;
      const moreWidth = Math.max(moreInFlow, 112);
      // Sum the controls that are actually on the bar. scrollWidth equals the
      // window once the row fits, so it cannot tell us how wide the row is.
      const fixedWidth = toolbarFixedWidth(root);
      const groups = TOOLBAR_OVERFLOW_ORDER.filter(
        (id) => (widths.current.get(id) ?? 0) > 0,
      ).map((id) => ({ id, width: widths.current.get(id)! }));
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
      className={
        parked
          ? "flex flex-col gap-1 border-b border-border py-2 last:border-b-0"
          : "flex shrink-0 items-center gap-1"
      }
    >
      {parked ? (
        <p className="px-1 text-[11px] font-semibold text-muted-foreground">
          {label}
        </p>
      ) : null}
      <div
        className={parked ? "flex flex-wrap items-center gap-1" : "contents"}
      >
        {children}
      </div>
    </div>
  );
  if (parked && menu) return createPortal(node, menu);
  return node;
}

const OVERFLOW_MENU_WIDTH = 288;
const OVERFLOW_MENU_GAP = 6;
const OVERFLOW_MENU_PAD = 8;

export type ToolbarOverflowMenuBox = {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
};

/** Place the More tools panel below its trigger and keep it inside the viewport. */
export function placeToolbarOverflowMenu(
  trigger: { top: number; bottom: number; left: number; right: number },
  menu: { width: number; height: number },
  viewport: { width: number; height: number },
): ToolbarOverflowMenuBox {
  const width = Math.min(
    menu.width || OVERFLOW_MENU_WIDTH,
    Math.max(160, viewport.width - OVERFLOW_MENU_PAD * 2),
  );
  let left = trigger.right - width;
  left = Math.max(
    OVERFLOW_MENU_PAD,
    Math.min(left, viewport.width - width - OVERFLOW_MENU_PAD),
  );
  const belowTop = trigger.bottom + OVERFLOW_MENU_GAP;
  const spaceBelow = viewport.height - belowTop - OVERFLOW_MENU_PAD;
  const spaceAbove = trigger.top - OVERFLOW_MENU_GAP - OVERFLOW_MENU_PAD;
  const preferBelow = spaceBelow >= 140 || spaceBelow >= spaceAbove;
  const maxHeight = Math.max(120, preferBelow ? spaceBelow : spaceAbove);
  const height = Math.min(menu.height || 240, maxHeight);
  const top = preferBelow
    ? belowTop
    : Math.max(OVERFLOW_MENU_PAD, trigger.top - OVERFLOW_MENU_GAP - height);
  return { top, left, width, maxHeight };
}

function overflowEventInside(
  target: EventTarget | null,
  nodes: Array<HTMLElement | null>,
): boolean {
  if (!(target instanceof Node)) return false;
  if (nodes.some((node) => node?.contains(target))) return true;
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest(
      '[data-slot="popover-content"], [data-slot="select-content"], [data-slot="dropdown-menu-content"], [data-radix-popper-content-wrapper], [role="dialog"], [role="listbox"], [role="menu"]',
    ),
  );
}

function overflowClickKeepsOpen(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest(
      "input, select, textarea, [data-overflow-keep-open], [data-slot='select-trigger'], [data-slot='popover-trigger'], [data-slot='switch']",
    ),
  );
}

/**
 * Desktop More tools panel: positioned under the trigger, dismissed by outside
 * pointerdown (capture, so canvas/OrbitControls cannot swallow it), Escape, the
 * close button, a second trigger click, or an action that opens another surface.
 */
export function ToolbarOverflowMenu({
  open,
  onOpenChange,
  triggerRef,
  menuRef,
  hidden,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  triggerRef: RefObject<HTMLElement | null>;
  menuRef: (node: HTMLElement | null) => void;
  hidden: boolean;
}) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [box, setBox] = useState<ToolbarOverflowMenuBox>({
    top: 0,
    left: 0,
    width: OVERFLOW_MENU_WIDTH,
    maxHeight: 480,
  });

  const setPanel = (node: HTMLDivElement | null) => {
    panelRef.current = node;
    menuRef(node);
  };

  useLayoutEffect(() => {
    if (!open || hidden) return;
    const place = () => {
      const trigger = triggerRef.current;
      const panel = panelRef.current;
      if (!trigger || !panel) return;
      setBox(
        placeToolbarOverflowMenu(
          trigger.getBoundingClientRect(),
          {
            width: panel.offsetWidth || OVERFLOW_MENU_WIDTH,
            height: panel.scrollHeight || panel.offsetHeight,
          },
          {
            width: window.innerWidth,
            height: window.innerHeight,
          },
        ),
      );
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, hidden, triggerRef]);

  useEffect(() => {
    if (!open || hidden) return;
    const onPointerDown = (event: PointerEvent) => {
      if (
        overflowEventInside(event.target, [
          panelRef.current,
          triggerRef.current,
        ])
      )
        return;
      onOpenChange(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      onOpenChange(false);
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [open, hidden, onOpenChange, triggerRef]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      id="desktop-toolbar-overflow-menu"
      ref={setPanel}
      data-testid="desktop-toolbar-overflow-menu"
      role="dialog"
      aria-label="More tools"
      aria-modal="false"
      hidden={hidden || !open}
      className="fixed z-[60] overflow-y-auto rounded-md border border-border bg-popover p-2 pt-8 text-popover-foreground shadow-lg"
      style={{
        top: box.top,
        left: box.left,
        width: box.width,
        maxHeight: box.maxHeight,
      }}
      onClick={(event) => {
        if (overflowClickKeepsOpen(event.target)) return;
        const target = event.target;
        if (!(target instanceof Element)) return;
        if (target.closest("button, a")) onOpenChange(false);
      }}
    >
      <button
        type="button"
        data-testid="desktop-toolbar-overflow-close"
        data-overflow-keep-open
        aria-label="Close more tools"
        className="absolute right-1.5 top-1.5 inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
        onClick={(event) => {
          event.stopPropagation();
          onOpenChange(false);
        }}
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>,
    document.body,
  );
}
