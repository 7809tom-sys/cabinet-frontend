/**
 * Manufacturer meshes for Pelican faucets.
 *
 * The designer still draws every faucet from its measured profile. When this
 * module returns a model, the 3D view loads that mesh and puts it on the deck
 * mount. When it returns nothing, the procedural faucet stays. One mesh covers
 * every finish of a SKU: the file has no materials, and the renderer paints it
 * with the same flat metal color as the procedural faucet.
 */

export type PelicanFaucetSpoutAxis = "-x" | "+x" | "-z" | "+z";

export type PelicanFaucetModel = {
  sku: string;
  glbUrl: string;
  /** Authored units. Y-up, origin at the center of the deck mount. */
  unit: "m";
  /** Horizontal axis the spray head points along in the file. */
  spoutAxis: PelicanFaucetSpoutAxis;
};

export const PELICAN_FAUCET_MODELS: readonly PelicanFaucetModel[] = [
  {
    sku: "PL-8203",
    glbUrl: "/models/pelican/pl-8203.glb",
    unit: "m",
    // Measured from the decimated mesh: the coil arch and spray head run toward
    // -X, and the side pot-filler spout runs toward +Z.
    // The mesh is an AI reconstruction of Pelican's product photo (quadric
    // decimation from 90,816 triangles). Usage rights are still Tom's to
    // confirm, and the spout reach is approximate.
    spoutAxis: "-x",
  },
  {
    sku: "PL-8206",
    glbUrl: "/models/pelican/pl-8206.glb",
    unit: "m",
    // Authored in meters, Y-up, origin at the deck-mount center, arms toward -X.
    // The mesh is a reconstruction from the PL-8206 spec sheet and product photos
    // (straight single-hole body, outer swivel, level arms, pull-down head, side
    // lever). Overall height 10 1/2 in, spout length 9 3/4 in, spout height 9 1/4 in.
    // Usage rights are still Tom's to confirm. One file covers every finish; the
    // procedural articulated-swing arm stays if this file fails to load.
    spoutAxis: "-x",
  },
  {
    sku: "PL-8237",
    glbUrl: "/models/pelican/pl-8237.glb",
    unit: "m",
    // Authored in meters, Y-up, origin at the deck-mount center, spray toward +Z.
    // Quadric-decimated from 96,702 triangles to 15,000. The source mesh is an
    // AI reconstruction of Pelican's product photo. Usage rights are still Tom's
    // to confirm. Official height is 12 13/16 in; spout reach is approximate.
    spoutAxis: "+z",
  },
  {
    sku: "PL-8480",
    glbUrl: "/models/pelican/pl-8480.glb",
    unit: "m",
    // Supplied four-hole bridge assembly: two handle feet, centre spout and
    // side spray. Re-authored from the source file at 1 unit = 1 ft into the
    // designer's metre convention, Y-up, with the deck faces on y = 0 and the
    // origin moved to the centre spout foot. The arch and outlet run toward -X;
    // the side spray sits toward -Z. Overall height is 17 1/2 in.
    spoutAxis: "-x",
  },
  {
    sku: "PL-8330",
    glbUrl: "/models/pelican/pl-8330.glb",
    unit: "m",
    // Author-supplied LOD for the three-hole, 4-inch-centerset vanity faucet.
    // Re-authored to metres, Y-up, deck face at y = 0, origin at the deck-plate
    // centre; spout outlet toward +Z. Overall height is 8 1/8 in from the
    // verified PL-8330 spec; simplified from 332,108 to 20,000 triangles.
    spoutAxis: "+z",
  },
  {
    sku: "PL-8207",
    glbUrl: "/models/pelican/pl-8207.glb",
    unit: "m",
    // Supplied single-hole pull-down mesh. Re-authored to metres, Y-up, deck
    // face at y = 0, origin at the deck-plate centre; the coil arch and spray
    // head run toward +Z. Overall height is 26 1/8 in from the PL-8207 spec;
    // simplified from 80,060 to 19,998 triangles. The photo-generated source is
    // deeper than the published 7 11/16 in reach, so the reach is approximate.
    // One file covers BN and MB.
    spoutAxis: "+z",
  },
];

const MODELS = [...PELICAN_FAUCET_MODELS].sort((a, b) => b.sku.length - a.sku.length);

function normalize(value: string | null | undefined): string {
  return (value ?? "")
    .toUpperCase()
    .replace(/[“”″]/g, "\"")
    .replace(/\s+/g, " ")
    .trim();
}

/** True when `value` names this SKU, with or without a finish suffix. */
export function textNamesPelicanFaucetSku(value: string | null | undefined, sku: string): boolean {
  const text = normalize(value);
  if (!text) return false;
  const escaped = sku.toUpperCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[^A-Z0-9])${escaped}(?:$|[^A-Z0-9])`).test(text);
}

export type PelicanFaucetModelQuery = {
  /** Catalog code, for example "PL-8203 BN". */
  pelicanFaucetCode?: string | null;
  /** Profile id stored on a placed sink, for example "pelican-pl-8203-fountain-pull-down". */
  pelicanFaucetProfileId?: string | null;
  /** Catalog display name. Matched only when it actually contains the SKU. */
  pelicanFaucetProductName?: string | null;
};

/**
 * The mesh to draw for this faucet, or null when the procedural assembly is
 * the right picture. A finish suffix does not change the mesh.
 */
export function designerPelicanFaucetModel(input: PelicanFaucetModelQuery): PelicanFaucetModel | null {
  const fields = [input.pelicanFaucetCode, input.pelicanFaucetProfileId, input.pelicanFaucetProductName];
  for (const model of MODELS) {
    if (fields.some((field) => textNamesPelicanFaucetSku(field, model.sku))) return model;
  }
  return null;
}
