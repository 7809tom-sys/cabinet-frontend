#!/usr/bin/env node
/**
 * Review payload for the 16 short-name Pelican planks that have no catalog photo.
 *
 * This script does not connect to a database, does not call an API, and does
 * not change the live catalog. It prints the fields an admin import should
 * write at publish time, then exits.
 *
 * Until that import runs, the designer reads the same JSON from
 * client/src/lib/flooringImagelessPlankPhotos.json.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const source = join(dirname(fileURLToPath(import.meta.url)), "../client/src/lib/flooringImagelessPlankPhotos.json");
const rows = JSON.parse(readFileSync(source, "utf8"));

const patch = rows.map((row) => ({
  id: row.id,
  pelicanCode: row.pelicanCode,
  imageUrl: row.cardImageUrl,
  materialImageUrl: row.floorImageUrl,
  designerRenderReady: true,
  hasSwatch: true,
}));

process.stdout.write(`${JSON.stringify({
  note: "Review only. This script does not connect to a database or call an API.",
  publish: "Write imageUrl (picker card), materialImageUrl (flat floor texture), designerRenderReady, and hasSwatch on these existing rows. Leave showInDesigner, the SKU, the name, and the price unchanged. designerRenderReady must be true so the room photo in imageUrl is not tiled on the floor.",
  rows: patch,
}, null, 2)}\n`);
