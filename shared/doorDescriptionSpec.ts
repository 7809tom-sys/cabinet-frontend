/**
 * Door build spec read from a door style's AI-written `profileDescription`.
 *
 * Tom, Dec 2 2026, 4:11 AM CT: for a door whose render audit scored 10 and is
 * approved, the description is the source of truth for how the door is built.
 * Per field the precedence is: this spec, then the structured record field, then
 * the existing rules. A field the description does not state, or states as
 * "not visible" / "unknown", is null here and falls through.
 *
 * One exception lives in the renderer, not here: five-piece-flat drawer top and
 * bottom rails are always SHAKER_DRAWER_TOP_BOTTOM_RAIL_IN. A drawer rail the
 * description states is kept in `statedDrawerRailIn` only so it can be reported.
 *
 * Pure text in, plain data out. No imports.
 */

export type DoorDescriptionPanel = "recessed-flat" | "raised" | "slab" | "glass";
export type DoorDescriptionEdge = "square" | "bevel" | "cope-and-stick" | "ogee" | "bead" | "cove" | "roundover" | "chamfer";
export type DoorDescriptionDrawer = "five-piece" | "slab";
export type DoorDescriptionSheen = "matte" | "satin" | "gloss";

export type DoorDescriptionSpec = {
  /** True for a five-piece / framed door, false for a slab or frameless front. */
  framePresent: boolean | null;
  railWidthIn: number | null;
  stileWidthIn: number | null;
  panel: DoorDescriptionPanel | null;
  insideEdgeProfile: DoorDescriptionEdge | null;
  drawerFrontType: DoorDescriptionDrawer | null;
  colorHex: string | null;
  finishSheen: DoorDescriptionSheen | null;
  /** Finish words the description states (e.g. "painted", "PET laminate"), for reference. */
  finish: string | null;
  /** A drawer rail width the description states. Never used to draw (Tom's 1.6 in rule wins). */
  statedDrawerRailIn: number | null;
};

export const EMPTY_DOOR_DESCRIPTION_SPEC: DoorDescriptionSpec = Object.freeze({
  framePresent: null,
  railWidthIn: null,
  stileWidthIn: null,
  panel: null,
  insideEdgeProfile: null,
  drawerFrontType: null,
  colorHex: null,
  finishSheen: null,
  finish: null,
  statedDrawerRailIn: null,
}) as DoorDescriptionSpec;

const NOT_STATED = /^\s*(?:not\s+(?:visible|stated|shown|specified|known|clear|determinable)|unknown|n\/?a|none\s+visible|unclear|cannot\s+(?:be\s+)?(?:see|seen|tell|determine)d?|-+)\s*\.?\s*$/i;

function stated(value: string | null | undefined): string | null {
  const text = (value ?? "").trim();
  if (!text || NOT_STATED.test(text)) return null;
  return text;
}

/** "3", "2.75", "2 1/4", "2-1/4", "2¼", "70 mm" -> inches. */
function parseLength(text: string): number | null {
  const unicode: Record<string, number> = { "¼": 0.25, "½": 0.5, "¾": 0.75, "⅛": 0.125, "⅜": 0.375, "⅝": 0.625, "⅞": 0.875 };
  const m = /(\d+(?:\.\d+)?)(?:(?:\s+|-)(\d+)\/(\d+)|\s*([¼½¾⅛⅜⅝⅞]))?\s*(mm|millimet(?:er|re)s?|cm|in(?:ch(?:es)?)?\b|"|”|″)?/i.exec(text);
  if (!m) return null;
  let value = Number(m[1]);
  if (m[2] && m[3] && Number(m[3]) > 0) value += Number(m[2]) / Number(m[3]);
  if (m[4]) value += unicode[m[4]] ?? 0;
  const unit = (m[5] ?? "").toLowerCase();
  if (unit.startsWith("mm") || unit.startsWith("millimet")) value /= 25.4;
  else if (unit === "cm") value /= 2.54;
  if (!Number.isFinite(value) || value <= 0 || value > 12) return null;
  return Math.round(value * 1000) / 1000;
}

type Line = { key: string; value: string };

/** "1) Style: shaker" / "Frame - present" / "- Panel: flat" -> key/value lines. */
function keyedLines(description: string): Line[] {
  const lines: Line[] = [];
  for (const raw of description.split(/\r?\n|;\s*(?=\d+\)\s)/)) {
    const m = /^\s*(?:\d+[).:]\s*|[-*•]\s*)?([A-Za-z][A-Za-z ,/&()-]{1,60}?)\s*[:–—]\s*(.*)$/.exec(raw);
    if (m) lines.push({ key: m[1]!.toLowerCase().trim(), value: m[2]!.trim() });
  }
  return lines;
}

function lineValue(lines: Line[], test: RegExp, exclude?: RegExp): string | null | undefined {
  const hit = lines.find((line) => test.test(line.key) && !(exclude && exclude.test(line.key)));
  if (!hit) return undefined; // not mentioned
  return stated(hit.value); // null when "not visible"
}

function edgeFrom(text: string): DoorDescriptionEdge | null {
  if (/\bogee\b/i.test(text)) return "ogee";
  if (/\bbead(?:ed|ing)?\b/i.test(text)) return "bead";
  if (/\bcove\b/i.test(text)) return "cove";
  if (/\bround[- ]?over\b|\brounded\b/i.test(text)) return "roundover";
  if (/\bchamfer(?:ed)?\b/i.test(text)) return "chamfer";
  if (/\bbevel(?:ed|led)?\b/i.test(text)) return "bevel";
  if (/\bsquare\b/i.test(text)) return "square";
  if (/\bcope[- ]and[- ]stick\b/i.test(text)) return "cope-and-stick";
  return null;
}

function panelFrom(text: string): DoorDescriptionPanel | null {
  if (/\bglass\b|\bglazed\b|\blite\b/i.test(text)) return "glass";
  if (/\braised\b/i.test(text)) return "raised";
  if (/\brecessed\b|\bflat\s+(?:recessed\s+)?(?:center\s+)?panel\b|\bflat\b/i.test(text)) return "recessed-flat";
  if (/\bslab\b/i.test(text)) return "slab";
  return null;
}

function sheenFrom(text: string): DoorDescriptionSheen | null {
  if (/\bmatte?\b|\bflat\s+finish\b/i.test(text)) return "matte";
  if (/\bsatin\b|\beggshell\b|\bsemi[- ]?gloss\b/i.test(text)) return "satin";
  if (/\b(?:high[- ])?gloss(?:y)?\b|\blacquer(?:ed)?\s+gloss\b/i.test(text)) return "gloss";
  return null;
}

function drawerFrom(text: string): DoorDescriptionDrawer | null {
  if (/\bslab\b/i.test(text)) return "slab";
  if (/\bfive[- ]piece\b|\b5[- ]piece\b|\bframed\b|\bshaker\b/i.test(text)) return "five-piece";
  return null;
}

export function parseDoorDescriptionSpec(description: string | null | undefined): DoorDescriptionSpec {
  const text = (description ?? "").trim();
  if (!text) return { ...EMPTY_DOOR_DESCRIPTION_SPEC };
  const lines = keyedLines(text);
  const spec: DoorDescriptionSpec = { ...EMPTY_DOOR_DESCRIPTION_SPEC };

  // Frame.
  const frameLine = lineValue(lines, /^frame\b|construction$/);
  if (frameLine) {
    if (/\b(?:absent|none|no\s+frame|frameless|not\s+present|slab)\b/i.test(frameLine)) spec.framePresent = false;
    else if (/\b(?:present|yes|five[- ]piece|5[- ]piece|framed|mortise|cope|stile|rail)\b/i.test(frameLine)) spec.framePresent = true;
  } else if (frameLine === undefined) {
    if (/\bfive[- ]piece\b|\b5[- ]piece\b|\bmortise[- ]and[- ]tenon\b|\bcope[- ]and[- ]stick\b|\bshaker\b/i.test(text)) spec.framePresent = true;
    else if (/\bslab\s+(?:front|door)\b|\bflat\s+slab\b|\bframeless\s+slab\b/i.test(text)) spec.framePresent = false;
  }

  // Rail and stile widths.
  const both = lineValue(lines, /rail.*stile|stile.*rail/);
  if (both) {
    const railPart = /rails?[^:;,.]*?(?:width)?\s*[:=]?\s*([^;,]*\d[^;,]*)/i.exec(both);
    const stilePart = /stiles?[^:;,.]*?(?:width)?\s*[:=]?\s*([^;,]*\d[^;,]*)/i.exec(both);
    if (railPart && stilePart && railPart.index !== stilePart.index) {
      spec.railWidthIn = parseLength(railPart[1]!);
      spec.stileWidthIn = parseLength(stilePart[1]!);
    } else {
      const value = parseLength(both);
      spec.railWidthIn = value;
      spec.stileWidthIn = value;
    }
  } else if (both === undefined) {
    const rail = lineValue(lines, /^(?:door\s+)?rails?(?:\s+width)?$/);
    const stile = lineValue(lines, /^(?:door\s+)?stiles?(?:\s+width)?$/);
    if (rail) spec.railWidthIn = parseLength(rail);
    if (stile) spec.stileWidthIn = parseLength(stile);
    if (rail === undefined && stile === undefined) {
      const free = /(\d+(?:\.\d+)?(?:\s+\d+\/\d+)?\s*(?:in(?:ch(?:es)?)?|"|mm))\s+(?:wide\s+)?(?:rails?\s+and\s+stiles?|stiles?\s+and\s+rails?|frame)\b/i.exec(text);
      if (free) {
        const value = parseLength(free[1]!);
        spec.railWidthIn = value;
        spec.stileWidthIn = value;
      }
    }
  }

  // Panel.
  const panelLine = lineValue(lines, /^(?:center\s+|centre\s+)?panel/);
  if (panelLine) spec.panel = panelFrom(panelLine);
  else if (panelLine === undefined) {
    if (/\bglass\b/i.test(text)) spec.panel = "glass";
    else if (/\braised\s+(?:center\s+)?panel\b/i.test(text)) spec.panel = "raised";
    else if (/\brecessed\b|\bflat\s+(?:recessed\s+)?(?:center\s+)?panel\b/i.test(text)) spec.panel = "recessed-flat";
    else if (/\bslab\b/i.test(text) && spec.framePresent !== true) spec.panel = "slab";
  }
  if (spec.panel === "slab" && spec.framePresent == null) spec.framePresent = false;

  // Inside edge: an "Edge" line first, then the frame line, then the free text.
  const edgeLine = lineValue(lines, /edge|profile|sticking/);
  if (edgeLine) spec.insideEdgeProfile = edgeFrom(edgeLine);
  if (!spec.insideEdgeProfile && edgeLine === undefined) spec.insideEdgeProfile = edgeFrom(text);

  // Drawer front.
  const drawerLine = lineValue(lines, /drawer/);
  if (drawerLine) {
    spec.drawerFrontType = drawerFrom(drawerLine);
    const after = /rails?\D{0,20}(\d[^;,]*)/i.exec(drawerLine);
    const before = /(\d+(?:\.\d+)?(?:\s+\d+\/\d+)?\s*(?:in(?:ch(?:es)?)?\b|"|mm)?)\s*(?:wide\s+)?(?:top\s+and\s+bottom\s+)?rails?\b/i.exec(drawerLine);
    const rail = before ?? after;
    if (rail) spec.statedDrawerRailIn = parseLength(rail[1]!);
  } else if (drawerLine === undefined) {
    const free = /\b(slab|five[- ]piece|5[- ]piece)\s+drawer(?:\s+fronts?|s)?\b|\bdrawer\s+fronts?\s+(?:are\s+)?(slab|five[- ]piece|5[- ]piece)\b/i.exec(text);
    if (free) spec.drawerFrontType = drawerFrom(free[1] ?? free[2] ?? "");
    const rail = /drawer[^.\n]{0,40}?rails?\D{0,12}(\d+(?:\.\d+)?\s*(?:in(?:ch(?:es)?)?|"|mm))/i.exec(text);
    if (rail) spec.statedDrawerRailIn = parseLength(rail[1]!);
  }

  // Color.
  const colorLine = lineValue(lines, /colou?r|hex/);
  const hex = /#([0-9a-f]{6})\b/i.exec(colorLine ?? (colorLine === undefined ? text : ""));
  if (hex) spec.colorHex = `#${hex[1]!.toLowerCase()}`;

  // Finish and sheen.
  const sheenLine = lineValue(lines, /sheen|finish|gloss/);
  if (sheenLine) spec.finishSheen = sheenFrom(sheenLine);
  if (!spec.finishSheen && sheenLine === undefined) spec.finishSheen = sheenFrom(text);
  const finishLine = lineValue(lines, /^finish/);
  if (finishLine) spec.finish = finishLine.slice(0, 120);
  else if (finishLine === undefined) {
    const free = /\b(painted|stained|thermofoil|(?:PET|melamine|HPL)\s+laminate|lacquer(?:ed)?|natural\s+wood)\b/i.exec(text);
    if (free) spec.finish = free[1]!;
  }
  return spec;
}

/** True when the spec states at least one field. */
export function doorDescriptionSpecStatesAnything(spec: DoorDescriptionSpec | null | undefined): boolean {
  if (!spec) return false;
  return Object.values(spec).some((value) => value != null);
}
