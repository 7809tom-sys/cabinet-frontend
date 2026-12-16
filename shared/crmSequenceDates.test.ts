import { describe, expect, it } from "vitest";
import {
  CADENCE_CAP,
  addBusinessDays,
  addCalendarDays,
  firstSendDay,
  followUpDates,
  formatSequenceDate,
  isIsoDate,
  isWeekday,
  nextSendDay,
  normalizeCadenceCap,
  normalizeSpacing,
  weekdayIndex,
} from "./crmSequenceDates";

describe("sequence business-day dates", () => {
  it("treats Saturday + 1 business day as Monday", () => {
    expect(isWeekday("2026-12-19")).toBe(false);
    expect(weekdayIndex("2026-12-19")).toBe(6);
    expect(addBusinessDays("2026-12-19", 1)).toBe("2026-12-21");
    expect(firstSendDay("2026-12-19")).toBe("2026-12-21");
  });

  it("treats Friday + 5 business days as the next Friday", () => {
    expect(weekdayIndex("2026-12-18")).toBe(5);
    expect(addBusinessDays("2026-12-18", 5)).toBe("2026-12-25");
    expect(nextSendDay("2026-12-18")).toBe("2026-12-21");
  });

  it("spaces Email 2 and Email 3 five business days apart by default", () => {
    expect(followUpDates("2026-12-18", 5)).toEqual({
      email2On: "2026-12-25",
      email3On: "2027-01-01",
    });
  });

  it("skips the weekend when Email 1 is a Saturday", () => {
    expect(followUpDates("2026-12-19", 5)).toEqual({
      email2On: "2026-12-25",
      email3On: "2027-01-01",
    });
  });

  it("rejects impossible calendar dates and rolls the year", () => {
    expect(isIsoDate("2026-12-18")).toBe(true);
    expect(isIsoDate("2026-02-31")).toBe(false);
    expect(isIsoDate("18-12-2026")).toBe(false);
    expect(addCalendarDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("falls back to five business days for a missing gap and clamps the rest", () => {
    expect(normalizeSpacing(undefined)).toBe(5);
    expect(normalizeSpacing("nope")).toBe(5);
    expect(normalizeSpacing(0)).toBe(1);
    expect(normalizeSpacing(40)).toBe(30);
    expect(followUpDates("2026-12-18", Number.NaN).email2On).toBe("2026-12-25");
  });

  it("keeps the daily cap between 20 and 50 and defaults to 30", () => {
    expect(CADENCE_CAP).toEqual({ min: 20, max: 50, default: 30 });
    expect(normalizeCadenceCap(undefined)).toBe(30);
    expect(normalizeCadenceCap(10)).toBe(20);
    expect(normalizeCadenceCap(80)).toBe(50);
    expect(normalizeCadenceCap(35.9)).toBe(35);
  });

  it("formats a calendar day without shifting it across midnight", () => {
    expect(formatSequenceDate("2026-12-25")).toBe("Fri, Dec 25, 2026");
    expect(formatSequenceDate("2027-01-01")).toBe("Fri, Jan 1, 2027");
  });
});
