import { Link } from "wouter";
import { Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";

/**
 * The customer-facing entry. It renders only when the server says this viewer
 * can see Flip My Kitchen; the switch is Off by default, and Test is limited to
 * the owner and owner-added testers by login.
 */
export function FlipKitchenHeroEntry() {
  const { data } = trpc.flipMyKitchen.access.useQuery(undefined, {
    refetchOnWindowFocus: true,
    staleTime: 0,
  });
  if (!data?.canUseFeature) return null;
  return (
    <Link href="/flip-my-kitchen" data-testid="flip-kitchen-entry">
      <Button
        size="lg"
        variant="outline"
        className="border-white/80 bg-white/5 text-white gap-2 hover:border-white hover:bg-white/15"
      >
        <Camera className="h-4 w-4" />
        Flip My Kitchen
      </Button>
    </Link>
  );
}
