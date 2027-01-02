import { useLanguage } from "@/contexts/LanguageContext";
import { usePageZh } from "@/hooks/usePageZh";
import { useSeo } from "@/hooks/useSeo";
import { policyName, useAffiliatePolicyLabel } from "@/lib/affiliatePolicyLabel";

// Page-local English -> Simplified Chinese copy for the public Return Policy.
// Keys are the exact English strings this page renders, so English and Spanish
// keep the original wording (usePageZh only translates when the site language
// is 中文). Sentences that interpolate a dynamic supplier/store name are
// rendered from an explicit zh branch below instead of an exact map hit, so the
// supplier name stays dynamic in both languages. Brand names (Old Guys Cabinetry,
// Clark & Son, Forevermark Cabinetry, TSG, LLC), the source domain, the email
// address, the phone number, and industry acronyms (POD, RMA, SKU) stay as-is.
const PAGE_ZH: Record<string, string> = {
  // Header
  "Return Policy & Warranty": "退货政策与保修",
  "Last updated: July 2025": "最后更新：2025 年 7 月",

  // Overview
  "Overview": "概述",
  "Old Guys Cabinetry acts as an authorized dealer for the cabinet manufacturers listed below. All returns, exchanges, and warranty claims are governed directly by the policies of the manufacturer who fulfilled your order, reproduced in full below. Old Guys Cabinetry facilitates the claims process on your behalf and will work with you and the vendor to resolve any issues.":
    "Old Guys Cabinetry 是下列橱柜制造商的授权经销商。所有退货、换货和保修索赔均直接受履行您订单的制造商政策约束，相关政策的全文转载如下。Old Guys Cabinetry 代表您协助处理索赔流程，并将与您及供应商合作解决任何问题。",

  // Clark & Son — Return / Refund Policy
  "Return / Refund Policy": "退货 / 退款政策",
  "Effective 08/01/2022 · Source: clarkandsoninc.com":
    "生效日期：2022/08/01 · 来源：clarkandsoninc.com",
  "You may return most new, unopened items within 30 days of delivery for a full refund or credit. We'll also pay the return shipping costs if the return is a result of our error (you received an incorrect or defective item, etc.). If you did not purchase your merchandise directly from us, you will need to contact the company you made your purchase with and they will file a claim on your behalf.":
    "大多数全新且未拆封的商品可在交货后 30 天内退货，以获得全额退款或抵扣额。如果退货是因我们的失误所致（例如您收到错误或有缺陷的商品），我们也将承担退货运费。如果您并非直接向我们购买商品，您需要联系您购买商品的公司，由他们代您提交索赔。",
  "Return Conditions": "退货条件",
  "For items that are clearly damaged upon receiving them from the carrier you must file a claim immediately with our claims department by filling out the claims form (we will not accept any claims after 72 hours / 3 business days of receiving the order).":
    "对于从承运商处收到时明显损坏的商品，您必须立即填写索赔表向我们理赔部门提交索赔（订单签收后 72 小时 / 3 个工作日后，我们将不再受理任何索赔）。",
  "The claims department will make the decision as to whether you will need to return the items or not. You will be notified by the claims department.":
    "理赔部门将决定您是否需要退回商品。理赔部门将通知您。",
  "If a return is needed, you will receive an RMA form that will need to be attached to any return package. If the RMA document is not returned with the items, your order will not be received and you will not receive a credit for those items.":
    "如果需要退货，您将收到一份 RMA 表格，该表格需要附在任何退货包裹上。如果 RMA 文件未随商品一起退回，您的订单将不会被接收，您也不会获得这些商品的抵扣额。",
  "We do not take back assembled or installed cabinets.":
    "我们不接受已组装或已安装的橱柜退货。",
  "There will be a ": "对于任何退货商品，将收取",
  "restocking fee of thirty percent (30%)": "百分之三十（30%）的补货费",
  " for any items returned if the return is not due to damages.":
    "，前提是退货并非因损坏所致。",

  // Changing and/or Cancelling an Order
  "Changing and/or Cancelling an Order": "更改和/或取消订单",
  "If an order is requested to be changed or cancelled after it has been approved by the customer and gone into fulfillment, there will be a restocking fee of thirty percent (30%) for the items and a new order will be created for the additional items requested.":
    "如果订单在客户批准并进入履行阶段后要求更改或取消，将对商品收取百分之三十（30%）的补货费，并且将为新增的商品创建新订单。",
  "You should expect to receive your refund or credit within four weeks of giving your package to the return shipper. This period includes transit time (5–10 business days), processing time (3–5 business days), and bank processing time (5–10 business days).":
    "您应在将包裹交给退货承运商后的四周内收到退款或抵扣额。该期限包括运输时间（5–10 个工作日）、处理时间（3–5 个工作日）和银行处理时间（5–10 个工作日）。",

  // Things to Include in Your Claim
  "Things to Include in Your Claim": "索赔需包含的材料",
  "Order number(s)": "订单号",
  "Contact person name, email, and phone": "联系人姓名、电子邮件和电话",
  "Photos of any damages": "任何损坏的照片",
  "Photos of how the shipment was received from the carrier":
    "货物从承运商处签收时的照片",
  "The signed POD stating the order was received damaged":
    "注明订单收货时已损坏的签署 POD",
  'The signed receipt stating "Refused Due to Damages" (if applicable)':
    "注明“因损坏拒收”的签署回执（如适用）",
  "Brief description of the damages": "损坏情况的简要说明",
  "Request for the items needed with correct SKUs": "所需商品及正确 SKU 的申请",
  "Specify whether you want a credit or replacement":
    "说明您希望获得抵扣额还是更换",

  // Clark & Son — 5 Year Limited Warranty
  "5 Year Limited Warranty": "5 年有限保修",
  "Vendor warrants to the original consumer purchaser that cabinetry, door hinges, and drawer glides will be free from defects in material and workmanship under normal use and service for a period of ":
    "卖方向原始消费者购买者保证，橱柜、门铰链和抽屉滑轨在正常使用和维护情况下，自购买之日起",
  "five (5) years": "五（5）年",
  " from purchase date (Proof of Purchase is required). This warranty is not transferable and only applicable to product used for residential purposes. Representatives of this cabinet line do not have the authority to change or enlarge this warranty.":
    "内不存在材料和工艺缺陷（需提供购买凭证）。本保修不可转让，仅适用于住宅用途的产品。该橱柜产品线的代表无权更改或扩大本保修。",
  "This warranty does not cover normal wear and tear, damage or defects caused by accidents, misuse, abuse, or lack of necessary maintenance; nor does it cover alteration, modification, improper installation, improper handling / storage, environmental conditions, nor any labor expenses.":
    "本保修不涵盖正常磨损，以及由事故、误用、滥用或缺乏必要维护造成的损坏或缺陷；也不涵盖改动、改装、不当安装、不当搬运 / 存放、环境条件或任何人工费用。",
  "Vendor, at our option, may elect to repair or replace with a functionally equivalent product any product covered by this warranty. Some replacement parts are subject to availability and may differ from original parts received. Return of defective product may be required for a replacement to be issued. Repair parts or replacement parts are at the expense of the vendor, but customer shall bear all other expenses. These expenses may include, but are not limited to, cost of removal and re-installation of product, labor expenses, etc.":
    "卖方可自行选择对本保修涵盖的任何产品进行维修，或用功能相当的产品进行更换。部分更换部件视供应情况而定，可能与收到的原部件不同。签发更换件可能需要退回有缺陷的产品。维修部件或更换部件由卖方承担费用，但客户应承担所有其他费用。这些费用可能包括但不限于产品的拆卸和重新安装费用、人工费用等。",
  "Just as no two trees are alike, no two pieces of wood are alike. The variation in color and grain pattern in wood adds to its natural beauty and is not considered an imperfection. Environmental factors, including but not limited to artificial / natural light, moisture, cleaners, smoke, etc., may cause the darkening or mellowing of a cabinet over time. This is a natural process and can be expected. This warranty does not cover the natural aging or darkening / mellowing of wood color, the inherent growth characteristics of, or variation in wood.":
    "正如没有两棵树完全相同，也没有两块木材完全相同。木材颜色和纹理的差异增添了其自然美感，不应被视为瑕疵。环境因素（包括但不限于人造 / 自然光、湿气、清洁剂、烟雾等）可能导致橱柜随着时间推移变深或变柔和。这是自然过程，可以预期。本保修不涵盖木材颜色的自然老化或变深 / 变柔和、木材固有的生长特征或木材差异。",
  "Some cabinet lines feature a glazed finish that accentuates the door and drawer front profiles. This glaze is hand-applied over a stain or paint and may, due to the nature of application, consist of random drips, runs, etc. As glazing is a hand-applied process there will be variations in color and appearance from door to door and cabinet to cabinet. This is not considered a defect and is considered normal with hand-applied finishes.":
    "部分橱柜系列采用釉面饰面，以突出柜门和抽屉面板的造型。该釉面手工施加在染色或涂漆表面之上，由于施加工艺的特性，可能包含随机的滴痕、流痕等。由于釉面是手工施加工艺，各柜门和各橱柜之间的颜色和外观会存在差异。这不视为缺陷，在手工饰面中属于正常现象。",
  "It is the nature of wood to expand and contract to varying degrees depending on climate conditions. As a result, cabinet lines with painted surfaces may show fractures in the paint at joints. This is normal and is not considered a defect.":
    "木材会因气候条件不同而发生不同程度的膨胀和收缩，这是木材的特性。因此，涂漆表面的橱柜系列可能在接缝处出现漆面开裂。这属于正常现象，不视为缺陷。",
  "This warranty is valid only in the United States of America and is not transferable. All implied warranties are limited in duration to the shorter of the period provided by law or the period of this warranty. To the extent permitted by law, this warranty excludes special, incidental, or consequential damages. Some states do not allow the exclusion or limitations of incidental or consequential damages or limitations on how long an implied warranty lasts, so the above limitations or exclusions may not apply to you. This warranty gives you specific legal rights; you may have other rights which vary from state to state.":
    "本保修仅在美国境内有效，且不可转让。所有默示保证的期限均限于法律规定的期限或本保修期限中较短者。在法律允许的范围内，本保修不包含特殊、附带或后果性损害。部分州不允许排除或限制附带性或后果性损害，也不允许限制默示保证的持续时间，因此上述限制或排除可能不适用于您。本保修赋予您特定的法律权利；您还可能拥有因州而异的其他权利。",
  "To exercise this warranty, please contact the supplier from whom you purchased the product. Report, in writing, all defects claimed and include proof of purchase documentation.":
    "如需行使本保修，请联系您购买该产品的供应商。请以书面形式报告所有声称的缺陷，并附上购买凭证。",

  // Forevermark Cabinetry — Limited Warranty
  "Limited Warranty": "有限保修",
  "Source: TSG, LLC d/b/a Forevermark Cabinetry":
    "来源：TSG, LLC d/b/a Forevermark Cabinetry",
  "Warranty Period": "保修期限",
  "Cabinets with painted finishes are limited to a ": "涂装饰面的橱柜仅限",
  "two (2) year": "两（2）年",
  " warranty.": "保修。",
  "This warranty applies only to residential use at the original site of installation and is non-transferable.":
    "本保修仅适用于原安装地点的住宅用途，且不可转让。",
  "What Is Covered": "保修范围",
  "What Is Not Covered": "不在保修范围内",
  "Normal wood characteristics such as variations in grain, color, mineral streaks, knots, or color softening.":
    "木材的正常特征，例如纹理、颜色、矿物条纹、节疤或颜色变浅的差异。",
  "Changes due to exposure to sunlight, UV light, aging, or environmental conditions.":
    "因暴露于阳光、紫外线、老化或环境条件而发生的变化。",
  "Hairline cracks, joint lines, or gaps caused by normal wood movement.":
    "木材正常移动造成的细裂纹、接缝线或缝隙。",
  'Warpage not exceeding one-quarter inch (1/4").':
    '不超过四分之一英寸（1/4"）的变形。',
  "Damage caused by misuse, mishandling, abuse, improper installation, modification, improper storage, excess moisture, extreme temperatures, cleaning with abrasive products, accidents, or neglect.":
    "因误用、不当搬运、滥用、不当安装、改装、不当存放、湿度过高、极端温度、使用研磨性产品清洁、事故或疏忽造成的损坏。",
  "Damage resulting from improper installation or use outside normal residential applications.":
    "因不当安装或在正常住宅用途之外使用而造成的损坏。",
  "Labor costs, removal, installation, transportation, or subsequent damage related to repair or replacement.":
    "人工费用、拆卸、安装、运输或与维修或更换相关的后续损坏。",
  "Products used in conjunction with countertops, appliances, plumbing fixtures, or other components.":
    "与台面、电器、管道装置或其他部件配合使用的产品。",
  "Wood Disclaimer": "木材免责声明",
  "These cabinets are constructed from solid wood and wood veneers on plywood. Natural variations in color, grain, and texture are inherent to wood products and are not considered defects. Newly produced cabinets may not match existing cabinetry due to natural aging and color changes.":
    "这些橱柜由实木和胶合板上的木饰面制成。颜色、纹理和质地的自然差异是木制品的固有特性，不视为缺陷。由于自然老化和颜色变化，新生产的橱柜可能与现有橱柜不匹配。",
  "Inspection & Claims": "检查与索赔",
  "Warranty Claims Process": "保修索赔流程",
  "Replacement Policy": "更换政策",
  "Limitation of Liability": "责任限制",
  "Governing Law": "适用法律",

  // How to File a Claim
  "How to File a Claim Through Old Guys Cabinetry":
    "如何通过 Old Guys Cabinetry 提交索赔",
  "Email ": "请发送电子邮件至 ",
  " with your order number and a description of the issue.":
    "，并附上您的订单号和问题描述。",
  "Include photos of the item(s), any packaging damage, and your signed delivery receipt.":
    "请附上商品照片、任何包装损坏的照片以及您签署的送货回执。",
  "We will contact the vendor on your behalf and provide a return authorization (RA) number if applicable.":
    "我们将代表您联系供应商，并在适用时提供退货授权（RA）编号。",
  "Ship items back only after receiving written authorization — unauthorized returns may be refused.":
    "仅在收到书面授权后才寄回商品——未经授权的退货可能会被拒收。",
  "Refunds or replacements are processed per the applicable vendor policy above.":
    "退款或更换将根据上述适用的供应商政策处理。",
  "For urgent matters, call us at ": "如有紧急事项，请在营业时间内致电 ",
  " during business hours.": "。",
};

export default function ReturnPolicy() {
  const affiliateLabel = useAffiliatePolicyLabel();
  const { lang } = useLanguage();
  const z = usePageZh(PAGE_ZH);
  useSeo({
    title: lang === "zh" ? "退货政策与保修 | Old Guys Cabinetry" : "Return Policy & Warranty | Old Guys Cabinetry",
    description: lang === "zh"
      ? "Old Guys Cabinetry 橱柜订单的退货、退款、补货费与保修政策。"
      : "Return, refund, restocking-fee, and warranty policies for Old Guys Cabinetry cabinet orders.",
    lang,
    canonical: `${typeof window === "undefined" ? "https://www.oldguyscabinetry.com" : window.location.origin}/return-policy`,
  });
  const clark = policyName(affiliateLabel, "Clark & Son");
  const clarkCabinets = policyName(affiliateLabel, "Clark & Son Cabinets");
  const forevermark = policyName(affiliateLabel, "Forevermark Cabinetry");
  const warrantor = affiliateLabel ?? "TSG";
  return (
    <div className="max-w-3xl mx-auto px-4 py-16">
      <h1 className="text-3xl font-bold text-foreground mb-2">{z("Return Policy & Warranty")}</h1>
      {lang === "zh" ? (
        <p className="mb-6 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          本中文版本仅供参考，如与英文原文有冲突，以英文原文为准。
        </p>
      ) : null}
      <p className="text-sm text-muted-foreground mb-10">{z("Last updated: July 2025")}</p>

      <div className="space-y-10 text-foreground">

        {/* ── Overview ─────────────────────────────────────────────────────── */}
        <section>
          <h2 className="text-xl font-semibold mb-3">{z("Overview")}</h2>
          <p className="text-muted-foreground leading-relaxed">
            {affiliateLabel ? (
              lang === "zh" ? (
                <>{affiliateLabel} 将与您以及履行您订单的制造商合作。制造商的退货与保修条款如下。</>
              ) : (
                <>{affiliateLabel} will work with you and the manufacturer who fulfilled your order. The manufacturer's return and warranty terms are below.</>
              )
            ) : (
              z("Old Guys Cabinetry acts as an authorized dealer for the cabinet manufacturers listed below. All returns, exchanges, and warranty claims are governed directly by the policies of the manufacturer who fulfilled your order, reproduced in full below. Old Guys Cabinetry facilitates the claims process on your behalf and will work with you and the vendor to resolve any issues.")
            )}
          </p>
        </section>

        {/* ── Clark & Son — Return / Refund Policy ─────────────────────────── */}
        <section>
          <h2 className="text-xl font-semibold mb-1">{clarkCabinets} — {z("Return / Refund Policy")}</h2>
          {affiliateLabel ? null : <p className="text-xs text-muted-foreground mb-4">{z("Effective 08/01/2022 · Source: clarkandsoninc.com")}</p>}

          <p className="text-muted-foreground leading-relaxed mb-4">
            {z("You may return most new, unopened items within 30 days of delivery for a full refund or credit. We'll also pay the return shipping costs if the return is a result of our error (you received an incorrect or defective item, etc.). If you did not purchase your merchandise directly from us, you will need to contact the company you made your purchase with and they will file a claim on your behalf.")}
          </p>

          <h3 className="font-semibold mb-2">{z("Return Conditions")}</h3>
          <ol className="list-decimal pl-5 space-y-2 text-muted-foreground mb-4">
            <li>
              {z("For items that are clearly damaged upon receiving them from the carrier you must file a claim immediately with our claims department by filling out the claims form (we will not accept any claims after 72 hours / 3 business days of receiving the order).")}
            </li>
            <li>
              {lang === "zh" ? (
                <>客户必须在送货回执上注明包裹存在损坏，才能获得退款或更换。如果客户未签署 POD（签收单），{clark} 将拒绝您的索赔。</>
              ) : (
                <>
                  The customer must note on the Delivery Receipt that there are damages to the packages to
                  receive a refund or replacement. If the customer does not sign the POD, {clark} will
                  deny your claim.
                </>
              )}
            </li>
            <li>
              {lang === "zh" ? (
                <>对于存在隐蔽损坏的商品（开箱后发现的损坏），您需要在交货后 90 天内提交索赔。如果您要退货，必须在收到订单后 90 天内完成。如果我们未在 90 天内收到退货，您将被收取补发订单的全额费用。如果您未在收到订单后 90 天内提出索赔，{clark} 将拒绝您的索赔。</>
              ) : (
                <>
                  For items with concealed damage (damage noticed after the items are opened) you will need to
                  file a claim within 90 days of delivery. If you are going to return the items, this must be
                  done within 90 days of receiving your order. If we do not receive the return within 90 days,
                  you will be charged the full amount of the replacement order. If you do not open a claim
                  within 90 days of receiving your order, {clark} will deny your claim.
                </>
              )}
            </li>
            <li>
              {z("The claims department will make the decision as to whether you will need to return the items or not. You will be notified by the claims department.")}
            </li>
            <li>
              {z("If a return is needed, you will receive an RMA form that will need to be attached to any return package. If the RMA document is not returned with the items, your order will not be received and you will not receive a credit for those items.")}
            </li>
            <li>{z("We do not take back assembled or installed cabinets.")}</li>
            <li>
              {z("There will be a ")}<strong className="text-foreground">{z("restocking fee of thirty percent (30%)")}</strong>{z(" for any items returned if the return is not due to damages.")}
            </li>
          </ol>

          <h3 className="font-semibold mb-2">{z("Changing and/or Cancelling an Order")}</h3>
          <ol className="list-decimal pl-5 space-y-2 text-muted-foreground mb-4">
            <li>
              {z("If an order is requested to be changed or cancelled after it has been approved by the customer and gone into fulfillment, there will be a restocking fee of thirty percent (30%) for the items and a new order will be created for the additional items requested.")}
            </li>
            <li>
              {z("You should expect to receive your refund or credit within four weeks of giving your package to the return shipper. This period includes transit time (5–10 business days), processing time (3–5 business days), and bank processing time (5–10 business days).")}
            </li>
          </ol>

          <h3 className="font-semibold mb-2">{z("Things to Include in Your Claim")}</h3>
          <ol className="list-decimal pl-5 space-y-2 text-muted-foreground mb-4">
            <li>{z("Order number(s)")}</li>
            <li>{z("Contact person name, email, and phone")}</li>
            <li>{z("Photos of any damages")}</li>
            <li>{z("Photos of how the shipment was received from the carrier")}</li>
            <li>{z("The signed POD stating the order was received damaged")}</li>
            <li>{z('The signed receipt stating "Refused Due to Damages" (if applicable)')}</li>
            <li>{z("Brief description of the damages")}</li>
            <li>{z("Request for the items needed with correct SKUs")}</li>
            <li>{z("Specify whether you want a credit or replacement")}</li>
          </ol>

          <h3 className="font-semibold mb-2">{clark} — {z("5 Year Limited Warranty")}</h3>
          <p className="text-muted-foreground leading-relaxed mb-3">
            {z("Vendor warrants to the original consumer purchaser that cabinetry, door hinges, and drawer glides will be free from defects in material and workmanship under normal use and service for a period of ")}<strong className="text-foreground">{z("five (5) years")}</strong>{z(" from purchase date (Proof of Purchase is required). This warranty is not transferable and only applicable to product used for residential purposes. Representatives of this cabinet line do not have the authority to change or enlarge this warranty.")}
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

        {/* ── Forevermark Cabinetry — Limited Warranty ─────────────────────── */}
        <section>
          <h2 className="text-xl font-semibold mb-1">{forevermark} — {z("Limited Warranty")}</h2>
          {affiliateLabel ? null : <p className="text-xs text-muted-foreground mb-4">{z("Source: TSG, LLC d/b/a Forevermark Cabinetry")}</p>}

          <p className="text-muted-foreground leading-relaxed mb-4">
            {lang === "zh" ? (
              <>{affiliateLabel ?? "Forevermark Cabinetry"} 为橱柜部件和五金件向原始消费者购买者提供有限保修。本保修保证这些橱柜产品在正常住宅使用情况下不存在制造商缺陷以及材料和工艺方面无法避免的缺陷。</>
            ) : (
              <>
                {affiliateLabel ? `${affiliateLabel} offers a limited warranty` : "Forevermark Cabinetry offers a limited warranty"} on cabinetry parts and hardware to the
                original consumer purchaser. This warranty guarantees that these cabinetry products
                will be free from manufacturer defects and unavoidable defects in material and workmanship
                under normal residential use.
              </>
            )}
          </p>

          <h3 className="font-semibold mb-2">{z("Warranty Period")}</h3>
          <ul className="list-disc pl-5 space-y-1 text-muted-foreground mb-4">
            <li>
              {lang === "zh" ? (
                <>自原始消费者购买者购买之日起<strong className="text-foreground">两（2）至五（5）年</strong>。</>
              ) : (
                <>
                  <strong className="text-foreground">Two (2) to five (5) years</strong> from the date of
                  purchase by the original consumer purchaser.
                </>
              )}
            </li>
            <li>
              {z("Cabinets with painted finishes are limited to a ")}<strong className="text-foreground">{z("two (2) year")}</strong>{z(" warranty.")}
            </li>
            <li>
              {z("This warranty applies only to residential use at the original site of installation and is non-transferable.")}
            </li>
          </ul>

          <h3 className="font-semibold mb-2">{z("What Is Covered")}</h3>
          <p className="text-muted-foreground leading-relaxed mb-4">
            {lang === "zh" ? (
              <>本有限保修涵盖正常使用和维护情况下的材料和工艺制造缺陷。{affiliateLabel ?? "TSG, LLC d/b/a Forevermark Cabinetry"} 将自行决定维修或更换在保修期内被证明有缺陷的橱柜或部件。</>
            ) : (
              <>
                This limited warranty covers manufacturing defects in materials and workmanship under normal
                use and service. {affiliateLabel ?? "TSG, LLC d/b/a Forevermark Cabinetry"}, at its sole discretion, will repair
                or replace defective cabinetry or components proven to be defective within the warranty
                period.
              </>
            )}
          </p>

          <h3 className="font-semibold mb-2">{z("What Is Not Covered")}</h3>
          <ul className="list-disc pl-5 space-y-2 text-muted-foreground mb-4">
            <li>{z("Normal wood characteristics such as variations in grain, color, mineral streaks, knots, or color softening.")}</li>
            <li>{z("Changes due to exposure to sunlight, UV light, aging, or environmental conditions.")}</li>
            <li>{z("Hairline cracks, joint lines, or gaps caused by normal wood movement.")}</li>
            <li>{z('Warpage not exceeding one-quarter inch (1/4").')}</li>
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
            {lang === "zh" ? (
              <>{warrantor} 保留实地检查任何声称的缺陷的权利，以确定应进行维修还是更换。除非 {warrantor} 明确要求，否则不应退回有缺陷的产品。索赔评估可能需要提供照片。</>
            ) : (
              <>
                {warrantor} reserves the right to inspect any alleged defects in the field to determine whether
                repair or replacement is appropriate. Defective products should not be returned unless
                expressly requested by {warrantor}. Photographs may be required for claim evaluation.
              </>
            )}
          </p>

          <h3 className="font-semibold mb-2">{z("Warranty Claims Process")}</h3>
          <p className="text-muted-foreground leading-relaxed mb-4">
            {lang === "zh" ? (
              <>保修索赔必须通过购买该产品的经销商或分销商提交。需提供购买凭证。原始消费者购买者不能直接向 {forevermark} 提交索赔。</>
            ) : (
              <>
                Warranty claims must be submitted through the dealer or distributor from whom the product
                was purchased. Proof of purchase is required. Claims cannot be submitted directly by the
                original consumer purchaser to {forevermark}.
              </>
            )}
          </p>

          <h3 className="font-semibold mb-2">{z("Replacement Policy")}</h3>
          <p className="text-muted-foreground leading-relaxed mb-4">
            {lang === "zh" ? (
              <>如果产品已停产或无法供货，{warrantor} 可以用类似产品进行更换。更换产品的外观可能与原产品不同，并视供货情况而定。</>
            ) : (
              <>
                If a product is discontinued or unavailable, {warrantor} may replace it with a comparable product.
                Replacement products may differ in appearance from the original and are subject to
                availability.
              </>
            )}
          </p>

          <h3 className="font-semibold mb-2">{z("Limitation of Liability")}</h3>
          <p className="text-muted-foreground leading-relaxed mb-4">
            {lang === "zh" ? (
              <>本保修仅限于维修或更换有缺陷的产品。{warrantor} 不对附带性、后果性或特殊损害承担责任，包括但不限于利润损失、商业机会损失或人身伤害。</>
            ) : (
              <>
                This warranty is limited exclusively to repair or replacement of defective products. {warrantor}
                shall not be liable for incidental, consequential, or special damages including, but not
                limited to, loss of profits, loss of business opportunity, or personal injury.
              </>
            )}
          </p>

          <h3 className="font-semibold mb-2">{z("Governing Law")}</h3>
          <p className="text-muted-foreground leading-relaxed">
            {lang === "zh" ? (
              <>本有限保修受新泽西州法律管辖。任何与本保修相关的法律诉讼应仅在新泽西州法院提起。本保修构成 {warrantor} 提供的完整且唯一的保修。所有其他明示或暗示的保证，包括适销性和特定用途适用性的保证，均明确予以否认。</>
            ) : (
              <>
                This limited warranty is governed by the laws of the State of New Jersey. Any legal action
                related to this warranty shall be brought exclusively in New Jersey courts. This warranty
                constitutes the complete and exclusive warranty provided by {warrantor}. All other express or
                implied warranties, including warranties of merchantability and fitness for a particular
                purpose, are expressly disclaimed.
              </>
            )}
          </p>
        </section>

        {/* ── How to File a Claim ───────────────────────────────────────────── */}
        <section>
          <h2 className="text-xl font-semibold mb-3">{z("How to File a Claim Through Old Guys Cabinetry")}</h2>
          <ol className="list-decimal pl-5 space-y-2 text-muted-foreground">
            <li>
              {z("Email ")}
              <a href="mailto:sales@oldguyscabinetry.com" className="text-[var(--color-gold)] hover:underline">
                sales@oldguyscabinetry.com
              </a>
              {z(" with your order number and a description of the issue.")}
            </li>
            <li>{z("Include photos of the item(s), any packaging damage, and your signed delivery receipt.")}</li>
            <li>
              {z("We will contact the vendor on your behalf and provide a return authorization (RA) number if applicable.")}
            </li>
            <li>{z("Ship items back only after receiving written authorization — unauthorized returns may be refused.")}</li>
            <li>{z("Refunds or replacements are processed per the applicable vendor policy above.")}</li>
          </ol>
          <p className="text-muted-foreground mt-4">
            {z("For urgent matters, call us at ")}
            <a href="tel:+19418993288" className="text-[var(--color-gold)] hover:underline">
              (941) 899-3288
            </a>
            {z(" during business hours.")}
          </p>
        </section>

      </div>
    </div>
  );
}
