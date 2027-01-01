/**
 * Dark Caramel (DL-DC, style 600010) sample-matched stain.
 *
 * The catalog grain averages a pink-grey `#896c64`. Retinting that grain from
 * the catalog walnut `#6a4631` toward the uploaded-sample median (`#957159`)
 * brightened every channel and left the kitchen doors rosy and too light.
 *
 * These values were measured from the DL sample photo
 * (https://static.wixstatic.com/media/036bd4_f5976823f3dd46f3b5aa09906768268c~mv2.jpg):
 * door-center panel `#93715b`, frame/stiles `#7d5c47`, whole door `#7f5e46`.
 * Scene lighting lifts the tinted grain, so the albedo target is a deeper
 * amber brown. The lit close-up is what has to land on those sample values.
 */
import { retintGrain } from "./shakerDoorBlueprint";

export const DARK_CARAMEL_STYLE_ID = 600010;
export const DARK_CARAMEL_SLUG = "dark-caramel";
/** Average of `/textures/dlc-fr26/grain/dark-caramel.png`. */
export const DARK_CARAMEL_GRAIN_HEX = "#896c64";
/** Sample photo door-center panel. */
export const DARK_CARAMEL_SAMPLE_PANEL_HEX = "#93715b";
/** Sample photo frame / stiles. */
export const DARK_CARAMEL_SAMPLE_FRAME_HEX = "#7d5c47";
/**
 * Albedo target for the grain tint. Darker and more saturated than the lit
 * sample so the Designer lights land near the sample's measured browns.
 */
export const DARK_CARAMEL_RENDER_HEX = "#825b40";

export function isDarkCaramelFinish(style: {
  id?: number | null;
  ourName?: string | null;
  styleCode?: string | null;
  slug?: string | null;
} | null | undefined): boolean {
  if (!style) return false;
  if (style.id === DARK_CARAMEL_STYLE_ID) return true;
  if ((style.slug ?? "").trim().toLowerCase() === DARK_CARAMEL_SLUG) return true;
  const code = (style.styleCode ?? "").trim().toUpperCase();
  if (code === "DL-DC" || code === "DC") return true;
  return (style.ourName ?? "").trim().toLowerCase() === "dark caramel";
}

/** Tint that pulls the pink-grey Dark Caramel grain to the sample caramel. */
export function darkCaramelSampleTint() {
  return retintGrain(DARK_CARAMEL_GRAIN_HEX, DARK_CARAMEL_RENDER_HEX);
}
