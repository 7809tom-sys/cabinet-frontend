/**
 * Client contract for the Flip My Kitchen admin benchmark procedures.
 *
 * cabinet-backend is adding `trpc.flip.adminBenchmarkSummary`,
 * `trpc.flip.runAdminBenchmark`, and `trpc.flip.adminProjectPriceCompare`
 * in a parallel change. This repo has no AppRouter, so the calls stay on a
 * local typed view until those procedures land in the shared router types.
 */

import { trpc } from "@/lib/trpc";
import type {
  FlipAdminProjectPriceCompare,
  FlipBenchmarkMode,
  FlipBenchmarkReport,
} from "@/lib/flipAdminBenchmark";
import { FLIP_BENCHMARK_PRICE_LIMIT } from "@/lib/flipAdminBenchmark";

type ProcedureError = { message: string; data?: { code?: string } | null };

type QueryResult<T> = {
  data?: T;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  error: ProcedureError | null;
  refetch: () => Promise<unknown> | void;
};

type MutationResult<TInput, TOutput> = {
  mutate: (input: TInput) => void;
  isPending: boolean;
  data?: TOutput;
  error: ProcedureError | null;
};

export type FlipBlindPictureInfo = { index: number; kitchen: string; shot: string };
export type FlipBlindPictureResult = FlipBlindPictureInfo & {
  right: number;
  total: number;
  extra: number;
  misses: string[];
  perfect: boolean;
  promptVersion: string;
  /** What Gemini answered before clean-up, and what Flip made of it. */
  detail?: unknown;
};

export type FlipAdminBenchmarkApi = {
  adminBenchmarkSummary: {
    useQuery: (
      input?: undefined,
      options?: { retry?: boolean; enabled?: boolean },
    ) => QueryResult<FlipBenchmarkReport>;
  };
  runAdminBenchmark: {
    useMutation: (options?: {
      onSuccess?: (result: FlipBenchmarkReport) => void;
      onError?: (error: ProcedureError) => void;
    }) => MutationResult<{ mode?: FlipBenchmarkMode }, FlipBenchmarkReport>;
  };
  adminBlindPictures: {
    useQuery: (
      input?: undefined,
      options?: { retry?: boolean; enabled?: boolean },
    ) => QueryResult<FlipBlindPictureInfo[]>;
  };
  runAdminBlindPicture: {
    useMutation: () => { mutateAsync: (input: { index: number; measured: boolean }) => Promise<FlipBlindPictureResult> };
  };
  adminProjectPriceCompare: {
    useQuery: (
      input: { limit: number },
      options?: { retry?: boolean; enabled?: boolean },
    ) => QueryResult<FlipAdminProjectPriceCompare>;
  };
};

export function useFlipAdminBenchmarkApi(): FlipAdminBenchmarkApi {
  return (trpc as unknown as { flip: FlipAdminBenchmarkApi }).flip;
}

export function useFlipAdminBenchmarkUtils() {
  return (trpc as unknown as {
    useUtils: () => {
      flip: {
        adminBenchmarkSummary: { invalidate: () => Promise<void> };
        adminProjectPriceCompare: { invalidate: (input?: { limit: number }) => Promise<void> };
      };
    };
  }).useUtils();
}

export const FLIP_ADMIN_PRICE_COMPARE_INPUT = { limit: FLIP_BENCHMARK_PRICE_LIMIT } as const;
