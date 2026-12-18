import { describe, expect, it } from "vitest";
import {
  AFFILIATE_CONTRACTOR_DUPLICATE_MESSAGE,
  affiliateSubmitterOptions,
  contractorAccessListInput,
  contractorAccessSourceLabel,
  contractorAccountLabel,
  contractorMarkupExample,
  contractorPagePath,
  contractorProcedureError,
  contractorRequestStatusLabel,
  contractorSellPrice,
  formatContractorAccessDate,
  listRowContractorEmail,
  listRowContractorName,
  listRowSubmitter,
  parseAffiliateMarkupPercent,
  validateAffiliateContractorDraft,
  type ContractorAccessListRow,
} from "./contractorAccessForm";

const affiliateRow: ContractorAccessListRow = {
  id: 2,
  userId: null,
  businessName: "Build Co",
  phone: "555-0199",
  licenseNumber: "LIC-9",
  status: "pending",
  source: "affiliate",
  submittedByUserId: 9,
  submittedByName: "Ada Partner",
  submittedByEmail: "ada@store.example",
  contractorName: "Sam Builder",
  contractorEmail: "sam@build.example",
};

describe("affiliate contractor request helpers", () => {
  it("keeps the pending queue until an affiliate is selected", () => {
    expect(contractorAccessListInput(null)).toEqual({ status: "pending" });
    expect(contractorAccessListInput(9)).toEqual({ submittedByUserId: 9 });
  });

  it("labels source, status, account, and dates", () => {
    expect(contractorAccessSourceLabel("affiliate")).toBe("Affiliate");
    expect(contractorAccessSourceLabel("self")).toBe("Self");
    expect(contractorRequestStatusLabel("denied")).toBe("Denied");
    expect(contractorRequestStatusLabel("rejected")).toBe("Rejected");
    expect(contractorAccountLabel(true)).toBe("Has an account");
    expect(contractorAccountLabel(false)).toBe("No account yet");
    expect(formatContractorAccessDate(null)).toBe("—");
    expect(formatContractorAccessDate("not-a-date")).toBe("—");
    expect(formatContractorAccessDate("2026-10-01T12:00:00.000Z")).toBe(
      new Date("2026-10-01T12:00:00.000Z").toLocaleDateString(),
    );
  });

  it("describes self-applied and affiliate-submitted rows", () => {
    expect(listRowSubmitter({ ...affiliateRow, source: "self", submittedByUserId: null, submittedByName: null, submittedByEmail: null })).toBe("None");
    expect(listRowSubmitter(affiliateRow)).toBe("Ada Partner · ada@store.example");
    expect(listRowContractorName({ ...affiliateRow, contractorName: null, name: "Casey Customer" })).toBe("Casey Customer");
    expect(listRowContractorEmail({ ...affiliateRow, contractorEmail: null, email: "casey@example.com" })).toBe("casey@example.com");
    expect(listRowContractorName(affiliateRow)).toBe("Sam Builder");
  });

  it("builds one option per submitting affiliate", () => {
    const options = affiliateSubmitterOptions([
      affiliateRow,
      { ...affiliateRow, id: 3, submittedByName: "  " },
      { ...affiliateRow, id: 4, source: "self", submittedByUserId: null, submittedByName: null, submittedByEmail: null },
      { ...affiliateRow, id: 5, submittedByUserId: 4, submittedByName: "Bea Stores", submittedByEmail: "bea@store.example" },
    ]);
    expect(options).toEqual([
      { userId: 9, name: "Ada Partner", email: "ada@store.example" },
      { userId: 4, name: "Bea Stores", email: "bea@store.example" },
    ]);
  });

  it("trims the affiliate request and reports a duplicate as already pending", () => {
    expect(AFFILIATE_CONTRACTOR_DUPLICATE_MESSAGE).toBe("A request for that contractor is already pending.");
    expect(validateAffiliateContractorDraft({
      contractorName: " Sam Builder ",
      contractorEmail: "sam@build.example",
      businessName: " Build Co ",
      phone: " 555-0199 ",
      licenseNumber: " ",
    })).toEqual({
      ok: true,
      value: {
        contractorName: "Sam Builder",
        contractorEmail: "sam@build.example",
        businessName: "Build Co",
        phone: "555-0199",
        licenseNumber: null,
      },
    });
    expect(validateAffiliateContractorDraft({
      contractorName: "",
      contractorEmail: "not-an-email",
      businessName: "",
      phone: "12",
      licenseNumber: "",
    }).ok).toBe(false);
  });

  it("parses affiliate markup and prices a $100 cost", () => {
    expect(parseAffiliateMarkupPercent(" 12.5 ")).toEqual({ ok: true, value: 12.5 });
    expect(parseAffiliateMarkupPercent("0")).toEqual({ ok: true, value: 0 });
    expect(parseAffiliateMarkupPercent("200")).toEqual({ ok: true, value: 200 });
    expect(parseAffiliateMarkupPercent("")).toEqual({ ok: false, message: "Enter a markup percent, or use the site default." });
    expect(parseAffiliateMarkupPercent("10.555").ok).toBe(false);
    expect(parseAffiliateMarkupPercent("201").ok).toBe(false);
    expect(contractorSellPrice(100, 12.5)).toBe(112.5);
    expect(contractorMarkupExample(12.5)).toBe("A $100.00 cost sells to your contractors at $112.50");
    expect(contractorMarkupExample(12.5, "admin")).toBe("A $100.00 cost sells to this affiliate's contractors at $112.50");
    expect(contractorPagePath(81)).toBe("/contractor?contractorUserId=81");
    expect(contractorProcedureError({ message: "FORBIDDEN" })).toBe("FORBIDDEN");
    expect(contractorProcedureError({ message: "Not allowed", data: { code: "FORBIDDEN" } })).toBe("FORBIDDEN: Not allowed");
  });
});

describe("contractor price floors (Tom, Nov 16, 2026)", () => {
  it("explains the 1.38 floor and the lowest markup", async () => {
    const { contractorFloorNote } = await import("./contractorAccessForm");
    expect(contractorFloorNote({ contractorFloorMultiplier: 1.38, minMarkupPercent: 31.43, adminOverrideMultiplier: null }))
      .toBe("Contractor prices never go below Old Guys Cabinetry cost × 1.38. The lowest markup over your cost is 31.43%.");
    expect(contractorFloorNote({ contractorFloorMultiplier: 1.2, minMarkupPercent: 14.29, adminOverrideMultiplier: 1.2 }, "admin"))
      .toBe("Contractor prices never go below Old Guys Cabinetry cost × 1.20 (Old Guys Cabinetry override). The lowest markup over their cost is 14.29%.");
    // Older backend without the floor fields still shows the default.
    expect(contractorFloorNote({})).toBe("Contractor prices never go below Old Guys Cabinetry cost × 1.38.");
  });

  it("warns before saving a markup under the minimum", async () => {
    const { belowContractorFloorMessage } = await import("./contractorAccessForm");
    expect(belowContractorFloorMessage(20, 31.43)).toContain("below the minimum of 31.43%");
    expect(belowContractorFloorMessage(31.43, 31.43)).toBeNull();
    expect(belowContractorFloorMessage(0, null)).toBeNull();
  });

  it("accepts admin overrides only from 1.15 to 1.38", async () => {
    const { parseOverrideMultiplier } = await import("./contractorAccessForm");
    expect(parseOverrideMultiplier("1.20")).toEqual({ ok: true, value: 1.2 });
    expect(parseOverrideMultiplier("1.15")).toEqual({ ok: true, value: 1.15 });
    expect(parseOverrideMultiplier("1.38")).toEqual({ ok: true, value: 1.38 });
    expect(parseOverrideMultiplier("1.10")).toMatchObject({ ok: false });
    expect(parseOverrideMultiplier("1.40")).toMatchObject({ ok: false });
    expect(parseOverrideMultiplier("abc")).toMatchObject({ ok: false });
  });
});
