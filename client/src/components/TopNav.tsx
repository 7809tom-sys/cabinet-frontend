import { useEffect, useState } from "react";
import * as React from "react";
import { Link, useLocation, useSearch } from "wouter";
import { Menu, X, ShoppingCart, ChevronDown, Languages, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/_core/hooks/useAuth";
import { canUseMultiUnitBuilder } from "@shared/multiUnitBuilder";
import { useCart } from "@/contexts/CartContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { useZhCopy } from "@/hooks/useZhCopy";
import type { SiteStringKey } from "@/lib/i18n/site";
import { ChatTrigger } from "@/components/ChatWidget";
import { trpc } from "@/lib/trpc";
import { useIsMobile } from "@/hooks/useMobile";
import { useDesignerImmersive, useTabletWorkspace } from "@/hooks/useTabletWorkspace";
import { useDesignerCanvasOnly } from "@/hooks/useDesignerCanvasOnly";
import { useActiveDesigner } from "@/hooks/useActiveDesigner";
import { resolveActiveDesigner } from "@/lib/activeDesigner";
import {
  designerMobileCartCount,
  requestDesignerMobileCartOpen,
  subscribeDesignerMobileCartCount,
} from "@/lib/designerMobileCartBridge";
import { affiliateStorefrontPath } from "@/lib/affiliateStorefrontUrl";
import { affiliateSlugForStoreScope, resolveStoreScope } from "@/lib/affiliateContext";
import { DesignerHelperNotice } from "@/components/design/DesignerHelperNotice";
import { SiteBrandLogo } from "@/components/SiteBrandLogo";
import { toast } from "sonner";
import "./TopNav.css";

type NavLink = { key: SiteStringKey; href: string };

// Primary links shown inline on desktop
const PRIMARY_LINKS: NavLink[] = [
  { key: "nav_kitchen_packages", href: "/kitchens" },
  { key: "nav_shop_by_style", href: "/styles" },
  { key: "nav_all_cabinets", href: "/catalog" },
  { key: "nav_countertops", href: "/countertops" },
  { key: "nav_surfaces", href: "/surfaces" },
  { key: "nav_stonecreek", href: "/stonecreek" },
  { key: "nav_plumbers_choice", href: "/plumbers-choice" },
  { key: "nav_design_tool", href: "/design" },
];

// Secondary links folded into the "More" dropdown on desktop
const MORE_LINKS: NavLink[] = [
  { key: "nav_closet_studio", href: "/closet" },
  { key: "nav_kitchen_planning", href: "/kitchen-planning" },
  { key: "nav_faq", href: "/faq" },
  { key: "nav_build_an_order", href: "/order/new" },
  { key: "nav_multi_unit_builder", href: "/multi-unit-builder" },
  { key: "nav_photo_to_cart", href: "/photo-to-cart" },
  { key: "nav_fixture_photo", href: "/fixture-photo" },
  { key: "nav_price_shop", href: "/price-shop" },
  { key: "nav_pro_network", href: "/pro-network" },
  { key: "nav_become_vendor", href: "/become-a-vendor" },
  { key: "nav_contractor", href: "/contractor" },
];

const PORTAL_LINKS: NavLink[] = [
  { key: "nav_supplier_portal", href: "/distributor" },
  { key: "nav_dealer_portal", href: "/portal/dealer" },
  { key: "nav_affiliate_portal", href: "/affiliate" },
];

// All links flattened for the mobile menu
const ALL_LINKS: NavLink[] = [...PRIMARY_LINKS, ...MORE_LINKS];

/** Compact EN | ES | 中文 selector reused on desktop + mobile. */
function LangToggle({ className = "" }: { className?: string }) {
  const { lang, setLang, t } = useLanguage();
  const labels = lang === "zh"
    ? { en: "英", es: "西", zh: "中" }
    : { en: "EN", es: "ES", zh: "中文" };
  const langs: { code: "en" | "es" | "zh"; label: string }[] = [
    { code: "en", label: labels.en },
    { code: "es", label: labels.es },
    { code: "zh", label: labels.zh },
  ];
  return (
    <div
      className={`flex items-center gap-0.5 rounded-md border border-border px-1.5 py-1 text-xs font-semibold ${className}`}
      aria-label={t("lang_toggle_aria")}
    >
      <Languages className="h-3.5 w-3.5 text-muted-foreground mr-0.5" />
      {langs.map((l, i) => (
        <span key={l.code} className="flex items-center">
          {i > 0 && <span className="text-muted-foreground/40 mx-0.5">|</span>}
          <button
            type="button"
            onClick={() => setLang(l.code)}
            className={`px-1 transition-colors ${
              lang === l.code ? "text-primary" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {l.label}
          </button>
        </span>
      ))}
    </div>
  );
}

export function TopNav() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [location] = useLocation();
  const search = useSearch();
  const { user, logout } = useAuth();
  const { count: cartCount } = useCart();
  const { t } = useLanguage();
  const { copy: z } = useZhCopy();
  const isDesignerMobile = useIsMobile(1024) && location.startsWith("/design");
  // Tablet full-screen design mode: the header collapses to a small logo button
  // so the kitchen gets the whole screen. Tapping the logo brings the header back.
  const tabletTier = useTabletWorkspace();
  const isDesignerTablet = tabletTier.tablet && !isDesignerMobile && location.startsWith("/design");
  const [immersive, setImmersive] = useDesignerImmersive();
  // Canvas-only mode from the 3D viewer hides this header entirely on the
  // Designer route. The flag comes from the Designer through a custom event,
  // because the header is rendered above it in the tree.
  const [designerCanvasOnly] = useDesignerCanvasOnly();
  const publishedDesigner = useActiveDesigner();
  const activeDesigner = resolveActiveDesigner(location.split("?")[0] || location, search, publishedDesigner);
  const [designCartCount, setDesignCartCount] = useState(designerMobileCartCount);

  useEffect(() => {
    if (!isDesignerMobile) return;
    return subscribeDesignerMobileCartCount(setDesignCartCount);
  }, [isDesignerMobile]);

  const visibleCartCount = isDesignerMobile ? designCartCount : cartCount;

  const handleLogout = async () => {
    try {
      await logout();
      // Saved Designer drafts and customer cart data stay available for the next sign-in.
      setMobileOpen(false);
      toast.success(t("acc_signed_out"));
      if (location !== "/") window.location.assign("/");
    } catch {
      toast.error(t("acc_signout_err"));
    }
  };

  // Which affiliate console, if any, to offer in the header.
  //
  // `affiliates.myReferrals` answers only for a signed-in AFFILIATE. An admin is
  // deliberately refused it — `AffiliateDashboard` disables the same query for
  // admins and reads `adminReferrals` instead — so for an admin the request errors,
  // `data` stays undefined, and `isAffiliate` was always false. An admin who owns or
  // administers a store therefore lost the Affiliate button from the header while
  // keeping Admin, My Account and Sign out, which is exactly what was reported.
  //
  // Admins are routed to `adminSwitcherList`, the documented admin path, so an
  // admin with at least one store still gets the button. A partner keeps using
  // `myReferrals`, and a plain shopper gets neither.
  const isAdminUser = user?.role === "admin" || user?.role === "designer";
  const canUseMultiUnit = canUseMultiUnitBuilder(user?.role);
  const visibleMoreLinks = canUseMultiUnit
    ? MORE_LINKS
    : MORE_LINKS.filter((link) => link.href !== "/multi-unit-builder");
  const visibleAllLinks = canUseMultiUnit
    ? ALL_LINKS
    : ALL_LINKS.filter((link) => link.href !== "/multi-unit-builder");
  // The generated AppRouter in this checkout does not carry these two affiliate
  // procedures, so they are read through a typed shim — the same approach
  // `lib/crmFormLetterContext` already uses for `myReferrals`. Both are read-only
  // lookups the rest of the CMS makes.
  const headerTrpc = trpc as unknown as {
    affiliates: {
      myReferrals: { useQuery: (input: undefined, options: { enabled: boolean; retry: boolean }) => { data?: { affiliate?: { id: number } | null } | null } };
      adminSwitcherList: { useQuery: (input: undefined, options: { enabled: boolean; retry: boolean; staleTime: number }) => { data?: readonly unknown[] | null } };
    };
  };
  const { data: myAffiliateData } = headerTrpc.affiliates.myReferrals.useQuery(undefined, {
    enabled: !!user && !isAdminUser,
    retry: false,
  });
  const { data: adminAffiliateStores } = headerTrpc.affiliates.adminSwitcherList.useQuery(undefined, {
    enabled: !!user && isAdminUser,
    retry: false,
    staleTime: 60_000,
  });
  const isAffiliate = isAdminUser
    ? (adminAffiliateStores?.length ?? 0) > 0
    : !!myAffiliateData?.affiliate;

  // Referral branding remains explicit. Store identity otherwise comes only
  // from the current URL/host, never from a previous cart's localStorage.
  const refCode = new URLSearchParams(search).get("ref") ?? "";
  const storeSlug = affiliateSlugForStoreScope(resolveStoreScope({
    pathname: location.split("?")[0],
    search,
    hostname: typeof window !== "undefined" ? window.location.hostname : "",
  }));
  
  // Query affiliate by referral code OR by slug (for storefront pages)
  const { data: affiliateBrand } = trpc.affiliates.byCode.useQuery(
    { code: refCode },
    { enabled: !!refCode, staleTime: 5 * 60 * 1000 }
  );
  const { data: affiliateBySlug } = trpc.affiliates.bySlug.useQuery(
    { slug: storeSlug || "" },
    { enabled: !refCode && !!storeSlug, staleTime: 5 * 60 * 1000 }
  );
  
  // Use whichever affiliate data is available
  const currentAffiliate = affiliateBrand || affiliateBySlug;

  const isActive = (href: string) => location.startsWith(href);
  const designerSlotActive = Boolean(activeDesigner);
  const designerSlotHref = activeDesigner?.href ?? "/design";
  const designerSlotLabel = activeDesigner ? t(activeDesigner.labelKey) : t("nav_design_tool");
  const moreActive = [...visibleMoreLinks, ...PORTAL_LINKS].some((l) => {
    if (activeDesigner && (l.href === "/closet" || l.href === "/multi-unit-builder")) return false;
    return isActive(l.href);
  });

  // On affiliate pages, hide internal portals (Supplier Portal, Dealer Portal)
  const visiblePortalLinks = currentAffiliate
    ? PORTAL_LINKS.filter((l) => l.href === "/affiliate")
    : PORTAL_LINKS;

  if (isDesignerTablet && immersive) {
    return (
      <div data-testid="designer-immersive-header" className="pointer-events-none fixed left-2 top-2 z-40">
        <button
          type="button"
          data-testid="designer-immersive-restore"
          onClick={() => setImmersive(false)}
          aria-label={z("Show site menu")}
          title={z("Show site menu")}
          className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-lg bg-[var(--color-navy)] shadow-md active:scale-95"
        >
          <img src="/logo-96.png" alt="" className="h-9 w-9 object-contain" />
        </button>
      </div>
    );
  }
  return (
    <header data-site-header data-designer-route={location.startsWith("/design") ? "true" : undefined} data-canvas-only-hidden={designerCanvasOnly && location.startsWith("/design") ? "true" : undefined} className={`sticky top-0 z-50 w-full border-b border-border/40 bg-background/95 backdrop-blur-sm supports-[backdrop-filter]:bg-background/80 ${designerCanvasOnly && location.startsWith("/design") ? "hidden" : ""}`}>
      <div data-testid="site-toolbar-row" className="container flex min-h-[6.25rem] items-center justify-between gap-2 py-2">
        {/* Logo — show affiliate branding when on affiliate storefront or ?ref= present */}
        {currentAffiliate ? (
          <a
            href={affiliateStorefrontPath(currentAffiliate.slug)}
            className="site-toolbar-brand flex items-center gap-2 shrink-0 max-w-[200px]"
          >
            {currentAffiliate.logoUrl ? (
              <img
                src={currentAffiliate.logoUrl}
                alt={currentAffiliate.storeName}
                className="h-8 w-auto max-w-[140px] object-contain"
              />
            ) : (
              <>
                <div className="flex h-8 w-8 items-center justify-center rounded bg-[var(--color-navy)] text-white font-bold text-sm shrink-0">
                  {currentAffiliate.storeName.slice(0, 1).toUpperCase()}
                </div>
                <span className="font-serif text-lg font-bold text-[var(--color-navy)] dark:text-foreground truncate">
                  {currentAffiliate.storeName}
                </span>
              </>
            )}
          </a>
        ) : (
          <Link href="/" data-testid="site-toolbar-logo" className="site-toolbar-brand flex items-center shrink-0" aria-label="Old Guys Cabinetry home">
            <SiteBrandLogo imgClassName="h-20 w-auto object-contain xl:h-[9.75rem]" />
          </Link>
        )}

        {/* Chat trigger — right after logo, out of the way */}
        <div className="site-toolbar-chat hidden 2xl:block">
          <ChatTrigger />
        </div>

        {activeDesigner && (
          <Link
            href={designerSlotHref}
            data-testid="site-toolbar-active-designer"
            className="xl:hidden max-w-[9.5rem] truncate rounded-md bg-primary/10 px-2 py-1 text-xs font-semibold text-primary"
          >
            {designerSlotLabel}
          </Link>
        )}

        {/* Desktop nav */}
        <nav data-testid="site-toolbar-navigation" className="hidden xl:flex items-center gap-0" aria-label={z("Shopping navigation")}>
          {PRIMARY_LINKS.map((link) => {
            const designerLink = link.href === "/design";
            const href = designerLink ? designerSlotHref : link.href;
            const label = designerLink ? designerSlotLabel : t(link.key);
            const active = designerLink ? designerSlotActive || isActive(link.href) : isActive(link.href);
            return (
            <Link
              key={link.href}
              href={href}
              data-testid={designerLink ? "site-toolbar-designer-link" : undefined}
              className={`px-1 py-2 2xl:px-2.5 rounded-md xl:text-[13px] 2xl:text-sm font-medium whitespace-nowrap transition-colors duration-150 ${
                active
                  ? "bg-primary/10 text-primary"
                  : "text-foreground/70 hover:text-foreground hover:bg-muted"
              }`}
            >
              {label}
            </Link>
            );
          })}
          <Link
            href="/hardware"
            className={`px-1 py-2 2xl:px-2.5 rounded-md xl:text-[13px] 2xl:text-sm font-medium whitespace-nowrap transition-colors duration-150 ${
              isActive("/hardware")
                ? "bg-primary/10 text-primary"
                : "text-foreground/70 hover:text-foreground hover:bg-muted"
            }`}
          >
            {z("Hardware")}
          </Link>

          {/* More dropdown (secondary links + portals) */}
          <div className="relative">
            <button
              onClick={() => setMoreOpen(!moreOpen)}
              className={`flex items-center gap-1 px-1 py-2 2xl:px-2.5 rounded-md xl:text-[13px] 2xl:text-sm font-medium whitespace-nowrap transition-colors duration-150 ${
                moreActive
                  ? "bg-primary/10 text-primary"
                  : "text-foreground/70 hover:text-foreground hover:bg-muted"
              }`}
            >
              {t("nav_more")}
              <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-150 ${moreOpen ? "rotate-180" : ""}`} />
            </button>
            {moreOpen && (
              <div
                className="absolute right-0 top-full mt-1 w-52 max-h-[calc(100vh-5rem)] overflow-y-auto rounded-lg border border-border bg-popover shadow-lg py-1 fade-in"
                onMouseLeave={() => setMoreOpen(false)}
              >
                {visibleMoreLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setMoreOpen(false)}
                    className={`block px-4 py-2 text-sm transition-colors ${
                      isActive(link.href) && !(activeDesigner && (link.href === "/closet" || link.href === "/multi-unit-builder"))
                        ? "bg-primary/10 text-primary"
                        : "text-popover-foreground hover:bg-muted"
                    }`}
                  >
                    {t(link.key)}
                  </Link>
                ))}
                <div className="my-1 border-t border-border" />
                <div className="px-4 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  {t("home_footer_col_portals")}
                </div>
                {visiblePortalLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setMoreOpen(false)}
                    className={`block px-4 py-2 text-sm transition-colors ${
                      isActive(link.href)
                        ? "bg-primary/10 text-primary"
                        : "text-popover-foreground hover:bg-muted"
                    }`}
                  >
                    {t(link.key)}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </nav>

        {/* Right side actions */}
        <div data-testid="site-toolbar-actions" className="flex items-center gap-1 shrink-0">
          <DesignerHelperNotice />
          {isDesignerTablet && (
            <Button variant="ghost" size="sm" data-testid="designer-immersive-hide" className="h-11 px-3 text-xs font-semibold" onClick={() => setImmersive(true)} aria-label={z("Hide site menu for full-screen design")}>
              {z("Full screen")}
            </Button>
          )}
          {/* Language toggle (desktop) */}
          <LangToggle className="hidden sm:flex" />

          {isDesignerMobile ? (
            <Button
              variant="ghost"
              size="icon"
              className="relative"
              aria-label={z("Open Designer cart")}
              onClick={() => {
                if (!requestDesignerMobileCartOpen()) window.location.assign("/cart");
              }}
            >
              <ShoppingCart className="h-5 w-5" />
              {visibleCartCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-none text-primary-foreground">
                  {visibleCartCount > 99 ? "99+" : visibleCartCount}
                </span>
              )}
            </Button>
          ) : (
            <Button variant="ghost" size="icon" asChild className="relative">
              <Link href="/cart" aria-label={t("nav_cart")}>
                <ShoppingCart className="h-5 w-5" />
                {visibleCartCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-none text-primary-foreground">
                    {visibleCartCount > 99 ? "99+" : visibleCartCount}
                  </span>
                )}
              </Link>
            </Button>
          )}

          {user ? (
            <div data-testid="site-toolbar-account-actions" className="hidden xl:flex items-center gap-2">
              <span
                data-testid="site-toolbar-account-name"
                className="hidden xl:inline text-xs text-muted-foreground max-w-[96px] truncate"
                title={user.name || user.email || undefined}
              >{user.name || user.email}</span>
              {(user.role === "admin" || user.role === "designer") && (
                <Link href="/admin">
                  <Button
                    size="sm"
                    className="bg-[var(--color-gold)] text-[var(--color-navy)] hover:bg-[var(--color-gold)]/90"
                  >
                    {user.role === "designer" ? t("nav_crm") : t("nav_admin")}
                  </Button>
                </Link>
              )}
              {(user.role === "designer" || user.role === "sales_rep") && (
                <Link href="/admin?tab=sales-forecast">
                  <Button size="sm" variant="outline">{z("Sales Forecast")}</Button>
                </Link>
              )}
              {isAffiliate && (
                <Link href="/affiliate">
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-[var(--color-gold)] text-[var(--color-gold)] hover:bg-[var(--color-gold)]/10"
                    title={z("Manage this affiliate storefront")}
                  >
                    {z("Affiliate Portal")}
                  </Button>
                </Link>
              )}
              {user.role === "contractor" && (
                <Link href="/contractor">
                  <Button
                    size="sm"
                    className="bg-[var(--color-gold)] text-[var(--color-navy)] hover:bg-[var(--color-gold)]/90"
                  >
                    {t("nav_contractor_crm")}
                  </Button>
                </Link>
              )}
              <Link href="/account">
                <Button variant="outline" size="sm" title={z("Manage your personal sign-in and profile")}>{z("My Account")}</Button>
              </Link>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleLogout}
                title={z("Sign out")}
                aria-label={z("Sign out")}
                className="text-muted-foreground hover:text-destructive"
              >
                <LogOut className="mr-1.5 h-4 w-4" aria-hidden="true" />
                {z("Sign out")}
              </Button>
            </div>
          ) : (
            <Link href="/signin" className="hidden xl:flex">
              <Button
                size="sm"
                className="bg-[var(--color-navy)] text-white hover:bg-[var(--color-navy)]/90"
              >
                {t("nav_sign_in")}
              </Button>
            </Link>
          )}

          {/* Mobile menu toggle */}
          <Button
            variant="ghost"
            size="icon"
            className="xl:hidden"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label={z("Toggle menu")}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {/* Mobile nav */}
      {mobileOpen && (
        <div className="xl:hidden border-t border-border bg-background slide-up">
          <nav className="container py-4 flex flex-col gap-1">
            {visibleAllLinks.map((link) => {
              const designerLink = link.href === "/design";
              const href = designerLink ? designerSlotHref : link.href;
              const label = designerLink ? designerSlotLabel : t(link.key);
              const active = designerLink
                ? designerSlotActive || isActive(link.href)
                : isActive(link.href) && !(activeDesigner && (link.href === "/closet" || link.href === "/multi-unit-builder"));
              return (
              <Link
                key={link.href}
                href={href}
                onClick={() => setMobileOpen(false)}
                className={`px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${
                  active
                    ? "bg-primary/10 text-primary"
                    : "text-foreground/70 hover:text-foreground hover:bg-muted"
                }`}
              >
                {label}
              </Link>
              );
            })}
            <Link
              href="/hardware"
              onClick={() => setMobileOpen(false)}
              className={`px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${
                isActive("/hardware")
                  ? "bg-primary/10 text-primary"
                  : "text-foreground/70 hover:text-foreground hover:bg-muted"
              }`}
            >
              {z("Hardware")}
            </Link>
            <div className="border-t border-border my-2" />
            {visiblePortalLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="px-3 py-2.5 rounded-md text-sm font-medium text-foreground/70 hover:text-foreground hover:bg-muted transition-colors"
              >
                {t(link.key)}
              </Link>
            ))}
            <div className="border-t border-border my-2" />
            {/* Language toggle (mobile) */}
            <div className="px-3 pb-1">
              <LangToggle className="w-full justify-center" />
            </div>
            {(user?.role === "admin" || user?.role === "designer") && (
              <Link href="/admin" onClick={() => setMobileOpen(false)} className="px-3">
                <Button className="w-full bg-[var(--color-gold)] text-[var(--color-navy)] hover:bg-[var(--color-gold)]/90">
                  {user?.role === "designer" ? t("nav_crm") : t("nav_admin")}
                </Button>
              </Link>
            )}
            {(user?.role === "designer" || user?.role === "sales_rep") && (
              <Link href="/admin?tab=sales-forecast" onClick={() => setMobileOpen(false)} className="px-3">
                <Button variant="outline" className="w-full">{z("Sales Forecast")}</Button>
              </Link>
            )}
            {isAffiliate && (
              <Link href="/affiliate" onClick={() => setMobileOpen(false)} className="px-3">
                <Button variant="outline" className="w-full border-[var(--color-gold)] text-[var(--color-gold)]">
                  {/*
                    This is the affiliate's own storefront console, and the desktop
                    header calls it "Affiliate Portal". It was labelled
                    "Administration" here, which is why the owner could not find an
                    Affiliate button on a narrow window: the control existed, but
                    nothing on screen said Affiliate.
                  */}
                  {z("Affiliate Portal")}
                </Button>
              </Link>
            )}
            {user?.role === "contractor" && (
              <Link href="/contractor" onClick={() => setMobileOpen(false)} className="px-3">
                <Button className="w-full bg-[var(--color-gold)] text-[var(--color-navy)] hover:bg-[var(--color-gold)]/90">
                  {t("nav_contractor_crm")}
                </Button>
              </Link>
            )}
            {user && (
              <Link href="/account" onClick={() => setMobileOpen(false)} className="px-3">
                <Button variant="outline" className="w-full">{t("nav_account")}</Button>
              </Link>
            )}
            {user && (
              <div className="px-3">
                <Button
                  variant="ghost"
                  className="w-full justify-start text-muted-foreground hover:text-destructive"
                  onClick={handleLogout}
                  aria-label={z("Sign out")}
                >
                  <LogOut className="mr-2 h-4 w-4" aria-hidden="true" />
                  {z("Sign out")}
                </Button>
              </div>
            )}
            {!user && (
              <Link href="/signin" onClick={() => setMobileOpen(false)} className="px-3">
                <Button className="w-full bg-[var(--color-navy)] text-white">{t("nav_sign_in")}</Button>
              </Link>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
