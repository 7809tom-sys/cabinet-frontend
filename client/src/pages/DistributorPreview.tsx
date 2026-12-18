// ─── Distributor Preview (demo) ──────────────────────────────────────────────
// An example distributor website, modelled on the affiliate template preview
// (/store-preview/:template → StorefrontPreview). Tom emails this page to
// prospective distributors as "we can make your website like this".
// Accessible at /distributor-preview/:section. Everything on this page is
// placeholder data from @/lib/demoDistributor: no database reads or writes.
//
// Sections:
//   storefront — front page: pitch banner, three-line hero, Easy upload
//                ordering, Design/Price/Order strip, Everything you get
//   shop       — full catalog per line (?line=<id>; line → Bases / Walls /
//                Talls / Specialties → sub-type) and the shared Sinks &
//                Faucets set with sink-base compatibility
//   dashboard  — sample back office: orders, leads, affiliates, labor, CRM
//   signup     — terms summary + CTA into the existing vendor application
//   features   — "Everything you get": one card per real Old Guys Cabinetry
//                feature (@/lib/demoDistributorFeatures); a compact version
//                also sits on the storefront front page
//   auto-design / contractors / affiliates — short spotlight sub-pages
// The designer lives at /distributor-preview/design (DistributorDesignerShell
// around the unchanged DesignTool, mounted from App.tsx);
// /distributor-preview/designer redirects there.

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, Router, useSearch } from "wouter";
import { BackOfficeSection } from "./DistributorBackOffice";
import { DesignerSaveControls, MyDesignsSection } from "./DistributorMyDesigns";
import { DesignerExamplesStrip, ExampleKitchensSection, ExampleKitchensStrip, LineCardExamples } from "./DistributorExampleKitchens";
import { DealerGateDialog, DealersSection, createDealerGatedLocationHook } from "./DistributorDealerGate";
import { DEALER_GATE_COPY } from "@/lib/demoDealers";
import { DesignerOpenReporterProvider } from "@/lib/designerPriceVisibility";
import { useDemoPublicPricing } from "@/lib/demoPricing";
import { ArrowRight, Lock, Bot, HardHat, Handshake, Sparkles, Camera, CheckCircle2, ScanLine, ShoppingCart, Droplets, FileSpreadsheet, LayoutDashboard, PenTool, Store, Users, Wrench, Contact } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useSeo } from "@/hooks/useSeo";
import {
  DEMO_AFFILIATES,
  DEMO_BRAND_NAME,
  DEMO_CATALOG,
  DEMO_COMMISSION_RATE,
  DEMO_CRM_ACTIVITY,
  DEMO_DESIGNER_LABEL,
  DEMO_DISTRIBUTOR,
  DEMO_FAUCETS,
  DEMO_LABOR,
  DEMO_LEADS,
  DEMO_LINES,
  DEMO_ORDERS,
  DEMO_SHARE,
  DEMO_SINKS,
  DEMO_SINK_ACCESSORIES,
  EASY_UPLOAD_SAMPLE,
  ORGANIZERS_NOTE,
  ORGANIZERS_SUBTYPE,
  easyUploadShoppingList,
  DISTRIBUTOR_COMMISSION_RANGE,
  demoCommissionCents,
  demoDesignerPath,
  demoLineScene,
  demoSinkBaseCompatibility,
  filterCatalogForDistributor,
  formatPercent,
  formatUsd,
  groupLineProducts,
  isDemoLineId,
  isDistributorPreviewSection,
  productsForLine,
  summarizeDemoOrders,
  type DemoLine,
  type DemoLineId,
  type DistributorPreviewSection,
  type DemoProduct,
} from "@/lib/demoDistributor";
import {
  DEMO_FEATURES,
  DEMO_FEATURE_GROUPS,
  DEMO_SPOTLIGHT_FEATURES,
  FEATURE_SPOTLIGHTS,
  featuresInGroup,
  type DemoFeature,
  type FeatureSpotlightId,
} from "@/lib/demoDistributorFeatures";

export const DISTRIBUTOR_PREVIEW_NAV = [
  { id: "storefront", label: "Storefront", href: "/distributor-preview/storefront" },
  { id: "shop", label: "Shop", href: "/distributor-preview/shop" },
  { id: "design", label: DEMO_DESIGNER_LABEL, href: "/distributor-preview/design" },
  { id: "dashboard", label: "Back Office", href: "/distributor-preview/dashboard" },
  { id: "designs", label: "My designs", href: "/distributor-preview/designs" },
  { id: "features", label: "Everything you get", href: "/distributor-preview/features" },
  { id: "signup", label: "Become a Distributor", href: "/distributor-preview/signup" },
] as const;

type NavId = (typeof DISTRIBUTOR_PREVIEW_NAV)[number]["id"];
type PageSection = DistributorPreviewSection;
const SPOTLIGHT_SECTIONS = ["auto-design", "contractors", "affiliates"] as const;
function isSpotlightSection(id: string): id is FeatureSpotlightId {
  return (SPOTLIGHT_SECTIONS as readonly string[]).includes(id);
}


const COMMISSION_RANGE_LABEL = `${formatPercent(DISTRIBUTOR_COMMISSION_RANGE.min)}–${formatPercent(DISTRIBUTOR_COMMISSION_RANGE.max)}`;

export const PITCH_COPY = {
  eyebrow: "Example distributor website",
  headline: "We can build a site like this for your distributorship.",
  body: "This is a working example of the website Old Guys Cabinetry can build for a cabinet distributor: your brand, your full catalog, your own 3D designer, and leads and orders that come straight to you.",
  cta: "Get a site like this",
  // Tom's selling point (Nov 25): the commission range is his figure, no other numbers.
  addOns: `Old Guys Cabinetry is also your hub for add-on sales: cross-sell countertops and other accessories through the same platform and earn extra revenue beyond the ${COMMISSION_RANGE_LABEL} commission on cabinet sales.`,
} as const;

export const DEMO_NOTICE = "Example site with demo data. Names, prices, orders and leads are placeholders, not real records or quotes.";

/** Short note on the storefront bar. The longer DEMO_NOTICE stays on the other demo pages. */
export const EXAMPLE_BAR_NOTE = "Example site with demo data";
export const EXAMPLE_BAR_STORAGE_KEY = "distributor-preview-example-bar-collapsed";

export const ORDER_STEPS = [
  { title: "Design", text: "Lay out the kitchen in the 3D designer." },
  { title: "Price", text: "See the price of every cabinet as you go." },
  { title: "Order", text: "Send the cabinet list to the cart and check out." },
] as const;

export const EASY_UPLOAD_COPY = {
  eyebrow: "Easy upload ordering",
  headline: "Type your list or snap a photo. We build the order.",
  body: "Type your cabinet list or snap a photo of a handwritten one. We turn it into a shopping list. Pick your door style and you're done.",
  steps: [
    { title: "Type it or snap it", text: "Type a cabinet list, or take a photo of a handwritten or printed one." },
    { title: "It becomes a shopping list", text: "Each code is matched to a cabinet, with the quantity you wrote." },
    { title: "Pick your door style", text: "Choose a line and the whole list is priced in that style." },
  ],
  backOffice: "Type a cabinet list or upload a photo of a handwritten or printed one, and it becomes a shopping list. Pick the door style and place the order.",
} as const;

export const HERO_COPY = {
  headline: "Three cabinet lines. One place to design and order.",
  body: "Browse every cabinet in each line, then plan the whole kitchen in 3D.",
  cta: "Start your design",
} as const;

function useDistributorPreviewSeo() {
  useSeo({
    title: DEMO_SHARE.title,
    description: DEMO_SHARE.description,
    siteName: DEMO_BRAND_NAME,
    appendSiteName: false,
    image: DEMO_SHARE.image,
    canonical: DEMO_SHARE.url,
  });
}

/** One slim sticky bar for every demo page (brand, sections, CTA), including the designer. */
export function DistributorPreviewBanner({ active, actions }: { active: NavId | null; actions?: ReactNode }) {
  return (
    <header className="sticky top-0 z-[100] border-b bg-white/95 backdrop-blur shadow-sm" style={{ borderBottomColor: DEMO_DISTRIBUTOR.accentColor, borderBottomWidth: 2 }}>
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2">
        <Link href="/distributor-preview" className="flex items-center gap-2 min-w-0" aria-label={`${DEMO_BRAND_NAME} home`}>
          <img src={DEMO_DISTRIBUTOR.logoUrl} alt={`${DEMO_BRAND_NAME} logo (placeholder)`} className="h-8 sm:h-9 w-auto" />
        </Link>
        <nav className="flex flex-wrap items-center gap-1 sm:gap-1.5" aria-label="Distributor demo sections">
          {DISTRIBUTOR_PREVIEW_NAV.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              aria-current={item.id === active ? "page" : undefined}
              className={
                item.id === active
                  ? "text-[11px] sm:text-xs px-2 sm:px-2.5 py-1 rounded-full font-semibold text-white"
                  : "text-[11px] sm:text-xs px-2 sm:px-2.5 py-1 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              }
              style={item.id === active ? { backgroundColor: DEMO_DISTRIBUTOR.primaryColor } : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        {actions ? <div className="flex items-center gap-2" data-testid="banner-actions">{actions}</div> : null}
      </div>
    </header>
  );
}

/** The longer demo notice on pages other than the front page. The front page uses the slim example bar. */
function DemoNotice() {
  return (
    <div className="border-b bg-[#fdf6ec] px-4 py-1.5 text-center text-xs text-[#7a5f10]" role="note">
      {DEMO_NOTICE}
    </div>
  );
}

export const GUIDE_STEPS = [
  {
    id: "storefront",
    title: "Storefront",
    text: "This is your branded store. Your customers browse your lines, cabinets and prices here, under your name.",
  },
  {
    id: "design",
    title: DEMO_DESIGNER_LABEL,
    text: "Your customers plan their kitchen in 3D on your site and send the cabinet list to the cart. Old Guys Cabinetry provides and maintains the designer.",
  },
  {
    id: "dashboard",
    title: "Back office",
    text: "Your orders, leads, affiliates, labor and customer notes in one dashboard. Old Guys Cabinetry hosts it for you.",
  },
  {
    id: "signup",
    title: "Become a Distributor",
    text: "Review the terms and apply. Old Guys Cabinetry sets up your branded site after approval.",
  },
] as const satisfies readonly { id: NavId; title: string; text: string }[];

export const GUIDE_HEADING = "How this demo works";
const GUIDE_DISMISS_KEY = "demo-distributor-guide-dismissed";

function useGuideDismissed(): [boolean, () => void] {
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => {
    try {
      setDismissed(window.localStorage.getItem(GUIDE_DISMISS_KEY) === "1");
    } catch {
      /* storage unavailable: keep the guide visible */
    }
  }, []);
  const dismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(GUIDE_DISMISS_KEY, "1");
    } catch {
      /* ignore */
    }
  };
  return [dismissed, dismiss];
}

/** Dismissible "How this demo works" strip: one plain sentence per section. */
export function DistributorGuideStrip({ active, compact = false }: { active: NavId; compact?: boolean }) {
  const [dismissed, dismiss] = useGuideDismissed();
  if (dismissed) return null;
  const current = GUIDE_STEPS.find((step) => step.id === active) ?? GUIDE_STEPS[0];
  if (compact) {
    return (
      <div className="flex items-start justify-between gap-3 border-b bg-[#f3f8f9] px-3 sm:px-4 py-1.5 text-xs" role="note" aria-label={GUIDE_HEADING}>
        <p><span className="font-semibold">{current.title}:</span> {current.text}</p>
        <button type="button" onClick={dismiss} className="shrink-0 text-muted-foreground hover:text-foreground" aria-label="Hide the demo guide">Hide</button>
      </div>
    );
  }
  return (
    <section className="border-b bg-[#f3f8f9]" role="note" aria-label={GUIDE_HEADING}>
      <div className="container py-3 space-y-2">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: DEMO_DISTRIBUTOR.primaryColor }}>{GUIDE_HEADING}</p>
          <button type="button" onClick={dismiss} className="text-xs text-muted-foreground hover:text-foreground" aria-label="Hide the demo guide">Hide</button>
        </div>
        <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {GUIDE_STEPS.map((step, index) => {
            const href = DISTRIBUTOR_PREVIEW_NAV.find((item) => item.id === step.id)!.href;
            const isActive = step.id === active;
            return (
              <li key={step.id}>
                <Link
                  href={href}
                  aria-current={isActive ? "step" : undefined}
                  className={`flex h-full gap-2 rounded-md border bg-white p-2.5 text-left text-xs transition-colors hover:border-[#0f4c5c] ${isActive ? "border-[#0f4c5c] ring-1 ring-[#0f4c5c]" : ""}`}
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold text-white" style={{ backgroundColor: DEMO_DISTRIBUTOR.primaryColor }}>{index + 1}</span>
                  <span>
                    <span className="block font-semibold text-foreground">{step.title}</span>
                    <span className="text-muted-foreground">{step.text}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

export default function DistributorPreview({ section, exampleId }: { section?: string; exampleId?: string }) {
  const id: PageSection = isDistributorPreviewSection(section) ? section : "storefront";
  useDistributorPreviewSeo();
  const navId: NavId | null = id === "storefront" || id === "shop" || id === "dashboard" || id === "signup" || id === "designs" ? id : id === "dealers" || id === "examples" ? null : "features";
  useScrollToHash(id);

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <DistributorPreviewBanner active={navId} />
      {id !== "storefront" && <DemoNotice />}
      {/* The storefront shows the guide after its hero; feature pages explain themselves. */}
      {(id === "dashboard" || id === "signup") && <DistributorGuideStrip active={id} />}

      <main className="flex-1">
        {id === "storefront" && <StorefrontSection />}
        {id === "shop" && <ShopSection />}
        {id === "dashboard" && <BackOfficeSection />}
        {id === "signup" && <SignupSection />}
        {id === "features" && <FeaturesPage />}
        {isSpotlightSection(id) && <FeatureSpotlightPage id={id} />}
        {id === "dealers" && <DealersSection />}
        {id === "designs" && <MyDesignsSection />}
        {id === "examples" && <ExampleKitchensSection exampleId={exampleId} />}
      </main>

      <DemoFooter />
    </div>
  );
}

/** Client-side route changes don't scroll to #anchors on their own. */
function useScrollToHash(key: string) {
  useEffect(() => {
    if (typeof window === "undefined") return;
    const hash = window.location.hash.slice(1);
    if (!hash) {
      window.scrollTo?.({ top: 0 });
      return;
    }
    window.requestAnimationFrame?.(() => document.getElementById(hash)?.scrollIntoView({ block: "start" }));
  }, [key]);
}

function DemoFooter() {
  return (
    <footer className="border-t py-6 px-4 text-center text-xs text-muted-foreground">
      {DEMO_BRAND_NAME} · an example distributor website built on Old Guys Cabinetry.
    </footer>
  );
}

// ─── Storefront: pitch, hero, full catalog per line ──────────────────────────

function lineFromSearch(search: string): DemoLineId {
  const value = new URLSearchParams(search).get("line");
  return isDemoLineId(value) ? value : DEMO_LINES[0].id;
}

export const SHOP_ROUTE = "/distributor-preview/shop";
export const SHOP_COPY = {
  heroLink: "Shop the full catalog",
} as const;

/** Quiet sign-in hint. Demo only: links to the signup tab, no real auth. */
export const PRICING_HINT = {
  front: "Sign in to see your pricing",
  shop: "Sign in for your price",
  href: "/distributor-preview/signup",
} as const;

function PricingHint({ text, tone = "muted" }: { text: string; tone?: "muted" | "onDark" }) {
  return (
    <Link
      href={PRICING_HINT.href}
      className={`inline-flex items-center gap-1 text-xs hover:underline ${tone === "onDark" ? "text-white/75 hover:text-white" : "text-muted-foreground hover:text-foreground"}`}
      data-testid="pricing-hint"
    >
      <Lock className="h-3 w-3" aria-hidden /> {text}
    </Link>
  );
}

function shopHref(lineId: DemoLineId): string {
  return `${SHOP_ROUTE}?line=${lineId}`;
}

/** Front page: slim example note, hero + line cards, pitch, Easy upload, steps, Everything you get. No catalog grid. */
function StorefrontSection() {
  return (
    <div>
      <ExampleNoteBar />
      <LinesHero />
      <PitchSection />
      <EasyUploadSection />
      <ExampleKitchensStrip />
      <OrderStepsStrip />
      <EverythingYouGetSection />
      <DistributorGuideStrip active="storefront" />
    </div>
  );
}

/** /distributor-preview/shop?line=<id>: the full catalog per line plus sinks and faucets. */
function ShopSection() {
  const search = useSearch();
  const [lineId, setLineId] = useState<DemoLineId>(() => lineFromSearch(search));
  useEffect(() => {
    setLineId(lineFromSearch(search));
  }, [search]);

  return (
    <div>
      <CatalogBrowser lineId={lineId} onLineChange={setLineId} />
      <SinksAndFaucetsSection />
    </div>
  );
}

function readExampleBarCollapsed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(EXAMPLE_BAR_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

/** Slim storefront note. Collapse hides it for later visits on this browser. */
function ExampleNoteBar() {
  const [collapsed, setCollapsed] = useState(readExampleBarCollapsed);
  if (collapsed) return null;
  const collapse = () => {
    setCollapsed(true);
    try {
      window.localStorage.setItem(EXAMPLE_BAR_STORAGE_KEY, "1");
    } catch {
      /* storage unavailable: the bar stays closed for this visit */
    }
  };
  return (
    <div className="border-b bg-[#fdf6ec]" role="note" aria-label="About this example" data-testid="demo-example-bar">
      <div className="container flex items-center justify-between gap-3 py-1.5">
        <p className="text-xs text-[#7a5f10]">{EXAMPLE_BAR_NOTE}</p>
        <button
          type="button"
          onClick={collapse}
          className="shrink-0 text-xs font-medium text-[#7a5f10] underline-offset-2 hover:underline"
          aria-label="Collapse example note"
        >
          Collapse
        </button>
      </div>
    </div>
  );
}

/** Sales pitch sits under the hero so Shop and Design stay on screen. */
function PitchSection() {
  return (
    <section className="border-b bg-white" aria-label="What Old Guys Cabinetry can build">
      <div className="container flex flex-col gap-3 py-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h2 className="text-lg sm:text-xl font-semibold">{PITCH_COPY.headline}</h2>
          <p className="max-w-3xl text-sm text-muted-foreground">{PITCH_COPY.body}</p>
          <p className="max-w-3xl text-sm font-medium" data-testid="pitch-add-ons">{PITCH_COPY.addOns}</p>
        </div>
        <Link href="/distributor-preview/signup">
          <Button className="shrink-0 gap-2 text-white" style={{ backgroundColor: DEMO_DISTRIBUTOR.primaryColor }}>
            {PITCH_COPY.cta} <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </div>
    </section>
  );
}

function LinesHero() {
  const showPrices = useDemoPublicPricing();
  return (
    <section className="py-6 sm:py-10 text-white" style={{ background: `linear-gradient(135deg, ${DEMO_DISTRIBUTOR.primaryColor}, #163b45)` }}>
      <div className="container space-y-8">
        <div className="space-y-3 text-center">
          <h1 className="text-2xl sm:text-4xl font-bold">{HERO_COPY.headline}</h1>
          <p className="mx-auto max-w-2xl text-pretty text-white/85" data-testid="hero-subheadline">{HERO_COPY.body}</p>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 pt-1">
            <Link href={demoDesignerPath()} className="shrink-0">
              <Button size="lg" className="gap-2 font-semibold" style={{ backgroundColor: DEMO_DISTRIBUTOR.accentColor, color: "#1a2b4a" }}>
                {HERO_COPY.cta} <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href={SHOP_ROUTE} className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-white underline underline-offset-4">
              {SHOP_COPY.heroLink} <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
        <div className="grid gap-5 md:grid-cols-3">
          {DEMO_LINES.map((line) => <LineCard key={line.id} line={line} />)}
        </div>
        {!showPrices && <p className="text-center"><PricingHint text={PRICING_HINT.front} tone="onDark" /></p>}
      </div>
    </section>
  );
}

function EasyUploadStep({ n, title, text, children }: { n: number; title: string; text: string; children: ReactNode }) {
  return (
    <div className="flex flex-col rounded-xl border bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-start gap-3">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white" style={{ backgroundColor: DEMO_DISTRIBUTOR.primaryColor }}>{n}</span>
        <div>
          <h3 className="font-semibold">{title}</h3>
          <p className="text-sm text-muted-foreground">{text}</p>
        </div>
      </div>
      <div className="flex-1">{children}</div>
    </div>
  );
}

function EasyUploadSection() {
  const showPrices = useDemoPublicPricing();
  const [lineId, setLineId] = useState<DemoLineId>(DEMO_LINES[0].id);
  const line = DEMO_LINES.find((l) => l.id === lineId) ?? DEMO_LINES[0];
  const list = useMemo(() => easyUploadShoppingList(lineId), [lineId]);
  const [s1, s2, s3] = EASY_UPLOAD_COPY.steps;
  return (
    <section className="border-b bg-[#f3f8f9] py-10 sm:py-14" id="easy-upload" aria-labelledby="easy-upload-heading">
      <div className="container space-y-6">
        <div className="max-w-3xl space-y-2">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide" style={{ color: DEMO_DISTRIBUTOR.primaryColor }}>
            <ScanLine className="h-4 w-4" aria-hidden /> {EASY_UPLOAD_COPY.eyebrow}
          </p>
          <h2 id="easy-upload-heading" className="text-2xl sm:text-3xl font-bold">{EASY_UPLOAD_COPY.headline}</h2>
          <p className="text-muted-foreground">{EASY_UPLOAD_COPY.body}</p>
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <EasyUploadStep n={1} title={s1.title} text={s1.text}>
            <div className="relative rounded-md border border-[#e8dcc0] bg-[#fffbea] p-4 shadow-inner" aria-label="Example handwritten cabinet list">
              <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
                <Camera className="h-4 w-4" aria-hidden /> Photo of a handwritten list
              </div>
              <ul className="space-y-1.5 font-serif text-lg italic text-[#2b3a55]" style={{ transform: "rotate(-1deg)" }}>
                {EASY_UPLOAD_SAMPLE.map((item) => <li key={item.code} className="border-b border-dashed border-[#d9cfae] pb-0.5">{item.written}</li>)}
              </ul>
            </div>
          </EasyUploadStep>
          <EasyUploadStep n={2} title={s2.title} text={s2.text}>
            <div className="overflow-hidden rounded-md border">
              <table className="w-full text-sm">
                <thead className="bg-muted/60 text-xs text-muted-foreground">
                  <tr><th className="px-2 py-1.5 text-left font-medium">Code</th><th className="px-2 py-1.5 text-left font-medium">Cabinet</th><th className="px-2 py-1.5 text-right font-medium">Qty</th></tr>
                </thead>
                <tbody>
                  {list.rows.map((row) => (
                    <tr key={row.code} className="border-t">
                      <td className="px-2 py-1.5 font-semibold"><span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5 text-green-600" aria-hidden />{row.code}</span></td>
                      <td className="px-2 py-1.5 text-xs text-muted-foreground">{row.name}</td>
                      <td className="px-2 py-1.5 text-right">{row.qty}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </EasyUploadStep>
          <EasyUploadStep n={3} title={s3.title} text={s3.text}>
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Door style">
                {DEMO_LINES.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    role="radio"
                    aria-checked={l.id === lineId}
                    onClick={() => setLineId(l.id)}
                    className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors ${l.id === lineId ? "border-[#0f4c5c] bg-[#0f4c5c] text-white" : "bg-white hover:border-[#0f4c5c]"}`}
                  >
                    <span className="inline-block h-3 w-3 rounded-full border" style={{ backgroundColor: l.swatch }} />
                    {l.name}
                  </button>
                ))}
              </div>
              <div className="rounded-md border bg-white p-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">{list.rows.reduce((n, r) => n + r.qty, 0)} cabinets in {line.name}</span>
                  {showPrices ? <span className="text-lg font-semibold">{formatUsd(list.totalCents)}</span> : <PricingHint text={PRICING_HINT.shop} />}
                </div>
                {showPrices && <p className="mt-1 text-xs text-muted-foreground">Placeholder prices for this example.</p>}
              </div>
              <Link href={demoDesignerPath(line.id)}>
                <Button className="w-full gap-2 text-white" style={{ backgroundColor: DEMO_DISTRIBUTOR.primaryColor }}>
                  <ShoppingCart className="h-4 w-4" aria-hidden /> Design with {line.name}
                </Button>
              </Link>
            </div>
          </EasyUploadStep>
        </div>
      </div>
    </section>
  );
}

function OrderStepsStrip() {
  return (
    <section className="border-b bg-white" aria-label="Design, price, order">
      <ol className="container grid gap-3 py-5 sm:grid-cols-3">
        {ORDER_STEPS.map((step, index) => (
          <li key={step.title} className="flex items-start gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white" style={{ backgroundColor: DEMO_DISTRIBUTOR.primaryColor }}>{index + 1}</span>
            <div>
              <p className="font-semibold">{step.title}</p>
              <p className="text-sm text-muted-foreground">{step.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function LineCard({ line }: { line: DemoLine }) {
  const count = productsForLine(line.id).length;
  return (
    <article className="overflow-hidden rounded-xl bg-white text-foreground shadow-lg">
      <Link href={shopHref(line.id)} className="group relative block aspect-[16/10] bg-muted" aria-label={`Shop ${line.name}`}>
        <img src={demoLineScene(line)} alt={`${line.name} kitchen (example photo)`} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" loading="lazy" />
        <span className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold">
          <span className="inline-block h-3 w-3 rounded-full border" style={{ backgroundColor: line.swatch }} />
          {line.name}
        </span>
      </Link>
      <div className="space-y-3 p-4">
        <div>
          <h3 className="text-lg font-semibold">{line.headline}</h3>
          <p className="text-sm text-muted-foreground">{line.copy}</p>
          <p className="mt-1 text-xs text-muted-foreground">{count} cabinets and parts in this line</p>
        </div>
        <LineCardExamples lineId={line.id} />
        <div className="flex flex-wrap gap-2">
          <Link href={shopHref(line.id)}>
            <Button size="sm" variant="outline">Shop {line.name}</Button>
          </Link>
          <Link href={demoDesignerPath(line.id)}>
            <Button size="sm" className="text-white" style={{ backgroundColor: DEMO_DISTRIBUTOR.primaryColor }}>Design with {line.name}</Button>
          </Link>
        </div>
      </div>
    </article>
  );
}

function dims(p: DemoProduct): string {
  const parts = [p.widthIn, p.heightIn, p.depthIn].map((n) => (n == null ? "–" : String(Number(n.toFixed(2)))));
  return `${parts.join(" × ")} in`;
}

function CatalogBrowser({ lineId, onLineChange }: { lineId: DemoLineId; onLineChange: (id: DemoLineId) => void }) {
  const showPrices = useDemoPublicPricing();
  const line = DEMO_LINES.find((l) => l.id === lineId) ?? DEMO_LINES[0];
  const products = useMemo(() => productsForLine(line.id), [line.id]);
  const sections = useMemo(() => groupLineProducts(products), [products]);
  const hiddenCount = DEMO_CATALOG.length - filterCatalogForDistributor(DEMO_CATALOG, DEMO_DISTRIBUTOR.id).length;

  return (
    <section className="container py-10 space-y-6 scroll-mt-28" id="catalog">
      <div className="space-y-3">
        <div>
          <h2 className="text-2xl font-semibold">Full catalog by line</h2>
          <p className="text-sm text-muted-foreground">
            {products.length} cabinets and parts in {line.name}, grouped by type. Click any cabinet to design with this line. {hiddenCount} products from other suppliers are hidden on this storefront.{showPrices ? " Prices are placeholders, not quotes." : ""}
          </p>
          {!showPrices && <p className="mt-1"><PricingHint text={PRICING_HINT.shop} /></p>}
        </div>
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Cabinet line">
          {DEMO_LINES.map((l) => (
            <Button
              key={l.id}
              size="sm"
              role="tab"
              aria-selected={l.id === line.id}
              variant={l.id === line.id ? "default" : "outline"}
              onClick={() => onLineChange(l.id)}
              className="gap-2"
            >
              <span className="inline-block h-3 w-3 rounded-full border" style={{ backgroundColor: l.swatch }} />
              {l.name}
            </Button>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        {sections.map((section, index) => (
          <details key={section.group} open={index === 0} className="rounded-lg border bg-card" data-group={section.group}>
            <summary className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 font-semibold">
              <span>{line.name} · {section.group}</span>
              <Badge variant="outline">{section.count}</Badge>
            </summary>
            <div className="space-y-5 border-t px-4 py-4">
              {section.subTypes.map((sub) => (
                <div key={sub.name} className="space-y-2">
                  <h4 className="text-sm font-semibold text-muted-foreground">{sub.name} <span className="font-normal">({sub.products.length})</span></h4>
                  {sub.name === ORGANIZERS_SUBTYPE && <p className="text-xs text-muted-foreground">{ORGANIZERS_NOTE}</p>}
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {sub.products.map((p) => (
                      <Link
                        key={`${p.lineId}-${p.sku}`}
                        href={demoDesignerPath(line.id)}
                        title={`Design with ${line.name}`}
                        aria-label={`${p.sku}: design with ${line.name}`}
                        className="group flex items-start justify-between gap-3 rounded border px-3 py-2 text-sm transition-colors hover:border-[#0f4c5c] hover:bg-[#f3f8f9]"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold">{p.sku}</p>
                          <p className="truncate text-xs text-muted-foreground" title={p.name}>{p.name}</p>
                          <p className="text-[11px] text-muted-foreground">{dims(p)}</p>
                        </div>
                        <span className="shrink-0 text-right">
                          {showPrices && <span className="block font-medium" data-testid="demo-price">{formatUsd(p.priceCents)}</span>}
                          <span className="block text-[11px] text-[#0f4c5c] opacity-0 transition-opacity group-hover:opacity-100">Design with this line →</span>
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}

function SinksAndFaucetsSection() {
  const showPrices = useDemoPublicPricing();
  const compatibility = useMemo(() => demoSinkBaseCompatibility(), []);
  const kitchen = compatibility.filter((c) => c.faucets.length > 0 || c.defaultSink);
  return (
    <section className="container pb-12 space-y-4" id="sinks-faucets">
      <div>
        <h2 className="flex items-center gap-2 text-2xl font-semibold"><Droplets className="h-5 w-5" aria-hidden /> Sinks &amp; Faucets</h2>
        <p className="text-sm text-muted-foreground">
          Shared by all three lines: {DEMO_SINKS.length} sinks, {DEMO_FAUCETS.length} faucets and {DEMO_SINK_ACCESSORIES.length} sink and faucet accessories.
          The table shows what fits each sink base under the designer's sink-base rules.
        </p>
      </div>
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Sink base</TableHead>
              <TableHead className="text-right">Sinks that fit</TableHead>
              <TableHead className="text-right">Faucets that fit</TableHead>
              <TableHead>Auto Design sink pick</TableHead>
              <TableHead>Auto Design faucet pick</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {compatibility.map((c) => (
              <TableRow key={c.baseCode}>
                <TableCell>
                  <p className="font-medium">{c.baseCode}</p>
                  <p className="text-xs text-muted-foreground">{c.baseName}</p>
                </TableCell>
                <TableCell className="text-right">{c.sinks.length}</TableCell>
                <TableCell className="text-right">{c.faucets.length}</TableCell>
                <TableCell className="text-xs">{c.defaultSink ? `${c.defaultSink.pelicanCode ?? c.defaultSink.name}${showPrices && c.defaultSink.sellPrice != null ? ` · ${formatUsd(Math.round(c.defaultSink.sellPrice * 100))}` : ""}` : "—"}</TableCell>
                <TableCell className="text-xs">{c.defaultFaucet ? `${c.defaultFaucet.pelicanCode ?? c.defaultFaucet.name}${showPrices && c.defaultFaucet.sellPrice != null ? ` · ${formatUsd(Math.round(c.defaultFaucet.sellPrice * 100))}` : ""}` : "—"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <p className="text-xs text-muted-foreground">{kitchen.length} kitchen sink bases have a faucet match. Vanity sink bases take vanity basins.</p>
    </section>
  );
}

// ─── Designer shell: wraps DesignTool at /distributor-preview/design ──────────
// One header bar only: the demo menu (single logo). Save design and Get my
// price join that bar once the customer is past the email form (DesignTool
// reports it through DesignerOpenReporterProvider); before that, "Start from an
// example" sits under the email form. The designer itself runs with
// hidePrices (App.tsx), so this sample never publishes a price.

/** Kept for reference by the demo copy; no longer printed in the designer header. */
export const DESIGNER_LINES_NOTE = "Showing only this site's three lines: White Shaker, Gray Shaker and Raised Panel, plus sinks and faucets.";

export function DistributorDesignerShell({ children }: { children: ReactNode }) {
  useDistributorPreviewSeo();
  // Dealer-only purchasing: any cart / checkout / order navigation from inside
  // the designer opens the dealer gate instead (nested router, no DesignTool change).
  const [gateOpen, setGateOpen] = useState(false);
  const gatedLocationHook = useMemo(() => createDealerGatedLocationHook(() => setGateOpen(true)), []);
  // False while the email form shows; true once the designer itself is open.
  const [designerOpen, setDesignerOpen] = useState(false);

  const actions = designerOpen ? (
    <>
      <DesignerSaveControls showMyDesigns={false} />
      <Button size="sm" className="text-white" style={{ backgroundColor: DEMO_DISTRIBUTOR.primaryColor }} onClick={() => setGateOpen(true)} data-testid="designer-get-price">
        {DEALER_GATE_COPY.shellButton}
      </Button>
    </>
  ) : null;

  return (
    <div className="flex flex-col overflow-hidden" style={{ height: "100dvh" }}>
      <DistributorPreviewBanner active="design" actions={actions} />
      <h1 className="sr-only">{DEMO_DESIGNER_LABEL}</h1>
      <div className="min-h-0 flex-1 overflow-hidden">
        <DesignerOpenReporterProvider onOpenChange={setDesignerOpen}>
          <Router hook={gatedLocationHook}>{children}</Router>
        </DesignerOpenReporterProvider>
      </div>
      {!designerOpen && (
        <>
          <DesignerExamplesStrip placement="below" />
          <p className="bg-muted/30 px-3 sm:px-4 pb-1.5 text-[11px] text-muted-foreground" data-testid="designer-add-ons-pitch">{PITCH_COPY.addOns}</p>
        </>
      )}
      <DealerGateDialog open={gateOpen} onOpenChange={setGateOpen} />
    </div>
  );
}

// ─── Back office dashboard (placeholder data) ────────────────────────────────────

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="mt-1 text-2xl font-semibold">{value}</p>
        {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
      </CardContent>
    </Card>
  );
}

function SectionTitle({ icon: Icon, children }: { icon: typeof Store; children: ReactNode }) {
  return (
    <CardTitle className="flex items-center gap-2 text-base">
      <Icon className="h-4 w-4" style={{ color: DEMO_DISTRIBUTOR.primaryColor }} aria-hidden />
      {children}
    </CardTitle>
  );
}

// ─── 4) Signup call to action ────────────────────────────────────────────────

function SignupSection() {
  const [agreed, setAgreed] = useState(false);
  return (
    <section className="container py-10">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="space-y-2 text-center">
          <h1 className="text-3xl font-bold">Get your own branded distributor storefront</h1>
          <p className="text-muted-foreground">
            Your logo, your colors, your cabinet lines, and the Old Guys Cabinetry 3D designer, on your own storefront address.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { icon: Store, title: "Branded storefront", body: "Only your lines, under your name." },
            { icon: PenTool, title: "3D designer", body: "Customers design and price in your store." },
            { icon: LayoutDashboard, title: "Back office", body: "Orders, leads, affiliates, labor and CRM." },
          ].map(({ icon: Icon, title, body }) => (
            <Card key={title}>
              <CardContent className="p-4 space-y-1 text-center">
                <Icon className="mx-auto h-6 w-6" style={{ color: DEMO_DISTRIBUTOR.primaryColor }} aria-hidden />
                <p className="font-semibold">{title}</p>
                <p className="text-sm text-muted-foreground">{body}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card>
          <CardHeader><CardTitle className="text-lg">Distributor terms (summary)</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <ul className="space-y-2">
              <li className="flex gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-600" aria-hidden />
                <span><strong>Designer-assisted orders:</strong> a {COMMISSION_RANGE_LABEL} commission applies to orders built in the 3D designer. The exact rate is set in your distributor agreement.</span>
              </li>
              <li className="flex gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-600" aria-hidden />
                <span><strong>Direct CSV orders:</strong> no commission on orders you upload directly by CSV.</span>
              </li>
              <li className="flex gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-600" aria-hidden />
                <span><strong>Add-on sales:</strong> {PITCH_COPY.addOns}</span>
              </li>
              <li className="flex gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-600" aria-hidden />
                <span><strong>Your storefront:</strong> we set up your branded store with your logo, colors and products after your application is approved.</span>
              </li>
            </ul>
            <p className="text-xs text-muted-foreground">
              This is a summary. The full distributor agreement is sent for e-signature before your storefront goes live.
            </p>
            <div className="flex items-start gap-2 rounded border p-3">
              <Checkbox id="distributor-terms" checked={agreed} onCheckedChange={(v) => setAgreed(v === true)} />
              <Label htmlFor="distributor-terms" className="text-sm font-normal leading-snug">
                I have read the distributor terms summary, including the {COMMISSION_RANGE_LABEL} commission on designer-assisted orders and no commission on direct CSV orders.
              </Label>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {agreed ? (
                <Link href="/become-a-vendor?type=distributor">
                  <Button className="gap-2 text-white" style={{ backgroundColor: DEMO_DISTRIBUTOR.primaryColor }}>
                    Continue to distributor application <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              ) : (
                <Button disabled className="gap-2">
                  Continue to distributor application <ArrowRight className="h-4 w-4" />
                </Button>
              )}
              <span className="text-xs text-muted-foreground">Opens the vendor and distributor application form.</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}

// ─── Everything you get: one card per real feature ───────────────────────────

export const FEATURES_COPY = {
  headline: "Everything you get",
  body: "Every feature below already runs on Old Guys Cabinetry today. Your site gets all of it under your brand.",
  seeAll: "See every feature",
} as const;

const SPOTLIGHT_ICONS: Record<string, typeof Store> = {
  storefront: Store,
  designer: PenTool,
  "auto-design": Sparkles,
  "easy-upload": Camera,
  contractors: HardHat,
  affiliates: Handshake,
  "back-office": LayoutDashboard,
};

function FeatureCard({ feature }: { feature: DemoFeature }) {
  const body = (
    <>
      <span className="block text-sm font-semibold text-foreground">{feature.name}</span>
      <span className="block text-xs text-muted-foreground">{feature.text}</span>
      {feature.demoHref && <span className="mt-1 inline-flex items-center gap-1 text-xs font-medium" style={{ color: DEMO_DISTRIBUTOR.primaryColor }}>See it in the demo <ArrowRight className="h-3 w-3" /></span>}
    </>
  );
  const cls = "block h-full rounded-lg border bg-white p-3 text-left";
  return (
    <li data-feature-id={feature.id}>
      {feature.demoHref ? (
        <Link href={feature.demoHref} className={`${cls} transition-colors hover:border-[#0f4c5c]`}>{body}</Link>
      ) : (
        <div className={cls}>{body}</div>
      )}
    </li>
  );
}

function SpotlightCard({ feature }: { feature: DemoFeature }) {
  const Icon = SPOTLIGHT_ICONS[feature.id] ?? Bot;
  return (
    <li>
      <Link href={feature.demoHref ?? "/distributor-preview/features"} className="flex h-full gap-3 rounded-xl border bg-white p-4 shadow-sm transition-colors hover:border-[#0f4c5c]">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-white" style={{ backgroundColor: DEMO_DISTRIBUTOR.primaryColor }}><Icon className="h-5 w-5" aria-hidden /></span>
        <span>
          <span className="block font-semibold">{feature.name}</span>
          <span className="block text-sm text-muted-foreground">{feature.text}</span>
        </span>
      </Link>
    </li>
  );
}

function FeatureGroups({ headingLevel = "h3" }: { headingLevel?: "h2" | "h3" }) {
  const Heading = headingLevel;
  return (
    <div className="space-y-6">
      {DEMO_FEATURE_GROUPS.map((group) => {
        const items = featuresInGroup(group.id).filter((f) => !f.spotlight);
        return (
          <div key={group.id} id={group.id} className="scroll-mt-28 space-y-2">
            <div>
              <Heading className="text-lg font-semibold">{group.title}</Heading>
              <p className="text-sm text-muted-foreground">{group.text}</p>
            </div>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {items.map((f) => <FeatureCard key={f.id} feature={f} />)}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

/** Front-page grid: the big six (plus storefront) up top, then every other feature. */
function EverythingYouGetSection() {
  return (
    <section className="border-b bg-[#fafafa] py-10 sm:py-14 scroll-mt-28" id="everything-you-get" aria-labelledby="everything-heading">
      <div className="container space-y-6">
        <div className="max-w-3xl space-y-2">
          <h2 id="everything-heading" className="text-2xl sm:text-3xl font-bold">{FEATURES_COPY.headline}</h2>
          <p className="text-muted-foreground">{FEATURES_COPY.body}</p>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {DEMO_SPOTLIGHT_FEATURES.map((f) => <SpotlightCard key={f.id} feature={f} />)}
        </ul>
        <FeatureGroups />
        <Link href="/distributor-preview/features" className="inline-flex items-center gap-1 text-sm font-medium" style={{ color: DEMO_DISTRIBUTOR.primaryColor }}>
          {FEATURES_COPY.seeAll} ({DEMO_FEATURES.length}) <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </section>
  );
}

function FeaturesPage() {
  return (
    <section className="container py-10 space-y-8">
      <div className="max-w-3xl space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold">{FEATURES_COPY.headline}</h1>
        <p className="text-muted-foreground">{FEATURES_COPY.body}</p>
      </div>
      <div className="space-y-2">
        <h2 className="text-lg font-semibold">The big ones</h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {DEMO_SPOTLIGHT_FEATURES.map((f) => <SpotlightCard key={f.id} feature={f} />)}
        </ul>
      </div>
      <FeatureGroups headingLevel="h2" />
      <SignupNudge />
    </section>
  );
}

function SignupNudge() {
  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-[#fdf6ec] p-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm">{PITCH_COPY.headline}</p>
      <Link href="/distributor-preview/signup">
        <Button className="gap-2 text-white" style={{ backgroundColor: DEMO_DISTRIBUTOR.primaryColor }}>{PITCH_COPY.cta} <ArrowRight className="h-4 w-4" /></Button>
      </Link>
    </div>
  );
}

// ─── Spotlight sub-pages: Auto Design, Contractors, Affiliates ───────────────

function FeatureSpotlightPage({ id }: { id: FeatureSpotlightId }) {
  const spot = FEATURE_SPOTLIGHTS[id];
  const Icon = SPOTLIGHT_ICONS[id] ?? Bot;
  return (
    <section className="container py-10 space-y-6">
      <Link href="/distributor-preview/features" className="text-sm text-muted-foreground hover:text-foreground">← {FEATURES_COPY.headline}</Link>
      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <div className="space-y-4">
          <h1 className="flex items-center gap-2 text-2xl sm:text-3xl font-bold"><Icon className="h-7 w-7" aria-hidden /> {spot.title}</h1>
          <p className="text-muted-foreground">{spot.lead}</p>
          <ul className="space-y-2">
            {spot.points.map((point) => (
              <li key={point} className="flex items-start gap-2 text-sm"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" style={{ color: DEMO_DISTRIBUTOR.primaryColor }} aria-hidden /> {point}</li>
            ))}
          </ul>
          <Link href={spot.cta.href}>
            <Button className="gap-2 text-white" style={{ backgroundColor: DEMO_DISTRIBUTOR.primaryColor }}>{spot.cta.label} <ArrowRight className="h-4 w-4" /></Button>
          </Link>
        </div>
        <SpotlightPreview id={id} />
      </div>
      <SignupNudge />
    </section>
  );
}

function SpotlightPreview({ id }: { id: FeatureSpotlightId }) {
  const showPrices = useDemoPublicPricing();
  if (id === "auto-design") {
    const line = DEMO_LINES[0];
    return (
      <figure className="overflow-hidden rounded-xl border bg-white shadow-sm">
        <img src={demoLineScene(line)} alt={`${line.name} kitchen (example photo)`} className="aspect-[16/10] w-full object-cover" loading="lazy" />
        <figcaption className="p-3 text-xs text-muted-foreground">Example kitchen in {line.name}. Auto Design runs inside the {DEMO_DESIGNER_LABEL}.</figcaption>
      </figure>
    );
  }
  if (id === "contractors") {
    return (
      <Card>
        <CardHeader><CardTitle className="text-base">Contractor portal (sample)</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2" aria-label="Portal tabs">
            {["Customers", "Designs", "Labor estimates", "Orders"].map((tab, i) => (
              <Badge key={tab} variant={i === 2 ? "default" : "outline"}>{tab}</Badge>
            ))}
          </div>
          <Table>
            <TableHeader><TableRow><TableHead>Task</TableHead><TableHead className="text-right">Jobs</TableHead><TableHead className="text-right">Avg rate</TableHead></TableRow></TableHeader>
            <TableBody>
              {DEMO_LABOR.map((row) => (
                <TableRow key={row.task}><TableCell>{row.task}</TableCell><TableCell className="text-right">{row.jobs}</TableCell><TableCell className="text-right">{showPrices ? `${formatUsd(row.avgRateCents)}/hr` : "—"}</TableCell></TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    );
  }
  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Your affiliates (sample)</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <ol className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
          {["Apply", "Brand it", "Set pricing", "Start selling"].map((step, i) => (
            <li key={step} className="rounded-md border p-2"><span className="font-semibold">{i + 1}.</span> {step}</li>
          ))}
        </ol>
        <Table>
          <TableHeader><TableRow><TableHead>Partner</TableHead><TableHead>Type</TableHead><TableHead className="text-right">Orders</TableHead></TableRow></TableHeader>
          <TableBody>
            {DEMO_AFFILIATES.map((a) => (
              <TableRow key={a.name}><TableCell>{a.name}</TableCell><TableCell>{a.type}</TableCell><TableCell className="text-right">{a.orders}</TableCell></TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
