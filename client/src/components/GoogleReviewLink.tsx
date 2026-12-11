import { GOOGLE_REVIEW_URL } from "@/lib/googleReviewLink";
import { useZhCopy } from "@/hooks/useZhCopy";

export function GoogleReviewLink({
  className,
  href = GOOGLE_REVIEW_URL,
}: {
  className?: string;
  href?: string;
}) {
  const { copy: z } = useZhCopy();
  const url = href.trim();
  if (!url) return null;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
      data-testid="google-review-link"
    >
      {z("Review us on Google")}
    </a>
  );
}
