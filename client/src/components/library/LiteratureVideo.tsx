import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { literatureOpenMessage } from "@/lib/literatureVideo";
import { useAdminCopy } from "@/hooks/useAdminCopy";


/** One automatic refresh, then a second if that link also fails to play. */
const REFRESH_LIMIT = 2;

/**
 * Plays one signed literature MP4.
 *
 * `crossOrigin` stays unset. Setting it forces a CORS media request, and the
 * signed storage host does not need that for `<video src>`. The link lasts
 * about 60 minutes; a playback or seek error fetches a new one and replaces src.
 */
export function LiteratureVideo({
  src,
  title,
  onRefresh,
}: {
  src: string;
  title: string;
  onRefresh: () => Promise<string>;
}) {
  const { tx } = useAdminCopy();
  const [url, setUrl] = useState(src);
  const [failure, setFailure] = useState<string | null>(null);
  const urlRef = useRef(src);
  const attempts = useRef(0);
  const refreshing = useRef(false);
  const refreshRef = useRef(onRefresh);
  const activeRef = useRef(true);

  useEffect(() => {
    refreshRef.current = onRefresh;
  }, [onRefresh]);

  useEffect(() => {
    activeRef.current = true;
    return () => {
      activeRef.current = false;
    };
  }, []);

  useEffect(() => {
    urlRef.current = src;
    setUrl(src);
    attempts.current = 0;
    setFailure(null);
  }, [src]);

  async function recover() {
    if (refreshing.current) return;
    if (attempts.current >= REFRESH_LIMIT) {
      setFailure((current) => current ?? "This video could not be played. Try again.");
      return;
    }
    refreshing.current = true;
    attempts.current += 1;
    try {
      const next = await refreshRef.current();
      if (!activeRef.current) return;
      if (next && next !== urlRef.current) {
        urlRef.current = next;
        setUrl(next);
        setFailure(null);
        return;
      }
      const message = "This video could not be played. Try again.";
      setFailure(message);
      toast.error(message);
    } catch (error) {
      if (!activeRef.current) return;
      const message = literatureOpenMessage(error, "This video could not be played. Try again.");
      setFailure(message);
      toast.error(message);
    } finally {
      refreshing.current = false;
    }
  }

  return (
    <div className="w-full max-w-full space-y-2">
      <div className="w-full max-w-full overflow-hidden rounded-md bg-black">
        <video
          key={url}
          className="aspect-video h-auto w-full max-w-full"
          src={url}
          controls
          playsInline
          preload="metadata"
          onError={() => {
            void recover();
          }}
          aria-label={title}
          data-testid="literature-video"
        />
      </div>
      {failure ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between" role="alert">
          <p className="text-sm text-destructive">{failure}</p>
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full sm:w-auto"
            onClick={() => {
              attempts.current = 0;
              setFailure(null);
              void recover();
            }}
          >
            {tx("Try again")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
