// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FlipProjectView, FlipServerWall } from "@/components/flip/flipProjectTypes";

const toastWarning = vi.fn();
const toastError = vi.fn();
vi.mock("sonner", () => ({
  toast: {
    error: (...args: unknown[]) => toastError(...args),
    success: vi.fn(),
    warning: (...args: unknown[]) => toastWarning(...args),
  },
}));

vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({
    user: { email: "tester@example.com", name: "Tester" },
    loading: false,
    isAuthenticated: true,
  }),
}));

vi.mock("wouter", () => ({
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
  useLocation: () => ["/flip-my-kitchen", vi.fn()],
  useSearch: () => "project=1",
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

const detectWall = vi.fn();
const uploadPhoto = vi.fn();
const saveProject = vi.fn();
const updateProject = vi.fn();
const invalidateGet = vi.fn(async (_input?: unknown) => undefined);
const invalidateList = vi.fn(async (_input?: unknown) => undefined);

const projectState: { current: FlipProjectView } = {
  current: emptyProject(),
};

function wall(
  id: number,
  label: string,
  kind: FlipServerWall["kind"],
  withPhoto = false,
): FlipServerWall {
  return {
    id,
    label,
    kind,
    lengthIn: null,
    tapeConfirmed: false,
    photos: withPhoto ? [{ id: id * 10, wallId: id, kind: "wall", width: 1200, height: 1600 }] : [],
    detection: null,
  };
}

function emptyProject(): FlipProjectView {
  return {
    project: {
      id: 1,
      name: "My kitchen",
      status: "draft",
      isTest: true,
      designId: null,
      ceilingHeightIn: null,
      updatedAt: "2026-12-25T00:00:00Z",
    },
    walls: [
      wall(1, "Back wall", "back"),
      wall(2, "Island", "other"),
      wall(3, "Front wall", "front"),
    ],
    otherPhotos: [],
  };
}

function detectedWall(base: FlipServerWall): FlipServerWall {
  return {
    ...base,
    lengthIn: 120,
    detection: {
      id: base.id,
      status: "complete",
      photoId: base.photos[0]?.id ?? base.id * 10,
      wallQuad: null,
      items: [],
      wallConfidence: 0.9,
      tapeLengthIn: 120,
      ceilingHeightIn: 96,
      ceilingConfidence: 0.8,
      ceilingSource: "ai",
      notes: [],
      stale: false,
      staleReasons: [],
      error: null,
    },
  };
}

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      flipMyKitchen: {
        projects: {
          get: { invalidate: (input?: unknown) => invalidateGet(input) },
          list: { invalidate: (input?: unknown) => invalidateList(input) },
        },
      },
    }),
    flipMyKitchen: {
      access: {
        useQuery: () => ({
          isLoading: false,
          error: null,
          data: { canUseFeature: true, testLabel: true, featureState: "test" },
        }),
      },
      projects: {
        get: {
          useQuery: () => ({
            isLoading: false,
            error: null,
            data: projectState.current,
          }),
        },
        list: { useQuery: () => ({ isLoading: false, error: null, data: [] }) },
        create: { useMutation: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false }) },
        save: { useMutation: () => ({ mutateAsync: (input: unknown) => saveProject(input), isPending: false }) },
        update: { useMutation: () => ({ mutateAsync: (input: unknown) => updateProject(input), isPending: false }) },
        updateWall: { useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }) },
        addWall: { useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }) },
        deleteWall: { useMutation: () => ({ mutateAsync: vi.fn() }) },
        uploadPhoto: { useMutation: () => ({ mutateAsync: (input: unknown) => uploadPhoto(input) }) },
        deletePhoto: { useMutation: () => ({ mutateAsync: vi.fn() }) },
        detectWall: { useMutation: () => ({ mutateAsync: (input: unknown) => detectWall(input) }) },
        saveDetection: { useMutation: () => ({ mutateAsync: vi.fn() }) },
        openDesigner: { useMutation: () => ({ mutateAsync: vi.fn() }) },
        photoUrl: { useQuery: () => ({ isLoading: false, error: null, data: { url: "https://example.test/photo.jpg" } }) },
      },
    },
  },
}));

import FlipMyKitchen from "./FlipMyKitchen";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  toastWarning.mockReset();
  toastError.mockReset();
  detectWall.mockReset();
  uploadPhoto.mockReset();
  saveProject.mockReset();
  updateProject.mockReset();
  localStorage.clear();
  invalidateGet.mockReset();
  invalidateList.mockReset();
  projectState.current = emptyProject();
  uploadPhoto.mockImplementation(async (input: { wallId: number }) => {
    projectState.current = {
      ...projectState.current,
      walls: projectState.current.walls.map((entry) =>
        entry.id === input.wallId
          ? { ...entry, photos: [{ id: entry.id * 10, wallId: entry.id, kind: "wall", width: 1200, height: 1600 }] }
          : entry,
      ),
    };
    return projectState.current;
  });
  saveProject.mockImplementation(async () => projectState.current);
  detectWall.mockImplementation(async (input: { wallId: number }) => {
    projectState.current = {
      ...projectState.current,
      walls: projectState.current.walls.map((entry) =>
        entry.id === input.wallId ? detectedWall({ ...entry, photos: entry.photos.length ? entry.photos : [{ id: entry.id * 10, wallId: entry.id, kind: "wall", width: 1200, height: 1600 }] }) : entry,
      ),
    };
    return projectState.current;
  });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

async function renderPage() {
  await act(async () => {
    root.render(<FlipMyKitchen />);
  });
  await act(async () => {
    await Promise.resolve();
  });
}

async function flush() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
}

async function uploadOnWall(wallId: number) {
  const card = container.querySelector(`[data-testid="flip-wall-${wallId}"]`);
  if (!card) throw new Error(`missing wall card ${wallId}`);
  const input = card.querySelector<HTMLInputElement>('input[type="file"]:not([capture])');
  if (!input) throw new Error(`missing gallery input for wall ${wallId}`);
  Object.defineProperty(input, "files", {
    configurable: true,
    value: [new File([new Uint8Array(4)], `wall-${wallId}.jpg`, { type: "image/jpeg" })],
  });
  await act(async () => {
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await flush();
}

function detectingOverlay(wallId: number) {
  return container.querySelector(`[data-testid="flip-wall-${wallId}"] [data-testid="flip-wall-detecting"]`);
}

describe("Flip My Kitchen automatic detection on photo upload", () => {
  it("uploads a photo on the 1st wall and automatically runs detectWall for that wall", async () => {
    let releaseDetect: (value: FlipProjectView) => void = () => {};
    detectWall.mockImplementation(
      () =>
        new Promise<FlipProjectView>((resolve) => {
          releaseDetect = resolve;
        }),
    );

    await renderPage();
    expect(container.textContent).toContain("1. Photograph and measure each wall");

    await uploadOnWall(1);

    expect(uploadPhoto).toHaveBeenCalledTimes(1);
    expect(uploadPhoto.mock.calls[0]![0]).toMatchObject({ projectId: 1, wallId: 1 });
    expect(detectWall).toHaveBeenCalledTimes(1);
    expect(detectWall.mock.calls[0]![0]).toMatchObject({ projectId: 1, wallId: 1 });
    expect(detectingOverlay(1)?.textContent).toContain("Detecting layout...");
    expect(container.textContent).toContain("1. Photograph and measure each wall");
    expect(container.querySelector('[data-testid="flip-layout-stage"]')).toBeNull();

    await act(async () => {
      releaseDetect(projectState.current);
      await Promise.resolve();
    });
    await flush();

    expect(detectWall).toHaveBeenCalledTimes(1);
    expect(invalidateGet).toHaveBeenCalled();
    expect(detectingOverlay(1)).toBeNull();
    expect(container.textContent).toContain("1. Photograph and measure each wall");
  });

  it("auto-detects a 2nd and 3rd elevation photo without clicking Detect remaining walls", async () => {
    const pending = new Map<number, (value: FlipProjectView) => void>();
    detectWall.mockImplementation(
      (input: { wallId: number }) =>
        new Promise<FlipProjectView>((resolve) => {
          pending.set(input.wallId, resolve);
        }),
    );

    await renderPage();
    await uploadOnWall(1);
    await uploadOnWall(2);
    await uploadOnWall(3);

    expect(detectWall).toHaveBeenCalledTimes(3);
    expect(detectWall.mock.calls.map((call) => call[0])).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ projectId: 1, wallId: 1 }),
        expect.objectContaining({ projectId: 1, wallId: 2 }),
        expect.objectContaining({ projectId: 1, wallId: 3 }),
      ]),
    );
    expect(detectingOverlay(1)?.textContent).toContain("Detecting layout...");
    expect(detectingOverlay(2)?.textContent).toContain("Detecting layout...");
    expect(detectingOverlay(3)?.textContent).toContain("Detecting layout...");
    expect(container.textContent).toContain("1. Photograph and measure each wall");
    expect(container.querySelector('[data-testid="flip-detect-layout"]')).toBeNull();

    await act(async () => {
      pending.get(2)?.(projectState.current);
      pending.get(3)?.(projectState.current);
      pending.get(1)?.(projectState.current);
      await Promise.resolve();
    });
    await flush();

    expect(detectWall).toHaveBeenCalledTimes(3);
    expect(invalidateGet.mock.calls.length).toBeGreaterThanOrEqual(3);
    expect(container.textContent).toContain("1. Photograph and measure each wall");
  });

  it("degrades gracefully when auto-detect fails and leaves manual Detect available", async () => {
    detectWall.mockRejectedValue(new Error("Network request failed"));

    await renderPage();
    await uploadOnWall(1);
    await flush();

    expect(detectWall).toHaveBeenCalledTimes(1);
    const warning = container.querySelector('[data-testid="flip-wall-1"] [data-testid="flip-wall-detect-warning"]');
    expect(warning?.textContent).toContain("automatic detection failed");
    expect(warning?.textContent).toContain("Network request failed");
    expect(toastWarning).toHaveBeenCalled();
    expect(detectingOverlay(1)).toBeNull();
    expect(container.textContent).toContain("1. Photograph and measure each wall");
    expect(projectState.current.walls.find((entry) => entry.id === 1)?.detection).toBeNull();

    const layoutButton = Array.from(container.querySelectorAll("button")).find((button) =>
      button.textContent?.includes("3. Layout"),
    );
    expect(layoutButton).toBeTruthy();
    await act(async () => {
      layoutButton!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await flush();

    const detectLayout = container.querySelector<HTMLButtonElement>('[data-testid="flip-detect-layout"]');
    expect(detectLayout).not.toBeNull();
    expect(detectLayout?.disabled).toBe(false);
    expect(detectLayout?.textContent).toMatch(/Detect layout from photos|Detect remaining walls/);

    detectWall.mockImplementation(async (input: { wallId: number }) => {
      projectState.current = {
        ...projectState.current,
        walls: projectState.current.walls.map((entry) =>
          entry.id === input.wallId ? detectedWall(entry) : entry,
        ),
      };
      return projectState.current;
    });
    await act(async () => {
      detectLayout!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await flush();
    expect(detectWall.mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(detectWall.mock.calls.at(-1)![0]).toMatchObject({ projectId: 1, wallId: 1 });
  });

  it("shows the backend timeout message when automatic detection times out", async () => {
    detectWall.mockRejectedValue(new Error("Vision request timed out after 25000ms"));

    await renderPage();
    await uploadOnWall(1);
    await flush();

    const warning = container.querySelector('[data-testid="flip-wall-1"] [data-testid="flip-wall-detect-warning"]');
    expect(warning?.textContent).toContain("Vision request timed out after 25000ms");
    expect(warning?.textContent).not.toContain("shoot straight-on");
  });

  it("relabels unused factory Back/Right/Front/Left slots to Wall 1–4 on a new project", async () => {
    projectState.current = {
      ...emptyProject(),
      walls: [
        wall(1, "Back Wall", "back"),
        wall(2, "Right Wall", "right"),
        wall(3, "Front Sink Wall", "front"),
        wall(4, "Left Wall", "left"),
      ],
    };

    await renderPage();
    await flush();

    expect(container.querySelector('[data-testid="flip-wall-role-badge-1"]')?.textContent).toBe("Wall 1");
    expect(container.querySelector('[data-testid="flip-wall-role-badge-2"]')?.textContent).toBe("Wall 2");
    expect(container.querySelector('[data-testid="flip-wall-role-badge-3"]')?.textContent).toBe("Wall 3");
    expect(container.querySelector('[data-testid="flip-wall-role-badge-4"]')?.textContent).toBe("Wall 4");
  });

  it("applies a vision-detected 45° corner after detectWall returns adjacentWalls", async () => {
    projectState.current = {
      ...emptyProject(),
      walls: [
        wall(1, "Wall 1", "other"),
        wall(2, "Wall 2", "other"),
      ],
    };
    detectWall.mockImplementation(async (input: { wallId: number }) => {
      const next = {
        ...projectState.current,
        walls: projectState.current.walls.map((entry) =>
          entry.id === input.wallId
            ? detectedWall({
                ...entry,
                photos: entry.photos.length
                  ? entry.photos
                  : [{ id: entry.id * 10, wallId: entry.id, kind: "wall", width: 1200, height: 1600 }],
              })
            : entry,
        ),
        adjacentWalls: [{ side: "right" as const, cornerAngleDeg: 45, label: "Wall 2" }],
      };
      projectState.current = next;
      return next;
    });

    await renderPage();
    await uploadOnWall(1);
    await flush();

    expect(container.querySelector<HTMLSelectElement>('[data-testid="flip-wall-joint-angle-1"]')?.value).toBe("45");
  });
});

describe("an L-shaped pick", () => {
  it("shows two walls and two length boxes, and tells the photo reader it is an L", async () => {
    await renderPage();
    expect(container.querySelector('[data-testid="flip-wall-3"]')).not.toBeNull();
    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="flip-kitchen-shape-l"]')!.click();
    });
    await flush();
    expect(container.querySelector('[data-testid="flip-wall-1"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="flip-wall-2"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="flip-wall-3"]')).toBeNull();
    expect(updateProject).toHaveBeenCalledWith(expect.objectContaining({ id: 1, kitchenShape: "l_shape" }));

    const boxes = Array.from(container.querySelectorAll<HTMLInputElement>('[data-testid="flip-shape-wall-lengths"] input'));
    expect(boxes).toHaveLength(2);
    for (const [index, value] of ["144", "120"].entries()) {
      await act(async () => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(boxes[index]!, value);
        boxes[index]!.dispatchEvent(new Event("input", { bubbles: true }));
        boxes[index]!.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
      });
    }
    await flush();
    const saved = saveProject.mock.calls.at(-1)![0] as { walls: Array<{ id: number; lengthIn: number; tapeConfirmed: boolean }> };
    expect(saved.walls.slice(0, 2)).toMatchObject([
      { id: 1, lengthIn: 144, tapeConfirmed: true },
      { id: 2, lengthIn: 120, tapeConfirmed: true },
    ]);

    await uploadOnWall(1);
    await flush();
    expect(detectWall).toHaveBeenCalledWith(expect.objectContaining({ wallId: 1, kitchenShape: "l_shape" }));
  });
});
