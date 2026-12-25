// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const toastError = vi.fn();
vi.mock("sonner", () => ({ toast: { error: (...args: unknown[]) => toastError(...args), success: vi.fn() } }));
vi.mock("@/lib/trpc", () => ({
  trpc: { flipMyKitchen: { projects: { photoUrl: { useQuery: () => ({ isLoading: false, error: null, data: null }) } } } },
}));

const prepare = vi.fn();
vi.mock("@/lib/flipPhotoUpload", () => ({
  prepareFlipPhotoUpload: (file: File) => prepare(file),
}));

import { FlipWallCard, type FlipWallDraft } from "./FlipWallCard";
import { FlipCameraModal, FLIP_CAMERA_BLOCKED_MESSAGE } from "./FlipCameraModal";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const wall: FlipWallDraft = { id: 7, label: "Back wall", kind: "back", lengthText: "", tapeConfirmed: false };

let container: HTMLDivElement;
let root: Root;

type FakeTrack = { stop: ReturnType<typeof vi.fn>; kind: string };
function fakeStream() {
  const tracks: FakeTrack[] = [{ stop: vi.fn(), kind: "video" }];
  return { stream: { getTracks: () => tracks } as unknown as MediaStream, tracks };
}

const getUserMedia = vi.fn();
const originalMediaDevices = Object.getOwnPropertyDescriptor(navigator, "mediaDevices");

function setMediaDevices(value: unknown) {
  Object.defineProperty(navigator, "mediaDevices", { configurable: true, writable: true, value });
}

let drawn: Array<[number, number]> = [];
const originalGetContext = HTMLCanvasElement.prototype.getContext;
const originalToBlob = HTMLCanvasElement.prototype.toBlob;
const originalPlay = HTMLMediaElement.prototype.play;

beforeEach(() => {
  toastError.mockReset();
  prepare.mockReset();
  getUserMedia.mockReset();
  drawn = [];
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  HTMLMediaElement.prototype.play = vi.fn().mockResolvedValue(undefined);
  HTMLCanvasElement.prototype.getContext = vi.fn(() => ({
    drawImage: (_video: unknown, _x: number, _y: number, w: number, h: number) => {
      drawn.push([w, h]);
    },
  })) as unknown as typeof HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.toBlob = function (cb: BlobCallback, type?: string) {
    cb(new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: type ?? "image/jpeg" }));
  };
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  document.body.querySelectorAll('[data-testid="flip-camera-modal"]').forEach((el) => el.remove());
  HTMLCanvasElement.prototype.getContext = originalGetContext;
  HTMLCanvasElement.prototype.toBlob = originalToBlob;
  HTMLMediaElement.prototype.play = originalPlay;
  if (originalMediaDevices) Object.defineProperty(navigator, "mediaDevices", originalMediaDevices);
  else setMediaDevices(undefined);
});

async function flush() {
  for (let i = 0; i < 4; i++) {
    await act(async () => {
      await Promise.resolve();
    });
  }
}

async function click(el: Element | null | undefined) {
  expect(el).toBeTruthy();
  await act(async () => {
    el!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  await flush();
}

function buttonByText(text: string, scope: ParentNode = document.body) {
  return Array.from(scope.querySelectorAll("button")).find((b) => b.textContent?.trim() === text || b.textContent?.includes(text));
}

function makeVideoReady(width = 1280, height = 960) {
  const video = document.body.querySelector<HTMLVideoElement>('[data-testid="flip-camera-video"]')!;
  Object.defineProperty(video, "videoWidth", { configurable: true, value: width });
  Object.defineProperty(video, "videoHeight", { configurable: true, value: height });
  return video;
}

describe("FlipWallCard in-page camera", () => {
  it("opens the in-page camera modal on Take photo when getUserMedia is available, without the hidden camera input", async () => {
    const { stream } = fakeStream();
    getUserMedia.mockResolvedValue(stream);
    setMediaDevices({ getUserMedia });
    await act(async () => {
      root.render(<FlipWallCard wall={wall} onPatch={() => {}} onUpload={async () => {}} />);
    });
    const cameraInput = container.querySelector<HTMLInputElement>('input[type="file"][capture]')!;
    const nativeClick = vi.spyOn(cameraInput, "click");

    await click(buttonByText("Take photo", container));

    const modal = document.body.querySelector('[data-testid="flip-camera-modal"]');
    expect(modal).not.toBeNull();
    expect(modal?.getAttribute("role")).toBe("dialog");
    expect(modal?.getAttribute("aria-modal")).toBe("true");
    expect(document.body.querySelector('[data-testid="flip-camera-wall-label"]')?.textContent).toBe("Back wall");
    expect(nativeClick).not.toHaveBeenCalled();
    expect(getUserMedia).toHaveBeenCalledTimes(1);
    expect(getUserMedia.mock.calls[0][0]).toMatchObject({ video: { facingMode: { ideal: "environment" } }, audio: false });
  });

  it("falls back to the native camera file input when getUserMedia is unavailable", async () => {
    setMediaDevices(undefined);
    await act(async () => {
      root.render(<FlipWallCard wall={wall} onPatch={() => {}} onUpload={async () => {}} />);
    });
    const cameraInput = container.querySelector<HTMLInputElement>('input[type="file"][capture]')!;
    const nativeClick = vi.spyOn(cameraInput, "click").mockImplementation(() => {});
    await click(buttonByText("Take photo", container));
    expect(nativeClick).toHaveBeenCalledTimes(1);
    expect(document.body.querySelector('[data-testid="flip-camera-modal"]')).toBeNull();
  });

  it("feeds a captured JPEG through prepareFlipPhotoUpload and onUpload, and stops the camera tracks", async () => {
    const { stream, tracks } = fakeStream();
    getUserMedia.mockResolvedValue(stream);
    setMediaDevices({ getUserMedia });
    prepare.mockResolvedValue({ fileBase64: "AAAA", mimeType: "image/jpeg", width: 1280, height: 960 });
    const onUpload = vi.fn(async () => {});
    await act(async () => {
      root.render(<FlipWallCard wall={wall} onPatch={() => {}} onUpload={onUpload} />);
    });
    await click(buttonByText("Take photo", container));

    const capture = buttonByText("Capture photo")!;
    expect(capture.disabled).toBe(true);
    const video = makeVideoReady(1280, 960);
    await act(async () => {
      video.dispatchEvent(new Event("loadedmetadata"));
    });
    expect(buttonByText("Capture photo")!.disabled).toBe(false);

    await click(buttonByText("Capture photo"));

    expect(drawn).toEqual([[1280, 960]]);
    expect(prepare).toHaveBeenCalledTimes(1);
    const file = prepare.mock.calls[0][0] as File;
    expect(file).toBeInstanceOf(File);
    expect(file.type).toBe("image/jpeg");
    expect(file.name).toBe("wall-photo.jpg");
    expect(onUpload).toHaveBeenCalledWith({ fileBase64: "AAAA", mimeType: "image/jpeg", width: 1280, height: 960 });
    expect(tracks[0].stop).toHaveBeenCalled();
    expect(document.body.querySelector('[data-testid="flip-camera-modal"]')).toBeNull();
  });

  it("shows a capture upload failure inline on the wall card", async () => {
    const { stream } = fakeStream();
    getUserMedia.mockResolvedValue(stream);
    setMediaDevices({ getUserMedia });
    prepare.mockRejectedValue(new Error("This photo is too large to upload."));
    await act(async () => {
      root.render(<FlipWallCard wall={wall} onPatch={() => {}} onUpload={async () => {}} />);
    });
    await click(buttonByText("Take photo", container));
    const video = makeVideoReady();
    await act(async () => {
      video.dispatchEvent(new Event("loadedmetadata"));
    });
    await click(buttonByText("Capture photo"));
    expect(container.querySelector('[data-testid="flip-wall-upload-error"]')?.textContent).toBe("This photo is too large to upload.");
    expect(toastError).toHaveBeenCalledWith("This photo is too large to upload.");
  });

  it("shows the blocked-camera message and opens the gallery from Choose from gallery", async () => {
    getUserMedia.mockRejectedValue(Object.assign(new Error("denied"), { name: "NotAllowedError" }));
    setMediaDevices({ getUserMedia });
    await act(async () => {
      root.render(<FlipWallCard wall={wall} onPatch={() => {}} onUpload={async () => {}} />);
    });
    const galleryInput = container.querySelector<HTMLInputElement>('input[type="file"]:not([capture])')!;
    const galleryClick = vi.spyOn(galleryInput, "click").mockImplementation(() => {});
    await click(buttonByText("Take photo", container));

    const alert = document.body.querySelector('[data-testid="flip-camera-error"]');
    expect(alert?.getAttribute("role")).toBe("alert");
    expect(alert?.textContent).toBe(FLIP_CAMERA_BLOCKED_MESSAGE);
    expect(getUserMedia).toHaveBeenCalledTimes(1);

    await click(buttonByText("Choose from gallery"));
    expect(galleryClick).toHaveBeenCalledTimes(1);
    expect(document.body.querySelector('[data-testid="flip-camera-modal"]')).toBeNull();
  });

  it("stops all camera tracks when the modal is closed with Cancel", async () => {
    const { stream, tracks } = fakeStream();
    getUserMedia.mockResolvedValue(stream);
    setMediaDevices({ getUserMedia });
    await act(async () => {
      root.render(<FlipWallCard wall={wall} onPatch={() => {}} onUpload={async () => {}} />);
    });
    await click(buttonByText("Take photo", container));
    await click(buttonByText("Cancel"));
    expect(tracks[0].stop).toHaveBeenCalled();
    expect(document.body.querySelector('[data-testid="flip-camera-modal"]')).toBeNull();
  });
});

describe("FlipCameraModal", () => {
  it("retries with plain video constraints when the rear camera request is overconstrained", async () => {
    const { stream } = fakeStream();
    getUserMedia
      .mockRejectedValueOnce(Object.assign(new Error("overconstrained"), { name: "OverconstrainedError" }))
      .mockResolvedValueOnce(stream);
    setMediaDevices({ getUserMedia });
    await act(async () => {
      root.render(<FlipCameraModal wallLabel="Left wall" onCapture={() => {}} onClose={() => {}} onFallbackGallery={() => {}} />);
    });
    await flush();
    expect(getUserMedia).toHaveBeenCalledTimes(2);
    expect(getUserMedia.mock.calls[1][0]).toEqual({ video: true, audio: false });
    expect(document.body.querySelector('[data-testid="flip-camera-error"]')).toBeNull();
  });

  it("switches facing mode with Flip camera and stops the previous stream", async () => {
    const first = fakeStream();
    const second = fakeStream();
    getUserMedia.mockResolvedValueOnce(first.stream).mockResolvedValueOnce(second.stream);
    setMediaDevices({ getUserMedia });
    await act(async () => {
      root.render(<FlipCameraModal wallLabel="Left wall" onCapture={() => {}} onClose={() => {}} onFallbackGallery={() => {}} />);
    });
    await flush();
    await click(buttonByText("Flip camera"));
    expect(first.tracks[0].stop).toHaveBeenCalled();
    expect(getUserMedia.mock.calls[1][0]).toMatchObject({ video: { facingMode: { ideal: "user" } } });
  });

  it("stops all media tracks on unmount", async () => {
    const { stream, tracks } = fakeStream();
    getUserMedia.mockResolvedValue(stream);
    setMediaDevices({ getUserMedia });
    await act(async () => {
      root.render(<FlipCameraModal wallLabel="Left wall" onCapture={() => {}} onClose={() => {}} onFallbackGallery={() => {}} />);
    });
    await flush();
    expect(tracks[0].stop).not.toHaveBeenCalled();
    await act(async () => {
      root.render(<div />);
    });
    expect(tracks[0].stop).toHaveBeenCalled();
  });

  it("stops a stream that resolves after the modal was closed", async () => {
    const { stream, tracks } = fakeStream();
    let resolveStream: (s: MediaStream) => void = () => {};
    getUserMedia.mockImplementation(() => new Promise<MediaStream>((resolve) => {
      resolveStream = resolve;
    }));
    setMediaDevices({ getUserMedia });
    await act(async () => {
      root.render(<FlipCameraModal wallLabel="Left wall" onCapture={() => {}} onClose={() => {}} onFallbackGallery={() => {}} />);
    });
    await act(async () => {
      root.render(<div />);
    });
    await act(async () => {
      resolveStream(stream);
      await Promise.resolve();
    });
    expect(tracks[0].stop).toHaveBeenCalled();
  });
});
