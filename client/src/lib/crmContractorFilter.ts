/**
 * Contractor prospects are home builders, multifamily builders and other
 * construction companies kept in the house CRM for contractor outreach.
 * They use the same lightweight tagging convention as the other prospect views:
 * - company starts with "Contractor prospect" (normally "Contractor prospect - <name>")
 * - notes contain a contractor list import marker, e.g.
 *   "contractor_list_2027-01-01"
 * Each import note carries a "State: FL" line so the view can group by state.
 * The Contractors view shows only these; every other view is unchanged.
 */
export const CONTRACTOR_LIST_MARKER = "contractor_list_2027-01-01";
const CONTRACTOR_LIST_MARKER_PREFIX = "contractor_list_";
const CONTRACTOR_COMPANY_TAG = "contractor prospect";

/** States worked first, in this order; the rest follow alphabetically. */
export const CONTRACTOR_PRIORITY_STATES = ["FL"] as const;

type ContractorFilterDeal = {
  company?: string | null;
  notes?: string | null;
};

export function isContractorProspect(deal: ContractorFilterDeal): boolean {
  const company = (deal.company ?? "").trim().toLowerCase();
  if (company.startsWith(CONTRACTOR_COMPANY_TAG)) return true;
  return (deal.notes ?? "").includes(CONTRACTOR_LIST_MARKER_PREFIX);
}

export function filterContractorProspects<T extends ContractorFilterDeal>(deals: readonly T[]): T[] {
  return deals.filter(isContractorProspect);
}

const STATE_LINE = /(?:^|\n|\|)\s*State:\s*([A-Za-z]{2})\b/;

/** Two-letter state from the "State: FL" notes line, or null when missing. */
export function contractorState(notes: string | null | undefined): string | null {
  const match = STATE_LINE.exec(notes ?? "");
  return match ? match[1].toUpperCase() : null;
}

function stateRank(state: string): number {
  const index = (CONTRACTOR_PRIORITY_STATES as readonly string[]).indexOf(state);
  return index === -1 ? CONTRACTOR_PRIORITY_STATES.length : index;
}

/** FL first, then the other states A to Z, then "unknown" last. */
export function compareContractorStates(a: string | null, b: string | null): number {
  if (a === b) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  const byRank = stateRank(a) - stateRank(b);
  return byRank !== 0 ? byRank : a.localeCompare(b);
}

export type ContractorStateCount = { state: string | null; count: number };

/** Contractor count per state, in working order (FL first, then A to Z). */
export function countContractorsByState(deals: readonly ContractorFilterDeal[]): ContractorStateCount[] {
  const counts = new Map<string | null, number>();
  for (const deal of deals) {
    if (!isContractorProspect(deal)) continue;
    const state = contractorState(deal.notes);
    counts.set(state, (counts.get(state) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([state, count]) => ({ state, count }))
    .sort((left, right) => compareContractorStates(left.state, right.state));
}

/** Keep only the contractors in one state; "all" keeps every state. */
export function filterContractorsByState<T extends ContractorFilterDeal>(
  deals: readonly T[],
  state: string | null | "all",
): T[] {
  if (state === "all") return [...deals];
  // The state Select uses "unknown" for deals whose notes carry no State line.
  const wanted = state === "unknown" ? null : state;
  return deals.filter((deal) => contractorState(deal.notes) === wanted);
}

/** The state to show for a saved preference, defaulting to the first one that has contractors. */
export function resolveContractorState(
  preferred: string | null,
  states: readonly ContractorStateCount[],
): string {
  if (preferred && states.some((entry) => entry.state === preferred)) return preferred;
  return states[0]?.state ?? "all";
}
