import { describe, expect, it } from "vitest";
import { formatLibraryAddedDate, toLibraryDocument } from "./libraryAdminProcedures";

describe("library document added date", () => {
  it("keeps createdAt from the admin list row", () => {
    const document = toLibraryDocument({
      id: 1,
      title: "Flip My Kitchen — Setup, Testing & Use Guide",
      createdAt: "2026-12-24T18:00:00.000Z",
    });
    expect(document.createdAt).toBe("2026-12-24T18:00:00.000Z");
  });

  it("reads a missing createdAt as null rather than inventing a date", () => {
    const document = toLibraryDocument({ id: 2, title: "Legacy document" });
    expect(document.createdAt).toBeNull();
  });

  it("formats the added date as a short Central calendar day", () => {
    expect(formatLibraryAddedDate("2026-12-24T18:00:00.000Z")).toBe("Dec 24, 2026");
    expect(formatLibraryAddedDate(new Date("2026-12-24T18:00:00.000Z"))).toBe("Dec 24, 2026");
    // 11:30 PM Central on Dec 24 is already Dec 25 in UTC.
    expect(formatLibraryAddedDate("2026-12-25T05:30:00.000Z")).toBe("Dec 24, 2026");
  });

  it("returns null for a missing or unreadable timestamp", () => {
    expect(formatLibraryAddedDate(null)).toBeNull();
    expect(formatLibraryAddedDate(undefined)).toBeNull();
    expect(formatLibraryAddedDate("")).toBeNull();
    expect(formatLibraryAddedDate("not-a-date")).toBeNull();
  });
});
