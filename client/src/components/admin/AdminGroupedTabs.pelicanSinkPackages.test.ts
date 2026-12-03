import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { CATALOG_SECTIONS } from "./catalogAdminTabs";

const apiSource = readFileSync(
  resolve(process.cwd(), "client/src/lib/pelicanSinkPackageApi.ts"),
  "utf8",
);

const tabsSource = readFileSync(
  resolve(process.cwd(), "client/src/components/admin/AdminGroupedTabs.tsx"),
  "utf8",
);

describe("Admin Pelican sink package workspace", () => {
  it("keeps the sink + bottom-grid package list reachable from Products & Catalog", () => {
    const pelicanIndex = CATALOG_SECTIONS.findIndex((section) => section.id === "pelican-catalog");
    const packageSection = CATALOG_SECTIONS[pelicanIndex + 1];
    expect(packageSection?.id).toBe("pelican-sink-packages");
    expect(packageSection?.label).toBe("Pelican Sink Packages");
    expect(packageSection?.groups[0]?.leaves[0]).toMatchObject({
      value: "pelican-sink-packages",
      label: "Pelican Sink Packages",
      editors: ["PelicanSinkPackagesAdmin"],
      boundary: "Pelican Sink Packages",
    });

    expect(tabsSource).toContain('import PelicanSinkPackagesAdmin from "@/components/admin/PelicanSinkPackagesAdmin"');
    expect(tabsSource).toContain(
      '<TabsContent value="pelican-sink-packages" className="mt-6"><AdminTabErrorBoundary tabName="Pelican Sink Packages"><PelicanSinkPackagesAdmin /></AdminTabErrorBoundary></TabsContent>',
    );
    // Procedure names match cabinet-backend main. This repo has no AppRouter,
    // so the calls are declared on the client contract rather than trpc.pelican.
    expect(apiSource).toContain("listSinkGridPackages");
    expect(apiSource).toContain("rebuildSinkGridPackages");
    expect(apiSource).toContain("setSinkGridPackageActive");
    expect(apiSource).toContain("sinkGridPackage");
  });
});
