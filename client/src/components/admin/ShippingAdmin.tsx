import { Fragment, useEffect, useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { Plus, Trash2, Truck, Plug, ShieldCheck, Activity, X, ChevronDown, ChevronUp, AlertTriangle, CheckCircle2, PackageSearch, Search } from "lucide-react";
import FreightTestLab from "./FreightTestLab";
import CountertopBillingStatesCard from "./CountertopBillingStatesCard";
import { PelicanCatalogWeightCompare } from "@/components/shipping/ShippingQuoteBox";
import { isValidZipPrefix, normalizeZipPrefix, parseZipPrefixes, serializeZipPrefixes } from "@/lib/shippingZipPrefixes";
import { pagedRows } from "@/lib/vendorCatalogFilter";
import { asArray, displayValue, finiteNumber, formatCents, formatFixed, formatTimestamp, joinList, textSnippet } from "@/lib/safeDisplay";
import { useAdminCopy } from "@/hooks/useAdminCopy";


// Dollars <-> cents helpers (we edit dollars, store cents).
const toDollars = (cents: unknown) => formatCents(cents);
const toCents = (dollars: string) => Math.round((parseFloat(dollars) || 0) * 100);
const numOr = (s: string, d: number) => {
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : d;
};

type ZoneRow = { zoneName: string; zipPrefixes: string; rateDollars: string };

type HardwareProfileForm = {
  enabled: boolean;
  packageLengthIn: string;
  packageWidthIn: string;
  packageHeightIn: string;
  packageWeightLbs: string;
  standaloneShipping: string;
  sourceReference: string;
};

const nullableNumber = (value: string) => {
  const parsed = Number(value);
  return value.trim() !== "" && Number.isFinite(parsed) ? parsed : null;
};

function HardwareResourcesShippingProfile() {
  const { tx } = useAdminCopy();
  const utils = trpc.useUtils();
  const profileQuery = trpc.hardware.adminGetShippingProfile.useQuery();
  const [form, setForm] = useState<HardwareProfileForm | null>(null);
  useEffect(() => {
    if (!profileQuery.data || form) return;
    const profile = profileQuery.data.profile;
    setForm({
      enabled: profile?.enabled === true || profile?.enabled === 1 || profile?.enabled === "1",
      packageLengthIn: profile?.packageLengthIn == null ? "" : String(profile.packageLengthIn),
      packageWidthIn: profile?.packageWidthIn == null ? "" : String(profile.packageWidthIn),
      packageHeightIn: profile?.packageHeightIn == null ? "" : String(profile.packageHeightIn),
      packageWeightLbs: profile?.packageWeightLbs == null ? "" : String(profile.packageWeightLbs),
      standaloneShipping: profile?.standaloneShippingCents == null ? "" : toDollars(profile.standaloneShippingCents),
      sourceReference: profile?.sourceReference ?? "",
    });
  }, [profileQuery.data, form]);
  const save = trpc.hardware.adminSaveShippingProfile.useMutation({
    onSuccess: (result) => {
      utils.hardware.adminGetShippingProfile.invalidate();
      toast.success(result.checkoutEnabled ? "Hardware checkout profile enabled" : "Hardware shipment profile saved but remains disabled");
    },
    onError: (error) => toast.error(error.message),
  });
  if (profileQuery.isLoading || !form) return <Card><CardContent className="py-6"><Spinner className="h-5 w-5" /></CardContent></Card>;
  const checkoutEnabled = profileQuery.data?.checkoutEnabled === true;
  const set = (patch: Partial<HardwareProfileForm>) => setForm((current) => current ? { ...current, ...patch } : current);
  return (
    <Card id="hardware-resources-shipping-profile" className="border-sky-300/70">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2"><PackageSearch className="h-5 w-5 text-primary" /> {tx("Hardware Resources: one-package shipping profile")}</CardTitle>
          <Badge variant={checkoutEnabled ? "default" : "secondary"}>{checkoutEnabled ? tx("Checkout enabled") : tx("Checkout disabled")}</Badge>
        </div>
        <p className="text-sm text-muted-foreground">{tx("Decorative hardware follows the existing non-cabinet product flow, but it has one consolidated package regardless of handle count. It never uses cabinet pallets or Pelican countertop settings. The shipment origin comes from the hardware vendor profile; enter one package’s dimensions and weight, stand-alone shipping charge, and source reference before enabling it.")}</p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between rounded-lg border bg-muted/25 p-3">
          <div><Label htmlFor="hardware-checkout-enabled" className="font-semibold">{tx("Enable Hardware Resources checkout")}</Label><p className="text-xs text-muted-foreground">{tx("Disabled keeps hardware browseable but prevents checkout and no rate is invented.")}</p></div>
          <Switch id="hardware-checkout-enabled" checked={form.enabled} onCheckedChange={(enabled) => set({ enabled })} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1"><Label>{tx("Vendor profile ZIP")}</Label><Input value={profileQuery.data?.vendorOriginZip ?? "Not configured"} readOnly disabled /><p className="text-xs text-muted-foreground">{tx("Edit the vendor’s shipping ZIP in its profile.")}</p></div>
          <div className="space-y-1"><Label>{tx("Package length (in)")}</Label><Input inputMode="decimal" value={form.packageLengthIn} onChange={(event) => set({ packageLengthIn: event.target.value })} /></div>
          <div className="space-y-1"><Label>{tx("Package width (in)")}</Label><Input inputMode="decimal" value={form.packageWidthIn} onChange={(event) => set({ packageWidthIn: event.target.value })} /></div>
          <div className="space-y-1"><Label>{tx("Package height (in)")}</Label><Input inputMode="decimal" value={form.packageHeightIn} onChange={(event) => set({ packageHeightIn: event.target.value })} /></div>
          <div className="space-y-1"><Label>{tx("Package weight (lb)")}</Label><Input inputMode="decimal" value={form.packageWeightLbs} onChange={(event) => set({ packageWeightLbs: event.target.value })} /></div>
          <div className="space-y-1"><Label>{tx("Stand-alone shipping ($)")}</Label><Input inputMode="decimal" value={form.standaloneShipping} onChange={(event) => set({ standaloneShipping: event.target.value })} /></div>
          <div className="space-y-1"><Label>{tx("Source reference")}</Label><Input value={form.sourceReference} onChange={(event) => set({ sourceReference: event.target.value })} placeholder={tx("Rate sheet / approval date")} /></div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-sky-200 bg-sky-50 p-3 text-xs text-sky-950">
          <span>{tx("Kitchen merchandise in the same order receives the approved free hardware shipping promotion. Hardware price is supplier list by default; an affiliate may add only its separate Hardware markup.")}</span>
          <Button size="sm" type="button" onClick={() => save.mutate({
            enabled: form.enabled,
            packageLengthIn: nullableNumber(form.packageLengthIn),
            packageWidthIn: nullableNumber(form.packageWidthIn),
            packageHeightIn: nullableNumber(form.packageHeightIn),
            packageWeightLbs: nullableNumber(form.packageWeightLbs),
            standaloneShippingCents: form.standaloneShipping.trim() === "" ? null : toCents(form.standaloneShipping),
            sourceReference: form.sourceReference.trim() || null,
          })} disabled={save.isPending}>{save.isPending ? tx("Saving…") : tx("Save hardware profile")}</Button>
        </div>
      </CardContent>
    </Card>
  );
}

interface SettingsForm {
  enabled: boolean;
  originZip: string;
  rateModel: "per_cwt" | "flat";
  handlingFee: string;
  minCharge: string;
  liftgateFee: string;
  residentialFee: string;
  insideDeliveryFee: string;
  markupPct: string;
  damageFeePct: string;
  freeFreightThreshold: string;
  defaultCabinetWeightLbs: string;
  // Live-quote model
  quoteMode: "estimator" | "live";
  liveProvider: "estimator" | "ups" | "easypost" | "shippo" | "freightquote" | "globaltranz" | "worldwideexpress";
  // Direct UPS Rating API credentials
  upsClientId: string;
  upsClientSecret: string;
  upsAccountNumber: string;
  upsEnvironment: "sandbox" | "production";
  // Freightquote credentials
  fqClientId: string;
  fqClientSecret: string;
  fqAccountNumber: string;
  fqEnvironment: "sandbox" | "production";
  // GlobalTranz credentials
  gtzApiKey: string;
  gtzUsername: string;
  gtzPassword: string;
  gtzAccountNumber: string;
  gtzEnvironment: "sandbox" | "production";
  // Worldwide Express credentials
  wwexClientId: string;
  wwexClientSecret: string;
  wwexAccountNumber: string;
  wwexUsername: string;
  wwexPassword: string;
  wwexEnvironment: "sandbox" | "production";
  wwexSandboxTokenUrl: string;
  wwexSandboxRateUrl: string;
  wwexProductionTokenUrl: string;
  wwexProductionRateUrl: string;
  standardPalletLengthIn: string;
  palletLengthIn: string;
  palletWidthIn: string;
  palletHeightIn: string;
  palletMaxWeightLbs: string;
  palletMaxCubicFt: string;
  palletTareLbs: string;
  freightClass: string;
  defaultCabinetCubicFt: string;
}

export default function ShippingAdmin() {
  const { tx } = useAdminCopy();
  const utils = trpc.useUtils();
  const { data, isLoading, error, refetch } = trpc.freight.adminGet.useQuery();

  const [form, setForm] = useState<SettingsForm | null>(null);
  const [zones, setZones] = useState<ZoneRow[]>([]);
  const [apiKeyInput, setApiKeyInput] = useState(""); // write-only
  const [hasKey, setHasKey] = useState(false);
  const [hasUpsClientSecret, setHasUpsClientSecret] = useState(false);
  const [hasWwexClientSecret, setHasWwexClientSecret] = useState(false);
  const [zipDrafts, setZipDrafts] = useState<Record<number, string>>({});
  const [formInitialized, setFormInitialized] = useState(false);

  useEffect(() => {
    // Settings queries may finish after a credential mutation. Initialise once
    // only, so an earlier cached response can never put an old Client ID back.
    if (!data || formInitialized) return;
    const s = data.settings as
      | (NonNullable<typeof data.settings> & { hasLiveApiKey?: boolean; hasUpsClientSecret?: boolean; hasWwexClientSecret?: boolean })
      | null;
    setHasKey(!!s?.hasLiveApiKey);
    setHasUpsClientSecret(!!s?.hasUpsClientSecret);
    setHasWwexClientSecret(!!s?.hasWwexClientSecret);
    setForm({
      enabled: s?.enabled ?? true,
      originZip: s?.originZip ?? "",
      rateModel: (s?.rateModel ?? "per_cwt") as "per_cwt" | "flat",
      handlingFee: toDollars(s?.handlingFeeCents ?? 0),
      minCharge: toDollars(s?.minChargeCents ?? 8900),
      liftgateFee: toDollars(s?.liftgateFeeCents ?? 7500),
      residentialFee: toDollars(s?.residentialFeeCents ?? 6500),
      insideDeliveryFee: toDollars(s?.insideDeliveryFeeCents ?? 5000),
      markupPct: (finiteNumber(s?.markupBps, 1500) / 100).toString(),
      damageFeePct: (finiteNumber(s?.damageFeeBps, 0) / 100).toString(),
      freeFreightThreshold: toDollars(s?.freeFreightThresholdCents ?? 0),
      defaultCabinetWeightLbs: String(s?.defaultCabinetWeightLbs ?? "45"),
      quoteMode: (s?.quoteMode ?? "estimator") as "estimator" | "live",
      liveProvider: (s?.liveProvider ?? "estimator") as SettingsForm["liveProvider"],
      upsClientId: (s as Record<string, unknown>)?.upsClientId as string ?? "",
      upsClientSecret: "",
      upsAccountNumber: (s as Record<string, unknown>)?.upsAccountNumber as string ?? "",
      upsEnvironment: ((s as Record<string, unknown>)?.upsEnvironment as "sandbox" | "production") ?? "sandbox",
      fqClientId: (s as Record<string, unknown>)?.fqClientId as string ?? "",
      fqClientSecret: "",
      fqAccountNumber: (s as Record<string, unknown>)?.fqAccountNumber as string ?? "",
      fqEnvironment: ((s as Record<string, unknown>)?.fqEnvironment as "sandbox" | "production") ?? "sandbox",
      gtzApiKey: "",
      gtzUsername: (s as Record<string, unknown>)?.gtzUsername as string ?? "",
      gtzPassword: "",
      gtzAccountNumber: (s as Record<string, unknown>)?.gtzAccountNumber as string ?? "",
      gtzEnvironment: ((s as Record<string, unknown>)?.gtzEnvironment as "sandbox" | "production") ?? "sandbox",
      wwexClientId: (s as Record<string, unknown>)?.wwexClientId as string ?? "",
      wwexClientSecret: "",
      wwexAccountNumber: (s as Record<string, unknown>)?.wwexAccountNumber as string ?? "",
      wwexUsername: (s as Record<string, unknown>)?.wwexUsername as string ?? "",
      wwexPassword: "",
      wwexEnvironment: ((s as Record<string, unknown>)?.wwexEnvironment as "sandbox" | "production") ?? "sandbox",
      wwexSandboxTokenUrl: (s as Record<string, unknown>)?.wwexSandboxTokenUrl as string ?? "",
      wwexSandboxRateUrl: (s as Record<string, unknown>)?.wwexSandboxRateUrl as string ?? "",
      wwexProductionTokenUrl: (s as Record<string, unknown>)?.wwexProductionTokenUrl as string ?? "",
      wwexProductionRateUrl: (s as Record<string, unknown>)?.wwexProductionRateUrl as string ?? "",
      standardPalletLengthIn: String(s?.standardPalletLengthIn ?? "48"),
      palletLengthIn: String(s?.palletLengthIn ?? "96"),
      palletWidthIn: String(s?.palletWidthIn ?? "40"),
      palletHeightIn: String(s?.palletHeightIn ?? "60"),
      palletMaxWeightLbs: String(s?.palletMaxWeightLbs ?? "1200"),
      palletMaxCubicFt: String(s?.palletMaxCubicFt ?? "100"),
      palletTareLbs: String(s?.palletTareLbs ?? "50"),
      freightClass: String(s?.freightClass ?? "175"),
      defaultCabinetCubicFt: String(s?.defaultCabinetCubicFt ?? "8"),
    });
    setZones(
      asArray<{ zoneName?: string | null; zipPrefixes?: unknown; rateCents?: unknown }>(data.zones).map((z) => ({
        zoneName: z.zoneName ?? "",
        zipPrefixes: typeof z.zipPrefixes === "string" ? z.zipPrefixes : "",
        rateDollars: toDollars(z.rateCents),
      }))
    );
    setFormInitialized(true);
  }, [data, formInitialized]);

  const saveSettings = trpc.freight.adminUpdateSettings.useMutation({
    onSuccess: () => {
      utils.freight.adminGet.invalidate();
      setApiKeyInput("");
      toast.success(tx("Shipping settings saved"));
    },
    onError: (e) => toast.error(e.message),
  });
  const saveZones = trpc.freight.adminSaveZones.useMutation({
    onSuccess: () => {
      utils.freight.adminGet.invalidate();
      toast.success(tx("Freight zones saved"));
    },
    onError: (e) => toast.error(e.message),
  });
  const saveWwexCredentials = trpc.freight.saveWwexCredentials.useMutation({
    onSuccess: (result) => {
      setHasWwexClientSecret(result.hasWwexClientSecret);
      setForm((current) => current ? { ...current, wwexClientId: result.wwexClientId, wwexClientSecret: "" } : current);
      utils.freight.adminGet.invalidate();
      toast.success(tx("WWEX Client ID and Client Secret saved securely. The secret box clears by design."));
    },
    onError: (e) => toast.error(e.message),
  });
  const saveUpsCredentials = trpc.freight.saveUpsCredentials.useMutation({
    onSuccess: (result) => {
      setHasUpsClientSecret(result.hasUpsClientSecret);
      setForm((current) => current ? {
        ...current,
        upsClientId: result.upsClientId,
        upsAccountNumber: result.upsAccountNumber,
        upsEnvironment: result.upsEnvironment,
        upsClientSecret: "",
      } : current);
      utils.freight.adminGet.invalidate();
      toast.success(tx("UPS Client ID, Client Secret, and linked account number saved."));
    },
    onError: (e) => toast.error(e.message),
  });
  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Spinner className="h-6 w-6 text-primary" />
      </div>
    );
  }
  if (error) {
    return (
      <div className="text-center py-12 space-y-3">
        <p className="text-destructive">{tx("Couldn't load shipping settings:")} {error.message}</p>
        <Button variant="outline" size="sm" onClick={() => refetch()}>{tx("Retry")}</Button>
      </div>
    );
  }
  if (!form) return null;

  const set = (patch: Partial<SettingsForm>) => setForm((f) => (f ? { ...f, ...patch } : f));

  function handleSaveSettings() {
    if (!form) return;
    saveSettings.mutate({
      enabled: form.enabled,
      originZip: form.originZip.trim(),
      rateModel: form.rateModel,
      handlingFeeCents: toCents(form.handlingFee),
      minChargeCents: toCents(form.minCharge),
      liftgateFeeCents: toCents(form.liftgateFee),
      residentialFeeCents: toCents(form.residentialFee),
      insideDeliveryFeeCents: toCents(form.insideDeliveryFee),
      markupBps: Math.round(numOr(form.markupPct, 0) * 100),
      damageFeeBps: Math.round(numOr(form.damageFeePct, 0) * 100),
      freeFreightThresholdCents: toCents(form.freeFreightThreshold),
      defaultCabinetWeightLbs: numOr(form.defaultCabinetWeightLbs, 45),
      quoteMode: form.quoteMode,
      liveProvider: form.liveProvider,
      // Broker credentials — only sent when non-empty (server keeps existing if omitted)
      fqClientId: form.fqClientId || undefined,
      fqClientSecret: form.fqClientSecret || undefined,
      fqAccountNumber: form.fqAccountNumber || undefined,
      fqEnvironment: form.fqEnvironment,
      gtzApiKey: form.gtzApiKey || undefined,
      gtzUsername: form.gtzUsername || undefined,
      gtzPassword: form.gtzPassword || undefined,
      gtzAccountNumber: form.gtzAccountNumber || undefined,
      gtzEnvironment: form.gtzEnvironment,
      wwexAccountNumber: form.wwexAccountNumber || undefined,
      wwexUsername: form.wwexUsername || undefined,
      wwexPassword: form.wwexPassword || undefined,
      wwexEnvironment: form.wwexEnvironment,
      wwexSandboxTokenUrl: form.wwexSandboxTokenUrl.trim() || null,
      wwexSandboxRateUrl: form.wwexSandboxRateUrl.trim() || null,
      wwexProductionTokenUrl: form.wwexProductionTokenUrl.trim() || null,
      wwexProductionRateUrl: form.wwexProductionRateUrl.trim() || null,
      liveApiKey: apiKeyInput.trim().length > 0 ? apiKeyInput.trim() : undefined,
      standardPalletLengthIn: numOr(form.standardPalletLengthIn, 48),
      palletLengthIn: numOr(form.palletLengthIn, 96),
      palletWidthIn: numOr(form.palletWidthIn, 40),
      palletHeightIn: numOr(form.palletHeightIn, 60),
      palletMaxWeightLbs: numOr(form.palletMaxWeightLbs, 1200),
      palletMaxCubicFt: numOr(form.palletMaxCubicFt, 100),
      palletTareLbs: numOr(form.palletTareLbs, 50),
      freightClass: form.freightClass.trim() || "175",
      defaultCabinetCubicFt: numOr(form.defaultCabinetCubicFt, 8),
    });
  }

  function handleSaveZones() {
    persistZones(zones, "Freight zones saved");
  }

  function persistZones(nextZones: ZoneRow[], successMessage: string) {
    const cleaned = nextZones
      .map((z) => ({
        zoneName: z.zoneName.trim(),
        zipPrefixes: serializeZipPrefixes(parseZipPrefixes(z.zipPrefixes)),
        rateCents: toCents(z.rateDollars),
      }))
      .filter((z) => z.zoneName && z.zipPrefixes);
    saveZones.mutate({ zones: cleaned }, {
      onSuccess: () => {
        setZones(nextZones);
        utils.freight.adminGet.invalidate();
        toast.success(successMessage);
      },
    });
  }

  function updateZone(index: number, patch: Partial<ZoneRow>) {
    setZones((current) => current.map((zone, zoneIndex) => (zoneIndex === index ? { ...zone, ...patch } : zone)));
  }

  function addZipToZone(index: number) {
    const rawDraft = zipDrafts[index] ?? "";
    const zip = normalizeZipPrefix(rawDraft);
    if (!isValidZipPrefix(zip)) {
      toast.error(tx("Enter a ZIP code or ZIP prefix using 1 to 5 digits."));
      return;
    }
    const currentZips = parseZipPrefixes(zones[index]?.zipPrefixes ?? "");
    if (currentZips.includes(zip)) {
      toast.error(tx("{0} is already in this zone.", { "0": zip }));
      return;
    }
    const nextZones = zones.map((zone, zoneIndex) => (
      zoneIndex === index
        ? { ...zone, zipPrefixes: serializeZipPrefixes([...currentZips, zip]) }
        : zone
    ));
    persistZones(nextZones, `${zip} added and saved.`);
    setZipDrafts((current) => ({ ...current, [index]: "" }));
  }

  function removeZipFromZone(index: number, zip: string) {
    const nextZones = zones.map((zone, zoneIndex) => (
      zoneIndex === index
        ? { ...zone, zipPrefixes: serializeZipPrefixes(parseZipPrefixes(zone.zipPrefixes).filter((currentZip) => currentZip !== zip)) }
        : zone
    ));
    persistZones(nextZones, `${zip} removed and saved.`);
  }

  function handleSaveWwexCredentials() {
    if (!form) return;
    const wwexClientId = form.wwexClientId.trim();
    const wwexClientSecret = form.wwexClientSecret.trim();
    if (!wwexClientId || !wwexClientSecret) {
      toast.error(tx("Enter both the WWEX Client ID and Client Secret before saving."));
      return;
    }
    saveWwexCredentials.mutate({ wwexClientId, wwexClientSecret });
  }

  function handleSaveUpsCredentials() {
    if (!form) return;
    const upsClientId = form.upsClientId.trim();
    const upsClientSecret = form.upsClientSecret.trim();
    const upsAccountNumber = form.upsAccountNumber.trim().toUpperCase();
    if (!upsClientId || !upsClientSecret || !upsAccountNumber) {
      toast.error(tx("Enter the UPS Client ID, Client Secret, and linked account number before saving."));
      return;
    }
    saveUpsCredentials.mutate({ upsClientId, upsClientSecret, upsAccountNumber, upsEnvironment: form.upsEnvironment });
  }

  const liveMode = form.quoteMode === "live";

  return (
    <div className="space-y-6">
      <HardwareResourcesShippingProfile />
      <CountertopBillingStatesCard />
      {/* ── Shipping mode + live provider ─────────────────────────────── */}
      <Card id="shipping-live-provider">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plug className="h-5 w-5 text-primary" /> {tx("Shipping Mode")}
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            {tx("Choose how shipping is priced.")} <strong>{tx("Live quote")}</strong> {tx("calls a carrier API for a real\n            parcel or LTL rate (no estimates). EasyPost evaluates verified cartons for UPS, FedEx, and USPS before using LTL pallets. Until a key is connected, the storefront shows\n            \"shipping quoted on your order\" rather than a guessed amount.")}
          </p>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>{tx("Quote mode")}</Label>
              <Select value={form.quoteMode} onValueChange={(v) => set({ quoteMode: v as "estimator" | "live" })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="live">{tx("Live carrier quote (recommended)")}</SelectItem>
                  <SelectItem value="estimator">{tx("In-house estimator (legacy)")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{tx("Live provider")}</Label>
              <Select
                value={form.liveProvider}
                onValueChange={(v) => set({ liveProvider: v as SettingsForm["liveProvider"] })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ups">{tx("UPS Rating API (direct parcel)")}</SelectItem>
                  <SelectItem value="easypost">{tx("EasyPost (UPS/FedEx/USPS parcel + LTL)")}</SelectItem>
                  <SelectItem value="freightquote">{tx("Freightquote by C.H. Robinson")}</SelectItem>
                  <SelectItem value="globaltranz">{tx("GlobalTranz")}</SelectItem>
                  <SelectItem value="worldwideexpress">{tx("Worldwide Express (WWEX)")}</SelectItem>
                  <SelectItem value="shippo">{tx("Shippo")}</SelectItem>
                  <SelectItem value="estimator">{tx("None (estimator only)")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" /> {tx("Carrier API key")}
              {hasKey && (
                <span className="text-xs font-normal text-emerald-600">{tx("• key on file")}</span>
              )}
            </Label>
            <Input
              type="password"
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder={hasKey ? tx("•••••••• (leave blank to keep current key)") : tx("Paste your EasyPost API key (EZTK… test or EZAK… live)")}
              autoComplete="off"
            />
            <p className="text-xs text-muted-foreground">
              {tx("Stored securely server-side and never displayed back. Use your")} <strong>{tx("test key")}</strong>{" "}
              {tx("first to verify, then switch to the live key. Parcel rates use only verified carton dimensions and packaged weight; missing or oversized cartons remain on the LTL path.")}
            </p>
          </div>

          {liveMode && form.liveProvider === "easypost" && !hasKey && apiKeyInput.trim().length === 0 && (
            <p className="text-sm text-amber-600">
              {tx("Live mode is on but no API key is connected yet — the storefront will show\n              \"shipping quoted on your order\" until you save a key.")}
            </p>
          )}

          {/* ── Direct UPS Rating API credentials ─────────────────────────── */}
          {liveMode && form.liveProvider === "ups" && (
            <div id="ups-direct-settings" className="rounded-lg border border-border bg-muted/30 p-4 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{tx("UPS Rating API — Direct Parcel Credentials")}</p>
              <p className="rounded-md border border-sky-300 bg-sky-50 p-3 text-xs text-sky-950 dark:bg-sky-950/30 dark:text-sky-100">
                <strong>{tx("Exact-carton rule:")}</strong> {tx("Direct UPS is used only when every item has verified packaged length, width, height, and weight and fits the UPS parcel screen. Larger, mixed, or incomplete-carton orders remain visibly unavailable for this provider rather than being converted to an estimate or a made-up UPS package.")}
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">{tx("UPS Developer Client ID")}</Label>
                  <Input name="ups-client-id" value={form.upsClientId} onChange={(e) => set({ upsClientId: e.target.value })} placeholder={tx("Client ID from developer.ups.com")} autoComplete="off" autoCapitalize="none" spellCheck={false} data-lpignore="true" data-1p-ignore="true" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">{tx("UPS Developer Client Secret")}</Label>
                  <Input name="ups-client-secret" type="password" value={form.upsClientSecret} onChange={(e) => set({ upsClientSecret: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleSaveUpsCredentials(); } }} placeholder={tx("Enter a replacement secret")} autoComplete="new-password" autoCapitalize="none" spellCheck={false} data-lpignore="true" data-1p-ignore="true" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">{tx("Linked UPS account number")}</Label>
                  <Input name="ups-account-number" value={form.upsAccountNumber} onChange={(e) => set({ upsAccountNumber: e.target.value.toUpperCase() })} placeholder={tx("e.g. 22V1B8")} autoComplete="off" autoCapitalize="characters" spellCheck={false} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">{tx("Environment")}</Label>
                  <Select value={form.upsEnvironment} onValueChange={(v) => set({ upsEnvironment: v as "sandbox" | "production" })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="sandbox">{tx("UPS CIE sandbox (test)")}</SelectItem>
                      <SelectItem value="production">{tx("UPS production (live rates)")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="md:col-span-2 flex flex-col gap-2 rounded-md border border-primary/30 bg-primary/5 p-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs font-medium text-foreground">{tx("Save the UPS Client ID, Client Secret, account number, and environment together.")}</p>
                  <Button type="button" size="sm" className="shrink-0" onClick={handleSaveUpsCredentials} disabled={saveUpsCredentials.isPending}>
                    {saveUpsCredentials.isPending ? tx("Saving UPS credentials…") : tx("Save UPS credentials")}
                  </Button>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                {tx("Create or select the")} <strong>{tx("Rating")}</strong> {tx("API product at")} <a href="https://developer.ups.com" target="_blank" rel="noopener noreferrer" className="underline">developer.ups.com</a>{tx(", then save its Client ID and Client Secret here. The secret is write-only and is never displayed again. A rate lookup creates no label, pickup, shipment, payment, or UPS account change.")}
                {hasUpsClientSecret ? tx(" A UPS Client Secret is already on file; enter a replacement above to change it.") : tx(" No UPS Client Secret is saved yet.")}
              </p>
            </div>
          )}

          {/* ── Freightquote (C.H. Robinson) credentials ─────────────────── */}
          {liveMode && form.liveProvider === "freightquote" && (
            <div className="rounded-lg border border-border bg-muted/30 p-4 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{tx("Freightquote by C.H. Robinson — OAuth2 Credentials")}</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">{tx("Client ID")}</Label>
                  <Input value={form.fqClientId} onChange={(e) => set({ fqClientId: e.target.value })} placeholder={tx("Client ID from Navisphere portal")} autoComplete="off" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">{tx("Client Secret")}</Label>
                  <Input type="password" value={form.fqClientSecret} onChange={(e) => set({ fqClientSecret: e.target.value })} placeholder={tx("•••••••• (leave blank to keep current)")} autoComplete="off" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">{tx("Account Number")}</Label>
                  <Input value={form.fqAccountNumber} onChange={(e) => set({ fqAccountNumber: e.target.value })} placeholder={tx("C.H. Robinson account number")} autoComplete="off" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">{tx("Environment")}</Label>
                  <Select value={form.fqEnvironment} onValueChange={(v) => set({ fqEnvironment: v as "sandbox" | "production" })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="sandbox">{tx("Sandbox (test)")}</SelectItem>
                      <SelectItem value="production">{tx("Production (live)")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">{tx("Get credentials at")} <a href="https://developer.chrobinson.com" target="_blank" rel="noopener noreferrer" className="underline">developer.chrobinson.com</a>{tx(". Requires an active C.H. Robinson shipper account.")}</p>
            </div>
          )}

          {/* ── GlobalTranz credentials ───────────────────────────────────── */}
          {liveMode && form.liveProvider === "globaltranz" && (
            <div className="rounded-lg border border-border bg-muted/30 p-4 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{tx("GlobalTranz — API Key + Basic Auth")}</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">{tx("API / Security Key")}</Label>
                  <Input type="password" value={form.gtzApiKey} onChange={(e) => set({ gtzApiKey: e.target.value })} placeholder={tx("•••••••• (leave blank to keep current)")} autoComplete="off" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">{tx("Account Number")}</Label>
                  <Input value={form.gtzAccountNumber} onChange={(e) => set({ gtzAccountNumber: e.target.value })} placeholder={tx("GTZconnect customer ID")} autoComplete="off" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">{tx("Username")}</Label>
                  <Input value={form.gtzUsername} onChange={(e) => set({ gtzUsername: e.target.value })} placeholder={tx("GTZconnect username")} autoComplete="off" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">{tx("Password")}</Label>
                  <Input type="password" value={form.gtzPassword} onChange={(e) => set({ gtzPassword: e.target.value })} placeholder={tx("•••••••• (leave blank to keep current)")} autoComplete="off" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">{tx("Environment")}</Label>
                  <Select value={form.gtzEnvironment} onValueChange={(v) => set({ gtzEnvironment: v as "sandbox" | "production" })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="sandbox">{tx("Sandbox (test)")}</SelectItem>
                      <SelectItem value="production">{tx("Production (live)")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">{tx("Contact GlobalTranz at")} <a href="mailto:apisupport@globaltranz.com" className="underline">{tx("apisupport@globaltranz.com")}</a> {tx("to obtain API credentials.")}</p>
            </div>
          )}

          {/* ── Worldwide Express credentials ─────────────────────────────── */}
          {liveMode && form.liveProvider === "worldwideexpress" && (
            <div id="worldwide-express-settings" className="rounded-lg border border-border bg-muted/30 p-4 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{tx("Worldwide Express (WWEX) — OAuth2 Credentials")}</p>
              <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 dark:bg-amber-950/30 dark:text-amber-100">
                <strong>{tx("Parcel program:")}</strong> {tx("SpeedShip supports WWEX/UPS parcel services, but these saved fields currently authorize the verified LTL shopFlow route only. Do not point carton parcels at the LTL rate URL. Enable WWEX parcel rating only after your WWEX representative supplies the account-authorized parcel endpoint, request/response schema, and the correct sandbox or production scope.")}
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">{tx("Client ID")}</Label>
                  <Input name="wwex-client-id" value={form.wwexClientId} onChange={(e) => set({ wwexClientId: e.target.value })} placeholder={tx("WWEX Client ID")} autoComplete="off" autoCapitalize="none" spellCheck={false} data-lpignore="true" data-1p-ignore="true" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">{tx("Client Secret")}</Label>
                  <Input name="wwex-client-secret" type="password" value={form.wwexClientSecret} onChange={(e) => set({ wwexClientSecret: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleSaveWwexCredentials(); } }} placeholder={tx("Enter a replacement secret")} autoComplete="new-password" autoCapitalize="none" spellCheck={false} data-lpignore="true" data-1p-ignore="true" />
                </div>
                <div className="md:col-span-2 flex flex-col gap-2 rounded-md border border-primary/30 bg-primary/5 p-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs font-medium text-foreground">
                    {tx("Save these two fields together before editing any optional WWEX settings.")}
                  </p>
                  <Button type="button" size="sm" className="shrink-0" onClick={handleSaveWwexCredentials} disabled={saveWwexCredentials.isPending}>
                    {saveWwexCredentials.isPending ? tx("Saving credentials…") : tx("Save Client ID + Secret")}
                  </Button>
                </div>
                <div
                  className={`md:col-span-2 flex items-start gap-2 rounded-md border p-3 text-xs ${hasWwexClientSecret && form.wwexClientId.trim()
                    ? "border-emerald-300 bg-emerald-50 text-emerald-950 dark:bg-emerald-950/30 dark:text-emerald-100"
                    : "border-amber-300 bg-amber-50 text-amber-950 dark:bg-amber-950/30 dark:text-amber-100"}`}
                  role="status"
                  aria-live="polite"
                >
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  {hasWwexClientSecret && form.wwexClientId.trim() ? (
                    <span><strong>{tx("Securely saved:")}</strong> {tx("the WWEX Client ID and Client Secret are on file. The Client Secret input remains blank after saving or reloading because it is write-only; a blank secret box does")} <strong>{tx("not")}</strong> {tx("mean the secret was removed.")}</span>
                  ) : (
                    <span><strong>{tx("Credentials need saving:")}</strong> {tx("enter both the WWEX Client ID and Client Secret, then use")} <strong>{tx("Save Client ID + Secret")}</strong>{tx(". The main Shipping save button does not save this protected pair.")}</span>
                  )}
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">{tx("Account Number")}</Label>
                  <Input value={form.wwexAccountNumber} onChange={(e) => set({ wwexAccountNumber: e.target.value })} placeholder={tx("WWEX account number")} autoComplete="off" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">{tx("Username (legacy)")}</Label>
                  <Input value={form.wwexUsername} onChange={(e) => set({ wwexUsername: e.target.value })} placeholder={tx("SpeedShip username (optional)")} autoComplete="off" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">{tx("Password (legacy)")}</Label>
                  <Input type="password" value={form.wwexPassword} onChange={(e) => set({ wwexPassword: e.target.value })} placeholder={tx("•••••••• (leave blank to keep current)")} autoComplete="off" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">{tx("Environment")}</Label>
                  <Select value={form.wwexEnvironment} onValueChange={(v) => set({ wwexEnvironment: v as "sandbox" | "production" })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="sandbox">{tx("Sandbox (test)")}</SelectItem>
                      <SelectItem value="production">{tx("Production (live)")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1 md:col-span-2">
                  <Label className="text-xs">
                    {form.wwexEnvironment === "sandbox" ? tx("Sandbox") : tx("Production")} {tx("OAuth token URL")}
                  </Label>
                  <Input
                    inputMode="url"
                    value={form.wwexEnvironment === "sandbox" ? form.wwexSandboxTokenUrl : form.wwexProductionTokenUrl}
                    onChange={(e) => set(form.wwexEnvironment === "sandbox"
                      ? { wwexSandboxTokenUrl: e.target.value }
                      : { wwexProductionTokenUrl: e.target.value })}
                    placeholder={tx("Verified HTTPS token URL from your WWEX representative")}
                    autoComplete="off"
                  />
                </div>
                <div className="space-y-1 md:col-span-2">
                  <Label className="text-xs">
                    {form.wwexEnvironment === "sandbox" ? tx("Sandbox") : tx("Production")} {tx("rate URL")}
                  </Label>
                  <Input
                    inputMode="url"
                    value={form.wwexEnvironment === "sandbox" ? form.wwexSandboxRateUrl : form.wwexProductionRateUrl}
                    onChange={(e) => set(form.wwexEnvironment === "sandbox"
                      ? { wwexSandboxRateUrl: e.target.value }
                      : { wwexProductionRateUrl: e.target.value })}
                    placeholder={tx("Verified HTTPS rate URL from your WWEX representative")}
                    autoComplete="off"
                  />
                </div>
              </div>
              <div className="rounded-md border border-border bg-background p-3">
                <p className="text-xs text-muted-foreground">
                  {hasWwexClientSecret
                    ? tx("A WWEX Client Secret is on file. Enter a replacement above, then save both client credentials together.")
                    : tx("Enter both client credentials, then save them here before moving on.")}
                  {" "}{tx("After saving, the secret field clears by design; it does not restore or display a prior secret.")}
                </p>
              </div>
              <p className="text-xs text-muted-foreground">{tx("Contact your WWEX account representative for the environment-specific token and rate URLs. The app will not send credentials to guessed or non-HTTPS hosts.")}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Origin, pallet, floor, class ──────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Truck className="h-5 w-5 text-primary" /> {tx("Freight Basis")}
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            {tx("Cabinets ship flat-pack (RTA) on freight pallets. Live quotes use each order's")}
            <strong> {tx("packaged weight, cube, and longest package dimension")}</strong>{tx(". Trim rides on the same complete-kitchen shipment without creating a separate pallet; the reported pallet length still covers every loaded item.")}
          </p>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label>{tx("Origin ZIP (ship-from)")}</Label>
              <Input value={form.originZip} onChange={(e) => set({ originZip: e.target.value })} placeholder="30303" />
            </div>
            <div className="space-y-1.5">
              <Label>{tx("Freight class")}</Label>
              <Input value={form.freightClass} onChange={(e) => set({ freightClass: e.target.value })} placeholder="175" />
            </div>
            <div className="space-y-1.5">
              <Label>{tx("Operations freight markup %")}</Label>
              <Input value={form.markupPct} onChange={(e) => set({ markupPct: e.target.value })} placeholder="15" />
              <p className="text-xs text-muted-foreground">
                {tx("Applied after the live Plan A carrier rate or an approved style Plan B fee. Delivery accessorials remain itemized.")}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-sm font-semibold">{tx("Pallet definitions")}</Label>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label>{tx("Standard length (in)")}</Label>
                <Input value={form.standardPalletLengthIn} onChange={(e) => set({ standardPalletLengthIn: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>{tx("Long-item length (in)")}</Label>
                <Input value={form.palletLengthIn} onChange={(e) => set({ palletLengthIn: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>{tx("Width (in)")}</Label>
                <Input value={form.palletWidthIn} onChange={(e) => set({ palletWidthIn: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>{tx("Height (in)")}</Label>
                <Input value={form.palletHeightIn} onChange={(e) => set({ palletHeightIn: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>{tx("Max weight / pallet (lbs)")}</Label>
                <Input value={form.palletMaxWeightLbs} onChange={(e) => set({ palletMaxWeightLbs: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>{tx("Max cube / pallet (cu ft)")}</Label>
                <Input value={form.palletMaxCubicFt} onChange={(e) => set({ palletMaxCubicFt: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>{tx("Pallet tare (lbs)")}</Label>
                <Input value={form.palletTareLbs} onChange={(e) => set({ palletTareLbs: e.target.value })} />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label>{tx("Default cabinet packaged weight (lbs)")}</Label>
              <Input value={form.defaultCabinetWeightLbs} onChange={(e) => set({ defaultCabinetWeightLbs: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>{tx("Default cabinet packaged cube (cu ft)")}</Label>
              <Input value={form.defaultCabinetCubicFt} onChange={(e) => set({ defaultCabinetCubicFt: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>{tx("Free freight over ($, 0 = off)")}</Label>
              <Input value={form.freeFreightThreshold} onChange={(e) => set({ freeFreightThreshold: e.target.value })} />
            </div>
          </div>

          <Button onClick={handleSaveSettings} disabled={saveSettings.isPending}>
            {saveSettings.isPending ? tx("Saving…") : tx("Save shipping settings")}
          </Button>
        </CardContent>
      </Card>

      <FreightTestLab />

      <PelicanShippingProfilesPanel />

      {/* ── Legacy estimator zones (only relevant in estimator mode) ──── */}
      <Card className={liveMode ? "opacity-70" : ""}>
        <CardHeader>
          <CardTitle>{tx("Estimator Zones (legacy)")}</CardTitle>
          <p className="text-sm text-muted-foreground">
            {tx("Only used when Quote mode is set to")} <strong>{tx("In-house estimator")}</strong>{tx(". Match a\n            destination by leading ZIP digits (comma-separated; longest match wins).")}
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="overflow-x-auto">
          <Table className="min-w-[700px]">
            <TableHeader>
              <TableRow>
                <TableHead>{tx("Zone name")}</TableHead>
                <TableHead>{tx("ZIP prefixes")}</TableHead>
                <TableHead className="w-32">{tx("Rate ($)")}</TableHead>
                <TableHead className="w-12"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {zones.map((z, i) => (
                <TableRow key={i}>
                  <TableCell>
                    <Input value={z.zoneName} onChange={(e) => updateZone(i, { zoneName: e.target.value })} />
                  </TableCell>
                  <TableCell>
                    <div className="min-w-[280px] space-y-2">
                      <div className="flex min-h-9 flex-wrap items-center gap-1.5 rounded-md border border-input bg-background px-2 py-1.5">
                        {parseZipPrefixes(z.zipPrefixes).length > 0 ? parseZipPrefixes(z.zipPrefixes).map((zip) => (
                          <span key={zip} className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 font-mono text-xs text-primary">
                            {zip}
                            <button type="button" className="rounded-full p-0.5 hover:bg-primary/15" onClick={() => removeZipFromZone(i, zip)} aria-label={tx("Remove ZIP code {0}", { "0": zip })}>
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        )) : <span className="text-xs text-muted-foreground">{tx("No ZIP codes added")}</span>}
                      </div>
                      <div className="flex gap-2">
                        <Input
                          value={zipDrafts[i] ?? ""}
                          onChange={(e) => setZipDrafts((current) => ({ ...current, [i]: e.target.value }))}
                          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addZipToZone(i); } }}
                          inputMode="numeric"
                          autoComplete="postal-code"
                          maxLength={5}
                          aria-label={tx("Add ZIP code to {0}", { "0": z.zoneName || "freight zone" })}
                          placeholder={tx("Add ZIP code")}
                        />
                        <Button type="button" variant="outline" size="sm" className="shrink-0 bg-background" onClick={() => addZipToZone(i)}>
                          <Plus className="mr-1 h-4 w-4" /> {tx("Add ZIP")}
                        </Button>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Input value={z.rateDollars} onChange={(e) => updateZone(i, { rateDollars: e.target.value })} />
                  </TableCell>
                  <TableCell>
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => {
                      setZones((current) => current.filter((_, zoneIndex) => zoneIndex !== i));
                      setZipDrafts({});
                    }}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          </div>
          <p className="text-xs text-muted-foreground">{tx("Add one ZIP code at a time. Each successful Add ZIP or remove action saves immediately. Shorter entries remain supported as leading ZIP prefixes; the most specific matching entry still wins.")}</p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="bg-background" onClick={() => setZones([...zones, { zoneName: "", zipPrefixes: "", rateDollars: "0.00" }])}>
              <Plus className="h-4 w-4 mr-1" /> {tx("Add zone")}
            </Button>
            <Button size="sm" onClick={handleSaveZones} disabled={saveZones.isPending}>
              {saveZones.isPending ? tx("Saving…") : tx("Save zones")}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

type PelicanShippingProfileRow = {
  productId: number;
  pelicanCode: string;
  name: string;
  category: string;
  profileId: number | null;
  originName: string | null;
  originZip: string | null;
  transportMode: "parcel" | "ltl" | null;
  packageLengthIn: string | number | null;
  packageWidthIn: string | number | null;
  packageHeightIn: string | number | null;
  packageWeightLbs: string | number | null;
  freightClass: string | null;
  evidenceType: "supplier_verified" | "comparable_estimate" | null;
  comparisonRuleId: string | null;
  sourceUrl: string | null;
  sourceReference: string | null;
  verifiedAt: Date | null;
  isEnabled: boolean | null;
};

type PelicanShippingProfileDraft = {
  originName: string;
  originZip: string;
  transportMode: "parcel" | "ltl";
  packageLengthIn: string;
  packageWidthIn: string;
  packageHeightIn: string;
  packageWeightLbs: string;
  freightClass: string;
  evidenceType: "supplier_verified" | "comparable_estimate";
  comparisonRuleId: string;
  sourceUrl: string;
  sourceReference: string;
  verifiedAt: string;
  isEnabled: boolean;
};

function shippingProfileDraft(row: PelicanShippingProfileRow): PelicanShippingProfileDraft {
  const verified = formatTimestamp(row.verifiedAt, "iso");
  const formatDate = verified === "—" ? new Date().toISOString().slice(0, 10) : verified.slice(0, 10);
  return {
    originName: row.originName ?? "",
    originZip: row.originZip ?? "",
    transportMode: row.transportMode ?? "parcel",
    packageLengthIn: row.packageLengthIn == null ? "" : String(row.packageLengthIn),
    packageWidthIn: row.packageWidthIn == null ? "" : String(row.packageWidthIn),
    packageHeightIn: row.packageHeightIn == null ? "" : String(row.packageHeightIn),
    packageWeightLbs: row.packageWeightLbs == null ? "" : String(row.packageWeightLbs),
    freightClass: row.freightClass ?? "",
    evidenceType: row.evidenceType ?? "supplier_verified",
    comparisonRuleId: row.comparisonRuleId ?? "",
    sourceUrl: row.sourceUrl ?? "",
    sourceReference: row.sourceReference ?? "",
    verifiedAt: formatDate,
    isEnabled: row.isEnabled === true,
  };
}

/**
 * Profiles sit beside carrier credentials and the Freight API log so Operations
 * can distinguish supplier carton evidence from an owner-authorized comparable
 * package estimate and reconcile every live shipment rate.
 */
const PELICAN_SHIPPING_PAGE_SIZE = 100;

export function PelicanShippingProfilesPanel({ isAdmin = true }: { isAdmin?: boolean } = {}) {
  const { tx } = useAdminCopy();
  const utils = trpc.useUtils();
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [draft, setDraft] = useState<PelicanShippingProfileDraft | null>(null);
  const profilesQuery = trpc.pelican.adminShippingProfiles.useQuery({ search: search.trim() || undefined, limit: PELICAN_SHIPPING_PAGE_SIZE, offset });
  const page = pagedRows<PelicanShippingProfileRow>(profilesQuery.data);
  const profiles = page.items;
  const total = page.total;
  const selected = profiles.find((row) => row.productId === selectedId) ?? null;
  const saveProfile = trpc.pelican.saveShippingProfile.useMutation({
    onSuccess: () => {
      void utils.pelican.adminShippingProfiles.invalidate();
      toast.success(tx("Pelican shipping profile saved."));
    },
    onError: (error) => toast.error(error.message),
  });
  const applyComparable = trpc.pelican.applyComparableShippingEstimates.useMutation({
    onSuccess: (result) => {
      void utils.pelican.adminShippingProfiles.invalidate();
      toast.success(tx("Applied {0} comparison estimates; preserved {1} supplier-verified profiles; {2} SKUs still need review.", { "0": result.applied, "1": result.skippedVerified, "2": result.needsManualReview }));
    },
    onError: (error) => toast.error(error.message),
  });

  function choose(row: PelicanShippingProfileRow) {
    setSelectedId(row.productId);
    setDraft(shippingProfileDraft(row));
  }

  function save() {
    if (!selected || !draft) return;
    const packageLengthIn = Number(draft.packageLengthIn);
    const packageWidthIn = Number(draft.packageWidthIn);
    const packageHeightIn = Number(draft.packageHeightIn);
    const packageWeightLbs = Number(draft.packageWeightLbs);
    if (![packageLengthIn, packageWidthIn, packageHeightIn, packageWeightLbs].every((value) => Number.isFinite(value) && value > 0)) {
      toast.error(tx("Enter packaged length, width, height, and weight before saving."));
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.verifiedAt)) {
      toast.error(tx("Enter the evidence date before saving."));
      return;
    }
    saveProfile.mutate({
      productId: selected.productId,
      originName: draft.originName,
      originZip: draft.originZip,
      transportMode: draft.transportMode,
      packageLengthIn,
      packageWidthIn,
      packageHeightIn,
      packageWeightLbs,
      freightClass: draft.freightClass.trim() || null,
      evidenceType: draft.evidenceType,
      comparisonRuleId: draft.evidenceType === "comparable_estimate" ? draft.comparisonRuleId.trim() || null : null,
      sourceUrl: draft.sourceUrl,
      sourceReference: draft.sourceReference,
      verifiedAt: new Date(`${draft.verifiedAt}T12:00:00.000Z`),
      isEnabled: draft.isEnabled,
    });
  }

  return (
    <Card id="pelican-shipping-profiles">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <PackageSearch className="h-5 w-5 text-primary" /> {tx("Pelican shipping profiles")}
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          {tx("Use")} <strong>{tx("supplier-verified")}</strong> {tx("carton facts whenever available. Owner-authorized")} <strong>{tx("comparison estimates")}</strong> {tx("are clearly tagged in the cart, order review, and Freight API Log; they support a live carrier request but never become Pelican carton facts.")}
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
          <AlertTriangle className="mr-1.5 inline h-4 w-4 align-text-bottom" />
          {tx("Product dimensions are not shipping dimensions. Comparison estimates use the published comparable rule and the official Pelican pickup origin; replace them with supplier-verified carton facts as they arrive.")}
        </div>
        {isAdmin && <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-blue-200 bg-blue-50 p-3 text-xs text-blue-950 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-100">
          <span>{tx("Seed all eligible active Pelican SKUs with cited, conservative comparison-package estimates. Existing supplier-verified profiles are never replaced.")}</span>
          <Button size="sm" variant="outline" className="bg-background" onClick={() => applyComparable.mutate()} disabled={applyComparable.isPending}>
            {applyComparable.isPending ? tx("Applying…") : tx("Apply comparison estimates")}
          </Button>
        </div>}
        {isAdmin && <PelicanCatalogWeightCompare />}
        <div className="relative max-w-xl">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(event) => { setSearch(event.target.value); setOffset(0); }} className="pl-9" placeholder={tx("Find Pelican SKU, product name, or category")} aria-label={tx("Find Pelican product shipping profile")} />
        </div>
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(420px,0.9fr)]">
          <div className="space-y-2">
          <div className="max-h-[32rem] overflow-auto rounded-lg border">
            {profilesQuery.isLoading ? (
              <div className="flex items-center justify-center gap-2 p-8 text-sm text-muted-foreground"><Spinner className="h-4 w-4" /> {tx("Loading Pelican products…")}</div>
            ) : profiles.length === 0 ? (
              <p className="p-6 text-sm text-muted-foreground">{tx("No Pelican catalog products match this search.")}</p>
            ) : (
              <Table>
                <TableHeader><TableRow><TableHead>{tx("Pelican SKU")}</TableHead><TableHead>{tx("Shipping evidence")}</TableHead><TableHead className="w-20" /></TableRow></TableHeader>
                <TableBody>
                  {profiles.map((row) => {
                    const complete = row.profileId != null && row.isEnabled === true;
                    return <TableRow key={row.productId} className={selectedId === row.productId ? "bg-muted/60" : ""}>
                      <TableCell className="align-top"><div className="font-mono text-xs font-semibold">{row.pelicanCode}</div><div className="mt-0.5 max-w-sm text-xs text-muted-foreground">{row.name}</div><Badge variant="outline" className="mt-1 text-[10px]">{row.category}</Badge></TableCell>
                      <TableCell className="align-top text-xs">{complete ? <span className={`inline-flex items-center gap-1 ${row.evidenceType === "comparable_estimate" ? "text-amber-700 dark:text-amber-300" : "text-emerald-700 dark:text-emerald-300"}`}><CheckCircle2 className="h-3.5 w-3.5" /> {row.evidenceType === "comparable_estimate" ? tx("Comparable estimate") : tx("Supplier verified")} · {row.transportMode} · {row.originZip}</span> : row.profileId ? <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300"><AlertTriangle className="h-3.5 w-3.5" /> {tx("Draft only")}</span> : <span className="text-muted-foreground">{tx("No profile")}</span>}</TableCell>
                      <TableCell className="align-top"><Button size="sm" variant={selectedId === row.productId ? "secondary" : "outline"} onClick={() => choose(row)}>{row.profileId ? tx("Edit") : tx("Add")}</Button></TableCell>
                    </TableRow>;
                  })}
                </TableBody>
              </Table>
            )}
          </div>
          {(total != null ? total > 0 : profiles.length > 0) && <div className="flex items-center justify-between gap-3 text-sm">
            <span className="text-muted-foreground">{total == null ? tx("Showing {0}–{1}", { "0": offset + 1, "1": offset + profiles.length }) : tx("Showing {0}–{1} of {2}", { "0": profiles.length === 0 ? 0 : offset + 1, "1": offset + profiles.length, "2": total })}</span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" aria-label={tx("Previous shipping page")} disabled={offset === 0 || profilesQuery.isFetching} onClick={() => setOffset((current) => Math.max(0, current - PELICAN_SHIPPING_PAGE_SIZE))}>{tx("Previous page")}</Button>
              <Button variant="outline" size="sm" aria-label={tx("Next shipping page")} disabled={profilesQuery.isFetching || (total == null ? profiles.length < PELICAN_SHIPPING_PAGE_SIZE : offset + PELICAN_SHIPPING_PAGE_SIZE >= total)} onClick={() => setOffset((current) => current + PELICAN_SHIPPING_PAGE_SIZE)}>{tx("Next page")}</Button>
            </div>
          </div>}
          </div>
          <div className="rounded-lg border bg-muted/20 p-4">
            {!selected || !draft ? <p className="py-12 text-center text-sm text-muted-foreground">{tx("Select a Pelican SKU to add or review its shipping evidence.")}</p> : <div className="space-y-3">
              <div><div className="font-semibold">{selected.pelicanCode}</div><div className="text-xs text-muted-foreground">{selected.name}</div></div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1"><Label className="text-xs">{tx("Ship-from name")}</Label><Input value={draft.originName} onChange={(event) => setDraft({ ...draft, originName: event.target.value })} placeholder={tx("Verified supplier location")} /></div>
                <div className="space-y-1"><Label className="text-xs">{tx("Ship-from ZIP")}</Label><Input inputMode="numeric" value={draft.originZip} onChange={(event) => setDraft({ ...draft, originZip: event.target.value })} placeholder="12345" /></div>
                <div className="space-y-1"><Label className="text-xs">{tx("Evidence type")}</Label><Select value={draft.evidenceType} onValueChange={(value) => setDraft({ ...draft, evidenceType: value as PelicanShippingProfileDraft["evidenceType"] })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="supplier_verified">{tx("Supplier verified")}</SelectItem><SelectItem value="comparable_estimate">{tx("Comparable estimate")}</SelectItem></SelectContent></Select></div>
                <div className="space-y-1"><Label className="text-xs">{tx("Transport mode")}</Label><Select value={draft.transportMode} onValueChange={(value) => setDraft({ ...draft, transportMode: value as "parcel" | "ltl" })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="parcel">{tx("Parcel")}</SelectItem><SelectItem value="ltl">{tx("LTL")}</SelectItem></SelectContent></Select></div>
                <div className="space-y-1"><Label className="text-xs">{tx("Freight class")} {draft.transportMode === "ltl" ? tx("(required)") : tx("(LTL only)")}</Label><Input value={draft.freightClass} disabled={draft.transportMode !== "ltl"} onChange={(event) => setDraft({ ...draft, freightClass: event.target.value })} placeholder={tx("e.g. 175")} /></div>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[{ key: "packageLengthIn", label: "Package L" }, { key: "packageWidthIn", label: "Package W" }, { key: "packageHeightIn", label: "Package H" }, { key: "packageWeightLbs", label: "Weight lbs" }].map(({ key, label }) => <div className="space-y-1" key={key}><Label className="text-xs">{label}</Label><Input inputMode="decimal" value={draft[key as keyof Pick<PelicanShippingProfileDraft, "packageLengthIn" | "packageWidthIn" | "packageHeightIn" | "packageWeightLbs">]} onChange={(event) => setDraft({ ...draft, [key]: event.target.value })} /></div>)}
              </div>
              <div className="space-y-1"><Label className="text-xs">{tx("Source URL")}</Label><Input inputMode="url" value={draft.sourceUrl} onChange={(event) => setDraft({ ...draft, sourceUrl: event.target.value })} placeholder={tx("Official supplier PDF or portal link")} /></div>
              <div className="grid gap-3 sm:grid-cols-[1fr_10rem]"><div className="space-y-1"><Label className="text-xs">{tx("Source reference")}</Label><Input value={draft.sourceReference} onChange={(event) => setDraft({ ...draft, sourceReference: event.target.value })} placeholder={tx("Document title, revision, page, or confirmation")} /></div><div className="space-y-1"><Label className="text-xs">{tx("Evidence date")}</Label><Input type="date" value={draft.verifiedAt} onChange={(event) => setDraft({ ...draft, verifiedAt: event.target.value })} /></div></div>
              {draft.evidenceType === "comparable_estimate" && <div className="space-y-1"><Label className="text-xs">{tx("Comparison rule ID")}</Label><Input value={draft.comparisonRuleId} onChange={(event) => setDraft({ ...draft, comparisonRuleId: event.target.value })} placeholder={tx("e.g. bathroom-undermount-sink-v1")} /></div>}
              <label className="flex cursor-pointer items-center gap-2 rounded-md border bg-background p-3 text-sm"><Switch checked={draft.isEnabled} onCheckedChange={(isEnabled) => setDraft({ ...draft, isEnabled })} />{tx("Enable this")} {draft.evidenceType === "comparable_estimate" ? tx("comparison estimate") : tx("supplier-verified SKU")} {tx("for carrier rating")}</label>
              <Button className="w-full" onClick={save} disabled={saveProfile.isPending}>{saveProfile.isPending ? tx("Saving shipping profile…") : tx("Save shipping profile")}</Button>
            </div>}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function packageSummary(packages: unknown): string {
  const rows = asArray<{ kind?: unknown; lengthIn?: unknown; widthIn?: unknown; heightIn?: unknown; weightLbs?: unknown }>(packages);
  if (rows.length === 0) return "—";
  return rows
    .map((p, i) => `${p?.kind === "pallet" ? "Pallet" : "Carton"} ${i + 1}: ${displayValue(p?.lengthIn)}×${displayValue(p?.widthIn)}×${displayValue(p?.heightIn)} in, ${displayValue(p?.weightLbs)} lb`)
    .join("\n");
}

function csvCell(v: unknown): string {
  const t = String(v ?? "");
  return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}

function SavedDesignLink({ design }: { design?: { id: number; name: string; url: string } | null }) {
  const { tx } = useAdminCopy();
  if (!design) return <span className="text-muted-foreground">{tx("No saved design")}</span>;
  return (
    <a
      href={design.url}
      className="font-medium text-primary underline underline-offset-2 hover:no-underline"
      data-testid={`freight-design-link-${design.id}`}
    >
      {design.name || tx("Saved design #{0}", { "0": design.id })}
    </a>
  );
}

// ─── Permanent quote history (stored in the database, never pruned) ───────
export function FreightQuoteHistoryPanel() {
  const { tx } = useAdminCopy();
  const [broker, setBroker] = useState<string>("");
  const [onlyOk, setOnlyOk] = useState(false);
  const { data: rows, isLoading, refetch } = trpc.freight.adminQuoteHistory.useQuery({
    limit: 300, broker: broker || undefined, onlyOk: onlyOk || undefined,
  });
  const exportCsv = () => {
    const header = ["Date", "Broker", "From", "To", "Pallets", "Units", "Weight lb", "Class", "Accessorials", "Saved design", "Design link", "Result", "Price", "Carrier", "Service", "Error"];
    const lines = asArray<NonNullable<typeof rows>[number]>(rows).map((r) => [
      formatTimestamp(r.createdAt, "iso"), r.broker, r.fromZip, r.toZip, r.palletCount,
      packageSummary(r.packages).replace(/\n/g, " | "), finiteNumber(r.totalWeightLbs), r.freightClass, joinList(r.accessorials, ", ", ""),
      r.design?.name ?? "No saved design", r.design?.url ?? "",
      r.ok ? "quoted" : "failed", r.ok ? formatCents(r.amountCents) : "", r.carrier, r.service, r.error,
    ].map(csvCell).join(","));
    const blob = new Blob([[header.join(","), ...lines].join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `freight-quote-history-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const historyRows = asArray<NonNullable<typeof rows>[number]>(rows);
  return (
    <Card data-testid="freight-quote-history">
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2"><Activity className="h-5 w-5 text-primary" /> {tx("Freight Quote History (permanent)")}</span>
          <span className="flex flex-wrap items-center gap-2">
            <select className="h-8 rounded-md border bg-background px-2 text-xs" value={broker} onChange={(e) => setBroker(e.target.value)} aria-label={tx("Filter by broker")}>
              <option value="">{tx("All brokers")}</option>
              <option value="worldwideexpress">{tx("Worldwide Express")}</option>
              <option value="ups">{tx("UPS")}</option>
              <option value="fedex">{tx("FedEx")}</option>
              <option value="freightquote">{tx("Freightquote")}</option>
              <option value="globaltranz">{tx("GlobalTranz")}</option>
              <option value="easypost">{tx("EasyPost")}</option>
            </select>
            <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={onlyOk} onChange={(e) => setOnlyOk(e.target.checked)} /> {tx("Quoted only")}</label>
            <Button variant="outline" size="sm" className="bg-background" onClick={() => refetch()}>{tx("Refresh")}</Button>
            <Button variant="outline" size="sm" className="bg-background" onClick={exportCsv} disabled={historyRows.length === 0}>{tx("Export CSV")}</Button>
          </span>
        </CardTitle>
        <p className="text-xs text-muted-foreground">{tx("Every quote request is saved with its pallet/carton sizes and weights so you can compare against rates you look up online. When a quote came from an authorized saved plan, its design link is retained here.")}</p>
      </CardHeader>
      <CardContent>
        {isLoading && <p className="text-sm text-muted-foreground">{tx("Loading…")}</p>}
        {!isLoading && historyRows.length === 0 && <p className="text-sm text-muted-foreground">{tx("No quotes saved yet. History starts with the next quote request.")}</p>}
        {historyRows.length > 0 && (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs">{tx("Date")}</TableHead>
                  <TableHead className="text-xs">{tx("Broker")}</TableHead>
                  <TableHead className="text-xs">{tx("Route")}</TableHead>
                  <TableHead className="text-xs">{tx("Pallets / cartons (L×W×H, lb)")}</TableHead>
                  <TableHead className="text-xs">{tx("Weight")}</TableHead>
                  <TableHead className="text-xs">{tx("Class")}</TableHead>
                  <TableHead className="text-xs">{tx("Extras")}</TableHead>
                  <TableHead className="text-xs">{tx("Saved design")}</TableHead>
                  <TableHead className="text-xs">{tx("Result")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {historyRows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="text-xs whitespace-nowrap">{formatTimestamp(r.createdAt)}</TableCell>
                    <TableCell className="text-xs font-mono">{displayValue(r.broker, "")}</TableCell>
                    <TableCell className="text-xs font-mono whitespace-nowrap">{displayValue(r.fromZip, "")} → {displayValue(r.toZip, "")}</TableCell>
                    <TableCell className="text-xs font-mono whitespace-pre-line">{packageSummary(r.packages)}</TableCell>
                    <TableCell className="text-xs">{formatFixed(r.totalWeightLbs, 0)} {tx("lb")}</TableCell>
                    <TableCell className="text-xs">{r.freightClass ?? "—"}</TableCell>
                    <TableCell className="text-xs">{joinList(r.accessorials)}</TableCell>
                    <TableCell className="max-w-52 text-xs"><SavedDesignLink design={r.design} /></TableCell>
                    <TableCell className="text-xs">
                      {r.ok
                        ? <span className="text-emerald-600 font-medium">${formatCents(r.amountCents)} {displayValue(r.carrier, "")}{r.service ? tx(" · {0}", { "0": r.service }) : ""}</span>
                        : <span className="text-destructive" title={textSnippet(r.error, 200, "")}>✗ {textSnippet(r.error, 60)}</span>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ─── API Logs sub-component ───────────────────────────────────────────────────
// Exported separately so it can be used standalone or embedded in ShippingAdmin.
export function FreightApiLogsPanel() {
  const { tx } = useAdminCopy();
  const { data: logs, isLoading, refetch } = trpc.freight.adminGetApiLogs.useQuery({ limit: 50 });
  const [expandedLogIds, setExpandedLogIds] = useState<Set<number>>(() => new Set());

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-primary" /> {tx("Freight API Call Log")}
          </span>
          <Button variant="outline" size="sm" className="bg-background" onClick={() => refetch()}>{tx("Refresh")}</Button>
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          {tx("Last 50 live carrier API calls. Resets on server restart. Expand any quote to verify every pallet/carton size, weight, and why an eight-foot pallet was used.")}
        </p>
      </CardHeader>
      <CardContent>
        {isLoading && <p className="text-sm text-muted-foreground">{tx("Loading…")}</p>}
        {!isLoading && asArray(logs).length === 0 && (
          <p className="text-sm text-muted-foreground">{tx("No API calls logged yet. Switch to Live mode and request a freight quote to see entries here.")}</p>
        )}
        {asArray(logs).length > 0 && (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs">{tx("Time")}</TableHead>
                  <TableHead className="text-xs">{tx("Broker")}</TableHead>
                  <TableHead className="text-xs">{tx("Route")}</TableHead>
                  <TableHead className="text-xs">{tx("Pallets / cartons (L×W×H, lb)")}</TableHead>
                  <TableHead className="text-xs">{tx("Weight")}</TableHead>
                  <TableHead className="text-xs">{tx("Class")}</TableHead>
                  <TableHead className="text-xs">{tx("Accessorials")}</TableHead>
                  <TableHead className="text-xs">{tx("Packages")}</TableHead>
                  <TableHead className="text-xs">{tx("Saved design")}</TableHead>
                  <TableHead className="text-xs">{tx("Result")}</TableHead>
                  <TableHead className="text-xs">{tx("ms")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {asArray<NonNullable<typeof logs>[number]>(logs).map((log) => {
                  const expanded = expandedLogIds.has(log.id);
                  const packages = asArray<NonNullable<typeof log.packages>[number]>(log.packages);
                  return <Fragment key={log.id}>
                  <TableRow>
                    <TableCell className="text-xs whitespace-nowrap">{formatTimestamp(log.ts, "time")}</TableCell>
                    <TableCell className="text-xs font-mono">{displayValue(log.broker, "")}</TableCell>
                    <TableCell className="text-xs font-mono">{displayValue(log.fromZip, "")} → {displayValue(log.toZip, "")}</TableCell>
                    <TableCell className="text-xs font-mono whitespace-pre-line">{packageSummary(log.packages)}</TableCell>
                    <TableCell className="text-xs">{formatFixed(log.totalWeightLbs, 0)} {tx("lbs")}</TableCell>
                    <TableCell className="text-xs">{displayValue(log.freightClass, "")}</TableCell>
                    <TableCell className="text-xs">{joinList(log.accessorials)}</TableCell>
                    <TableCell className="text-xs">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs"
                        aria-expanded={expanded}
                        aria-label={tx("{0} package details for quote {1}", { "0": expanded ? "Hide" : "Show", "1": log.id })}
                        onClick={() => setExpandedLogIds((current) => {
                          const next = new Set(current);
                          if (next.has(log.id)) next.delete(log.id); else next.add(log.id);
                          return next;
                        })}
                      >
                        {packages.length} {packages.length === 1 ? tx("unit") : tx("units")}
                        {expanded ? <ChevronUp className="ml-1 h-3.5 w-3.5" /> : <ChevronDown className="ml-1 h-3.5 w-3.5" />}
                      </Button>
                    </TableCell>
                    <TableCell className="max-w-52 text-xs"><SavedDesignLink design={log.design} /></TableCell>
                    <TableCell className="text-xs">
                      {log.ok ? (
                        <span className="text-emerald-600 font-medium">${formatCents(log.amountCents)} {displayValue(log.carrier, "")}</span>
                      ) : (
                        <span className="text-destructive" title={textSnippet(log.error, 200, "")}>✗ {textSnippet(log.error, 40)}</span>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{displayValue(log.durationMs, "")}</TableCell>
                  </TableRow>
                  {expanded && <TableRow>
                    <TableCell colSpan={11} className="bg-muted/30 p-3">
                      <div className="space-y-2">
                        <p className="text-xs font-semibold">{tx("Exact handling units sent or prepared for this quote")}</p>
                        <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                          {packages.map((pkg, index) => (
                            <div key={`${log.id}-${displayValue(pkg?.kind, "unit")}-${displayValue(pkg?.index, String(index))}`} className="rounded-md border bg-background p-2 text-xs">
                              <div className="font-medium">{pkg?.kind === "pallet" ? tx("Pallet") : tx("Carton")} {displayValue(pkg?.index, String(index + 1))}{pkg?.label ? tx(" · {0}", { "0": displayValue(pkg.label, "") }) : ""}</div>
                              <div className="mt-1 font-mono">{displayValue(pkg?.lengthIn)}{tx("″ L ×")} {displayValue(pkg?.widthIn)}{tx("″ W ×")} {displayValue(pkg?.heightIn)}{tx("″ H ·")} {displayValue(pkg?.weightLbs)} {tx("lb")}</div>
                              {pkg?.contentsWeightLbs != null && <div className="text-muted-foreground">{tx("Contents:")} {displayValue(pkg.contentsWeightLbs)} {tx("lb")}{pkg.contentsCubicFt != null ? tx(" · {0} ft³", { "0": displayValue(pkg.contentsCubicFt) }) : ""}</div>}
                              {pkg?.reason && <div className="mt-1 text-muted-foreground">{displayValue(pkg.reason, "")}</div>}
                            </div>
                          ))}
                        </div>
                      </div>
                    </TableCell>
                  </TableRow>}
                </Fragment>;
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
