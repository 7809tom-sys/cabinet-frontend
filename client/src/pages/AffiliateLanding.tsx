import { Link } from "wouter";
import { readReferralCode } from "@/hooks/useReferral";
import { affiliateSignupHref, contractorSignInHref, portalSignInHref } from "@/lib/portalSignIn";
import { PortalSignInChooser } from "@/components/auth/PortalSignInChooser";
import { Button } from "@/components/ui/button";
import {
  ArrowRight, Sparkles, Star, TrendingUp, Shield, Palette, Truck,
  PencilRuler, Globe, Users, Package, Store,
} from "lucide-react";
import {
  AFFILIATE_MEMBERSHIP,
  formatMembershipPrice,
  membershipOptionsLabel,
  monthlyMembershipPriceLabel,
} from "@shared/affiliate";
import AffiliateOperatorNotice from "@/components/affiliate/AffiliateOperatorNotice";

export default function AffiliateLanding() {
  const pathname = typeof window === "undefined" ? "/affiliate" : window.location.pathname;
  const search = typeof window === "undefined" ? "" : window.location.search;
  const storedRef = readReferralCode();
  const contractorHref = contractorSignInHref({ pathname, search, storedRef });
  const affiliateHref = portalSignInHref({ portal: "affiliate", pathname, search, storedRef });
  const applyHref = affiliateSignupHref({ pathname, search, storedRef });
  return (
    <div data-testid="affiliate-landing">
      <nav aria-label="Portal sign in" className="border-b border-border bg-background">
        <div className="container flex flex-wrap items-center justify-end gap-x-6 gap-y-2 py-3">
          <Link href={affiliateHref} className="text-sm font-semibold text-[var(--color-navy)] underline underline-offset-4">Affiliate sign in</Link>
          <Link href="/plans" className="text-sm font-semibold text-[var(--color-navy)] underline underline-offset-4">Subscription plans</Link>
          <Link href="/sales-rep/apply" className="text-sm font-semibold text-[var(--color-navy)] underline underline-offset-4">Sales rep application</Link>
          <Link href={contractorHref} className="text-sm font-semibold text-[var(--color-navy)] underline underline-offset-4">Contractor sign in</Link>
        </div>
      </nav>
      {/* Hero */}
      <section className="bg-[var(--color-navy)] text-white">
        <div className="container py-16 md:py-24">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 px-4 py-1.5 text-sm font-medium">
              <Sparkles className="h-4 w-4 text-[var(--color-gold)]" />
              Old Guys Cabinetry Affiliate Program
            </span>
            <h1 className="font-serif text-4xl md:text-5xl lg:text-6xl font-bold mt-6 leading-tight">
              Launch Your Own{" "}
              <span className="text-[var(--color-gold)]">Cabinet Business</span>{" "}
              — Without the Overhead
            </h1>
            <p className="text-white/80 text-lg md:text-xl mt-6 leading-relaxed">
              An annual or monthly membership gives you a fully branded storefront, the 3D Kitchen Designer,
              access to thousands of cabinets and surfaces at trade pricing, and we handle all the fulfillment.
              A single completed kitchen order typically returns more than the membership costs.
            </p>
            <p className="text-white/80 text-base mt-4 leading-relaxed">
              An affiliate is a contractor first: the same trade work, and the same contractor treatment. The difference is that
              an affiliate also owns a website, a branded Old Guys Cabinetry storefront that brings in homeowners and designs. Because of
              that website, an affiliate is expected to sell more than a typical contractor.
            </p>
            <div className="mt-10 flex flex-wrap items-end gap-6">
              <div>
                <div className="font-serif text-4xl md:text-5xl font-bold text-[var(--color-gold)]">
                  {monthlyMembershipPriceLabel()}
                </div>
                <div className="text-white/70 text-sm mt-1">{AFFILIATE_MEMBERSHIP.monthlyMinimumMonths}-month minimum, then month to month</div>
                <div className="font-serif text-3xl font-bold text-white mt-3">
                  or {formatMembershipPrice()}
                  <span className="text-white/70 text-lg ml-2">per {AFFILIATE_MEMBERSHIP.billingPeriod}</span>
                </div>
              </div>
              <div className="flex flex-col gap-3">
                <Link href={applyHref}>
                  <Button size="lg" className="bg-[var(--color-gold)] text-[var(--color-navy)] hover:bg-[var(--color-gold)]/90 font-bold text-base px-8 gap-2">
                    Apply Now <ArrowRight className="h-5 w-5" />
                  </Button>
                </Link>
                <Link href="/affiliate/membership">
                  <Button size="lg" variant="outline" className="border-white/40 bg-transparent text-white hover:bg-white/10 font-bold text-base px-8">
                    Pay membership
                  </Button>
                </Link>
              </div>
            </div>
            <div className="mt-8 max-w-xl text-white">
              <AffiliateOperatorNotice onDark />
              <p className="mt-3 text-sm text-white/70">
                Read the <a href="/affiliate-agreement" className="underline underline-offset-4">Affiliate Agreement</a> before you pay. Applying stays free.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* What You're Actually Buying */}
      <section className="container py-16 md:py-20">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="font-serif text-3xl md:text-4xl font-bold">
            Not Just a Website — A Complete, Ready-to-Run Business
          </h2>
          <p className="text-muted-foreground text-lg mt-4">
            Built independently, this is a multi-thousand-dollar project plus a developer on retainer.
            With Old Guys Cabinetry, you get it all for an annual or monthly membership.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[
            {
              icon: Palette,
              title: "Fully Branded Storefront",
              desc: "Your logo, your colors, your own web address. Customers see YOUR brand — not ours.",
            },
            {
              icon: Package,
              title: "Entire Product Catalog",
              desc: "Thousands of cabinets across dozens of door styles, plus surfaces, faucets, and fixtures — kept current for you.",
            },
            {
              icon: PencilRuler,
              title: "3D Kitchen Designer",
              desc: "Build rooms in 3D, place cabinets, and price jobs instantly. Your customers design their dream kitchen right on your site.",
            },
            {
              icon: Globe,
              title: "Bilingual Experience",
              desc: "Full English + Spanish customer experience built in. Reach more customers without extra work.",
            },
            {
              icon: Shield,
              title: "Hosting, Updates & Support",
              desc: "We handle security, uptime, catalog updates, and technical support — every year, handled for you.",
            },
            {
              icon: Truck,
              title: "We Handle Fulfillment",
              desc: "You sell, we ship. Orders go directly to our supply network and ship to your customer. Zero inventory.",
            },
          ].map((item) => (
            <div key={item.title} className="rounded-xl border border-border bg-card p-6 hover:shadow-md transition-shadow">
              <div className="h-12 w-12 rounded-lg bg-[var(--color-navy)]/10 flex items-center justify-center">
                <item.icon className="h-6 w-6 text-[var(--color-navy)]" />
              </div>
              <h3 className="font-serif text-lg font-bold mt-4">{item.title}</h3>
              <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* The Numbers */}
      <section className="bg-muted/40 py-16 md:py-20">
        <div className="container">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="font-serif text-3xl md:text-4xl font-bold">
              The Math Works in Your Favor
            </h2>
            <p className="text-muted-foreground text-lg mt-4">
              One kitchen order can return more than your membership. Every order after that is profit.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-4xl mx-auto">
            <div className="text-center">
              <div className="font-serif text-3xl md:text-4xl font-bold text-[var(--color-navy)]">
                {membershipOptionsLabel()}
              </div>
              <div className="text-sm text-muted-foreground mt-2">Membership options</div>
            </div>
            <div className="text-center">
              <div className="font-serif text-4xl md:text-5xl font-bold text-emerald-600">
                $2,500+
              </div>
              <div className="text-sm text-muted-foreground mt-2">Average kitchen order margin</div>
            </div>
            <div className="text-center">
              <div className="font-serif text-4xl md:text-5xl font-bold text-[var(--color-gold-ink)]">
                $0
              </div>
              <div className="text-sm text-muted-foreground mt-2">Inventory or shipping costs</div>
            </div>
          </div>

          <div className="mt-12 max-w-2xl mx-auto">
            <div className="rounded-xl border border-border bg-card p-6 md:p-8">
              <div className="flex items-start gap-3">
                <Star className="h-6 w-6 text-[var(--color-gold)] shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-lg">Trade Pricing Built In</div>
                  <p className="text-muted-foreground mt-1">
                    As a member, you order at buying-group pricing across our entire supply network.
                    Set your own markups on every door style. Your margin, your rules.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="container py-16 md:py-20">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="font-serif text-3xl md:text-4xl font-bold">
            Up and Running in Days, Not Months
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 max-w-4xl mx-auto">
          {[
            { step: "1", title: "Apply", desc: "Fill out a quick application" },
            { step: "2", title: "Brand It", desc: "Upload your logo, pick colors" },
            { step: "3", title: "Set Pricing", desc: "Choose your markups" },
            { step: "4", title: "Start Selling", desc: "Share your link & earn" },
          ].map((s) => (
            <div key={s.step} className="text-center">
              <div className="h-12 w-12 rounded-full bg-[var(--color-navy)] text-white font-bold text-lg flex items-center justify-center mx-auto">
                {s.step}
              </div>
              <div className="font-semibold mt-3">{s.title}</div>
              <div className="text-sm text-muted-foreground mt-1">{s.desc}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Who It's For */}
      <section className="bg-[var(--color-navy)] text-white py-16 md:py-20">
        <div className="container">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="font-serif text-3xl md:text-4xl font-bold">
              Built for the Cabinet Trade
            </h2>
            <p className="text-white/70 text-lg mt-4">
              Whether you supply, sell, or refer — there's a membership workflow designed for you.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto">
            {[
              {
                icon: TrendingUp,
                title: "Contractors & Remodelers",
                desc: "Offer cabinets to your clients without managing inventory. Design, quote, and order — all from one platform.",
              },
              {
                icon: Store,
                title: "Kitchen Dealers & Showrooms",
                desc: "Expand your catalog instantly. Access dozens of door styles and surfaces without stocking a single unit.",
              },
              {
                icon: Users,
                title: "Referral Partners",
                desc: "Share your link, earn on every order. No selling required — just connect people to great cabinets.",
              },
            ].map((item) => (
              <div key={item.title} className="rounded-xl border border-white/10 bg-white/5 p-6">
                <item.icon className="h-8 w-8 text-[var(--color-gold)]" />
                <h3 className="font-serif text-lg font-bold mt-4">{item.title}</h3>
                <p className="text-sm text-white/70 mt-2 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="container py-16 md:py-20">
        <div className="rounded-2xl border border-border bg-muted/30 p-8 md:p-12 text-center max-w-3xl mx-auto">
          <h2 className="font-serif text-3xl md:text-4xl font-bold">
            Ready to Start Your Cabinet Business?
          </h2>
          <p className="text-muted-foreground text-lg mt-4 mb-8">
            Join the network. Get your storefront. Start earning.
          </p>
          <div className="flex flex-col items-center justify-center gap-4">
            <Link href={applyHref}>
              <Button size="lg" className="bg-[var(--color-navy)] text-white hover:bg-[var(--color-navy)]/90 font-bold text-base px-8 gap-2">
                Apply to Join <ArrowRight className="h-5 w-5" />
              </Button>
            </Link>
            <div className="w-full max-w-xl text-left">
              <PortalSignInChooser />
              <p className="text-center">
                <Link href={contractorHref} className="text-sm font-semibold text-[var(--color-navy)] underline underline-offset-4">Contractor sign in</Link>
              </p>
            </div>
          </div>
          <p className="text-xs text-muted-foreground mt-6">
            {membershipOptionsLabel()} · Free to apply · No inventory required
          </p>
        </div>
      </section>
    </div>
  );
}

