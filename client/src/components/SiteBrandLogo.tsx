type SiteBrandLogoProps = {
  className?: string;
  imgClassName?: string;
  alt?: string;
};

const SRCSET_WEBP = "/logo-256.webp 293w, /logo-512.webp 586w, /logo.webp 971w";
const SRCSET_PNG = "/logo-256.png 293w, /logo-512.png 586w, /logo.png 971w";

/** Main-site Old Guys Cabinetry badge. Affiliate storefronts keep their own logos. */
export function SiteBrandLogo({
  className,
  imgClassName = "h-20 w-auto object-contain sm:h-28",
  alt = "Old Guys Cabinetry",
}: SiteBrandLogoProps) {
  return (
    <picture className={className}>
      <source
        type="image/webp"
        srcSet={SRCSET_WEBP}
        sizes="(max-width: 1279px) 96px, 180px"
      />
      <img
        src="/logo-512.png"
        srcSet={SRCSET_PNG}
        sizes="(max-width: 1279px) 96px, 180px"
        alt={alt}
        width={586}
        height={512}
        className={imgClassName}
        decoding="async"
      />
    </picture>
  );
}
