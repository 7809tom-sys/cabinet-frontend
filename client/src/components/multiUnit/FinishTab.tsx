import { useMemo, useState } from "react";
import { Check, Palette, Save, ShieldCheck, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { multiUnitApi } from "@/lib/multiUnitApi";
import { doorStyleOptionName } from "@/lib/multiUnitUi";
import { finishStandardLabel, type MultiUnitProductRef } from "@shared/multiUnitBuilder";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { OptionPickerDialog, type PickerOption } from "@/components/multiUnit/OptionPickerDialog";
import { HardwareOptionSelect, SurfaceOptionSelect, type SurfaceSelection } from "@/components/multiUnit/ProductSelects";

type FinishCode = "paint" | "stain";

function prettyColorCode(code: string | null | undefined): string {
  const raw = String(code ?? "").trim();
  const match = raw.match(/^SW\s*(\d+)$/i);
  return match ? `SW ${match[1]}` : raw;
}

export function FinishTab({ data, refetch }: { data: any; refetch: () => Promise<unknown> }) {
  const { project, products, permissions } = data;
  const finishOptions = multiUnitApi.finishOptions.useQuery(undefined, { staleTime: Infinity });
  const doorStylesQuery = (trpc as any).doorStyles.list.useQuery();
  const [finishType, setFinishType] = useState<FinishCode>(project.finishType);
  const [colorCode, setColorCode] = useState<string | null>(project.finishColorCode ?? null);
  const [styleId, setStyleId] = useState<number | null>(project.doorStyleId ?? null);
  const [woodSpecies, setWoodSpecies] = useState(project.woodSpecies ?? "");
  const [cabinetAssembly, setCabinetAssembly] = useState(project.cabinetAssembly);
  const [countertop, setCountertop] = useState<SurfaceSelection | null>(products.countertop);
  const [backsplash, setBacksplash] = useState<SurfaceSelection | null>(products.backsplash);
  const [sink, setSink] = useState<SurfaceSelection | null>(products.sink);
  const [faucet, setFaucet] = useState<SurfaceSelection | null>(products.faucet);
  const [flooring, setFlooring] = useState<SurfaceSelection | null>(products.flooring);
  const [hardwarePull, setHardwarePull] = useState<MultiUnitProductRef | null>(products.hardwarePull);
  const [hardwareKnob, setHardwareKnob] = useState<MultiUnitProductRef | null>(products.hardwareKnob);
  const [colorOpen, setColorOpen] = useState(false);
  const [styleOpen, setStyleOpen] = useState(false);

  const save = multiUnitApi.saveProjectSettings.useMutation({
    onSuccess: async (result: { clearedBatchOverrides?: number }) => {
      toast.success("Project finish saved");
      if ((result?.clearedBatchOverrides ?? 0) > 0) {
        toast.warning(`${result.clearedBatchOverrides} batch finish override${result.clearedBatchOverrides === 1 ? " was" : "s were"} cleared because the paint/stain standard changed.`);
      }
      await refetch();
    },
    onError: (error: { message?: string }) => toast.error(error.message || "Could not save the finish."),
  });

  const colors = (finishOptions.data?.[finishType]?.colors ?? []) as Array<{ code: string; name: string; hex: string }>;
  const colorOptions: PickerOption[] = useMemo(() => colors.map((color) => ({
    value: color.code,
    label: color.name,
    sublabel: prettyColorCode(color.code),
    code: color.code,
    hex: color.hex,
  })), [colors]);
  const selectedColor = colors.find((color) => color.code === colorCode) ?? (colorCode ? {
    code: colorCode,
    name: project.finishColorName ?? colorCode,
    hex: project.finishColorHex ?? "#d6d3d1",
  } : null);
  const styles = (doorStylesQuery.data ?? []) as Array<Record<string, unknown>>;
  const styleOptions: PickerOption[] = useMemo(() => styles.map((style) => ({
    value: String(style.id),
    label: doorStyleOptionName(style),
    sublabel: [style.doorStyle, style.styleCode, style.color].filter(Boolean).join(" · "),
  })), [styles]);
  const selectedStyleName = styleId != null
    ? styles.find((style) => Number(style.id) === styleId)
      ? doorStyleOptionName(styles.find((style) => Number(style.id) === styleId))
      : project.doorStyleName ?? `Door style #${styleId}`
    : "Not chosen yet";
  const locked = !permissions.canEditFinishes;

  const chooseFinishType = (next: FinishCode) => {
    if (next === finishType) return;
    setFinishType(next);
    setColorCode(null);
  };
  const submit = () => {
    save.mutate({
      projectId: project.id,
      finishType,
      finishColorCode: colorCode ?? null,
      woodSpecies: woodSpecies.trim() || null,
      doorStyleId: styleId,
      cabinetAssembly,
      countertopProduct: countertop,
      backsplashProduct: backsplash,
      sinkProduct: sink,
      faucetProduct: faucet,
      flooringProduct: flooring,
      hardwarePull,
      hardwareKnob,
    });
  };

  return (
    <div className="space-y-6">
      <Card className="overflow-hidden border-stone-200 bg-white">
        <div className="h-1.5 w-full bg-gradient-to-r from-[#142033] via-[#d8ab52] to-[#f6e7c4]" />
        <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <Palette className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-semibold text-stone-900">One project finish, with room for exceptions</h2>
              <p className="mt-1 max-w-3xl text-sm leading-6 text-stone-600">
                Choose once for the whole project. If some units use another color or door style, add a finish batch later
                and assign those units there. Paint uses the Sherwin-Williams color standard; stain uses Minwax.
              </p>
            </div>
          </div>
          <Badge variant="outline" className="shrink-0 border-amber-200 bg-amber-50/60 text-amber-900">
            <ShieldCheck className="mr-1.5 h-3.5 w-3.5" /> Builder view · no prices
          </Badge>
        </CardContent>
      </Card>

      {locked && (
        <div className="rounded-xl border border-stone-200 bg-stone-100/70 px-4 py-3 text-sm text-stone-700">
          Finish and door style choices are locked while the sample is in production, shipped, approved or released.
          A rejected sample returns the project to this step.
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
        <Card className="border-stone-200 bg-white">
          <CardHeader>
            <CardTitle className="font-serif text-xl">Cabinet finish and door style</CardTitle>
            <CardDescription>These choices carry no unit count. Units belong to floor plans.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div>
              <Label className="mb-2 block">Finish type</Label>
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-stone-100 p-1">
                {(["paint", "stain"] as FinishCode[]).map((type) => (
                  <button
                    key={type}
                    type="button"
                    disabled={locked}
                    onClick={() => chooseFinishType(type)}
                    className={`rounded-lg px-3 py-2 text-sm font-medium transition-all ${
                      finishType === type ? "bg-white text-stone-900 shadow-sm" : "text-stone-600 hover:text-stone-900"
                    }`}
                  >
                    {type === "paint" ? "Paint" : "Stain"}
                    <span className="ml-1.5 text-xs font-normal text-stone-500">{finishStandardLabel(type)}</span>
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs leading-5 text-stone-500">
                {finishType === "paint"
                  ? "Pick a Sherwin-Williams color name or number. Every factory finish is mapped to the nearest published color."
                  : "Pick a Minwax stain color. Every factory stain is mapped to the nearest Minwax color."}
              </p>
            </div>

            <div className="grid gap-2">
              <Label>Project color</Label>
              <button
                type="button"
                disabled={locked || finishOptions.isLoading}
                onClick={() => setColorOpen(true)}
                className="flex w-full items-center justify-between gap-3 rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-left transition-colors hover:border-amber-300 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span
                    className="h-9 w-9 shrink-0 rounded-md border border-black/10 shadow-inner"
                    style={{ backgroundColor: selectedColor?.hex ?? "#f5f5f4" }}
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-stone-900">
                      {selectedColor ? `${prettyColorCode(selectedColor.code)} · ${selectedColor.name}` : finishOptions.isLoading ? "Loading colors…" : "Choose a color"}
                    </span>
                    <span className="block text-xs text-stone-500">{finishStandardLabel(finishType)} color standard</span>
                  </span>
                </span>
                <span className="shrink-0 text-xs font-medium text-amber-700">Change</span>
              </button>
              {finishOptions.isError && (
                <p className="text-xs text-red-700">Could not load the finish standard. {finishOptions.error?.message}</p>
              )}
            </div>

            <div className="grid gap-2">
              <Label>Door style</Label>
              <button
                type="button"
                disabled={locked || doorStylesQuery.isLoading}
                onClick={() => setStyleOpen(true)}
                className="flex w-full items-center justify-between gap-3 rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-left transition-colors hover:border-amber-300 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-stone-900">{selectedStyleName}</span>
                  <span className="block text-xs text-stone-500">
                    {styles.length > 0 ? `All ${styles.length} active catalog styles are available` : doorStylesQuery.isLoading ? "Loading catalog…" : "Open the catalog list"}
                  </span>
                </span>
                <span className="shrink-0 text-xs font-medium text-amber-700">Choose</span>
              </button>
              <p className="text-xs text-stone-500">
                Every door style in the Old Guys Cabinetry catalog — slab, shaker, skinny shaker, raised panel, inset and all the rest. There is no four-style limit.
              </p>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="mu-wood-species">Wood species</Label>
              <Input
                id="mu-wood-species"
                value={woodSpecies}
                disabled={locked}
                onChange={(event) => setWoodSpecies(event.target.value)}
                placeholder="e.g. Maple · Birch · Oak"
              />
            </div>
          </CardContent>
        </Card>

        <Card className="border-stone-200 bg-white">
          <CardHeader>
            <CardTitle className="font-serif text-xl">Countertop, fixtures and hardware</CardTitle>
            <CardDescription>
              Picked from what the Designer already offers. Each family quotes through its own supplier.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-2">
              <Label htmlFor="mu-countertop">Quartz countertop color</Label>
              <SurfaceOptionSelect id="mu-countertop" role="countertop" value={countertop} onChange={setCountertop} ariaLabel="Quartz countertop color" />
              <p className="text-xs text-stone-500">Counts as whole slabs across every floor plan. Sent as its own quote to the connected fabricator; not billed with the cabinets.</p>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="mu-backsplash">Backsplash <span className="font-normal text-stone-500">(optional)</span></Label>
              <SurfaceOptionSelect id="mu-backsplash" role="backsplash" value={backsplash} onChange={setBacksplash} ariaLabel="Backsplash" />
              <p className="text-xs text-stone-500">Leave unselected and no backsplash is added.</p>
            </div>
            <Separator />
            <div className="grid gap-2">
              <Label htmlFor="mu-sink">Kitchen sink</Label>
              <SurfaceOptionSelect id="mu-sink" role="sink" value={sink} onChange={setSink} ariaLabel="Kitchen sink" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="mu-faucet">Kitchen faucet</Label>
              <SurfaceOptionSelect id="mu-faucet" role="faucet" value={faucet} onChange={setFaucet} ariaLabel="Kitchen faucet" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="mu-flooring">Flooring <span className="font-normal text-stone-500">(optional)</span></Label>
              <SurfaceOptionSelect id="mu-flooring" role="flooring" value={flooring} onChange={setFlooring} ariaLabel="Flooring" />
              <p className="text-xs text-stone-500">Rolls up as square footage. Backsplash, sink, faucet and flooring form the separate Pelican container order.</p>
            </div>
            <Separator />
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="mu-hardware-pull">Cabinet pull</Label>
                <HardwareOptionSelect id="mu-hardware-pull" mode="pull" value={hardwarePull} onChange={setHardwarePull} ariaLabel="Cabinet pull" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="mu-hardware-knob">Cabinet knob</Label>
                <HardwareOptionSelect id="mu-hardware-knob" mode="knob" value={hardwareKnob} onChange={setHardwareKnob} ariaLabel="Cabinet knob" />
              </div>
            </div>
            <p className="text-xs leading-5 text-stone-500">
              Hardware rolls up into piece counts from each floor plan. It does not ship with the cabinets and is quoted separately by the hardware supplier.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="border-stone-200 bg-white">
        <CardHeader className="pb-4">
          <CardTitle className="font-serif text-xl">Cabinet construction</CardTitle>
          <CardDescription>Container counts change with assembly. Factories and shippers confirm the real number.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="grid w-full max-w-md gap-2">
            <Label>How the cabinets ship</Label>
            <Select value={cabinetAssembly} onValueChange={setCabinetAssembly} disabled={locked}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="flat_packed">Flat-packed RTA cabinets</SelectItem>
                <SelectItem value="assembled">Assembled cabinets</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs leading-5 text-stone-500">
              {cabinetAssembly === "flat_packed"
                ? "Working estimate: about 700 flat-packed RTA cabinets per container."
                : "Assembled cabinets fit fewer per container. The count appears only after a factory supplies its assembled-cabinet capacity."}
            </p>
          </div>
          <Button onClick={submit} disabled={locked || save.isPending} size="lg">
            {save.isPending ? <Sparkles className="mr-2 h-4 w-4 animate-pulse" /> : <Save className="mr-2 h-4 w-4" />}
            {save.isPending ? "Saving…" : "Save project finish"}
          </Button>
        </CardContent>
      </Card>

      <OptionPickerDialog
        open={colorOpen}
        onOpenChange={setColorOpen}
        title={`${finishStandardLabel(finishType)} ${finishType === "paint" ? "paint" : "stain"} color`}
        description={finishType === "paint"
          ? "The published Sherwin-Williams color list. Search by name or SW number."
          : "The Minwax stain colors. Search by name or code."}
        options={colorOptions}
        value={colorCode}
        onSelect={(value) => setColorCode(value)}
      />
      <OptionPickerDialog
        open={styleOpen}
        onOpenChange={setStyleOpen}
        title="Door style"
        description="Every active style in the Old Guys Cabinetry catalog. Search by name, profile or code."
        options={styleOptions}
        value={styleId != null ? String(styleId) : null}
        onSelect={(value) => setStyleId(Number(value))}
        emptyText="No door style matches that search."
      />
    </div>
  );
}
