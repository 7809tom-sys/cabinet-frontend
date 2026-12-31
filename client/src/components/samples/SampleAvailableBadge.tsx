import { Badge } from "@/components/ui/badge";
import { useAdminCopy } from "@/hooks/useAdminCopy";


/** Back-office only. Sample prices stay off this badge. */
export function SampleAvailableBadge() {
  const { tx } = useAdminCopy();
  return <Badge variant="secondary">{tx("Sample available")}</Badge>;
}
