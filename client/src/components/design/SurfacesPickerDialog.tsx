import { useEffect, useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  BATHROOM_FAUCET_CATALOG_SEARCHES,
  bathroomFixtureCardImage,
  mergeBathroomFaucetRows,
} from "@/lib/bathroomFixtureCatalog";
import { filterRowsForBathroomTab } from "@/lib/bathroomTabClassification";
import { trpc } from "@/lib/trpc";
import type { PlacedCabinet } from "@/lib/design";
import {
  PELICAN_STOREFRONT_CATEGORIES,
  CATEGORY_GRADIENT,
  formatPrice,
  surfaceRole,
  type PelicanCategory,
} from "@/lib/pelican";
import { SinkGridPackageOffer } from "./SinkGridPackageOffer";
import {
  BATHROOM_FIXTURE_RECOMMENDED_SECTIONS,
  BATHROOM_SURFACE_RECOMMENDED_SECTIONS,
  type BathroomPaletteMode,
  type RecommendedRole,
} from "./RecommendedSurfaces";
import {
  hasVerifiedPelicanFixtureProfile,
  verifiedPelicanFaucetProfile,
  verifiedPelicanPotFillerProfile,
  verifiedPelicanSinkProfile,
} from "@/lib/pelicanFixtureProfiles";
import { pelicanBathroomFixturePlacementText, verifiedPelicanBathroomFixtureProfile } from "@/lib/pelicanBathroomFixtureProfiles";
import { Search, Plus, Check, FileText, Waves } from "lucide-react";
import { usePreferredProducts } from "@/contexts/PreferredProductsContext";
import {
  groupPelicanConfigurations,
  pelicanConfigurationStyles,
  pelicanDisplayVariant,
  pelicanSelectedSiblings,
  pelicanUseLabel,
  type PelicanConfiguration,
} from "@shared/pelicanConfigurationGrouping";
import { FlooringCartonFacts } from "./FlooringCartonFacts";
import { PelicanVariantSelect } from "./PelicanVariantSelect";
import { flooringCartonFacts } from "@/lib/flooringCartonFacts";
import { pelicanSinkCatalogDescription, withPelicanSinkCatalogCopy } from "@/lib/pelicanSinkCatalogDescriptions";
import {
  concatCatalogPages,
  designerMaterialRenderReady,
  flooringFollowsCatalogPhoto,
  isDesignerPaletteItemVisible,
  mergePreferredPaletteProducts,
  readDesignerRenderFlags,
  type DesignerPaletteRow,
} from "@/lib/designerTileMosaicCatalog";
import { floorCapableMosaics, isMosaicCatalogItem } from "@/lib/mosaicFloorTile";
import { flooringCardPhotoUrl, flooringRowHasVisual, flooringSuppliedTextureUrl } from "@/lib/flooringImagelessPlankPhotos";
import { countertopFollowsCatalogPhoto, countertopHasDedicatedMaterial } from "@/lib/countertopCatalogMaterial";
import { MosaicApplicationBadge } from "@/components/pelican/MosaicApplicationBadge";
import type { CountertopScope } from "@/lib/surfaceSelection";
import { useDesignerPricesHidden } from "@/lib/designerPriceVisibility";
import type { CatalogHardwareSelection } from "@/lib/hardware";
import { STONE_CREEK_HARDWARE_LABEL, StoneCreekHardwareGrid } from "./StoneCreekHardwareGrid";

import type { PelicanSinkMeasurementInput } from "@/lib/pelicanSinkMeasurements";
import { pelicanSinkMeasurementFields } from "@/lib/pelicanSinkMeasurements";

export type SelectedSurface = {
  id: number;
  /** Authoritative Pelican item code; retained for verified fixture-profile matching. */
  pelicanCode?: string | null;
  slug: string;
  name: string;
  category: string;
  subCategory?: string | null;
  size?: string | null;
  imageUrl?: string | null;
  /** Optional approved material-only image for the 3D scene. */
  materialImageUrl?: string | null;
  /** Backend swatch gate. Absent means infer readiness from materialImageUrl. */
  designerRenderReady?: boolean | null;
  /** Alternate name for the same backend swatch gate. */
  hasSwatch?: boolean | null;
  /** Explicit product used to dress this role in the 3D scene; other selections stay in the quote. */
  threeDActive?: boolean;
  sellPrice: number | null;
  /** Wall-run versus island countertop assignment. Undefined is the legacy whole-design behavior. */
  countertopScope?: CountertopScope;
  /**
   * Which Build Shower wizard step chose this part. Set only on a shower part the
   * wizard placed, so re-choosing or removing a step replaces or removes exactly
   * that part and never another fixture.
   */
  showerStepId?: "surround" | "pan" | "heads" | "niche" | "door";
  /** Supplier description. Flooring carton counts are parsed from here when coverageSqFt is empty. */
  description?: string | null;
  /** Sq ft per box/carton — structured field, or the value parsed from the description. */
  coverageSqFt?: number | null;
  /** Pieces per box, from a structured field or the description. Null when the product does not say. */
  piecesPerBox?: number | null;
  /** Supplier/fabricator-verified maximum unsupported overhang for this exact material. */
  unsupportedOverhangLimitIn?: number | null;
  /** Mosaic installed from the floor picker. The catalog category stays Tile & Mosaic. */
  installedAs?: "flooring" | "backsplash" | null;
  /** Vendor flag. Absent until the backend column is deployed; missing means backsplash only. */
  usableAsFloor?: boolean | null;
  /**
   * Set only on a bottom grid added by a sink's package add-on: the exact sink
   * name the grid was sold with. The cart groups the two member lines under one
   * package heading from this marker; it is never a price.
   */
  packageCode?: string | null;
} & PelicanSinkMeasurementInput;

// The server applies the verified-only readiness gate before pagination. Keep
// the full palette at the server's safe maximum so verified sink/faucet choices
// are not silently hidden below a legacy first-page cap.
const PAGE_LIMIT = 200;

export type CountertopSwatchFilter = "all" | "swatch-ready" | "swatch-pending";
export type BathroomFixtureFinishFilter = "all" | "white" | "matte-black" | "chrome" | "brushed-nickel" | "brushed-gold" | "other";
export type BathroomFixtureSizeFilter = "all" | "up-to-24" | "25-to-36" | "37-plus" | "tub-59" | "tub-67";

export const BATHROOM_FIXTURE_FINISH_CHIPS: Array<{
  value: BathroomFixtureFinishFilter;
  label: string;
  swatch: string;
}> = [
  { value: "all", label: "All", swatch: "linear-gradient(135deg,#f8fafc 0 48%,#1f2937 49% 100%)" },
  { value: "white", label: "White", swatch: "#f8fafc" },
  { value: "matte-black", label: "Matte black", swatch: "#24272a" },
  { value: "chrome", label: "Chrome", swatch: "linear-gradient(135deg,#b9c2c9,#f8fafc,#87929b)" },
  { value: "brushed-nickel", label: "Brushed nickel", swatch: "linear-gradient(135deg,#9ca3af,#e5e7eb,#6b7280)" },
  { value: "brushed-gold", label: "Brushed gold", swatch: "linear-gradient(135deg,#8d6b27,#e0b85c,#9b742b)" },
  { value: "other", label: "Other", swatch: "#cbd5e1" },
];

export function bathroomFixtureFinishFilter(item: Pick<SelectedSurface, "name" | "pelicanCode" | "size">): Exclude<BathroomFixtureFinishFilter, "all"> {
  const text = `${item.name} ${item.pelicanCode ?? ""} ${item.size ?? ""}`.toLowerCase();
  // Pelican's active catalog often expresses a finish in the SKU suffix rather
  // than the product title. Decode only the documented tokens, alongside their
  // written forms, so a filter never guesses a finish from a product photo.
  if (/matte black|gloss black|\bblack\b|\bmb\b/.test(text)) return "matte-black";
  if (/brushed nickel|\bbn\b/.test(text)) return "brushed-nickel";
  if (/brushed gold|\bgold\b|\bbg\b/.test(text)) return "brushed-gold";
  if (/chrome|\bchr\b/.test(text)) return "chrome";
  if (/white|porcelain|vitreous|toilet|bidet|acrylic/.test(text)) return "white";
  return "other";
}

export function bathroomFixtureWidthIn(
  item: Pick<SelectedSurface, "size" | "pelicanCode"> & { name?: string | null; description?: string | null },
): number | null {
  const profile = verifiedPelicanBathroomFixtureProfile(item.pelicanCode);
  if (profile) return profile.widthIn;

  // The catalog leaves `size` null on many doors, so the width comes from
  // whichever field actually states it, in order of reliability:
  //
  //   1. the structured `size` field, when present,
  //   2. the SKU's own width token (PL-03A11S48 -> 48, PL-03A42S60 -> 60),
  //   3. the product's own name or description ("46-48 in. Single Sliding ...").
  //
  // A range takes its larger value, because that is the opening the door is sold
  // to fill, and a door that under-measures its opening leaves a gap.
  const skuWidth = sizeTokenFromDoorSku(item.pelicanCode);
  const raw = item.size?.trim() || item.name || item.description || "";
  const match = raw.match(/(\d+(?:\.\d+)?)(?:\s*[- ]\s*(\d+(?:\.\d+)?))?/);
  // The SKU token is authoritative when the row carries no stated size.
  if (!match) return skuWidth;
  const parsedWidth = (() => {
    const whole = Number(match[1]);
    if (match[2] != null && Number(match[2]) > whole) return Number(match[2]);
    return Number(whole);
  })();
  if (Number.isFinite(parsedWidth) && parsedWidth > 0) return parsedWidth;
  return skuWidth;
}

/**
 * The width encoded in a Pelican door SKU.
 *
 * Pelican writes the opening into the code itself: the trailing `S48` / `S60` is
 * the single-slider width, and `T60` is the tub-door width. This is the fallback
 * when the catalog row has no `size`.
 */
export function sizeTokenFromDoorSku(code: string | null | undefined): number | null {
  const normalized = (code ?? "").trim().toUpperCase();
  const match = /(?:S|T)(\d{2})(?:\s|$)/.exec(normalized);
  if (!match) return null;
  const width = Number(match[1]);
  return Number.isFinite(width) && width > 0 ? width : null;
}

export function filterBathroomFixtureItems(
  items: SelectedSurface[],
  finish: BathroomFixtureFinishFilter,
  size: BathroomFixtureSizeFilter,
) {
  return items.filter((item) => {
    const finishMatch = finish === "all" || bathroomFixtureFinishFilter(item) === finish;
    const width = bathroomFixtureWidthIn(item);
    const profile = verifiedPelicanBathroomFixtureProfile(item.pelicanCode);
    const sizeMatch = size === "tub-59" || size === "tub-67"
      ? Boolean(profile && (profile.kind === "freestanding-tub" || profile.kind === "alcove-tub") && Math.round(profile.depthIn) === (size === "tub-59" ? 59 : 67))
      : size === "all" || width == null || (
      size === "up-to-24" ? width <= 24 : size === "25-to-36" ? width > 24 && width <= 36 : width >= 37
    );
    return finishMatch && sizeMatch;
  });
}

/** Keeps the countertop menu source-complete while allowing a quick preview-readiness view. */
export function matchesCountertopSwatchFilter(
  item: Pick<SelectedSurface, "category" | "materialImageUrl">,
  filter: CountertopSwatchFilter,
): boolean {
  if (item.category !== "Quartz Slabs (Countertops)" || filter === "all") return true;
  const swatchReady = Boolean(item.materialImageUrl?.trim());
  return filter === "swatch-ready" ? swatchReady : !swatchReady;
}

/**
 * Exposes a specification sheet only when this exact visible Pelican variant
 * resolves through an existing verified fixture profile. Catalog product pages
 * and shopper imagery deliberately do not qualify as technical sheets.
 */
export function verifiedSurfaceSpecificationUrl(item: Pick<SelectedSurface, "pelicanCode">): string | null {
  return verifiedPelicanSinkProfile(item.pelicanCode)?.specificationUrl
    ?? verifiedPelicanFaucetProfile(item.pelicanCode)?.specificationUrl
    ?? verifiedPelicanPotFillerProfile(item.pelicanCode)?.specificationUrl
    ?? verifiedPelicanBathroomFixtureProfile(item.pelicanCode)?.specificationUrl
    ?? null;
}

export function SurfacesPickerDialog({
  open,
  onOpenChange,
  selected,
  onToggle,
  estimatedSubtotal,
  addedItemCount,
  countertopPriceLines = [],
  backsplashHeightMode = "standard",
  onBacksplashHeightModeChange,
  backsplashExtentMode = "uppers",
  onBacksplashExtentModeChange,
  countertopBacksplashHeightIn = 0,
  onCountertopBacksplashHeightChange,
  activeThreeDBacksplashId = null,
  onSetActiveThreeDBacksplash,
  backsplashEnabled = true,
  onBacksplashEnabledChange,
  roomType = "kitchen",
  onPlaceBathroomFixture,
  bathroomPaletteMode = "fixtures",
  initialBathroomRole,
  initialCategory,
  affiliateSlug,
  injectedBathroomRows,
  hardwareSelection = null,
  onSelectHardware,
  hardwareCabinets = [],
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  selected: SelectedSurface[];
  onToggle: (item: SelectedSurface) => void;
  /** Measured cart subtotal for selected surfaces, including area-based quantities. */
  estimatedSubtotal?: number | null;
  /**
   * Authoritative count of design lines this popup has contributed. Comes from the
   * same cart-line basis the cart is built from, so the footer can never claim more
   * than the design actually contains.
   */
  addedItemCount?: number | null;
  /** Price-locked countertop lines measured from the live rendered cabinet footprint. */
  countertopPriceLines?: Array<{
    name: string;
    qty: number;
    unitPrice: number | null;
    qtyNote?: string;
    needsReview?: boolean;
  }>;
  backsplashHeightMode?: "standard" | "full-height";
  onBacksplashHeightModeChange?: (mode: "standard" | "full-height") => void;
  /** How far the tile runs along each wall: stop at the upper cabinets (default) or run to the end of the base cabinets. */
  backsplashExtentMode?: "uppers" | "bases";
  onBacksplashExtentModeChange?: (mode: "uppers" | "bases") => void;
  countertopBacksplashHeightIn?: 0 | 2.5 | 3;
  onCountertopBacksplashHeightChange?: (height: 0 | 2.5 | 3) => void;
  /** The one selected tile/mosaic product currently dressing 3D wall segments. */
  activeThreeDBacksplashId?: number | null;
  onSetActiveThreeDBacksplash?: (item: SelectedSurface) => void;
  /** Keeps the selected wall tile available while including or excluding backsplash from this plan. */
  backsplashEnabled?: boolean;
  onBacksplashEnabledChange?: (enabled: boolean) => void;
  /** Keeps bathroom catalog choices isolated from kitchen-only fixture families. */
  roomType?: string;
  /** Places a source-measured toilet, bidet, or tub as a movable plan/3D fixture. */
  onPlaceBathroomFixture?: (item: SelectedSurface) => void;
  /** Selects either the bathroom finishes browser or the bathroom fixtures browser. */
  bathroomPaletteMode?: BathroomPaletteMode;
  /** Active family requested from a compact row or a guided checklist step. */
  initialBathroomRole?: RecommendedRole;
  /** Kitchen tab to open on, e.g. the countertop tab from the cart's "Choose" button. */
  initialCategory?: PelicanCategory | null;
  affiliateSlug?: string | null;
  /**
   * Pre-resolved bathroom catalog rows, keyed by role. Only a capture harness
   * passes this so a screenshot can show the real grid without a session;
   * production leaves it unset and reads the catalog through tRPC.
   */
  injectedBathroomRows?: Partial<Record<RecommendedRole, SelectedSurface[]>>;
  /** The design's current cabinet hardware pick, shown as selected in the Hardware tab. */
  hardwareSelection?: CatalogHardwareSelection | null;
  /** Applies a Hardware tab pick to the design. The Hardware tab shows only when this is passed. */
  onSelectHardware?: (selection: CatalogHardwareSelection) => void;
  /** Cabinets a hardware pick would be placed on. Oversized pulls are disabled. */
  hardwareCabinets?: readonly PlacedCabinet[];
}) {
  const hidePrices = useDesignerPricesHidden();
  const isBathroom = roomType === "bathroom";
  const [category, setCategory] = useState<PelicanCategory | "Preferred">(PELICAN_STOREFRONT_CATEGORIES[0]);
  const [bathroomRole, setBathroomRole] = useState<RecommendedRole>("bathroom-sink");
  // The Hardware tab sits after the Pelican categories in the kitchen palette.
  const [hardwareTab, setHardwareTab] = useState(false);
  const showHardwareTab = !isBathroom && Boolean(onSelectHardware);
  const hardwareActive = showHardwareTab && hardwareTab;
  useEffect(() => {
    if (open && isBathroom && initialBathroomRole) setBathroomRole(initialBathroomRole);
  }, [open, isBathroom, initialBathroomRole]);
  useEffect(() => {
    if (open && !isBathroom && initialCategory) { setCategory(initialCategory); setHardwareTab(false); }
  }, [open, isBathroom, initialCategory]);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [countertopSwatchFilter, setCountertopSwatchFilter] = useState<CountertopSwatchFilter>("all");
  const [bathroomFinish, setBathroomFinish] = useState<BathroomFixtureFinishFilter>("all");
  const [bathroomSize, setBathroomSize] = useState<BathroomFixtureSizeFilter>("all");
  const ALL_PELICAN_STYLES = "__all_pelican_styles__";
  const [styleFilter, setStyleFilter] = useState<string>(ALL_PELICAN_STYLES);
  /** Finish / size / drain side the shopper picked on each model card (exact catalog SKU id). */
  const [chosenVariantIds, setChosenVariantIds] = useState<Record<string, number>>({});
  const { products: preferredProducts } = usePreferredProducts();
  const bathroomSections = bathroomPaletteMode === "fixtures"
    ? BATHROOM_FIXTURE_RECOMMENDED_SECTIONS
    : BATHROOM_SURFACE_RECOMMENDED_SECTIONS;
  const activeBathroomRole = bathroomSections.some((section) => section.role === bathroomRole)
    ? bathroomRole
    : bathroomSections[0]!.role;

  // A dialog may stay mounted while the user switches from a Bathroom surfaces
  // launcher to a fixtures launcher. Always select an available family rather
  // than issuing a stale query from the other tab.
  useEffect(() => {
    if (!isBathroom || bathroomSections.some((section) => section.role === bathroomRole)) return;
    setBathroomRole(bathroomSections.find((section) => section.role === initialBathroomRole)?.role ?? bathroomSections[0]!.role);
  }, [bathroomRole, bathroomSections, initialBathroomRole, isBathroom]);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  // Every category is now browsable in full, so the palette does not ask the
  // server for a pre-filtered subset of categories.
  const availableCats = PELICAN_STOREFRONT_CATEGORIES;

  // Keep the active category valid as availability loads
  useEffect(() => {
    if (category !== "Preferred" && availableCats.length && !availableCats.includes(category)) {
      setCategory(availableCats[0]);
    }
  }, [availableCats, category]);

  // Every category reads the full storefront catalog. The server's `designer`
  // scope keeps only rows the 3D scene can already model, which left most of the
  // purchasable items unreachable. Visibility below keeps each tab to its own
  // family; a plank with no approved swatch tiles its catalog photo on the floor,
  // and a row with no measured geometry still joins the materials list.
  const browsingTileMosaic = (!isBathroom && category === "Tile & Mosaic")
    || (isBathroom && activeBathroomRole === "backsplash");
  const showingFloorMaterials = (!isBathroom && category === "Flooring")
    || (isBathroom && bathroomPaletteMode === "surfaces" && activeBathroomRole === "flooring");
  const catalogCategory = (browsingTileMosaic ? "Tile & Mosaic" : category) as PelicanCategory;
  const catalogInput = {
    category: catalogCategory,
    scope: "catalog" as const,
    search: isBathroom ? undefined : (debounced || undefined),
    affiliateSlug: affiliateSlug ?? undefined,
    limit: PAGE_LIMIT,
    offset: 0,
  };
  const { data, isLoading } = trpc.pelican.byCategory.useQuery(
    catalogInput,
    { enabled: open && (browsingTileMosaic || (!isBathroom && category !== "Preferred")) }
  );
  // The endpoint caps a page at 200 rows and several categories exceed that.
  const catalogPage2Enabled = Boolean(open && !isBathroom && category !== "Preferred" && (data?.total ?? 0) > (data?.items.length ?? 0));
  const { data: catalogPage2, isLoading: catalogPage2Loading } = trpc.pelican.byCategory.useQuery(
    { ...catalogInput, offset: PAGE_LIMIT },
    { enabled: catalogPage2Enabled },
  );
  const catalogPage3Enabled = Boolean(catalogPage2Enabled && (data?.total ?? 0) > PAGE_LIMIT * 2 && (catalogPage2?.items.length ?? 0) > 0);
  const { data: catalogPage3, isLoading: catalogPage3Loading } = trpc.pelican.byCategory.useQuery(
    { ...catalogInput, offset: PAGE_LIMIT * 2 },
    { enabled: catalogPage3Enabled },
  );
  const floorMosaicInput = {
    category: "Tile & Mosaic" as const,
    scope: "catalog" as const,
    affiliateSlug: affiliateSlug ?? undefined,
    limit: PAGE_LIMIT,
    offset: 0,
  };
  const { data: floorMosaicPage, isLoading: floorMosaicLoading } = trpc.pelican.byCategory.useQuery(
    floorMosaicInput,
    { enabled: open && showingFloorMaterials },
  );
  const floorMosaicPage2Enabled = Boolean(open && showingFloorMaterials && (floorMosaicPage?.total ?? 0) > (floorMosaicPage?.items.length ?? 0));
  const { data: floorMosaicPage2, isLoading: floorMosaicPage2Loading } = trpc.pelican.byCategory.useQuery(
    { ...floorMosaicInput, offset: PAGE_LIMIT },
    { enabled: floorMosaicPage2Enabled },
  );
  const { data: bathroomData, isLoading: bathroomLoading } = trpc.surfaces.recommended.useQuery(
    { role: activeBathroomRole, limit: activeBathroomRole === "flooring" ? 500 : PAGE_LIMIT, affiliateSlug: affiliateSlug ?? undefined },
    { enabled: open && isBathroom && !browsingTileMosaic },
  );
  // `surfaces.recommended` narrows each role by its own family text, so a few
  // priced bathroom rows never reach it (two toilets and the commercial flush
  // valves, for example). Read the family's own catalog as well and merge, so
  // every active item in the tab's family is listed.
  const bathroomFamilyCategory = (): PelicanCategory | null => {
    switch (activeBathroomRole) {
      case "toilet-bidet": return "Toilets & Bidets";
      case "shower-door":
      case "shower-surround":
      case "shower-system":
      case "shower-pan":
      case "shower-niche":
      case "bathroom-accessory": return "Shower & Bath";
      // The shower walls and floor reuse the existing tile rows.
      case "shower-tile": return "Tile & Mosaic";
      case "bathroom-sink":
      case "bathroom-faucet": return "Sinks & Faucets";
      default: return null;
    }
  };
  const bathroomFamily = bathroomFamilyCategory();
  const bathroomFamilyCatalog = trpc.pelican.byCategory.useQuery(
    { category: bathroomFamily ?? "Toilets & Bidets", scope: "catalog" as const, limit: PAGE_LIMIT, offset: 0, affiliateSlug: affiliateSlug ?? undefined },
    { enabled: open && isBathroom && bathroomFamily != null && !browsingTileMosaic },
  );
  const bathroomFamilyCatalogPage2Enabled = Boolean(bathroomFamilyCatalog.data && (bathroomFamilyCatalog.data.total ?? 0) > PAGE_LIMIT);
  const bathroomFamilyCatalogPage2 = trpc.pelican.byCategory.useQuery(
    { category: bathroomFamily ?? "Toilets & Bidets", scope: "catalog" as const, limit: PAGE_LIMIT, offset: PAGE_LIMIT, affiliateSlug: affiliateSlug ?? undefined },
    { enabled: open && isBathroom && bathroomFamily != null && !browsingTileMosaic && bathroomFamilyCatalogPage2Enabled },
  );
  // Vanity faucets are active and priced, but they sort after the 480-row
  // window `surfaces.recommended` reads. Search the catalog by the words in
  // their names so those rows still reach this tab.
  const bathroomFaucetSearchEnabled = open && isBathroom && activeBathroomRole === "bathroom-faucet";
  const bathroomFaucetByName = trpc.pelican.byCategory.useQuery(
    { category: "Sinks & Faucets", scope: "catalog", search: BATHROOM_FAUCET_CATALOG_SEARCHES[0], limit: 50, offset: 0, affiliateSlug: affiliateSlug ?? undefined },
    { enabled: bathroomFaucetSearchEnabled },
  );
  const vanityFaucetByName = trpc.pelican.byCategory.useQuery(
    { category: "Sinks & Faucets", scope: "catalog", search: BATHROOM_FAUCET_CATALOG_SEARCHES[1], limit: 50, offset: 0, affiliateSlug: affiliateSlug ?? undefined },
    { enabled: bathroomFaucetSearchEnabled },
  );
  const vesselFaucetByName = trpc.pelican.byCategory.useQuery(
    { category: "Sinks & Faucets", scope: "catalog", search: BATHROOM_FAUCET_CATALOG_SEARCHES[2], limit: 50, offset: 0, affiliateSlug: affiliateSlug ?? undefined },
    { enabled: bathroomFaucetSearchEnabled },
  );
  const tubFaucetByName = trpc.pelican.byCategory.useQuery(
    { category: "Sinks & Faucets", scope: "catalog", search: BATHROOM_FAUCET_CATALOG_SEARCHES[3], limit: 50, offset: 0, affiliateSlug: affiliateSlug ?? undefined },
    { enabled: bathroomFaucetSearchEnabled },
  );

  const selectedIds = useMemo(() => new Set(selected.map((s) => s.id)), [selected]);
  // The most recent kitchen sink: the package add-on is offered for the sink the
  // shopper just chose. A grid is never offered in the palette itself.
  const selectedSink = useMemo(
    () => [...selected].reverse().find((item) => surfaceRole(item) === "sink") ?? null,
    [selected],
  );
  const preferredIds = useMemo(
    () => preferredProducts.map((product) => product.id).filter(Number.isInteger),
    [preferredProducts],
  );
  const preferredQueryEnabled = open && category === "Preferred" && preferredIds.length > 0;
  const { data: verifiedPreferredProducts, isLoading: preferredProductsLoading } = trpc.surfaces.designerByIds.useQuery(
    { ids: preferredIds, affiliateSlug: affiliateSlug ?? undefined },
    { enabled: preferredQueryEnabled },
  );
  // Until cabinet-backend#27 deploys, designerByIds still drops a saved mosaic
  // or flooring plank that has no materialImageUrl. byIds is the same priced
  // catalog row without that gate; Tile & Mosaic and flooring-plank gaps are
  // merged in. After deploy, designerByIds returns those photo planks itself.
  const { data: catalogPreferredProducts, isLoading: catalogPreferredLoading } = trpc.surfaces.byIds.useQuery(
    { ids: preferredIds, affiliateSlug: affiliateSlug ?? undefined },
    { enabled: preferredQueryEnabled },
  );
  const preferredItems = useMemo(() => mergePreferredPaletteProducts(
    verifiedPreferredProducts ?? [],
    catalogPreferredProducts ?? [],
  ).map((product) => ({
      id: product.id,
      pelicanCode: product.pelicanCode,
      slug: product.slug,
      name: product.name,
      category: product.category,
      subCategory: product.subCategory,
      size: product.size,
      imageUrl: product.imageUrl,
      materialImageUrl: product.materialImageUrl,
      description: pelicanSinkCatalogDescription(product.pelicanCode) ?? product.description ?? null,
      sellPrice: product.sellPrice,
      showInDesigner: product.showInDesigner,
      isActive: product.isActive,
      ...readDesignerRenderFlags(product),
      coverageSqFt: flooringCartonFacts(product)?.sqFtPerBox ?? null,
      piecesPerBox: flooringCartonFacts(product)?.piecesPerBox ?? null,
      unsupportedOverhangLimitIn: product.unsupportedOverhangLimitIn ?? null,
      ...pelicanSinkMeasurementFields(product),
    })), [catalogPreferredProducts, verifiedPreferredProducts]);
  const categoryItems = useMemo(
    () => concatCatalogPages<SelectedSurface>([
      data?.items as SelectedSurface[] | undefined,
      catalogPage2?.items as SelectedSurface[] | undefined,
      catalogPage3?.items as SelectedSurface[] | undefined,
    ]),
    [catalogPage2?.items, catalogPage3?.items, data?.items],
  );
  const floorMosaics = useMemo(
    () => (showingFloorMaterials
      ? floorCapableMosaics(concatCatalogPages([floorMosaicPage?.items, floorMosaicPage2?.items]))
      : []) as SelectedSurface[],
    [floorMosaicPage?.items, floorMosaicPage2?.items, showingFloorMaterials],
  );
  const faucetCatalogItems = [
    ...(bathroomFaucetByName.data?.items ?? []),
    ...(vanityFaucetByName.data?.items ?? []),
    ...(vesselFaucetByName.data?.items ?? []),
    ...(tubFaucetByName.data?.items ?? []),
  ] as SelectedSurface[];
  // Every bathroom tab shows only its own product type. The dialog's candidate
  // rows arrive from several queries (a role filter, the family category, and four
  // name searches), so a wrong-family row could reach this list by any of them.
  // This is the last gate, and it is driven by product identity — the exact SKU
  // tables and verified per-SKU profiles — not by the vendor's import bucket.
  const tabBathroomRows = <T extends { pelicanCode?: string | null; name?: string | null; description?: string | null; category?: string | null; subCategory?: string | null }>(
    rows: readonly T[],
  ): T[] => filterRowsForBathroomTab(rows, activeBathroomRole as Parameters<typeof filterRowsForBathroomTab>[1]);
  // Rows a test harness injects are already keyed to this tab by role, so they
  // bypass the gate: they exist precisely to show a tab's own family without a
  // catalog session.
  const injectedRows = isBathroom ? injectedBathroomRows?.[activeBathroomRole] : undefined;
  const bathroomRows = injectedRows ?? (isBathroom && activeBathroomRole === "bathroom-faucet"
    ? mergeBathroomFaucetRows((bathroomData ?? []) as SelectedSurface[], faucetCatalogItems)
    : (() => {
      const familyRows = [
        ...((bathroomFamilyCatalog.data?.items ?? []) as SelectedSurface[]),
        ...((bathroomFamilyCatalogPage2.data?.items ?? []) as SelectedSurface[]),
      ];
      if (familyRows.length === 0) return (bathroomData ?? []) as SelectedSurface[];
      const byId = new Map<number, SelectedSurface>();
      for (const row of (bathroomData ?? []) as SelectedSurface[]) byId.set(row.id, row);
      for (const row of familyRows) if (!byId.has(row.id)) byId.set(row.id, row);
      return Array.from(byId.values());
    })());
  // The tab gate runs for every bathroom tab, including faucets. Injected rows are
  // already keyed to their tab by role, so they skip it.
  const gatedBathroomRows = isBathroom && !injectedRows ? tabBathroomRows(bathroomRows) : bathroomRows;
  const baseItems: SelectedSurface[] = (isBathroom
    ? (browsingTileMosaic ? categoryItems : gatedBathroomRows)
    : category === "Preferred"
      ? preferredItems
      : categoryItems).map((item) => (
    withPelicanSinkCatalogCopy(isBathroom
      ? { ...item, imageUrl: bathroomFixtureCardImage(item.pelicanCode, item.imageUrl) }
      : item)
  ));
  const items: SelectedSurface[] = showingFloorMaterials
    ? concatCatalogPages([baseItems, floorMosaics])
    : baseItems;
  const paletteLoading = isBathroom
    ? (browsingTileMosaic ? isLoading || (catalogPage2Enabled && catalogPage2Loading) : bathroomLoading || (bathroomFamilyCatalog.isLoading) || (bathroomFamilyCatalogPage2Enabled && bathroomFamilyCatalogPage2.isLoading) || (bathroomFaucetSearchEnabled && (bathroomFaucetByName.isLoading || vanityFaucetByName.isLoading || vesselFaucetByName.isLoading || tubFaucetByName.isLoading)) || (showingFloorMaterials && (floorMosaicLoading || (floorMosaicPage2Enabled && floorMosaicPage2Loading))))
    : category === "Preferred"
      ? preferredProductsLoading || catalogPreferredLoading
      : isLoading
        || (catalogPage2Enabled && catalogPage2Loading)
        || (catalogPage3Enabled && catalogPage3Loading)
        || (showingFloorMaterials && (floorMosaicLoading || (floorMosaicPage2Enabled && floorMosaicPage2Loading)));
  const selectedBathroomFixture = useMemo(() => {
    if (!isBathroom || bathroomPaletteMode !== "fixtures") return null;
    const match = selected.find((item) => Boolean(
      verifiedPelicanBathroomFixtureProfile(item.pelicanCode)
      || /faucet|tap|valve/i.test(`${item.name} ${item.category} ${item.subCategory ?? ""}`),
    ));
    if (!match) return null;
    // The grid already shows the corrected Pelican name; the banner must show the
    // same one. The stored row still carries the imported StoneCreek "Farmhouse
    // Apron-Front" wording for every PL-3xxx basin, so reading `selected` raw put
    // a kitchen farmhouse title over an 18" x 13" undermount vanity sink.
    return {
      ...match,
      ...withPelicanSinkCatalogCopy(match),
      imageUrl: bathroomFixtureCardImage(match.pelicanCode, match.imageUrl),
    };
  }, [bathroomPaletteMode, isBathroom, selected]);
  const selectedBacksplash = useMemo(() => {
    const backsplashSelections = selected.filter((item) => item.category === "Tile & Mosaic");
    return backsplashSelections.find((item) => item.id === activeThreeDBacksplashId)
      ?? backsplashSelections[0]
      ?? null;
  }, [activeThreeDBacksplashId, selected]);
  const visibleItems = useMemo(() => {
    const searched = isBathroom
      ? !debounced
        ? items
        : items.filter((item) => `${item.name} ${item.subCategory ?? ""} ${item.size ?? ""}`.toLowerCase().includes(debounced.toLowerCase()))
      : category !== "Preferred" || !debounced
        ? items
        : items.filter((item) => `${item.name} ${item.subCategory ?? ""} ${item.size ?? ""}`.toLowerCase().includes(debounced.toLowerCase()));
    const compatible = searched.filter((item) => isDesignerPaletteItemVisible(item as DesignerPaletteRow, {
      isBathroom,
      // A verified sink, faucet, toilet, bidet, tub, or shower fixture stays in
      // the palette even when Pelican's imported subcategory files it under an
      // accessories bucket (tubs are stored that way today).
      hasVerifiedFixtureProfile: (code) => hasVerifiedPelicanFixtureProfile(code)
        || verifiedPelicanBathroomFixtureProfile(code) != null,
      // Countertops stay selectable without a swatch. The swatch chips only
      // narrow that full set. A slab with no approved swatch is shown in 3D
      // from its own catalog photo.
      matchesCountertopSwatch: (candidate) => matchesCountertopSwatchFilter(candidate, countertopSwatchFilter),
    }) && flooringRowHasVisual(item, items));
    return isBathroom && bathroomPaletteMode === "fixtures"
      ? filterBathroomFixtureItems(compatible, bathroomFinish, bathroomSize)
      : compatible;
  }, [bathroomFinish, bathroomPaletteMode, bathroomSize, category, countertopSwatchFilter, debounced, isBathroom, items]);
  // One card per model. Saved favorites stay one card per exact SKU so a favorite
  // is never merged with siblings the shopper did not save.
  const allConfigurations = useMemo<PelicanConfiguration<SelectedSurface>[]>(() => (
    !isBathroom && category === "Preferred"
      ? visibleItems.flatMap((item) => groupPelicanConfigurations([item]))
      : groupPelicanConfigurations(visibleItems)
  ), [category, isBathroom, visibleItems]);
  const styleOptions = useMemo(() => pelicanConfigurationStyles(allConfigurations), [allConfigurations]);
  const activeStyle = styleOptions.includes(styleFilter) ? styleFilter : ALL_PELICAN_STYLES;
  const configurations = useMemo(
    () => activeStyle === ALL_PELICAN_STYLES ? allConfigurations : allConfigurations.filter((entry) => entry.style === activeStyle),
    [activeStyle, allConfigurations],
  );
  const countertopSwatchCounts = useMemo(() => {
    const countertops = items.filter((item) => item.category === "Quartz Slabs (Countertops)");
    const ready = countertops.filter((item) => matchesCountertopSwatchFilter(item, "swatch-ready")).length;
    return { all: countertops.length, ready, pending: countertops.length - ready };
  }, [items]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="surfaces-fixtures-dialog" className="!flex h-[min(92dvh,860px)] max-h-[calc(100dvh-0.75rem)] w-[min(1100px,calc(100vw-0.75rem))] max-w-[calc(100vw-0.75rem)] min-h-0 flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b border-border px-4 py-3 sm:px-6 sm:py-4">
          <DialogTitle className="flex items-center gap-2 text-base sm:text-lg">
            <Waves className="h-5 w-5 text-[var(--color-gold)]" /> {isBathroom ? bathroomPaletteMode === "fixtures" ? "Bathroom Fixtures" : "Bathroom Surfaces" : "Surfaces & Fixtures"}
          </DialogTitle>
          <DialogDescription className="hidden sm:block text-xs sm:text-sm">
            {isBathroom
              ? bathroomPaletteMode === "fixtures"
                ? "Browse active, source-priced Pelican bathroom fixtures only. Source-measured toilets, bidets, and tubs can be placed and moved in Floor Plan and 3D; verified vanity basins and faucets install through a compatible vanity base."
                : "Browse active, source-priced Pelican bathroom countertops, flooring, and wall tile only. Bathroom fixtures are intentionally kept in the Fixtures tab."
              : "Add source-ready Pelican finishes and fixtures to this design. A new flooring or backsplash choice replaces the prior material everywhere in the final kitchen."}
          </DialogDescription>
        </DialogHeader>

        {/* Category tabs + search */}
        <div className="shrink-0 flex flex-col gap-2 sm:gap-3 border-b border-border px-4 py-2 sm:px-6 sm:py-3">
          <div className="flex flex-wrap gap-2 pb-1">
            {!isBathroom && preferredItems.length > 0 && (
              <Button
                size="sm"
                variant={!hardwareActive && category === "Preferred" ? "default" : "outline"}
                className="h-10 min-h-10 shrink-0 whitespace-nowrap px-3 text-xs sm:h-8"
                onClick={() => { setCategory("Preferred"); setHardwareTab(false); }}
              >
                Preferred ({preferredItems.length})
              </Button>
            )}
            {isBathroom ? bathroomSections.map((section) => (
              <Button
                key={section.role}
                size="sm"
                variant={section.role === activeBathroomRole ? "default" : "outline"}
                className="h-10 min-h-10 shrink-0 whitespace-nowrap px-3 text-xs sm:h-8"
                onClick={() => {
                  if (section.role === activeBathroomRole) return;
                  // Switching tabs starts a fresh search. Leaving the previous
                  // tab's query in place made the new tab look empty (or, worse,
                  // re-filtered its rows by a word from another product family).
                  setBathroomRole(section.role);
                  setSearch("");
                  setDebounced("");
                  setBathroomFinish("all");
                  setBathroomSize("all");
                  setStyleFilter(ALL_PELICAN_STYLES);
                }}
              >
                {section.label}
              </Button>
            )) : availableCats.map((c) => (
              <Button
                key={c}
                size="sm"
                variant={!hardwareActive && c === category ? "default" : "outline"}
                className="h-10 min-h-10 shrink-0 whitespace-nowrap px-3 text-xs sm:h-8"
                onClick={() => { setCategory(c); setHardwareTab(false); }}
              >
                {c}
              </Button>
            ))}
            {showHardwareTab && (
              <Button
                size="sm"
                data-testid="surfaces-hardware-tab"
                variant={hardwareActive ? "default" : "outline"}
                className="h-10 min-h-10 shrink-0 whitespace-nowrap px-3 text-xs sm:h-8"
                title={STONE_CREEK_HARDWARE_LABEL}
                onClick={() => setHardwareTab(true)}
              >
                Hardware
              </Button>
            )}
          </div>
          <div className="flex flex-col gap-2 lg:flex-row">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={hardwareActive ? `Search ${STONE_CREEK_HARDWARE_LABEL}…` : isBathroom ? bathroomPaletteMode === "fixtures" ? "Search bathroom fixtures…" : "Search bathroom surfaces…" : category === "Preferred" ? "Search preferred products…" : `Search ${category.toLowerCase()}…`}
                className="pl-9"
              />
            </div>
            {!hardwareActive && styleOptions.length > 1 && (
              <Select value={activeStyle} onValueChange={setStyleFilter}>
                <SelectTrigger data-testid="pelican-style-filter" aria-label="Filter Pelican products by style" className="w-full sm:w-[210px]">
                  <SelectValue placeholder="All styles" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_PELICAN_STYLES}>All styles</SelectItem>
                  {styleOptions.map((style) => <SelectItem key={style} value={style}>{style}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
            {!hardwareActive && !isBathroom && category === "Quartz Slabs (Countertops)" && (
              <Select value={countertopSwatchFilter} onValueChange={(value) => setCountertopSwatchFilter(value as CountertopSwatchFilter)}>
                <SelectTrigger data-testid="countertop-swatch-filter" aria-label="Filter countertop 3D material readiness" className="w-full sm:w-[244px]">
                  <SelectValue placeholder="Filter 3D material readiness" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All countertop options ({countertopSwatchCounts.all})</SelectItem>
                  <SelectItem value="swatch-ready">3D material swatch ready ({countertopSwatchCounts.ready})</SelectItem>
                  <SelectItem value="swatch-pending">No uploaded swatch ({countertopSwatchCounts.pending})</SelectItem>
                </SelectContent>
              </Select>
            )}
            {isBathroom && bathroomPaletteMode === "fixtures" && (
              <>
                <div data-testid="bathroom-fixture-finish-filter" aria-label="Filter bathroom fixtures by finish" className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 rounded-lg border border-border bg-white p-1.5">
                  <span className="px-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Finish</span>
                  {BATHROOM_FIXTURE_FINISH_CHIPS.map((chip) => (
                    <button
                      key={chip.value}
                      type="button"
                      aria-pressed={bathroomFinish === chip.value}
                      onClick={() => setBathroomFinish(chip.value)}
                      className={`inline-flex min-h-7 items-center gap-1 rounded-full border px-2 py-1 text-[10px] font-medium transition-colors ${bathroomFinish === chip.value ? "border-[var(--color-gold)] bg-[var(--color-gold)]/15 text-foreground ring-1 ring-[var(--color-gold)]/40" : "border-border text-muted-foreground hover:border-[var(--color-gold)]/60 hover:text-foreground"}`}
                    >
                      <span className="h-3 w-3 shrink-0 rounded-full border border-black/15" style={{ background: chip.swatch }} />
                      {chip.label}
                    </button>
                  ))}
                </div>
                <Select value={bathroomSize} onValueChange={(value) => setBathroomSize(value as BathroomFixtureSizeFilter)}>
                  <SelectTrigger data-testid="bathroom-fixture-size-filter" aria-label="Filter bathroom fixtures by first listed size" className="w-full sm:w-[160px]">
                    <SelectValue placeholder="Size" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All sizes</SelectItem>
                    {activeBathroomRole === "bathtub" && <SelectItem value="tub-59">59-inch tubs</SelectItem>}
                    {activeBathroomRole === "bathtub" && <SelectItem value="tub-67">67-inch tubs</SelectItem>}
                    <SelectItem value="up-to-24">Up to 24 in.</SelectItem>
                    <SelectItem value="25-to-36">25–36 in.</SelectItem>
                    <SelectItem value="37-plus">37 in. and up</SelectItem>
                  </SelectContent>
                </Select>
              </>
            )}
          </div>
        </div>

        {/* Grid */}
        <ScrollArea className="min-h-0 flex-1">
          <div className="px-6 py-4">
            {hardwareActive && onSelectHardware ? (
              <StoneCreekHardwareGrid
                open={open}
                search={debounced}
                affiliateSlug={affiliateSlug}
                value={hardwareSelection}
                onSelect={onSelectHardware}
                hidePrices={hidePrices}
                cabinets={hardwareCabinets}
              />
            ) : (<>
            {/* Tall explanatory panels live inside the scroll area so a short window keeps
                the tabs and search pinned and still has room to scroll to the cards. */}
            <div data-testid="surfaces-scroll-panels" className="mb-4 flex flex-col gap-2 empty:hidden sm:gap-3">
              {!isBathroom && category === "Preferred" && (
                <p className="text-[10px] leading-relaxed text-muted-foreground">Saved favorites remain in your catalog list. This Designer view shows only favorites that are active, priced, Designer-enabled, and verified for an exact material or fixture role.</p>
              )}
              {!isBathroom && category === "Sinks & Faucets" && (
                <p className="text-[10px] leading-relaxed text-muted-foreground">Only fixtures with a source-verified 3D profile are shown here. Choose a sink and faucet through a compatible sink base to place their measured 3D models in the kitchen; adding an item here also retains it in the quote.</p>
              )}
              {((!isBathroom && category === "Tile & Mosaic") || (isBathroom && bathroomPaletteMode === "surfaces" && activeBathroomRole === "backsplash")) && (onBacksplashHeightModeChange || onCountertopBacksplashHeightChange) && (
                <div className="grid gap-2 rounded-lg border border-[#a87f33]/30 bg-[#fffaf0] p-2.5 text-xs sm:grid-cols-2">
                  {!isBathroom && onBacksplashEnabledChange && (
                    <div data-testid="backsplash-enabled-control" className="sm:col-span-2 flex flex-col gap-1.5 rounded-md border border-[#a87f33]/20 bg-white/70 p-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-center gap-2">
                        {selectedBacksplash ? (
                          <div
                            data-testid="backsplash-selected-swatch"
                            className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded border border-[#a87f33]/35 bg-stone-100 shadow-inner"
                            title={`Selected backsplash: ${selectedBacksplash.name}`}
                            aria-label={`Selected backsplash preview: ${selectedBacksplash.name}`}
                          >
                            {selectedBacksplash.materialImageUrl || selectedBacksplash.imageUrl ? (
                              <img
                                src={selectedBacksplash.materialImageUrl || selectedBacksplash.imageUrl || undefined}
                                alt=""
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <span aria-hidden className="h-5 w-5 rounded-sm border border-stone-400/60 bg-[repeating-linear-gradient(135deg,#d6d3d1_0_3px,#f5f5f4_3px_6px)]" />
                            )}
                          </div>
                        ) : (
                          <div data-testid="backsplash-selected-swatch-empty" aria-label="No backsplash selected" className="grid h-9 w-9 shrink-0 place-items-center rounded border border-dashed border-stone-400 bg-stone-50 text-[9px] font-semibold text-stone-500">Tile</div>
                        )}
                        <div className="min-w-0">
                          <div className="text-[10px] font-semibold uppercase tracking-wide text-[#60491b]">Backsplash</div>
                          <p className="text-[10px] leading-relaxed text-muted-foreground">{selectedBacksplash ? <><span className="font-medium text-foreground">{selectedBacksplash.name}</span> stays selected while Off removes it from this plan’s display and calculated surface/material amounts.</> : "Choose a wall tile to preview it here. Off removes a selected tile from this plan while keeping the choice ready to turn back on."}</p>
                        </div>
                      </div>
                      <div className="flex shrink-0 gap-1.5" role="group" aria-label="Backsplash option">
                        <Button type="button" size="sm" variant={backsplashEnabled ? "default" : "outline"} aria-pressed={backsplashEnabled} className="h-8 min-w-11 px-2 text-[11px]" onClick={() => onBacksplashEnabledChange(true)}>On</Button>
                        <Button type="button" size="sm" variant={!backsplashEnabled ? "default" : "outline"} aria-pressed={!backsplashEnabled} className="h-8 min-w-11 px-2 text-[11px]" onClick={() => onBacksplashEnabledChange(false)}>Off</Button>
                      </div>
                    </div>
                  )}
                  <div>
                    <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#60491b]">Wall tile coverage</div>
                    <div className="flex flex-wrap gap-1.5">
                      <Button type="button" size="sm" variant={backsplashHeightMode === "standard" ? "default" : "outline"} className="h-7 px-2 text-[11px]" onClick={() => onBacksplashHeightModeChange?.("standard")}>Standard to uppers</Button>
                      <Button type="button" size="sm" variant={backsplashHeightMode === "full-height" ? "default" : "outline"} className="h-7 px-2 text-[11px]" onClick={() => onBacksplashHeightModeChange?.("full-height")}>Full height to ceiling</Button>
                    </div>
                  </div>
                  {onBacksplashExtentModeChange && (isBathroom || backsplashEnabled) && (
                    <div data-testid="backsplash-extent-control">
                      <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#60491b]">Backsplash runs to:</div>
                      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Backsplash runs to">
                        <Button type="button" size="sm" variant={backsplashExtentMode === "uppers" ? "default" : "outline"} aria-pressed={backsplashExtentMode === "uppers"} data-testid="backsplash-extent-uppers" className="h-7 px-2 text-[11px]" onClick={() => onBacksplashExtentModeChange("uppers")}>Upper cabinets</Button>
                        <Button type="button" size="sm" variant={backsplashExtentMode === "bases" ? "default" : "outline"} aria-pressed={backsplashExtentMode === "bases"} data-testid="backsplash-extent-bases" className="h-7 px-2 text-[11px]" onClick={() => onBacksplashExtentModeChange("bases")}>End of base cabinets</Button>
                      </div>
                    </div>
                  )}
                  <div>
                    <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#60491b]">Countertop rear upstand</div>
                    <div className="flex flex-wrap gap-1.5">
                      {([0, 2.5, 3] as const).map((height) => (
                        <Button key={height} type="button" size="sm" variant={countertopBacksplashHeightIn === height ? "default" : "outline"} className="h-7 px-2 text-[11px]" onClick={() => onCountertopBacksplashHeightChange?.(height)}>
                          {height === 0 ? "None" : `${height}\" upstand`}
                        </Button>
                      ))}
                    </div>
                  </div>
                  <p className="sm:col-span-2 text-[10px] leading-relaxed text-muted-foreground">12-inch wall tile is continuous only above countertop-supported cabinet and appliance runs. Standard ends at upper cabinets; a range continues to its hood. Full-height coverage increases material quantity and price.</p>
                </div>
              )}
              {((!isBathroom && category === "Quartz Slabs (Countertops)") || (isBathroom && bathroomPaletteMode === "surfaces" && activeBathroomRole === "countertop")) && countertopPriceLines.length > 0 && !hidePrices && (
                <div data-testid="countertop-priced-coverage" className="rounded-lg border border-[#a87f33]/30 bg-[#fffaf0] p-2.5 text-xs">
                  <div className="mb-1 font-semibold text-[#60491b]">Measured countertop pricing</div>
                  <div className="space-y-1 text-muted-foreground">
                    {countertopPriceLines.map((line) => (
                      <p key={`${line.name}:${line.qty}:${line.unitPrice ?? "pending"}`}>
                        <span className="font-medium text-foreground">{line.name}</span>
                        {line.needsReview ? (
                          <span data-testid="countertop-slab-needs-review"> — {line.qtyNote ?? "Needs review: slab count was not calculated."}</span>
                        ) : line.qtyNote ? ` — ${line.qtyNote}` : ` — ${line.qty} ${line.qty === 1 ? "slab" : "slabs"}`}
                        {line.needsReview ? "" : line.unitPrice != null ? ` · ${formatPrice(line.unitPrice * line.qty)}` : " · pricing pending"}
                      </p>
                    ))}
                  </div>
                  <p className="mt-1.5 text-[10px] leading-relaxed text-muted-foreground">The bar extension across a drywall pony wall is included in this measured coverage. Supplier pricing is per whole slab, so the total changes when that added coverage requires another slab.</p>
                </div>
              )}
              {showingFloorMaterials && (
                <p data-testid="flooring-selection-availability" className="text-[10px] leading-relaxed text-muted-foreground">Every active, source-priced flooring plank and floor tile is listed. Mosaics marked Use as floor tile are included here and stay available as wall backsplash. Molding, trim, and underlayment are finishing accessories and stay out of this palette. A plank without an approved repeatable swatch is shown in 3D from its catalog photo, tiled to the floor; a plank with no catalog photo stays on the neutral preview.</p>
              )}
              {((!isBathroom && category === "Quartz Slabs (Countertops)") || (isBathroom && bathroomPaletteMode === "surfaces" && activeBathroomRole === "countertop")) && (
                <p data-testid="countertop-selection-availability" className="text-[10px] leading-relaxed text-muted-foreground">All active, source-priced countertop products are available to select and quote. A product without an approved repeatable slab swatch remains accurately priced. Its own catalog photo is tiled across the 3D counters. A product with no catalog photo stays on the neutral preview.</p>
              )}
              {isBathroom && bathroomPaletteMode === "fixtures" && selectedBathroomFixture && (
                <section data-testid="selected-bathroom-fixture-preview" aria-label="Selected bathroom fixture preview" className="grid grid-cols-[5rem_minmax(0,1fr)] gap-3 rounded-xl border border-[var(--color-gold)]/45 bg-[#fffaf0] p-2.5">
                  <div className="flex aspect-square items-center justify-center overflow-hidden rounded-lg border border-[var(--color-gold)]/25 bg-white">
                    {selectedBathroomFixture.imageUrl ? (
                      <img src={bathroomFixtureCardImage(selectedBathroomFixture.pelicanCode, selectedBathroomFixture.imageUrl) ?? selectedBathroomFixture.imageUrl} alt={`${selectedBathroomFixture.name} selected preview`} className="h-full w-full object-contain" />
                    ) : (
                      <Waves className="h-6 w-6 text-[var(--color-gold)]" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-xs font-semibold text-foreground">Selected fixture</p>
                      <Badge variant="secondary" className="text-[10px]">{BATHROOM_FIXTURE_FINISH_CHIPS.find((chip) => chip.value === bathroomFixtureFinishFilter(selectedBathroomFixture))?.label ?? "Other"}</Badge>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-sm font-semibold leading-snug text-[var(--color-navy)]">{selectedBathroomFixture.name}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">{selectedBathroomFixture.size ?? "Source size on file"}{selectedBathroomFixture.pelicanCode ? ` · ${selectedBathroomFixture.pelicanCode}` : ""}</p>
                    {!hidePrices && <p className="mt-1 text-xs font-bold text-[var(--color-navy)]">{formatPrice(selectedBathroomFixture.sellPrice)}</p>}
                  </div>
                </section>
              )}
            </div>
            {paletteLoading ? (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-44 w-full rounded-lg" />
                ))}
              </div>
            ) : configurations.length === 0 ? (
              <div className="py-14 text-center text-sm text-muted-foreground">
                {isBathroom ? "No source-priced bathroom fixtures match your search." : category === "Preferred" ? "No saved products currently meet the verified Designer gate." : `No ${category.toLowerCase()} items match your search.`}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                {configurations.map((configuration) => {
                  const displayVariant = pelicanDisplayVariant(configuration, selectedIds, chosenVariantIds[configuration.key]);
                  const p: any = displayVariant.item;
                  const hasVariants = configuration.variants.length > 1;
                  const gradient =
                    CATEGORY_GRADIENT[p.category] ?? "linear-gradient(135deg,#e5e7eb,#cbd5e1)";
                  const hasThreeDMaterialRole = /floor|tile|mosaic|backsplash|countertop|quartz|slab/i.test(`${p.category ?? ""} ${p.subCategory ?? ""}`);
                  const hasApprovedMaterialSwatch = designerMaterialRenderReady(p);
                  const suppliedFloorTexture = flooringSuppliedTextureUrl(p, items);
                  const dedicatedCountertop = countertopHasDedicatedMaterial(p);
                  const countertopPhotoPreview = countertopFollowsCatalogPhoto(p);
                  const floorTextureReady = hasApprovedMaterialSwatch || Boolean(suppliedFloorTexture) || dedicatedCountertop;
                  const flooringPhotoPreview = flooringFollowsCatalogPhoto(p);
                  const cardPhoto = flooringCardPhotoUrl(p) || suppliedFloorTexture;
                  const isBacksplash = p.category === "Tile & Mosaic";
                  const floorMosaic = showingFloorMaterials && isMosaicCatalogItem(p);
                  const isActiveThreeDBacksplash = isBacksplash && !floorMosaic && activeThreeDBacksplashId === p.id;
                  const item: SelectedSurface = {
                    id: p.id,
                    pelicanCode: p.pelicanCode,
                    slug: p.slug,
                    name: p.name,
                    category: p.category,
                    subCategory: p.subCategory,
                    size: p.size,
                    imageUrl: p.imageUrl || cardPhoto,
                    materialImageUrl: p.materialImageUrl || suppliedFloorTexture,
                    ...readDesignerRenderFlags(p),
                    ...(suppliedFloorTexture ? { designerRenderReady: true, hasSwatch: true } : {}),
                    description: pelicanSinkCatalogDescription(p.pelicanCode) ?? p.description ?? null,
                    sellPrice: p.sellPrice,
                    coverageSqFt: flooringCartonFacts(p)?.sqFtPerBox ?? null,
                    piecesPerBox: flooringCartonFacts(p)?.piecesPerBox ?? null,
                    unsupportedOverhangLimitIn: p.unsupportedOverhangLimitIn == null ? null : Number(p.unsupportedOverhangLimitIn),
                    ...(floorMosaic ? { installedAs: "flooring" as const } : {}),
                    ...pelicanSinkMeasurementFields(p),
                  };
                  const isSel = floorMosaic
                    ? selected.some((surface) => surface.id === p.id && surfaceRole(surface) === "flooring")
                    : isBacksplash
                      ? selected.some((surface) => surface.id === p.id && surfaceRole(surface) === "backsplash")
                      : selectedIds.has(p.id);
                  const siblingSelected = isSel ? undefined : configuration.variants.find((entry) => selectedIds.has(entry.item.id));
                  const bathroomFixtureProfile = isBathroom
                    ? verifiedPelicanBathroomFixtureProfile(item.pelicanCode)
                    : null;
                  const specificationUrl = verifiedSurfaceSpecificationUrl(item);
                  // One countertop, floor and wall tile are already replaced by choosing another;
                  // everything else (sinks, faucets, fixtures) swaps a selected sibling finish
                  // for the new one instead of adding a second copy of the same product.
                  const replacesPrevious = p.category === "Quartz Slabs (Countertops)" || p.category === "Flooring" || p.category === "Tile & Mosaic";
                  const choose = () => {
                    if (!isSel && !replacesPrevious) {
                      for (const sibling of pelicanSelectedSiblings(configuration, displayVariant, selectedIds)) {
                        onToggle(sibling as SelectedSurface);
                      }
                    }
                    onToggle(item);
                  };
                  return (
                    <div
                      key={configuration.key}
                      role="button"
                      tabIndex={0}
                      aria-label={`${isSel ? "Remove" : "Select"} ${configuration.label}${hasVariants ? ` — ${displayVariant.label}` : ""}`}
                      data-testid={`surface-card-${p.id}`}
                      onClick={choose}
                      onKeyDown={(event) => {
                        if (event.target !== event.currentTarget) return;
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          choose();
                        }
                      }}
                      className={`touch-manipulation cursor-pointer overflow-hidden rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-gold)] ${
                        isSel ? "border-[var(--color-gold)] ring-1 ring-[var(--color-gold)]/40" : "border-border"
                      }`}
                    >
                      <div className="relative aspect-[4/3] w-full">
                        {cardPhoto ? (
                          <img src={bathroomFixtureCardImage(p.pelicanCode, cardPhoto) ?? cardPhoto} alt={`${configuration.label}${hasVariants ? ` in ${displayVariant.label}` : ""}`} className="h-full w-full object-contain" />
                        ) : (
                          <div
                            className="flex h-full w-full items-center justify-center"
                            style={{ background: gradient }}
                          >
                            <span className="px-2 text-center text-[10px] font-medium uppercase tracking-wide text-black/40">
                              {p.category}
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="space-y-1 p-2.5">
                        <p className="truncate text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{configuration.eyebrow}</p>
                        <div className="line-clamp-2 min-h-[2.25rem] text-xs font-semibold leading-snug">
                          {configuration.label}
                        </div>
                        <MosaicApplicationBadge product={p} />
                        {hasVariants && (
                          <PelicanVariantSelect
                            configuration={configuration}
                            value={displayVariant}
                            onChange={(variantId) => setChosenVariantIds((current) => ({ ...current, [configuration.key]: variantId }))}
                          />
                        )}
                        {(p.size || p.pelicanCode) && (
                          <div className="truncate text-[11px] text-muted-foreground">{[p.size, p.pelicanCode].filter(Boolean).join(" · ")}</div>
                        )}
                        {pelicanSinkCatalogDescription(p.pelicanCode) && (
                          <p data-testid={`surface-catalog-description-${p.id}`} className="line-clamp-4 text-[11px] leading-snug text-muted-foreground">
                            {pelicanSinkCatalogDescription(p.pelicanCode)}
                          </p>
                        )}
                        <FlooringCartonFacts product={p} testId={`flooring-carton-facts-${p.id}`} />
                        {siblingSelected && (
                          <p data-testid={`surface-sibling-selected-${p.id}`} className="text-[10px] font-medium leading-snug text-[#8a6828]">In your design: {siblingSelected.label}</p>
                        )}
                        {hasThreeDMaterialRole && (
                          <p data-testid={`surface-material-readiness-${p.id}`} className={`text-[10px] font-medium leading-snug ${floorTextureReady || countertopPhotoPreview || flooringPhotoPreview ? "text-emerald-700" : "text-amber-800"}`}>
                            {floorTextureReady ? "3D material swatch ready" : countertopPhotoPreview ? "3D counter follows this product photo" : flooringPhotoPreview ? "3D floor follows this product photo" : "3D material swatch pending — neutral preview"}
                          </p>
                        )}
                        {isBathroom && (activeBathroomRole === "toilet-bidet" || activeBathroomRole === "bathtub" || activeBathroomRole === "shower-door" || activeBathroomRole === "shower-surround" || bathroomFixtureProfile?.kind === "floor-tub-filler") && (
                          <p data-testid={`bathroom-fixture-placement-${p.id}`} className={`text-[10px] font-medium leading-snug ${bathroomFixtureProfile ? "text-emerald-700" : "text-amber-800"}`}>
                            {pelicanBathroomFixturePlacementText(item.pelicanCode)}
                          </p>
                        )}
                        {isSel && isBacksplash && onSetActiveThreeDBacksplash && (
                          <Button
                            type="button"
                            size="sm"
                            variant={isActiveThreeDBacksplash ? "default" : "outline"}
                            className="h-7 w-full text-[11px]"
                            data-testid={`surface-use-in-3d-${p.id}`}
                            disabled={isActiveThreeDBacksplash}
                            onClick={(event) => { event.stopPropagation(); onSetActiveThreeDBacksplash(item); }}
                          >
                            {isActiveThreeDBacksplash ? "Final 3D wall material" : "Use in 3D wall"}
                          </Button>
                        )}
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-sm font-bold text-[var(--color-navy)] dark:text-foreground">
                            {hidePrices ? null : formatPrice(p.sellPrice)}
                          </span>
                          <Button
                            size="sm"
                            variant={isSel ? "secondary" : "default"}
                            className="h-7 gap-1 px-2 text-xs"
                            onClick={(event) => { event.stopPropagation(); choose(); }}
                          >
                            {isSel ? (
                              <>
                                <Check className="h-3.5 w-3.5" /> Added
                              </>
                            ) : (
                              <>
                                <Plus className="h-3.5 w-3.5" /> {hasVariants ? pelicanUseLabel(configuration.optionLabel) : "Add"}
                              </>
                            )}
                          </Button>
                        </div>
                        {bathroomFixtureProfile && onPlaceBathroomFixture && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 w-full text-[11px]"
                            data-testid={`place-bathroom-fixture-${p.id}`}
                            onClick={(event) => { event.stopPropagation(); onPlaceBathroomFixture(item); }}
                          >
                            {bathroomFixtureProfile.kind === "floor-tub-filler" ? "Place floor-mounted tub filler" : bathroomFixtureProfile.planningOnly ? "Place visual planning envelope" : "Place in floor plan & 3D"}
                          </Button>
                        )}
                        {specificationUrl && (
                          <a
                            href={specificationUrl}
                            target="_blank"
                            rel="noreferrer"
                            data-testid={`surface-card-specs-${p.id}`}
                            aria-label={`View manufacturer specifications for ${configuration.label}`}
                            title="View manufacturer specifications"
                            onClick={(event) => event.stopPropagation()}
                            className="inline-flex h-7 w-full items-center justify-center gap-1 rounded-md border border-[#b98d3e]/60 bg-white px-2 text-[11px] font-medium text-[#634b20] transition hover:bg-[#fff4d8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a2744] active:scale-95"
                          >
                            <FileText className="h-3.5 w-3.5" aria-hidden="true" /> Specs
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            </>)}
          </div>
        </ScrollArea>

        {selectedSink && (
          <div className="px-6 pt-3">
            <SinkGridPackageOffer
              sinkProductId={selectedSink.id}
              selected={selected}
              onAdd={(grid) => onToggle(grid)}
              onRemove={(gridId) => {
                const grid = selected.find((surface) => surface.id === gridId);
                if (grid) onToggle(grid);
              }}
            />
          </div>
        )}

        {/* Footer summary */}
        <div className="flex items-center justify-between border-t border-border px-6 py-3">
          <div className="text-sm text-muted-foreground">
            {(addedItemCount ?? selected.length) === 0 ? (
              "No surfaces added yet"
            ) : (
              <span className="flex items-center gap-2">
                <Badge variant="secondary">{addedItemCount ?? selected.length}</Badge>
                added
                {!hidePrices && (
                  <>
                    {" "}·{" "}
                    <span className="font-semibold text-foreground">
                      {formatPrice(estimatedSubtotal ?? selected.reduce((sum, s) => sum + (s.sellPrice ?? 0), 0))}
                    </span>
                  </>
                )}
              </span>
            )}
          </div>
          <Button onClick={() => onOpenChange(false)}>Done</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
