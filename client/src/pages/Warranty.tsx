import { useLanguage } from "@/contexts/LanguageContext";
import { usePageZh } from "@/hooks/usePageZh";
import { useSeo } from "@/hooks/useSeo";
import { PublishedLegalSlot } from "@/components/legal/PublishedLegalSlot";
import { policyName, useAffiliatePolicyLabel } from "@/lib/affiliatePolicyLabel";

/**
 * Public warranty page. Supplier names are replaced with the store name when
 * the page is opened on an affiliate storefront. Warranty lengths are unchanged.
 */

// Page-local English -> Simplified Chinese copy for the public warranty page.
// Keys are the exact English strings this page renders, so English and Spanish
// keep the original manufacturer warranty wording (usePageZh only translates
// when the site language is 中文). Keys that begin or end with a space carry the
// separator around a dynamic supplier name, brand, measurement, or link, which
// keeps every English sentence unchanged; the Chinese values drop the space
// where Chinese punctuation or word order requires it. Brand and legal names
// (Clark & Son, Forevermark Cabinetry, TSG, LLC) stay as-is.
const PAGE_ZH: Record<string, string> = {
  // SEO
  "Warranty | Old Guys Cabinetry": "保修 | Old Guys Cabinetry",
  "Warranty coverage and claim terms for Clark & Son cabinetry and Forevermark Cabinetry, with the manufacturer warranty wording reproduced in full.": "Clark & Son 橱柜与 Forevermark Cabinetry 的保修范围与索赔条款，完整转载制造商保修原文。",

  // Header
  "Warranty": "保修",
  // Supplier name shown by the affiliate hook until the store name loads.
  "the manufacturer": "制造商",
  "Manufacturer warranty wording from the return policy page, copied verbatim into its own page. Returns stay on ": "本页内容为从退货政策页面逐字复制而来的制造商保修条款。退货事宜仍请参阅 ",
  ". Product pages that mention a warranty on a specific item are unchanged.": "。提及特定商品保修信息的产品页面保持不变。",

  // Clark & Son — 5 Year Limited Warranty
  " — 5 Year Limited Warranty": " — 5 年有限保修",
  "Vendor warrants to the original consumer purchaser that cabinetry, door hinges, and drawer glides will be free from defects in material and workmanship under normal use and service for a period of ": "供应商向原始消费者购买者保证：在正常使用和服务条件下，橱柜、门铰链和抽屉滑轨自购买之日起",
  "five (5) years": "五 (5) 年",
  " from purchase date (Proof of Purchase is required). This warranty is not transferable and only applicable to product used for residential purposes. Representatives of this cabinet line do not have the authority to change or enlarge this warranty.": "内不存在材料和工艺缺陷（需提供购买证明）。本保修不可转让，仅适用于住宅用途的产品。本橱柜系列的代表无权更改或扩大本保修。",
  "This warranty does not cover normal wear and tear, damage or defects caused by accidents, misuse, abuse, or lack of necessary maintenance; nor does it cover alteration, modification, improper installation, improper handling / storage, environmental conditions, nor any labor expenses.": "本保修不涵盖正常磨损，也不涵盖因事故、误用、滥用或缺乏必要维护而造成的损坏或缺陷；亦不涵盖改装、修改、不当安装、不当搬运/存放、环境条件，以及任何人工费用。",
  "Vendor, at our option, may elect to repair or replace with a functionally equivalent product any product covered by this warranty. Some replacement parts are subject to availability and may differ from original parts received. Return of defective product may be required for a replacement to be issued. Repair parts or replacement parts are at the expense of the vendor, but customer shall bear all other expenses. These expenses may include, but are not limited to, cost of removal and re-installation of product, labor expenses, etc.": "供应商可自行选择对本保修涵盖的任何产品进行维修，或以功能等同的产品予以更换。部分更换部件视供应情况而定，可能与收到的原装部件不同。为获得更换产品，可能需要退回有缺陷的产品。维修部件或更换部件的费用由供应商承担，但客户应承担所有其他费用。这些费用可能包括但不限于产品的拆卸和重新安装费用、人工费用等。",
  "Just as no two trees are alike, no two pieces of wood are alike. The variation in color and grain pattern in wood adds to its natural beauty and is not considered an imperfection. Environmental factors, including but not limited to artificial / natural light, moisture, cleaners, smoke, etc., may cause the darkening or mellowing of a cabinet over time. This is a natural process and can be expected. This warranty does not cover the natural aging or darkening / mellowing of wood color, the inherent growth characteristics of, or variation in wood.": "正如没有两棵树完全相同，也没有两块完全相同的木材。木材颜色和纹理的差异增添了其自然美感，不应视为瑕疵。环境因素（包括但不限于人造光/自然光、湿气、清洁剂、烟雾等）可能随着时间推移导致橱柜颜色变深或趋于柔和。这是自然过程，属于正常现象。本保修不涵盖木材颜色的自然老化或变深/趋于柔和，也不涵盖木材固有的生长特征或木材差异。",
  "Some cabinet lines feature a glazed finish that accentuates the door and drawer front profiles. This glaze is hand-applied over a stain or paint and may, due to the nature of application, consist of random drips, runs, etc. As glazing is a hand-applied process there will be variations in color and appearance from door to door and cabinet to cabinet. This is not considered a defect and is considered normal with hand-applied finishes.": "部分橱柜系列采用釉面饰面，以突出柜门和抽屉面板的轮廓。该釉面是在着色剂或油漆上手工涂饰的，受施工工艺本身影响，可能出现随机的滴痕、流痕等。由于施釉为手工工艺，柜门与柜门之间、橱柜与橱柜之间在颜色和外观上会存在差异。这不应视为缺陷，手工饰面出现此类现象属于正常情况。",
  "It is the nature of wood to expand and contract to varying degrees depending on climate conditions. As a result, cabinet lines with painted surfaces may show fractures in the paint at joints. This is normal and is not considered a defect.": "木材会因气候条件的不同而产生不同程度的膨胀和收缩，这是木材的固有特性。因此，带漆面饰面的橱柜系列可能在接缝处出现漆面开裂。这属于正常现象，不应视为缺陷。",
  "This warranty is valid only in the United States of America and is not transferable. All implied warranties are limited in duration to the shorter of the period provided by law or the period of this warranty. To the extent permitted by law, this warranty excludes special, incidental, or consequential damages. Some states do not allow the exclusion or limitations of incidental or consequential damages or limitations on how long an implied warranty lasts, so the above limitations or exclusions may not apply to you. This warranty gives you specific legal rights; you may have other rights which vary from state to state.": "本保修仅在美国境内有效，且不可转让。所有默示保证的期限均以法律规定的期限与本保修期限中较短者为准。在法律允许的范围内，本保修不涵盖特殊、附带或间接损害。部分州不允许排除或限制附带或间接损害，也不允许限制默示保证的持续期限，因此上述限制或排除可能不适用于您。本保修赋予您特定的法定权利；您可能还享有其他权利，这些权利因州而异。",
  "To exercise this warranty, please contact the supplier from whom you purchased the product. Report, in writing, all defects claimed and include proof of purchase documentation.": "如需行使本保修权利，请与您购买该产品的供应商联系。请以书面形式报告所有主张的缺陷，并附上购买凭证。",

  // Forevermark Cabinetry — Limited Warranty
  " — Limited Warranty": " — 有限保修",
  "Source: TSG, LLC d/b/a Forevermark Cabinetry": "来源：TSG, LLC（以 Forevermark Cabinetry 名义经营）",
  " offers a limited warranty on cabinetry parts and hardware to the original consumer purchaser. This warranty guarantees that these cabinetry products will be free from manufacturer defects and unavoidable defects in material and workmanship under normal residential use.": " 对橱柜部件和五金件向原始消费者购买者提供有限保修。本保修保证：在正常住宅使用条件下，这些橱柜产品不存在制造商缺陷，也不存在材料和工艺方面不可避免的缺陷。",
  "Forevermark Cabinetry offers a limited warranty on cabinetry parts and hardware to the original consumer purchaser. This warranty guarantees that these cabinetry products will be free from manufacturer defects and unavoidable defects in material and workmanship under normal residential use.": "Forevermark Cabinetry 对橱柜部件和五金件向原始消费者购买者提供有限保修。本保修保证：在正常住宅使用条件下，这些橱柜产品不存在制造商缺陷，也不存在材料和工艺方面不可避免的缺陷。",
  "Warranty Period": "保修期限",
  "Two (2) to five (5) years": "两 (2) 至五 (5) 年",
  " from the date of purchase by the original consumer purchaser.": "，自原始消费者购买者购买之日起。",
  "Cabinets with painted finishes are limited to a ": "带漆面饰面的橱柜仅限",
  "two (2) year": "两 (2) 年",
  " warranty.": "保修。",
  "This warranty applies only to residential use at the original site of installation and is non-transferable.": "本保修仅适用于原始安装地点的住宅用途，且不可转让。",
  "What Is Covered": "保修范围",
  "This limited warranty covers manufacturing defects in materials and workmanship under normal use and service. ": "本有限保修涵盖正常使用和服务情况下的材料和工艺制造缺陷。",
  ", at its sole discretion, will repair or replace defective cabinetry or components proven to be defective within the warranty period.": " 将自行决定修理或更换在保修期内被证明有缺陷的橱柜或部件。",
  "What Is Not Covered": "不在保修范围内的项目",
  "Normal wood characteristics such as variations in grain, color, mineral streaks, knots, or color softening.": "木材的正常特征，例如纹理、颜色、矿物条纹、节疤或颜色变浅。",
  "Changes due to exposure to sunlight, UV light, aging, or environmental conditions.": "因暴露于阳光、紫外线、老化或环境条件而引起的变化。",
  "Hairline cracks, joint lines, or gaps caused by normal wood movement.": "因正常木材胀缩而产生的细裂纹、接缝线或缝隙。",
  "Warpage not exceeding one-quarter inch (1/4\").": "不超过四分之一英寸（1/4 英寸）的翘曲。",
  "Damage caused by misuse, mishandling, abuse, improper installation, modification, improper storage, excess moisture, extreme temperatures, cleaning with abrasive products, accidents, or neglect.": "因误用、搬运不当、滥用、不当安装、改装、不当存放、湿度过高、极端温度、使用研磨性产品清洁、事故或疏忽而造成的损坏。",
  "Damage resulting from improper installation or use outside normal residential applications.": "因不当安装或在正常住宅用途之外使用而导致的损坏。",
  "Labor costs, removal, installation, transportation, or subsequent damage related to repair or replacement.": "与维修或更换相关的人工费用、拆卸、安装、运输或后续损坏。",
  "Products used in conjunction with countertops, appliances, plumbing fixtures, or other components.": "与台面、电器、水暖配件或其他部件配合使用的产品。",
  "Wood Disclaimer": "木材免责声明",
  "These cabinets are constructed from solid wood and wood veneers on plywood. Natural variations in color, grain, and texture are inherent to wood products and are not considered defects. Newly produced cabinets may not match existing cabinetry due to natural aging and color changes.": "这些橱柜由实木以及胶合板上的木皮制成。颜色、纹理和质地的自然差异是木制品固有的，不应视为缺陷。由于自然老化和颜色变化，新生产的橱柜可能无法与现有橱柜相匹配。",
  "Inspection & Claims": "检验与索赔",
  " reserves the right to inspect any alleged defects in the field to determine whether repair or replacement is appropriate. Defective products should not be returned unless expressly requested by ": " 保留在现场检验任何声称的缺陷的权利，以确定应维修还是更换。除非经 ",
  ". Photographs may be required for claim evaluation.": " 明确要求，否则不应退回有缺陷的产品。索赔评估可能需要提供照片。",
  "Warranty Claims Process": "保修索赔流程",
  "Warranty claims must be submitted through the dealer or distributor from whom the product was purchased. Proof of purchase is required. Claims cannot be submitted directly by the original consumer purchaser to ": "保修索赔必须通过购买该产品的经销商或分销商提交。需要提供购买证明。原始消费者购买者不能直接向 ",
  ".": " 提交索赔。",
  "Replacement Policy": "更换政策",
  "If a product is discontinued or unavailable, ": "如果产品已停产或无法供应，",
  " may replace it with a comparable product. Replacement products may differ in appearance from the original and are subject to availability.": " 可以用类似产品予以更换。更换产品在外观上可能与原产品不同，并视供应情况而定。",
  "Limitation of Liability": "责任限制",
  "This warranty is limited exclusively to repair or replacement of defective products. ": "本保修仅限于对有缺陷产品进行维修或更换。对于附带、间接或特殊损害，包括但不限于利润损失、商业机会损失或人身伤害，",
  // The original JSX renders "{warrantor}shall" without a space. The key keeps
  // that English output unchanged; the Chinese value adds the separator.
  "shall not be liable for incidental, consequential, or special damages including, but not limited to, loss of profits, loss of business opportunity, or personal injury.": " 不承担责任。",
  "Governing Law": "适用法律",
  "This limited warranty is governed by the laws of the State of New Jersey. Any legal action related to this warranty shall be brought exclusively in New Jersey courts. This warranty constitutes the complete and exclusive warranty provided by ": "本有限保修受新泽西州法律管辖。与本保修相关的任何法律诉讼均应仅在新泽西州法院提起。本保修构成由 ",
  ". All other express or implied warranties, including warranties of merchantability and fitness for a particular purpose, are expressly disclaimed.": " 提供的完整且排他的保修。所有其他明示或默示保证，包括适销性和特定用途适用性的保证，均明确予以免除。",
};

export function WarrantySections() {
  const { lang } = useLanguage();
  const z = usePageZh(PAGE_ZH);
  const affiliateLabel = useAffiliatePolicyLabel();
  const clark = policyName(affiliateLabel, "Clark & Son");
  const forevermark = policyName(affiliateLabel, "Forevermark Cabinetry");
  const warrantor = affiliateLabel ?? "TSG";
  return (
    <div className="max-w-3xl mx-auto px-4 py-16">
      <h1 className="text-3xl font-bold text-foreground mb-2">{z("Warranty")}</h1>
      {lang === "zh" ? (
        <p className="mb-6 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          本中文版本仅供参考，如与英文原文有冲突，以英文原文为准。
        </p>
      ) : null}
      <p className="text-sm text-muted-foreground mb-6">
        {z("Manufacturer warranty wording from the return policy page, copied verbatim into its own page. Returns stay on ")}
        <a href="/return-policy" className="underline underline-offset-4">/return-policy</a>
        {z(". Product pages that mention a warranty on a specific item are unchanged.")}
      </p>
      <div className="space-y-10 text-foreground">
        <section>
          <h2 className="text-xl font-semibold mb-1">{z(clark)}{z(" — 5 Year Limited Warranty")}</h2>
          <p className="text-muted-foreground leading-relaxed mb-3">
            {z("Vendor warrants to the original consumer purchaser that cabinetry, door hinges, and drawer glides will be free from defects in material and workmanship under normal use and service for a period of ")}
            <strong className="text-foreground">{z("five (5) years")}</strong>
            {z(" from purchase date (Proof of Purchase is required). This warranty is not transferable and only applicable to product used for residential purposes. Representatives of this cabinet line do not have the authority to change or enlarge this warranty.")}
          </p>
          <p className="text-muted-foreground leading-relaxed mb-3">
            {z("This warranty does not cover normal wear and tear, damage or defects caused by accidents, misuse, abuse, or lack of necessary maintenance; nor does it cover alteration, modification, improper installation, improper handling / storage, environmental conditions, nor any labor expenses.")}
          </p>
          <p className="text-muted-foreground leading-relaxed mb-3">
            {z("Vendor, at our option, may elect to repair or replace with a functionally equivalent product any product covered by this warranty. Some replacement parts are subject to availability and may differ from original parts received. Return of defective product may be required for a replacement to be issued. Repair parts or replacement parts are at the expense of the vendor, but customer shall bear all other expenses. These expenses may include, but are not limited to, cost of removal and re-installation of product, labor expenses, etc.")}
          </p>
          <p className="text-muted-foreground leading-relaxed mb-3">
            {z("Just as no two trees are alike, no two pieces of wood are alike. The variation in color and grain pattern in wood adds to its natural beauty and is not considered an imperfection. Environmental factors, including but not limited to artificial / natural light, moisture, cleaners, smoke, etc., may cause the darkening or mellowing of a cabinet over time. This is a natural process and can be expected. This warranty does not cover the natural aging or darkening / mellowing of wood color, the inherent growth characteristics of, or variation in wood.")}
          </p>
          <p className="text-muted-foreground leading-relaxed mb-3">
            {z("Some cabinet lines feature a glazed finish that accentuates the door and drawer front profiles. This glaze is hand-applied over a stain or paint and may, due to the nature of application, consist of random drips, runs, etc. As glazing is a hand-applied process there will be variations in color and appearance from door to door and cabinet to cabinet. This is not considered a defect and is considered normal with hand-applied finishes.")}
          </p>
          <p className="text-muted-foreground leading-relaxed mb-3">
            {z("It is the nature of wood to expand and contract to varying degrees depending on climate conditions. As a result, cabinet lines with painted surfaces may show fractures in the paint at joints. This is normal and is not considered a defect.")}
          </p>
          <p className="text-muted-foreground leading-relaxed mb-3">
            {z("This warranty is valid only in the United States of America and is not transferable. All implied warranties are limited in duration to the shorter of the period provided by law or the period of this warranty. To the extent permitted by law, this warranty excludes special, incidental, or consequential damages. Some states do not allow the exclusion or limitations of incidental or consequential damages or limitations on how long an implied warranty lasts, so the above limitations or exclusions may not apply to you. This warranty gives you specific legal rights; you may have other rights which vary from state to state.")}
          </p>
          <p className="text-muted-foreground leading-relaxed">
            {z("To exercise this warranty, please contact the supplier from whom you purchased the product. Report, in writing, all defects claimed and include proof of purchase documentation.")}
          </p>
        </section>
        <section>
          <h2 className="text-xl font-semibold mb-1">{z(forevermark)}{z(" — Limited Warranty")}</h2>
          {affiliateLabel ? null : <p className="text-xs text-muted-foreground mb-4">{z("Source: TSG, LLC d/b/a Forevermark Cabinetry")}</p>}
          <p className="text-muted-foreground leading-relaxed mb-4">
            {affiliateLabel ? (
              <>
                {z(affiliateLabel)}
                {z(" offers a limited warranty on cabinetry parts and hardware to the original consumer purchaser. This warranty guarantees that these cabinetry products will be free from manufacturer defects and unavoidable defects in material and workmanship under normal residential use.")}
              </>
            ) : (
              z("Forevermark Cabinetry offers a limited warranty on cabinetry parts and hardware to the original consumer purchaser. This warranty guarantees that these cabinetry products will be free from manufacturer defects and unavoidable defects in material and workmanship under normal residential use.")
            )}
          </p>
          <h3 className="font-semibold mb-2">{z("Warranty Period")}</h3>
          <ul className="list-disc pl-5 space-y-1 text-muted-foreground mb-4">
            <li>
              <strong className="text-foreground">{z("Two (2) to five (5) years")}</strong>
              {z(" from the date of purchase by the original consumer purchaser.")}
            </li>
            <li>
              {z("Cabinets with painted finishes are limited to a ")}
              <strong className="text-foreground">{z("two (2) year")}</strong>
              {z(" warranty.")}
            </li>
            <li>
              {z("This warranty applies only to residential use at the original site of installation and is non-transferable.")}
            </li>
          </ul>
          <h3 className="font-semibold mb-2">{z("What Is Covered")}</h3>
          <p className="text-muted-foreground leading-relaxed mb-4">
            {z("This limited warranty covers manufacturing defects in materials and workmanship under normal use and service. ")}
            {z(affiliateLabel ?? "TSG, LLC d/b/a Forevermark Cabinetry")}
            {z(", at its sole discretion, will repair or replace defective cabinetry or components proven to be defective within the warranty period.")}
          </p>
          <h3 className="font-semibold mb-2">{z("What Is Not Covered")}</h3>
          <ul className="list-disc pl-5 space-y-2 text-muted-foreground mb-4">
            <li>{z("Normal wood characteristics such as variations in grain, color, mineral streaks, knots, or color softening.")}</li>
            <li>{z("Changes due to exposure to sunlight, UV light, aging, or environmental conditions.")}</li>
            <li>{z("Hairline cracks, joint lines, or gaps caused by normal wood movement.")}</li>
            <li>{z("Warpage not exceeding one-quarter inch (1/4\").")}</li>
            <li>{z("Damage caused by misuse, mishandling, abuse, improper installation, modification, improper storage, excess moisture, extreme temperatures, cleaning with abrasive products, accidents, or neglect.")}</li>
            <li>{z("Damage resulting from improper installation or use outside normal residential applications.")}</li>
            <li>{z("Labor costs, removal, installation, transportation, or subsequent damage related to repair or replacement.")}</li>
            <li>{z("Products used in conjunction with countertops, appliances, plumbing fixtures, or other components.")}</li>
          </ul>
          <h3 className="font-semibold mb-2">{z("Wood Disclaimer")}</h3>
          <p className="text-muted-foreground leading-relaxed mb-4">
            {z("These cabinets are constructed from solid wood and wood veneers on plywood. Natural variations in color, grain, and texture are inherent to wood products and are not considered defects. Newly produced cabinets may not match existing cabinetry due to natural aging and color changes.")}
          </p>
          <h3 className="font-semibold mb-2">{z("Inspection & Claims")}</h3>
          <p className="text-muted-foreground leading-relaxed mb-4">
            {z(warrantor)}
            {z(" reserves the right to inspect any alleged defects in the field to determine whether repair or replacement is appropriate. Defective products should not be returned unless expressly requested by ")}
            {z(warrantor)}
            {z(". Photographs may be required for claim evaluation.")}
          </p>
          <h3 className="font-semibold mb-2">{z("Warranty Claims Process")}</h3>
          <p className="text-muted-foreground leading-relaxed mb-4">
            {z("Warranty claims must be submitted through the dealer or distributor from whom the product was purchased. Proof of purchase is required. Claims cannot be submitted directly by the original consumer purchaser to ")}
            {z(forevermark)}
            {z(".")}
          </p>
          <h3 className="font-semibold mb-2">{z("Replacement Policy")}</h3>
          <p className="text-muted-foreground leading-relaxed mb-4">
            {z("If a product is discontinued or unavailable, ")}
            {z(warrantor)}
            {z(" may replace it with a comparable product. Replacement products may differ in appearance from the original and are subject to availability.")}
          </p>
          <h3 className="font-semibold mb-2">{z("Limitation of Liability")}</h3>
          <p className="text-muted-foreground leading-relaxed mb-4">
            {z("This warranty is limited exclusively to repair or replacement of defective products. ")}
            {z(warrantor)}
            {z("shall not be liable for incidental, consequential, or special damages including, but not limited to, loss of profits, loss of business opportunity, or personal injury.")}
          </p>
          <h3 className="font-semibold mb-2">{z("Governing Law")}</h3>
          <p className="text-muted-foreground leading-relaxed">
            {z("This limited warranty is governed by the laws of the State of New Jersey. Any legal action related to this warranty shall be brought exclusively in New Jersey courts. This warranty constitutes the complete and exclusive warranty provided by ")}
            {z(warrantor)}
            {z(". All other express or implied warranties, including warranties of merchantability and fitness for a particular purpose, are expressly disclaimed.")}
          </p>
        </section>
      </div>
    </div>
  );
}

export default function Warranty() {
  const { lang } = useLanguage();
  const z = usePageZh(PAGE_ZH);
  useSeo({
    title: z("Warranty | Old Guys Cabinetry"),
    description: z("Warranty coverage and claim terms for Clark & Son cabinetry and Forevermark Cabinetry, with the manufacturer warranty wording reproduced in full."),
    lang,
  });
  return (
    <PublishedLegalSlot slug="warranty">
      <WarrantySections />
    </PublishedLegalSlot>
  );
}
