import { CABINETDEALZ_SITE_SNAPSHOT } from "@/lib/cabinetdealzSiteSnapshot";
import { compareWithCabinetdealz, parseDistributorSiteStats, type SiteComparison } from "@/lib/crmDistributorSiteStats";
import { isDistributorProspect } from "@/lib/crmDistributorFilter";
import { isCabinetShopProspect } from "@/lib/crmCabinetShopFilter";
import { useAdminCopy } from "@/hooks/useAdminCopy";


type CompareDeal = { company?: string | null; notes?: string | null };

function Indicator({ result, diff }: { result: SiteComparison; diff?: number | null }) {
  const { tx } = useAdminCopy();
  if (result == null) return null;
  const amount = diff != null && diff !== 0 ? ` ${Math.abs(diff)}` : "";
  if (result === "ahead") return <span className="font-semibold text-emerald-700" title={tx("Old Guys Cabinetry is ahead")} data-testid="crm-compare-ahead">▲{amount}</span>;
  if (result === "behind") return <span className="font-semibold text-red-600" title={tx("Old Guys Cabinetry is behind")} data-testid="crm-compare-behind">▼{amount}</span>;
  return <span className="font-semibold text-slate-500" title={tx("Even")} data-testid="crm-compare-even">=</span>;
}

function needsLabel(value: boolean | null, rank: number | null) {
  if (value === true) return rank != null ? `needs new site (#${rank})` : "needs new site";
  if (value === false) return "not flagged";
  return "not assessed";
}

/**
 * Distributor prospect's own site stats from the notes, with a Cabinetdealz.com
 * comparison row underneath. Also used for cabinet shop prospects, whose
 * notes may not carry site stats yet ("not measured" / "not assessed").
 * Renders nothing for regular sales contacts.
 * Arrows sit on the Old Guys Cabinetry row: ▲ ahead, ▼ behind, = even.
 */
export function DistributorSiteCompare({ deal }: { deal: CompareDeal }) {
  const { tx } = useAdminCopy();
  if (!isDistributorProspect(deal) && !isCabinetShopProspect(deal)) return null;
  const stats = parseDistributorSiteStats(deal.notes, deal.company);
  const compare = compareWithCabinetdealz(stats);
  const cd = CABINETDEALZ_SITE_SNAPSHOT;
  const mobileDiff = cd.mobilePageSpeed != null && stats.mobilePageSpeed != null ? cd.mobilePageSpeed - stats.mobilePageSpeed : null;
  return (
    <div className="mt-1 space-y-0.5 text-[10px] leading-snug text-muted-foreground" data-testid="crm-distributor-compare">
      <div data-testid="crm-compare-theirs">
        <span className="font-medium text-foreground">{tx("Their site:")}</span>{" "}
        {tx("Quality")} {stats.quality != null ? tx("{0}/10", { "0": stats.quality }) : tx("not measured")} {tx("· Mobile")} {stats.mobilePageSpeed != null ? tx("{0}/100", { "0": stats.mobilePageSpeed }) : tx("not measured")} · {stats.platform ?? tx("platform unknown")} · {needsLabel(stats.needsNewSite, stats.needsNewSiteRank)}
      </div>
      <div data-testid="crm-compare-cabinetdealz" title={tx("{0} measured {1}: {2}. Desktop {3}/100.", { "0": cd.label, "1": cd.measuredOn, "2": cd.source, "3": cd.desktopPageSpeed ?? "not measured" })}>
        <span className="font-medium text-foreground">{cd.label}:</span>{" "}
        {tx("Quality")} {cd.quality != null ? tx("{0}/10", { "0": cd.quality }) : tx("not scored")} <Indicator result={compare.quality} /> {tx("· Mobile")} {cd.mobilePageSpeed != null ? tx("{0}/100", { "0": cd.mobilePageSpeed }) : tx("not measured")} <Indicator result={compare.mobilePageSpeed} diff={mobileDiff} /> · {cd.platform ?? tx("platform unknown")} · {needsLabel(cd.needsNewSite, null)}
        <span className="block text-[9px]">{tx("measured")} {cd.measuredOn}</span>
      </div>
    </div>
  );
}
