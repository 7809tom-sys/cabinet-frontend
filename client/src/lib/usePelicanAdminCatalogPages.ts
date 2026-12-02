import { trpc } from "@/lib/trpc";

const PAGE_SIZE = 500;
const PAGE_COUNT = 8;

type CatalogInput = {
  category?: string;
  search?: string;
  unpricedOnly: boolean;
};

/**
 * Loads every admin Pelican row for the current category, search, and price
 * filter. The catalog procedure pages at 500, so the tab counts are not limited
 * to the 100-row table page.
 */
export function usePelicanAdminCatalogPages(input: CatalogInput) {
  const base = {
    ...(input.category ? { category: input.category } : {}),
    search: input.search,
    unpricedOnly: input.unpricedOnly,
    limit: PAGE_SIZE,
  };
  const page0 = trpc.pelican.adminList.useQuery({ ...base, offset: 0 });
  const total = page0.data?.total ?? 0;
  const page1 = trpc.pelican.adminList.useQuery({ ...base, offset: PAGE_SIZE }, { enabled: total > PAGE_SIZE });
  const page2 = trpc.pelican.adminList.useQuery({ ...base, offset: PAGE_SIZE * 2 }, { enabled: total > PAGE_SIZE * 2 });
  const page3 = trpc.pelican.adminList.useQuery({ ...base, offset: PAGE_SIZE * 3 }, { enabled: total > PAGE_SIZE * 3 });
  const page4 = trpc.pelican.adminList.useQuery({ ...base, offset: PAGE_SIZE * 4 }, { enabled: total > PAGE_SIZE * 4 });
  const page5 = trpc.pelican.adminList.useQuery({ ...base, offset: PAGE_SIZE * 5 }, { enabled: total > PAGE_SIZE * 5 });
  const page6 = trpc.pelican.adminList.useQuery({ ...base, offset: PAGE_SIZE * 6 }, { enabled: total > PAGE_SIZE * 6 });
  const page7 = trpc.pelican.adminList.useQuery({ ...base, offset: PAGE_SIZE * 7 }, { enabled: total > PAGE_SIZE * 7 });
  const pages = [page0, page1, page2, page3, page4, page5, page6, page7];
  const items = pages.flatMap((page) => page.data?.items ?? []);
  const isLoading = page0.isLoading || pages.some((page, index) => index > 0 && total > PAGE_SIZE * index && page.isLoading);
  const error = pages.find((page) => page.error)?.error ?? null;
  return {
    items,
    total,
    isLoading,
    error,
    truncated: total > PAGE_SIZE * PAGE_COUNT,
  };
}
