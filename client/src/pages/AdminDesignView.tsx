import { useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import { PlanCanvas } from "@/components/design/PlanCanvas";
import { Spinner } from "@/components/ui/spinner";
import { Badge } from "@/components/ui/badge";
import type { PlacedCabinet, RoomData } from "@/lib/design";
import { useAdminCopy } from "@/hooks/useAdminCopy";


/**
 * Admin-only, read-only view of any saved design. Reached from the Countertop
 * Quotes card's "open design" link so a design can be reviewed without the
 * owner having to be the design's owner and without a share password.
 */
export default function AdminDesignView() {
  const { tx } = useAdminCopy();
  const { id } = useParams<{ id: string }>();
  const designId = Number(id);
  const enabled = Number.isFinite(designId) && designId > 0;
  const { data, isLoading, error } = trpc.design.adminDesignById.useQuery(
    { id: designId },
    { enabled, retry: false },
  );

  if (!enabled) {
    return <div className="container max-w-md py-24 text-center text-muted-foreground">{tx("Invalid design id.")}</div>;
  }
  if (isLoading) {
    return (
      <div className="flex justify-center py-24">
        <Spinner className="h-7 w-7 text-primary" />
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="container max-w-md py-24 text-center space-y-2">
        <h1 className="font-serif text-xl font-bold">{tx("Design not available")}</h1>
        <p className="text-sm text-muted-foreground">{error?.message ?? tx("This design no longer exists.")}</p>
      </div>
    );
  }

  return (
    <div className="container max-w-6xl py-8 space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-serif text-2xl font-bold">{data.name || tx("Design #{0}", { "0": data.id })}</h1>
        <Badge variant="outline">{tx("Design #")}{data.id}</Badge>
        {data.roomType ? <Badge variant="secondary">{data.roomType}</Badge> : null}
        <span className="text-sm text-muted-foreground">
          {tx("Saved")} {data.updatedAt ? new Date(data.updatedAt).toLocaleString() : "—"}
        </span>
      </div>
      <div className="rounded-xl border bg-white p-2">
        <PlanCanvas
          room={(data.roomData ?? {}) as RoomData}
          cabinets={(data.placedCabinets ?? []) as PlacedCabinet[]}
          selectedUid={null}
          onSelect={() => {}}
          onMove={() => {}}
          showWallLayer
        />
      </div>
      <p className="text-xs text-muted-foreground">
        {tx("Read-only admin view. The customer's own designer link remains share-based.")}
      </p>
    </div>
  );
}
