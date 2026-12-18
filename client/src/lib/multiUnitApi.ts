import { trpc } from "@/lib/trpc";

/**
 * Multi-Unit Builder procedures are new on the backend and are intentionally
 * read through a shim in this frontend checkout, whose generated AppRouter
 * type does not include them yet.
 */
type AnyProcedure = {
  useQuery: (input?: unknown, options?: Record<string, unknown>) => {
    data?: any;
    isLoading: boolean;
    isFetching?: boolean;
    isError?: boolean;
    error?: { message?: string } | null;
    refetch: () => Promise<unknown>;
  };
  useMutation: (options?: Record<string, unknown>) => {
    mutate: (input: any, options?: Record<string, unknown>) => void;
    mutateAsync: (input: any, options?: Record<string, unknown>) => Promise<any>;
    isPending: boolean;
    isError?: boolean;
    error?: { message?: string } | null;
  };
};

export const multiUnitApi = (trpc as unknown as { multiUnitBuilder: Record<string, AnyProcedure> }).multiUnitBuilder;

export function downloadCsv(filename: string, csv: string): void {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

