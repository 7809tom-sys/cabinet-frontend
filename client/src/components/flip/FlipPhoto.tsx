import { ImageOff } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import { trpc } from "@/lib/trpc";

/**
 * A wall photo is never exposed as a public URL. This component asks for a
 * short-lived signed URL after the server has checked the project owner.
 */
export function FlipPhoto({
  photoId,
  alt,
  className = "",
}: {
  photoId: number;
  alt: string;
  className?: string;
}) {
  const query = trpc.flipMyKitchen.projects.photoUrl.useQuery(
    { photoId },
    { staleTime: 10 * 60 * 1000, retry: false },
  );
  if (query.isLoading) {
    return (
      <div className={`flex items-center justify-center bg-muted ${className}`}>
        <Spinner className="h-5 w-5" />
      </div>
    );
  }
  if (query.error || !query.data?.url) {
    return (
      <div className={`flex flex-col items-center justify-center gap-1 bg-muted text-muted-foreground ${className}`}>
        <ImageOff className="h-5 w-5" />
        <span className="text-[10px]">Photo unavailable</span>
      </div>
    );
  }
  return <img src={query.data.url} alt={alt} className={className} />;
}
