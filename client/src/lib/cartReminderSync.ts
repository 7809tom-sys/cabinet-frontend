// Abandoned-cart reminders, browser side.
//
// The cart lives in this browser's storage. For a SIGNED-IN shopper only, this
// hook also saves a copy of the cart on the server a few seconds after it
// changes, so the server can send one reminder two days after it stops
// changing (cabinet-backend server/lib/cartReminders). Guests are never sent.
//
// It also brings a signed-in shopper's saved cart back when this browser's cart
// for that store is empty, so the link in a reminder opens the cart they left
// even on another device.
//
// Nothing here can break the cart: every call is fire-and-forget and the server
// answers { saved: false } instead of failing.

import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import type { CartItem } from "@/contexts/CartContext";

/** Wait this long after the last change before saving, so a burst of edits is one save. */
export const CART_SYNC_DEBOUNCE_MS = 2500;

const EMPTY = "[]";

/** Saved lines that look like cart lines. Anything else is dropped rather than restored. */
export function restorableCartItems(value: unknown): CartItem[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is CartItem => {
    if (!item || typeof item !== "object") return false;
    const line = item as Partial<CartItem>;
    return typeof line.masterCode === "string"
      && typeof line.name === "string"
      && typeof line.qty === "number" && line.qty > 0
      && typeof line.styleId === "number"
      && typeof line.tier === "string";
  });
}

export function useCartReminderSync(input: {
  storeSlug: string | null;
  items: CartItem[];
  /** Called once with a saved cart when this browser's cart is empty. */
  restore: (items: CartItem[]) => void;
}) {
  const { storeSlug, items, restore } = input;
  const { user } = useAuth();
  const userId = (user as { id?: number } | null)?.id ?? null;
  const signedIn = typeof userId === "number";

  // What the server was last told for this user. Starts as "empty", so a page
  // load with an empty cart sends nothing and cannot wipe a cart saved from
  // another device.
  const lastSent = useRef<{ userId: number | null; json: string }>({ userId: null, json: EMPTY });
  const [restoreDone, setRestoreDone] = useState(false);
  const restoredFor = useRef<number | null>(null);

  // A different shopper signing in starts over.
  useEffect(() => {
    if (restoredFor.current !== userId) {
      restoredFor.current = userId;
      setRestoreDone(false);
    }
    if (lastSent.current.userId !== userId) lastSent.current = { userId, json: EMPTY };
  }, [userId]);

  // A cart that already has lines here wins; nothing is restored over it.
  useEffect(() => {
    if (signedIn && !restoreDone && items.length > 0) setRestoreDone(true);
  }, [signedIn, restoreDone, items.length]);

  const saved = trpc.cartReminders.savedCart.useQuery(
    { storeSlug },
    { enabled: signedIn && !restoreDone && items.length === 0, retry: false, refetchOnWindowFocus: false },
  );

  useEffect(() => {
    if (!signedIn || restoreDone) return;
    if (saved.isLoading && !saved.error) return;
    if (saved.data === undefined && !saved.error) return;
    const lines = restorableCartItems(saved.data?.items);
    if (lines.length > 0 && items.length === 0) {
      restore(lines);
      // What was just restored is what the server already has.
      lastSent.current = { userId, json: JSON.stringify(lines) };
    }
    setRestoreDone(true);
  }, [signedIn, restoreDone, saved.data, saved.error, saved.isLoading, items.length, restore, userId]);

  const sync = trpc.cartReminders.syncCart.useMutation({ retry: false });
  const syncRef = useRef(sync);
  syncRef.current = sync;

  useEffect(() => {
    if (!signedIn || !restoreDone) return;
    const json = JSON.stringify(items);
    if (lastSent.current.userId === userId && lastSent.current.json === json) return;
    const timer = setTimeout(() => {
      lastSent.current = { userId, json };
      try {
        syncRef.current.mutate({ storeSlug, items: items as unknown as Record<string, unknown>[] });
      } catch {
        /* never let a reminder save affect the cart */
      }
    }, CART_SYNC_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [signedIn, restoreDone, items, storeSlug, userId]);
}
