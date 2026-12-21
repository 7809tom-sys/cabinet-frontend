/**
 * Sink and faucet choices for the cabinet Attributes section.
 *
 * A regular base such as B21 can become a sink base from Attributes. The list
 * is filtered by that cabinet's face width, so a 21" base never offers a sink
 * that needs a 24", 30", or 36" cabinet. Wall and tall cabinets stay out.
 */
import {
  isCornerCabinet,
  isFarmSinkBasePaletteItem,
  isSinkBaseCabinet,
  type PlacedCabinet,
  type RoomData,
  type SinkFixture,
} from "./design";
import {
  isBaseCabinetAttributeAddOnEligible,
  isCornerBaseCabinet,
  isDrawerBaseCabinet,
  cabinetNominalWidthIn,
  type BaseCabinetAddOnTarget,
} from "./baseCabinetAttributeAddOns";
import {
  faucetRowsForBase,
  placeSinkOnBase,
  sinkFamilyForBase,
  sinkRowFitsBase,
  type SinkBaseFaucetRow,
  type SinkBaseSinkRow,
} from "./sinkBaseSelection";
import {
  sinkBaseOpeningWidthIn,
  verifiedPelicanSinkFitsCabinet,
  verifiedPelicanSinkProfileForProduct,
} from "./pelicanFixtureProfiles";
import { isBathroomVanitySinkRow } from "./bathroomVanityCatalog";
import { applyChosenAutoDesignFaucet, removeChosenFaucet, type AutoDesignFaucetProduct } from "./autoDesignFaucet";

export type AttributeSinkCabinet = Pick<
  PlacedCabinet,
  | "uid"
  | "masterCode"
  | "description"
  | "category"
  | "subCategory"
  | "placement"
  | "width"
  | "nominalWidth"
  | "depth"
  | "height"
  | "cornerType"
  | "numberOfDrawers"
> & {
  x?: number;
  y?: number;
  rotation?: number;
};

function addOnTarget(cabinet: AttributeSinkCabinet): BaseCabinetAddOnTarget {
  return {
    placement: cabinet.placement,
    category: cabinet.category,
    subCategory: cabinet.subCategory,
    masterCode: cabinet.masterCode,
    description: cabinet.description,
    isCornerCabinet: isCornerCabinet(cabinet.masterCode, cabinet.description, cabinet.cornerType),
    cornerType: cabinet.cornerType,
    nominalWidth: cabinet.nominalWidth ?? null,
    width: typeof cabinet.width === "number" ? cabinet.width : Number(cabinet.width),
    height: typeof cabinet.height === "number" ? cabinet.height : Number(cabinet.height),
    numberOfDrawers: cabinet.numberOfDrawers,
  };
}

/** Face width used to decide which sinks fit this cabinet. */
export function attributeCabinetWidthIn(cabinet: AttributeSinkCabinet | null | undefined): number {
  if (!cabinet) return 0;
  return cabinetNominalWidthIn({
    nominalWidth: cabinet.nominalWidth ?? null,
    width: typeof cabinet.width === "number" ? cabinet.width : Number(cabinet.width),
  }) || sinkBaseOpeningWidthIn({
    width: Number(cabinet.width ?? 0),
    nominalWidth: cabinet.nominalWidth == null ? null : Number(cabinet.nominalWidth),
  });
}

/**
 * Straight base cabinets and dedicated sink bases can host a sink from
 * Attributes. Wall cabinets, tall pantries, drawer bases, and corners cannot.
 * Narrow straight bases still open the section so a plain note can explain
 * that no catalog sink fits.
 */
export function cabinetCanHostAttributeSink(cabinet: AttributeSinkCabinet | null | undefined): boolean {
  if (!cabinet) return false;
  if ((cabinet.placement ?? "").toLowerCase() !== "base") return false;
  if (isSinkBaseCabinet(cabinet) || isFarmSinkBasePaletteItem(cabinet)) return true;
  const target = addOnTarget(cabinet);
  if (isDrawerBaseCabinet(target) || isCornerBaseCabinet(target)) return false;
  const kind = `${cabinet.category ?? ""} ${cabinet.subCategory ?? ""}`.toLowerCase();
  if (/\bfiller\b|\bpanel\b|\bskin\b|moulding|molding/.test(kind)) return false;
  return attributeCabinetWidthIn(cabinet) > 0;
}

function regularBaseAllowsFarmhouse(cabinet: AttributeSinkCabinet, roomType?: string | null): boolean {
  if (isSinkBaseCabinet(cabinet) || isFarmSinkBasePaletteItem(cabinet)) return false;
  if (sinkFamilyForBase(cabinet, roomType) !== "standard") return false;
  return isBaseCabinetAttributeAddOnEligible(addOnTarget(cabinet));
}

/** True when this catalog sink may be offered on this cabinet from Attributes. */
export function sinkFitsCabinetAttributes(
  row: SinkBaseSinkRow,
  cabinet: AttributeSinkCabinet | null | undefined,
  roomType?: string | null,
): boolean {
  if (!cabinet || !cabinetCanHostAttributeSink(cabinet)) return false;
  if (sinkRowFitsBase(row, cabinet, roomType)) return true;
  if (!regularBaseAllowsFarmhouse(cabinet, roomType)) return false;
  if (isBathroomVanitySinkRow(row)) return false;
  const profile = verifiedPelicanSinkProfileForProduct(row);
  if (!profile) return false;
  if (!(profile.sinkType === "farmhouse" || profile.apronFront === true)) return false;
  return verifiedPelicanSinkFitsCabinet(profile, attributeCabinetWidthIn(cabinet));
}

export function sinksForCabinetAttributes<T extends SinkBaseSinkRow>(
  rows: readonly T[],
  cabinet: AttributeSinkCabinet | null | undefined,
  roomType?: string | null,
): T[] {
  if (!cabinetCanHostAttributeSink(cabinet)) return [];
  return rows.filter((row) => sinkFitsCabinetAttributes(row, cabinet, roomType));
}

export function faucetsForCabinetAttributes<T extends SinkBaseFaucetRow>(
  rows: readonly T[],
  cabinet: AttributeSinkCabinet | null | undefined,
  roomType?: string | null,
): T[] {
  if (!cabinetCanHostAttributeSink(cabinet)) return [];
  return faucetRowsForBase(rows, cabinet, roomType);
}

export function noSinkFitsCabinetNote(cabinet: AttributeSinkCabinet | null | undefined): string | null {
  if (!cabinetCanHostAttributeSink(cabinet)) return null;
  const width = Math.round(attributeCabinetWidthIn(cabinet));
  return `No catalog sink fits this ${width}" cabinet.`;
}

export type AttributeSinkApplyResult =
  | { ok: true; sink: SinkFixture; cabinetPatch: Record<string, unknown> }
  | { ok: false; reason: string };

export function applyAttributeSink(input: {
  cabinet: PlacedCabinet;
  room: RoomData;
  roomType?: string | null;
  product: SinkBaseSinkRow;
  faucet?: SinkBaseFaucetRow | null;
  existingSink?: SinkFixture | null;
}): AttributeSinkApplyResult {
  if (!cabinetCanHostAttributeSink(input.cabinet)) {
    return { ok: false, reason: `${input.cabinet.masterCode} cannot take a sink.` };
  }
  if (!sinkFitsCabinetAttributes(input.product, input.cabinet, input.roomType)) {
    const profile = verifiedPelicanSinkProfileForProduct(input.product);
    const width = Math.round(attributeCabinetWidthIn(input.cabinet));
    return {
      ok: false,
      reason: profile
        ? `${input.product.name} does not fit this ${width}" cabinet.`
        : `${input.product.name} cannot be placed on this cabinet.`,
    };
  }
  const placed = placeSinkOnBase({
    base: input.cabinet,
    room: input.room,
    roomType: input.roomType,
    product: input.product,
    faucet: input.faucet ?? null,
  });
  if (!placed.ok) return placed;
  const sink = input.existingSink?.faucetRemoved
    ? removeChosenFaucet({ ...placed.sink, uid: input.existingSink.uid })
    : input.existingSink
      ? { ...placed.sink, uid: input.existingSink.uid }
      : placed.sink;
  return {
    ok: true,
    sink,
    cabinetPatch: {
      sinkTopType: "sink",
      sinkTopProductId: input.product.id,
      sinkImageUrl: input.product.imageUrl ?? null,
      faucetProductId: sink.faucetRemoved ? null : (sink.pelicanFaucetProductId ?? null),
      faucetImageUrl: sink.faucetRemoved ? null : (sink.pelicanFaucetProductImage ?? null),
      rangeTopImageUrl: null,
      rangeTopFinish: null,
    },
  };
}

export function applyAttributeFaucet(input: {
  sink: SinkFixture;
  faucet: AutoDesignFaucetProduct;
}): AttributeSinkApplyResult {
  const next = applyChosenAutoDesignFaucet(input.sink, input.faucet);
  return {
    ok: true,
    sink: next,
    cabinetPatch: {
      faucetProductId: input.faucet.id,
      faucetImageUrl: input.faucet.imageUrl ?? null,
    },
  };
}

export function removeAttributeFaucet(sink: SinkFixture): { sink: SinkFixture; cabinetPatch: Record<string, unknown> } {
  return {
    sink: removeChosenFaucet(sink),
    cabinetPatch: { faucetProductId: null, faucetImageUrl: null },
  };
}

export function removeAttributeSinkCabinetPatch(): Record<string, unknown> {
  return {
    sinkTopType: null,
    sinkTopProductId: null,
    sinkImageUrl: null,
    faucetProductId: null,
    faucetImageUrl: null,
  };
}
