// Admin Design Leads reads whatever design.listLeads returns. The paired
// cabinet-backend change is expected to add the nullable fields below. Until
// that ships, or if a column is missing, every reader treats the value as empty.

export const EMPTY_LEAD_VALUE = "—";

export type DesignLeadRow = {
  id?: number | string | null;
  email?: string | null;
  name?: string | null;
  phone?: string | null;
  roomType?: string | null;
  launchCount?: number | null;
  lastLaunchAt?: string | Date | null;
  userId?: number | null;
  city?: string | null;
  region?: string | null;
  country?: string | null;
  deviceType?: string | null;
  browser?: string | null;
  referrer?: string | null;
  landingPage?: string | null;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
};

const CITY_KEYS = ["city", "locationCity", "approxCity"] as const;
const REGION_KEYS = ["region", "state", "locationRegion", "locationState", "approxRegion"] as const;
const COUNTRY_KEYS = ["country", "locationCountry", "approxCountry"] as const;
const DEVICE_KEYS = ["deviceType", "device"] as const;
const BROWSER_KEYS = ["browser", "browserName"] as const;
const REFERRER_KEYS = ["referrer", "referringSite", "referer"] as const;
const LANDING_KEYS = ["landingPage", "landingUrl", "landing"] as const;
const UTM_SOURCE_KEYS = ["utmSource", "utm_source"] as const;
const UTM_MEDIUM_KEYS = ["utmMedium", "utm_medium"] as const;
const UTM_CAMPAIGN_KEYS = ["utmCampaign", "utm_campaign"] as const;

export function leadText(value: unknown): string {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value !== "string") return "";
  return value.trim();
}

export function leadDash(value: unknown): string {
  return leadText(value) || EMPTY_LEAD_VALUE;
}

function asRecord(lead: unknown): Record<string, unknown> {
  return lead && typeof lead === "object" ? (lead as Record<string, unknown>) : {};
}

function firstLeadText(lead: unknown, keys: readonly string[]): string {
  const row = asRecord(lead);
  for (const key of keys) {
    const text = leadText(row[key]);
    if (text) return text;
  }
  return "";
}

export function designLeadLocation(lead: unknown): string {
  return [firstLeadText(lead, CITY_KEYS), firstLeadText(lead, REGION_KEYS), firstLeadText(lead, COUNTRY_KEYS)]
    .filter(Boolean)
    .join(", ");
}

export function designLeadDevice(lead: unknown): string {
  return [firstLeadText(lead, DEVICE_KEYS), firstLeadText(lead, BROWSER_KEYS)].filter(Boolean).join(" · ");
}

export function designLeadReferrer(lead: unknown): string {
  return firstLeadText(lead, REFERRER_KEYS);
}

export function designLeadLandingPage(lead: unknown): string {
  return firstLeadText(lead, LANDING_KEYS);
}

export function designLeadCampaign(lead: unknown): string {
  return [
    firstLeadText(lead, UTM_SOURCE_KEYS),
    firstLeadText(lead, UTM_MEDIUM_KEYS),
    firstLeadText(lead, UTM_CAMPAIGN_KEYS),
  ]
    .filter(Boolean)
    .join(" / ");
}

export function formatLeadActivity(value: unknown): string {
  if (value == null || value === "") return EMPTY_LEAD_VALUE;
  const date = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(date.getTime())) return EMPTY_LEAD_VALUE;
  return date.toLocaleString();
}

export function designLeadSearchText(lead: unknown): string {
  const row = asRecord(lead);
  return [
    leadText(row.name),
    leadText(row.email),
    leadText(row.phone),
    leadText(row.roomType),
    designLeadLocation(lead),
    designLeadDevice(lead),
    designLeadReferrer(lead),
    designLeadLandingPage(lead),
    designLeadCampaign(lead),
  ]
    .join(" ")
    .toLowerCase();
}

export function designLeadMatchesSearch(lead: unknown, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return designLeadSearchText(lead).includes(needle);
}
