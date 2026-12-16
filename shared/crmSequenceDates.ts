// Business-day dates for the shop and fabricator sequence.
// Matches cabinet-backend shared/crmSequence.ts (America/New_York calendar days,
// Monday–Friday). Nothing here sends email.

export const DEFAULT_SPACING_BUSINESS_DAYS = 5;
export const MIN_SPACING_BUSINESS_DAYS = 1;
export const MAX_SPACING_BUSINESS_DAYS = 30;

export const CADENCE_CAP = { min: 20, max: 50, default: 30 } as const;

export const SEQUENCE_SETTINGS_UNAVAILABLE = "Sequence settings aren't available yet";

export function calendarDay(now: Date, timeZone = "America/New_York"): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day, 12));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function parseIso(iso: string): Date {
  if (!isIsoDate(iso)) throw new Error(`Not a calendar date: ${iso}`);
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day, 12));
}

function formatIso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addCalendarDays(iso: string, days: number): string {
  const date = parseIso(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return formatIso(date);
}

/** 0 Sunday … 6 Saturday, from the calendar date itself. */
export function weekdayIndex(iso: string): number {
  return parseIso(iso).getUTCDay();
}

export function isWeekday(iso: string): boolean {
  const day = weekdayIndex(iso);
  return day !== 0 && day !== 6;
}

/** The same date when it is Mon–Fri, otherwise the following Monday. */
export function firstSendDay(iso: string): string {
  let day = iso;
  while (!isWeekday(day)) day = addCalendarDays(day, 1);
  return day;
}

/** The next Mon–Fri strictly after this date. */
export function nextSendDay(iso: string): string {
  return firstSendDay(addCalendarDays(iso, 1));
}

/**
 * Move forward `days` business days, not counting the start date.
 * Saturday + 1 = Monday. Friday + 5 = the next Friday.
 */
export function addBusinessDays(iso: string, days: number): string {
  const steps = Math.max(0, Math.trunc(days));
  let day = iso;
  let left = steps;
  while (left > 0) {
    day = addCalendarDays(day, 1);
    if (isWeekday(day)) left -= 1;
  }
  return day;
}

export function normalizeSpacing(value: unknown): number {
  const n = Math.trunc(Number(value));
  if (!Number.isFinite(n)) return DEFAULT_SPACING_BUSINESS_DAYS;
  return Math.min(MAX_SPACING_BUSINESS_DAYS, Math.max(MIN_SPACING_BUSINESS_DAYS, n));
}

export function normalizeCadenceCap(value: unknown): number {
  const n = Math.trunc(Number(value));
  if (!Number.isFinite(n)) return CADENCE_CAP.default;
  return Math.min(CADENCE_CAP.max, Math.max(CADENCE_CAP.min, n));
}

export function followUpDates(email1On: string, spacingBusinessDays: number): { email2On: string; email3On: string } {
  const spacing = normalizeSpacing(spacingBusinessDays);
  const email2On = addBusinessDays(email1On, spacing);
  return { email2On, email3On: addBusinessDays(email2On, spacing) };
}

/** Readable calendar date. The ISO value is a calendar day, so it is formatted in UTC. */
export function formatSequenceDate(iso: string): string {
  if (!isIsoDate(iso)) return iso;
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day, 12));
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}
