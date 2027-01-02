import { useLanguage } from "@/contexts/LanguageContext";
import { usePageZh } from "@/hooks/usePageZh";
import { useSeo } from "@/hooks/useSeo";
import { PublishedLegalSlot } from "@/components/legal/PublishedLegalSlot";

// Page-local English -> Simplified Chinese copy for the public Privacy Policy.
// Keys are the exact English strings this page renders, so English and Spanish
// keep the original wording (usePageZh only translates when the site language
// is 中文). Keys with a trailing/leading space carry the separator around a
// link so the Chinese sentence joins without an English-style gap. Brand names
// (Old Guys Cabinetry, First Class Flooring & Cabinet Design), the address, and the
// contact details stay as-is, as do Stripe, W-9, SSL/TLS and other legal terms.
const PAGE_ZH: Record<string, string> = {
  // SEO
  "Privacy Policy | Old Guys Cabinetry": "隐私政策 | Old Guys Cabinetry",
  "How Old Guys Cabinetry collects, uses, shares, and protects your personal information.":
    "Old Guys Cabinetry 如何收集、使用、共享和保护您的个人信息。",

  // Header
  "Privacy Policy": "隐私政策",
  "Last updated: July 2025": "最后更新：2025 年 7 月",

  // 1. Who We Are
  "1. Who We Are": "1. 关于我们",
  'Old Guys Cabinetry ("we," "us," or "our") is located at 470 N Tamiami Trail, Osprey, FL 34229. We operate the website oldguyscabinetry.com and related services. This Privacy Policy explains how we collect, use, and protect your personal information.':
    "Old Guys Cabinetry（以下简称“我们”）位于 470 N Tamiami Trail, Osprey, FL 34229。我们运营网站 oldguyscabinetry.com 及相关服务。本隐私政策说明我们如何收集、使用和保护您的个人信息。",

  // 2. Information We Collect
  "2. Information We Collect": "2. 我们收集的信息",
  "We collect information you provide directly to us, including:":
    "我们收集您直接向我们提供的信息，包括：",
  "Account information:": "账户信息：",
  " name, email address, phone number": "姓名、电子邮件地址、电话号码",
  "Order information:": "订单信息：",
  " shipping address, order details, payment information (processed securely via Stripe — we do not store card numbers)":
    "收货地址、订单详情、付款信息（通过 Stripe 安全处理——我们不会存储卡号）",
  "Affiliate information:": "联盟伙伴信息：",
  " business name, tax identification number, government-issued ID (for W-9 compliance)":
    "公司名称、税务识别号、政府签发的身份证件（用于满足 W-9 合规要求）",
  "Communications:": "沟通信息：",
  " messages you send us via email or our contact form":
    "您通过电子邮件或联系表单发送给我们的消息",
  "Usage data:": "使用数据：",
  " pages visited, browser type, IP address, referring URLs (collected automatically)":
    "访问的页面、浏览器类型、IP 地址、来源网址（自动收集）",

  // 3. How We Use Your Information
  "3. How We Use Your Information": "3. 我们如何使用您的信息",
  "To process and fulfill your orders": "处理和履行您的订单",
  "To communicate with you about your orders, account, and our services":
    "就您的订单、账户及我们的服务与您沟通",
  "To process affiliate commissions and issue 1099 tax forms":
    "处理联盟伙伴佣金并开具 1099 税表",
  "To improve our website and services": "改进我们的网站和服务",
  "To comply with legal obligations": "遵守法律义务",
  "To send promotional communications (you may opt out at any time)":
    "发送推广信息（您可随时选择退出）",

  // 4. Sharing Your Information
  "4. Sharing Your Information": "4. 共享您的信息",
  "We do not sell your personal information. We may share your information with:":
    "我们不会出售您的个人信息。我们可能会与以下各方共享您的信息：",
  "Distributors and vendors:": "分销商与供应商：",
  " to fulfill your order (name, shipping address, order details)":
    "用于履行您的订单（姓名、收货地址、订单详情）",
  "Payment processors:": "支付处理商：",
  " Stripe processes payments securely on our behalf":
    "Stripe 代表我们安全地处理付款",
  "Shipping carriers:": "运输承运商：",
  " to deliver your order": "用于配送您的订单",
  "Legal authorities:": "法律主管机关：",
  " when required by law or to protect our rights":
    "在法律规定或为保护我们的权利所需时",

  // 5. Data Security
  "5. Data Security": "5. 数据安全",
  "We use industry-standard security measures including SSL/TLS encryption, secure cloud storage, and access controls to protect your information. Sensitive data such as tax IDs and government IDs are stored encrypted. No method of transmission over the internet is 100% secure, and we cannot guarantee absolute security.":
    "我们采用行业标准的安全措施来保护您的信息，包括 SSL/TLS 加密、安全的云存储和访问控制。税号和政府证件等敏感数据均以加密方式存储。任何互联网传输方式都不可能 100% 安全，我们也无法保证绝对安全。",

  // 6. Cookies
  "6. Cookies": "6. Cookie",
  "We use cookies and similar technologies to maintain your session, remember your preferences, and analyze site traffic. You can control cookies through your browser settings. Disabling cookies may affect some functionality of our website.":
    "我们使用 Cookie 及类似技术来维持您的会话、记住您的偏好并分析网站流量。您可以通过浏览器设置控制 Cookie。禁用 Cookie 可能会影响我们网站的部分功能。",

  // 7. Your Rights
  "7. Your Rights": "7. 您的权利",
  "You have the right to:": "您有权：",
  "Access the personal information we hold about you":
    "访问我们持有的关于您的个人信息",
  "Request correction of inaccurate information": "要求更正不准确的信息",
  "Request deletion of your account and associated data":
    "要求删除您的账户及相关数据",
  "Opt out of marketing communications": "选择退出营销信息",
  "To exercise these rights, contact us at ":
    "如需行使上述权利，请通过以下邮箱与我们联系：",
  ".": "。",

  // 8. Children's Privacy
  "8. Children's Privacy": "8. 儿童隐私",
  "Our services are not directed to children under 13. We do not knowingly collect personal information from children under 13. If you believe we have inadvertently collected such information, please contact us immediately.":
    "我们的服务并非面向 13 岁以下儿童。我们不会有意收集 13 岁以下儿童的个人信息。如果您认为我们无意中收集了此类信息，请立即与我们联系。",

  // 9. Changes to This Policy
  "9. Changes to This Policy": "9. 本政策的变更",
  "We may update this Privacy Policy from time to time. We will notify you of significant changes by posting the new policy on this page with an updated date. Continued use of our services after changes constitutes acceptance of the updated policy.":
    "我们可能会不时更新本隐私政策。对于重大变更，我们会通过在本页面发布新政策并注明更新日期来通知您。变更后您继续使用我们的服务，即表示您接受更新后的政策。",

  // 10. Contact
  "10. Contact": "10. 联系我们",
  "For privacy-related questions, contact us at:":
    "如您有与隐私相关的问题，请联系我们：",
};

export default function PrivacyPolicy() {
  const { lang } = useLanguage();
  const z = usePageZh(PAGE_ZH);

  useSeo({
    title: z("Privacy Policy | Old Guys Cabinetry"),
    description: z(
      "How Old Guys Cabinetry collects, uses, shares, and protects your personal information."
    ),
    lang,
  });

  return (
    <PublishedLegalSlot slug="privacy">
    <div className="max-w-3xl mx-auto px-4 py-16">
      <h1 className="text-3xl font-bold text-foreground mb-2">{z("Privacy Policy")}</h1>
      {lang === "zh" ? (
        <p className="mb-6 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          本中文版本仅供参考，如与英文原文有冲突，以英文原文为准。
        </p>
      ) : null}
      <p className="text-sm text-muted-foreground mb-10">{z("Last updated: July 2025")}</p>

      <div className="space-y-8 text-foreground">

        <section>
          <h2 className="text-xl font-semibold mb-3">{z("1. Who We Are")}</h2>
          <p className="text-muted-foreground leading-relaxed">
            {z('Old Guys Cabinetry ("we," "us," or "our") is located at 470 N Tamiami Trail, Osprey, FL 34229. We operate the website oldguyscabinetry.com and related services. This Privacy Policy explains how we collect, use, and protect your personal information.')}
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold mb-3">{z("2. Information We Collect")}</h2>
          <p className="text-muted-foreground leading-relaxed mb-3">{z("We collect information you provide directly to us, including:")}</p>
          <ul className="list-disc pl-5 space-y-2 text-muted-foreground">
            <li><strong className="text-foreground">{z("Account information:")}</strong>{z(" name, email address, phone number")}</li>
            <li><strong className="text-foreground">{z("Order information:")}</strong>{z(" shipping address, order details, payment information (processed securely via Stripe — we do not store card numbers)")}</li>
            <li><strong className="text-foreground">{z("Affiliate information:")}</strong>{z(" business name, tax identification number, government-issued ID (for W-9 compliance)")}</li>
            <li><strong className="text-foreground">{z("Communications:")}</strong>{z(" messages you send us via email or our contact form")}</li>
            <li><strong className="text-foreground">{z("Usage data:")}</strong>{z(" pages visited, browser type, IP address, referring URLs (collected automatically)")}</li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-semibold mb-3">{z("3. How We Use Your Information")}</h2>
          <ul className="list-disc pl-5 space-y-2 text-muted-foreground">
            <li>{z("To process and fulfill your orders")}</li>
            <li>{z("To communicate with you about your orders, account, and our services")}</li>
            <li>{z("To process affiliate commissions and issue 1099 tax forms")}</li>
            <li>{z("To improve our website and services")}</li>
            <li>{z("To comply with legal obligations")}</li>
            <li>{z("To send promotional communications (you may opt out at any time)")}</li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-semibold mb-3">{z("4. Sharing Your Information")}</h2>
          <p className="text-muted-foreground leading-relaxed mb-3">
            {z("We do not sell your personal information. We may share your information with:")}
          </p>
          <ul className="list-disc pl-5 space-y-2 text-muted-foreground">
            <li><strong className="text-foreground">{z("Distributors and vendors:")}</strong>{z(" to fulfill your order (name, shipping address, order details)")}</li>
            <li><strong className="text-foreground">{z("Payment processors:")}</strong>{z(" Stripe processes payments securely on our behalf")}</li>
            <li><strong className="text-foreground">{z("Shipping carriers:")}</strong>{z(" to deliver your order")}</li>
            <li><strong className="text-foreground">{z("Legal authorities:")}</strong>{z(" when required by law or to protect our rights")}</li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-semibold mb-3">{z("5. Data Security")}</h2>
          <p className="text-muted-foreground leading-relaxed">
            {z("We use industry-standard security measures including SSL/TLS encryption, secure cloud storage, and access controls to protect your information. Sensitive data such as tax IDs and government IDs are stored encrypted. No method of transmission over the internet is 100% secure, and we cannot guarantee absolute security.")}
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold mb-3">{z("6. Cookies")}</h2>
          <p className="text-muted-foreground leading-relaxed">
            {z("We use cookies and similar technologies to maintain your session, remember your preferences, and analyze site traffic. You can control cookies through your browser settings. Disabling cookies may affect some functionality of our website.")}
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold mb-3">{z("7. Your Rights")}</h2>
          <p className="text-muted-foreground leading-relaxed mb-3">{z("You have the right to:")}</p>
          <ul className="list-disc pl-5 space-y-2 text-muted-foreground">
            <li>{z("Access the personal information we hold about you")}</li>
            <li>{z("Request correction of inaccurate information")}</li>
            <li>{z("Request deletion of your account and associated data")}</li>
            <li>{z("Opt out of marketing communications")}</li>
          </ul>
          <p className="text-muted-foreground leading-relaxed mt-3">
            {z("To exercise these rights, contact us at ")}
            <a href="mailto:sales@oldguyscabinetry.com" className="text-[var(--color-gold)] hover:underline">sales@oldguyscabinetry.com</a>{z(".")}
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold mb-3">{z("8. Children's Privacy")}</h2>
          <p className="text-muted-foreground leading-relaxed">
            {z("Our services are not directed to children under 13. We do not knowingly collect personal information from children under 13. If you believe we have inadvertently collected such information, please contact us immediately.")}
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold mb-3">{z("9. Changes to This Policy")}</h2>
          <p className="text-muted-foreground leading-relaxed">
            {z("We may update this Privacy Policy from time to time. We will notify you of significant changes by posting the new policy on this page with an updated date. Continued use of our services after changes constitutes acceptance of the updated policy.")}
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold mb-3">{z("10. Contact")}</h2>
          <p className="text-muted-foreground leading-relaxed">
            {z("For privacy-related questions, contact us at:")}<br />
            Old Guys Cabinetry / First Class Flooring &amp; Cabinet Design<br />
            470 N Tamiami Trail, Osprey, FL 34229<br />
            <a href="mailto:sales@oldguyscabinetry.com" className="text-[var(--color-gold)] hover:underline">sales@oldguyscabinetry.com</a><br />
            <a href="tel:+19418993288" className="text-[var(--color-gold)] hover:underline">(941) 899-3288</a>
          </p>
        </section>
      </div>
    </div>
    </PublishedLegalSlot>
  );
}
