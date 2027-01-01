import {
  FLIP_CABINET_KINDS,
  FLIP_FRONT_KIND_LABELS,
  FLIP_ITEM_KIND_LABELS,
  type FlipBoundingBox,
  type FlipDetectedItem,
  type FlipFrontKind,
  type FlipItemKind,
} from "@shared/flipLayout";
import { formatInches, parseInchInput } from "@shared/flipMyKitchen";

/**
 * The check-screen draft keeps the raw inch text for every number so the
 * customer can type fractions ("14 1/2") without the UI converting the value
 * to a rounded decimal first.
 */

export type FlipLayoutFrontDraft = {
  uid: string;
  kind: FlipFrontKind;
  label: string;
  widthText: string;
  heightText: string;
  confidence: number;
  source: "ai" | "customer";
  needsInput: boolean;
  needsInputReason: string;
  tapeConfirmed: boolean;
};

export type FlipLayoutItemDraft = {
  key: string;
  id: number | null;
  kind: FlipItemKind;
  label: string;
  leftText: string;
  widthText: string;
  heightText: string;
  bottomText: string;
  confidence: number;
  source: "ai" | "customer";
  needsInput: boolean;
  needsInputReason: string;
  tapeConfirmed: boolean;
  notes: string | null;
  bbox: FlipBoundingBox | null;
  fronts: FlipLayoutFrontDraft[];
  /** Client-only review flags; never sent to the server or saved as pricing data. */
  reviewReasons?: string[];
};

export type FlipSaveFrontPayload = {
  uid: string;
  kind: FlipFrontKind;
  label: string;
  widthIn: number | null;
  heightIn: number | null;
  needsInput: boolean;
  needsInputReason: string | null;
  tapeConfirmed: boolean;
};

export type FlipSaveItemPayload = {
  id?: number;
  kind: FlipItemKind;
  label: string;
  leftIn: number | null;
  widthIn: number | null;
  heightIn: number | null;
  bottomIn: number | null;
  needsInput: boolean;
  needsInputReason: string | null;
  tapeConfirmed: boolean;
  fronts: FlipSaveFrontPayload[];
};

function newClientId(): string {
  const cryptoObject = globalThis.crypto;
  if (cryptoObject && typeof cryptoObject.randomUUID === "function") {
    return cryptoObject.randomUUID();
  }
  return `cid-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function makeFlipFrontUid(): string {
  return newClientId();
}

function inchesText(value: number | null): string {
  return value == null ? "" : formatInches(value);
}

export function flipLayoutDraftReviewReasons(item: FlipDetectedItem): string[] {
  if (!(FLIP_CABINET_KINDS as readonly string[]).includes(item.kind)) return [];
  const reasons: string[] = [];
  const widthIn = item.widthIn;
  const heightIn = item.heightIn;
  if (item.source === "ai" && !item.tapeConfirmed) {
    if (
      item.aiWidthIn != null &&
      widthIn != null &&
      Math.abs(item.aiWidthIn - widthIn) > 0.5
    ) {
      reasons.push(
        `Kitchen calibration changed width from ${formatInches(item.aiWidthIn)} in to ${formatInches(widthIn)} in. Check the photo before using this size.`,
      );
    }
    if (
      item.aiHeightIn != null &&
      heightIn != null &&
      Math.abs(item.aiHeightIn - heightIn) > 0.5
    ) {
      reasons.push(
        `Kitchen calibration changed height from ${formatInches(item.aiHeightIn)} in to ${formatInches(heightIn)} in. Check the photo before using this size.`,
      );
    }
  }
  let doorWidthIn = 0;
  let doorCount = 0;
  for (const front of item.fronts) {
    const label = front.label.trim() || "A door or drawer front";
    if (
      widthIn != null &&
      front.widthIn != null &&
      front.widthIn > widthIn + 0.05
    ) {
      reasons.push(
        `${label} is ${formatInches(front.widthIn)} in wide, wider than its ${formatInches(widthIn)} in cabinet.`,
      );
    }
    if (
      heightIn != null &&
      front.heightIn != null &&
      front.heightIn > heightIn + 0.05
    ) {
      reasons.push(
        `${label} is ${formatInches(front.heightIn)} in high, taller than its ${formatInches(heightIn)} in cabinet.`,
      );
    }
    if (front.kind === "door" && front.widthIn != null) {
      doorWidthIn += front.widthIn;
      doorCount += 1;
    }
  }
  if (doorCount > 1 && widthIn != null && doorWidthIn > widthIn + 0.05) {
    reasons.push(
      `The door fronts add up to ${formatInches(doorWidthIn)} in, wider than the ${formatInches(widthIn)} in cabinet.`,
    );
  }
  return Array.from(new Set(reasons)).slice(0, 5);
}

export function flipLayoutItemDraftFromDetected(item: FlipDetectedItem): FlipLayoutItemDraft {
  return {
    key: `item-${item.id}`,
    id: item.id,
    kind: item.kind,
    label: item.label,
    leftText: inchesText(item.leftIn),
    widthText: inchesText(item.widthIn),
    heightText: inchesText(item.heightIn),
    bottomText: inchesText(item.bottomIn),
    confidence: item.confidence,
    source: item.source,
    needsInput: item.needsInput,
    needsInputReason: item.needsInputReason ?? "",
    tapeConfirmed: item.tapeConfirmed,
    notes: item.notes,
    bbox: item.bbox,
    reviewReasons: flipLayoutDraftReviewReasons(item),
    fronts: item.fronts.map((front) => ({
      uid: front.uid,
      kind: front.kind,
      label: front.label,
      widthText: inchesText(front.widthIn),
      heightText: inchesText(front.heightIn),
      confidence: front.confidence,
      source: front.source ?? "ai",
      needsInput: front.needsInput,
      needsInputReason: front.needsInputReason ?? "",
      tapeConfirmed: front.tapeConfirmed,
    })),
  };
}

type LayoutDefaults = {
  left: string;
  width: string;
  height: string;
  bottom: string;
  needsInput?: boolean;
};

const LAYOUT_DEFAULTS: Record<FlipItemKind, LayoutDefaults> = {
  base_cabinet: { left: "0", width: "24", height: "34 1/2", bottom: "0" },
  wall_cabinet: { left: "0", width: "30", height: "30", bottom: "54" },
  tall_cabinet: { left: "0", width: "24", height: "84", bottom: "0" },
  base_filler: { left: "0", width: "3", height: "34 1/2", bottom: "0" },
  wall_filler: { left: "0", width: "3", height: "30", bottom: "54" },
  end_panel: { left: "0", width: "3/4", height: "84", bottom: "0" },
  door_opening: { left: "0", width: "36", height: "80", bottom: "0" },
  window: { left: "0", width: "36", height: "48", bottom: "36" },
  sink: { left: "0", width: "33", height: "9", bottom: "27" },
  range: { left: "0", width: "30", height: "36", bottom: "0" },
  refrigerator: { left: "0", width: "36", height: "70", bottom: "0" },
  dishwasher: { left: "0", width: "24", height: "34 1/2", bottom: "0" },
  hood: { left: "0", width: "30", height: "18", bottom: "54" },
  microwave: { left: "0", width: "30", height: "16", bottom: "54" },
  unknown: { left: "", width: "", height: "", bottom: "", needsInput: true },
};

export function newFlipLayoutItem(kind: FlipItemKind): FlipLayoutItemDraft {
  const defaults = LAYOUT_DEFAULTS[kind];
  return {
    key: newClientId(),
    id: null,
    kind,
    label:
      kind === "unknown"
        ? "New item"
        : `New ${FLIP_ITEM_KIND_LABELS[kind].toLowerCase()}`,
    leftText: defaults.left,
    widthText: defaults.width,
    heightText: defaults.height,
    bottomText: defaults.bottom,
    confidence: 1,
    source: "customer",
    needsInput: true,
    needsInputReason:
      kind === "unknown"
        ? "Add the item type and measurements."
        : "Review this new item's measurements.",
    tapeConfirmed: false,
    notes: null,
    bbox: null,
    reviewReasons: [],
    fronts: [],
  };
}

export type FlipLayoutPreviewItem = {
  key: string;
  kind: FlipItemKind;
  label: string;
  leftIn: number | null;
  widthIn: number | null;
  heightIn: number | null;
  bottomIn: number | null;
  confidence: number;
  needsInput: boolean;
  tapeConfirmed: boolean;
  bbox: FlipBoundingBox | null;
};

export function flipLayoutPreviewItems(
  items: readonly FlipLayoutItemDraft[],
): FlipLayoutPreviewItem[] {
  const numeric = (text: string): number | null => {
    const trimmed = text.trim();
    return trimmed ? parseInchInput(trimmed) : null;
  };
  return items.map((item) => ({
    key: item.key,
    kind: item.kind,
    label: item.label.trim() || FLIP_ITEM_KIND_LABELS[item.kind],
    leftIn: numeric(item.leftText),
    widthIn: numeric(item.widthText),
    heightIn: numeric(item.heightText),
    bottomIn: numeric(item.bottomText),
    confidence: item.confidence,
    needsInput: item.needsInput,
    tapeConfirmed: item.tapeConfirmed,
    bbox: item.bbox,
  }));
}

export function newFlipLayoutFront(
  kind: FlipFrontKind,
  cabinet: FlipLayoutItemDraft,
): FlipLayoutFrontDraft {
  const cabinetWidth = cabinet.widthText.trim() ? parseInchInput(cabinet.widthText) : null;
  const cabinetHeight = cabinet.heightText.trim() ? parseInchInput(cabinet.heightText) : null;
  const sameKindCount = cabinet.fronts.filter((front) => front.kind === kind).length;
  const height =
    kind === "door"
      ? cabinetHeight
      : cabinetHeight != null
        ? Math.min(cabinetHeight, 8)
        : null;
  return {
    uid: makeFlipFrontUid(),
    kind,
    label: `${FLIP_FRONT_KIND_LABELS[kind]} ${sameKindCount + 1}`,
    widthText: inchesText(cabinetWidth),
    heightText: inchesText(height),
    confidence: 1,
    source: "customer",
    needsInput: false,
    needsInputReason: "",
    tapeConfirmed: false,
  };
}

function readInches(
  text: string,
  itemLabel: string,
  field: string,
  mode: "any" | "positive" | "nonnegative",
): number | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const value = parseInchInput(trimmed);
  if (value == null) {
    if ((mode === "positive" || mode === "nonnegative") && /^[-−]/.test(trimmed)) {
      throw new Error(
        mode === "positive"
          ? `${itemLabel || "Item"}: ${field} must be greater than zero.`
          : `${itemLabel || "Item"}: ${field} cannot be negative.`,
      );
    }
    throw new Error(
      `${itemLabel || "Item"}: ${field} must be inches, for example 24 or 24 1/2.`,
    );
  }
  if (mode === "positive" && value <= 0) {
    throw new Error(`${itemLabel || "Item"}: ${field} must be greater than zero.`);
  }
  if (mode === "nonnegative" && value < 0) {
    throw new Error(`${itemLabel || "Item"}: ${field} cannot be negative.`);
  }
  return value;
}

export function serializeFlipLayoutItems(
  items: readonly FlipLayoutItemDraft[],
): FlipSaveItemPayload[] {
  return items.map((item) => {
    const label = (item.label.trim() || FLIP_ITEM_KIND_LABELS[item.kind]).slice(0, 160);
    const isCabinet = (FLIP_CABINET_KINDS as readonly string[]).includes(item.kind);
    const fronts: FlipSaveFrontPayload[] = isCabinet
      ? item.fronts.map((front) => {
          const frontLabel = (
            front.label.trim() || FLIP_FRONT_KIND_LABELS[front.kind]
          ).slice(0, 80);
          return {
            uid: front.uid,
            kind: front.kind,
            label: frontLabel,
            widthIn: readInches(front.widthText, frontLabel, "width", "positive"),
            heightIn: readInches(front.heightText, frontLabel, "height", "positive"),
            needsInput: front.needsInput,
            needsInputReason: front.needsInputReason.trim() || null,
            tapeConfirmed: front.tapeConfirmed,
          };
        })
      : [];
    return {
      ...(item.id != null ? { id: item.id } : {}),
      kind: item.kind,
      label,
      leftIn: readInches(item.leftText, label, "left", "nonnegative"),
      widthIn: readInches(item.widthText, label, "width", "positive"),
      heightIn: readInches(item.heightText, label, "height", "positive"),
      bottomIn: readInches(item.bottomText, label, "bottom", "nonnegative"),
      needsInput: item.needsInput,
      needsInputReason: item.needsInputReason.trim() || null,
      tapeConfirmed: item.tapeConfirmed,
      fronts,
    };
  });
}
