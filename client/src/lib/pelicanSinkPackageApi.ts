import { trpc } from "@/lib/trpc";

/**
 * Client contract for the Pelican sink + bottom-grid procedures deployed on
 * cabinet-backend (Railway), main @ 3eaf3f98.
 *
 * This repo has no `server/` tree, so `AppRouter` cannot type these calls.
 * The shapes below are only the fields the UI reads. Procedure names match
 * `pelican.listSinkGridPackages`, `pelican.rebuildSinkGridPackages`,
 * `pelican.setSinkGridPackageActive`, and `surfaces.sinkGridPackage`.
 */

export type SinkPackageMember = {
  id: number;
  code: string;
  name: string;
  category: string;
  subCategory: string | null;
  cost: number | null;
  shippingReady: boolean;
};

export type SinkGridPackageRow = {
  id: number;
  packageCode: string;
  isActive: boolean;
  sink: SinkPackageMember;
  grid: SinkPackageMember;
  packageCost: number | null;
  packageSellPrice: number | null;
  readyToSell: boolean;
  blockedReason: string | null;
};

export type SinkGridPackageList = {
  packages: SinkGridPackageRow[];
  unpaired: Array<{ sinkCode: string; reason: string }>;
};

export type SinkGridOffer = {
  packageCode: string;
  packageLabel: string;
  packageSellPrice: number | null;
  grid: {
    id: number;
    pelicanCode: string;
    slug: string;
    name: string;
    category: string;
    subCategory: string | null;
    size: string | null;
    imageUrl: string | null;
    materialImageUrl: string | null;
    sellPrice: number | null;
  };
};

type QueryResult<T> = {
  data?: T;
  isLoading: boolean;
  error: { message: string } | null;
};

export function pelicanSinkPackageApi() {
  return trpc as unknown as {
    useUtils: () => {
      pelican: { listSinkGridPackages: { invalidate: () => Promise<void> } };
    };
    pelican: {
      listSinkGridPackages: {
        useQuery: (input: { activeOnly?: boolean }) => QueryResult<SinkGridPackageList>;
      };
      rebuildSinkGridPackages: {
        useMutation: (options: {
          onSuccess?: (result: { saved: number; unpaired: Array<{ sinkCode: string }> }) => void;
          onError?: (error: { message?: string }) => void;
        }) => { mutate: () => void; isPending: boolean };
      };
      setSinkGridPackageActive: {
        useMutation: (options: {
          onSuccess?: () => void;
          onError?: (error: { message?: string }) => void;
        }) => { mutate: (input: { sinkCode: string; isActive: boolean }) => void; isPending: boolean };
      };
    };
    surfaces: {
      sinkGridPackage: {
        useQuery: (
          input: { sinkProductId: number },
          options?: { enabled?: boolean },
        ) => QueryResult<SinkGridOffer | null>;
      };
    };
  };
}
