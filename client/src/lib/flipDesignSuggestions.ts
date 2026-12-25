/**
 * Flip My Kitchen design-improvement suggestions.
 *
 * The backend can attach `designSuggestions[]` to detectWall / getProject.
 * Until that field is populated, a defensive client helper still proposes
 * swapping a narrow upper plus an adjacent wall filler for a wider upper
 * that matches the base below.
 */

import { formatInches, parseInchInput } from "@shared/flipMyKitchen";
import type { FlipLayoutItemDraft } from "@/components/flip/flipLayoutDraft";

export const FLIP_DESIGN_SUGGESTION_KIND = "upper_filler_swap";
export const FLIP_UPPER_SUGGESTION_MIN_IN = 9;
export const FLIP_UPPER_SUGGESTION_MAX_IN = 33;
export const FLIP_WALL_FILLER_MIN_IN = 2.25;
export const FLIP_SUGGESTION_GAP_TOLERANCE_IN = 0.75;
export const FLIP_SUGGESTION_MATCH_TOLERANCE_IN = 0.6;
export const FLIP_REMAINING_FILLER_NONE_IN = 0.125;

export type FlipDesignSuggestion = {
  id: string;
  kind: string;
  title: string;
  summary: string;
  currentItemLabel: string;
  currentWidthIn: number;
  suggestedWidthIn: number;
  fillerLabel: string;
  fillerWidthIn: number;
  remainingFillerIn: number;
  matchingBaseLabel: string;
  matchingBaseWidthIn: number;
  leftIn: number | null;
  wallId?: number | null;
};

export type FlipSuggestionLayoutItem = {
  key?: string;
  id?: number | null;
  kind: string;
  label: string;
  leftIn: number | null;
  widthIn: number | null;
};

function finiteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function textValue(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function nearlyEqual(a: number, b: number, tolerance = FLIP_SUGGESTION_MATCH_TOLERANCE_IN): boolean {
  return Math.abs(a - b) <= tolerance;
}

function itemRight(item: FlipSuggestionLayoutItem): number | null {
  if (item.leftIn == null || item.widthIn == null) return null;
  return item.leftIn + item.widthIn;
}

function overlapWidth(
  aLeft: number,
  aWidth: number,
  bLeft: number,
  bWidth: number,
): number {
  return Math.max(0, Math.min(aLeft + aWidth, bLeft + bWidth) - Math.max(aLeft, bLeft));
}

function inchLabel(value: number): string {
  return `${formatInches(value)}"`;
}

export function flipDesignSuggestionHeadline(suggestion: FlipDesignSuggestion): string {
  if (suggestion.title) return suggestion.title;
  return `Replace ${inchLabel(suggestion.currentWidthIn)} wall cabinet with ${inchLabel(suggestion.suggestedWidthIn)} wall cabinet`;
}

export function flipDesignSuggestionBadge(suggestion: FlipDesignSuggestion): string {
  return `${inchLabel(suggestion.currentWidthIn)} + filler → ${inchLabel(suggestion.suggestedWidthIn)} upper`;
}

export function flipDesignSuggestionApplyLabel(suggestion: FlipDesignSuggestion): string {
  return `Apply ${inchLabel(suggestion.suggestedWidthIn)} swap`;
}

export function flipDesignSuggestionExplanation(suggestion: FlipDesignSuggestion): string {
  if (suggestion.summary) return suggestion.summary;
  const base =
    suggestion.matchingBaseLabel ||
    (suggestion.matchingBaseWidthIn > 0
      ? `${inchLabel(suggestion.matchingBaseWidthIn)} base`
      : "matching base");
  const fillerOutcome =
    suggestion.remainingFillerIn > FLIP_REMAINING_FILLER_NONE_IN
      ? `reduced filler (${inchLabel(suggestion.remainingFillerIn)} left)`
      : "no filler";
  const eliminateNote =
    suggestion.remainingFillerIn > FLIP_REMAINING_FILLER_NONE_IN
      ? ""
      : " This swap eliminates the filler.";
  return `The ${base} below already covers this span. Same coverage, fewer pieces, ${fillerOutcome}.${eliminateNote}`;
}

function normalizeSuggestion(raw: unknown, index: number): FlipDesignSuggestion | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  const currentWidthIn = finiteNumber(record.currentWidthIn);
  const suggestedWidthIn = finiteNumber(record.suggestedWidthIn);
  if (currentWidthIn == null || suggestedWidthIn == null) return null;
  if (suggestedWidthIn <= currentWidthIn) return null;

  const fillerWidthIn = finiteNumber(record.fillerWidthIn) ?? 0;
  const remainingFillerIn = Math.max(0, finiteNumber(record.remainingFillerIn) ?? 0);
  const matchingBaseWidthIn =
    finiteNumber(record.matchingBaseWidthIn) ?? suggestedWidthIn;
  const currentItemLabel = textValue(record.currentItemLabel) || `${formatInches(currentWidthIn)}" wall cabinet`;
  const fillerLabel = textValue(record.fillerLabel) || "wall filler";
  const matchingBaseLabel =
    textValue(record.matchingBaseLabel) ||
    (matchingBaseWidthIn > 0 ? `${formatInches(matchingBaseWidthIn)}" base` : "");
  const leftIn = finiteNumber(record.leftIn);
  const wallId = finiteNumber(record.wallId);
  const kind = textValue(record.kind) || FLIP_DESIGN_SUGGESTION_KIND;
  const id =
    textValue(record.id) ||
    `flip-suggestion-${wallId ?? "wall"}-${leftIn ?? index}-${currentWidthIn}-${suggestedWidthIn}`;

  const suggestion: FlipDesignSuggestion = {
    id,
    kind,
    title: textValue(record.title),
    summary: textValue(record.summary),
    currentItemLabel,
    currentWidthIn,
    suggestedWidthIn,
    fillerLabel,
    fillerWidthIn,
    remainingFillerIn,
    matchingBaseLabel,
    matchingBaseWidthIn,
    leftIn,
    wallId,
  };
  if (!suggestion.title) suggestion.title = flipDesignSuggestionHeadline(suggestion);
  if (!suggestion.summary) suggestion.summary = flipDesignSuggestionExplanation({ ...suggestion, summary: "" });
  return suggestion;
}

function collectSuggestionArrays(source: unknown, into: unknown[]): void {
  if (!source) return;
  if (Array.isArray(source)) {
    into.push(...source);
    return;
  }
  if (typeof source !== "object") return;
  const record = source as Record<string, unknown>;
  if (Array.isArray(record.designSuggestions)) into.push(...record.designSuggestions);
  if (record.detection) collectSuggestionArrays(record.detection, into);
  if (Array.isArray(record.walls)) {
    for (const wall of record.walls) collectSuggestionArrays(wall, into);
  }
}

/** Read backend `designSuggestions[]` from detectWall / getProject payloads. */
export function readFlipDesignSuggestions(
  source: unknown,
  wallId?: number | null,
): FlipDesignSuggestion[] {
  const raw: unknown[] = [];
  collectSuggestionArrays(source, raw);
  const seen = new Set<string>();
  const suggestions: FlipDesignSuggestion[] = [];
  raw.forEach((entry, index) => {
    const suggestion = normalizeSuggestion(entry, index);
    if (!suggestion) return;
    if (
      wallId != null &&
      suggestion.wallId != null &&
      suggestion.wallId !== wallId
    ) {
      return;
    }
    if (seen.has(suggestion.id)) return;
    seen.add(suggestion.id);
    suggestions.push(suggestion);
  });
  return suggestions;
}

function adjacentFillers(
  upper: FlipSuggestionLayoutItem,
  fillers: readonly FlipSuggestionLayoutItem[],
): FlipSuggestionLayoutItem[] {
  const upperLeft = upper.leftIn;
  const upperRight = itemRight(upper);
  if (upperLeft == null || upperRight == null) return [];
  return fillers.filter((filler) => {
    const fillerLeft = filler.leftIn;
    const fillerRight = itemRight(filler);
    if (fillerLeft == null || fillerRight == null || filler.widthIn == null) return false;
    if (filler.widthIn < FLIP_WALL_FILLER_MIN_IN) return false;
    const gapRight = fillerLeft - upperRight;
    const gapLeft = upperLeft - fillerRight;
    return (
      (gapRight >= -FLIP_SUGGESTION_MATCH_TOLERANCE_IN &&
        gapRight <= FLIP_SUGGESTION_GAP_TOLERANCE_IN) ||
      (gapLeft >= -FLIP_SUGGESTION_MATCH_TOLERANCE_IN &&
        gapLeft <= FLIP_SUGGESTION_GAP_TOLERANCE_IN)
    );
  });
}

function matchingBaseBelow(
  spanLeft: number,
  spanWidth: number,
  upperWidth: number,
  bases: readonly FlipSuggestionLayoutItem[],
): FlipSuggestionLayoutItem | null {
  let best: FlipSuggestionLayoutItem | null = null;
  let bestScore = 0;
  for (const base of bases) {
    if (base.leftIn == null || base.widthIn == null || base.widthIn <= upperWidth) continue;
    const overlap = overlapWidth(spanLeft, spanWidth, base.leftIn, base.widthIn);
    const coverage = overlap / Math.min(spanWidth, base.widthIn);
    if (coverage < 0.55) continue;
    const widthScore = 1 - Math.min(1, Math.abs(base.widthIn - spanWidth) / Math.max(spanWidth, 1));
    const score = coverage + widthScore;
    if (score > bestScore) {
      best = base;
      bestScore = score;
    }
  }
  return best;
}

function suggestionStillApplies(
  suggestion: FlipDesignSuggestion,
  items: readonly FlipSuggestionLayoutItem[],
): boolean {
  const upper = findSuggestionUpper(items, suggestion);
  if (!upper || upper.widthIn == null) return false;
  if (!nearlyEqual(upper.widthIn, suggestion.currentWidthIn)) return false;
  const filler = findSuggestionFiller(items, suggestion, upper);
  return filler != null;
}

/**
 * Client-side fallback: a 9"–33" upper beside a wall filler of at least 2.25"
 * sitting over a wider matching base can usually become one wider upper.
 */
export function detectFlipDesignSuggestionsFromItems(
  items: readonly FlipSuggestionLayoutItem[],
): FlipDesignSuggestion[] {
  const uppers = items.filter((item) => item.kind === "wall_cabinet");
  const fillers = items.filter((item) => item.kind === "wall_filler");
  const bases = items.filter((item) => item.kind === "base_cabinet");
  const usedFillers = new Set<string>();
  const suggestions: FlipDesignSuggestion[] = [];

  for (const upper of uppers) {
    if (upper.widthIn == null || upper.leftIn == null) continue;
    if (
      upper.widthIn < FLIP_UPPER_SUGGESTION_MIN_IN - 0.01 ||
      upper.widthIn > FLIP_UPPER_SUGGESTION_MAX_IN + 0.01
    ) {
      continue;
    }
    const neighbors = adjacentFillers(upper, fillers).filter((filler) => {
      const key = filler.key ?? `${filler.label}-${filler.leftIn}-${filler.widthIn}`;
      return !usedFillers.has(key);
    });
    if (neighbors.length === 0) continue;

    const filler = neighbors.sort(
      (a, b) => (b.widthIn ?? 0) - (a.widthIn ?? 0),
    )[0]!;
    const fillerLeft = filler.leftIn!;
    const fillerWidth = filler.widthIn!;
    const spanLeft = Math.min(upper.leftIn, fillerLeft);
    const spanRight = Math.max(itemRight(upper)!, itemRight(filler)!);
    const spanWidth = spanRight - spanLeft;
    const base = matchingBaseBelow(spanLeft, spanWidth, upper.widthIn, bases);
    if (!base || base.widthIn == null) continue;

    const suggestedWidthIn = base.widthIn;
    if (suggestedWidthIn <= upper.widthIn + 0.25) continue;
    const remainingFillerIn = Math.max(0, Math.round((spanWidth - suggestedWidthIn) * 1000) / 1000);
    if (remainingFillerIn + 0.01 >= fillerWidth) continue;

    const fillerKey = filler.key ?? `${filler.label}-${filler.leftIn}-${filler.widthIn}`;
    usedFillers.add(fillerKey);

    const suggestion: FlipDesignSuggestion = {
      id: `client-${upper.key ?? upper.label}-${fillerKey}`,
      kind: FLIP_DESIGN_SUGGESTION_KIND,
      title: "",
      summary: "",
      currentItemLabel: upper.label,
      currentWidthIn: upper.widthIn,
      suggestedWidthIn,
      fillerLabel: filler.label,
      fillerWidthIn: fillerWidth,
      remainingFillerIn,
      matchingBaseLabel: base.label,
      matchingBaseWidthIn: base.widthIn,
      leftIn: upper.leftIn,
    };
    suggestion.title = flipDesignSuggestionHeadline(suggestion);
    suggestion.summary = flipDesignSuggestionExplanation(suggestion);
    suggestions.push(suggestion);
  }

  return suggestions;
}

export function resolveFlipDesignSuggestions(input: {
  sources: readonly unknown[];
  items: readonly FlipSuggestionLayoutItem[];
  wallId?: number | null;
}): FlipDesignSuggestion[] {
  const backend = input.sources.flatMap((source) =>
    readFlipDesignSuggestions(source, input.wallId),
  );
  const uniqueBackend: FlipDesignSuggestion[] = [];
  const seen = new Set<string>();
  for (const suggestion of backend) {
    if (seen.has(suggestion.id)) continue;
    seen.add(suggestion.id);
    if (suggestionStillApplies(suggestion, input.items) || input.items.length === 0) {
      uniqueBackend.push(suggestion);
    }
  }
  if (uniqueBackend.length > 0) return uniqueBackend;
  return detectFlipDesignSuggestionsFromItems(input.items);
}

function findSuggestionUpper(
  items: readonly FlipSuggestionLayoutItem[],
  suggestion: FlipDesignSuggestion,
): FlipSuggestionLayoutItem | null {
  const uppers = items.filter((item) => item.kind === "wall_cabinet" && item.widthIn != null);
  const labeled = uppers.filter(
    (item) =>
      suggestion.currentItemLabel &&
      item.label.trim().toLowerCase() === suggestion.currentItemLabel.trim().toLowerCase(),
  );
  const pool = labeled.length > 0 ? labeled : uppers;
  const widthMatches = pool.filter((item) =>
    nearlyEqual(item.widthIn!, suggestion.currentWidthIn),
  );
  const candidates = widthMatches.length > 0 ? widthMatches : pool;
  if (suggestion.leftIn != null) {
    const byLeft = candidates.find(
      (item) => item.leftIn != null && nearlyEqual(item.leftIn, suggestion.leftIn!, 1),
    );
    if (byLeft) return byLeft;
  }
  return candidates[0] ?? null;
}

function findSuggestionFiller(
  items: readonly FlipSuggestionLayoutItem[],
  suggestion: FlipDesignSuggestion,
  upper: FlipSuggestionLayoutItem,
): FlipSuggestionLayoutItem | null {
  const fillers = items.filter((item) => item.kind === "wall_filler");
  const adjacent = adjacentFillers(upper, fillers);
  const labeled = adjacent.filter(
    (item) =>
      suggestion.fillerLabel &&
      item.label.trim().toLowerCase() === suggestion.fillerLabel.trim().toLowerCase(),
  );
  const pool = labeled.length > 0 ? labeled : adjacent;
  if (suggestion.fillerWidthIn > 0) {
    const widthMatch = pool.find(
      (item) => item.widthIn != null && nearlyEqual(item.widthIn, suggestion.fillerWidthIn),
    );
    if (widthMatch) return widthMatch;
  }
  return pool[0] ?? null;
}

function draftNumber(text: string): number | null {
  const trimmed = text.trim();
  return trimmed ? parseInchInput(trimmed) : null;
}

function draftsToSuggestionItems(
  items: readonly FlipLayoutItemDraft[],
): FlipSuggestionLayoutItem[] {
  return items.map((item) => ({
    key: item.key,
    id: item.id,
    kind: item.kind,
    label: item.label.trim() || item.kind,
    leftIn: draftNumber(item.leftText),
    widthIn: draftNumber(item.widthText),
  }));
}

/** Apply a filler-swap suggestion to the editable layout drafts. */
export function applyFlipDesignSuggestion(
  items: readonly FlipLayoutItemDraft[],
  suggestion: FlipDesignSuggestion,
): FlipLayoutItemDraft[] {
  const numeric = draftsToSuggestionItems(items);
  const upper = findSuggestionUpper(numeric, suggestion);
  if (!upper?.key) return [...items];
  const filler = findSuggestionFiller(numeric, suggestion, upper);
  const remaining = Math.max(0, suggestion.remainingFillerIn);
  const suggestedText = formatInches(suggestion.suggestedWidthIn);

  return items.flatMap((item) => {
    if (item.key === upper.key) {
      const fillerIsLeft =
        filler?.leftIn != null &&
        upper.leftIn != null &&
        filler.leftIn < upper.leftIn;
      const nextLeft =
        fillerIsLeft && filler?.leftIn != null
          ? formatInches(filler.leftIn + remaining)
          : item.leftText;
      return [
        {
          ...item,
          widthText: suggestedText,
          leftText: nextLeft,
          needsInput: false,
          source: "customer" as const,
        },
      ];
    }
    if (filler?.key && item.key === filler.key) {
      if (remaining <= FLIP_REMAINING_FILLER_NONE_IN) return [];
      const fillerIsLeft =
        filler.leftIn != null && upper.leftIn != null && filler.leftIn < upper.leftIn;
      const nextLeft = fillerIsLeft
        ? formatInches(filler.leftIn ?? 0)
        : formatInches((upper.leftIn ?? 0) + suggestion.suggestedWidthIn);
      return [
        {
          ...item,
          widthText: formatInches(remaining),
          leftText: nextLeft,
          needsInput: false,
          source: "customer" as const,
        },
      ];
    }
    return [item];
  });
}
