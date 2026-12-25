import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Star } from "lucide-react";
import {
  pelicanProductGalleryHasSwitcher,
  pelicanProductGalleryImages,
  type PelicanGallerySource,
} from "@/lib/pelicanProductGallery";

export function PelicanProductGallery({
  product,
  alt,
  fallbackLabel,
  gradient,
  featured,
  featuredLabel,
  translate,
}: {
  product: PelicanGallerySource;
  alt: string;
  fallbackLabel: string;
  gradient: string;
  featured?: boolean;
  featuredLabel: string;
  translate: (value: string) => string;
}) {
  const images = pelicanProductGalleryImages(product);
  const [activeIndex, setActiveIndex] = useState(0);
  useEffect(() => {
    setActiveIndex(0);
  }, [product.imageUrl, product.roomSceneImageUrl, product.category]);
  const active = images[Math.min(activeIndex, Math.max(images.length - 1, 0))] ?? null;
  const showSwitcher = pelicanProductGalleryHasSwitcher(product);

  return (
    <Card className="h-fit overflow-hidden self-start" data-testid="pelican-product-gallery">
      <div className="relative aspect-[4/3] w-full">
        {active ? (
          <img
            src={active.url}
            alt={alt}
            className="h-full w-full object-cover"
            fetchPriority="high"
            decoding="async"
            data-testid="pelican-product-gallery-image"
            data-gallery-kind={active.kind}
          />
        ) : (
          <div
            className="flex h-full w-full items-center justify-center"
            style={{ background: gradient }}
          >
            <span className="text-sm font-medium uppercase tracking-wide text-black/40">
              {fallbackLabel}
            </span>
          </div>
        )}
        {featured && (
          <Badge className="absolute left-3 top-3 gap-1 bg-[var(--color-gold)] text-[var(--color-navy)] hover:bg-[var(--color-gold)]">
            <Star className="h-3 w-3 fill-current" /> {featuredLabel}
          </Badge>
        )}
      </div>
      {showSwitcher && (
        <div
          className="flex gap-2 border-t border-border bg-muted/20 p-3"
          role="tablist"
          aria-label={translate("Product photos")}
          data-testid="pelican-product-gallery-switcher"
        >
          {images.map((image, index) => {
            const selected = index === activeIndex;
            return (
              <button
                key={`${image.kind}-${image.url}`}
                type="button"
                role="tab"
                aria-selected={selected}
                data-testid={`pelican-product-gallery-${image.kind}`}
                onClick={() => setActiveIndex(index)}
                className={`overflow-hidden rounded-md border text-left transition ${
                  selected ? "border-[var(--color-navy)] ring-2 ring-[var(--color-navy)]/20" : "border-border hover:border-foreground/30"
                }`}
              >
                <img src={image.url} alt="" className="h-16 w-20 object-cover" />
                <span className="block px-2 py-1 text-[11px] font-medium text-muted-foreground">
                  {translate(image.label)}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </Card>
  );
}
