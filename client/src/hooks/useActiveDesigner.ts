import * as React from "react";
import type { PublishedDesignerState } from "@/lib/activeDesigner";

/**
 * The Designer publishes which builder is open so the site header, which sits
 * above it in the tree, can name Auto Designer separately from the 3D Designer.
 */
export const ACTIVE_DESIGNER_EVENT = "cabinetdealz:active-designer";

const WINDOW_KEY = "__activeDesigner";

function rememberActiveDesigner(next: PublishedDesignerState | null): void {
  if (typeof window === "undefined") return;
  (window as unknown as Record<string, unknown>)[WINDOW_KEY] = next;
}

export function publishActiveDesigner(next: PublishedDesignerState | null): void {
  if (typeof window === "undefined") return;
  rememberActiveDesigner(next);
  window.dispatchEvent(new CustomEvent<PublishedDesignerState | null>(ACTIVE_DESIGNER_EVENT, { detail: next }));
}

export function readActiveDesigner(): PublishedDesignerState | null {
  if (typeof window === "undefined") return null;
  const value = (window as unknown as Record<string, unknown>)[WINDOW_KEY];
  if (!value || typeof value !== "object") return null;
  const state = value as Partial<PublishedDesignerState>;
  if (state.roomType !== "kitchen" && state.roomType !== "bathroom" && state.roomType !== "laundry" && state.roomType !== "closet" && state.roomType !== "other") {
    return null;
  }
  return {
    roomType: state.roomType,
    autoDesignActive: Boolean(state.autoDesignActive),
    multiUnit: Boolean(state.multiUnit),
  };
}

export function useActiveDesigner(): PublishedDesignerState | null {
  const [state, setState] = React.useState<PublishedDesignerState | null>(() => readActiveDesigner());
  React.useEffect(() => {
    const onEvent = (event: Event) => {
      setState(((event as CustomEvent<PublishedDesignerState | null>).detail) ?? null);
    };
    window.addEventListener(ACTIVE_DESIGNER_EVENT, onEvent);
    setState(readActiveDesigner());
    return () => window.removeEventListener(ACTIVE_DESIGNER_EVENT, onEvent);
  }, []);
  return state;
}
