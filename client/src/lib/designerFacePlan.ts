import { preferredDoorReferenceUrl, preferredDrawerReferenceUrl } from "@/lib/approvedDoorReference";
import { resolveCabinetFaceImages, type CabinetFacePlan, type DoorStyleFaceInput } from "@shared/doorFaceRecognition";
import { findDlcFinishForStyle } from "@shared/dlcFr26Mapping";
import { hexChoiceKeepsStainedGrain, resolveDoorColor } from "@shared/doorColorResolve";
import { isHickoryDoor, shakerDoorFamily, standardShakerDlFacePlan, type ShakerStyleInput } from "@shared/shakerDoorBlueprint";
import { finishGrainSwatchFacePlan } from "@shared/finishGrainSwatches";
import { isFrameFreeGrainTexture } from "@shared/doorFrontFinish";
import { appliedSlabGrainPlan } from "@shared/slabGrainApply";
import { WIZARD_DOOR_FINISH_STORAGE_KEY, wizardDoorFacePlan, type WizardDoorFinish } from "@shared/walzcraftDesignerPickup";
import {
  effectiveDoorColorSource,
  selectionForStyle,
  styleForDoorColorSource,
  type DoorColorSourceSelection,
} from "@shared/doorColorSourceSelection";
import { PAINT_FINISH } from "@shared/sherwinWilliamsStain";
import { withCheckedDoorImage } from "@/lib/acceptedDoorAppearance";
import { withPretintedStainGrain } from "@/lib/stainGrainTexture";
import { isPrestonDistributor } from "@shared/prestonSampleDoorFace";

export type DesignerFaceStyle = DoorStyleFaceInput & {
  approvedReferenceImageUrl?: string | null;
  approvedVersionId?: number | null;
  /** The official AI (Gemini) profile picture saved in the editor (0281). */
  aiProfileImageUrl?: string | null;
  id?: number | null;
  doorColorSource?: string | null;
  doorColorSourceValue?: unknown;
  doorColorSourceUpdatedAt?: string | Date | null;
  doorColorSourceSelection?: unknown;
  checkedDoorSource?: "uploaded-sample" | "ai-image" | "hex" | "sherwin-williams" | null;
  uploadedSampleHex?: string | null;
  aiImageHex?: string | null;
};

function trimmedImageUrl(value: string | null | undefined): string {
  return value?.trim() ?? "";
}

/** DL finishes that ship a clean, frame-free grain tile (Versa Shaker and the rest). */
export function dlFinishCleanGrainUrl(style: DesignerFaceStyle | null | undefined): string | null {
  const finish = findDlcFinishForStyle(style ?? {});
  if (!finish?.grainFrameFree) return null;
  const grain = (finish.grain ?? "").trim();
  return grain || null;
}

/**
 * True when an accepted render's picture would be a framed door photograph on a plain shaker.
 * The 3D renderer maps such a photo once onto the slab AND onto every rail and stile, so its baked
 * frame lines, shadows and grain doubled the real geometry and read as scratches (Tom, Nov 23
 * 2026). A shaker keeps the DL Shaker blueprint, the finish's grain swatch and the accepted
 * render's COLOR instead; a frame-free grain image is still used as is.
 *
 * A checkmarked photo stays the face for a shaker that has no clean grain of its own.
 * A DL finish with a built-in frame-free grain (Versa Shaker) keeps that grain even when
 * Approved AI image is checkmarked: the live Versa sample is a framed drawer-over-door
 * photograph, and tiling it reprints rails on the doors and the slab sides.
 */
function acceptedPhotoWouldFrameShaker(style: DesignerFaceStyle, accepted: CabinetFacePlan | null): boolean {
  if (!accepted?.doorUrl) return false;
  if (isFrameFreeGrainTexture(accepted.doorUrl)) return false;
  const input = style as ShakerStyleInput;
  if (shakerDoorFamily(input) !== "shaker" || isHickoryDoor(input)) return false;
  // Checkmarked image: keep the photo unless this finish already has clean grain.
  if (style.checkedDoorSource && !dlFinishCleanGrainUrl(style)) return false;
  return true;
}

/**
 * Face plan for a plain shaker with no framed photo: the finish's own grain swatch when it has
 * one, otherwise the DL Shaker blueprint's template grain or paint solid. Color follows
 * `resolveDoorColor` (an accepted render's hex wins), so the accepted look is kept.
 */
function shakerGrainFacePlan(style: DesignerFaceStyle, placement: string | null | undefined): CabinetFacePlan | null {
  const input = style as ShakerStyleInput & DesignerFaceStyle;
  return finishGrainSwatchFacePlan(input, placement)
    ?? standardShakerDlFacePlan(input, placement)
    ?? (findDlcFinishForStyle(style) ? resolveCabinetFaceImages(style, placement) : null);
}

/**
 * The accepted render as a face plan: the signed-off texture on the door, and the
 * color derived from that render. Null unless a run was actually accepted, so a
 * photo that merely sits on the style cannot claim to be an accepted appearance.
 *
 * A wall cabinet shows one door and no drawer, matching the other plans.
 */
export function acceptedRenderFacePlan(
  style: DesignerFaceStyle | null | undefined,
  placement: string | null | undefined,
): CabinetFacePlan | null {
  if (!style || style.approvedVersionId == null) return null;
  const textureUrl = trimmedImageUrl(style.approvedReferenceImageUrl);
  if (!textureUrl) return null;
  const decision = resolveDoorColor({ ...style, approvedVersionId: style.approvedVersionId });
  const wall = (placement ?? "").toLowerCase() === "wall";
  return {
    sourceKind: "legacy-door",
    doorUrl: textureUrl,
    drawerUrl: wall ? null : textureUrl,
    sections: 1,
    drawerTextureApplied: !wall,
    grainRotation: 0,
    acceptedColorHex: decision.appliedHex,
  } as CabinetFacePlan;
}

/**
 * A saved Gemini picture (the official AI profile picture) as a face plan. The
 * picture itself is the door face, and the AI image's own color (sampled from it,
 * or the render hex PR 475 sampled when it was chosen) rides with it, so no other
 * layer recolors the cabinet around it.
 */
/**
 * Kept for callers that need the picture as an IMAGE (the door editor tile), never as a
 * door texture. Deliberately absent from designerFacePlan's chain: see the note there.
 */
export function savedAiPictureFacePlan(
  style: DesignerFaceStyle | null | undefined,
  placement: string | null | undefined,
): CabinetFacePlan | null {
  const textureUrl = trimmedImageUrl(style?.aiProfileImageUrl);
  if (!style || !textureUrl) return null;
  const wall = (placement ?? "").toLowerCase() === "wall";
  return {
    sourceKind: "legacy-door",
    doorUrl: textureUrl,
    drawerUrl: wall ? null : textureUrl,
    sections: 1,
    drawerTextureApplied: !wall,
    grainRotation: 0,
    acceptedColorHex: style.aiImageHex ?? null,
  } as CabinetFacePlan;
}

/**
 * The uploaded sample photo itself as the face, for a checkmarked "Original image"
 * (Tom, Nov 20 2026: the checkmarked image is used as-is). Its sampled color rides
 * with it. Null when the style has no sample photo.
 */
export function uploadedSamplePhotoFacePlan(
  style: DesignerFaceStyle | null | undefined,
  placement: string | null | undefined,
): CabinetFacePlan | null {
  const door = trimmedImageUrl(style?.doorSampleImageUrl) || trimmedImageUrl(style?.thumbnailImageUrl);
  if (!style || !door) return null;
  const drawer = trimmedImageUrl(style.drawerSampleImageUrl);
  const wall = (placement ?? "").toLowerCase() === "wall";
  const split = Boolean(drawer && drawer !== door);
  return {
    sourceKind: split ? "split" : "legacy-door",
    doorUrl: door,
    drawerUrl: wall ? null : split ? drawer : door,
    sections: wall || !split ? 1 : 2,
    drawerTextureApplied: !wall,
    grainRotation: 0,
    acceptedColorHex: style.uploadedSampleHex ?? null,
  } as CabinetFacePlan;
}

/**
 * The image that counts as this style's approved face reference.
 * An explicit approved render wins. Otherwise the uploaded picture shoppers
 * see — the door sample, else the thumbnail — is that reference. Empty strings
 * are ignored. Nothing here rejects a photo for quality or swaps in a bundled
 * texture.
 */
export function designerApprovedFaceUrl(style: DesignerFaceStyle | null | undefined): string | null {
  if (!style) return null;
  const approved = trimmedImageUrl(style.approvedReferenceImageUrl);
  if (approved) return approved;
  const door = trimmedImageUrl(style.doorSampleImageUrl);
  if (door) return door;
  const thumbnail = trimmedImageUrl(style.thumbnailImageUrl);
  return thumbnail || null;
}

/** A one-door read-only store holding a finish record, for reusing the wizard's face plan. */
function singleFinishStorage(styleId: number | string, finish: WizardDoorFinish): Pick<Storage, "getItem"> {
  const value = JSON.stringify({ [String(styleId)]: finish });
  return { getItem: (key: string) => (key === WIZARD_DOOR_FINISH_STORAGE_KEY ? value : null) };
}

/**
 * Face plan for an explicit door color source choice (the one selector in the door
 * editor; docs/rules/DOOR_COLOR_SOURCE_RULE.md). The explicit choice wins over every
 * automatic layer:
 *
 *   original-image     the style's own door and drawer images, with a typed render hex
 *                      and any accepted run removed so neither overrides the photo.
 *   approved-ai-image  the accepted render; with none accepted, the supplier photo.
 *   sherwin-williams   the confirmed chip through the wizard's own paint / stain plan.
 *   hex                the confirmed hex as an opaque paint, unless the door is
 *                      stained wood with its own grain: then the grain stays and
 *                      is tinted toward the hex.
 *
 * It only picks a source. It never starts or changes AI image generation.
 */
export function selectedDoorColorFacePlan(
  style: DesignerFaceStyle,
  placement: string | null | undefined,
  selection: DoorColorSourceSelection,
): CabinetFacePlan | null {
  const effective = effectiveDoorColorSource(selection, style);
  const photoStyle = styleForDoorColorSource(style, { source: "original-image", chosenAt: selection.chosenAt });
  if (effective.source === "original-image") {
    const photo = resolveCabinetFaceImages(photoStyle, placement);
    // A real DL finish keeps its own frame-free grain (tinted to the sample's color by
    // the resolver). Any other style whose plan came back without an image (a
    // substitute solid or grain) shows the checkmarked sample photo itself.
    if (photo.doorUrl && !photo.dlcCrop) return photo;
    if (findDlcFinishForStyle(style)) return photo;
    return uploadedSamplePhotoFacePlan(photoStyle, placement) ?? photo;
  }
  if (effective.source === "approved-ai-image") {
    // An AI-DESCRIBED PICTURE IS NOT A DOOR (Tom, Nov 21 2026: "thats not what image
    // should be"). The profile picture is drawn from a text description - often a line
    // sketch - so texturing a cabinet with it put sketch pages on the doors. The door
    // paints from the colour instead, sampled from that same picture on approval, so the
    // kitchen still follows the approved look without wearing the drawing.
    const approved = acceptedRenderFacePlan(style, placement);
    if (approved && acceptedPhotoWouldFrameShaker(style, approved)) {
      const grain = shakerGrainFacePlan(style, placement);
      if (grain) return grain;
    }
    return approved ?? resolveCabinetFaceImages(photoStyle, placement);
  }
  const key = style.id ?? "selected";
  const hexKeepsGrain = (selection.source === "hex" || selection.source === "paint-brand")
    && hexChoiceKeepsStainedGrain(style);
  if (hexKeepsGrain) {
    // Stained wood with its own grain: the hex is a stain tint, not a flat paint.
    const colored = styleForDoorColorSource({ ...style, id: style.id ?? null }, selection);
    return resolveCabinetFaceImages(colored, placement);
  }
  const finish: WizardDoorFinish | null = selection.source === "sherwin-williams"
    ? { ...selection.color }
    : selection.source === "hex"
      ? { finish: PAINT_FINISH, code: "", label: selection.hex, hex: selection.hex, woodSpecies: null, grainDirection: "none", profileImageUrl: null }
      : selection.source === "paint-brand"
        ? { finish: PAINT_FINISH, code: selection.code, label: `${selection.brand} ${selection.name}`, hex: selection.hex, woodSpecies: null, grainDirection: "none", profileImageUrl: null }
        : null;
  if (!finish) return resolveCabinetFaceImages(photoStyle, placement);
  const colored = styleForDoorColorSource({ ...style, id: style.id ?? null }, selection);
  return wizardDoorFacePlan({ ...colored, id: key as number }, placement, singleFinishStorage(key, finish))
    ?? resolveCabinetFaceImages(photoStyle, placement);
}

/**
 * Face plan for one cabinet.
 *
 * An explicit door color source choice (Original image, Approved AI image, a
 * confirmed Sherwin-Williams chip or a confirmed Hex) is resolved first and wins.
 * With nothing chosen, the order below is unchanged.
 *
 * A door the WalzCraft wizard made or saved is resolved first, by the wizard's own
 * shared module; the Designer shows it without any wizard UI.
 *
 * An explicit approved render is the door texture, unchanged.
 * With no explicit render, the uploaded sample is the face. Recognition still
 * applies that sample, including a separate drawer photo, a combined swatch,
 * and a DL Cabinetry finish crop. A style name or a missing approval never
 * substitutes a generic grain texture.
 */
/**
 * Preston drawer fronts (Tom, Dec 19 2026: the red "NEW" banner does not belong).
 *
 * Several Preston Milestone combined drawer-over-door photos carry a red "NEW" ribbon
 * in the top-left drawer band. Doors crop the lower band (#765), but when a cabinet's
 * plan hands 3D no separate drawer picture, the drawer front samples that top band and
 * shows the ribbon. That happens when the plan is "legacy-door" (an accepted render
 * that is the combined photo, e.g. Treasure Chest, Slim Aston Green), or when a painted
 * shaker blueprint / paint plan carries no drawer image (Sage Breeze) or points the
 * drawer at the combined photo itself (Navy Blue, Aston Green, Aspen White).
 *
 * For a Preston style on a non-wall cabinet, when the style has its own separate drawer
 * photo (different from its door photo, thumbnail and approved image) and the plan's
 * drawer is missing or is one of the style's door pictures, the plan becomes "split"
 * with that clean drawer photo, so DesignTool passes it to the 3D drawer fronts.
 * The door face, color and crop are unchanged. A drawer that already has its own image
 * (a separate drawer photo or a grain tile) is left alone, as are wall cabinets and
 * every non-Preston style (Palermo 540004 keeps its approved image).
 */
function withPrestonCleanDrawerSample(
  style: DesignerFaceStyle | null | undefined,
  placement: string | null | undefined,
  plan: CabinetFacePlan | null,
): CabinetFacePlan | null {
  if (!style || !plan) return plan;
  if ((placement ?? "").toLowerCase() === "wall") return plan;
  if (!isPrestonDistributor(style as { distributorId?: number | null; distributorName?: string | null })) return plan;
  const drawer = trimmedImageUrl(style.drawerSampleImageUrl);
  if (!drawer) return plan;
  const doorPictures = [
    trimmedImageUrl(style.doorSampleImageUrl),
    trimmedImageUrl(style.thumbnailImageUrl),
    trimmedImageUrl(style.approvedReferenceImageUrl),
  ].filter(Boolean);
  // The drawer photo must be a separate file, not the door picture again.
  if (doorPictures.includes(drawer)) return plan;
  const current = trimmedImageUrl(plan.drawerUrl);
  if (current === drawer) return plan;
  const doorUrl = trimmedImageUrl(plan.doorUrl);
  const drawerIsDoorPicture = !current
    || current === doorUrl
    || doorPictures.includes(current);
  if (!drawerIsDoorPicture) return plan;
  return {
    ...plan,
    sourceKind: "split",
    drawerUrl: drawer,
    sections: 2,
    drawerTextureApplied: true,
  };
}

export function designerFacePlan(
  style: DesignerFaceStyle | null | undefined,
  placement: string | null | undefined,
): CabinetFacePlan | null {
  return withPrestonCleanDrawerSample(style, placement, designerFacePlanBeforeDrawerSample(style, placement));
}

function designerFacePlanBeforeDrawerSample(
  style: DesignerFaceStyle | null | undefined,
  placement: string | null | undefined,
): CabinetFacePlan | null {
  const plan = baseDesignerFacePlan(style, placement);
  if (!style || !plan?.dlcCrop?.grainSubstituted) return plan;
  // A stain on a borrowed grain template: swap in the pre-tinted, higher-resolution
  // texture (luminance-preserving tint, best template for the species) once it is built.
  const named = style as DesignerFaceStyle & { woodSpecies?: string | null; finish?: string | null; aliasName?: string | null; ourName?: string | null; grainDirection?: string | null };
  const slug = plan.dlcCrop.slug;
  return withPretintedStainGrain(plan, {
    grainName: slug && slug !== "versa-shaker" ? slug : null,
    species: named.woodSpecies ?? null,
    finishName: [named.finish, named.aliasName, named.ourName].filter(Boolean).join(" ") || null,
    grainDirection: named.grainDirection ?? null,
  });
}

function baseDesignerFacePlan(
  style: DesignerFaceStyle | null | undefined,
  placement: string | null | undefined,
): CabinetFacePlan | null {
  if (!style) return null;
  // The checkmarked source and the door images' own colors ride on the style, so
  // every color read below (grain tint, paint solid, accepted color) follows them.
  style = withCheckedDoorImage(style as never) as DesignerFaceStyle;
  // An explicit, confirmed door color source choice wins (one selector, Tom Nov 12 2026).
  // The server value is the source of truth for every shopper; localStorage is a fallback/cache.
  const selection = selectionForStyle(style);
  if (selection) {
    const chosen = selectedDoorColorFacePlan(style, placement, selection);
    if (chosen) return chosen;
  }
  // A door made or saved through the WalzCraft wizard renders its own profile, grain and
  // color. A door the wizard never touched returns null here and takes the normal path.
  const wizard = wizardDoorFacePlan(style, placement);
  if (wizard) return wizard;
  // Tom's accepted render is the source of truth for the door's appearance: its
  // texture and its derived color. It outranks the DL blueprint, a slab grain, and
  // any catalog photo, because it is the appearance an operator signed off on.
  // Exception (Tom, Nov 23 2026): a framed photo on a plain shaker is not mapped; see
  // acceptedPhotoWouldFrameShaker. The accepted COLOR still applies through resolveDoorColor.
  const accepted = acceptedRenderFacePlan(style, placement);
  if (accepted && !acceptedPhotoWouldFrameShaker(style, accepted)) return accepted;
  const slabGrain = appliedSlabGrainPlan(style);
  if (slabGrain) return slabGrain;
  // A real DL finish keeps its own grain and color. Other 2.75/3 inch shakers
  // still use that blueprint, and do not paint a framed catalog photo on the slab.
  if (findDlcFinishForStyle(style)) return resolveCabinetFaceImages(style, placement);
  // A shaker finish with a real grain swatch in the repo (name match, e.g. EWO) draws that grain
  // through the existing dlcCrop fields; any other finish falls through unchanged.
  const swatch = finishGrainSwatchFacePlan(style as ShakerStyleInput & DesignerFaceStyle, placement);
  if (swatch) return swatch;
  const adopted = standardShakerDlFacePlan(style, placement);
  if (adopted) return adopted;
  // Door color rule (Tom, Nov 11 2026, docs/rules/DOOR_COLOR_SOURCE_RULE.md): the
  // saved library entries are never an automatic COLOR override. A shaker or raised
  // style with no wizard record keeps the library SHAPE (rails, stiles, panel, bevel),
  // which the door profile carries (`designerCatalogDoorProfile`), but its face and
  // color come from the style's own door image below, not from a library solid.
  const explicitApproved = trimmedImageUrl(style.approvedReferenceImageUrl);
  if (!explicitApproved) return resolveCabinetFaceImages(style, placement);

  const doorUrl = preferredDoorReferenceUrl(style);
  const drawerReference = preferredDrawerReferenceUrl(style);
  const wall = (placement ?? "").toLowerCase() === "wall";
  if (drawerReference && doorUrl && drawerReference !== doorUrl) {
    return {
      sourceKind: "split",
      doorUrl,
      drawerUrl: wall ? null : drawerReference,
      sections: wall ? 1 : 2,
      drawerTextureApplied: !wall,
      grainRotation: 0,
    };
  }
  return {
    sourceKind: "legacy-door",
    doorUrl,
    drawerUrl: wall ? null : doorUrl,
    sections: 1,
    drawerTextureApplied: !wall && Boolean(doorUrl),
    grainRotation: 0,
  };
}
