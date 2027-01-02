import { useLanguage } from "@/contexts/LanguageContext";
import { usePageZh } from "@/hooks/usePageZh";
import { useSeo } from "@/hooks/useSeo";
import { policyName, useAffiliatePolicyLabel } from "@/lib/affiliatePolicyLabel";

// Page-local English -> Simplified Chinese copy for the public Shipping Policy.
// Keys are the exact English strings this page renders, so English and Spanish
// keep the original wording (usePageZh only translates when the site language is
// 中文). Keys that keep a leading or trailing space carry the separator around an
// inline <strong> or link so the sentences still join cleanly. Dynamic values
// (affiliateLabel, depot, others) are composed outside the map; a sentence that
// embeds them translates the static remainder. Program names (Express Advantage,
// Rush Advantage, LTL), brand/vendor names (Old Guys Cabinetry, U.S. Cabinet Depot,
// Clark & Son Cabinets, Forevermark Cabinetry), the email address, and the phone
// number intentionally stay as-is.
const PAGE_ZH: Record<string, string> = {
  // ── Header and intro ──
  "Shipping Policy": "配送政策",
  "ships orders fulfilled by the manufacturer. The terms below use that manufacturer's shipping rules.":
    "负责配送由制造商履行的订单。以下条款适用该制造商的配送规则。",
  "Clark & Son Cabinets or Forevermark Cabinetry":
    "Clark & Son Cabinets 或 Forevermark Cabinetry",

  // ── U.S. Cabinet Depot — Shipping & Delivery ──
  "Shipping & Delivery": "配送与交付",

  "Order Processing & Lead Times": "订单处理与交货周期",
  "Full payment is required before an order will be processed (including backorders and approved written add-ons).":
    "订单处理前须全额付款（包括缺货订单和经批准的书面增补订单）。",
  "Flat pack orders:": "平板包装订单：",
  " Express Advantage shipping — ships within 3 full business days.":
    "Express Advantage 配送——在 3 个完整工作日内发货。",
  "Assembled orders:": "组装订单：",
  " Processed and shipped within 15 full business days.":
    "在 15 个完整工作日内处理并发货。",
  '"Day One" starts on the next full business day after the order is placed.':
    "“第一天”从下单后的下一个完整工作日起计算。",
  "Cancellations after an order is picked are subject to a processing fee of thirty percent (30%).":
    "订单拣货后取消，需支付百分之三十（30%）的处理费。",
  "Cancellations made after an order has been loaded onto a carrier's truck or picked up are subject to a restocking fee of thirty percent (30%).":
    "订单装上承运商卡车或已被提货后取消，需支付百分之三十（30%）的补货费。",

  "Rush Advantage Orders": "Rush Advantage 加急订单",
  "Rush Advantage is available for ": "Rush Advantage 仅适用于",
  "flat pack orders only": "平板包装订单",
  " for an additional fee.": "，需支付额外费用。",
  "Same-day warehouse pickup is available for flat pack orders placed by 12:00 PM local warehouse time (minimum 3-hour processing time).":
    "当地仓库时间中午 12:00 前下单的平板包装订单可当日仓库自提（最短处理时间 3 小时）。",
  "Same-day shipping is available for flat pack orders placed by 12:00 PM local warehouse time. Orders placed after 12:00 PM are processed the following business day.":
    "当地仓库时间中午 12:00 前下单的平板包装订单可当日发货。中午 12:00 后下单的订单将于下一个工作日处理。",
  "Rush Advantage is unavailable for assembly orders and discontinued lines.":
    "Rush Advantage 不适用于组装订单和已停产的系列。",
  "The Rush Fee applies to warehouse processing time only — it does not reduce transit time to your destination.":
    "加急费仅适用于仓库处理时间——不会缩短到目的地的运输时间。",

  "LTL Freight Shipping": "LTL 货运配送",
  "All LTL freight orders are packaged in individual boxes, placed on a pallet, shrink-wrapped, and strapped.":
    "所有 LTL 货运订单均以独立箱包装、置于托盘、热收缩膜包裹并捆扎。",
  "All LTL freight shipping charges are calculated at the time of checkout.":
    "所有 LTL 货运运费均在结算时计算。",
  "Standard transit time is ": "标准运输时间为 ",
  "2–5 business days": "2–5 个工作日",
  " with LTL carriers. Allow at least one extra day for residential deliveries and deliveries requiring a scheduled appointment.":
    "（LTL 承运商）。住宅配送及需预约配送的订单请至少预留额外一天。",
  "You will receive a tracking number by email the day after the order has shipped.":
    "订单发货后次日，您将通过电子邮件收到追踪号。",
  "All destinations must be ": "所有目的地必须",
  "tractor/trailer accessible": "可供牵引车/挂车通行",
  ", or a Limited Access fee of $100 will be applied.":
    "，否则将收取 100 美元的有限通行费（Limited Access）。",
  "For residential deliveries and deliveries requiring an appointment, the freight company will contact you 24 hours in advance to schedule a delivery window (usually 3–4 hours).":
    "对于住宅配送及需预约的配送，货运公司将提前 24 小时与您联系，以安排配送时间窗（通常为 3–4 小时）。",
  "Shipping charges cover ": "运费仅包含",
  "one delivery attempt": "一次配送尝试",
  ". The customer is responsible for any additional charges for delivery failure due to customer circumstances.":
    "。因客户自身情况导致配送失败而产生的任何额外费用，由客户承担。",
  "reserves the right to fulfill orders from multiple distribution facilities without prior notification and at no additional cost.":
    "保留从多个配送设施履行订单的权利，无需事先通知且不额外收费。",

  "LTL Delivery Policies": "LTL 配送政策",
  "The driver is only responsible for placing the pallet on the ground for deliveries with lift gate service selected at checkout.":
    "对于结算时选择升降尾板服务的配送，司机仅负责将托盘放置到地面。",
  "Address classifications are based on city zoning. A commercial property in a residential area is considered residential and is subject to residential delivery fees.":
    "地址分类依据城市区划确定。位于住宅区的商业物业按住宅处理，并需支付住宅配送费。",
  "A responsible party ": "须有负责人",
  "must be present": "到场",
  " to inspect, inventory, and sign off on delivery.":
    "检查、清点并签收货物。",
  "You ": "如实际送达的托盘数量与司机送货单上所列数量不符，您",
  "MUST": "必须",
  " notate if the number of pallets delivered does not match the number listed on the driver's delivery receipt.":
    "在单据上注明。",
  "Careful inspection of packaging is vital to file freight claims. Any visible damages ":
    "仔细检查包装对于提出货运索赔至关重要。签收时，任何可见损坏",
  "must be noted on the paperwork": "必须注明在单据上",
  " when signing for the delivery, and documented with photos.":
    "，并拍照记录。",
  "Do NOT reject damaged items.": "请勿拒收损坏物品。",
  " Accept the delivery, document the damage, and file a claim online.":
    "请签收货物、记录损坏情况，并在线提交索赔。",

  "Missing & Damaged Items": "缺失与损坏物品",
  "Visible damage or shortage:": "可见损坏或缺货：",
  " Must be noted on the delivery receipt at time of delivery. Claims must be submitted within ":
    "须在配送时于送货单上注明。索赔须在配送后 ",
  "5 business days": "5 个工作日",
  " of delivery with photos.": "内提交，并附照片。",
  "Concealed damage:": "隐蔽损坏：",
  " Must be reported within ": "须在配送后 ",
  " of delivery with photos of the damage and original packaging.":
    "内报告，并附上损坏情况和原包装的照片。",
  "Failure to follow these procedures may result in denial of the claim.":
    "未遵循上述程序的，可能导致索赔被拒。",
  "will review and replace damaged or missing pieces in a timely manner.":
    "将及时审查并更换损坏或缺失的部件。",

  "Warehouse Pickup Orders": "仓库自提订单",
  "Orders must be picked up within ": "订单须在收到可取货电子邮件通知后的 ",
  "10 business days": "10 个工作日",
  " of receiving the ready-for-pickup email notification.": "内提货。",
  "After 10 business days, storage fees begin at $25/day per open order, capping at $250.":
    "超过 10 个工作日后，每笔未完成订单开始按每天 25 美元收取仓储费，最高 250 美元。",
  "Five weeks after the ready-for-pickup notification, the order will be returned to inventory and refunded less the $250 maximum storage fee and a restocking fee of thirty percent (30%).":
    "可取货通知发出五周后，订单将被退回库存，并在扣除 250 美元最高仓储费和百分之三十（30%）的补货费后退款。",
  "will not accept shipping damage claims for warehouse pickup orders that are later shipped at the dealer's discretion.":
    "不受理仓库自提订单之后由经销商自行安排发货所产生的运输损坏索赔。",

  // ── General Old Guys Cabinetry notes ──
  "General Shipping Notes": "一般配送说明",
  "We ship to the ": "我们仅配送至",
  "48 contiguous United States": "美国本土 48 个州",
  " only. We do not ship to Alaska, Hawaii, Puerto Rico, or international destinations.":
    "。我们不配送至阿拉斯加、夏威夷、波多黎各或国际目的地。",
  "Shipping costs are calculated based on order size, weight, delivery zip code, and the fulfilling distributor's warehouse location.":
    "运费根据订单尺寸、重量、配送邮政编码以及履约分销商的仓库位置计算。",
  "For orders fulfilled by multiple distributors, separate shipments may arrive at different times.":
    "由多个分销商履行的订单，可能分不同批次、在不同时间送达。",
  "For shipping questions, contact us at ": "如有配送问题，请联系我们：",
  " or call ": "，或致电 ",
  ".": "。",
};

export default function ShippingPolicy() {
  const { lang } = useLanguage();
  const z = usePageZh(PAGE_ZH);
  useSeo({
    title: lang === "zh" ? "配送政策 | Old Guys Cabinetry" : "Shipping Policy | Old Guys Cabinetry",
    description: lang === "zh"
      ? "Old Guys Cabinetry 订单的配送、货运、自提与损坏索赔政策。"
      : "Shipping, delivery, freight, pickup, and damage-claim policies for Old Guys Cabinetry orders.",
    lang,
    canonical: `${typeof window === "undefined" ? "https://www.oldguyscabinetry.com" : window.location.origin}/shipping-policy`,
  });
  const affiliateLabel = useAffiliatePolicyLabel();
  const depot = policyName(affiliateLabel, "U.S. Cabinet Depot");
  const others = affiliateLabel ? "the manufacturer" : "Clark & Son Cabinets or Forevermark Cabinetry";
  return (
    <div className="max-w-3xl mx-auto px-4 py-16">
      <h1 className="text-3xl font-bold text-foreground mb-2">{z("Shipping Policy")}</h1>
      {lang === "zh" ? (
        <p className="mb-6 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          本中文版本仅供参考，如与英文原文有冲突，以英文原文为准。
        </p>
      ) : null}
      <p className="text-sm text-muted-foreground mb-10">
        {affiliateLabel ? (
          `${affiliateLabel} ${z("ships orders fulfilled by the manufacturer. The terms below use that manufacturer's shipping rules.")}`
        ) : lang === "zh" ? (
          <>
            Old Guys Cabinetry 负责配送由我们授权供应商网络履行的订单。以下政策反映{" "}
            <strong className="text-foreground">U.S. Cabinet Depot</strong>
            （我们框式橱柜的主要供应商）的官方条款。由 {z(others)} 履行的订单可能适用其他供应商的特定条款。
          </>
        ) : (
          <>
            Old Guys Cabinetry ships orders fulfilled by our authorized vendor network. The following policies reflect the official terms of{" "}
            <strong className="text-foreground">U.S. Cabinet Depot</strong>, our primary vendor for framed cabinetry. Additional vendor-specific terms may apply for orders fulfilled by {others}.
          </>
        )}
      </p>

      <div className="prose prose-neutral max-w-none space-y-8 text-foreground">

        {/* ── U.S. Cabinet Depot ── */}
        <section>
          <h2 className="text-2xl font-bold mb-4 border-b border-border pb-2">{depot} — {z("Shipping & Delivery")}</h2>

          <section className="mb-6">
            <h3 className="text-lg font-semibold mb-2">{z("Order Processing & Lead Times")}</h3>
            <ul className="list-disc pl-5 space-y-2 text-muted-foreground">
              <li>{z("Full payment is required before an order will be processed (including backorders and approved written add-ons).")}</li>
              <li><strong className="text-foreground">{z("Flat pack orders:")}</strong>{z(" Express Advantage shipping — ships within 3 full business days.")}</li>
              <li><strong className="text-foreground">{z("Assembled orders:")}</strong>{z(" Processed and shipped within 15 full business days.")}</li>
              <li>{z('"Day One" starts on the next full business day after the order is placed.')}</li>
              <li>{z("Cancellations after an order is picked are subject to a processing fee of thirty percent (30%).")}</li>
              <li>{z("Cancellations made after an order has been loaded onto a carrier's truck or picked up are subject to a restocking fee of thirty percent (30%).")}</li>
            </ul>
          </section>

          <section className="mb-6">
            <h3 className="text-lg font-semibold mb-2">{z("Rush Advantage Orders")}</h3>
            <ul className="list-disc pl-5 space-y-2 text-muted-foreground">
              <li>{z("Rush Advantage is available for ")}<strong className="text-foreground">{z("flat pack orders only")}</strong>{z(" for an additional fee.")}</li>
              <li>{z("Same-day warehouse pickup is available for flat pack orders placed by 12:00 PM local warehouse time (minimum 3-hour processing time).")}</li>
              <li>{z("Same-day shipping is available for flat pack orders placed by 12:00 PM local warehouse time. Orders placed after 12:00 PM are processed the following business day.")}</li>
              <li>{z("Rush Advantage is unavailable for assembly orders and discontinued lines.")}</li>
              <li>{z("The Rush Fee applies to warehouse processing time only — it does not reduce transit time to your destination.")}</li>
            </ul>
          </section>

          <section className="mb-6">
            <h3 className="text-lg font-semibold mb-2">{z("LTL Freight Shipping")}</h3>
            <ul className="list-disc pl-5 space-y-2 text-muted-foreground">
              <li>{z("All LTL freight orders are packaged in individual boxes, placed on a pallet, shrink-wrapped, and strapped.")}</li>
              <li>{z("All LTL freight shipping charges are calculated at the time of checkout.")}</li>
              <li>{z("Standard transit time is ")}<strong className="text-foreground">{z("2–5 business days")}</strong>{z(" with LTL carriers. Allow at least one extra day for residential deliveries and deliveries requiring a scheduled appointment.")}</li>
              <li>{z("You will receive a tracking number by email the day after the order has shipped.")}</li>
              <li>{z("All destinations must be ")}<strong className="text-foreground">{z("tractor/trailer accessible")}</strong>{z(", or a Limited Access fee of $100 will be applied.")}</li>
              <li>{z("For residential deliveries and deliveries requiring an appointment, the freight company will contact you 24 hours in advance to schedule a delivery window (usually 3–4 hours).")}</li>
              <li>{z("Shipping charges cover ")}<strong className="text-foreground">{z("one delivery attempt")}</strong>{z(". The customer is responsible for any additional charges for delivery failure due to customer circumstances.")}</li>
              <li>{depot} {z("reserves the right to fulfill orders from multiple distribution facilities without prior notification and at no additional cost.")}</li>
            </ul>
          </section>

          <section className="mb-6">
            <h3 className="text-lg font-semibold mb-2">{z("LTL Delivery Policies")}</h3>
            <ul className="list-disc pl-5 space-y-2 text-muted-foreground">
              <li>{z("The driver is only responsible for placing the pallet on the ground for deliveries with lift gate service selected at checkout.")}</li>
              <li>{z("Address classifications are based on city zoning. A commercial property in a residential area is considered residential and is subject to residential delivery fees.")}</li>
              <li>{z("A responsible party ")}<strong className="text-foreground">{z("must be present")}</strong>{z(" to inspect, inventory, and sign off on delivery.")}</li>
              <li>{z("You ")}<strong className="text-foreground">{z("MUST")}</strong>{z(" notate if the number of pallets delivered does not match the number listed on the driver's delivery receipt.")}</li>
              <li>{z("Careful inspection of packaging is vital to file freight claims. Any visible damages ")}<strong className="text-foreground">{z("must be noted on the paperwork")}</strong>{z(" when signing for the delivery, and documented with photos.")}</li>
              <li><strong className="text-foreground">{z("Do NOT reject damaged items.")}</strong>{z(" Accept the delivery, document the damage, and file a claim online.")}</li>
            </ul>
          </section>

          <section className="mb-6">
            <h3 className="text-lg font-semibold mb-2">{z("Missing & Damaged Items")}</h3>
            <ul className="list-disc pl-5 space-y-2 text-muted-foreground">
              <li><strong className="text-foreground">{z("Visible damage or shortage:")}</strong>{z(" Must be noted on the delivery receipt at time of delivery. Claims must be submitted within ")}<strong className="text-foreground">{z("5 business days")}</strong>{z(" of delivery with photos.")}</li>
              <li><strong className="text-foreground">{z("Concealed damage:")}</strong>{z(" Must be reported within ")}<strong className="text-foreground">{z("5 business days")}</strong>{z(" of delivery with photos of the damage and original packaging.")}</li>
              <li>{z("Failure to follow these procedures may result in denial of the claim.")}</li>
              <li>{depot} {z("will review and replace damaged or missing pieces in a timely manner.")}</li>
            </ul>
          </section>

          <section className="mb-6">
            <h3 className="text-lg font-semibold mb-2">{z("Warehouse Pickup Orders")}</h3>
            <ul className="list-disc pl-5 space-y-2 text-muted-foreground">
              <li>{z("Orders must be picked up within ")}<strong className="text-foreground">{z("10 business days")}</strong>{z(" of receiving the ready-for-pickup email notification.")}</li>
              <li>{z("After 10 business days, storage fees begin at $25/day per open order, capping at $250.")}</li>
              <li>{z("Five weeks after the ready-for-pickup notification, the order will be returned to inventory and refunded less the $250 maximum storage fee and a restocking fee of thirty percent (30%).")}</li>
              <li>{depot} {z("will not accept shipping damage claims for warehouse pickup orders that are later shipped at the dealer's discretion.")}</li>
            </ul>
          </section>
        </section>

        {/* ── General Old Guys Cabinetry Notes ── */}
        <section>
          <h2 className="text-2xl font-bold mb-4 border-b border-border pb-2">Old Guys Cabinetry — {z("General Shipping Notes")}</h2>
          <ul className="list-disc pl-5 space-y-2 text-muted-foreground">
            <li>{z("We ship to the ")}<strong className="text-foreground">{z("48 contiguous United States")}</strong>{z(" only. We do not ship to Alaska, Hawaii, Puerto Rico, or international destinations.")}</li>
            <li>{z("Shipping costs are calculated based on order size, weight, delivery zip code, and the fulfilling distributor's warehouse location.")}</li>
            <li>{z("For orders fulfilled by multiple distributors, separate shipments may arrive at different times.")}</li>
            <li>{z("For shipping questions, contact us at ")}
              <a href="mailto:sales@oldguyscabinetry.com" className="text-[var(--color-gold)] hover:underline">sales@oldguyscabinetry.com</a>{z(" or call ")}
              <a href="tel:+19418993288" className="text-[var(--color-gold)] hover:underline">(941) 899-3288</a>{z(".")}
            </li>
          </ul>
        </section>

      </div>
    </div>
  );
}
