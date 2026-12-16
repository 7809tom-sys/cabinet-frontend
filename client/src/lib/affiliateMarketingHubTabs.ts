/** Tabs an affiliate can open in the Marketing Hub. */
export const MARKETING_HUB_TABS = [
  "start",
  "scripts",
  "guides",
  "videos",
  "printed",
  "social",
  "tips",
  "share",
] as const;

export type MarketingHubTab = (typeof MARKETING_HUB_TABS)[number];

/**
 * Tabs that used to have their own button. A leftover `?tab=` value opens the
 * tab that replaced it. `booth` (KBIS 2027 Booth) is not listed, so it falls
 * through to Start Here with any other unknown value.
 */
const RETIRED_MARKETING_HUB_TABS: Record<string, MarketingHubTab> = {
  "my-social": "social",
};

/** Which Marketing Hub tab a page address should open. Unknown values open Start Here. */
export function marketingHubTabFromSearch(search: string): MarketingHubTab {
  const requested = new URLSearchParams(search).get("tab");
  if (!requested) return "start";
  const retired = RETIRED_MARKETING_HUB_TABS[requested];
  if (retired) return retired;
  return (MARKETING_HUB_TABS as readonly string[]).includes(requested)
    ? (requested as MarketingHubTab)
    : "start";
}
