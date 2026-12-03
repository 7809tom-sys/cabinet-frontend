import { pelicanAdminMarkupLine } from "@/lib/pelicanAdminMarkup";

/** Read-only admin markup. Rendered beside the description, never stored in it. */
export function PelicanAdminMarkupNote({
  product,
}: {
  product: {
    markupBps?: number | null;
    yourCost?: string | number | null;
    listPrice?: string | number | null;
    sellPrice?: number | null;
  };
}) {
  const line = pelicanAdminMarkupLine(product);
  if (!line) return null;
  return (
    <p data-testid="pelican-admin-markup" className="text-sm font-medium text-muted-foreground">
      {line}
    </p>
  );
}
