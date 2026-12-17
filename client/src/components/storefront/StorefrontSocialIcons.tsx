import { Facebook, Instagram, Link2, Linkedin, Twitter, Youtube } from "lucide-react";
import type { PublicAffiliateSocialLink, AffiliateSocialPlatform } from "@shared/affiliateSocialLinks";
import { SOCIAL_BRAND_PATHS } from "@/components/storefront/socialBrandMarks";

function BrandMark({ platform }: { platform: keyof typeof SOCIAL_BRAND_PATHS }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <path fill="currentColor" d={SOCIAL_BRAND_PATHS[platform]} />
    </svg>
  );
}

function Glyph({ platform }: { platform: AffiliateSocialPlatform }) {
  const className = "h-5 w-5";
  if (platform === "facebook") return <Facebook className={className} aria-hidden="true" />;
  if (platform === "instagram") return <Instagram className={className} aria-hidden="true" />;
  if (platform === "youtube") return <Youtube className={className} aria-hidden="true" />;
  if (platform === "linkedin") return <Linkedin className={className} aria-hidden="true" />;
  if (platform === "x") return <Twitter className={className} aria-hidden="true" />;
  if (platform === "tiktok") return <BrandMark platform="tiktok" />;
  if (platform === "pinterest") return <BrandMark platform="pinterest" />;
  if (platform === "houzz") return <BrandMark platform="houzz" />;
  if (platform === "google_business") return <BrandMark platform="google_business" />;
  if (platform === "yelp") return <BrandMark platform="yelp" />;
  if (platform === "nextdoor") return <BrandMark platform="nextdoor" />;
  return <Link2 className={className} aria-hidden="true" />;
}

function isPublicIconLink(url: string | null | undefined): url is string {
  const trimmed = url?.trim() ?? "";
  if (!trimmed) return false;
  try {
    return new URL(trimmed).protocol === "https:";
  } catch {
    return false;
  }
}

export function StorefrontSocialIcons({
  links,
  className = "",
  iconClassName = "",
}: {
  links: PublicAffiliateSocialLink[];
  className?: string;
  iconClassName?: string;
}) {
  const visible = links.filter((link) => isPublicIconLink(link.url));
  if (!visible.length) return null;
  return (
    <div className={`flex flex-wrap items-center gap-3 ${className}`} data-testid="storefront-social-icons">
      {visible.map((link) => (
        <a
          key={`${link.platform}-${link.url}`}
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${link.label} (opens in a new tab)`}
          title={link.label}
          className={iconClassName}
        >
          <Glyph platform={link.platform} />
        </a>
      ))}
    </div>
  );
}
