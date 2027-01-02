import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import {
  ArrowLeft, Building2, Percent, Plus, Settings2, Trash2, Wrench,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";
import { multiUnitApi } from "@/lib/multiUnitApi";
import {
  MULTI_UNIT_PARTNER_TYPES, type MultiUnitPartnerType,
} from "@shared/multiUnitBuilder";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { useAdminCopy } from "@/hooks/useAdminCopy";


const PARTNER_TYPE_LABEL: Record<string, string> = {
  factory: "Cabinet factory",
  countertop_fabricator: "Countertop fabricator",
  hardware_supplier: "Hardware supplier",
  pelican: "Pelican",
  other: "Other",
};

type PartnerDraft = {
  id?: number;
  name: string;
  partnerType: MultiUnitPartnerType;
  contactEmail: string;
  contactName: string;
  phone: string;
  country: string;
  isActive: boolean;
  isLiveForQuotes: boolean;
  commissionPercent: string;
  minimumContainerLoads: string;
  flatPack: string;
  assembled: string;
  notes: string;
};

const EMPTY_PARTNER: PartnerDraft = {
  name: "",
  partnerType: "factory",
  contactEmail: "",
  contactName: "",
  phone: "",
  country: "",
  isActive: true,
  isLiveForQuotes: false,
  commissionPercent: "",
  minimumContainerLoads: "1",
  flatPack: "700",
  assembled: "",
  notes: "",
};

export default function MultiUnitAdmin() {
  const { tx } = useAdminCopy();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const query = multiUnitApi.adminListPartners.useQuery(undefined, { enabled: isAdmin, retry: false });
  const finishOptions = multiUnitApi.finishOptions.useQuery(undefined, { enabled: isAdmin, staleTime: Infinity });
  const data = query.data as any;
  const [partnerDialog, setPartnerDialog] = useState<PartnerDraft | null>(null);
  const [mappingPartnerId, setMappingPartnerId] = useState<string>("");
  const [skuCode, setSkuCode] = useState("");
  const [factorySku, setFactorySku] = useState("");
  const [skuDescription, setSkuDescription] = useState("");
  const [finishType, setFinishType] = useState<"paint" | "stain">("paint");
  const [finishColorCode, setFinishColorCode] = useState("");
  const [finishDoorStyleId, setFinishDoorStyleId] = useState("");
  const [factoryFinishCode, setFactoryFinishCode] = useState("");
  const [factoryFinishName, setFactoryFinishName] = useState("");
  const [finishApproval, setFinishApproval] = useState("draft");
  const [styleDoorStyleId, setStyleDoorStyleId] = useState("");
  const [factoryDoorStyleCode, setFactoryDoorStyleCode] = useState("");
  const [factoryDoorStyleName, setFactoryDoorStyleName] = useState("");
  const [styleApproval, setStyleApproval] = useState("draft");
  const refetch = query.refetch;
  const upsertPartner = multiUnitApi.adminUpsertPartner.useMutation({
    onSuccess: async () => {
      toast.success(tx("Partner saved"));
      setPartnerDialog(null);
      await refetch();
    },
    onError: (error: { message?: string }) => toast.error(error.message || "Could not save the partner."),
  });
  const upsertSku = multiUnitApi.adminUpsertFactorySku.useMutation({
    onSuccess: async () => {
      toast.success(tx("Factory SKU mapping saved"));
      setSkuCode("");
      setFactorySku("");
      setSkuDescription("");
      await refetch();
    },
    onError: (error: { message?: string }) => toast.error(error.message || "Could not save the SKU mapping."),
  });
  const upsertFinish = multiUnitApi.adminUpsertFactoryFinish.useMutation({
    onSuccess: async () => {
      toast.success(tx("Factory finish mapping saved"));
      setFinishColorCode("");
      setFinishDoorStyleId("");
      setFactoryFinishCode("");
      setFactoryFinishName("");
      await refetch();
    },
    onError: (error: { message?: string }) => toast.error(error.message || "Could not save the finish mapping."),
  });
  const upsertStyle = multiUnitApi.adminUpsertFactoryDoorStyle.useMutation({
    onSuccess: async () => {
      toast.success(tx("Factory door-style mapping saved"));
      setStyleDoorStyleId("");
      setFactoryDoorStyleCode("");
      setFactoryDoorStyleName("");
      await refetch();
    },
    onError: (error: { message?: string }) => toast.error(error.message || "Could not save the door-style mapping."),
  });
  const deleteSku = multiUnitApi.adminDeleteFactorySku.useMutation({ onSuccess: async () => { toast.success(tx("SKU mapping removed")); await refetch(); } });
  const deleteFinish = multiUnitApi.adminDeleteFactoryFinish.useMutation({ onSuccess: async () => { toast.success(tx("Finish mapping removed")); await refetch(); } });
  const deleteStyle = multiUnitApi.adminDeleteFactoryDoorStyle.useMutation({ onSuccess: async () => { toast.success(tx("Door-style mapping removed")); await refetch(); } });
  const partners = (data?.partners ?? []) as any[];
  const factoryPartners = partners.filter((partner) => partner.partnerType === "factory");
  const styles = (data?.doorStyles ?? []) as Array<{ id: number; name: string }>;
  const selectedPartnerId = Number(mappingPartnerId);
  const selectedPartner = factoryPartners.find((partner) => partner.id === selectedPartnerId) ?? null;
  const skuMaps = ((data?.skuMaps ?? []) as any[]).filter((row) => row.partnerId === selectedPartnerId);
  const finishMaps = ((data?.finishMaps ?? []) as any[]).filter((row) => row.partnerId === selectedPartnerId);
  const styleMaps = ((data?.doorStyleMaps ?? []) as any[]).filter((row) => row.partnerId === selectedPartnerId);
  const colors = (finishOptions.data?.[finishType]?.colors ?? []) as Array<{ code: string; name: string }>;
  useEffect(() => {
    if (!mappingPartnerId && factoryPartners[0]) setMappingPartnerId(String(factoryPartners[0].id));
  }, [factoryPartners, mappingPartnerId]);
  const styleName = (id: number | null | undefined) => styles.find((style) => style.id === id)?.name ?? (id != null ? `Door style #${id}` : "Any door style");
  const openPartner = (partner?: any) => {
    if (!partner) {
      setPartnerDialog({ ...EMPTY_PARTNER });
      return;
    }
    setPartnerDialog({
      id: partner.id,
      name: partner.name ?? "",
      partnerType: partner.partnerType ?? "factory",
      contactEmail: partner.contactEmail ?? "",
      contactName: partner.contactName ?? "",
      phone: partner.phone ?? "",
      country: partner.country ?? "",
      isActive: Boolean(partner.isActive),
      isLiveForQuotes: Boolean(partner.isLiveForQuotes),
      commissionPercent: partner.commissionRateBps != null ? String(Number(partner.commissionRateBps) / 100) : "",
      minimumContainerLoads: String(partner.minimumContainerLoads ?? 1),
      flatPack: partner.flatPackCabinetsPerContainer != null ? String(partner.flatPackCabinetsPerContainer) : "",
      assembled: partner.assembledCabinetsPerContainer != null ? String(partner.assembledCabinetsPerContainer) : "",
      notes: partner.notes ?? "",
    });
  };
  const savePartner = () => {
    if (!partnerDialog) return;
    if (partnerDialog.name.trim().length < 2) {
      toast.error(tx("Enter the partner name."));
      return;
    }
    const percent = partnerDialog.commissionPercent.trim() === "" ? null : Number(partnerDialog.commissionPercent);
    if (percent != null && (!Number.isFinite(percent) || percent < 0 || percent > 100)) {
      toast.error(tx("Commission must be between 0 and 100 percent, or blank when not negotiated."));
      return;
    }
    upsertPartner.mutate({
      id: partnerDialog.id,
      name: partnerDialog.name.trim(),
      partnerType: partnerDialog.partnerType,
      contactName: partnerDialog.contactName.trim() || null,
      contactEmail: partnerDialog.contactEmail.trim() || null,
      phone: partnerDialog.phone.trim() || null,
      country: partnerDialog.country.trim() || null,
      isActive: partnerDialog.isActive,
      isLiveForQuotes: partnerDialog.isLiveForQuotes,
      commissionRateBps: percent == null ? null : Math.round(percent * 100),
      minimumContainerLoads: Math.max(1, Number(partnerDialog.minimumContainerLoads) || 1),
      flatPackCabinetsPerContainer: partnerDialog.flatPack.trim() === "" ? null : Math.max(0, Number(partnerDialog.flatPack) || 0),
      assembledCabinetsPerContainer: partnerDialog.assembled.trim() === "" ? null : Math.max(0, Number(partnerDialog.assembled) || 0),
      notes: partnerDialog.notes.trim() || null,
    });
  };
  const addSku = () => {
    if (!selectedPartnerId || !skuCode.trim() || !factorySku.trim()) {
      toast.error(tx("Enter the platform cabinet code and the factory SKU."));
      return;
    }
    upsertSku.mutate({
      partnerId: selectedPartnerId,
      masterCode: skuCode.trim(),
      factorySku: factorySku.trim(),
      factoryDescription: skuDescription.trim() || null,
      isActive: true,
    });
  };
  const addFinish = () => {
    if (!selectedPartnerId || !finishColorCode.trim() || !factoryFinishName.trim()) {
      toast.error(tx("Enter a standard color and the factory's finish name."));
      return;
    }
    upsertFinish.mutate({
      partnerId: selectedPartnerId,
      finishType,
      finishColorCode: finishColorCode.trim(),
      doorStyleId: finishDoorStyleId ? Number(finishDoorStyleId) : null,
      factoryFinishCode: factoryFinishCode.trim() || null,
      factoryFinishName: factoryFinishName.trim(),
      approvalStatus: finishApproval as "draft" | "approved" | "rejected",
    });
  };
  const addStyle = () => {
    if (!selectedPartnerId || !styleDoorStyleId || !factoryDoorStyleName.trim()) {
      toast.error(tx("Choose the platform door style and enter the factory's name."));
      return;
    }
    upsertStyle.mutate({
      partnerId: selectedPartnerId,
      doorStyleId: Number(styleDoorStyleId),
      factoryDoorStyleCode: factoryDoorStyleCode.trim() || null,
      factoryDoorStyleName: factoryDoorStyleName.trim(),
      approvalStatus: styleApproval as "draft" | "approved" | "rejected",
    });
  };

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <Card><CardContent className="p-8 text-center">
          <Settings2 className="mx-auto h-8 w-8 text-stone-400" />
          <h1 className="mt-3 font-serif text-2xl text-stone-900">{tx("Admin only")}</h1>
          <p className="mt-2 text-sm text-stone-600">{tx("Partner, live-flag and commission settings are for Old Guys Cabinetry staff.")}</p>
          <Button asChild variant="outline" className="mt-5"><Link href="/multi-unit-builder">{tx("Back to Multi-Unit Builder")}</Link></Button>
        </CardContent></Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50">
      <div className="border-b border-stone-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
          <Link href="/multi-unit-builder" className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-500 hover:text-stone-900">
            <ArrowLeft className="h-4 w-4" /> {tx("Multi-Unit Builder")}
          </Link>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-amber-700">{tx("Internal settings")}</p>
              <h1 className="mt-1 font-serif text-3xl text-stone-900">{tx("Partners, mappings and commission")}</h1>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-stone-600">
                {tx("Open decisions stay as settings here: which factories are live, each partner's negotiated commission rate,\n                each factory's container capacity, and how that factory's SKUs, door styles and finishes map to the platform standards.\n                Builders never see this page or any commission rate.")}
              </p>
            </div>
            <Button onClick={() => openPartner()}><Plus className="mr-2 h-4 w-4" /> {tx("Add partner")}</Button>
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {query.isLoading ? (
          <div className="space-y-3"><Skeleton className="h-24 rounded-2xl" /><Skeleton className="h-24 rounded-2xl" /><Skeleton className="h-24 rounded-2xl" /></div>
        ) : query.isError ? (
          <Card className="border-red-200 bg-red-50"><CardContent className="p-6 text-sm text-red-800">{query.error?.message ?? tx("Could not load partner settings.")}</CardContent></Card>
        ) : (
          <>
            <section>
              <h2 className="font-serif text-2xl text-stone-900">{tx("Partners")}</h2>
              <div className="mt-3 grid gap-3">
                {partners.map((partner) => (
                  <Card key={partner.id} className="border-stone-200 bg-white">
                    <CardContent className="flex flex-col gap-4 p-4 lg:flex-row lg:items-center lg:justify-between">
                      <div className="flex min-w-0 items-start gap-3">
                        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${partner.partnerType === "factory" ? "bg-amber-50 text-amber-700" : "bg-stone-100 text-stone-600"}`}>
                          {partner.partnerType === "factory" ? <Building2 className="h-5 w-5" /> : partner.partnerType === "hardware_supplier" ? <Wrench className="h-5 w-5" /> : <Percent className="h-5 w-5" />}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold text-stone-900">{partner.name}</p>
                            <Badge variant="outline" className="border-stone-200 bg-stone-50 text-stone-600">{PARTNER_TYPE_LABEL[partner.partnerType] ?? partner.partnerType}</Badge>
                            {partner.isActive ? <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">{tx("Active")}</Badge> : <Badge variant="outline" className="border-stone-200 bg-stone-100 text-stone-500">{tx("Inactive")}</Badge>}
                            {partner.isLiveForQuotes
                              ? <Badge variant="outline" className="border-sky-200 bg-sky-50 text-sky-700">{tx("Live for quotes")}</Badge>
                              : <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-800">{tx("Not live")}</Badge>}
                          </div>
                          <p className="mt-1 text-sm text-stone-600">
                            {partner.contactEmail || tx("No quote email")} {partner.country ? tx("· {0}", { "0": partner.country }) : ""}
                          </p>
                          <p className="mt-1 text-xs text-stone-500">
                            {tx("Commission:")} {partner.commissionRateBps != null ? tx("{0}% (internal)", { "0": (Number(partner.commissionRateBps) / 100).toFixed(2) }) : tx("not negotiated")}
                            {partner.partnerType === "factory" ? tx(" · minimum {0} container load{1} · flat pack {2} · assembled {3}", { "0": partner.minimumContainerLoads, "1": partner.minimumContainerLoads === 1 ? "" : "s", "2": partner.flatPackCabinetsPerContainer ?? "—", "3": partner.assembledCabinetsPerContainer ?? "not set" }) : ""}
                          </p>
                        </div>
                      </div>
                      <Button variant="outline" size="sm" onClick={() => openPartner(partner)}>{tx("Edit settings")}</Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </section>

            <section>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h2 className="font-serif text-2xl text-stone-900">{tx("Factory mappings")}</h2>
                  <p className="mt-1 max-w-3xl text-sm leading-6 text-stone-600">
                    {tx("The master cabinet code never changes for the builder. It is converted to the factory's own SKU only on that factory's exported build list and quote request.\n                    Only approved finish and door-style matches are sent.")}
                  </p>
                </div>
                <div className="w-full sm:w-64">
                  <Select value={mappingPartnerId} onValueChange={setMappingPartnerId}>
                    <SelectTrigger><SelectValue placeholder={tx("Choose factory")} /></SelectTrigger>
                    <SelectContent>
                      {factoryPartners.map((partner) => (
                        <SelectItem key={partner.id} value={String(partner.id)}>{partner.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              {!selectedPartner ? (
                <p className="mt-3 rounded-xl border border-dashed border-stone-300 bg-white p-6 text-sm text-stone-500">{tx("Add a cabinet factory first.")}</p>
              ) : (
                <div className="mt-3 grid gap-6 xl:grid-cols-2">
                  <Card className="border-stone-200 bg-white">
                    <CardHeader><CardTitle className="font-serif text-xl">{tx("Factory SKUs")}</CardTitle><CardDescription>{tx("Master cabinet code →")} {selectedPartner.name} {tx("SKU.")}</CardDescription></CardHeader>
                    <CardContent className="space-y-3">
                      <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                        <Input value={skuCode} onChange={(event) => setSkuCode(event.target.value)} placeholder={tx("Master code, e.g. B-24")} aria-label={tx("Master cabinet code")} />
                        <Input value={factorySku} onChange={(event) => setFactorySku(event.target.value)} placeholder={tx("Factory SKU")} aria-label={tx("Factory SKU")} />
                        <Button onClick={addSku} disabled={upsertSku.isPending}><Plus className="mr-1.5 h-4 w-4" /> {tx("Save")}</Button>
                      </div>
                      <Input value={skuDescription} onChange={(event) => setSkuDescription(event.target.value)} placeholder={tx("Optional factory description")} aria-label={tx("Factory description")} />
                      <div className="space-y-1">
                        {skuMaps.map((row) => (
                          <div key={row.id} className="flex items-center justify-between gap-2 rounded-lg border border-stone-100 px-3 py-2 text-sm">
                            <span className="font-mono text-xs font-semibold text-stone-900">{row.masterCode}</span>
                            <span className="text-stone-300">→</span>
                            <span className="min-w-0 flex-1 truncate font-mono text-xs text-stone-700">{row.factorySku}</span>
                            <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0 text-stone-400 hover:text-red-700" onClick={() => deleteSku.mutate({ id: row.id })} aria-label={tx("Delete SKU mapping")}><Trash2 className="h-3.5 w-3.5" /></Button>
                          </div>
                        ))}
                        {skuMaps.length === 0 && <p className="text-sm text-stone-500">{tx("No SKU mappings yet.")}</p>}
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="border-stone-200 bg-white">
                    <CardHeader><CardTitle className="font-serif text-xl">{tx("Factory finishes")}</CardTitle><CardDescription>{tx("Sherwin-Williams paint / Minwax stain →")} {selectedPartner.name} {tx("real finish name.")}</CardDescription></CardHeader>
                    <CardContent className="space-y-3">
                      <div className="grid gap-2 sm:grid-cols-2">
                        <Select value={finishType} onValueChange={(value) => { setFinishType(value as "paint" | "stain"); setFinishColorCode(""); }}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="paint">{tx("Sherwin-Williams paint")}</SelectItem>
                            <SelectItem value="stain">{tx("Minwax stain")}</SelectItem>
                          </SelectContent>
                        </Select>
                        <Select value={finishDoorStyleId || "any"} onValueChange={(value) => setFinishDoorStyleId(value === "any" ? "" : value)}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="any">{tx("Any door style")}</SelectItem>
                            {styles.map((style) => <SelectItem key={style.id} value={String(style.id)}>{style.name}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                      <Input
                        list="mu-finish-colors"
                        value={finishColorCode}
                        onChange={(event) => setFinishColorCode(event.target.value)}
                        placeholder={finishType === "paint" ? tx("Sherwin-Williams code, e.g. SW7006") : tx("Minwax code, e.g. MW211")}
                        aria-label={tx("Standard finish color")}
                      />
                      <datalist id="mu-finish-colors">
                        {colors.map((color) => <option key={color.code} value={color.code}>{color.name}</option>)}
                      </datalist>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <Input value={factoryFinishName} onChange={(event) => setFactoryFinishName(event.target.value)} placeholder={tx("Factory finish name")} aria-label={tx("Factory finish name")} />
                        <Input value={factoryFinishCode} onChange={(event) => setFactoryFinishCode(event.target.value)} placeholder={tx("Factory finish code")} aria-label={tx("Factory finish code")} />
                      </div>
                      <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
                        <Select value={finishApproval} onValueChange={setFinishApproval}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="draft">{tx("Draft — do not send")}</SelectItem>
                            <SelectItem value="approved">{tx("Approved — use in quote")}</SelectItem>
                            <SelectItem value="rejected">{tx("Rejected")}</SelectItem>
                          </SelectContent>
                        </Select>
                        <Button onClick={addFinish} disabled={upsertFinish.isPending}><Plus className="mr-1.5 h-4 w-4" /> {tx("Save mapping")}</Button>
                      </div>
                      <div className="space-y-1">
                        {finishMaps.map((row) => (
                          <div key={row.id} className="flex items-center justify-between gap-2 rounded-lg border border-stone-100 px-3 py-2 text-sm">
                            <div className="min-w-0">
                              <p className="font-mono text-xs font-semibold text-stone-900">{row.finishType} · {row.finishColorCode} {row.finishColorName ?? ""}</p>
                              <p className="text-xs text-stone-500">{styleName(row.doorStyleId)} → {row.factoryFinishName} <span className={row.approvalStatus === "approved" ? "text-emerald-700" : "text-amber-700"}>· {row.approvalStatus}</span></p>
                            </div>
                            <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0 text-stone-400 hover:text-red-700" onClick={() => deleteFinish.mutate({ id: row.id })} aria-label={tx("Delete finish mapping")}><Trash2 className="h-3.5 w-3.5" /></Button>
                          </div>
                        ))}
                        {finishMaps.length === 0 && <p className="text-sm text-stone-500">{tx("No finish mappings yet. Draft mappings are not sent until approved.")}</p>}
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="border-stone-200 bg-white xl:col-span-2">
                    <CardHeader><CardTitle className="font-serif text-xl">{tx("Factory door styles")}</CardTitle><CardDescription>{tx("The full Old Guys Cabinetry door style list mapped to")} {selectedPartner.name}{tx("'s own style names.")}</CardDescription></CardHeader>
                    <CardContent className="space-y-3">
                      <div className="grid gap-2 md:grid-cols-[1fr_1fr_1fr_auto]">
                        <Select value={styleDoorStyleId} onValueChange={setStyleDoorStyleId}>
                          <SelectTrigger><SelectValue placeholder={tx("Platform door style")} /></SelectTrigger>
                          <SelectContent>
                            {styles.map((style) => <SelectItem key={style.id} value={String(style.id)}>{style.name}</SelectItem>)}
                          </SelectContent>
                        </Select>
                        <Input value={factoryDoorStyleName} onChange={(event) => setFactoryDoorStyleName(event.target.value)} placeholder={tx("Factory door-style name")} aria-label={tx("Factory door-style name")} />
                        <Input value={factoryDoorStyleCode} onChange={(event) => setFactoryDoorStyleCode(event.target.value)} placeholder={tx("Factory style code (optional)")} aria-label={tx("Factory door-style code")} />
                        <Button onClick={addStyle} disabled={upsertStyle.isPending}><Plus className="mr-1.5 h-4 w-4" /> {tx("Save")}</Button>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Select value={styleApproval} onValueChange={setStyleApproval}>
                          <SelectTrigger className="w-64"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="draft">{tx("Draft — do not send")}</SelectItem>
                            <SelectItem value="approved">{tx("Approved — use in quote")}</SelectItem>
                            <SelectItem value="rejected">{tx("Rejected")}</SelectItem>
                          </SelectContent>
                        </Select>
                        <p className="text-xs text-stone-500">{tx("Builder picks any active door style in the catalog. There is no four-style limit.")}</p>
                      </div>
                      <div className="grid gap-2 md:grid-cols-2">
                        {styleMaps.map((row) => (
                          <div key={row.id} className="flex items-center justify-between gap-2 rounded-lg border border-stone-100 px-3 py-2 text-sm">
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-stone-900">{styleName(row.doorStyleId)}</p>
                              <p className="truncate text-xs text-stone-500">{row.factoryDoorStyleName}{row.factoryDoorStyleCode ? tx(" · {0}", { "0": row.factoryDoorStyleCode }) : ""} <span className={row.approvalStatus === "approved" ? "text-emerald-700" : "text-amber-700"}>· {row.approvalStatus}</span></p>
                            </div>
                            <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0 text-stone-400 hover:text-red-700" onClick={() => deleteStyle.mutate({ id: row.id })} aria-label={tx("Delete door-style mapping")}><Trash2 className="h-3.5 w-3.5" /></Button>
                          </div>
                        ))}
                        {styleMaps.length === 0 && <p className="text-sm text-stone-500">{tx("No door-style mappings yet.")}</p>}
                      </div>
                    </CardContent>
                  </Card>
                </div>
              )}
            </section>
          </>
        )}
      </main>

      <Dialog open={partnerDialog != null} onOpenChange={(open) => { if (!open) setPartnerDialog(null); }}>
        <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">{partnerDialog?.id ? tx("Partner settings") : tx("Add partner")}</DialogTitle>
            <DialogDescription>{tx("Live quote status, container capacities and commission are internal settings. The builder never sees the commission rate.")}</DialogDescription>
          </DialogHeader>
          {partnerDialog && (
            <div className="grid gap-4 py-2">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="mu-partner-name">{tx("Partner name")}</Label>
                  <Input id="mu-partner-name" value={partnerDialog.name} onChange={(event) => setPartnerDialog({ ...partnerDialog, name: event.target.value })} />
                </div>
                <div className="grid gap-2">
                  <Label>{tx("Partner type")}</Label>
                  <Select value={partnerDialog.partnerType} onValueChange={(value) => setPartnerDialog({ ...partnerDialog, partnerType: value as MultiUnitPartnerType })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {MULTI_UNIT_PARTNER_TYPES.map((type) => <SelectItem key={type} value={type}>{PARTNER_TYPE_LABEL[type] ?? type}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2"><Label htmlFor="mu-partner-email">{tx("Quote email")}</Label><Input id="mu-partner-email" type="email" value={partnerDialog.contactEmail} onChange={(event) => setPartnerDialog({ ...partnerDialog, contactEmail: event.target.value })} /></div>
                <div className="grid gap-2"><Label htmlFor="mu-partner-country">{tx("Country")}</Label><Input id="mu-partner-country" value={partnerDialog.country} onChange={(event) => setPartnerDialog({ ...partnerDialog, country: event.target.value })} /></div>
                <div className="grid gap-2"><Label htmlFor="mu-partner-contact">{tx("Contact name")}</Label><Input id="mu-partner-contact" value={partnerDialog.contactName} onChange={(event) => setPartnerDialog({ ...partnerDialog, contactName: event.target.value })} /></div>
                <div className="grid gap-2"><Label htmlFor="mu-partner-phone">{tx("Phone")}</Label><Input id="mu-partner-phone" value={partnerDialog.phone} onChange={(event) => setPartnerDialog({ ...partnerDialog, phone: event.target.value })} /></div>
              </div>
              <div className="flex flex-wrap gap-5">
                <label className="inline-flex items-center gap-2 text-sm text-stone-700">
                  <input type="checkbox" checked={partnerDialog.isActive} onChange={(event) => setPartnerDialog({ ...partnerDialog, isActive: event.target.checked })} className="h-4 w-4 accent-amber-600" />
                  {tx("Active")}
                </label>
                <label className="inline-flex items-center gap-2 text-sm text-stone-700">
                  <input type="checkbox" checked={partnerDialog.isLiveForQuotes} onChange={(event) => setPartnerDialog({ ...partnerDialog, isLiveForQuotes: event.target.checked })} className="h-4 w-4 accent-amber-600" />
                  {tx("Live for quote requests")}
                </label>
              </div>
              <div className="grid gap-4 rounded-xl border border-amber-200 bg-amber-50/50 p-4 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="mu-commission">{tx("Commission rate")} <span className="font-normal text-stone-500">{tx("(internal)")}</span></Label>
                  <div className="relative">
                    <Input id="mu-commission" type="number" step="0.01" min="0" max="100" value={partnerDialog.commissionPercent} onChange={(event) => setPartnerDialog({ ...partnerDialog, commissionPercent: event.target.value })} placeholder={tx("Not negotiated")} />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-stone-400">%</span>
                  </div>
                  <p className="text-xs leading-5 text-stone-500">{tx("Leave blank until the rate is negotiated. Tom's current thinking is 3–4%, but this stays a per-partner setting.")}</p>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="mu-min-containers">{tx("Minimum container loads")}</Label>
                  <Input id="mu-min-containers" type="number" min={1} value={partnerDialog.minimumContainerLoads} onChange={(event) => setPartnerDialog({ ...partnerDialog, minimumContainerLoads: event.target.value })} />
                  <p className="text-xs leading-5 text-stone-500">{tx("Orders below this load are not sent to this partner.")}</p>
                </div>
                {partnerDialog.partnerType === "factory" && (
                  <>
                    <div className="grid gap-2"><Label htmlFor="mu-flatpack">{tx("Flat-packed cabinets / container")}</Label><Input id="mu-flatpack" type="number" min={0} value={partnerDialog.flatPack} onChange={(event) => setPartnerDialog({ ...partnerDialog, flatPack: event.target.value })} placeholder="700" /></div>
                    <div className="grid gap-2"><Label htmlFor="mu-assembled">{tx("Assembled cabinets / container")}</Label><Input id="mu-assembled" type="number" min={0} value={partnerDialog.assembled} onChange={(event) => setPartnerDialog({ ...partnerDialog, assembled: event.target.value })} placeholder={tx("Factory supplies this")} /></div>
                  </>
                )}
              </div>
              <div className="grid gap-2"><Label htmlFor="mu-partner-notes">{tx("Internal notes")}</Label><Textarea id="mu-partner-notes" value={partnerDialog.notes} onChange={(event) => setPartnerDialog({ ...partnerDialog, notes: event.target.value })} rows={2} /></div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setPartnerDialog(null)}>{tx("Cancel")}</Button>
            <Button onClick={savePartner} disabled={upsertPartner.isPending}>{upsertPartner.isPending ? tx("Saving…") : tx("Save partner")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

