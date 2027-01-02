import { useMemo, useState } from "react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { trpc } from "@/lib/trpc";
import { trackEvent } from "@/lib/analyticsEvents";
import { toast } from "sonner";
import { CheckCircle2, Loader2, Ruler, PencilRuler } from "lucide-react";
import { COUNTERTOP_MATERIALS, countertopMaterial } from "@/lib/design";
import { COUNTERTOP_INFO, countertopInfo } from "@shared/countertops";
import { useSeo } from "@/hooks/useSeo";
import { useLanguage } from "@/contexts/LanguageContext";
import { usePageZh } from "@/hooks/usePageZh";

// Page-local Simplified Chinese copy for the public Countertops page. Keys are
// the exact English strings rendered by the UI (including the shared
// COUNTERTOP_INFO marketing copy), so `usePageZh` can translate the page
// without touching shared files. English and Spanish get the original text
// back unchanged; unknown strings fall back to English.
const PAGE_ZH: Record<string, string> = {
  // Hero
  "Countertops": "台面",
  "Finish your kitchen with the right countertop": "用合适的台面，为您的厨房收尾。",
  "Explore popular materials and colors, then send us your measurements for a project quote. Countertops are fabricated and installed per job — we quote each one for you.":
    "探索热门材料与颜色，然后把您的尺寸发给我们，获取项目报价。台面按项目加工与安装——我们会为每一份申请单独报价。",
  "Measure in the 3D Designer": "在 3D 设计器中测量",
  // Material gallery
  "Tap a swatch to learn more. These are the same finishes you can preview live on your layout in the 3D Designer.":
    "点击色板了解更多。这些饰面与您在设计器中预览布局时可选的完全相同。",
  "White Quartz": "白色石英石",
  "Carrara Marble": "卡拉拉大理石",
  "Black Granite": "黑色花岗岩",
  "Butcher Block": "实木拼板",
  "Concrete Gray": "混凝土灰",
  "Sand Quartz": "沙色石英石",
  "Engineered stone with a bright, uniform look. Non-porous and low-maintenance — the most popular choice for modern kitchens.":
    "明亮均匀的工程石材。无孔结构、易于打理，是现代厨房最受欢迎的选择。",
  "Classic natural marble with soft gray veining. A timeless, high-end surface that develops character over time.":
    "经典天然大理石，带有柔和的灰色纹理。永不过时的高端台面，随时间推移更显质感。",
  "Dramatic natural granite with deep tones and subtle flecks. Extremely durable and heat resistant.":
    "色彩深邃、细斑隐约的天然花岗岩，气势十足。极为耐用且耐高温。",
  "Warm solid-wood surface that adds a natural, hand-crafted feel. Ideal for islands and prep zones.":
    "温暖的实木台面，增添自然的手工质感。非常适合岛台和备餐区。",
  "Industrial-modern look with a matte, stone-like finish. Customizable and seamless for contemporary spaces.":
    "哑光石材质感，呈现工业现代风格。可定制、无缝拼接，适合当代空间。",
  "Warm neutral engineered stone that pairs with almost any cabinet color. Durable and easy to live with.":
    "温暖中性的工程石材，几乎能搭配任何橱柜颜色。耐用且易于日常使用。",
  "Non-porous, no sealing": "无孔结构，无需密封",
  "Highly scratch & stain resistant": "高度抗刮擦、抗污渍",
  "Consistent color and pattern": "颜色与纹理均匀一致",
  "Natural stone, one-of-a-kind veining": "天然石材，纹理独一无二",
  "Cool surface, great for baking": "表面清凉，适合烘焙",
  "Periodic sealing recommended": "建议定期密封",
  "Heat & scratch resistant": "耐高温、抗刮擦",
  "Natural stone depth": "天然石材的深邃质感",
  "Hides crumbs and water spots": "不易显现碎屑与水渍",
  "Warm, natural wood look": "温暖自然的木质外观",
  "Can be sanded & refinished": "可打磨翻新",
  "Oil periodically to protect": "定期上油保养",
  "Modern matte finish": "现代哑光饰面",
  "Seamless custom pours": "无缝定制浇筑",
  "Seal to resist staining": "密封处理以防污渍",
  "Warm neutral tone": "温暖的中性色调",
  "Non-porous, low-maintenance": "无孔结构，易于打理",
  "Pairs with most door styles": "搭配大多数门板款式",
  // Quote form
  "Request a countertop quote": "申请台面报价",
  "Tell us a little about your project and we'll follow up with pricing. Not sure of your square footage?":
    "请简单介绍您的项目，我们会随后提供价格。不确定面积？",
  "Measure it in the 3D Designer": "在 3D 设计器中测量",
  "Request sent": "申请已发送",
  "Thanks! We received your countertop request and will follow up at":
    "谢谢！我们已收到您的台面申请，并将通过",
  "with pricing.": "与您联系并提供报价。",
  "Send another": "再提交一份",
  "Phone": "电话",
  "Optional": "选填",
  "Edge profile, island, timeline, anything else…": "边缘造型、岛台、时间安排，或其他说明…",
  "Sending…": "发送中…",
  "Countertop quote request sent. We'll be in touch with pricing.":
    "台面报价申请已发送，我们会尽快与您联系并提供价格。",
  "Could not send the request. Please try again.": "无法发送申请，请重试。",
  "Please enter a valid email so we can send your quote.": "请输入有效的电子邮件地址，以便我们发送报价。",
  "Add the homeowner's full address: street, city, state and ZIP.":
    "请填写房主的完整地址：街道、城市、州和邮编。",
  "Installation address (homeowner) *": "安装地址（房主）*",
  "The fabrication shop needs a real address to deliver to.": "加工厂需要真实地址才能配送。",
  "Street address": "街道地址",
  "Apt, suite, unit (optional)": "公寓、套房、单元（选填）",
  "Address line 2": "地址第二行",
  "City": "城市",
  "State": "州",
  "ZIP": "邮编",
  "e.g. 45": "例如 45",
};

// A swatch tile rendering the real material fill/edge/speckle from design.ts so
// what shoppers see here matches the Design Tool render.
function Swatch({ id, selected, onSelect }: { id: string; selected: boolean; onSelect: () => void }) {
  const m = countertopMaterial(id);
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`relative h-28 w-full overflow-hidden rounded-lg border-2 transition-all duration-150 active:scale-[0.98] ${
        selected ? "border-[var(--color-gold)] ring-2 ring-[var(--color-gold)]/30" : "border-border hover:border-foreground/30"
      }`}
      style={{ backgroundColor: m.fill }}
    >
      {/* front lip */}
      <span className="absolute inset-x-0 bottom-0 h-3" style={{ backgroundColor: m.edge }} />
      {/* speckle hint */}
      {m.speckle && (
        <span
          className="absolute inset-0 opacity-40"
          style={{
            backgroundImage: `radial-gradient(${m.speckle} 1px, transparent 1.5px)`,
            backgroundSize: "10px 10px",
          }}
        />
      )}
      {selected && (
        <CheckCircle2 className="absolute right-2 top-2 h-5 w-5 text-[var(--color-gold)] drop-shadow" />
      )}
    </button>
  );
}

export default function Countertops() {
  const { t, lang } = useLanguage();
  const z = usePageZh(PAGE_ZH);
  const [selectedId, setSelectedId] = useState<string>(COUNTERTOP_MATERIALS[0].id);
  const selectedInfo = useMemo(() => countertopInfo(selectedId), [selectedId]);

  useSeo({
    title: lang === "zh"
      ? "厨房台面 — 石英石、花岗岩、大理石等"
      : t("seo_countertops_t"),
    description: lang === "zh"
      ? "浏览厨房台面材料与颜色——石英石、花岗岩、大理石、实木与混凝土——并按项目申请台面报价。"
      : t("seo_countertops_d"),
    lang,
  });

  // Quote form state
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [line1, setLine1] = useState("");
  const [line2, setLine2] = useState("");
  const [city, setCity] = useState("");
  const [stateCode, setStateCode] = useState("");
  const [zip, setZip] = useState("");
  const [material, setMaterial] = useState<string>(countertopMaterial(selectedId).name);
  const [sqft, setSqft] = useState("");
  const [notes, setNotes] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const submit = trpc.design.requestCountertopQuote.useMutation({
    onSuccess: () => {
      setSubmitted(true);
      trackEvent("generate_lead", { lead_type: "countertop_quote" });
      toast.success(z(t("ct_quote_sent_toast")));
    },
    onError: (e) => toast.error(e.message || z(t("ct_send_err"))),
  });

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  // The fabrication shop has to deliver the finished top, so the address is required.
  const addressComplete = line1.trim().length >= 4
    && city.trim().length >= 2
    && stateCode.trim().length === 2
    && zip.replace(/\D/g, "").length >= 5;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!emailValid) {
      toast.error(z(t("ct_valid_email_err")));
      return;
    }
    if (!addressComplete) {
      toast.error(z("Add the homeowner's full address: street, city, state and ZIP."));
      return;
    }
    const sqftNum = Number(sqft);
    submit.mutate({
      contactName: name || undefined,
      contactEmail: email,
      contactPhone: phone || undefined,
      zip: zip.trim(),
      jobSiteAddress: {
        line1: line1.trim(),
        line2: line2.trim() || undefined,
        city: city.trim(),
        state: stateCode.trim().toUpperCase(),
        zip: zip.trim(),
      },
      material: material || undefined,
      squareFeet: Number.isFinite(sqftNum) && sqftNum > 0 ? sqftNum : 0,
      linearFeet: 0,
      hasIsland: false,
      notes: notes || undefined,
    });
  }

  function pick(id: string) {
    setSelectedId(id);
    setMaterial(countertopMaterial(id).name);
  }

  return (
    <div className="bg-background">
      {/* Hero */}
      <section className="bg-[var(--color-navy)] text-white">
        <div className="container py-14 md:py-20">
          <p className="text-[var(--color-gold)] font-semibold tracking-wide uppercase text-sm">{z(t("ct_eyebrow"))}</p>
          <h1 className="mt-2 font-serif text-3xl md:text-5xl font-bold max-w-3xl">
            {z(t("ct_hero_title"))}
          </h1>
          <p className="mt-4 max-w-2xl text-white/80 text-lg">
            {z(t("ct_hero_sub"))}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild size="lg" className="bg-[var(--color-gold)] text-[var(--color-navy)] hover:bg-[var(--color-gold)]/90">
              <Link href="/design"><PencilRuler className="mr-2 h-4 w-4" /> {z(t("ct_measure_btn"))}</Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="border-white/40 text-white hover:bg-white/10">
              <a href="#quote"><Ruler className="mr-2 h-4 w-4" /> {t("ct_request_btn")}</a>
            </Button>
          </div>
        </div>
      </section>

      {/* Material gallery */}
      <section className="container py-12 md:py-16">
        <h2 className="font-serif text-2xl md:text-3xl font-bold">{t("ct_materials_title")}</h2>
        <p className="mt-2 text-muted-foreground max-w-2xl">
          {z(t("ct_materials_sub"))}
        </p>

        <div className="mt-8 grid gap-8 lg:grid-cols-[1.2fr_1fr]">
          {/* Swatch grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {COUNTERTOP_INFO.map((m) => (
              <div key={m.id} className="space-y-2">
                <Swatch id={m.id} selected={selectedId === m.id} onSelect={() => pick(m.id)} />
                <p className="text-sm font-medium">{z(m.name)}</p>
              </div>
            ))}
          </div>

          {/* Selected material detail */}
          <Card className="self-start">
            <CardContent className="p-6">
              {selectedInfo ? (
                <>
                  <div
                    className="h-20 w-full rounded-md border border-border"
                    style={{ backgroundColor: countertopMaterial(selectedInfo.id).fill }}
                  />
                  <h3 className="mt-4 font-serif text-xl font-bold">{z(selectedInfo.name)}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{z(selectedInfo.blurb)}</p>
                  <ul className="mt-4 space-y-2">
                    {selectedInfo.highlights.map((h) => (
                      <li key={h} className="flex items-start gap-2 text-sm">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-gold)]" />
                        <span>{z(h)}</span>
                      </li>
                    ))}
                  </ul>
                  <Button asChild className="mt-5 w-full bg-[var(--color-navy)] text-white hover:bg-[var(--color-navy)]/90">
                    <a href="#quote">{t("ct_get_quote_for")} {z(selectedInfo.name)}</a>
                  </Button>
                </>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Quote form */}
      <section id="quote" className="border-t border-border bg-muted/30">
        <div className="container py-12 md:py-16">
          <div className="mx-auto max-w-xl">
            <h2 className="font-serif text-2xl md:text-3xl font-bold text-center">{z(t("ct_form_title"))}</h2>
            <p className="mt-2 text-center text-muted-foreground">
              {z(t("ct_form_sub_a"))} <Link href="/design" className="text-primary underline">{z(t("ct_form_sub_link"))}</Link>.
            </p>

            <Card className="mt-8">
              <CardContent className="p-6">
                {submitted ? (
                  <div className="py-6 text-center space-y-3">
                    <CheckCircle2 className="mx-auto h-12 w-12 text-green-600" />
                    <h3 className="font-serif text-xl font-bold">{z(t("ct_sent_title"))}</h3>
                    <p className="text-muted-foreground">
                      {z(t("ct_sent_body_a"))} {email} {z(t("ct_sent_body_b"))}
                    </p>
                    <Button className="mt-2" onClick={() => setSubmitted(false)}>{z(t("ct_send_another"))}</Button>
                  </div>
                ) : (
                  <form className="grid gap-4" onSubmit={handleSubmit}>
                    <div className="grid gap-1.5">
                      <Label htmlFor="ct-email">{t("ct_email")} *</Label>
                      <Input id="ct-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@email.com" required />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="grid gap-1.5">
                        <Label htmlFor="ct-name">{t("ct_name")}</Label>
                        <Input id="ct-name" value={name} onChange={(e) => setName(e.target.value)} placeholder={z(t("ct_optional"))} />
                      </div>
                      <div className="grid gap-1.5">
                        <Label htmlFor="ct-phone">{z(t("ct_phone"))}</Label>
                        <Input id="ct-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={z(t("ct_optional"))} />
                      </div>
                    </div>
                    <div className="grid gap-3 rounded-lg border border-border p-3">
                      <div>
                        <p className="text-sm font-medium">{z("Installation address (homeowner) *")}</p>
                        <p className="text-xs text-muted-foreground">{z("The fabrication shop needs a real address to deliver to.")}</p>
                      </div>
                      <Input value={line1} onChange={(e) => setLine1(e.target.value)} placeholder={z("Street address")} aria-label={z("Street address")} required />
                      <Input value={line2} onChange={(e) => setLine2(e.target.value)} placeholder={z("Apt, suite, unit (optional)")} aria-label={z("Address line 2")} />
                      <div className="grid grid-cols-2 gap-3">
                        <div className="grid gap-1.5">
                          <Label htmlFor="ct-city">{z("City")}</Label>
                          <Input id="ct-city" value={city} onChange={(e) => setCity(e.target.value)} placeholder={z("City")} required />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="grid gap-1.5">
                            <Label htmlFor="ct-state">{z("State")}</Label>
                            <Input id="ct-state" value={stateCode} onChange={(e) => setStateCode(e.target.value.toUpperCase().slice(0, 2))} placeholder="WI" maxLength={2} required />
                          </div>
                          <div className="grid gap-1.5">
                            <Label htmlFor="ct-zip">{z("ZIP")}</Label>
                            <Input id="ct-zip" value={zip} onChange={(e) => setZip(e.target.value)} placeholder="53186" inputMode="numeric" required />
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="ct-sqft">{t("ct_approx_sqft")}</Label>
                      <Input id="ct-sqft" inputMode="decimal" value={sqft} onChange={(e) => setSqft(e.target.value)} placeholder={z("e.g. 45")} />
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="ct-material">{t("ct_material")}</Label>
                      <Select value={material} onValueChange={setMaterial}>
                        <SelectTrigger id="ct-material">
                          <SelectValue placeholder={t("ct_choose_material")} />
                        </SelectTrigger>
                        <SelectContent>
                          {COUNTERTOP_MATERIALS.map((m) => (
                            <SelectItem key={m.id} value={m.name}>{z(m.name)}</SelectItem>
                          ))}
                          <SelectItem value="Not sure yet">{t("ct_not_sure")}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="ct-notes">{t("ct_notes")}</Label>
                      <Textarea id="ct-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={z(t("ct_notes_ph"))} rows={3} />
                    </div>
                    <Button type="submit" disabled={submit.isPending} className="w-full bg-[var(--color-gold)] text-[var(--color-navy)] hover:bg-[var(--color-gold)]/90">
                      {submit.isPending ? (<><Loader2 className="mr-2 h-4 w-4 animate-spin" /> {z(t("ct_sending"))}</>) : t("ct_request_quote")}
                    </Button>
                  </form>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </section>
    </div>
  );
}
