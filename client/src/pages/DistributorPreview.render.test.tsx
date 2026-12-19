import { renderToStaticMarkup } from "react-dom/server";
import { Router } from "wouter";
import { describe, expect, it } from "vitest";
import DistributorPreviewPage, { DEMO_NOTICE, DESIGNER_LINES_NOTE, DistributorDesignerShell, EXAMPLE_BAR_NOTE, FEATURES_COPY, GUIDE_HEADING, GUIDE_STEPS, HERO_COPY, ORDER_STEPS, PITCH_COPY, PRICING_HINT, SHOP_COPY } from "./DistributorPreview";
import { DEMO_FEATURES, FEATURE_SPOTLIGHTS } from "@/lib/demoDistributorFeatures";
import { DEMO_LINES, productsForLine } from "@/lib/demoDistributor";

function render(section?: string, search = "") {
  return renderToStaticMarkup(
    <Router ssrPath={`/distributor-preview/${section ?? ""}`} ssrSearch={search}>
      <DistributorPreviewPage section={section} />
    </Router>,
  );
}

describe("DistributorPreview render", () => {
  it.each(["storefront", "shop", "dashboard", "signup", "features", "auto-design", "contractors", "affiliates", "dealers", undefined, "unknown"])("renders the %s section with one demo notice and the brand", (section) => {
    const html = render(section);
    const storefront = section === "storefront" || section === undefined || section === "unknown";
    if (storefront) {
      expect(html).toContain(EXAMPLE_BAR_NOTE);
      expect(html).toContain("Collapse example note");
      expect(html).not.toContain("Names, prices, orders and leads are placeholders");
    } else {
      expect(html.split(DEMO_NOTICE).length - 1).toBe(1);
    }
    expect(html).not.toContain("Demo price, not a quote");
    expect(html).toContain("Old Guys Cabinetry Demo Distributor");
    expect(html).not.toMatch(/Cabinet Deals|CabinetDealz/);
    expect(html).toContain("Demo Distributor Designer");
  });

  it("opens with a slim example note, then the hero buttons, then the pitch", () => {
    const html = render("storefront");
    expect(HERO_COPY.body).toBe("Browse every cabinet in each line, then plan the whole kitchen in 3D.");
    expect(html).toContain(EXAMPLE_BAR_NOTE);
    expect(html).toContain(PITCH_COPY.headline);
    expect(html).toContain(PITCH_COPY.body);
    expect(html).toContain(PITCH_COPY.cta);
    expect(html).toContain(HERO_COPY.headline);
    expect(html).toContain(HERO_COPY.body);
    expect(html).toContain(HERO_COPY.cta);
    expect(html.indexOf(EXAMPLE_BAR_NOTE)).toBeLessThan(html.indexOf(HERO_COPY.headline));
    expect(html.indexOf(HERO_COPY.cta)).toBeLessThan(html.indexOf(PITCH_COPY.headline));
    for (const line of DEMO_LINES) {
      expect(html).toContain(`Shop ${line.name}`);
      expect(html).toContain(`Design with ${line.name}`);
      expect(html).toContain(`/distributor-preview/design?line=${line.id}`);
    }
  });

  it("explains every section in the 'How this demo works' guide", () => {
    for (const section of ["storefront", "dashboard", "signup"]) {
      const html = render(section);
      expect(html).toContain(GUIDE_HEADING);
      for (const step of GUIDE_STEPS) expect(html).toContain(step.text);
    }
    const home = render("storefront");
    expect(home.indexOf(HERO_COPY.headline)).toBeLessThan(home.indexOf(PITCH_COPY.headline));
    expect(home.indexOf(PITCH_COPY.headline)).toBeLessThan(home.indexOf(GUIDE_HEADING));
  });

  it("shows the selected line's full catalog grouped into Bases, Walls, Talls and Specialties", () => {
    const html = render("shop", "line=raised-panel");
    for (const group of ["Bases", "Walls", "Talls", "Specialties"]) expect(html).toContain(`Raised Panel · ${group}`);
    expect(html).toContain(`${productsForLine("raised-panel").length} cabinets and parts in Raised Panel`);
    // Product cards are links into the designer with their line.
    expect(html).toContain('aria-label="SB36: design with Raised Panel"');
    expect(html).toContain("Design with this line");
    expect(html).toContain("SB36");
    expect(html).toContain("W3630");
    expect(html).not.toContain("OL-B24");
  });

  it("shows the Design, Price, Order strip and clickable line photos", () => {
    const html = render("storefront");
    for (const step of ORDER_STEPS) {
      expect(html).toContain(step.title);
      expect(html).toContain(step.text);
    }
    for (const line of DEMO_LINES) expect(html).toContain(`aria-label="Shop ${line.name}"`);
    expect(html).not.toContain("lucide-box");
  });

  it("shows sinks and faucets with sink-base compatibility on the shop page", () => {
    const html = render("shop");
    expect(html).toContain("Sinks &amp; Faucets");
    expect(html).toContain("Sinks that fit");
    expect(html).toContain("Faucets that fit");
  });

  it("keeps the catalog grid off the front page and links the lines to /distributor-preview/shop", () => {
    const home = render("storefront");
    expect(home).not.toMatch(/ id="catalog"/);
    expect(home).not.toContain("Full catalog by line</h2>");
    expect(home).not.toContain("Sinks that fit");
    expect(home).toContain(SHOP_COPY.heroLink);
    for (const line of DEMO_LINES) expect(home).toContain(`href="/distributor-preview/shop?line=${line.id}"`);
    expect(home).toContain('href="/distributor-preview/shop"'); // nav "Shop" + hero link
    // Front-page order: pitch → hero/line cards → Easy upload → steps → Everything you get.
    const order = [EXAMPLE_BAR_NOTE, HERO_COPY.headline, PITCH_COPY.headline, 'id="easy-upload"', ORDER_STEPS[0].text, 'id="everything-you-get"'];
    for (let i = 1; i < order.length; i++) expect(home.indexOf(order[i - 1])).toBeLessThan(home.indexOf(order[i]));
    // ?line= preselects the line on the shop page.
    expect(render("shop", "line=gray-shaker")).toContain('aria-selected="true"');
  });

  it("shows a quiet sign-in pricing hint on the front page and the shop page", () => {
    const home = render("storefront");
    expect(home).toContain(PRICING_HINT.front);
    expect(home.indexOf(HERO_COPY.headline)).toBeLessThan(home.indexOf(PRICING_HINT.front));
    expect(home.indexOf(PRICING_HINT.front)).toBeLessThan(home.indexOf('id="easy-upload"'));
    expect(render("shop")).toContain(PRICING_HINT.shop);
    expect(home).toContain(`href="${PRICING_HINT.href}"`);
  });

  it("shows every feature on the front-page 'Everything you get' grid and the features page", () => {
    for (const html of [render("storefront"), render("features")]) {
      expect(html).toContain(FEATURES_COPY.headline);
      for (const f of DEMO_FEATURES) expect(html, f.id).toContain(f.name.replace(/&/g, "&amp;"));
    }
  });

  it.each(Object.keys(FEATURE_SPOTLIGHTS))("renders the %s spotlight sub-page", (id) => {
    const html = render(id);
    const spot = FEATURE_SPOTLIGHTS[id as keyof typeof FEATURE_SPOTLIGHTS];
    expect(html).toContain(spot.title);
    for (const point of spot.points) expect(html).toContain(point.replace(/'/g, "&#x27;"));
    expect(html).toContain(`href="${spot.cta.href}"`);
  });

  it("shows the distributor admin with the real admin's group order and its sections by tab", () => {
    const home = render("dashboard");
    expect(home).toContain("Distributor admin");
    const order = ["Sales &amp; Orders", "People", "Products &amp; Catalog", "Pricing", "Operations", "Settings"];
    for (let i = 1; i < order.length; i++) expect(home.indexOf(order[i - 1])).toBeLessThan(home.indexOf(order[i]));
    expect(render("dashboard", "tab=orders")).toContain("DEMO-1042");
    expect(render("dashboard", "tab=contractors")).toContain("Labor analytics");
    expect(render("dashboard", "tab=affiliates")).toContain("Affiliates (distributor-owned)");
    expect(render("dashboard", "tab=crm")).toContain("Opened the shared 3D design link");
    expect(render("dashboard", "tab=store")).toContain("Show prices to the public");
    expect(render("dashboard", "tab=import")).toContain("Download sample spreadsheet");
    expect(render("dashboard", "tab=door-styles")).toContain("Aspen White");
  });

  it("hides every public price by default and shows them with ?pricing=on", () => {
    const off = render("shop");
    expect(off).not.toContain('data-testid="demo-price"');
    expect(off).toContain(PRICING_HINT.shop);
    expect(off).not.toMatch(/Auto Design sink pick[\s\S]*· \$/);
    const on = render("shop", "pricing=on");
    expect(on).toContain('data-testid="demo-price"');
    expect(on).not.toContain(PRICING_HINT.shop);
    expect(render("storefront")).toContain(PRICING_HINT.front);
    const homeOn = render("storefront", "pricing=on");
    expect(homeOn).not.toContain(PRICING_HINT.front);
    expect(homeOn).toContain("Placeholder prices for this example.");
    expect(render("storefront")).not.toContain("Placeholder prices for this example.");
    expect(render("contractors")).not.toContain("/hr");
    expect(render("contractors", "pricing=on")).toContain("/hr");
  });

  it("keeps the signup CTA disabled until terms are agreed", () => {
    const html = render("signup");
    expect(html).toContain("3%–4%");
    expect(html).not.toContain("/become-a-vendor?type=distributor");
  });

  it("wraps the designer in one demo header bar; nothing but the menu before the email form", () => {
    const html = renderToStaticMarkup(
      <Router ssrPath="/distributor-preview/design" ssrSearch="line=gray-shaker">
        <DistributorDesignerShell><div id="designer-slot" /></DistributorDesignerShell>
      </Router>,
    );
    expect(html).toContain("Demo Distributor Designer");
    expect(html).toContain('id="designer-slot"');
    // One header bar, one logo.
    expect(html.match(/<header/g)).toHaveLength(1);
    expect(html.match(/Old Guys Cabinetry Demo Distributor logo/g)).toHaveLength(1);
    // The old second bar and guide sentence are gone.
    expect(html).not.toContain("Line: Gray Shaker");
    expect(html).not.toContain(DESIGNER_LINES_NOTE.replace(/'/g, "&#x27;"));
    expect(html).not.toContain(GUIDE_STEPS[1].text);
    // Save design / Get my price wait until the designer is open (past the email form).
    expect(html).not.toContain('data-testid="designer-get-price"');
    expect(html).not.toContain('data-testid="designer-save"');
    // "Start from an example" sits under the designer slot (the email form), not above it.
    expect(html.indexOf('id="designer-slot"')).toBeLessThan(html.indexOf('data-testid="designer-examples"'));
    // The add-on sales pitch sits with the example strip, under the email form.
    expect(html).toContain(PITCH_COPY.addOns);
  });

  it("pitches add-on sales (countertops and accessories) beyond the 3%–4% cabinet commission", () => {
    expect(PITCH_COPY.addOns).toContain("3%–4% commission on cabinet sales");
    expect(PITCH_COPY.addOns).toContain("countertops and other accessories");
    expect(PITCH_COPY.addOns).not.toMatch(/Pelican|US Cabinet Depot/i);
    expect(PITCH_COPY.addOns.match(/\d+/g)).toEqual(["3", "4"]);
    expect(render("storefront")).toContain(PITCH_COPY.addOns);
    expect(render("signup")).toContain(PITCH_COPY.addOns);
  });
});
