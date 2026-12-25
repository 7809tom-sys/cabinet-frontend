// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FLIP_ANGLE_SHOT_WARNING, FLIP_STRAIGHT_ON_SHOOTING_TIP } from "@/lib/flipAngleShot";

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
    detectFlipPhotoAngleShot: async () => false,
  };
});

import { FlipWallCard, type FlipWallDraft } from "./FlipWallCard";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const wall: FlipWallDraft = { id: 7, label: "Back wall", kind: "back", lengthText: "", tapeConfirmed: false };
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
  it("shows the shooting tip next to the photo uploader", async () => {
    await renderCard({ photo: undefined });
    expect(container.querySelector('[data-testid="flip-straight-on-tip"]')?.textContent).toBe(
      FLIP_STRAIGHT_ON_SHOOTING_TIP,
    );
  });

  it("renders the exact warning copy when isAngleShot is true", async () => {
    await renderCard({ detection: { isAngleShot: true } });
    const banner = container.querySelector('[data-testid="flip-angle-shot-warning"]');
    expect(banner).not.toBeNull();
    expect(banner?.textContent).toContain(FLIP_ANGLE_SHOT_WARNING);
    expect(container.querySelector('[data-testid="flip-angle-shot-reupload"]')?.textContent).toContain(
      "Re-upload a straight-on photo",
    );
  });

  it("renders the exact warning copy when angleWarning is present", async () => {
    await renderCard({ detection: { angleWarning: "Angle shot" } });
    expect(container.querySelector('[data-testid="flip-angle-shot-warning"]')?.textContent).toContain(
      FLIP_ANGLE_SHOT_WARNING,
    );
  });

  it("renders the exact warning copy when warnings[] mentions Angle shot", async () => {
    await renderCard({ detection: { warnings: ["Angle shot: camera is oblique"] } });
    expect(container.querySelector('[data-testid="flip-angle-shot-warning"]')?.textContent).toContain(
      FLIP_ANGLE_SHOT_WARNING,
    );
  });

  it("renders the warning when cameraAngle is angled", async () => {
    await renderCard({ detection: { cameraAngle: "angled" } });
    expect(container.querySelector('[data-testid="flip-angle-shot-warning"]')?.textContent).toContain(
      FLIP_ANGLE_SHOT_WARNING,
    );
  });

  it("stays hidden on straight-on detections", async () => {
    await renderCard({
      detection: { isAngleShot: false, cameraAngle: "straight", warnings: ["Low confidence on one filler"] },
    });
    expect(container.querySelector('[data-testid="flip-angle-shot-warning"]')).toBeNull();
  });
});
