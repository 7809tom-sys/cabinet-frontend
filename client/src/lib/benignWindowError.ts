/**
 * Benign browser warnings that are not app failures. Chrome reports a
 * ResizeObserver callback that resized its own target as a window "error"
 * event; nothing is broken, so it must not raise the fatal "App error" banner.
 */
const BENIGN_WINDOW_ERRORS = /^ResizeObserver loop (completed with undelivered notifications|limit exceeded)/;

export function isBenignWindowError(message: string | null | undefined): boolean {
  return BENIGN_WINDOW_ERRORS.test((message ?? "").trim());
}
