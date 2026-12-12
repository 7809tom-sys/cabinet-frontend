const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

/** A CSS hex color, not a finish name that happens to contain a hash. */
export function isHexColorCode(value: string | null | undefined): boolean {
  return HEX_COLOR.test((value ?? "").trim());
}

/**
 * Door-style card subtitle.
 *
 * Customers see the profile and any named finish ("Slim Shaker"), never a hex.
 * Staff see the same resolved hex the compare pane and the 3D viewer use, so
 * the card cannot show a second color code from the raw catalog field.
 */
function isProductName(value: string, name: string): boolean {
  const text = value.toLowerCase();
  const product = name.toLowerCase();
  if (!product) return false;
  return text === product || text.startsWith(`${product} (`) || text.startsWith(`${product} ·`);
}

export function doorStyleCardSubtitle(input: {
  /** The card title, so the subtitle does not repeat the product name. */
  name?: string | null;
  doorStyle?: string | null;
  color?: string | null;
  finish?: string | null;
  resolvedHex?: string | null;
  showHex: boolean;
}): string {
  const name = (input.name ?? "").replace(/\s+/g, " ").trim();
  const seen = new Set<string>();
  const parts: string[] = [];
  const add = (value: string | null | undefined, allowHex: boolean) => {
    const text = (value ?? "").replace(/\s+/g, " ").trim();
    if (!text) return;
    const hex = isHexColorCode(text);
    if (hex && !allowHex) return;
    if (!hex && isProductName(text, name)) return;
    const key = text.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    parts.push(hex ? key : text);
  };
  add(input.doorStyle, false);
  add(input.color, false);
  add(input.finish, false);
  if (input.showHex) add(input.resolvedHex, true);
  return parts.join(" · ");
}
