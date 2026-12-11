import { Link } from "wouter";
import { useLanguage } from "@/contexts/LanguageContext";
import { useZhCopy } from "@/hooks/useZhCopy";
import { Phone, Mail, MapPin } from "lucide-react";
import { GoogleReviewLink } from "@/components/GoogleReviewLink";
import { GOOGLE_REVIEW_URL } from "@/lib/googleReviewLink";

export function SiteFooter() {
  const { t } = useLanguage();
  const { copy: z } = useZhCopy();
  return (
    <footer className="bg-[var(--color-navy)] text-white/70">
      <div className="container py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-10">
          {/* Brand + Contact */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <div className="flex h-7 w-7 items-center justify-center rounded bg-[var(--color-gold)] text-[var(--color-navy)] font-bold text-xs">
                CD
              </div>
              <span className="font-serif text-lg font-bold text-white">
                Cabinet<span className="text-[var(--color-gold)]">Dealz</span>
              </span>
            </div>
            <p className="text-sm leading-relaxed mb-4">
              {t("home_footer_blurb")}
            </p>
            <ul className="space-y-2 text-sm">
              <li className="flex items-start gap-2">
                <MapPin className="h-4 w-4 mt-0.5 shrink-0 text-[var(--color-gold)]" />
                <span>{z("470 N Tamiami Trail")}<br />{z("Osprey, FL 34229")}</span>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4 shrink-0 text-[var(--color-gold)]" />
                <a href="tel:+19418993288" className="hover:text-white transition-colors">
                  (941) 899-3288
                </a>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="h-4 w-4 shrink-0 text-[var(--color-gold)]" />
                <a href="mailto:sales@cabinetdealz.com" className="hover:text-white transition-colors">
                  sales@cabinetdealz.com
                </a>
              </li>
              {GOOGLE_REVIEW_URL ? (
              <li>
                <GoogleReviewLink className="hover:text-white transition-colors" />
              </li>
              ) : null}
            </ul>
          </div>

          {/* Tools */}
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-white/60 mb-3">{t("home_footer_col_tools")}</div>
            <ul className="space-y-2 text-sm">
              {[
                { label: t("nav_all_cabinets"), href: "/catalog" },
                { label: t("nav_shop_by_style"), href: "/styles" },
                { label: z("Cabinet Education"), href: "/styles#profile-guide" },
                { label: z("Kitchen Planning Guide"), href: "/kitchen-planning" },
                { label: z("Kitchen Design FAQ"), href: "/faq" },
                { label: t("nav_design_tool"), href: "/design" },
                { label: t("nav_build_an_order"), href: "/bulk-order" },
                { label: t("nav_photo_to_cart"), href: "/photo-to-cart" },
                { label: z("Fixture Photo Match"), href: "/fixture-photo" },
                { label: z("Surfaces & Fixtures"), href: "/surfaces" },
                { label: z("Plumber's Choice"), href: "/plumbers-choice" },
                { label: z("StoneCreek"), href: "/stonecreek" },
              ].map((item) => (
                <li key={item.label}>
                  <Link href={item.href} className="hover:text-white transition-colors">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Portals */}
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-white/60 mb-3">{t("home_footer_col_portals")}</div>
            <ul className="space-y-2 text-sm">
              {[
                { label: t("nav_supplier_portal"), href: "/distributor" },
                { label: t("nav_become_vendor"), href: "/become-a-vendor" },
                { label: t("home_aud_affiliates_cta"), href: "/affiliate" },
                { label: z("Subscription Plans"), href: "/plans" },
                { label: t("nav_admin"), href: "/admin" },
                { label: z("About CabinetDealz"), href: "/about" },
                { label: z("Contact Us"), href: "/contact" },
              ].map((item) => (
                <li key={item.label}>
                  <Link href={item.href} className="hover:text-white transition-colors">
                    {item.label}
                  </Link>
                </li>
              ))}
              <li>
                <a href="/careers" className="hover:text-white transition-colors">{z("Career opportunities")}</a>
              </li>
            </ul>
          </div>

          {/* Legal */}
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-white/60 mb-3">{z("Legal")}</div>
            <ul className="space-y-2 text-sm">
              {[
                { label: z("Shipping Policy"), href: "/shipping-policy" },
                { label: z("Return Policy"), href: "/return-policy" },
                { label: z("Privacy Policy"), href: "/privacy-policy" },
                { label: z("Terms & Conditions"), href: "/terms" },
                { label: z("Warranty"), href: "/warranty" },
                { label: z("Affiliate Agreement"), href: "/affiliate-agreement" },
                { label: z("Sales Rep Agreement"), href: "/sales-rep-agreement" },
              ].map((item) => (
                <li key={item.label}>
                  <Link href={item.href} className="hover:text-white transition-colors">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="border-t border-white/10 pt-6 flex flex-col md:flex-row items-center justify-between gap-3 text-xs text-white/60">
          <span>&copy; {new Date().getFullYear()} CabinetDealz. {t("footer_rights")}</span>
          <span>{t("home_footer_members_only")}</span>
        </div>
      </div>
    </footer>
  );
}
