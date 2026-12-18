import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useSeo } from "@/hooks/useSeo";
import { useLanguage } from "@/contexts/LanguageContext";
import { usePageZh } from "@/hooks/usePageZh";
import {
  CATEGORY_GRADIENT,
  pelicanDepartmentFromSlug,
  pelicanFamilyHref,
} from "@/lib/pelican";
import { ArrowLeft, ArrowRight, Layers3, Waves } from "lucide-react";

// Page-local English -> Simplified Chinese copy. Keys are the exact English
// strings rendered by this page (including the Pelican department and product
// family titles/descriptions); English and Spanish keep the originals.
const PAGE_ZH: Record<string, string> = {
  // Shared labels
  "Surfaces & Fixtures": "台面与配件",
  "Pelican surfaces & fixtures": "Pelican 台面与配件",
  "Back to Surfaces": "返回台面与配件",
  "All Surfaces & Fixtures": "全部台面与配件",
  "Department not found": "未找到该专区",
  "That Pelican department does not exist.": "该 Pelican 专区不存在。",
  "Choose a product family": "选择产品系列",
  "Product codes, pricing, and source details remain available on every item.":
    "每件商品仍会显示产品编码、价格与来源信息。",
  "This department is being updated. Please check back shortly.":
    "该专区正在更新，请稍后回来查看。",
  "Browse products": "浏览产品",

  // Pelican departments
  "Kitchen Surfaces": "厨房台面",
  "Countertops, backsplash tile, flooring, and finishing pieces for a kitchen project.":
    "厨房项目所需的台面、防溅墙瓷砖、地板与收尾部件。",
  "Kitchen Fixtures": "厨房配件",
  "Shop sinks, faucets, disposals, and cooking surfaces for the kitchen.":
    "选购厨房水槽、龙头、厨余处理器与烹饪台面。",
  "Bathroom Fixtures": "卫浴配件",
  "Find sinks, faucets, toilets, bidets, and bathing fixtures for a bathroom project.":
    "查找卫浴项目所需的水槽、龙头、马桶、坐便器与沐浴配件。",
  "Bath Surfaces & Enclosures": "卫浴台面与围隔",
  "Build a coordinated shower and bath with tile, surrounds, doors, systems, and accessories.":
    "用瓷砖、围板、门、系统与配件，打造协调统一的淋浴与浴室空间。",

  // Pelican product families
  "Quartz Countertops": "石英石台面",
  "Browse quartz countertop slabs by finish, size, and thickness.":
    "按饰面、尺寸与厚度浏览石英石台面板材。",
  "Backsplash & Wall Tile": "防溅墙与墙砖",
  "Explore mosaic and tile options for kitchen walls and accents.":
    "探索适用于厨房墙面与点缀的马赛克与瓷砖方案。",
  "Flooring": "地板",
  "Shop flooring products for the room under your kitchen project.":
    "选购厨房项目所在空间的地板产品。",
  "Flooring Trim & Transitions": "地板装饰条与过渡条",
  "Find matching trim pieces and transitions for a finished floor edge.":
    "找到与地板边缘收口相配的装饰条与过渡条。",
  "Sinks": "水槽",
  "Browse the available sink collection by type, size, and installation details.":
    "按类型、尺寸与安装方式浏览现有水槽系列。",
  "Faucets": "龙头",
  "Browse faucets and compare finish, fit, and configuration details.":
    "浏览龙头，并比较饰面、适配与配置细节。",
  "Disposals & Sink Accessories": "厨余处理器与水槽配件",
  "Find disposals and practical accessories for a complete sink setup.":
    "找到厨余处理器与实用配件，完善整套水槽配置。",
  "Browse the sink collection by type, dimensions, and installation details.":
    "按类型、尺寸与安装方式浏览水槽系列。",
  "Browse faucet options and compare configurations and finishes.":
    "浏览龙头选项，并比较配置与饰面。",
  "Bathtubs": "浴缸",
  "Freestanding and alcove soaking tubs, kept out of the sink and faucet lists.":
    "独立式与壁龛式泡澡浴缸，不列入水槽与龙头清单。",
  "Toilets & Bidets": "马桶与坐便器",
  "Explore toilet and bidet fixture options for a bathroom build.":
    "探索卫浴项目所需的马桶与坐便器配件选项。",
  "Mosaic & Tile": "马赛克与瓷砖",
  "Browse tile and mosaics for bath walls, floors, and accents.":
    "浏览用于浴室墙面、地面与点缀的瓷砖与马赛克。",
  "Shower & Tub Doors": "淋浴与浴缸门",
  "Explore glass-door and enclosure options for a shower or tub.":
    "探索适用于淋浴或浴缸的玻璃门与围隔选项。",
  "Shower Surrounds": "淋浴围板",
  "Shop surround options for the shower enclosure.":
    "选购淋浴围隔的围板选项。",
  "Shower Systems & Accessories": "淋浴系统与配件",
  "Find shower systems, valves, and finishing accessories.":
    "找到淋浴系统、阀门与收尾配件。",
};

export default function SurfacesDepartment({ departmentSlug, affiliateSlug }: { departmentSlug: string; affiliateSlug?: string }) {
  const { lang } = useLanguage();
  const z = usePageZh(PAGE_ZH);
  const department = pelicanDepartmentFromSlug(departmentSlug);
  const { data: categories, isLoading } = trpc.pelican.categories.useQuery({ scope: "catalog" });
  const available = new Set((categories ?? []).map((category) => category.category));
  const families = department?.families.filter((family) => available.has(family.category)) ?? [];

  useSeo({
    title: department
      ? `${z(department.title)} — ${z("Surfaces & Fixtures")} | Old Guys Cabinetry`
      : `${z("Surfaces & Fixtures")} | Old Guys Cabinetry`,
    description: department ? z(department.description) : undefined,
    lang,
  });

  if (!department) {
    return (
      <div className="container py-16 text-center">
        <Waves className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
        <h1 className="text-2xl font-bold">{z("Department not found")}</h1>
        <p className="mt-2 text-muted-foreground">{z("That Pelican department does not exist.")}</p>
        <Link href={affiliateSlug ? `/store/${affiliateSlug}/surfaces` : "/surfaces"}><Button className="mt-5 gap-2"><ArrowLeft className="h-4 w-4" /> {z("Back to Surfaces")}</Button></Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <section className="border-b border-border/50 bg-muted/40">
        <div className="container py-8">
          <Link href={affiliateSlug ? `/store/${affiliateSlug}/surfaces` : "/surfaces"}>
            <button className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground">
              <ArrowLeft className="h-4 w-4" /> {z("All Surfaces & Fixtures")}
            </button>
          </Link>
          <div className="flex max-w-3xl items-start gap-3">
            <div className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--color-navy)] text-[var(--color-gold)]"><Layers3 className="h-5 w-5" /></div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{z("Pelican surfaces & fixtures")}</p>
              <h1 className="mt-1 font-serif text-3xl font-bold">{z(department.title)}</h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{z(department.description)}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="container py-10">
        <div className="mb-6 max-w-2xl">
          <h2 className="font-serif text-2xl font-bold">{z("Choose a product family")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{z("Product codes, pricing, and source details remain available on every item.")}</p>
        </div>
        {isLoading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {department.families.map((family) => <Skeleton key={family.title} className="h-44 w-full rounded-xl" />)}
          </div>
        ) : families.length === 0 ? (
          <Card className="p-10 text-center text-muted-foreground">{z("This department is being updated. Please check back shortly.")}</Card>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {families.map((family) => (
              <Link key={`${family.category}-${family.subCategory ?? "all"}`} href={affiliateSlug ? pelicanFamilyHref(family).replace("/surfaces", `/store/${affiliateSlug}/surfaces`) : pelicanFamilyHref(family)}>
                <Card className="group h-full border-border/70 p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
                  <div className="h-1.5 w-14 rounded-full" style={{ background: CATEGORY_GRADIENT[family.category] }} />
                  <h3 className="mt-4 text-lg font-bold">{z(family.title)}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{z(family.description)}</p>
                  <div className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-[var(--color-navy)] dark:text-foreground">
                    {z("Browse products")} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
