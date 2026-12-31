import { useEffect, useState, useMemo, useRef, useReducer } from "react";
import { ApprovedDoorStyleChips } from "@/components/doorStyles/ApprovedDoorStyleChips";
import { PLATFORM_DEFAULT_DOOR_STYLE } from "@shared/platformDoorDefaults";
import { isMilestoneCrystalGlass, readCrystalGlassType, saveCrystalGlassType, type CrystalGlassType } from "@shared/crystalGlass";
import { CrystalGlassControls } from "@/components/design/CrystalGlassControls";
import {
  Star, Search, GripVertical, ArrowUp, ArrowDown, X,
  AlertTriangle, CheckCircle2, Pencil, RotateCcw, Upload, Loader2, ImageIcon, EyeOff, Eye,
	  Trash2, Plus, Package, Building2, DollarSign, MapPin, Ruler, ClipboardCheck, Lock, LockOpen,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { WarehouseOpenControls } from "./WarehouseOpenControls";
import { readFileAsDataUrl, useMediaLibraryUpload } from "@/lib/walzcraftProfileUpload";
import { prepareImageUploadFile } from "@/lib/avifUpload";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle,
  AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction,
} from "@/components/ui/alert-dialog";
import {
  Select, SelectTrigger, SelectValue, SelectContent, SelectItem,
} from "@/components/ui/select";
import { toast } from "sonner";
import { ApprovedDoorReferenceNotice } from "./ApprovedDoorReferenceNotice";
import { ApproveDoorButton } from "./ApproveDoorButton";
import DoorPhotoCorrectButton from "./DoorPhotoCorrectButton";
import { AdminStyleRoomSceneControls } from "@/components/doorStyles/AdminDoorStyleRoomScene";
import { invalidateDoorStyleCaches } from "@/lib/doorStyleCacheInvalidation";
import { designReturnUrl, readDoorStyleEditRequest } from "@/lib/doorStyleEditLink";
import type { AutoRoomScene } from "@/lib/autoRoomScene";
import { MediaPicker } from "./MediaPicker";
import { WalzCraftMatchForStyle, WalzCraftManualDoorPicker, resolveWalzDoor, readManualDoorId, writeManualDoorId } from "@/components/walzcraft/WalzCraftMatchCard";
import { DoorEditorWalzAudit } from "@/components/admin/DoorEditorWalzAudit";
import { AiDoorDescriptionCompare } from "@/components/admin/AiDoorDescriptionCompare";
import { DoorColorDescriptionField } from "@/components/admin/DoorColorDescriptionField";
import { doorColorColumnForSave } from "@/components/admin/doorColorColumnForSave";
import { DoorColorSourceSelector } from "@/components/admin/DoorColorSourceSelector";
import { DoorColorSourceFourPreview } from "@/components/admin/DoorColorSourceFourPreview";
import { buildFourSlots, listingIsAvailable, type DoorColorSourcesListing, type FourSlot } from "@/lib/doorColorSourceSlots";
import { initialProfileDescription, shouldPersistColorSource } from "@/components/admin/doorColorSourcePersist";
import { DoorBestPicturePicker } from "@/components/admin/DoorBestPicturePicker";
import {
  awaitingConfirm,
  doorColorSourceReducer,
  doorColorSourceSaveMessage,
  aiTilePicture,
  hasAcceptedAiRender,
  hasApprovedAiImage,
  doorColorSourceSelectionForSave,
  initialDoorColorSourceDraft,
  normalizeHex,
  parseDoorColorSourceSelection,
  selectedDoorHex,
  serializePaintBrandColor,
  selectionForStyle,
  styleForDoorColorSource,
  writeDoorColorSourceSelection,
  type DoorColorSourceSelection,
} from "@shared/doorColorSourceSelection";
import { writeWizardDoorFinish, type WizardDoorFinish } from "@shared/walzcraftDesignerPickup";
import { officialRecordAsStylePatch, type AiDoorOfficialRecord } from "@shared/aiDoorDescription";
import type { MatchSavePatch } from "@shared/wizardDoorMatch";
import { WoodGrainColorDisplay, DoorSkinField } from "@/components/walzcraft/ColorFinishExtras";
import { readDoorSkin, saveDoorSkin, doorSkinError, type DoorSkin } from "@shared/doorSkin";
import { readDoorColorDescription, saveDoorColorDescription } from "@shared/aiDoorDescriptionStore";
import { approvedTilesFor } from "@shared/woodGrainTiles";
import { WoodGrainTileTool } from "@/components/walzcraft/WoodGrainTileTool";
import { doorForStyle, colorLabel } from "@shared/walzcraftDistributorMatches";
import { colorTypeFor, woodGrainBadge } from "@shared/walzcraftColorPatterns";
import { WalzCraftApplyPanel, GlazingControl } from "@/components/walzcraft/WalzCraftApplyPanel";
import { VendorUpdateBadge } from "./VendorMeasurementUpdate";
import { WalzCraftErrorBoundary } from "@/components/walzcraft/WalzCraftErrorBoundary";
import { readGlazing, saveGlazing, type ProfileFormValues, type Glazing } from "@shared/walzcraftProfileFill";
import { designerWorkspaceHref } from "@/lib/designerFreshStart";
import { ApplySpecsToOtherStyles, type ApplySpecsHandle } from "./ApplySpecsToOtherStyles";
import {
  applySpecPatchToStyles,
  buildSpecPatch,
  frameCopyBlockReason,
  specBatchToast,
  specValuesFromEditor,
} from "./applyDoorStyleSpecs";
import { isDoorStyleVerified, resolveCabinetFaceImages } from "@shared/doorFaceRecognition";
import { resolveDoorShapeDecision, PROFILE_GUESSED_LABEL } from "@shared/doorRenderIdentity";
import { resolveDoorColor } from "@shared/doorColorResolve";
import { designerFrameCompliance } from "@/lib/doorFrameMetrics";
import { OpenDesignerLink } from "@/components/design/OpenDesignerLink";
import { DoorStyleIdentity } from "@/components/doorStyles/DoorStyleIdentity";
import { DoorStyleNeedToggles } from "@/components/doorStyles/DoorStyleNeedToggles";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { InheritedVendorOriginZips } from "@/components/doorStyles/InheritedVendorOriginZips";
import {
  addShippingOriginZip,
  inheritedVendorZipsForEditor,
  ownShippingOriginZips,
} from "@shared/styleOriginInheritance";
import { sortDoorStylesByDistributor, type DoorStyleDistributorSort } from "./doorSelectorDistributorSort";
import { Switch } from "@/components/ui/switch";
import {
  buildDistributorTabs,
  distributorLabel,
  doorSelectorComparator,
  sortDoorSelectorStyles,
  visibleDoorSelectorStyles,
  type DoorSelectorSort,
} from "./doorSelectorDistributorTabs";
import {
  doorStyleSearchFields,
  doorStyleSearchSummary,
  matchDoorStyle,
  normalizeDoorStyleSearchText,
  whiteLabelMatchNote,
  type DoorStyleSearchMatch,
} from "./doorStyleNameSearch";
import { useAdminCopy } from "@/hooks/useAdminCopy";


const MAX_SCENES_PER_STYLE = 6;

function featuredRank(a: AdminStyle, b: AdminStyle) {
  return a.featuredRank - b.featuredRank || a.ourName.localeCompare(b.ourName);
}

function byStyleName(a: AdminStyle, b: AdminStyle) {
  return a.ourName.localeCompare(b.ourName);
}

interface AdminStyle {
  id: number;
  ourName: string;
  aliasName: string | null;
  featuredLabel: string | null;
  doorStyle: string | null;
  color: string | null;
  renderHex?: string | null;
  doorShape?: "raised" | "recessed-shaker" | "slab" | "glass" | null;
  finish: string | null;
  woodSpecies: string | null;
  thumbnailImageUrl: string | null;
  doorSampleImageUrl: string | null;
  drawerSampleImageUrl: string | null;
  roomSceneImageUrl: string | null;
  roomScenes?: Array<{ id: number; imageUrl: string; sortOrder: number; isVerified: boolean; sourceNote: string | null; sourceDistributorId: number | null; isActive: boolean }>;
  doorSampleVerified: boolean;
  drawerSampleVerified?: boolean;
  approvedReferenceImageUrl?: string | null;
  approvedVersionId?: number | null;
  approvedByName?: string | null;
  doorColorSource?: string | null;
  doorColorSourceValue?: unknown;
  doorColorSourceUpdatedAt?: string | Date | null;
  /** The official AI profile chosen in the editor (listForAdmin, 0281 columns). */
  aiProfileModel?: string | null;
  aiProfileText?: string | null;
  aiProfileImageUrl?: string | null;
  autoRoomScene?: AutoRoomScene | null;
  isFeatured: boolean;
  featuredRank: number;
  distributorId: number;
  distributorName: string | null;  // distributor's own name for this style (e.g. "Aspen White")
  supplierBrandName?: string | null; // real supplier brand (e.g. "US Cabinet Depot") — admin only
  supplierName?: string | null;      // neutral internal label (e.g. "Line A") — admin only
  warehouseZip: string | null;
  warehouseZips?: string[] | null;
  /** Vendor cabinet warehouse coverage from listForAdmin. Missing means []. First zip is primary. */
  distributorWarehouseZips?: string[] | null;
  /** Own origins when this style has any; otherwise distributorWarehouseZips. */
  effectiveWarehouseZips?: string[] | null;
  /** True when this style stores no origins of its own. */
  warehouseZipsInherited?: boolean | null;
  flatFreightFeeCents: number | null;
  railWidth: string | null;
  stileWidth: string | null;
  centerRailWidth: string | null;
  panelConstruction?: "raised" | "flat" | "slab" | "glass" | null;
  bevelWidth?: string | null;
  bevelDepth?: string | null;
  insideEdgeProfile?: string | null;
  drawerFrontType?: "five-piece-raised" | "five-piece-flat" | "slab" | null;
  grainDirection?: "vertical-stiles-horizontal-rails" | "vertical" | "horizontal" | "none" | null;
  finishSheen?: "satin" | "matte" | "gloss" | null;
  boxConstruction?: string | null;
  drawerConstruction?: string | null;
  hardware?: string | null;
  overlayType?: string | null;
  doorPanelType?: string | null;
  profileNotes: string | null;
  profileDescription?: string | null;
  sourceSpecification?: string | null;
  cornerSwatchImageUrl?: string | null;
  styleCode?: string | null;
  styleVerified?: boolean | number | null;
  skinNeeded?: boolean | number | null;
  finishedEndNeeded?: boolean | number | null;
  styleVerifiedBy?: string | null;
  styleVerifiedAt?: string | null;
  styleSourceNote?: string | null;
  combinedSourceImageUrl?: string | null;
  isActive: boolean;
}

// ── Catalog Preview Modal ─────────────────────────────────────────────────────
// Shows all SKUs for a door style with cost + retail prices.
function CatalogPreviewModal({
  style,
  open,
  onClose,
}: {
  style: AdminStyle;
  open: boolean;
  onClose: () => void;
}) {
  const { tx } = useAdminCopy();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 100;

  const { data, isLoading } = trpc.doorStyles.styleSkuPreview.useQuery(
    { styleId: style.id, page, pageSize: PAGE_SIZE, search: search || undefined },
    { enabled: open },
  );

  const rows = data?.rows ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  function fmt(v: string | null | undefined): string {
    if (v == null) return "—";
    const n = Number(v);
    return Number.isFinite(n) ? `$${n.toFixed(2)}` : "—";
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-5xl flex flex-col max-h-[90dvh] p-0">
        <DialogHeader className="px-6 pt-5 pb-3 border-b border-border shrink-0">
          <DialogTitle className="flex items-center gap-2 text-base">
            <Package className="h-4 w-4 text-primary" />
            {tx("Catalog Preview —")} {style.ourName}
          </DialogTitle>
          <div className="flex items-center gap-3 mt-2 flex-wrap">
            {(style.supplierBrandName || style.supplierName) && (
              <span className="flex items-center gap-1 text-xs font-medium text-amber-700">
                <Building2 className="h-3.5 w-3.5" />
                {style.supplierBrandName || style.supplierName}
              </span>
            )}
            {style.distributorName && (
              <span className="text-xs text-muted-foreground">
                ({style.distributorName})
              </span>
            )}
            <Badge variant="outline" className="text-xs">
              {total.toLocaleString()} {tx("SKUs")}
            </Badge>
            {style.doorStyle && (
              <Badge variant="secondary" className="text-xs">{style.doorStyle}</Badge>
            )}
            {style.color && (
              <Badge variant="secondary" className="text-xs">{style.color}</Badge>
            )}
          </div>
          {(style.boxConstruction || style.doorPanelType || style.drawerConstruction || style.hardware || style.profileNotes) && (
            <div className="mt-2 rounded-md border border-[#d8c7a1] bg-[#fffaf0] px-3 py-2 text-[11px] leading-snug text-[#49381a]" data-testid="admin-catalog-style-specifications">
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="font-semibold uppercase tracking-wide">{tx("Automatic manufacturer specifications")}</span>
                <span className="text-[10px] text-[#806a42]">{tx("Stored on this finish record")}</span>
              </div>
              <div className="grid gap-x-4 gap-y-0.5 sm:grid-cols-2">
                {style.boxConstruction && <span><b>{tx("Box:")}</b> {style.boxConstruction}</span>}
                {style.doorPanelType && <span><b>{tx("Front:")}</b> {style.doorPanelType}</span>}
                {style.drawerConstruction && <span><b>{tx("Drawers:")}</b> {style.drawerConstruction}</span>}
                {style.hardware && <span><b>{tx("Hardware:")}</b> {style.hardware}</span>}
                {style.overlayType && <span><b>{tx("Overlay:")}</b> {style.overlayType}</span>}
              </div>
              {style.profileNotes && <p className="mt-1 text-[#806a42]">{style.profileNotes}</p>}
            </div>
          )}
          <div className="relative mt-2">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder={tx("Filter by code or description…")}
              className="pl-8 h-8 text-sm"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            />
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-auto min-h-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-16 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin mr-2" /> {tx("Loading…")}
            </div>
          ) : rows.length === 0 ? (
            <div className="flex items-center justify-center py-16 text-muted-foreground text-sm">
              {tx("No SKUs found")}{search ? tx(" matching your search") : ""}.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="text-xs">
                  <TableHead className="w-28 sticky left-0 bg-background">{tx("Code")}</TableHead>
                  <TableHead>{tx("Description")}</TableHead>
                  <TableHead className="w-20 text-right">{tx("Size")}</TableHead>
                  <TableHead className="w-24 text-right text-amber-700 font-semibold">{tx("Your Cost")}</TableHead>
                  <TableHead className="w-24 text-right">{tx("List")}</TableHead>
                  <TableHead className="w-24 text-right">{tx("Wholesale")}</TableHead>
	                  <TableHead className="w-24 text-right">{tx("Contractor")}</TableHead>
	                  <TableHead className="w-24 text-right">{tx("Homeowner")}</TableHead>
	                  <TableHead className="w-16 text-center">{tx("Avail")}</TableHead>
	                  <TableHead className="w-48">{tx("Designer")}</TableHead>
	                </TableRow>
              </TableHeader>
              <TableBody>
	                {rows.map((row) => (
	                  <TableRow key={row.skuId} data-testid={row.isCompliant ? "featured-cabinet-designer-compliant" : "featured-cabinet-designer-noncompliant"} className={`text-xs ${row.isCompliant ? "" : "bg-red-50/80"}`}>
	                    <TableCell className={`font-mono font-medium sticky left-0 ${row.isCompliant ? "bg-background" : "bg-red-50"}`}>{row.canonicalMasterCode ?? row.masterCode}</TableCell>
                    <TableCell className="max-w-[220px] truncate text-muted-foreground" title={row.description}>{row.description}</TableCell>
                    <TableCell className="text-right text-muted-foreground whitespace-nowrap">
                      {[row.width, row.height].filter(Boolean).map(Number).filter(Number.isFinite).join('×') || '—'}
                    </TableCell>
                    <TableCell className="text-right font-semibold text-amber-700">{fmt(row.yourCost)}</TableCell>
                    <TableCell className="text-right">{fmt(row.listPrice)}</TableCell>
                    <TableCell className="text-right">{fmt(row.wholesalePrice)}</TableCell>
                    <TableCell className="text-right">{fmt(row.contractorPrice)}</TableCell>
                    <TableCell className="text-right">{fmt(row.homeownerPrice)}</TableCell>
	                    <TableCell className="text-center">
                      {row.isAvailable && row.isPublished ? (
                        <span className="text-emerald-600 font-medium">✓</span>
                      ) : (
                        <span className="text-muted-foreground/40">—</span>
                      )}
	                    </TableCell>
	                    <TableCell>
	                      {row.isCompliant ? (
	                        <span className="font-medium text-emerald-700">{tx("Designer ready")}</span>
	                      ) : (
	                        <span className="font-medium text-red-800">{tx("Not Designer-compliant:")} {row.reason ?? tx("readiness could not be verified")}</span>
	                      )}
	                    </TableCell>
	                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between px-6 py-3 border-t border-border shrink-0 text-xs text-muted-foreground">
            <span>{tx("Page")} {page} {tx("of")} {totalPages} ({total.toLocaleString()} {tx("total)")}</span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>{tx("Prev")}</Button>
              <Button size="sm" variant="outline" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}>{tx("Next")}</Button>
            </div>
          </div>
        )}

        <div className="px-6 py-3 border-t border-border shrink-0 flex justify-end">
          <Button variant="outline" onClick={onClose}>{tx("Close")}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Plain English for where the resolved door colour came from (not just what hex it is). */
const DOOR_COLOR_ORIGIN_LABEL: Record<string, string> = {
  "accepted-render": "the accepted AI render",
  "render-hex": "a hand-set render hex",
  "catalog-color": "the catalog colour",
  "swatch-table": "the measured swatch",
  walzcraft: "a WalzCraft shade",
  estimator: "the name estimate",
  "pre-209": "the original colour",
};

function thumb(s: AdminStyle): string | null {
  return s.roomSceneImageUrl || s.doorSampleImageUrl || s.thumbnailImageUrl || null;
}

/** Tells the admin which white label the current search matched. */
function WhiteLabelMatchNote({ match }: { match: DoorStyleSearchMatch | null | undefined }) {
  const note = whiteLabelMatchNote(match);
  if (!note) return null;
  return (
    <p
      data-testid="door-style-white-label-match"
      className="mt-1 inline-flex max-w-full flex-wrap items-center gap-1 rounded border border-sky-300 bg-sky-50 px-1.5 py-0.5 text-[11px] font-medium text-sky-800"
    >
      <Search className="h-2.5 w-2.5 shrink-0" />
      <span className="break-words">{note}</span>
    </p>
  );
}

function originZipList(style: Pick<AdminStyle, "warehouseZip" | "warehouseZips" | "warehouseZipsInherited">): string[] {
  return ownShippingOriginZips(style);
}

function SourceAttribution({ style }: { style: AdminStyle }) {
  const { tx } = useAdminCopy();
  const source = style.supplierBrandName?.trim() || style.supplierName?.trim() || null;
  const supplierStyle = style.distributorName?.trim() || null;

  return (
    <span
      className="inline-flex max-w-full flex-wrap items-center gap-x-1 gap-y-0.5 text-[10px] font-medium text-amber-800"
      title={tx("Verified distributor attribution. It is visible only to authorized staff and is never shown to public shoppers.")}
    >
      <Building2 className="h-2.5 w-2.5 shrink-0" />
      <span className="shrink-0">{tx("Verified distributor:")}</span>
      <span className="break-words">{source ?? tx("Source record #{0}", { "0": style.distributorId })}</span>
      {supplierStyle && <span className="break-words text-muted-foreground">{tx("· Source style:")} {supplierStyle}</span>}
    </span>
  );
}

// ── Reusable image field: uses MediaPicker for library + upload + URL paste ──

function ImageField({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (url: string) => void;
  big?: boolean;
  slot?: "thumbnail" | "door-sample" | "room-scene";
}) {
  return (
    <div className="space-y-1.5">
      <MediaPicker
        label={label}
        value={value}
        onChange={onChange}
        placeholder="https://… or browse library"
      />
      {hint && <p className="text-xs text-muted-foreground mt-1">{hint}</p>}
    </div>
  );
}

// ── Quick-edit dialog ─────────────────────────────────────────────────────────

interface EditDialogProps {
  style: AdminStyle;
  catalogStyles: AdminStyle[];
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

/**
 * The saved color source slots for one door. Tolerates a backend without the
 * procedure (tRPC "No procedure" error) and a mocked client without it: both read
 * as "not available" and nothing else in the editor changes.
 */
function useDoorColorSourcesListing(styleId: number): { listing: DoorColorSourcesListing; refetch: () => Promise<unknown> | void } {
  const procedure = (trpc.doorStyles as unknown as {
    listDoorColorSources?: { useQuery?: (input: { id: number }, options: Record<string, unknown>) => { data?: unknown; refetch?: () => Promise<unknown> } };
  }).listDoorColorSources;
  // The procedure either exists for every render or for none, so the hook order is stable.
  const query = procedure?.useQuery ? procedure.useQuery({ id: styleId }, { retry: false, refetchOnWindowFocus: false, staleTime: 15_000 }) : null;
  return {
    listing: (query?.data as DoorColorSourcesListing) ?? null,
    refetch: () => query?.refetch?.(),
  };
}

function EditDialog({ style, catalogStyles, open, onClose, onSaved }: EditDialogProps) {
  const { tx } = useAdminCopy();
  const [featuredLabel, setFeaturedLabel] = useState(style.featuredLabel ?? "");
  const [aliasName, setAliasName] = useState(style.aliasName ?? "");
  const [ourName, setOurName] = useState(style.ourName);
  const [doorStyle, setDoorStyle] = useState(style.doorStyle ?? "");
  const [color, setColor] = useState(style.color ?? "");
  const [renderHex, setRenderHex] = useState(style.renderHex ?? "");
  const [doorShape, setDoorShape] = useState(style.doorShape ?? "");
  const [finish, setFinish] = useState(style.finish ?? "");
  const [woodSpecies, setWoodSpecies] = useState(style.woodSpecies ?? "");
  const [warehouseZips, setWarehouseZips] = useState(() => originZipList(style));
  const [newWarehouseZip, setNewWarehouseZip] = useState("");
  const [flatFreightDollars, setFlatFreightDollars] = useState(
    style.flatFreightFeeCents != null ? (style.flatFreightFeeCents / 100).toFixed(2) : "",
  );
  const [doorSampleImageUrl, setDoorSampleImageUrl] = useState(style.doorSampleImageUrl ?? "");
  const [drawerSampleImageUrl, setDrawerSampleImageUrl] = useState(style.drawerSampleImageUrl ?? "");
  const [roomSceneImageUrl, setRoomSceneImageUrl] = useState(style.roomSceneImageUrl ?? "");
  const [thumbnailImageUrl, setThumbnailImageUrl] = useState(style.thumbnailImageUrl ?? "");
  const [railWidth, setRailWidth] = useState(style.railWidth != null ? String(style.railWidth) : "");
  const [stileWidth, setStileWidth] = useState(style.stileWidth != null ? String(style.stileWidth) : "");
  const [centerRailWidth, setCenterRailWidth] = useState(style.centerRailWidth != null ? String(style.centerRailWidth) : "");
  const [panelConstruction, setPanelConstruction] = useState<NonNullable<AdminStyle["panelConstruction"]>>(style.panelConstruction ?? "flat");
  const [bevelWidth, setBevelWidth] = useState(style.bevelWidth != null ? String(style.bevelWidth) : "");
  const [bevelDepth, setBevelDepth] = useState(style.bevelDepth != null ? String(style.bevelDepth) : "");
  const [insideEdgeProfile, setInsideEdgeProfile] = useState(style.insideEdgeProfile ?? "");
  const [drawerFrontType, setDrawerFrontType] = useState<NonNullable<AdminStyle["drawerFrontType"]>>(style.drawerFrontType ?? "slab");
  const [grainDirection, setGrainDirection] = useState<NonNullable<AdminStyle["grainDirection"]>>(style.grainDirection ?? "none");
  const [finishSheen, setFinishSheen] = useState<NonNullable<AdminStyle["finishSheen"]>>(style.finishSheen ?? "satin");
  const [profileNotes, setProfileNotes] = useState(style.profileNotes ?? "");
  const [profileDescription, setProfileDescription] = useState(initialProfileDescription(style));
  /**
   * Plain-text color description. Browser-draft storage today (like doorSkin and
   * glazing); the SQL file under docs/sql holds the column that will replace it.
   */
  const [colorDescription, setColorDescription] = useState<string>(() => readDoorColorDescription(style.id));
  const [sourceSpecification, setSourceSpecification] = useState(style.sourceSpecification ?? "");
  const [cornerSwatchImageUrl, setCornerSwatchImageUrl] = useState(style.cornerSwatchImageUrl ?? "");
  const [styleVerified, setStyleVerified] = useState(style.styleVerified !== false && style.styleVerified !== 0);
  const [styleSourceNote, setStyleSourceNote] = useState(style.styleSourceNote ?? "");
  // Glazing has no door_styles column yet: browser-only (localStorage), labeled "not saved yet".
  const [glazing, setGlazing] = useState<Glazing>(() => readGlazing(style.id));
  const [crystalGlassType, setCrystalGlassType] = useState<CrystalGlassType>(() => readCrystalGlassType(style.id));
  const [doorSkin, setDoorSkin] = useState<DoorSkin>(() => readDoorSkin(style.id, style.skinNeeded));
  // Same editor for every style (featured only means "shown on the website front"); nothing here is gated by isFeatured/isActive.
  const [manualDoorId, setManualDoorId] = useState<string | null>(() => readManualDoorId(style.id));
  const walzDoor = resolveWalzDoor(style, manualDoorId);
  const walzColorType = walzDoor ? colorTypeFor(walzDoor) : null;
  const isWoodGrain = walzColorType?.colorType === "woodGrain";
  const woodGrainLabel = walzColorType && isWoodGrain ? woodGrainBadge(walzColorType, style.grainDirection) : null;
  // One door color source (Tom, Nov 12 2026): Original image (default), Approved AI
  // image, Sherwin-Williams or Hex. Only explicit, confirmed choices are stored.
  const [colorSource, dispatchColorSource] = useReducer(
    doorColorSourceReducer,
    style,
    (s: AdminStyle) => initialDoorColorSourceDraft(selectionForStyle(s)),
  );
  const approvedVersionId = (style as AdminStyle & { approvedVersionId?: number | null }).approvedVersionId ?? null;
  // 3D can use an AI picture when a run was accepted OR a Gemini picture was saved (the official AI profile picture).
  // The saved Gemini picture wins over an older approved image; a rendering-audit capture is not a picture (Nov 18 2026).
  const aiTile = aiTilePicture({ approvedReferenceImageUrl: style.approvedReferenceImageUrl, aiProfileImageUrl: style.aiProfileImageUrl });
  const aiPictureSource = {
    approvedVersionId,
    approvedReferenceImageUrl: aiTile.source === "approved-render" ? aiTile.url : null,
    aiProfileImageUrl: aiTile.source === "gemini" ? aiTile.url : null,
  };
  const aiAvailable = hasApprovedAiImage(aiPictureSource);
  const aiAccepted = hasAcceptedAiRender(aiPictureSource);
  /** A save that failed only because the 0280 migration is missing; shown inline, not just as a toast. */
  const [colorSourceSaveError, setColorSourceSaveError] = useState<string | null>(null);
  /** The wizard's Apply patch, held until Sherwin-Williams is confirmed. */
  const pendingSherwinPatch = useRef<MatchSavePatch | null>(null);
  // undefined until the first effect, so a server-hydrated choice is written to the local cache on open.
  const lastStoredColorSource = useRef<DoorColorSourceSelection | null | undefined>(undefined);
  const colorSourceStyle = styleForDoorColorSource({
    id: style.id,
    distributorId: style.distributorId,
    distributorName: style.distributorName,
    supplierBrandName: style.supplierBrandName,
    ourName,
    aliasName,
    styleCode: style.styleCode,
    doorStyle,
    color,
    finish,
    woodSpecies,
    renderHex,
    approvedVersionId,
    approvedReferenceImageUrl: style.approvedReferenceImageUrl ?? null,
    aiProfileImageUrl: style.aiProfileImageUrl ?? null,
  }, colorSource.stored);
  // The resolver sees only the explicitly chosen source (supplier photo by default).
  const doorColor = resolveDoorColor({ ...colorSourceStyle });
  // Color lock: once a confirmed color (paint brand, hex or Sherwin-Williams) is on the style the
  // panel is read-only until "Unlock to edit". Session-only: nothing is stored, and a new Confirm,
  // closing, or switching styles locks it again. Never changes a saved value or how a render resolves.
  const [colorUnlocked, setColorUnlocked] = useState(false);
  const colorLocked = Boolean(selectedDoorHex(colorSource.stored)) && !colorUnlocked;
  useEffect(() => {
    if (selectedDoorHex(colorSource.stored)) setColorUnlocked(false);
  }, [colorSource.stored]);
  const woodGrainSwatch = isWoodGrain ? (approvedTilesFor(style.id)[0]?.dataUrl ?? style.doorSampleImageUrl ?? walzDoor?.photo ?? null) : null;
  const [bakeAfterSave, setBakeAfterSave] = useState(true);
  const walzFormValues: ProfileFormValues = {
    railWidth, stileWidth, panelConstruction, bevelWidth, bevelDepth, insideEdgeProfile, drawerFrontType, finishSheen,
    profileNotes, sourceSpecification, glazed: glazing.glazed, glazeColor: glazing.glazeColor, glazeColorOther: glazing.glazeColorOther,
  };
  const applyWalzFormValues = (v: ProfileFormValues) => {
    setRailWidth(v.railWidth); setStileWidth(v.stileWidth);
    setPanelConstruction(v.panelConstruction as NonNullable<AdminStyle["panelConstruction"]>);
    setBevelWidth(v.bevelWidth); setBevelDepth(v.bevelDepth); setInsideEdgeProfile(v.insideEdgeProfile);
    setDrawerFrontType(v.drawerFrontType as NonNullable<AdminStyle["drawerFrontType"]>);
    setFinishSheen(v.finishSheen as NonNullable<AdminStyle["finishSheen"]>);
    setProfileNotes(v.profileNotes); setSourceSpecification(v.sourceSpecification);
    setGlazing({ glazed: v.glazed, glazeColor: v.glazeColor, glazeColorOther: v.glazeColorOther });
  };
  const frameSourceRef = useRef<HTMLInputElement>(null);
  const [newSceneUrl, setNewSceneUrl] = useState("");
  const [newSceneSourceNote, setNewSceneSourceNote] = useState("");

  // Reset state when dialog opens for a different style
  const resetToStyle = (s: AdminStyle) => {
    setFeaturedLabel(s.featuredLabel ?? "");
    setAliasName(s.aliasName ?? "");
    setOurName(s.ourName);
    setDoorStyle(s.doorStyle ?? "");
    setColor(s.color ?? "");
    setColorUnlocked(false);
    setRenderHex(s.renderHex ?? "");
    setDoorShape(s.doorShape ?? "");
    setFinish(s.finish ?? "");
    setWoodSpecies(s.woodSpecies ?? "");
    setWarehouseZips(originZipList(s));
    setNewWarehouseZip("");
    setFlatFreightDollars(
      s.flatFreightFeeCents != null ? (s.flatFreightFeeCents / 100).toFixed(2) : "",
    );
    setDoorSampleImageUrl(s.doorSampleImageUrl ?? "");
    setDrawerSampleImageUrl(s.drawerSampleImageUrl ?? "");
    setRoomSceneImageUrl(s.roomSceneImageUrl ?? "");
    setThumbnailImageUrl(s.thumbnailImageUrl ?? "");
    setRailWidth(s.railWidth != null ? String(s.railWidth) : "");
    setStileWidth(s.stileWidth != null ? String(s.stileWidth) : "");
    setCenterRailWidth(s.centerRailWidth != null ? String(s.centerRailWidth) : "");
    setPanelConstruction(s.panelConstruction ?? "flat");
    setBevelWidth(s.bevelWidth != null ? String(s.bevelWidth) : "");
    setBevelDepth(s.bevelDepth != null ? String(s.bevelDepth) : "");
    setInsideEdgeProfile(s.insideEdgeProfile ?? "");
    setDrawerFrontType(s.drawerFrontType ?? "slab");
    setGrainDirection(s.grainDirection ?? "none");
    setFinishSheen(s.finishSheen ?? "satin");
    setProfileNotes(s.profileNotes ?? "");
    setProfileDescription(initialProfileDescription(s));
    setColorDescription(readDoorColorDescription(s.id));
    setCrystalGlassType(readCrystalGlassType(s.id));
    setSourceSpecification(s.sourceSpecification ?? "");
    setCornerSwatchImageUrl(s.cornerSwatchImageUrl ?? "");
    setStyleVerified(s.styleVerified !== false && s.styleVerified !== 0);
    setStyleSourceNote(s.styleSourceNote ?? "");
    pendingSherwinPatch.current = null;
    const stored = selectionForStyle(s);
    lastStoredColorSource.current = stored;
    dispatchColorSource({ type: "reset", stored });
    if (stored) writeDoorColorSourceSelection(s.id, stored);
  };

  // Every stored color source for this door (backend 0283 table). Absent or { available: false }
  // until that backend is live: the four-slot preview then shows only the slot in use.
  const sourcesListing = useDoorColorSourcesListing(style.id);

  const update = trpc.doorStyles.adminUpdateDoorStyle.useMutation({
    onSuccess: () => { void sourcesListing.refetch(); },
    onError: (e) => {
      const message = doorColorSourceSaveMessage(e.message);
      // Only a missing-migration failure is worth keeping on screen; everything
      // else already reads well as the toast.
      setColorSourceSaveError(/0280|migration/i.test(e.message ?? "") ? message : null);
      toast.error(message);
    },
  });

  /** The wizard's own Apply, unchanged: sets the editor fields and saves them. */
  const applyWizardPatch = (patch: MatchSavePatch, extra: Record<string, unknown> = {}) => {
    setRenderHex(patch.renderHex);
    setWoodSpecies(patch.woodSpecies ?? "");
    setGrainDirection(patch.grainDirection);
    const wizardFields = { id: style.id, renderHex: patch.renderHex, woodSpecies: patch.woodSpecies, grainDirection: patch.grainDirection, ...extra };
    update.mutate(wizardFields as unknown as Parameters<typeof update.mutate>[0], { onSuccess: () => onSaved() });
  };

  // Store each explicit choice. A confirmed Hex becomes the render hex (saved with
  // the dialog); a confirmed Sherwin-Williams pick runs the wizard's own Apply and
  // writes its finish record. Nothing here starts AI image generation.
  useEffect(() => {
    const stored = colorSource.stored;
    if (stored === lastStoredColorSource.current) return;
    // undefined = the first run on open: that is hydration, not a choice, so nothing is sent.
    const hydrating = lastStoredColorSource.current === undefined;
    lastStoredColorSource.current = stored;
    writeDoorColorSourceSelection(style.id, stored);
    // A confirmed hex or Sherwin-Williams chip is also the style's render hex, saved with the
    // selection, so the cabinet finish and the door face stay on one color.
    const chosenHex = selectedDoorHex(stored);
    if (chosenHex) setRenderHex(chosenHex);
    // Persist at once through the existing adminUpdateDoorStyle input (null clears). A tile
    // click that is still waiting for Confirm is never sent: it only turns the saved
    // choice off locally, and Confirm (or Save) is what writes.
    const persist = !hydrating && shouldPersistColorSource(colorSource);
    const selectionField = {
      doorColorSourceSelection: stored ? doorColorSourceSelectionForSave(stored) : stored,
      ...(chosenHex ? { renderHex: chosenHex } : {}),
    };
    if (stored?.source === "sherwin-williams") {
      writeWizardDoorFinish(style.id, stored.color as WizardDoorFinish);
      if (pendingSherwinPatch.current) applyWizardPatch(pendingSherwinPatch.current, persist ? selectionField : {});
      else if (persist) update.mutate({ id: style.id, ...selectionField } as unknown as Parameters<typeof update.mutate>[0], { onSuccess: () => onSaved() });
      pendingSherwinPatch.current = null;
    } else if (persist) {
      update.mutate({ id: style.id, ...selectionField } as unknown as Parameters<typeof update.mutate>[0], { onSuccess: () => onSaved() });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colorSource.stored, style.id]);

  /**
   * Choosing an AI description as official writes the winner's own values into the
   * door style. It fills only what the description stated, so an unstated dimension
   * keeps the library default instead of being invented here. Nothing is saved
   * until the operator presses Save, like every other field in this dialog.
   */
  const handleChooseOfficialDescription = (record: AiDoorOfficialRecord) => {
    const patch = officialRecordAsStylePatch(record);
    setProfileDescription(patch.profileDescription);
    if (patch.railWidth != null) setRailWidth(String(patch.railWidth));
    if (patch.stileWidth != null) setStileWidth(String(patch.stileWidth));
    if (patch.bevelWidth != null) setBevelWidth(String(patch.bevelWidth));
    if (patch.bevelDepth != null) setBevelDepth(String(patch.bevelDepth));
    if (patch.panelConstruction) setPanelConstruction(patch.panelConstruction);
    if (patch.insideEdgeProfile) setInsideEdgeProfile(patch.insideEdgeProfile);
    if (patch.finishSheen) setFinishSheen(patch.finishSheen);
    if (patch.colorDescription) setColorDescription(patch.colorDescription);
  };
  const applySiblingSpecs = trpc.doorStyles.adminUpdateDoorStyle.useMutation();
  const mediaUpload = useMediaLibraryUpload();
  /** Existing media library endpoint. The wizard uses it for the profile image; no new API. */
  const uploadWizardImage = async (file: File): Promise<string | null> => {
    try {
      file = await prepareImageUploadFile(file);
    } catch {
      return null;
    }
    const dataBase64 = await readFileAsDataUrl(file);
    if (!dataBase64) return null;
    try {
      const result = await mediaUpload.mutateAsync({
        label: file.name.replace(/\.[^.]+$/, "").replace(/[_-]/g, " "),
        dataBase64,
        contentType: file.type || "image/jpeg",
      });
      return result?.url ?? null;
    } catch {
      return null;
    }
  };
  const specBatchRef = useRef<ApplySpecsHandle>(null);
  const saveLock = useRef(false);
  const [savePhase, setSavePhase] = useState<"idle" | "confirming" | "saving">("idle");

  const addRoomScene = trpc.doorStyles.addRoomScene.useMutation({
    onSuccess: () => { toast.success(tx("Room scene added to this Door Style library")); setNewSceneUrl(""); setNewSceneSourceNote(""); onSaved(); },
    onError: (e) => toast.error(e.message),
  });
  const deleteRoomScene = trpc.doorStyles.deleteRoomScene.useMutation({
    onSuccess: () => { toast.success(tx("Room scene removed")); onSaved(); },
    onError: (e) => toast.error(e.message),
  });

  const parsedMeasurement = (value: string) => {
    const parsed = Number.parseFloat(value.trim());
    return Number.isFinite(parsed) && parsed > 0 && parsed <= 99 ? parsed : null;
  };
  const enteredRail = parsedMeasurement(railWidth);
  const enteredStile = parsedMeasurement(stileWidth);
  const hasRailText = railWidth.trim().length > 0;
  const hasStileText = stileWidth.trim().length > 0;
  const frameEntryStatus = enteredRail != null && enteredStile != null
    ? "complete"
    : hasRailText || hasStileText
      ? "partial"
      : "blank";
  const effectiveFrameCitation = sourceSpecification.trim() || styleSourceNote.trim();
  const hasFrameCitation = effectiveFrameCitation.length > 0;
  const designerFrameReady = frameEntryStatus === "complete" && hasFrameCitation;

  function editorSpecInput() {
    return {
      railWidth,
      stileWidth,
      centerRailWidth,
      sourceSpecification,
      panelConstruction,
      doorPanelType: style.doorPanelType ?? null,
      bevelWidth,
      bevelDepth,
      insideEdgeProfile,
      drawerFrontType,
      finish,
      finishSheen,
      woodSpecies,
      grainDirection,
      profileNotes,
      profileDescription,
    };
  }

  async function handleSave() {
    // A typed Hex or Sherwin-Williams pick only counts after Confirm. Saving with
    // one still pending used to store the supplier photo silently, which looked
    // like the tile "never moved up". Say it instead.
    const typedHex = normalizeHex(colorSource.pendingHex);
    const hexUnconfirmed = Boolean(typedHex) && !(colorSource.stored?.source === "hex" && colorSource.stored.hex === typedHex);
    const paintUnconfirmed = Boolean(colorSource.pendingPaint && (
      colorSource.pendingPaint.brand
      || colorSource.pendingPaint.code.trim()
      || colorSource.pendingPaint.name.trim()
      || colorSource.pendingPaint.hex.trim()
    ) && !serializePaintBrandColor({ ...colorSource.pendingPaint, chosenAt: colorSource.stored?.source === "paint-brand" ? colorSource.stored.chosenAt : "" }));
    const paintChanged = Boolean(colorSource.pendingPaint && serializePaintBrandColor({ ...colorSource.pendingPaint, chosenAt: "x" })
      && !(colorSource.stored?.source === "paint-brand"
        && colorSource.stored.brand === colorSource.pendingPaint.brand
        && colorSource.stored.code === colorSource.pendingPaint.code.trim()
        && colorSource.stored.name === colorSource.pendingPaint.name.trim()
        && colorSource.stored.hex === normalizeHex(colorSource.pendingPaint.hex)));
    const swUnconfirmed = colorSource.active === "sherwin-williams"
      && Boolean(colorSource.pendingSherwin)
      && colorSource.stored?.source !== "sherwin-williams";
    if (hexUnconfirmed || paintUnconfirmed || paintChanged || swUnconfirmed) {
      const which = hexUnconfirmed ? "Hex" : paintUnconfirmed || paintChanged ? "Paint brand" : "the Sherwin-Williams tile";
      toast.error(tx("Press Confirm on {0} before saving. Until then the door keeps its current color.", { "0": which }));
      return;
    }
    const skinErr = doorSkinError(doorSkin);
    if (skinErr) { toast.error(skinErr); return; }
    if (saveLock.current) return;
    if (!ourName.trim()) {
      toast.error(tx("Internal name is required"));
      return;
    }
    if ((hasRailText && enteredRail == null) || (hasStileText && enteredStile == null)) {
      toast.error(tx("Rail and stile measurements must be positive values in inches"));
      return;
    }
    if (frameEntryStatus === "complete" && !effectiveFrameCitation) {
      toast.error(tx("Enter an Official frame source citation (in the profile section) before saving rail and stile widths"));
      const frameSourceInput = frameSourceRef.current ?? document.getElementById("ed-frame-source");
      frameSourceInput?.scrollIntoView({ block: "center" });
      frameSourceInput?.focus();
      return;
    }
    const flatFreightValue = flatFreightDollars.trim();
    const flatFreightNumber = flatFreightValue ? Number(flatFreightValue) : null;
    if (flatFreightNumber != null && (!Number.isFinite(flatFreightNumber) || flatFreightNumber < 0)) {
      toast.error(tx("Flat freight fee must be a valid non-negative dollar amount"));
      return;
    }
    // For image URL fields: only send the field if the user actually changed it
    // from the original value. This prevents a stale empty string from wiping
    // an existing image that was set in a previous session.
    const orig = style;
    const imgField = (current: string, original: string | null | undefined) => {
      const cur = current.trim() || null;
      const was = original?.trim() || null;
      return cur !== was ? cur : undefined; // undefined = omit from patch (server won't touch it)
    };
    // Own ZIPs only. Empty (null) inherits; never write effectiveWarehouseZips back.
    const payload = {
      id: style.id,
      featuredLabel: featuredLabel.trim() || null,
      aliasName: aliasName.trim() || null,
      ourName: ourName.trim(),
      doorStyle: doorStyle.trim() || null,
      // No hand-typed color field any more: a stale/blank hex-like value follows the
      // door color source's resolved hex; a saved color name is kept.
      color: doorColorColumnForSave({
        saved: color,
        confirmedSource: colorSource.stored?.source === "paint-brand" || colorSource.stored?.source === "hex" || colorSource.stored?.source === "sherwin-williams",
        resolvedHex: doorColor.appliedHex,
      }),
      renderHex: /^#[0-9a-f]{6}$/i.test(renderHex.trim()) ? renderHex.trim().toLowerCase() : null,
      doorShape: doorShape || null,
      finish: finish.trim() || null,
      woodSpecies: woodSpecies.trim() || null,
      warehouseZips: warehouseZips.length > 0 ? warehouseZips : null,
      flatFreightFeeCents: flatFreightNumber == null ? null : Math.round(flatFreightNumber * 100),
      doorSampleImageUrl: imgField(doorSampleImageUrl, orig.doorSampleImageUrl),
      drawerSampleImageUrl: imgField(drawerSampleImageUrl, orig.drawerSampleImageUrl),
      roomSceneImageUrl: imgField(roomSceneImageUrl, orig.roomSceneImageUrl),
      thumbnailImageUrl: imgField(thumbnailImageUrl, orig.thumbnailImageUrl),
      cornerSwatchImageUrl: imgField(cornerSwatchImageUrl, orig.cornerSwatchImageUrl),
      railWidth: enteredRail,
      stileWidth: enteredStile,
      centerRailWidth: centerRailWidth.trim() ? parseFloat(centerRailWidth) : null,
      panelConstruction,
      bevelWidth: bevelWidth.trim() ? parseFloat(bevelWidth) : null,
      bevelDepth: bevelDepth.trim() ? parseFloat(bevelDepth) : null,
      insideEdgeProfile: insideEdgeProfile.trim() || null,
      drawerFrontType,
      grainDirection,
      finishSheen,
      profileNotes: profileNotes.trim() || null,
      profileDescription: profileDescription.trim() || null,
      sourceSpecification: effectiveFrameCitation || null,
      styleVerified,
      styleSourceNote: styleSourceNote.trim() || null,
      // Confirmed selector choice only. Omitted when nothing is chosen, so an
      // unset row stays NULL (current color order). localStorage remains a cache.
      doorColorSourceSelection: colorSource.stored ? doorColorSourceSelectionForSave(colorSource.stored) : undefined,
    } as Parameters<typeof update.mutate>[0];

    const requested = specBatchRef.current?.selection() ?? null;
    let accepted = requested;
    if (requested && requested.styleIds.length > 0) {
      if (requested.groups.length === 0) {
        toast.error(tx("Choose at least one spec group to copy, or clear the other styles."));
        return;
      }
      const block = frameCopyBlockReason(specValuesFromEditor(editorSpecInput()), requested.groups);
      if (block) {
        toast.error(block);
        return;
      }
      setSavePhase("confirming");
      saveLock.current = true;
      accepted = await specBatchRef.current!.confirm();
      if (!accepted) {
        saveLock.current = false;
        setSavePhase("idle");
        return;
      }
    }

    saveLock.current = true;
    setSavePhase("saving");
    setColorSourceSaveError(null);
    try {
      await update.mutateAsync(payload);
      if (accepted && accepted.styleIds.length > 0) {
        const patch = buildSpecPatch(specValuesFromEditor(editorSpecInput()), accepted.groups);
        const result = await applySpecPatchToStyles(
          (input) => applySiblingSpecs.mutateAsync(input as Parameters<typeof applySiblingSpecs.mutateAsync>[0]),
          accepted.styleIds,
          patch,
        );
        const notice = specBatchToast(result.saved, result.failed);
        if (notice.kind === "success") toast.success(notice.message);
        else toast.error(notice.message);
      } else {
        toast.success(tx("Style updated"));
      }
      saveGlazing(style.id, glazing);
      saveDoorSkin(style.id, doorSkin);
      saveDoorColorDescription(style.id, colorDescription);
      if (bakeAfterSave) {
        // Reuse the existing Designer "Final preview" room-scene flow (InteractiveRoom3D openPhotoRenderDialog);
        // it keeps its own confirmations and never starts the Gemini path automatically.
        window.open(`${designerWorkspaceHref({ doorStyleId: style.id, distributorId: style.distributorId })}&bakeRoomScene=1`, "_blank", "noopener,noreferrer");
      }
      onSaved();
      onClose();
      // Deep link from the design view: Save returns the person to the same spot in
      // the design, on the same cabinet, instead of dropping them in the admin tab.
      // The design's own URL was carried through; we only use a same-origin path.
      const deepLinkReturn = readDoorStyleEditRequest(
        typeof window === "undefined" ? null : window.location.search,
      )?.returnTo ?? null;
      if (deepLinkReturn) {
        window.location.assign(designReturnUrl({ returnTo: deepLinkReturn }));
        return;
      }
      // After the bake window has opened (separate tab, not cancelled by this), go to the
      // existing style audit screen (Admin → Door Rendering Audit) focused on this style.
      openStyleAudit(style.id, style.ourName ?? "");
    } catch {
      // The current-style mutation reports its own toast.
    } finally {
      saveLock.current = false;
      setSavePhase("idle");
    }
  }

  const inheritedZips = inheritedVendorZipsForEditor(style, warehouseZips);

  function addWarehouseZip() {
    const result = addShippingOriginZip(warehouseZips, newWarehouseZip);
    if (result.status === "invalid") {
      toast.error(tx("Shipping origin ZIP must be exactly 5 digits"));
      return;
    }
    if (result.status === "duplicate") {
      toast.message(tx("This shipping origin ZIP is already listed"));
      setNewWarehouseZip("");
      return;
    }
    setWarehouseZips(result.zips);
    setNewWarehouseZip("");
  }

  // Sync fields when the style prop changes (e.g. list refreshes)
  const prevId = useMemo(() => style.id, [style.id]);
  if (open && style.id !== prevId) resetToStyle(style);

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="!flex h-[min(90dvh,800px)] max-h-[calc(100dvh-2rem)] w-[min(42rem,calc(100vw-2rem))] flex-col overflow-hidden p-5 sm:max-w-none">
        <DialogHeader className="shrink-0">
          <DialogTitle className="flex items-center gap-2">
            <Pencil className="h-4 w-4 text-amber-600" />
            {tx("Edit Door Style")}
            <VendorUpdateBadge style={style} />
            <span className="font-mono text-xs font-normal text-muted-foreground ml-1">{style.ourName}</span>
          </DialogTitle>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto py-2 pr-2 [scrollbar-gutter:stable]">

          {/* Alias Name (CD_STANDARDS white-label) */}
          <div className="rounded-lg border border-amber-200 bg-amber-50/60 px-3 py-3 space-y-1.5">
            <Label htmlFor="ed-alias">
              {tx("Alias Name")}{" "}
              <span className="text-muted-foreground font-normal text-xs">{tx("(white-label public name — what customers see)")}</span>
            </Label>
            <Input
              id="ed-alias"
              value={aliasName}
              onChange={(e) => setAliasName(e.target.value)}
              placeholder={tx("e.g. {0}", { "0": style.ourName })}
            />
            {aliasName.trim() && (
              <button
                type="button"
                onClick={() => setAliasName("")}
                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
              >
                <RotateCcw className="h-3 w-3" /> {tx("Clear alias (show internal name)")}
              </button>
            )}
            <p className="text-xs text-muted-foreground">
              {tx("This is the CD_STANDARDS white-label name shown in the catalog, designer, and door styles page.\n              Leave blank to fall back to the internal name.")}
            </p>
          </div>

          {/* Legacy public label (kept for backward compat) */}
          <div className="rounded-lg border border-border bg-muted/30 px-3 py-3 space-y-1.5">
            <Label htmlFor="ed-label">
              {tx("Featured Label")}{" "}
              <span className="text-muted-foreground font-normal text-xs">{tx("(legacy override)")}</span>
            </Label>
            <Input
              id="ed-label"
              value={featuredLabel}
              onChange={(e) => setFeaturedLabel(e.target.value)}
              placeholder={tx("Default: {0}", { "0": style.ourName })}
            />
            {featuredLabel.trim() && (
              <button
                type="button"
                onClick={() => setFeaturedLabel("")}
                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
              >
                <RotateCcw className="h-3 w-3" /> {tx("Reset to default")}
              </button>
            )}
            <p className="text-xs text-muted-foreground">
              {tx("Legacy field. Use Alias Name above instead.")}
            </p>
          </div>

          {/* Internal name */}
          <div className="space-y-1.5">
            <Label htmlFor="ed-name">
              {tx("Internal Name")}{" "}
              <span className="text-muted-foreground font-normal text-xs">{tx("(admin only)")}</span>
            </Label>
            <Input
              id="ed-name"
              value={ourName}
              onChange={(e) => setOurName(e.target.value)}
              placeholder={tx("e.g. Lumina White")}
            />
          </div>

          {isMilestoneCrystalGlass(style) ? (
            <CrystalGlassControls
              showGlassType
              showLighting={false}
              glassType={crystalGlassType}
              interiorLight={false}
              onGlassTypeChange={(next) => {
                setCrystalGlassType(next);
                saveCrystalGlassType(style.id, next);
              }}
              onInteriorLightChange={() => {}}
              note="One glass type for every cabinet in this style. Interior lighting is a plan switch in the designer and is not priced."
            />
          ) : null}

          <div className="rounded-lg border border-sky-200 bg-sky-50/50 px-3 py-3 space-y-2">
            <Label htmlFor="ed-warehouse-zip" className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-sky-700" />
              {tx("Shipping Origin ZIPs")}
              <span className="text-muted-foreground font-normal text-xs">{tx("(admin only)")}</span>
            </Label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                id="ed-warehouse-zip"
                value={newWarehouseZip}
                onChange={(e) => setNewWarehouseZip(e.target.value.replace(/\D/g, "").slice(0, 5))}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addWarehouseZip();
                  }
                }}
                placeholder={tx("5-digit distributor warehouse ZIP")}
                inputMode="numeric"
                autoComplete="postal-code"
                maxLength={5}
              />
              <Button type="button" variant="outline" className="shrink-0" onClick={addWarehouseZip}>
                <Plus className="mr-1.5 h-4 w-4" /> {tx("Add ZIP")}
              </Button>
            </div>
            {warehouseZips.length > 0 ? (
              <div className="flex flex-wrap gap-2" aria-label={tx("Saved shipping origin ZIPs")}>
                {warehouseZips.map((zip) => (
                  <Badge key={zip} variant="secondary" className="gap-1 py-1 pl-2.5 pr-1">
                    {zip}
                    <button
                      type="button"
                      className="rounded-sm p-0.5 text-muted-foreground hover:bg-background hover:text-foreground"
                      onClick={() => setWarehouseZips((current) => current.filter((item) => item !== zip))}
                      aria-label={tx("Remove shipping origin ZIP {0}", { "0": zip })}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            ) : (
              <InheritedVendorOriginZips zips={inheritedZips} />
            )}
            <Button
              type="button"
              variant="outline"
              data-testid="use-vendor-zips"
              onClick={() => setWarehouseZips([])}
              disabled={warehouseZips.length === 0 || inheritedVendorZipsForEditor(style, []).length === 0}
            >
              {tx("Use vendor zips")}
            </Button>
            <p className="text-xs text-muted-foreground">
              {tx("Add every verified warehouse ZIP for this Door Style. Live freight uses the saved origin nearest to the delivery ZIP; these private origins override the general distributor/global fallback for this style. Leave the list empty to inherit the vendor cabinet warehouse coverage. Inherited ZIPs are not copied onto this style. A closed warehouse is never chosen, even when its ZIP is still listed.")}
            </p>
            <WarehouseOpenControls distributorId={style.distributorId} />
            <div className="space-y-1.5 pt-1">
              <Label htmlFor="ed-flat-freight">{tx("Plan B flat freight fee (optional)")}</Label>
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground">$</span>
                <Input
                  id="ed-flat-freight"
                  value={flatFreightDollars}
                  onChange={(e) => setFlatFreightDollars(e.target.value)}
                  placeholder={tx("Used only when the live quote is unavailable")}
                  inputMode="decimal"
                />
              </div>
              <p className="text-xs text-muted-foreground">
                {tx("Use this only when the distributor gives this cabinet line an approved fallback charge. The live carrier quote remains Plan A; Operations markup and delivery accessorials stay separate.")}
              </p>
            </div>
          </div>

          {/* Door style type. The door color source panel below is the only color field. */}
          <div className="grid grid-cols-1 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="ed-doorstyle">{tx("Door Style Type")}</Label>
              <Input
                id="ed-doorstyle"
                value={doorStyle}
                onChange={(e) => setDoorStyle(e.target.value)}
                placeholder={tx("e.g. Shaker")}
              />
              <ApprovedDoorStyleChips value={doorStyle} onPick={setDoorStyle} testId="ed-approved-door-styles" />
            </div>
          </div>

          {/* One door color panel: the tiles, the editors, the pictures and the
              WalzCraft wizard together, so a change is seen where it is made. */}
          {/* ONE door color source selector, top of the color panel (Tom, Nov 12 2026). */}
          {(() => {
            const sherwinPicker = (
            <DoorEditorWalzAudit
              style={{
                id: style.id,
                distributorId: style.distributorId,
                ourName,
                aliasName,
                distributorName: style.distributorName,
                supplierBrandName: style.supplierBrandName,
                styleCode: style.styleCode,
                doorStyle,
                color,
                finish,
                woodSpecies,
                renderHex,
                grainDirection,
                railWidth: style.railWidth,
                doorSampleImageUrl: doorSampleImageUrl || style.doorSampleImageUrl,
                thumbnailImageUrl: thumbnailImageUrl || style.thumbnailImageUrl,
                profileImageUrl: style.doorSampleImageUrl,
              }}
              sampleUrl={doorSampleImageUrl || style.doorSampleImageUrl || ""}
              others={catalogStyles.map((item) => ({ id: item.id, distributorId: item.distributorId, ourName: item.ourName, styleCode: item.styleCode }))}
              awaitingConfirm={Boolean(colorSource.pendingSherwin)}
              onApply={(patch: MatchSavePatch) => {
                if (colorLocked) return;
                // Held until Confirm in the door color source selector.
                pendingSherwinPatch.current = patch;
              }}
              onSaveFinish={(finishRecord: WizardDoorFinish) => {
                if (colorLocked) return;
                if (colorSource.active !== "sherwin-williams") {
                  dispatchColorSource({ type: "choose", option: "sherwin-williams", aiAvailable, now: new Date().toISOString() });
                }
                dispatchColorSource({ type: "pendingSherwin", color: finishRecord });
              }}
              onProfileImage={(image) => {
                if (!image) return;
                setDoorSampleImageUrl(image.url);
                update.mutate({ id: style.id, doorSampleImageUrl: image.url } as Parameters<typeof update.mutate>[0]);
              }}
              uploadImage={uploadWizardImage}
              onReplicate={(ids, patch) => {
                for (const id of ids) {
                  applySiblingSpecs.mutate({ id, renderHex: patch.renderHex, woodSpecies: patch.woodSpecies, grainDirection: patch.grainDirection } as Parameters<typeof applySiblingSpecs.mutate>[0]);
                }
              }}
            />
            );
            // A stored paint brand is a confirmed hex too (Valspar 4009-3 #353e47), so the
            // Hex tile and field follow it instead of falling back to the old render hex.
            const storedPickedHex = colorSource.stored?.source === "hex" || colorSource.stored?.source === "paint-brand"
              ? colorSource.stored.hex
              : null;
            const pendingHex = colorSource.pendingHex
              ?? storedPickedHex ?? "";
            // A tile with no picture stays empty (striped placeholder + warning dot):
            // the Hex tile only paints once a hex has been picked or confirmed.
            const hexSwatch = normalizeHex(colorSource.pendingHex)
              ?? storedPickedHex
              ?? normalizeHex(renderHex)
              ?? normalizeHex(style.renderHex);
            const sherwinHex = colorSource.pendingSherwin?.hex
              ?? (colorSource.stored?.source === "sherwin-williams" ? colorSource.stored.color.hex : null);
            const hexPicker = (
              <div className="space-y-1.5">
                <div data-testid="door-color-lock" data-locked={colorLocked ? "true" : "false"} className="flex flex-wrap items-center gap-2 text-xs">
                  {colorLocked ? (
                    <>
                      <Lock className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
                      <span className="font-semibold text-amber-800">{tx("Color locked")}</span>
                      <button
                        type="button"
                        data-testid="door-color-unlock"
                        onClick={() => { if (window.confirm(tx("Change the locked color?"))) setColorUnlocked(true); }}
                        className="rounded border border-amber-600 px-2 py-0.5 text-[11px] font-semibold text-amber-800"
                      >
                        {tx("Unlock to edit")}
                      </button>
                    </>
                  ) : selectedDoorHex(colorSource.stored) ? (
                    <>
                      <LockOpen className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                      <span className="text-muted-foreground">{tx("Unlocked for this edit. Confirm a color to lock it again.")}</span>
                    </>
                  ) : null}
                </div>
                <Label htmlFor="ed-color-source-hex">{tx("Hex")}</Label>
                <div className="flex items-center gap-2">
                  <Input id="ed-color-source-hex" data-testid="door-color-source-hex-input" disabled={colorLocked} value={pendingHex} onChange={(event) => dispatchColorSource({ type: "pendingHex", hex: event.target.value })} placeholder={renderHex || "#2a211c"} />
                  <input aria-label={tx("Pick hex")} type="color" disabled={colorLocked} value={/^#[0-9a-f]{6}$/i.test(pendingHex) ? pendingHex : (/^#[0-9a-f]{6}$/i.test(renderHex) ? renderHex : "#f2f0ea")} onChange={(event) => dispatchColorSource({ type: "pendingHex", hex: event.target.value })} />
                </div>
                {/* One picker, moved under the Hex tile (Tom, Nov 12 2026). */}
                <SampleEyedropper
                  images={[
                    { url: doorSampleImageUrl || style.doorSampleImageUrl || "", label: "Sample door" },
                    ...(walzDoor?.photo ? [{ url: walzDoor.photo, label: `${walzDoor.distributor ?? "Distributor"} brochure` }] : []),
                  ]}
                  onPick={(hex) => { if (!colorLocked) dispatchColorSource({ type: "pendingHex", hex }); }}
                  locked={colorLocked}
                  editedDoor={thumb(style)}
                />
                <p className="text-xs text-muted-foreground">{tx("Resolved for render:")} {doorColor.appliedHex}</p>
              </div>
            );
            return (
              <>
                <section data-testid="door-color-panel" className="space-y-3 rounded-lg border-2 border-[#d4a75a] bg-[#fffaf1] px-3 py-3">
                <DoorColorSourceSelector
                  bare
                  locked={colorLocked}
                  draft={colorSource}
                  dispatch={dispatchColorSource}
                  aiAvailable={aiAvailable}
                  aiAccepted={aiAccepted}
                  supplierPhotoUrl={doorSampleImageUrl || style.doorSampleImageUrl || style.thumbnailImageUrl || null}
                  // An accepted render wins. Failing that, the AI profile image the editor already
          // saved (0281) belongs on this tile - otherwise the generated image is
          // stored and never shown anywhere (Tom, Nov 15 2026).
          aiImageUrl={aiTile.url}
                  sherwinHex={sherwinHex}
                  hexSwatch={hexSwatch}
                  sherwinPicker={null}
                  hexPicker={hexPicker}
                  hexSeed={normalizeHex(renderHex)}
                  onOpenAiMaker={() => openStyleAudit(style.id, style.ourName ?? "")}
                />
                {colorSourceSaveError && (
                  <p data-testid="door-color-source-save-error" role="alert" className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
                    {colorSourceSaveError}
                  </p>
                )}
                {(() => {
                  const supplierPhoto = doorSampleImageUrl || style.doorSampleImageUrl || style.thumbnailImageUrl || null;
                  const aiPicture = aiTile.url;
                  const slots = buildFourSlots({
                    supplierPhotoUrl: supplierPhoto,
                    aiImageUrl: aiPicture,
                    aiAvailable,
                    aiAccepted,
                    aiAuditCaptureOnly: aiTile.auditCaptureOnly,
                    stored: colorSource.stored,
                    listing: sourcesListing.listing,
                    now: new Date().toISOString(),
                    styleFinish: doorColor.appliedCategory,
                  });
                  const doorProfile = {
                    doorStyle: doorStyle || null,
                    doorPanelType: null,
                    railWidth: railWidth || null,
                    stileWidth: stileWidth || null,
                    panelConstruction: panelConstruction as "raised" | "flat" | "slab" | "glass",
                    bevelWidth: bevelWidth || null,
                    bevelDepth: bevelDepth || null,
                    insideEdgeProfile: insideEdgeProfile || null,
                    drawerFrontType: drawerFrontType as "five-piece-raised" | "five-piece-flat" | "slab",
                    grainDirection: grainDirection as "vertical-stiles-horizontal-rails" | "vertical" | "horizontal" | "none",
                    finishSheen: finishSheen as "satin" | "matte" | "gloss",
                  };
                  return (
                    <DoorColorSourceFourPreview
                      slots={slots}
                      saving={update.isPending}
                      locked={colorLocked}
                      allSlotsSaved={listingIsAvailable(sourcesListing.listing)}
                      doorProfile={doorProfile}
                      style={{
                        styleId: style.id,
                        name: ourName || style.ourName,
                        code: style.styleCode ?? null,
                        distributorName: style.distributorName ?? null,
                        identity: colorSourceStyle as unknown as Record<string, unknown>,
                      }}
                      // Checking a slot goes through the same reducer and the same persist effect as
                      // a Confirm: Sherwin-Williams and hex slots already hold a confirmed value.
                      onChoose={(slot: FourSlot) => {
                        if (!slot.selection) return;
                        dispatchColorSource({ type: "reset", stored: slot.selection });
                      }}
                      // An empty Hex tile confirms its own hex: it fills, checks and saves through the same effect.
                      onPickHex={(hex) => {
                        const picked = parseDoorColorSourceSelection({ source: "hex", confirmed: true, chosenAt: new Date().toISOString(), hex });
                        if (picked) dispatchColorSource({ type: "reset", stored: picked });
                      }}
                      // An empty Sherwin-Williams tile opens the wizard's wheels (the one picker) and waits for Confirm.
                      onRequestSherwin={() => {
                        if (colorSource.active !== "sherwin-williams") {
                          dispatchColorSource({ type: "choose", option: "sherwin-williams", aiAvailable, now: new Date().toISOString() });
                        }
                        const wizard = document.querySelector('[data-testid="door-color-source-wizard-tools"]');
                        (wizard as { scrollIntoView?: (options?: unknown) => void } | null)?.scrollIntoView?.({ behavior: "smooth", block: "center" });
                      }}
                      hexSeed={sherwinHex ?? normalizeHex(renderHex) ?? null}
                      pendingSherwin={colorSource.active === "sherwin-williams" && colorSource.pendingSherwin
                        ? { label: colorSource.pendingSherwin.label || colorSource.pendingSherwin.code, hex: colorSource.pendingSherwin.hex, finish: colorSource.pendingSherwin.finish }
                        : null}
                      onConfirmSherwin={() => dispatchColorSource({ type: "confirm", now: new Date().toISOString() })}
                    />
                  );
                })()}
                <p data-testid="door-color-source-resolved" className="text-xs text-muted-foreground">
                  {tx("Resolved colour:")} <span className="font-mono">{doorColor.appliedHex}</span> {tx("· from")} {DOOR_COLOR_ORIGIN_LABEL[doorColor.appliedSource] ?? doorColor.appliedSource}
                </p>
                <DoorBestPicturePicker
                  pictures={[
                    { id: "supplier", label: "Supplier photo", url: doorSampleImageUrl || style.doorSampleImageUrl || "" },
                    { id: "brochure", label: "Brochure photo", url: walzDoor?.photo ?? "" },
                    { id: "ai", label: "AI render", url: style.approvedReferenceImageUrl ?? "" },
                    { id: "thumbnail", label: "Thumbnail", url: thumbnailImageUrl || style.thumbnailImageUrl || "" },
                  ]}
                  selectedUrl={doorSampleImageUrl || style.doorSampleImageUrl}
                  onPick={(picture) => setDoorSampleImageUrl(picture.url)}
                />
                {/* The WalzCraft wizard stays visible for door profile and grain; its
                    wheels are the single Sherwin-Williams picker, so the tile editor
                    never mounts a second copy. */}
                <section data-testid="door-color-source-wizard-tools" className="space-y-2 rounded-lg border border-[#d7a46c] bg-[#fffdf9] px-3 py-3">
                  <div>
                    <span className="text-xs font-semibold">{tx("WalzCraft wizard — door profile & grain")}</span>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {tx("Door profile image, grain and the Sherwin-Williams wheels. A chip counts only after Confirm on the Sherwin-Williams tile above.")}
                    </p>
                  </div>
                  {sherwinPicker}
                  {/* Always visible beside the wheels, so Confirm is findable whatever
                      tile is selected; it enables as soon as a chip is applied. */}
                  {(
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        data-testid="door-color-source-sherwin-confirm-wizard"
                        disabled={colorLocked || !colorSource.pendingSherwin}
                        onClick={() => dispatchColorSource({ type: "confirm", now: new Date().toISOString() })}
                        className="rounded-md border border-emerald-600 px-2 py-1 text-[11px] font-semibold text-emerald-700 disabled:cursor-not-allowed disabled:border-border disabled:text-muted-foreground disabled:opacity-50"
                      >
                        {tx("Confirm this chip")}
                      </button>
                      <span className="text-xs text-muted-foreground">
                        {tx("Pick a chip on a wheel above, then confirm. Until then the door keeps its supplier photo.")}
                      </span>
                    </div>
                  )}
                </section>
          <GlazingControl {...glazing} onChange={setGlazing} />
          <DoorSkinField value={doorSkin} onChange={setDoorSkin} woodGrain={isWoodGrain} />
          {(() => {
            const door = walzDoor;
            if (!door || !isWoodGrain) return null;
            const scenes = [style.roomSceneImageUrl, ...(style.roomScenes ?? []).map((r) => r.imageUrl)].filter((u): u is string => !!u);
            return <WalzCraftErrorBoundary label={tx("Wood grain tiles")}><WoodGrainTileTool styleId={style.id} colorName={colorLabel(door)} sceneUrls={Array.from(new Set(scenes))} /></WalzCraftErrorBoundary>;
          })()}
          </section>
              </>
            );
          })()}

          <DoorRenderOverrides
            woodGrain={woodGrainLabel ? { label: woodGrainLabel, swatchUrl: woodGrainSwatch, horizontal: woodGrainLabel.endsWith("Horizontal") } : null}
            renderHex={renderHex}
            onRenderHex={setRenderHex}
            doorShape={doorShape}
            onDoorShape={setDoorShape}
            besideEyedropper={<WalzCraftManualDoorPicker value={manualDoorId} onChange={(id) => { setManualDoorId(id); writeManualDoorId(style.id, id); }} />}
            preview={resolveDoorShapeDecision({
              ourName,
              styleCode: style.styleCode,
              doorStyle,
              doorPanelType: style.doorPanelType,
              panelConstruction,
              doorShape: doorShape || null,
              profileDescription,
              profileNotes,
              color,
              renderHex,
            })}
            resolvedHex={doorColor.appliedHex}
            colorReview={doorColor.review}
            colorFromSelector
          />

          {/* WalzCraft match (read-only; approvals are localStorage only) */}
          <div data-testid="edit-dialog-walzcraft-match">
            <WalzCraftErrorBoundary>
              {/* Current door photo now sits beside the eyedropper (see DoorRenderOverrides). */}
              <WalzCraftMatchForStyle style={style} door={walzDoor} hideBrochurePhoto />
              <WalzCraftApplyPanel style={style} door={walzDoor} values={walzFormValues} onApply={applyWalzFormValues} />
            </WalzCraftErrorBoundary>
          </div>

          {/* Frame Profile Measurements */}
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 px-3 py-3 space-y-3">
            <div>
              <span className="text-xs font-semibold text-emerald-800">{tx("Frame Profile Measurements")}</span>
              <p className="text-xs text-muted-foreground mt-0.5">{tx("Enter widths in inches (e.g.")} <code>0.5</code> = 1/2", <code>3</code> {tx("= 3\"). Applies to all door style types — Shaker, Slim Shaker, Double Shaker, Raised Panel, Beaded, Inset, Slab, etc.")}</p>
            </div>
            <div className="flex items-start gap-2 rounded-md border border-emerald-200 bg-background/70 px-2.5 py-2 text-xs">
              {designerFrameReady ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" /> : <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />}
              <div>
                <span className="font-semibold text-foreground">{designerFrameReady ? tx("Ready for Designer") : frameEntryStatus === "complete" ? tx("Source citation needed") : frameEntryStatus === "partial" ? tx("Partial frame entry") : tx("No frame measurement entered")}</span>
                <p className="mt-0.5 text-muted-foreground">{designerFrameReady ? tx("The cited rail and stile values are the Designer’s rendered frame dimensions for this exact style.") : frameEntryStatus === "complete" ? tx("Add the official source citation before these dimensions can render. The Designer will retain its neutral fallback.") : frameEntryStatus === "partial" ? tx("Enter both rail and stile widths to record a complete verified frame. A blank dimension keeps the neutral fallback.") : tx("Leave blank only when a verified source measurement is unavailable; the Designer retains its neutral fallback.")}</p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="ed-rail">{tx("Rail Width (in)")}</Label>
                <Input
                  id="ed-rail"
                  type="number"
                  min="0" max="99" step="0.125"
                  value={railWidth}
                  onChange={(e) => setRailWidth(e.target.value)}
                  placeholder={tx("e.g. 2.5")}
                />
                <p className="text-xs text-muted-foreground">{tx("Top & bottom rail")}</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ed-stile">{tx("Stile Width (in)")}</Label>
                <Input
                  id="ed-stile"
                  type="number"
                  min="0" max="99" step="0.125"
                  value={stileWidth}
                  onChange={(e) => setStileWidth(e.target.value)}
                  placeholder={tx("e.g. 2.5")}
                />
                <p className="text-xs text-muted-foreground">{tx("Left & right stile")}</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ed-center-rail">{tx("Center Rail (in)")}</Label>
                <Input
                  id="ed-center-rail"
                  type="number"
                  min="0" max="99" step="0.125"
                  value={centerRailWidth}
                  onChange={(e) => setCenterRailWidth(e.target.value)}
                  placeholder={tx("e.g. 2.5")}
                />
                <p className="text-xs text-muted-foreground">{tx("Mid rail if any")}</p>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>{tx("Panel construction")}</Label>
                <Select value={panelConstruction} onValueChange={(value) => setPanelConstruction(value as NonNullable<AdminStyle["panelConstruction"]>)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="raised">{tx("Raised panel")}</SelectItem>
                    <SelectItem value="flat">{tx("Flat panel")}</SelectItem>
                    <SelectItem value="slab">{tx("Slab")}</SelectItem>
                    <SelectItem value="glass">{tx("Glass")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ed-bevel-width">{tx("Bevel width (in)")}</Label>
                <Input id="ed-bevel-width" type="number" min="0" max="12" step="0.125" value={bevelWidth} onChange={(event) => setBevelWidth(event.target.value)} placeholder={tx("e.g. 0.5")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ed-bevel-depth">{tx("Bevel depth (in)")}</Label>
                <Input id="ed-bevel-depth" type="number" min="0" max="4" step="0.0625" value={bevelDepth} onChange={(event) => setBevelDepth(event.target.value)} placeholder={tx("e.g. 0.18")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ed-edge-profile">{tx("Inside-edge profile")}</Label>
                <Input id="ed-edge-profile" value={insideEdgeProfile} onChange={(event) => setInsideEdgeProfile(event.target.value)} placeholder={tx("e.g. beveled ogee")} />
              </div>
              <div className="space-y-1.5">
                <Label>{tx("Drawer front")}</Label>
                <Select value={drawerFrontType} onValueChange={(value) => setDrawerFrontType(value as NonNullable<AdminStyle["drawerFrontType"]>)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="five-piece-raised">{tx("5-piece raised panel")}</SelectItem>
                    <SelectItem value="five-piece-flat">{tx("5-piece flat panel")}</SelectItem>
                    <SelectItem value="slab">{tx("Slab")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{tx("Finish sheen")}</Label>
                <Select value={finishSheen} onValueChange={(value) => setFinishSheen(value as NonNullable<AdminStyle["finishSheen"]>)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="satin">{tx("Satin")}</SelectItem>
                    <SelectItem value="matte">{tx("Matte")}</SelectItem>
                    <SelectItem value="gloss">{tx("Gloss")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>{tx("Wood-grain direction")}</Label>
              <Select value={grainDirection} onValueChange={(value) => setGrainDirection(value as NonNullable<AdminStyle["grainDirection"]>)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="vertical-stiles-horizontal-rails">{tx("Vertical stiles / horizontal rails")}</SelectItem>
                  <SelectItem value="vertical">{tx("Vertical")}</SelectItem>
                  <SelectItem value="horizontal">{tx("Horizontal")}</SelectItem>
                  <SelectItem value="none">{tx("No visible grain direction")}</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">{tx("The 3D Designer uses these physical profile settings only for this catalog style. Provide or cite a sample-door source before entering frame dimensions.")}</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ed-frame-source">{tx("Official frame source citation")}</Label>
              <Input
                id="ed-frame-source"
                ref={frameSourceRef}
                value={sourceSpecification}
                onChange={(event) => setSourceSpecification(event.target.value)}
                placeholder={tx("e.g. Skyline 2026 Slim Shaker catalog — exact style code SS-DW")}
              />
              <p className="text-xs text-muted-foreground">{tx("Required with rail and stile measurements. Cite the official document and exact supplier style code; generic family assumptions do not render.")}</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ed-profile-notes">{tx("Profile Notes")}</Label>
              <Input
                id="ed-profile-notes"
                value={profileNotes}
                onChange={(e) => setProfileNotes(e.target.value)}
                placeholder={tx("e.g. Ogee profile, Beaded inner edge, Step detail")}
              />
            </div>
          </div>

          {/* Profile Description */}
          <div className="space-y-1.5">
            <Label htmlFor="ed-profile-desc">{tx("Profile Description")}</Label>
            <textarea
              id="ed-profile-desc"
              value={profileDescription}
              onChange={(e) => setProfileDescription(e.target.value)}
              rows={5}
              placeholder={tx("Long-form educational description shown on the public Door Styles page. Explain what makes this profile unique, its construction, and ideal use cases.")}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 resize-y"
            />
            <p className="text-xs text-muted-foreground">{tx("Shown in the style detail popup and the Door Styles education guide.")}</p>
          </div>

          {/* AI door-description comparison (door editor only; nothing runs until started) */}
          <AiDoorDescriptionCompare
            style={{
              id: style.id,
              doorStyle,
              color,
              renderHex,
              finish,
              woodSpecies,
              panelConstruction,
              railWidth,
              stileWidth,
              bevelWidth,
              bevelDepth,
              insideEdgeProfile,
              finishSheen,
              grainDirection,
            }}
            sampleUrl={doorSampleImageUrl || style.doorSampleImageUrl || null}
            onChooseOfficial={handleChooseOfficialDescription}
            onProfileSaved={onSaved}
          />

          {/* Plain-text color description: sheen, undertone, and the finish beyond a hex. */}
          <DoorColorDescriptionField
            styleId={style.id}
            onChange={setColorDescription}
            onSave={setColorDescription}
          />

          {/* Finish + Wood species */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="ed-finish">{tx("Finish")}</Label>
              <Input
                id="ed-finish"
                value={finish}
                onChange={(e) => setFinish(e.target.value)}
                placeholder={tx("e.g. Painted")}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ed-wood">{tx("Wood Species")}</Label>
              <Input
                id="ed-wood"
                value={woodSpecies}
                onChange={(e) => setWoodSpecies(e.target.value)}
                placeholder={tx("e.g. Maple")}
              />
            </div>
          </div>

          <ApplySpecsToOtherStyles
            ref={specBatchRef}
            current={style}
            styles={catalogStyles}
            locked={savePhase !== "idle"}
          />

          {/* Images — upload from device or paste a URL; changes save site-wide */}
          <div className="space-y-4">
            <Label className="text-sm font-medium">{tx("Images")}</Label>
            <p className="text-xs text-muted-foreground -mt-2">
              {tx("Upload a photo from your device or paste an image URL. Saving applies the change\n              everywhere this door style appears — catalog, door styles page, the kitchen designer,\n              and the family/product page.")}
            </p>

            {/* Room scene gets the prominent, larger preview */}
            <ImageField
              label={tx("Room Scene Photo")}
              hint="The full kitchen scene shown on the family/product page and home showcase."
              value={roomSceneImageUrl}
              onChange={setRoomSceneImageUrl}
              big
              slot="room-scene"
            />
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-3 space-y-3">
              <div>
                <p className="text-sm font-semibold text-emerald-900">{tx("Room Scene Library (")}{style.roomScenes?.length ?? 0}/{MAX_SCENES_PER_STYLE})</p>
                <p className="text-xs text-muted-foreground">{tx("Add only verified scenes that match this Door Style. These central scenes are shared with every affiliate; private source notes never appear publicly.")}</p>
              </div>
              {(style.roomScenes?.length ?? 0) > 0 && <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {style.roomScenes?.map((scene) => <div key={scene.id} className="relative overflow-hidden rounded border border-border bg-background">
                  <img src={scene.imageUrl} alt={tx("Verified room scene for {0}", { "0": style.ourName })} className="h-20 w-full object-cover" />
                  <p className="truncate p-1.5 text-[10px] text-muted-foreground">{scene.isVerified ? tx("Verified") : tx("Unverified")}{scene.sourceNote ? tx(" · {0}", { "0": scene.sourceNote }) : ""}</p>
                  <Button type="button" variant="ghost" size="icon" className="absolute right-1 top-1 h-6 w-6 bg-background/90 text-destructive" onClick={() => deleteRoomScene.mutate({ id: scene.id })} aria-label={tx("Remove room scene")}><Trash2 className="h-3.5 w-3.5" /></Button>
                </div>)}
              </div>}
              {(style.roomScenes?.length ?? 0) < MAX_SCENES_PER_STYLE && <div className="space-y-2 border-t border-emerald-200 pt-3">
                <MediaPicker value={newSceneUrl} onChange={setNewSceneUrl} label={tx("Add verified matching scene")} />
                <Input value={newSceneSourceNote} onChange={(e) => setNewSceneSourceNote(e.target.value)} placeholder={tx("Private source verification note (optional)")} className="h-8 text-xs" />
                <Button type="button" size="sm" disabled={!newSceneUrl.trim() || addRoomScene.isPending} onClick={() => addRoomScene.mutate({ styleId: style.id, imageUrl: newSceneUrl, sourceNote: newSceneSourceNote || null, sourceDistributorId: style.distributorId, isVerified: true })}><Plus className="mr-1 h-3.5 w-3.5" />{addRoomScene.isPending ? tx("Adding…") : tx("Add to library")}</Button>
              </div>}
            </div>
            {/* Door Sample + Drawer Sample side-by-side */}
            <ApprovedDoorReferenceNotice
              approvedReferenceImageUrl={style.approvedReferenceImageUrl}
              doorSampleImageUrl={doorSampleImageUrl}
              drawerSampleImageUrl={drawerSampleImageUrl}
              approvedByName={style.approvedByName}
              // We are already IN this style's editor, so Edit re-opens the same
              // dialog rather than navigating: the approval control is right below.
              isAdmin={false}
              styleId={style.id}
              styleCode={style.styleCode}
              styleName={style.ourName}
            />
            <ApproveDoorButton
              styleId={style.id}
              place="featured"
              doorImageUrl={doorSampleImageUrl}
              drawerImageUrl={drawerSampleImageUrl}
            />
            <p className="text-xs text-muted-foreground">
              {tx("The approved reference is not copied into these fields. If a featured photo does not match it, paste the approved image URL yourself. The Designer keeps using the approved reference until then.")}
            </p>
            <div className="rounded-lg border border-blue-200 bg-blue-50/40 px-3 py-3 space-y-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-blue-800">{tx("Elevation Renderer Images")}</span>
                <span className="text-xs text-muted-foreground">{tx("— used in the 3D Designer and elevation renderer")}</span>
              </div>
              <ImageField
                label={tx("DOOR reference")}
                hint="Close-up of the door only. Doors and every wall cabinet use this as one solid face."
                value={doorSampleImageUrl}
                onChange={setDoorSampleImageUrl}
                slot="door-sample"
              />
              <ImageField
                label={tx("DRAWER_FRONT reference")}
                hint="Close-up of the drawer front only. Leave blank to fall back to the door sample."
                value={drawerSampleImageUrl}
                onChange={setDrawerSampleImageUrl}
                slot="door-sample"
              />
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={styleVerified} onChange={(event) => setStyleVerified(event.target.checked)} />
                {tx("Style verified for the Designer and image generator")}
              </label>
              {!styleVerified ? <Badge variant="outline">{tx("Unverified")}</Badge> : null}
              {style.styleVerifiedBy ? <p className="text-xs text-muted-foreground">{tx("Verified by")} {style.styleVerifiedBy}{style.styleVerifiedAt ? tx(" · {0}", { "0": new Date(style.styleVerifiedAt).toLocaleString() }) : ""}</p> : null}
              <Input
                value={styleSourceNote}
                onChange={(event) => setStyleSourceNote(event.target.value)}
                placeholder={tx("Optional: where these specs came from")}
                aria-label={tx("Optional: where these specs came from")}
                className="h-8 text-xs"
              />
              <div
                className="h-20 w-14 rounded border border-border"
                data-testid="wall-cabinet-preview"
                data-preview-hex={doorColor.appliedHex}
                style={(() => {
                  const plan = resolveCabinetFaceImages({ ...style, doorSampleImageUrl, drawerSampleImageUrl }, "wall");
                  // Same color of record the top of this page shows: the live
                  // render hex when one is set, otherwise the resolver's applied
                  // color. Never the raw saved name field, which CSS reads as a
                  // named color (a saved "Blue" would paint pure #0000FF).
                  return plan.doorUrl
                    ? { backgroundImage: `url(${plan.doorUrl})`, backgroundSize: "cover", backgroundPosition: "center" }
                    : { background: doorColor.appliedHex };
                })()}
                aria-label={tx("Wall cabinet preview in the selected color")}
              />
              <p className="text-xs text-muted-foreground">{tx("Wall cabinet preview in the selected color.")}</p>
              <AdminStyleRoomSceneControls
                style={style}
                showIdleHint
                selectedColorHex={doorColor.appliedHex}
                doorSetup={{
                  doorStyle,
                  panelConstruction,
                  doorSampleImageUrl,
                  drawerSampleImageUrl,
                }}
              />
            </div>
            {/* Corner Swatch */}
            <div className="rounded-lg border border-amber-200 bg-amber-50/40 px-3 py-3 space-y-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-amber-800">{tx("Corner Swatch")}</span>
                <span className="text-xs text-muted-foreground">{tx("— angled close-up of the door corner")}</span>
              </div>
              <ImageField
                label={tx("Corner Swatch Photo")}
                hint="Angled close-up showing the door profile, grain, and color at the corner. Shown as an overlay on the Featured Door Styles section and in the designer style picker."
                value={cornerSwatchImageUrl}
                onChange={setCornerSwatchImageUrl}
                slot="thumbnail"
              />
            </div>
            <ImageField
              label={tx("Thumbnail (optional override)")}
              hint="Overrides the door sample as the small thumbnail when set."
              value={thumbnailImageUrl}
              onChange={setThumbnailImageUrl}
              slot="thumbnail"
            />
          </div>
        </div>

        <DialogFooter className="shrink-0 pt-2 border-t border-border sm:justify-between">
          <OpenDesignerLink
            doorStyleId={style.id}
            distributorId={style.distributorId}
            ariaLabel={`Open Designer for ${style.ourName}`}
          />
          <label className="flex items-center gap-1.5 text-xs" data-testid="bake-room-scene-after-save">
            <input type="checkbox" checked={bakeAfterSave} onChange={(e) => setBakeAfterSave(e.target.checked)} />
            {tx("Bake room scene now (opens Designer Final preview after Save)")}
          </label>
          <Button variant="outline" onClick={onClose} disabled={savePhase === "saving"}>
            {tx("Cancel")}
          </Button>
          <Button
            onClick={handleSave}
            disabled={savePhase !== "idle" || !ourName.trim()}
            className="bg-amber-600 hover:bg-amber-700 text-white"
          >
            {savePhase === "saving" ? tx("Saving…") : tx("Save Changes")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Create new door style dialog ─────────────────────────────────────────────

interface CreateDialogProps {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
  distributorOptions: { id: number; name: string }[];
}

function CreateDialog({ open, onClose, onCreated, distributorOptions }: CreateDialogProps) {
  const { tx } = useAdminCopy();
  const [distributorId, setDistributorId] = useState<string>("");
  const [styleCode, setStyleCode] = useState("");
  const [ourName, setOurName] = useState("");
  const [distributorName, setDistributorName] = useState("");
  // A new style starts on the platform default door style (DL Shaker).
  const [doorStyle, setDoorStyle] = useState<string>(PLATFORM_DEFAULT_DOOR_STYLE.doorStyle);
  const [color, setColor] = useState("");
  const [finish, setFinish] = useState("");
  const [woodSpecies, setWoodSpecies] = useState("");

  const createMut = trpc.doorStyles.createDoorStyle.useMutation({
    onSuccess: (data) => {
      toast.success(tx("Door style \"{0}\" created (ID: {1})", { "0": data.ourName, "1": data.id }));
      onCreated();
      onClose();
      // Reset form
      setDistributorId("");
      setStyleCode("");
      setOurName("");
      setDistributorName("");
      setDoorStyle(PLATFORM_DEFAULT_DOOR_STYLE.doorStyle);
      setColor("");
      setFinish("");
      setWoodSpecies("");
    },
    onError: (e) => toast.error(e.message),
  });

  function handleCreate() {
    if (!distributorId) {
      toast.error(tx("Please select a distributor"));
      return;
    }
    if (!styleCode.trim()) {
      toast.error(tx("Style code is required"));
      return;
    }
    if (!ourName.trim()) {
      toast.error(tx("Internal name is required"));
      return;
    }
    createMut.mutate({
      distributorId: Number(distributorId),
      styleCode: styleCode.trim(),
      ourName: ourName.trim(),
      distributorName: distributorName.trim() || undefined,
      doorStyle: doorStyle.trim() || null,
      color: color.trim() || null,
      finish: finish.trim() || null,
      woodSpecies: woodSpecies.trim() || null,
    });
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-emerald-600" />
            {tx("New Door Style")}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="cr-dist">{tx("Distributor *")}</Label>
            <Select value={distributorId} onValueChange={setDistributorId}>
              <SelectTrigger id="cr-dist" className="h-9">
                <SelectValue placeholder={tx("Select distributor…")} />
              </SelectTrigger>
              <SelectContent>
                {distributorOptions.map((d) => (
                  <SelectItem key={d.id} value={String(d.id)}>
                    {d.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="cr-code">{tx("Style Code *")}</Label>
              <Input
                id="cr-code"
                value={styleCode}
                onChange={(e) => setStyleCode(e.target.value)}
                placeholder={tx("e.g. SW, ASP")}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cr-name">{tx("Internal Name *")}</Label>
              <Input
                id="cr-name"
                value={ourName}
                onChange={(e) => setOurName(e.target.value)}
                placeholder={tx("e.g. Slim White")}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cr-distname">{tx("Distributor Name")}</Label>
            <Input
              id="cr-distname"
              value={distributorName}
              onChange={(e) => setDistributorName(e.target.value)}
              placeholder={tx("(defaults to internal name)")}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="cr-doorstyle">{tx("Door Style Type")}</Label>
              <Input
                id="cr-doorstyle"
                value={doorStyle}
                onChange={(e) => setDoorStyle(e.target.value)}
                placeholder={tx("e.g. Shaker")}
              />
              <ApprovedDoorStyleChips value={doorStyle} onPick={setDoorStyle} testId="cr-approved-door-styles" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cr-color">{tx("Color")}</Label>
              <Input
                id="cr-color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                placeholder={tx("e.g. White")}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="cr-finish">{tx("Finish")}</Label>
              <Input
                id="cr-finish"
                value={finish}
                onChange={(e) => setFinish(e.target.value)}
                placeholder={tx("e.g. Painted")}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cr-wood">{tx("Wood Species")}</Label>
              <Input
                id="cr-wood"
                value={woodSpecies}
                onChange={(e) => setWoodSpecies(e.target.value)}
                placeholder={tx("e.g. Maple")}
              />
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={createMut.isPending}>
            {tx("Cancel")}
          </Button>
          <Button
            onClick={handleCreate}
            disabled={createMut.isPending || !ourName.trim() || !styleCode.trim() || !distributorId}
            className="bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            {createMut.isPending ? tx("Creating…") : tx("Create Style")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}


// ── Main component ────────────────────────────────────────────────────────────

export default function FeaturedStylesAdmin() {
  const { tx } = useAdminCopy();
  const [search, setSearch] = useState("");
  const [distributorSort, setDistributorSort] = useState<DoorStyleDistributorSort>("manual");
  /** Distributor tab above the door list. "all" shows every distributor that is switched on. */
  const [distributorTab, setDistributorTab] = useState<number | "all">("all");
  const [tabSort, setTabSort] = useState<DoorSelectorSort>("name");
  const [editingStyle, setEditingStyle] = useState<AdminStyle | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminStyle | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [previewStyle, setPreviewStyle] = useState<AdminStyle | null>(null);
  const utils = trpc.useUtils();
  const { data, isLoading } = trpc.doorStyles.listForAdmin.useQuery();
  const { data: skuCounts } = trpc.doorStyles.skuCountsByStyle.useQuery();
  // Which lines are switched on. Same admin list + same mutation as the Line Branding editor.
  const { data: distributorLines } = trpc.distributorAdmin.adminList.useQuery();

  const styles = useMemo(() => (data ?? []) as unknown as AdminStyle[], [data]);

	  // Build a map of styleId -> catalog counts plus exact Designer cabinet holds.
	  const countMap = useMemo(() => {
	    const map = new Map<number, { skuCount: number; cabinetCount: number; designerNoncompliantCabinetCount: number }>();
	    if (skuCounts) {
	      for (const row of skuCounts) {
	        map.set(row.styleId, {
	          skuCount: Number(row.skuCount),
	          cabinetCount: Number(row.cabinetCount),
	          designerNoncompliantCabinetCount: Number(row.designerNoncompliantCabinetCount ?? 0),
	        });
      }
    }
    return map;
  }, [skuCounts]);

  const featuredStyles = useMemo(() => styles.filter((s) => s.isFeatured), [styles]);

  // One search box for the whole page: matches the real door name, the white
  // label, or descriptive details, ignoring case and spacing.
  const searchMatches = useMemo(() => {
    const map = new Map<number, DoorStyleSearchMatch>();
    if (!normalizeDoorStyleSearchText(search)) return map;
    for (const style of styles) {
      const match = matchDoorStyle(doorStyleSearchFields(style), search);
      if (match) map.set(style.id, match);
    }
    return map;
  }, [styles, search]);

  const searchActive = normalizeDoorStyleSearchText(search).length > 0;

  const featured = useMemo(() => {
    const rows = featuredStyles.filter((s) => (searchActive ? searchMatches.has(s.id) : true));
    if (distributorSort === "manual") return rows.slice().sort(featuredRank);
    return sortDoorStylesByDistributor(rows, distributorSort, featuredRank);
  }, [featuredStyles, searchActive, searchMatches, distributorSort]);

  // Distinct distributors present in the catalog, for the filter dropdown.
  const distributorOptions = useMemo(() => {
    const map = new Map<number, string>();
    for (const s of styles) {
      if (!map.has(s.distributorId)) map.set(s.distributorId, distributorLabel(s));
    }
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [styles]);

  const distributorTabOptions = useMemo(() => buildDistributorTabs(styles), [styles]);

  /** A line with no admin record yet (or still loading) counts as on, so nothing silently disappears. */
  const isDistributorOn = useMemo(() => {
    const byId = new Map<number, boolean>();
    for (const line of distributorLines ?? []) byId.set(line.id, line.isActive !== false);
    return (distributorId: number) => byId.get(distributorId) ?? true;
  }, [distributorLines]);

  /** "All" first, then one tab per distributor on the loaded doors. Counts follow the on/off state. */
  const distributorTabList = useMemo(() => {
    const counts = new Map<number, number>();
    let onCount = 0;
    for (const style of styles.filter((s) => s.isActive && !s.isFeatured)) {
      if (!isDistributorOn(style.distributorId)) continue;
      onCount += 1;
      counts.set(style.distributorId, (counts.get(style.distributorId) ?? 0) + 1);
    }
    return [
      { key: "all" as const, tab: "all" as const, distributorId: null, label: "All", count: onCount },
      ...distributorTabOptions.map((tab) => ({
        key: String(tab.id),
        tab: tab.id,
        distributorId: tab.id,
        label: tab.name,
        count: counts.get(tab.id) ?? 0,
      })),
    ];
  }, [styles, distributorTabOptions, isDistributorOn]);

  const distributorTabKey = distributorTab === "all" ? "all" : String(distributorTab);
  const activeDistributorTab = useMemo(() => {
    if (distributorTab === "all") return null;
    const match = distributorTabOptions.find((tab) => tab.id === distributorTab);
    return match ?? { id: distributorTab, name: `Distributor #${distributorTab}` };
  }, [distributorTab, distributorTabOptions]);

  const available = useMemo(() => {
    const rows = visibleDoorSelectorStyles(
      styles.filter((s) => s.isActive && !s.isFeatured),
      distributorTab,
      isDistributorOn,
    ).filter((s) => (searchActive ? searchMatches.has(s.id) : true));
    // The tab's own sort wins; the page-level distributor view then groups the same rows.
    const tabSorted = sortDoorSelectorStyles(rows, tabSort);
    if (distributorSort === "manual") return tabSorted;
    return sortDoorStylesByDistributor(tabSorted, distributorSort, doorSelectorComparator(tabSort));
  }, [styles, searchActive, searchMatches, distributorTab, isDistributorOn, tabSort, distributorSort]);

  const inactive = useMemo(() => {
    const rows = styles
      .filter((s) => !s.isActive)
      .filter((s) => (searchActive ? searchMatches.has(s.id) : true));
    if (distributorSort === "manual") return rows.sort(byStyleName);
    return sortDoorStylesByDistributor(rows, distributorSort, byStyleName);
  }, [styles, searchActive, searchMatches, distributorSort]);

  const saveNeeds = trpc.doorStyles.adminUpdateDoorStyle.useMutation({
    onSuccess: () => {
      utils.doorStyles.listForAdmin.invalidate();
      utils.doorStyles.list.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });
  const saveSkinNeeded = (id: number, skinNeeded: boolean) => {
    saveNeeds.mutate({ id, skinNeeded } as never);
  };
  const saveFinishedEndNeeded = (id: number, finishedEndNeeded: boolean) => {
    saveNeeds.mutate({ id, finishedEndNeeded } as never);
  };

  const toggleActive = trpc.doorStyles.adminUpdateDoorStyle.useMutation({
    onSuccess: () => {
      utils.doorStyles.listForAdmin.invalidate();
      utils.doorStyles.featured.invalidate();
      utils.doorStyles.list.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });
  function deactivate(s: AdminStyle) {
    toggleActive.mutate({ id: s.id, isActive: false });
    toast.success(tx("\"{0}\" hidden from storefront", { "0": s.ourName }));
  }
  function activate(s: AdminStyle) {
    toggleActive.mutate({ id: s.id, isActive: true });
    toast.success(tx("\"{0}\" restored to storefront", { "0": s.ourName }));
  }

  const setFeatured = trpc.doorStyles.setFeatured.useMutation({
    onSuccess: () => {
      utils.doorStyles.listForAdmin.invalidate();
      utils.doorStyles.featured.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  // Existing admin mutation (client/src/components/admin/LineBrandingEditor.tsx uses the same one).
  // Turning a line off hides all of its door styles from the selector.
  const setDistributorActive = trpc.distributorAdmin.setActive.useMutation({
    onSuccess: (res) => {
      toast.success(res.isActive ? "Distributor is now ON — its doors are back." : "Distributor is now OFF — its doors are hidden.");
      utils.distributorAdmin.adminList.invalidate();
      utils.doorStyles.listForAdmin.invalidate();
      utils.doorStyles.list.invalidate();
    },
    onError: (e) => toast.error(e.message || "Could not update distributor status"),
  });

  const reorder = trpc.doorStyles.reorderFeatured.useMutation({
    onSuccess: () => {
      utils.doorStyles.listForAdmin.invalidate();
      utils.doorStyles.featured.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const deleteMut = trpc.doorStyles.deleteDoorStyle.useMutation({
    onSuccess: () => {
      utils.doorStyles.listForAdmin.invalidate();
      utils.doorStyles.featured.invalidate();
      utils.doorStyles.skuCountsByStyle.invalidate();
      toast.success(tx("Door style permanently deleted"));
      setDeleteTarget(null);
    },
    onError: (e) => {
      toast.error(e.message);
      setDeleteTarget(null);
    },
  });

  const unverifiedDoorSampleCount = useMemo(
    () => featured.filter((s) => !s.doorSampleVerified).length,
    [featured],
  );

  function add(s: AdminStyle) {
    if (!(s.roomScenes?.some((scene) => scene.isActive && scene.isVerified) ?? false)) {
      toast.error(tx("Add a style-matched room scene before adding this style to the homepage set."));
      return;
    }
    setFeatured.mutate({ id: s.id, featured: true });
  }
  function remove(s: AdminStyle) {
    setFeatured.mutate({ id: s.id, featured: false });
  }
  function move(index: number, dir: -1 | 1) {
    if (distributorSort !== "manual" || searchActive) return;
    const next = [...featured];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    reorder.mutate({ orderedIds: next.map((s) => s.id) });
  }

  function invalidateAll() {
    // PRIORITY: a save can change a style's appearance, so the KITCHEN's own
    // queries must be cleared too, not just the admin lists. Otherwise an admin
    // saves a color or approves a render and every open Designer keeps the old one.
    invalidateDoorStyleCaches(utils as never);
  }

  const editingStyleLive = useMemo(() => {
    if (!editingStyle) return null;
    return styles.find((style) => style.id === editingStyle.id) ?? editingStyle;
  }, [editingStyle, styles]);

  /**
   * Deep link from a cabinet in the 3D design view: `?tab=featured&editStyle=<id>`.
   *
   * Opens exactly that style in this editor, once, when the list has loaded. The
   * design's return path is handed to the editor so Save can send the person back
   * to the same cabinet. It runs once per requested id, so closing the dialog does
   * not immediately reopen it.
   */
  const deepLinkedStyleRef = useRef<number | null>(null);
  useEffect(() => {
    if (styles.length === 0) return;
    const request = readDoorStyleEditRequest(
      typeof window === "undefined" ? null : window.location.search,
    );
    if (!request || deepLinkedStyleRef.current === request.styleId) return;
    const target = styles.find((style) => style.id === request.styleId);
    if (!target) return;
    deepLinkedStyleRef.current = request.styleId;
    setEditingStyle(target);
  }, [styles]);

  // SKU count badge helper — clickable to open the catalog preview modal
	  function SkuBadge({ style: s }: { style: AdminStyle }) {
  const { tx } = useAdminCopy();
	    const counts = countMap.get(s.id);
    if (!counts || counts.skuCount === 0) {
      return (
        <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-orange-300 text-orange-600 bg-orange-50">
          {tx("0 SKUs")}
        </Badge>
      );
    }
	    const hasDesignerHolds = counts.designerNoncompliantCabinetCount > 0;
	    return (
	      <button
	        type="button"
	        onClick={(e) => { e.stopPropagation(); setPreviewStyle(s); }}
	        title={hasDesignerHolds ? tx("Click to review highlighted cabinets that are not Designer-compliant") : tx("Click to preview catalog items with pricing")}
	        className="inline-flex items-center"
	      >
	        <Badge data-testid={hasDesignerHolds ? "featured-cabinet-count-designer-noncompliant" : "featured-cabinet-count-designer-compliant"} variant="outline" className={`text-[10px] px-1.5 py-0 cursor-pointer transition-colors ${hasDesignerHolds ? "border-red-400 bg-red-100 font-semibold text-red-800 hover:bg-red-200" : "border-blue-300 bg-blue-50 text-blue-700 hover:bg-blue-100"}`}>
	          {hasDesignerHolds ? <AlertTriangle className="h-2.5 w-2.5 mr-0.5" /> : <Package className="h-2.5 w-2.5 mr-0.5" />}
	          {hasDesignerHolds ? tx("{0} cabinet hold{1}", { "0": counts.designerNoncompliantCabinetCount, "1": counts.designerNoncompliantCabinetCount === 1 ? "" : "s" }) : tx("{0} SKUs", { "0": counts.skuCount })}
	        </Badge>
      </button>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Intro + cap meter */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl font-bold flex items-center gap-2">
            <Star className="h-5 w-5 text-primary" /> {tx("Featured Door Styles")}
          </h2>
          <p className="text-muted-foreground text-sm mt-1 max-w-2xl">
            {tx("Curate up to six style-matched room scenes for the homepage. The order below is the\n            rotation priority, and signed-in shoppers receive one of these scenes per session.\n            Each row includes its internal source record, which remains unavailable on public pages.")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-auto">
          <Button size="sm" onClick={() => setCreateOpen(true)} className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white">
            <Plus className="h-4 w-4" />
            {tx("New Style")}
          </Button>
          {unverifiedDoorSampleCount > 0 && (
            <Badge variant="outline" className="text-sm border-amber-500 text-amber-600 bg-amber-50">
              <AlertTriangle className="h-3.5 w-3.5 mr-1" />
              {unverifiedDoorSampleCount} {tx("door sample")}{unverifiedDoorSampleCount === 1 ? "" : tx("s")} {tx("need review")}
            </Badge>
          )}
          <Badge variant="secondary" className="text-sm">
            {featured.length} {tx("featured Door Styles")}
          </Badge>
        </div>
	      </div>

      {/* One search box for every door on this page — real name or white label */}
      <div className="rounded-lg border border-border bg-card p-2.5">
        <Label htmlFor="door-style-search" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {tx("Find a door style")}
        </Label>
        <div className="relative mt-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="door-style-search"
            data-testid="door-style-search"
            aria-label={tx("Search all door styles by real name or white label")}
            placeholder={tx("Search all doors — real name (Umber Shaker) or white label (Aurum Vault)")}
            className="h-9 pl-9 pr-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search ? (
            <button
              type="button"
              data-testid="door-style-search-clear"
              aria-label={tx("Clear door style search")}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              onClick={() => setSearch("")}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
        <p data-testid="door-style-search-summary" className="mt-1 text-xs text-muted-foreground">
          {searchActive
            ? doorStyleSearchSummary(searchMatches.size, styles.length, search)
            : tx("Matches the real door name or its white label. Case and spaces are ignored, and partial names work.")}
        </p>
      </div>

	      {/* Featured list */}
      <div>
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            {tx("Featured Door Styles (")}{featured.length})
          </h3>
          <div role="group" aria-label={tx("Sort displayed door styles")} data-testid="door-style-distributor-sort" className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{tx("Sort")}</span>
            {([
              ["manual", "Manual order"],
              ["az", "Distributor A-Z"],
              ["za", "Distributor Z-A"],
            ] as const).map(([value, label]) => (
              <Button
                key={value}
                type="button"
                size="sm"
                variant={distributorSort === value ? "default" : "outline"}
                className="h-8"
                aria-pressed={distributorSort === value}
                onClick={() => setDistributorSort(value)}
              >
                {label}
              </Button>
            ))}
          </div>
        </div>
        {distributorSort !== "manual" && (
          <p data-testid="distributor-sort-reorder-hint" className="mb-3 text-xs text-muted-foreground">
            {tx("Distributor sort is a view of the door styles on this page. Styles with no distributor stay last. Switch back to manual order to move featured styles up or down.")}
          </p>
        )}
        {featured.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-8 text-center text-muted-foreground">
            {searchActive
              ? tx("No featured door style matches that name.")
              : tx("No curated homepage scenes yet. Add a room-scene-ready style from the list below.")}
          </div>
	        ) : (
	          <ul className="space-y-2" data-testid="featured-door-style-list">
	            {featured.map((s, i) => {
	              const designerCompliance = designerFrameCompliance(s);
	              const cabinetHoldCount = countMap.get(s.id)?.designerNoncompliantCabinetCount ?? 0;
	              const allDesignerCompliant = designerCompliance.isCompliant && cabinetHoldCount === 0;
	              return (
	              <li
	                key={s.id}
	                data-testid={allDesignerCompliant ? "featured-style-designer-compliant" : "featured-style-designer-noncompliant"}
	                className={`flex flex-col gap-2 rounded-lg border p-2.5 sm:flex-row sm:flex-wrap sm:items-start sm:gap-3 ${allDesignerCompliant ? "border-border bg-card" : "border-red-400 bg-red-50/80"}`}
              >
                <div className="flex items-center gap-3">
                <span className="flex items-center justify-center h-6 w-6 rounded bg-primary/10 text-primary text-xs font-bold shrink-0">
                  {i + 1}
                </span>
                <GripVertical className="h-4 w-4 text-muted-foreground/40 shrink-0" />
                {thumb(s) ? (
                  <img
                    src={thumb(s)!}
                    alt={tx("{0} door", { "0": s.ourName })}
                    className="h-12 w-12 rounded object-cover ring-1 ring-border shrink-0"
                  />
                ) : (
                  <div className="h-12 w-12 rounded bg-muted shrink-0" />
                )}
                </div>
                <div className="min-w-0 w-full sm:min-w-[12rem] sm:w-auto sm:flex-1">
                  <DoorStyleIdentity
                    style={s}
                    trailing={s.featuredLabel ? undefined : (
                      s.doorSampleVerified ? (
                        <span title={tx("Sample photo verified")} className="inline-flex items-center text-emerald-600">
                          <CheckCircle2 className="h-4 w-4" />
                        </span>
                      ) : (
                        <span title={tx("Unverified door photo")} className="inline-flex items-center text-amber-600">
                          <AlertTriangle className="h-4 w-4" />
                        </span>
                      )
                    )}
                  />
                  <WhiteLabelMatchNote match={searchMatches.get(s.id)} />
                  <DoorStyleNeedToggles
                    style={s}
                    pending={saveNeeds.isPending}
                    onSkinNeeded={saveSkinNeeded}
                    onFinishedEndNeeded={saveFinishedEndNeeded}
                  />
                  <VendorUpdateBadge style={s} />
                  <details data-testid="featured-style-measurements" className="mt-2 rounded border border-border p-2">
                    <summary className="cursor-pointer text-xs font-semibold text-muted-foreground">{tx("Measurements (frame profile, Designer compliance, citation) — edit in the pencil dialog")}</summary>
                  <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1">
                    <Badge variant="outline" className="border-emerald-300 bg-emerald-50 px-1.5 py-0 text-[10px] text-emerald-700">
                      <ImageIcon className="mr-0.5 h-2.5 w-2.5" /> {tx("Room scene ready")}
                    </Badge>
                    <Badge
                      variant="outline"
                      className={designerCompliance.isCompliant
                        ? "border-sky-300 bg-sky-50 px-1.5 py-0 text-[10px] text-sky-700"
                        : "border-red-400 bg-red-100 px-1.5 py-0 text-[10px] font-semibold text-red-800"}
                      title={designerCompliance.isCompliant
                        ? tx("Verified rail, stile, and official citation will drive the Designer frame for this style.")
                        : tx("Not Designer-compliant: {0}", { "0": designerCompliance.reason })}
                    >
                      {!designerCompliance.isCompliant && <AlertTriangle className="mr-0.5 h-2.5 w-2.5" />}
                      {designerCompliance.isCompliant ? tx("Designer compliant") : tx("Not Designer-compliant")}
                    </Badge>
                    {!isDoorStyleVerified(s) ? <Badge variant="outline">{tx("Unverified")}</Badge> : null}
                    <span className="text-xs text-muted-foreground">{[s.doorStyle, s.color, s.finish].filter(Boolean).join(" · ")}</span>
                    <SkuBadge style={s} />
                  </div>
	                  {!designerCompliance.isCompliant && (
	                    <p className="mt-1 text-xs font-medium text-red-800">{tx("Designer requirement:")} {designerCompliance.reason}</p>
	                  )}
	                  {cabinetHoldCount > 0 && (
	                    <p className="mt-1 text-xs font-medium text-red-800">{tx("Designer cabinet requirement:")} {cabinetHoldCount} {tx("catalog cabinet")}{cabinetHoldCount === 1 ? tx(" is") : tx("s are")} {tx("held. Open the red cabinet-hold badge to see every highlighted item and its exact reason.")}</p>
	                  )}
	                  <div className="mt-1 min-w-0"><SourceAttribution style={s} /></div>
                  <div className="mt-1">
                    <ApprovedDoorReferenceNotice
                      approvedReferenceImageUrl={s.approvedReferenceImageUrl}
                      doorSampleImageUrl={s.doorSampleImageUrl}
                      drawerSampleImageUrl={s.drawerSampleImageUrl}
                      approvedByName={s.approvedByName}
                    />
                  </div>
                  <AdminStyleRoomSceneControls style={s} />
                  </details>
                </div>
                <div className="flex w-full flex-wrap items-center gap-1 sm:w-auto sm:shrink-0">
                  <OpenDesignerLink
                    doorStyleId={s.id}
                    distributorId={s.distributorId}
                    ariaLabel={`Open Designer for ${s.ourName}`}
                  />
                  {/* Quick-edit button */}
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-amber-600 hover:text-amber-700 hover:bg-amber-50"
                    onClick={() => setEditingStyle(s)}
                    aria-label={tx("Edit style")}
                    title={tx("Edit style")}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <DoorPhotoCorrectButton styleId={s.id} styleName={s.ourName} compact />
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8"
                    disabled={distributorSort !== "manual" || searchActive || i === 0 || reorder.isPending}
                    onClick={() => move(i, -1)}
                    aria-label={tx("Move up")}
                    title={searchActive ? tx("Clear the search to reorder featured styles") : distributorSort !== "manual" ? tx("Switch back to manual order to reorder") : tx("Move up")}
                  >
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8"
                    disabled={distributorSort !== "manual" || searchActive || i === featured.length - 1 || reorder.isPending}
                    onClick={() => move(i, 1)}
                    aria-label={tx("Move down")}
                    title={searchActive ? tx("Clear the search to reorder featured styles") : distributorSort !== "manual" ? tx("Switch back to manual order to reorder") : tx("Move down")}
                  >
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-destructive hover:text-destructive"
                    disabled={setFeatured.isPending}
                    onClick={() => remove(s)}
                    aria-label={tx("Remove from featured")}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* All other styles — edit any of them, or feature them */}
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-3">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground shrink-0">
            {tx("All door styles")}{" "}
            <span className="text-muted-foreground/60 normal-case font-normal">
              ({available.length})
            </span>
          </h3>
        </div>

        {/* Distributor tabs — built from the distributors on the loaded doors, so a new line appears on its own. */}
        <div
          role="tablist"
          aria-label={tx("Distributor")}
          data-testid="door-style-distributor-tabs"
          className="mb-3 flex items-center gap-1 overflow-x-auto border-b border-border pb-2"
        >
          {distributorTabList.map((tab) => {
            const selected = distributorTab === tab.tab;
            const off = tab.distributorId !== null && !isDistributorOn(tab.distributorId);
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                id={`door-style-tab-${tab.key}`}
                aria-selected={selected}
                aria-controls="door-style-tab-panel"
                data-testid={`door-style-distributor-tab-${tab.key}`}
                onClick={() => setDistributorTab(tab.tab)}
                className={`flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm transition-colors ${
                  selected
                    ? "bg-primary text-primary-foreground font-medium"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                } ${off ? "opacity-60" : ""}`}
              >
                {tab.label}
                <span className={`text-xs ${selected ? "text-primary-foreground/80" : "text-muted-foreground/70"}`}>
                  {tab.count}
                </span>
                {off && (
                  <Badge variant="outline" className="px-1 py-0 text-[10px] font-normal">
                    {tx("Off")}
                  </Badge>
                )}
              </button>
            );
          })}
        </div>

        {/* Inside the chosen tab: sort on the left, the admin on/off switch for that line on the right. */}
        <div
          id="door-style-tab-panel"
          role="tabpanel"
          aria-labelledby={`door-style-tab-${distributorTabKey}`}
          data-testid="door-style-tab-toolbar"
          className="mb-3 flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{tx("Sort")}</span>
            <Select value={tabSort} onValueChange={(value) => setTabSort(value as DoorSelectorSort)}>
              <SelectTrigger
                className="h-8 w-40"
                aria-label={tx("Sort doors in this tab")}
                data-testid="door-style-tab-sort"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="name">{tx("Door name")}</SelectItem>
                <SelectItem value="doorStyle">{tx("Door style")}</SelectItem>
                <SelectItem value="color">{tx("Color")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {activeDistributorTab && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span>{isDistributorOn(activeDistributorTab.id) ? tx("Doors shown") : tx("Doors hidden")}</span>
              {/* Admin-only editor: this switch calls distributorAdmin.setActive, the same mutation the Line Branding editor uses. */}
              <Switch
                checked={isDistributorOn(activeDistributorTab.id)}
                disabled={setDistributorActive.isPending}
                data-testid="door-style-distributor-switch"
                aria-label={tx("Show {0} doors", { "0": activeDistributorTab.name })}
                onCheckedChange={(checked) =>
                  setDistributorActive.mutate({ distributorId: activeDistributorTab.id, isActive: checked })
                }
              />
            </div>
          )}
        </div>

        {available.length === 0 ? (
          <p className="text-sm text-muted-foreground" data-testid="door-style-tab-empty">
            {activeDistributorTab && !isDistributorOn(activeDistributorTab.id)
              ? tx("{0} is switched off. Turn it back on to show its doors.", { "0": activeDistributorTab.name })
              : searchActive
                ? tx("No door style on this page matches that name.")
                : tx("No matching styles.")}
          </p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5" data-testid="all-door-style-list">
            {available.map((s) => (
              <div
                key={s.id}
                className="flex flex-col gap-2 rounded-lg border border-border bg-card p-2.5"
              >
                <div className="flex min-w-0 flex-1 flex-wrap items-start gap-3">
                <button
                  type="button"
                  onClick={() => setEditingStyle(s)}
                  title={tx("Edit this door style")}
                  className="shrink-0"
                >
                  {thumb(s) ? (
                    <img
                      src={thumb(s)!}
                      alt={tx("{0} door", { "0": s.ourName })}
                      className="h-11 w-11 rounded object-cover ring-1 ring-border"
                    />
                  ) : (
                    <div className="h-11 w-11 rounded bg-muted flex items-center justify-center">
                      <ImageIcon className="h-4 w-4 text-muted-foreground/40" />
                    </div>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingStyle(s)}
                  className="min-w-0 w-full basis-full text-left"
                  title={tx("Edit this door style")}
                >
                  <DoorStyleIdentity style={s} />
                  <WhiteLabelMatchNote match={searchMatches.get(s.id)} />
                  {!isDoorStyleVerified(s) ? <Badge variant="outline" className="mt-1">{tx("Unverified")}</Badge> : null}
                  <p className="mt-0.5 break-words text-xs leading-snug text-muted-foreground">
                    {(s.roomScenes?.length ?? 0) > 0 ? tx("{0}/{1} room scenes", { "0": s.roomScenes?.length, "1": MAX_SCENES_PER_STYLE }) : tx("Room scene required")}
                    {[s.doorStyle, s.color].filter(Boolean).length > 0 && " · "}
                    {[s.doorStyle, s.color].filter(Boolean).join(" · ")}
                    {" "}
                    <SkuBadge style={s} />
                  </p>
                  <span className="mt-1 block min-w-0"><SourceAttribution style={s} /></span>
                </button>
                <div className="w-full basis-full" onClick={(e) => e.stopPropagation()}>
                  <DoorStyleNeedToggles
                    style={s}
                    pending={saveNeeds.isPending}
                    onSkinNeeded={saveSkinNeeded}
                    onFinishedEndNeeded={saveFinishedEndNeeded}
                  />
                  <VendorUpdateBadge style={s} />
                </div>
                <div className="flex w-full flex-wrap items-center gap-1">
                  <OpenDesignerLink
                    doorStyleId={s.id}
                    distributorId={s.distributorId}
                    ariaLabel={`Open Designer for ${s.ourName}`}
                  />
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-amber-600 hover:text-amber-700 hover:bg-amber-50"
                    onClick={() => setEditingStyle(s)}
                    aria-label={tx("Edit style")}
                    title={tx("Edit style")}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8"
                    onClick={() => add(s)}
                    disabled={setFeatured.isPending || !(s.roomScenes?.some((scene) => scene.isActive && scene.isVerified) ?? false)}
                    aria-label={tx("Feature this style")}
                    title={!(s.roomScenes?.some((scene) => scene.isActive && scene.isVerified) ?? false) ? tx("Add a verified matching room scene before featuring") : tx("Add to curated homepage styles")}
                  >
                    <Star className="h-4 w-4 text-muted-foreground/60" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                    onClick={() => deactivate(s)}
                    disabled={toggleActive.isPending}
                    aria-label={tx("Deactivate style")}
                    title={tx("Hide from storefront (deactivate)")}
                  >
                    <EyeOff className="h-4 w-4" />
                  </Button>
                </div>
                </div>
                <ApprovedDoorReferenceNotice
                  approvedReferenceImageUrl={s.approvedReferenceImageUrl}
                  doorSampleImageUrl={s.doorSampleImageUrl}
                  drawerSampleImageUrl={s.drawerSampleImageUrl}
                  approvedByName={s.approvedByName}
                />
                <AdminStyleRoomSceneControls style={s} />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Inactive / deactivated styles */}
      {inactive.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground mb-3">
            {tx("Inactive styles")}{" "}
            <span className="text-muted-foreground/60 normal-case font-normal">({inactive.length} {tx("hidden from storefront)")}</span>
          </h3>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5" data-testid="inactive-door-style-list">
            {inactive.map((s) => (
              <div
                key={s.id}
                className="flex flex-col gap-2 rounded-lg border border-border bg-muted/30 p-2.5 opacity-60"
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                <div className="shrink-0">
                  {thumb(s) ? (
                    <img
                      src={thumb(s)!}
                      alt={tx("{0} door", { "0": s.ourName })}
                      className="h-11 w-11 rounded object-cover ring-1 ring-border grayscale"
                    />
                  ) : (
                    <div className="h-11 w-11 rounded bg-muted flex items-center justify-center">
                      <ImageIcon className="h-4 w-4 text-muted-foreground/40" />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <DoorStyleIdentity style={s} nameClassName="text-muted-foreground line-through" />
                  <WhiteLabelMatchNote match={searchMatches.get(s.id)} />
                  <DoorStyleNeedToggles
                    style={s}
                    pending={saveNeeds.isPending}
                    onSkinNeeded={saveSkinNeeded}
                    onFinishedEndNeeded={saveFinishedEndNeeded}
                  />
                  <VendorUpdateBadge style={s} />
                  <p className="mt-0.5 break-words text-xs leading-snug text-muted-foreground">
                    {[s.doorStyle, s.color].filter(Boolean).join(" · ")}
                    {" "}
                    <SkuBadge style={s} />
                  </p>
                  <AdminStyleRoomSceneControls style={s} />
                </div>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  <OpenDesignerLink
                    doorStyleId={s.id}
                    distributorId={s.distributorId}
                    ariaLabel={`Open Designer for ${s.ourName}`}
                  />
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
                    onClick={() => activate(s)}
                    disabled={toggleActive.isPending}
                    aria-label={tx("Restore style")}
                    title={tx("Restore to storefront (activate)")}
                  >
                    <Eye className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                    onClick={() => setDeleteTarget(s)}
                    aria-label={tx("Permanently delete style")}
                    title={tx("Permanently delete this door style")}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Catalog preview modal — opens when clicking the SKU count badge */}
      {previewStyle && (
        <CatalogPreviewModal
          key={previewStyle.id}
          style={previewStyle}
          open={!!previewStyle}
          onClose={() => setPreviewStyle(null)}
        />
      )}

      {/* Quick-edit dialog — key forces full remount when switching styles so local image state resets */}
      {editingStyleLive && (
        <EditDialog
          key={editingStyleLive.id}
          style={editingStyleLive}
          catalogStyles={styles}
          open={!!editingStyleLive}
          onClose={() => setEditingStyle(null)}
          onSaved={invalidateAll}
        />
      )}

      {/* Create new style dialog */}
      <CreateDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={invalidateAll}
        distributorOptions={distributorOptions}
      />

      {/* Delete confirmation dialog */}
      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(v) => { if (!v) setDeleteTarget(null); }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tx("Permanently Delete Door Style")}</AlertDialogTitle>
            <AlertDialogDescription>
              {tx("Are you sure you want to permanently delete")}{" "}
              <strong>{deleteTarget?.ourName}</strong>{tx("? This cannot be undone.")}
              {(() => {
                const counts = deleteTarget ? countMap.get(deleteTarget.id) : null;
                if (counts && counts.skuCount > 0) {
                  return (
                    <span className="block mt-2 text-destructive font-medium">
                      {tx("This style has")} {counts.skuCount} {tx("SKUs referencing it. You must remove or reassign them before deleting.")}
                    </span>
                  );
                }
                return null;
              })()}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tx("Cancel")}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive hover:bg-destructive/90"
              onClick={() => deleteTarget && deleteMut.mutate({ id: deleteTarget.id })}
            >
              {deleteMut.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : tx("Delete Forever")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function DoorRenderOverrides({
  woodGrain,
  renderHex,
  onRenderHex,
  doorShape,
  onDoorShape,
  besideEyedropper,
  preview,
  resolvedHex,
  colorReview,
  colorFromSelector = false,
}: {
  /** The render hex and eyedropper moved into the door color source selector. */
  colorFromSelector?: boolean;
  woodGrain?: { label: string; swatchUrl: string | null; horizontal: boolean } | null;
  renderHex: string;
  onRenderHex: (value: string) => void;
  doorShape: string;
  onDoorShape: (value: string) => void;
  /** Distributor-door selector, rendered where the eyedropper used to sit. */
  besideEyedropper?: import("react").ReactNode;
  preview: { shape: string; source: string };
  resolvedHex: string | null;
  colorReview?: {
    needsColorReview: boolean;
    chosenHex: string;
    chosenSource: string;
    estimatorHex: string | null;
    deltaE: number | null;
    keptBecause: string;
  } | null;
}) {
  const { tx } = useAdminCopy();
  return (
    <div className="space-y-3 rounded-lg border border-border px-3 py-3">
      <div>
        <span className="text-xs font-semibold">{tx("Render color and door shape")}</span>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {tx("A hand-set render hex wins. Otherwise the door uses its measured swatch, then a WalzCraft shade, then a name estimate, then the original color. Door shape wins over a guess. Distributor phrases (raised, ogee, cathedral, arch, traditional, flat panel, recessed) still fill the shape when this is left on automatic. Aspen Charcoal and Aspen White stay raised until a shape is chosen.")}
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
{colorFromSelector ? (
          <div data-testid="render-color-in-selector" className="space-y-1.5">
            {woodGrain ? <WoodGrainColorDisplay label={woodGrain.label} swatchUrl={woodGrain.swatchUrl} horizontal={woodGrain.horizontal} /> : null}
            <p className="text-xs text-muted-foreground">{tx("Door color is set in Door color source above. Resolved for render:")} {resolvedHex ?? tx("name fallback")}</p>
            {colorReview?.needsColorReview && (
              <p data-testid="door-color-needs-review" className="text-xs text-amber-800">
                {tx("Needs color review. Keeping")} {resolvedHex} ({colorReview.keptBecause}{tx("). The")} {colorReview.chosenSource} {tx("hex")} {colorReview.chosenHex} {tx("disagrees with the estimator")} {colorReview.estimatorHex ?? tx("none")}
                {colorReview.deltaE != null ? tx(" (ΔE {0})", { "0": colorReview.deltaE.toFixed(1) }) : ""}.
              </p>
            )}
          </div>
        ) : woodGrain ? (
          <div className="space-y-1.5">
            <WoodGrainColorDisplay label={woodGrain.label} swatchUrl={woodGrain.swatchUrl} horizontal={woodGrain.horizontal} />
            <details data-testid="fallback-tint">
              <summary className="cursor-pointer text-xs text-muted-foreground">{tx("Fallback tint (used only when no grain texture loads)")}</summary>
        <div className="space-y-1.5">
          <Label htmlFor="ed-render-hex">{tx("Render hex")}</Label>
          <div className="flex items-center gap-2">
            <Input id="ed-render-hex" value={renderHex} onChange={(event) => onRenderHex(event.target.value)} placeholder="#2a211c" />
            <input aria-label={tx("Pick render hex")} type="color" value={/^#[0-9a-f]{6}$/i.test(renderHex) ? renderHex : "#f2f0ea"} onChange={(event) => onRenderHex(event.target.value)} />
          </div>
          <p className="text-xs text-muted-foreground">{tx("Resolved for render:")} {resolvedHex ?? tx("name fallback")}</p>
          {colorReview?.needsColorReview && (
            <p data-testid="door-color-needs-review" className="text-xs text-amber-800">
              {tx("Needs color review. Keeping")} {resolvedHex} ({colorReview.keptBecause}{tx("). The")} {colorReview.chosenSource} {tx("hex")} {colorReview.chosenHex} {tx("disagrees with the estimator")} {colorReview.estimatorHex ?? tx("none")}
              {colorReview.deltaE != null ? tx(" (ΔE {0})", { "0": colorReview.deltaE.toFixed(1) }) : ""}.
            </p>
          )}
        </div>
            </details>
          </div>
        ) : (
        <div className="space-y-1.5">
          <Label htmlFor="ed-render-hex">{tx("Render hex")}</Label>
          <div className="flex items-center gap-2">
            <Input id="ed-render-hex" value={renderHex} onChange={(event) => onRenderHex(event.target.value)} placeholder="#2a211c" />
            <input aria-label={tx("Pick render hex")} type="color" value={/^#[0-9a-f]{6}$/i.test(renderHex) ? renderHex : "#f2f0ea"} onChange={(event) => onRenderHex(event.target.value)} />
          </div>
          <p className="text-xs text-muted-foreground">{tx("Resolved for render:")} {resolvedHex ?? tx("name fallback")}</p>
          {colorReview?.needsColorReview && (
            <p data-testid="door-color-needs-review" className="text-xs text-amber-800">
              {tx("Needs color review. Keeping")} {resolvedHex} ({colorReview.keptBecause}{tx("). The")} {colorReview.chosenSource} {tx("hex")} {colorReview.chosenHex} {tx("disagrees with the estimator")} {colorReview.estimatorHex ?? tx("none")}
              {colorReview.deltaE != null ? tx(" (ΔE {0})", { "0": colorReview.deltaE.toFixed(1) }) : ""}.
            </p>
          )}
        </div>
        )}
        <div className="space-y-1.5">
          <Label>{tx("Door shape")}</Label>
          <Select value={doorShape || "auto"} onValueChange={(value) => onDoorShape(value === "auto" ? "" : value)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="auto">{tx("Automatic")}</SelectItem>
              <SelectItem value="raised">{tx("Raised")}</SelectItem>
              <SelectItem value="recessed-shaker">{tx("Recessed shaker")}</SelectItem>
              <SelectItem value="slab">{tx("Slab")}</SelectItem>
              <SelectItem value="glass">{tx("Glass")}</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            {preview.source === "guessed" ? PROFILE_GUESSED_LABEL : tx("{0} · {1}", { "0": preview.shape, "1": preview.source })}
          </p>
        </div>
      </div>
      {/* The door-photo eyedropper lives under the Hex tile now (DoorColorSourceSelector). */}
      {besideEyedropper ? <div data-testid="eyedropper-distributor-selector">{besideEyedropper}</div> : null}
    </div>
  );
}

export const ADMIN_TAB_EVENT = "admin:select-tab";
export function openStyleAudit(styleId: number, styleName: string) {
  const url = new URL(window.location.href);
  url.searchParams.set("tab", "door-rendering-audit");
  url.searchParams.set("auditStyleId", String(styleId));
  if (styleName) url.searchParams.set("auditSearch", styleName);
  window.history.pushState({}, "", url.toString());
  window.dispatchEvent(new CustomEvent(ADMIN_TAB_EVENT, { detail: { tab: "door-rendering-audit" } }));
}

function SampleEyedropper({ images, onPick, editedDoor, locked = false }: { images: { url: string; label: string }[]; onPick: (hex: string) => void; editedDoor?: string | null; locked?: boolean }) {
  const { tx } = useAdminCopy();
  const [note, setNote] = useState("Click either door picture to pick the hex.");
  return (
    <div data-testid="render-color-picker" className="space-y-1">
      <div data-testid="sample-vs-brochure" className="flex flex-col gap-3 sm:flex-row sm:items-start">
        {/* Side-by-side comparison: the door under edit sits right next to the sample door. */}
        <figure data-testid="edit-dialog-edited-door" className="space-y-1">
          <figcaption className="text-[11px] font-semibold uppercase tracking-wide text-[#244338]/70">{tx("Door being edited")}</figcaption>
          {editedDoor ? (
            <img src={editedDoor} alt={tx("Door being edited")} className="h-40 w-28 rounded border border-[#244338]/20 bg-white object-contain" />
          ) : (
            <div className="flex h-40 w-28 items-center justify-center rounded border border-dashed border-[#244338]/30 bg-[#fffdf9] p-2 text-center text-xs text-[#244338]/70">{tx("No photo found")}</div>
          )}
        </figure>
        {images.map((img, i) => (
          <PickCanvas key={i} testId={i === 0 ? "edit-dialog-sample-photo" : "edit-dialog-brochure-photo"} {...img} locked={locked} onPick={(hex) => { onPick(hex); setNote(`Picked ${hex} from ${img.label} for the Hex color.`); }} onNote={setNote} />
        ))}
      </div>
      <p className="text-xs text-muted-foreground">{locked ? tx("Color locked. Unlock to edit before picking from the door pictures.") : note}</p>
    </div>
  );
}

function PickCanvas({ url, label, testId, onPick, onNote, locked = false }: { url: string; label: string; testId: string; onPick: (hex: string) => void; onNote: (n: string) => void; locked?: boolean }) {
  const { tx } = useAdminCopy();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !url) return;
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      canvas.width = 180;
      canvas.height = 240;
      const context = canvas.getContext("2d");
      if (!context) return;
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
    };
    image.onerror = () => onNote(`${label} could not be loaded for the picker. Paste a render hex instead.`);
    image.src = url;
  }, [url]);
  return (
    <figure data-testid={testId} className="space-y-1">
      <figcaption className="text-[11px] font-semibold uppercase tracking-wide text-[#244338]/70">{label}</figcaption>
      {url ? (
        <canvas
          ref={canvasRef}
          aria-label={tx("{0} — click to pick render color", { "0": label })}
          aria-disabled={locked}
          className={"h-40 w-28 rounded border border-[#244338]/20 bg-white " + (locked ? "cursor-not-allowed opacity-60" : "cursor-crosshair")}
          onClick={(event) => {
            if (locked) return;
            const canvas = canvasRef.current;
            const context = canvas?.getContext("2d");
            if (!canvas || !context) return;
            const rect = canvas.getBoundingClientRect();
            const x = Math.round((event.clientX - rect.left) * (canvas.width / rect.width));
            const y = Math.round((event.clientY - rect.top) * (canvas.height / rect.height));
            try {
              const pixel = context.getImageData(x, y, 1, 1).data;
              onPick(`#${[pixel[0], pixel[1], pixel[2]].map((c) => c.toString(16).padStart(2, "0")).join("")}`);
            } catch {
              onNote("The browser blocked reading this photo. Paste the render hex instead.");
            }
          }}
        />
      ) : (
        <div className="flex h-40 w-28 items-center justify-center rounded border border-dashed border-[#244338]/30 bg-[#fffdf9] p-2 text-center text-xs text-[#244338]/70">{tx("No photo found")}</div>
      )}
    </figure>
  );
}
