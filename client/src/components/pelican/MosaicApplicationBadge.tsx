import { Badge } from "@/components/ui/badge";
import { mosaicApplicationBadgeLabel, mosaicApplicationUse } from "@/lib/mosaicFloorTile";

/**
 * Application chip for a mosaic sheet. Same Badge used for other catalog tags.
 * "Use for: Wall / Floor" when the sheet is floor-rated; "Use for: Wall" otherwise.
 */
export function MosaicApplicationBadge({
  product,
  className,
}: {
  product: {
    category?: string | null;
    subCategory?: string | null;
    description?: string | null;
    usableAsFloor?: unknown;
  };
  className?: string;
}) {
  const label = mosaicApplicationBadgeLabel(mosaicApplicationUse(product));
  if (!label) return null;
  return (
    <Badge
      variant="secondary"
      data-testid="mosaic-application-badge"
      className={`h-5 px-1.5 text-[10px] font-medium ${className ?? ""}`}
    >
      {label}
    </Badge>
  );
}
