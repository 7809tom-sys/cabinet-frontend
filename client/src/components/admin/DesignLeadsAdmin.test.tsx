// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const listState = vi.hoisted(() => ({
  current: {
    data: undefined as unknown[] | undefined,
    isLoading: false,
  },
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    design: {
      listLeads: { useQuery: () => listState.current },
    },
  },
}));

import DesignLeadsAdmin from "./DesignLeadsAdmin";

const detailedLead = {
  id: 11,
  email: "jordan@example.com",
  name: "Jordan Tester",
  phone: "941-555-0100",
  roomType: "kitchen",
  launchCount: 2,
  lastLaunchAt: "2026-12-20T15:04:00.000Z",
  userId: null,
  city: "Sarasota",
  region: "FL",
  country: "US",
  deviceType: "mobile",
  browser: "Safari",
  referrer: "https://houzz.com/kitchens",
  landingPage: "/design?utm_source=houzz",
  utmSource: "houzz",
  utmMedium: "referral",
  utmCampaign: "spring",
};

const legacyLead = {
  id: 12,
  email: "legacy@example.com",
  name: "Legacy Guest",
  phone: null,
  roomType: null,
  launchCount: 1,
  lastLaunchAt: "2026-12-01T12:00:00.000Z",
  userId: 44,
};

afterEach(() => {
  cleanup();
  listState.current = { data: undefined, isLoading: false };
});

describe("DesignLeadsAdmin", () => {
  it("shows location, device, source, landing page, and campaign for a lead", () => {
    listState.current = { data: [detailedLead], isLoading: false };
    render(<DesignLeadsAdmin />);

    const table = screen.getByTestId("design-leads-table");
    expect(within(table).getByText("Jordan Tester")).toBeTruthy();
    expect(within(table).getByText("Sarasota, FL, US")).toBeTruthy();
    expect(within(table).getByText("mobile · Safari")).toBeTruthy();
    expect(within(table).getByText("https://houzz.com/kitchens")).toBeTruthy();
    expect(within(table).getByText("/design?utm_source=houzz")).toBeTruthy();
    expect(within(table).getByText("houzz / referral / spring")).toBeTruthy();

    const cards = screen.getByTestId("design-leads-cards");
    expect(within(cards).getByText("Location")).toBeTruthy();
    expect(within(cards).getByText("Sarasota, FL, US")).toBeTruthy();
    expect(within(cards).getByText("Campaign")).toBeTruthy();
    expect(within(cards).getByText("houzz / referral / spring")).toBeTruthy();
  });

  it("shows a dash when the backend has not added the new fields", () => {
    listState.current = { data: [legacyLead], isLoading: false };
    render(<DesignLeadsAdmin />);

    const table = screen.getByTestId("design-leads-table");
    expect(within(table).getByText("legacy@example.com")).toBeTruthy();
    expect(within(table).getByText("Member")).toBeTruthy();
    const dashes = within(table).getAllByText("—");
    expect(dashes.length).toBeGreaterThanOrEqual(6);
  });

  it("keeps search working across contact fields and the new details", () => {
    listState.current = { data: [detailedLead, legacyLead], isLoading: false };
    render(<DesignLeadsAdmin />);

    fireEvent.change(screen.getByPlaceholderText("Search name, email, phone, location, source"), {
      target: { value: "sarasota" },
    });
    expect(screen.getAllByText("jordan@example.com").length).toBeGreaterThan(0);
    expect(screen.queryByText("legacy@example.com")).toBeNull();

    fireEvent.change(screen.getByPlaceholderText("Search name, email, phone, location, source"), {
      target: { value: "legacy" },
    });
    expect(screen.getAllByText("legacy@example.com").length).toBeGreaterThan(0);
    expect(screen.queryByText("jordan@example.com")).toBeNull();
  });

  it("does not crash when listLeads returns nothing", () => {
    listState.current = { data: undefined, isLoading: false };
    render(<DesignLeadsAdmin />);
    expect(screen.getByText("No design leads captured yet.")).toBeTruthy();
  });
});
