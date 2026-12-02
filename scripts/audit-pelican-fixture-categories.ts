/**
 * Builds docs/pelican-category-audit.csv and the un-run SQL from a public
 * catalog export. The export is not committed. Run:
 *   pnpm exec tsx scripts/audit-pelican-fixture-categories.ts /tmp/pelican-catalog.json
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pelicanCategoryAuditRow } from "../client/src/lib/pelicanCatalogTabs";

type CatalogRow = {
  pelicanCode?: string | null;
  name?: string | null;
  description?: string | null;
  category?: string | null;
  subCategory?: string | null;
};

const source = process.argv[2];
if (!source) {
  console.error("Pass the catalog JSON path.");
  process.exit(1);
}

const rows = JSON.parse(readFileSync(source, "utf8")) as CatalogRow[];
const audited = rows
  .map((row) => pelicanCategoryAuditRow(row))
  .filter((row): row is NonNullable<typeof row> => row != null)
  .sort((left, right) => left.correctCategory.localeCompare(right.correctCategory) || left.sku.localeCompare(right.sku));

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

const csv = [
  "sku,name,current_category,correct_category,reason",
  ...audited.map((row) => [row.sku, row.name, row.currentCategory, row.correctCategory, row.reason].map(csvCell).join(",")),
].join("\n") + "\n";

const moves = audited.filter((row) => row.correctCategory !== "needs review");
const sqlLines = [
  "-- Pelican fixture subcategories. UN-RUN. Do not execute this file against production from the app.",
  "-- Numbered 0293. Paste each statement on its own in the TiDB SQL editor.",
  "--",
  "-- WHAT CHANGES: pelican_products.subCategory only.",
  "-- WHAT DOES NOT CHANGE: category (the markup key), listPrice, yourCost, retailPrice,",
  "-- msrp, sell price, markup rows, or any product row that is not listed here.",
  "-- Glass shower doors and tub doors are not in this file.",
  "--",
  "-- WHY: kitchen faucets, kitchen sinks, bathroom sinks, bathroom faucets, and bathtubs",
  "-- shared Sinks & Faucets / Faucets, Sinks, or Sink & Faucet Accessories. Exact subcategory",
  "-- membership is how the admin tabs and the public family links decide a row.",
  "-- A row with no verified profile is listed in docs/pelican-category-audit.csv as",
  "-- needs review and is not updated here.",
  "--",
  `-- Moves: ${moves.length}. Needs review (not updated): ${audited.length - moves.length}.`,
  "",
];

let previous = "";
for (const row of moves) {
  if (row.correctCategory !== previous) {
    sqlLines.push(`-- ${row.correctCategory}`);
    previous = row.correctCategory;
  }
  const code = row.sku.replace(/'/g, "''");
  const sub = row.correctCategory.replace(/'/g, "''");
  sqlLines.push(
    `UPDATE cabinet_dealz.pelican_products SET subCategory = '${sub}' WHERE pelicanCode = '${code}' AND subCategory <> '${sub}';`,
  );
}
sqlLines.push("");

const root = resolve(import.meta.dirname, "..");
writeFileSync(resolve(root, "docs/pelican-category-audit.csv"), csv);
writeFileSync(resolve(root, "docs/sql/0293_pelican_fixture_subcategories.tidb.sql"), sqlLines.join("\n"));

const byCorrect = new Map<string, number>();
for (const row of audited) byCorrect.set(row.correctCategory, (byCorrect.get(row.correctCategory) ?? 0) + 1);
console.log(JSON.stringify({ rows: audited.length, byCorrect: Object.fromEntries(byCorrect) }, null, 2));
