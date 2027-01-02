import { AFFILIATE_LIQUIDATED_DAMAGES_USD, AFFILIATE_NON_COMPETE_TERM_MONTHS } from "@shared/affiliateNonCompete";
import { useLanguage } from "@/contexts/LanguageContext";
import { usePageZh } from "@/hooks/usePageZh";
import { useSeo } from "@/hooks/useSeo";
import { PublishedLegalSlot } from "@/components/legal/PublishedLegalSlot";

// Page-local English -> Simplified Chinese copy for the public Terms page.
// Keys are the exact English strings this page renders, so English and Spanish
// keep the original wording (usePageZh only translates when the site language
// is 中文). Keys with a trailing/leading space carry the separator around a link
// or an interpolated number so the Chinese sentence joins without an
// English-style gap. Brand names (Old Guys Cabinetry, First Class Flooring & Cabinet
// Design), the address, and the contact details stay as-is, as do Stripe, W-9,
// 1099-NEC, and other legal terms.
const PAGE_ZH: Record<string, string> = {
  // SEO
  "Terms & Conditions | Old Guys Cabinetry": "条款与条件 | Old Guys Cabinetry",
  "Terms and conditions for using the Old Guys Cabinetry website, placing orders, and participating in the affiliate program.":
    "使用 Old Guys Cabinetry 网站、下单及参与联盟伙伴计划所适用的条款与条件。",

  // Header
  "Terms & Conditions": "条款与条件",
  "Last updated: July 2025": "最后更新：2025 年 7 月",

  // 1. Acceptance of Terms
  "1. Acceptance of Terms": "1. 条款的接受",
  "By accessing or using the Old Guys Cabinetry website (oldguyscabinetry.com) or placing an order, you agree to be bound by these Terms & Conditions. If you do not agree, please do not use our services. These terms apply to all users including customers, affiliates, contractors, and vendors.":
    "访问或使用 Old Guys Cabinetry 网站（oldguyscabinetry.com）或下订单，即表示您同意受本条款与条件的约束。如果您不同意，请勿使用我们的服务。本条款适用于所有用户，包括客户、联盟伙伴、承包商和供应商。",

  // 2. About Old Guys Cabinetry
  "2. About Old Guys Cabinetry": "2. 关于 Old Guys Cabinetry",
  "Old Guys Cabinetry is operated by First Class Flooring & Cabinet Design, 470 N Tamiami Trail, Osprey, FL 34229. We are a marketplace platform that connects buyers with authorized cabinet distributors and manufacturers. Old Guys Cabinetry acts as the seller of record for all transactions processed through our platform.":
    "Old Guys Cabinetry 由 First Class Flooring & Cabinet Design 运营，地址为 470 N Tamiami Trail, Osprey, FL 34229。我们是一个市场平台，连接买家与经授权的橱柜分销商和制造商。对于通过我们平台处理的所有交易，Old Guys Cabinetry 均作为记录在案的卖方。",

  // 3. Orders and Payments
  "3. Orders and Payments": "3. 订单与付款",
  "All prices are in US dollars and subject to change without notice.":
    "所有价格均以美元计价，并可能随时变更，恕不另行通知。",
  "Orders are not confirmed until payment is successfully processed.":
    "在付款成功处理之前，订单不予确认。",
  "We reserve the right to cancel any order due to pricing errors, stock availability, or suspected fraud.":
    "我们保留因定价错误、库存情况或涉嫌欺诈而取消任何订单的权利。",
  "Payment is processed securely via Stripe. By placing an order, you authorize us to charge your payment method.":
    "付款通过 Stripe 安全处理。下订单即表示您授权我们向您的付款方式收费。",
  "Sales tax is collected based on the delivery address in accordance with applicable state law.":
    "销售税根据送货地址并依照适用的州法律收取。",
  "A cancellation or return after an order has entered fulfillment is subject to a restocking fee of thirty percent (30%).":
    "订单进入履行阶段后如发生取消或退货，需支付百分之三十（30%）的补货费。",

  // 4. Pricing and Product Information
  "4. Pricing and Product Information": "4. 定价与产品信息",
  "We make every effort to display accurate product information and pricing. However, errors may occur. In the event of a pricing error, we will notify you and give you the option to proceed at the correct price or cancel your order. Product images are representative and actual products may vary slightly in color or finish due to monitor calibration and photography conditions.":
    "我们尽一切努力展示准确的产品信息和价格。但是，错误仍可能发生。如出现定价错误，我们将通知您，并让您选择按正确价格继续购买或取消订单。产品图片仅供参考，由于显示器校准和拍摄条件的不同，实际产品在颜色或饰面方面可能略有差异。",

  // 5. Shipping and Delivery
  "5. Shipping and Delivery": "5. 配送与交货",
  "Shipping is governed by our ": "配送受我们的",
  "Shipping Policy": "《配送政策》",
  ", which is incorporated into these Terms by reference. Risk of loss and title for items pass to you upon delivery to the carrier.":
    "管辖，该政策通过引用纳入本条款。物品的灭失风险和所有权在交付给承运人时转移给您。",

  // 6. Returns and Warranties
  "6. Returns and Warranties": "6. 退货与保修",
  "Returns and warranties are governed by our ": "退货与保修受我们的",
  "Return Policy & Warranty": "《退货政策与保修》",
  ", which is incorporated into these Terms by reference. Warranty coverage is provided by the respective manufacturer and passed through to you.":
    "管辖，该政策通过引用纳入本条款。保修范围由相应的制造商提供，并转授予您。",

  // 7. Affiliate Program
  "7. Affiliate Program": "7. 联盟伙伴计划",
  "Affiliates are independent contractors, not employees of Old Guys Cabinetry. An affiliate is a contractor who also owns a branded Old Guys Cabinetry website and is expected to sell more than a typical contractor.":
    "联盟伙伴是独立承包商，而非 Old Guys Cabinetry 的员工。联盟伙伴是指同时拥有 Old Guys Cabinetry 品牌网站的承包商，且其销售额应高于一般承包商。",
  "Affiliates earning $600 or more in a calendar year will receive a 1099-NEC tax form.":
    "在一个日历年内收入达到 600 美元或以上的联盟伙伴将收到 1099-NEC 税表。",
  "Affiliates must provide accurate W-9 information and a valid government-issued ID before receiving payouts.":
    "联盟伙伴在收到付款前，必须提供准确的 W-9 信息和有效的政府签发身份证件。",
  "Old Guys Cabinetry reserves the right to terminate any affiliate account for violation of these terms or misrepresentation.":
    "对于违反本条款或作出虚假陈述的联盟伙伴账户，Old Guys Cabinetry 保留终止该账户的权利。",
  "Affiliates may not make false or misleading claims about products or pricing.":
    "联盟伙伴不得对产品或价格作出虚假或误导性陈述。",

  // 7A. Affiliate Post-Termination Non-Competition Covenant
  "7A. Affiliate Post-Termination Non-Competition Covenant": "7A. 联盟伙伴终止后竞业限制条款",
  "Draft — attorney review required before use.": "草稿——使用前需经律师审核。",
  "This proposed restrictive-covenant language is intended for the Affiliate Agreement and is subject to applicable law and legal review.":
    "本拟议的限制性条款文本拟用于《联盟伙伴协议》，并受适用法律及法律审核的约束。",
  "To the fullest extent permitted by applicable law, during an Affiliate’s relationship with Old Guys Cabinetry and for ":
    "在适用法律允许的最大范围内，联盟伙伴与 Old Guys Cabinetry 保持关系期间，以及因任何原因终止后的 ",
  " months after its termination for any reason, the Affiliate shall not use Old Guys Cabinetry confidential information, pricing, customer relationships, platform materials, white-label storefront technology, or design-system data to operate, assist, or promote a competing cabinet marketplace or white-label cabinet-affiliate program in the territory where the Affiliate used the Old Guys Cabinetry Platform.":
    " 个月内，联盟伙伴不得利用 Old Guys Cabinetry 的保密信息、定价、客户关系、平台资料、白标店面技术或设计系统数据，在联盟伙伴使用 Old Guys Cabinetry 平台的区域内经营、协助或推广相互竞争的橱柜市场平台或白标橱柜联盟计划。",
  "Upon Old Guys Cabinetry’s documented good-faith determination of a violation, Old Guys Cabinetry may immediately suspend the Affiliate’s platform access and disable its affiliate storefront. Suspension of the storefront is a platform-protection measure and does not replace any notice, dispute-resolution, or other process required by applicable law or the signed Affiliate Agreement.":
    "一旦 Old Guys Cabinetry 基于有据可查的善意判断认定存在违约，Old Guys Cabinetry 可立即暂停联盟伙伴对平台的访问并禁用其联盟店面。暂停店面是一项平台保护措施，不替代适用法律或已签署的《联盟伙伴协议》所要求的任何通知、争议解决或其他程序。",
  "The Affiliate agrees that a material violation may cause damages that are difficult to measure. Subject to applicable law and a signed Affiliate Agreement, the parties propose liquidated damages of $":
    "联盟伙伴同意，重大违约可能造成难以衡量的损失。在适用法律及已签署的《联盟伙伴协议》的约束下，双方提议每次违约的约定赔偿金为 ",
  " per violation as a reasonable pre-estimate of loss and not as a penalty, in addition to any other relief available at law or in equity.":
    " 美元，作为对损失的合理预估而非罚金，且不影响依法律或衡平法可获得的任何其他救济。",

  // 8. Intellectual Property
  "8. Intellectual Property": "8. 知识产权",
  "All content on this website — including text, images, logos, design tool software, and product data — is the property of Old Guys Cabinetry or its licensors and is protected by copyright and trademark law. You may not reproduce, distribute, or create derivative works without our express written permission.":
    "本网站上的所有内容——包括文字、图片、标识、设计工具软件和产品数据——均为 Old Guys Cabinetry 或其许可方的财产，受版权法和商标法保护。未经我们明确的书面许可，您不得复制、分发或创作衍生作品。",

  // 9. Limitation of Liability
  "9. Limitation of Liability": "9. 责任限制",
  "To the maximum extent permitted by law, Old Guys Cabinetry shall not be liable for any indirect, incidental, special, or consequential damages arising from your use of our services or products. Our total liability for any claim shall not exceed the amount you paid for the order giving rise to the claim.":
    "在法律允许的最大范围内，Old Guys Cabinetry 对因您使用我们的服务或产品而产生的任何间接、附带、特殊或后果性损害不承担责任。对于任何索赔，我们的总责任不超过您为引起该索赔的订单所支付的金额。",

  // 10. Governing Law
  "10. Governing Law": "10. 适用法律",
  "These Terms are governed by the laws of the State of Florida. Any disputes shall be resolved in the courts of Sarasota County, Florida, and you consent to personal jurisdiction in those courts.":
    "本条款受佛罗里达州法律管辖。任何争议应在佛罗里达州萨拉索塔县的法院解决，您同意接受这些法院的属人管辖。",

  // 11. Changes to Terms
  "11. Changes to Terms": "11. 条款的变更",
  "We reserve the right to update these Terms at any time. Changes will be posted on this page with an updated date. Continued use of our services after changes constitutes acceptance of the updated Terms.":
    "我们保留随时更新本条款的权利。变更将在本页面上发布并注明更新日期。变更后您继续使用我们的服务，即表示您接受更新后的条款。",

  // 12. Contact
  "12. Contact": "12. 联系我们",
  "For questions about these Terms, contact us at:": "如对本条款有任何疑问，请联系我们：",
};

export default function Terms() {
  const { lang } = useLanguage();
  const z = usePageZh(PAGE_ZH);

  useSeo({
    title: z("Terms & Conditions | Old Guys Cabinetry"),
    description: z(
      "Terms and conditions for using the Old Guys Cabinetry website, placing orders, and participating in the affiliate program."
    ),
    lang,
  });

  return (
    <PublishedLegalSlot slug="terms">
    <div className="max-w-3xl mx-auto px-4 py-16">
      <h1 className="text-3xl font-bold text-foreground mb-2">{z("Terms & Conditions")}</h1>
      {lang === "zh" ? (
        <p className="mb-6 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          本中文版本仅供参考，如与英文原文有冲突，以英文原文为准。
        </p>
      ) : null}
      <p className="text-sm text-muted-foreground mb-10">{z("Last updated: July 2025")}</p>

      <div className="space-y-8 text-foreground">

        <section>
          <h2 className="text-xl font-semibold mb-3">{z("1. Acceptance of Terms")}</h2>
          <p className="text-muted-foreground leading-relaxed">
            {z("By accessing or using the Old Guys Cabinetry website (oldguyscabinetry.com) or placing an order, you agree to be bound by these Terms & Conditions. If you do not agree, please do not use our services. These terms apply to all users including customers, affiliates, contractors, and vendors.")}
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold mb-3">{z("2. About Old Guys Cabinetry")}</h2>
          <p className="text-muted-foreground leading-relaxed">
            {z("Old Guys Cabinetry is operated by First Class Flooring & Cabinet Design, 470 N Tamiami Trail, Osprey, FL 34229. We are a marketplace platform that connects buyers with authorized cabinet distributors and manufacturers. Old Guys Cabinetry acts as the seller of record for all transactions processed through our platform.")}
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold mb-3">{z("3. Orders and Payments")}</h2>
          <ul className="list-disc pl-5 space-y-2 text-muted-foreground">
            <li>{z("All prices are in US dollars and subject to change without notice.")}</li>
            <li>{z("Orders are not confirmed until payment is successfully processed.")}</li>
            <li>{z("We reserve the right to cancel any order due to pricing errors, stock availability, or suspected fraud.")}</li>
            <li>{z("Payment is processed securely via Stripe. By placing an order, you authorize us to charge your payment method.")}</li>
            <li>{z("Sales tax is collected based on the delivery address in accordance with applicable state law.")}</li>
            <li>{z("A cancellation or return after an order has entered fulfillment is subject to a restocking fee of thirty percent (30%).")}</li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-semibold mb-3">{z("4. Pricing and Product Information")}</h2>
          <p className="text-muted-foreground leading-relaxed">
            {z("We make every effort to display accurate product information and pricing. However, errors may occur. In the event of a pricing error, we will notify you and give you the option to proceed at the correct price or cancel your order. Product images are representative and actual products may vary slightly in color or finish due to monitor calibration and photography conditions.")}
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold mb-3">{z("5. Shipping and Delivery")}</h2>
          <p className="text-muted-foreground leading-relaxed">
            {z("Shipping is governed by our ")}
            <a href="/shipping-policy" className="text-[var(--color-gold)] hover:underline">{z("Shipping Policy")}</a>
            {z(", which is incorporated into these Terms by reference. Risk of loss and title for items pass to you upon delivery to the carrier.")}
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold mb-3">{z("6. Returns and Warranties")}</h2>
          <p className="text-muted-foreground leading-relaxed">
            {z("Returns and warranties are governed by our ")}
            <a href="/return-policy" className="text-[var(--color-gold)] hover:underline">{z("Return Policy & Warranty")}</a>
            {z(", which is incorporated into these Terms by reference. Warranty coverage is provided by the respective manufacturer and passed through to you.")}
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold mb-3">{z("7. Affiliate Program")}</h2>
          <ul className="list-disc pl-5 space-y-2 text-muted-foreground">
            <li>{z("Affiliates are independent contractors, not employees of Old Guys Cabinetry. An affiliate is a contractor who also owns a branded Old Guys Cabinetry website and is expected to sell more than a typical contractor.")}</li>
            <li>{z("Affiliates earning $600 or more in a calendar year will receive a 1099-NEC tax form.")}</li>
            <li>{z("Affiliates must provide accurate W-9 information and a valid government-issued ID before receiving payouts.")}</li>
            <li>{z("Old Guys Cabinetry reserves the right to terminate any affiliate account for violation of these terms or misrepresentation.")}</li>
            <li>{z("Affiliates may not make false or misleading claims about products or pricing.")}</li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-semibold mb-3">{z("7A. Affiliate Post-Termination Non-Competition Covenant")}</h2>
          <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
            <p className="font-semibold">{z("Draft — attorney review required before use.")}</p>
            <p className="mt-1">{z("This proposed restrictive-covenant language is intended for the Affiliate Agreement and is subject to applicable law and legal review.")}</p>
          </div>
          <div className="mt-3 space-y-3 text-muted-foreground leading-relaxed">
            <p>
              {z("To the fullest extent permitted by applicable law, during an Affiliate’s relationship with Old Guys Cabinetry and for ")}
              {AFFILIATE_NON_COMPETE_TERM_MONTHS}
              {z(" months after its termination for any reason, the Affiliate shall not use Old Guys Cabinetry confidential information, pricing, customer relationships, platform materials, white-label storefront technology, or design-system data to operate, assist, or promote a competing cabinet marketplace or white-label cabinet-affiliate program in the territory where the Affiliate used the Old Guys Cabinetry Platform.")}
            </p>
            <p>
              {z("Upon Old Guys Cabinetry’s documented good-faith determination of a violation, Old Guys Cabinetry may immediately suspend the Affiliate’s platform access and disable its affiliate storefront. Suspension of the storefront is a platform-protection measure and does not replace any notice, dispute-resolution, or other process required by applicable law or the signed Affiliate Agreement.")}
            </p>
            <p>
              {z("The Affiliate agrees that a material violation may cause damages that are difficult to measure. Subject to applicable law and a signed Affiliate Agreement, the parties propose liquidated damages of $")}
              {AFFILIATE_LIQUIDATED_DAMAGES_USD.toLocaleString("en-US")}
              {z(" per violation as a reasonable pre-estimate of loss and not as a penalty, in addition to any other relief available at law or in equity.")}
            </p>
          </div>
        </section>

        <section>
          <h2 className="text-xl font-semibold mb-3">{z("8. Intellectual Property")}</h2>
          <p className="text-muted-foreground leading-relaxed">
            {z("All content on this website — including text, images, logos, design tool software, and product data — is the property of Old Guys Cabinetry or its licensors and is protected by copyright and trademark law. You may not reproduce, distribute, or create derivative works without our express written permission.")}
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold mb-3">{z("9. Limitation of Liability")}</h2>
          <p className="text-muted-foreground leading-relaxed">
            {z("To the maximum extent permitted by law, Old Guys Cabinetry shall not be liable for any indirect, incidental, special, or consequential damages arising from your use of our services or products. Our total liability for any claim shall not exceed the amount you paid for the order giving rise to the claim.")}
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold mb-3">{z("10. Governing Law")}</h2>
          <p className="text-muted-foreground leading-relaxed">
            {z("These Terms are governed by the laws of the State of Florida. Any disputes shall be resolved in the courts of Sarasota County, Florida, and you consent to personal jurisdiction in those courts.")}
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold mb-3">{z("11. Changes to Terms")}</h2>
          <p className="text-muted-foreground leading-relaxed">
            {z("We reserve the right to update these Terms at any time. Changes will be posted on this page with an updated date. Continued use of our services after changes constitutes acceptance of the updated Terms.")}
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold mb-3">{z("12. Contact")}</h2>
          <p className="text-muted-foreground leading-relaxed">
            {z("For questions about these Terms, contact us at:")}<br />
            {z("Old Guys Cabinetry / First Class Flooring & Cabinet Design")}<br />
            {z("470 N Tamiami Trail, Osprey, FL 34229")}<br />
            <a href="mailto:sales@oldguyscabinetry.com" className="text-[var(--color-gold)] hover:underline">{z("sales@oldguyscabinetry.com")}</a><br />
            <a href="tel:+19418993288" className="text-[var(--color-gold)] hover:underline">{z("(941) 899-3288")}</a>
          </p>
        </section>
      </div>
    </div>
    </PublishedLegalSlot>
  );
}
