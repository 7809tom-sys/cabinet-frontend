/**
 * Admin-only grouping for the literature library list.
 *
 * Named tabs match stored category values. "Other" collects Internal,
 * Sales & Marketing, Product Catalogs, General, and any category that is
 * not one of the named tabs. Affiliate-facing reads do not use this file.
 */

export const LIBRARY_FILTER_TABS = [
  { id: "all", label: "All" },
  { id: "video-ads", label: "Video Ads" },
  { id: "marketing", label: "Marketing" },
  { id: "sales", label: "Sales" },
  { id: "training", label: "Training" },
  { id: "installation", label: "Installation" },
  { id: "pricing", label: "Pricing" },
  { id: "legal", label: "Legal" },
  { id: "other", label: "Other" },
] as const;

export type LibraryFilterTabId = (typeof LIBRARY_FILTER_TABS)[number]["id"];

export const LIBRARY_NAMED_FILTER_CATEGORIES = [
  "Video Ads",
  "Marketing",
  "Sales",
  "Training",
  "Installation",
  "Pricing",
  "Legal",
] as const;

export const LIBRARY_SORTS = [
  { id: "newest", label: "Newest" },
  { id: "oldest", label: "Oldest" },
  { id: "az", label: "A–Z" },
] as const;

export type LibrarySortId = (typeof LIBRARY_SORTS)[number]["id"];

export const LIBRARY_FILTER_QUERY_KEY = "library";

const TAB_BY_ID = new Map(LIBRARY_FILTER_TABS.map((tab) => [tab.id, tab]));
const TAB_BY_LABEL = new Map(LIBRARY_FILTER_TABS.map((tab) => [tab.label.toLowerCase(), tab.id]));

export function isLibraryFilterTabId(value: unknown): value is LibraryFilterTabId {
  return typeof value === "string" && TAB_BY_ID.has(value as LibraryFilterTabId);
}

/** Query values are slugs (`video-ads`). Display labels are accepted too. */
export function parseLibraryFilterTab(value: string | null | undefined): LibraryFilterTabId {
  const raw = (value ?? "").trim();
  if (!raw) return "all";
  if (isLibraryFilterTabId(raw)) return raw;
  return TAB_BY_LABEL.get(raw.toLowerCase()) ?? "all";
}

export function readLibraryFilterTabFromSearch(search: string): LibraryFilterTabId {
  return parseLibraryFilterTab(new URLSearchParams(search.startsWith("?") ? search.slice(1) : search).get(LIBRARY_FILTER_QUERY_KEY));
}

export function writeLibraryFilterTabToUrl(tab: LibraryFilterTabId, href = window.location.href): string {
  const url = new URL(href);
  if (tab === "all") url.searchParams.delete(LIBRARY_FILTER_QUERY_KEY);
  else url.searchParams.set(LIBRARY_FILTER_QUERY_KEY, tab);
  return `${url.pathname}${url.search}${url.hash}`;
}

export function libraryFilterTabForCategory(category: string | null | undefined): LibraryFilterTabId {
  const name = (category ?? "").trim();
  const named = LIBRARY_FILTER_TABS.find((tab) => tab.label === name);
  if (named && named.id !== "all" && named.id !== "other") return named.id;
  return "other";
}

export function documentMatchesLibraryTab(
  category: string | null | undefined,
  tab: LibraryFilterTabId,
): boolean {
  if (tab === "all") return true;
  return libraryFilterTabForCategory(category) === tab;
}

export function documentMatchesLibrarySearch(
  item: { title?: string | null; description?: string | null },
  query: string,
): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  const haystack = `${item.title ?? ""}\n${item.description ?? ""}`.toLowerCase();
  return haystack.includes(needle);
}

function createdAtMs(value: string | Date | null | undefined): number | null {
  if (value == null || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  const ms = date.getTime();
  return Number.isNaN(ms) ? null : ms;
}

export function sortLibraryDocuments<T extends { title: string; createdAt?: string | Date | null }>(
  items: T[],
  sort: LibrarySortId,
): T[] {
  const copy = [...items];
  copy.sort((left, right) => {
    if (sort === "az") {
      const byTitle = left.title.localeCompare(right.title, undefined, { sensitivity: "base" });
      if (byTitle !== 0) return byTitle;
      return 0;
    }
    const leftMs = createdAtMs(left.createdAt);
    const rightMs = createdAtMs(right.createdAt);
    if (leftMs == null && rightMs == null) return left.title.localeCompare(right.title, undefined, { sensitivity: "base" });
    if (leftMs == null) return 1;
    if (rightMs == null) return -1;
    return sort === "newest" ? rightMs - leftMs : leftMs - rightMs;
  });
  return copy;
}

export function filterAndSortLibraryDocuments<T extends { title: string; description?: string | null; category?: string | null; createdAt?: string | Date | null }>(
  items: T[],
  options: { tab: LibraryFilterTabId; query: string; sort: LibrarySortId },
): T[] {
  return sortLibraryDocuments(
    items.filter((item) => documentMatchesLibraryTab(item.category, options.tab) && documentMatchesLibrarySearch(item, options.query)),
    options.sort,
  );
}

export function libraryTabCounts<T extends { title?: string | null; description?: string | null; category?: string | null }>(
  items: T[],
  query: string,
): Record<LibraryFilterTabId, number> {
  const counts = Object.fromEntries(LIBRARY_FILTER_TABS.map((tab) => [tab.id, 0])) as Record<LibraryFilterTabId, number>;
  for (const item of items) {
    if (!documentMatchesLibrarySearch(item, query)) continue;
    counts.all += 1;
    counts[libraryFilterTabForCategory(item.category)] += 1;
  }
  return counts;
}
