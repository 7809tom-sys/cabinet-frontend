type SiteBrandLogoProps = {
  className?: string;
  imgClassName?: string;
  alt?: string;
};

const SRCSET_WEBP =
  "/logo-96.webp 110w, /logo-160.webp 183w, /logo-256.webp 293w, /logo-512.webp 586w";
const SRCSET_PNG =
  "/logo-96.png 110w, /logo-160.png 183w, /logo-256.png 293w, /logo-512.png 586w";

/** Main-site Old Guys Cabinetry badge. Affiliate storefronts keep their own logos. */
export function SiteBrandLogo({
  className,
  imgClassName = "h-12 w-auto object-contain sm:h-14",
  alt = "Old Guys Cabinetry",
}: SiteBrandLogoProps) {
  return (
    <picture className={className}>
      <source
        type="image/webp"
        srcSet={SRCSET_WEBP}
        sizes="(max-width: 640px) 80px, 112px"
      />
      <img
        src="/logo-160.png"
        srcSet={SRCSET_PNG}
        sizes="(max-width: 640px) 80px, 112px"
        alt={alt}
        width={183}
        height={160}
        className={imgClassName}
        decoding="async"
      />
    </picture>
  );
}
