import { describe, expect, it } from "vitest";
import {
  countContractorsByState,
  contractorState,
  filterContractorProspects,
  filterContractorsByState,
  isContractorProspect,
  resolveContractorState,
} from "./crmContractorFilter";

const deal = (id: number, company: string | null, notes: string | null) => ({ id, company, notes });

describe("isContractorProspect", () => {
  it("matches the contractor prospect company tag, any case", () => {
    expect(isContractorProspect({ company: "Contractor prospect - Lennar Homes" })).toBe(true);
    expect(isContractorProspect({ company: "  CONTRACTOR PROSPECT - Acme Builders " })).toBe(true);
  });

  it("matches the list marker in notes", () => {
    expect(isContractorProspect({ company: "Lennar Homes", notes: "contractor_list_2027-01-01 | State: FL" })).toBe(true);
  });

  it("leaves everyone else out", () => {
    expect(isContractorProspect({ company: "Lennar Homes", notes: "Wants a quote" })).toBe(false);
    expect(isContractorProspect({ company: "Distributor prospect" })).toBe(false);
    expect(isContractorProspect({ company: "Cabinet shop prospect" })).toBe(false);
    expect(isContractorProspect({ company: "Fabricator prospect - Stone Co" })).toBe(false);
    expect(isContractorProspect({ company: null, notes: null })).toBe(false);
  });
});

describe("contractor state", () => {
  it("reads the State line out of the import note", () => {
    expect(contractorState("contractor_list_2027-01-01 | State: FL | https://example.com")).toBe("FL");
    expect(contractorState("State: ga")).toBe("GA");
    expect(contractorState("no state here")).toBeNull();
    expect(contractorState(null)).toBeNull();
  });

  it("counts by state, FL first", () => {
    const deals = [
      deal(1, "Contractor prospect - A", "contractor_list_2027-01-01 | State: GA"),
      deal(2, "Contractor prospect - B", "contractor_list_2027-01-01 | State: FL"),
      deal(3, "Contractor prospect - C", "contractor_list_2027-01-01 | State: FL"),
      deal(4, "Homeowner", null),
    ];
    expect(countContractorsByState(deals)).toEqual([
      { state: "FL", count: 2 },
      { state: "GA", count: 1 },
    ]);
  });

  it("filters to one state and keeps everything for all", () => {
    const deals = [
      deal(1, "Contractor prospect - A", "State: GA"),
      deal(2, "Contractor prospect - B", "State: FL"),
    ];
    expect(filterContractorsByState(deals, "FL").map((d) => d.id)).toEqual([2]);
    expect(filterContractorsByState(deals, "all").map((d) => d.id)).toEqual([1, 2]);
  });

  it("falls back to the first state with contractors", () => {
    const states = [{ state: "FL", count: 2 }, { state: "GA", count: 1 }];
    expect(resolveContractorState(null, states)).toBe("FL");
    expect(resolveContractorState("GA", states)).toBe("GA");
    expect(resolveContractorState("TX", states)).toBe("FL");
    expect(resolveContractorState(null, [])).toBe("all");
    expect(filterContractorProspects([deal(1, "Contractor prospect - B", "State: FL")])).toHaveLength(1);
  });
});
