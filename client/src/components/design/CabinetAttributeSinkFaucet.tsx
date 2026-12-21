import { useMemo, useState } from "react";
import { Droplets } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatPrice } from "@/lib/pelican";
import { formatSinkPickerMeasurement } from "@/lib/sinkPickerMeasurements";
import { verifiedPelicanSinkProfileForProduct } from "@/lib/pelicanFixtureProfiles";
import { catalogFaucetFinish, type AutoDesignFaucetProduct } from "@/lib/autoDesignFaucet";
import {
  attributeCabinetWidthIn,
  cabinetCanHostAttributeSink,
  faucetsForCabinetAttributes,
  sinksForCabinetAttributes,
  type AttributeSinkCabinet,
} from "@/lib/attributeSinkFaucet";
import type { SinkBaseFaucetRow, SinkBaseSinkRow } from "@/lib/sinkBaseSelection";
import type { SinkFixture } from "@/lib/design";
import { useDesignerPricesHidden } from "@/lib/designerPriceVisibility";

const VISIBLE_SINKS = 6;
const VISIBLE_FAUCETS = 6;

export type CabinetAttributeSinkFaucetProps = {
  cabinet: AttributeSinkCabinet;
  roomType?: string | null;
  sinkProducts: readonly SinkBaseSinkRow[];
  faucetProducts: readonly SinkBaseFaucetRow[];
  currentSink: SinkFixture | null;
  loading?: boolean;
  onSelectSink: (productId: number) => void;
  onSelectFaucet: (productId: number) => void;
  onRemoveSink: () => void;
  onRemoveFaucet: () => void;
};

function sinkSizeLabel(row: SinkBaseSinkRow): string {
  const measured = formatSinkPickerMeasurement(row.pelicanCode ?? row.name);
  if (measured.primary !== "Size not listed") return measured.primary;
  const profile = verifiedPelicanSinkProfileForProduct(row);
  if (!profile) return "";
  return `${profile.exteriorWidthIn}" W`;
}

export function faucetTitleAndFinish(faucet: SinkBaseFaucetRow): { title: string; finish: string | null } {
  const finish = catalogFaucetFinish(faucet as AutoDesignFaucetProduct);
  const name = faucet.name.trim();
  if (!finish) return { title: name, finish: null };
  const stripped = name.replace(new RegExp(`\\s*[—–-]\\s*${finish.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`, "i"), "").trim();
  return { title: stripped || name, finish };
}

export function CabinetAttributeSinkFaucet({
  cabinet,
  roomType,
  sinkProducts,
  faucetProducts,
  currentSink,
  loading = false,
  onSelectSink,
  onSelectFaucet,
  onRemoveSink,
  onRemoveFaucet,
}: CabinetAttributeSinkFaucetProps) {
  const { t } = useLanguage();
  const hidePrices = useDesignerPricesHidden();
  const [showAllSinks, setShowAllSinks] = useState(false);
  const [showAllFaucets, setShowAllFaucets] = useState(false);
  const width = Math.round(attributeCabinetWidthIn(cabinet));
  const sinks = useMemo(
    () => sinksForCabinetAttributes(sinkProducts, cabinet, roomType),
    [sinkProducts, cabinet, roomType],
  );
  const faucets = useMemo(
    () => faucetsForCabinetAttributes(faucetProducts, cabinet, roomType),
    [faucetProducts, cabinet, roomType],
  );

  if (!cabinetCanHostAttributeSink(cabinet)) return null;

  const visibleSinks = showAllSinks ? sinks : sinks.slice(0, VISIBLE_SINKS);
  const visibleFaucets = showAllFaucets ? faucets : faucets.slice(0, VISIBLE_FAUCETS);
  const selectedSinkId = currentSink?.pelicanProductId ?? null;
  const selectedFaucetId = currentSink?.faucetRemoved ? null : (currentSink?.pelicanFaucetProductId ?? null);

  return (
    <section className="min-w-0 max-w-full space-y-2 overflow-x-hidden border-t border-border pt-3" data-testid="cabinet-attr-sink-faucet">
      <h4 className="flex min-w-0 items-center gap-2 text-sm font-semibold">
        <Droplets className="h-4 w-4 shrink-0 text-muted-foreground" />
        <span className="min-w-0 break-words">{t("dt_ca_sink_faucet")}</span>
      </h4>
      <p className="min-w-0 break-words text-[11px] text-muted-foreground">
        {t("dt_ca_sink_hint", { width })}
      </p>

      {loading ? (
        <p className="text-[11px] text-muted-foreground" data-testid="cabinet-attr-sink-loading">
          {t("dt_ca_sink_loading")}
        </p>
      ) : sinks.length === 0 ? (
        <p className="rounded-md border border-dashed border-border px-3 py-2 text-[11px] text-muted-foreground" data-testid="cabinet-attr-sink-none">
          {t("dt_ca_sink_none", { width })}
        </p>
      ) : (
        <div className="min-w-0 max-w-full space-y-1.5" data-testid="cabinet-attr-sink-list">
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
            <span className="min-w-0 text-xs font-medium">{t("dt_ca_sink_choose")}</span>
            {currentSink && (
              <Button type="button" size="sm" variant="ghost" className="h-8 shrink-0 px-2 text-xs" data-testid="cabinet-attr-sink-remove" onClick={onRemoveSink}>
                {t("dt_ca_sink_remove")}
              </Button>
            )}
          </div>
          {currentSink && (
            <p className="min-w-0 break-words text-[11px] text-muted-foreground" data-testid="cabinet-attr-sink-current">
              {t("dt_ca_sink_current")}: {currentSink.pelicanProductName ?? currentSink.pelicanCode ?? "Sink"}
            </p>
          )}
          <div className="grid max-h-48 min-w-0 grid-cols-1 gap-1 overflow-x-hidden overflow-y-auto sm:grid-cols-2">
            {visibleSinks.map((sink) => {
              const selected = selectedSinkId === sink.id;
              const size = sinkSizeLabel(sink);
              return (
                <button
                  key={sink.id}
                  type="button"
                  data-testid={`cabinet-attr-sink-option-${sink.id}`}
                  data-sink-code={sink.pelicanCode ?? ""}
                  aria-pressed={selected}
                  onClick={() => onSelectSink(sink.id)}
                  className={`min-w-0 max-w-full rounded-md border px-2 py-1.5 text-left text-[11px] transition-colors ${selected ? "border-foreground bg-muted/50 font-semibold" : "border-border hover:bg-muted/30"}`}
                >
                  <span className="block break-words">{sink.name}</span>
                  {size && <span className="block break-words text-[10px] font-normal text-muted-foreground">{size}</span>}
                  {!hidePrices && sink.sellPrice != null && (
                    <span className="block text-[10px] font-normal text-muted-foreground">{formatPrice(sink.sellPrice)}</span>
                  )}
                </button>
              );
            })}
          </div>
          {sinks.length > VISIBLE_SINKS && (
            <Button type="button" size="sm" variant="ghost" className="h-8 px-2 text-xs" data-testid="cabinet-attr-sink-more" onClick={() => setShowAllSinks((open) => !open)}>
              {showAllSinks ? t("dt_ca_sink_show_less") : t("dt_ca_sink_show_more")}
            </Button>
          )}
        </div>
      )}

      {sinks.length > 0 && (
        <div className="min-w-0 max-w-full space-y-1.5" data-testid="cabinet-attr-faucet-list">
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
            <span className="min-w-0 text-xs font-medium">{t("dt_ca_faucet_choose")}</span>
            {currentSink && selectedFaucetId != null && (
              <Button type="button" size="sm" variant="ghost" className="h-8 shrink-0 px-2 text-xs" data-testid="cabinet-attr-faucet-remove" onClick={onRemoveFaucet}>
                {t("dt_ca_faucet_remove")}
              </Button>
            )}
          </div>
          {!currentSink ? (
            <p className="text-[11px] text-muted-foreground" data-testid="cabinet-attr-faucet-need-sink">
              {t("dt_ca_sink_need_first")}
            </p>
          ) : (
            <>
              {selectedFaucetId != null && (
                <p className="min-w-0 break-words text-[11px] text-muted-foreground" data-testid="cabinet-attr-faucet-current">
                  {t("dt_ca_faucet_current")}: {currentSink.pelicanFaucetProductName ?? "Faucet"}
                </p>
              )}
              <div className="grid max-h-56 min-w-0 grid-cols-1 gap-1 overflow-x-hidden overflow-y-auto sm:grid-cols-2">
                {visibleFaucets.map((faucet) => {
                  const selected = selectedFaucetId === faucet.id;
                  const { title, finish } = faucetTitleAndFinish(faucet);
                  return (
                    <button
                      key={faucet.id}
                      type="button"
                      data-testid={`cabinet-attr-faucet-option-${faucet.id}`}
                      aria-pressed={selected}
                      onClick={() => onSelectFaucet(faucet.id)}
                      className={`min-w-0 max-w-full rounded-md border px-2 py-1.5 text-left text-[11px] transition-colors ${selected ? "border-foreground bg-muted/50 font-semibold" : "border-border hover:bg-muted/30"}`}
                    >
                      <span className="block break-words leading-snug">{title}</span>
                      {finish && (
                        <span className="mt-0.5 block break-words text-[10px] font-normal text-muted-foreground" data-testid={`cabinet-attr-faucet-finish-${faucet.id}`}>
                          {finish}
                        </span>
                      )}
                      {!hidePrices && faucet.sellPrice != null && (
                        <span className="block text-[10px] font-normal text-muted-foreground">{formatPrice(faucet.sellPrice)}</span>
                      )}
                    </button>
                  );
                })}
              </div>
              {faucets.length > VISIBLE_FAUCETS && (
                <Button type="button" size="sm" variant="ghost" className="h-8 px-2 text-xs" data-testid="cabinet-attr-faucet-more" onClick={() => setShowAllFaucets((open) => !open)}>
                  {showAllFaucets ? t("dt_ca_faucet_show_less") : t("dt_ca_faucet_show_more")}
                </Button>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
