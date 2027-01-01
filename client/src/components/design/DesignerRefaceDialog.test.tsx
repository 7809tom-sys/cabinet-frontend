// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { withRefaceFronts } from "@/lib/designerReface";

vi.mock("@/lib/trpc", () => ({
  trpc: {
    flipMyKitchen: {
      access: { useQuery: () => ({ data: { canUseFeature: true, canUseReface: true } }) },
      projects: { getPricingConfig: { useQuery: () => ({ data: { refaceMarginPercent: 20 }, error: null }) } },
    },
  },
}));

import { DesignerRefaceDialog } from "./DesignerRefaceDialog";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const room = { width: 120, depth: 120, ceilingHeight: 96 } as never;
const kitchen = () => withRefaceFronts([{ uid: "b", placement: "base", masterCode: "B18", width: 18, height: 34.5, depth: 24, x: 0, y: 0, rotation: 0, qty: 3 }] as never);

it("keeps the main dialog contract and lets a person pick the door before a price", async () => {
  const placed = kitchen();
  const onFrontsChange = vi.fn();
  const root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => root.render(
    <DesignerRefaceDialog open onOpenChange={() => {}} placed={placed} room={room} onFrontsChange={onFrontsChange} pricing={{ tier: "homeowner", newCabinetsUsd: 4000 }} />,
  ));
  expect(document.body.textContent).toContain("Which door do you want?");
  expect(document.body.textContent).toContain("2 1/2");
  expect(document.body.textContent).toContain("No price yet");
  await act(async () => Array.from(document.querySelectorAll("button")).find((entry) => entry.textContent!.includes("Raised panel"))!.click());
  expect(document.body.textContent).toContain("Pick painted or stained.");
  await act(async () => root.unmount());
});

it("hides prices when the Designer leaves pricing out", async () => {
  const root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => root.render(
    <DesignerRefaceDialog open onOpenChange={() => {}} placed={kitchen()} room={room} onFrontsChange={() => {}} pricing={null} />,
  ));
  expect(document.body.textContent).toContain("Which door do you want?");
  expect(document.body.querySelector('[data-testid="designer-reface-price"]')).toBeNull();
  expect(document.body.textContent).not.toContain("$");
  await act(async () => root.unmount());
});
