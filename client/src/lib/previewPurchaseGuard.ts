/**
 * Purchases stay off unless this frontend was built for the Vercel production
 * deployment. Vercel sets VERCEL_ENV=production only there. Preview builds,
 * local builds, and `vite dev` do not, so checkout cannot place an order or
 * open payment. vite.config.ts copies VERCEL_ENV onto VITE_VERCEL_ENV because
 * Vite only exposes VITE_ names to the browser. A later production deploy of
 * this code turns the guard off without another edit.
 */
export const PREVIEW_PURCHASES_DISABLED_NOTICE = "Test preview: purchases disabled";

export function purchasesDisabled(): boolean {
  return import.meta.env.VITE_VERCEL_ENV !== "production";
}
