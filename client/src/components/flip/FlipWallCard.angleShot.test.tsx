// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FLIP_STRAIGHT_ON_SHOOTING_TIP } from "@/lib/flipAngleShot";

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("@/lib/trpc", () => ({
  trpc: { flipMyKitchen: { projects: { photoUrl: { useQuery: () => ({ isLoading: false, error: null, data: null }) } } } },
}));
vi.mock("@/lib/flipPhotoUpload", () => ({
  prepareFlipPhotoUpload: async () => ({ fileBase64: "AAAA", mimeType: "image/jpeg", width: 10, height: 10 }),
}));
vi.mock("@/lib/flipAngleShot", async () => {
  const actual = await vi.importActual<typeof import("@/lib/flipAngleShot")>("@/lib/flipAngleShot");
  return {
    ...actual,
    detectFlipPhotoAngleShot: async () => true,
  };
});

import { FlipWallCard, type FlipWallDraft } from "./FlipWallCard";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const wall: FlipWallDraft = { id: 7, label: "Wall 1", kind: "other", lengthText: "", tapeConfirmed: false };
const photo = { id: 3, wallId: 7, kind: "wall" as const, width: 10, height: 10 };

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

async function renderCard(props: Partial<React.ComponentProps<typeof FlipWallCard>> = {}) {
  await act(async () => {
    root.render(
      <FlipWallCard
        wall={wall}
        photo={photo}
        onPatch={() => {}}
        onUpload={async () => {}}
        {...props}
      />,
    );
  });
}

describe("FlipWallCard angle-shot warning", () => {
  it("shows the wide-photo tip next to the photo uploader", async () => {
    await renderCard({ photo: undefined });
    expect(container.querySelector('[data-testid="flip-straight-on-tip"]')?.textContent).toBe(
      FLIP_STRAIGHT_ON_SHOOTING_TIP,
    );
  });

  it("does not block a wide or angled detection with a straight-on penalty", async () => {
    await renderCard({ detection: { isAngleShot: true } });
    expect(container.querySelector('[data-testid="flip-angle-shot-warning"]')).toBeNull();
    expect(container.textContent).not.toContain("shoot straight-on");
  });

  it("does not show a straight-on penalty when angleWarning is present", async () => {
    await renderCard({ detection: { angleWarning: "Angle shot" } });
    expect(container.querySelector('[data-testid="flip-angle-shot-warning"]')).toBeNull();
  });

  it("does not show a straight-on penalty when warnings[] mentions Angle shot", async () => {
    await renderCard({ detection: { warnings: ["Angle shot: camera is oblique"] } });
    expect(container.querySelector('[data-testid="flip-angle-shot-warning"]')).toBeNull();
  });

  it("does not show a straight-on penalty when cameraAngle is angled", async () => {
    await renderCard({ detection: { cameraAngle: "angled" } });
    expect(container.querySelector('[data-testid="flip-angle-shot-warning"]')).toBeNull();
  });

  it("stays hidden on straight-on detections", async () => {
    await renderCard({
      detection: { isAngleShot: false, cameraAngle: "straight", warnings: ["Low confidence on one filler"] },
    });
    expect(container.querySelector('[data-testid="flip-angle-shot-warning"]')).toBeNull();
  });

  it("shows the backend timeout message on the wall card", async () => {
    await renderCard({
      detectWarning: "Wall 1: automatic detection failed. Vision request timed out after 25000ms. Use Detect on the Layout step to try again.",
    });
    expect(container.querySelector('[data-testid="flip-wall-detect-warning"]')?.textContent).toContain(
      "Vision request timed out after 25000ms",
    );
    expect(container.textContent).not.toContain("shoot straight-on");
  });
});
