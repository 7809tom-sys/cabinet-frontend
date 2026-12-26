import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Camera, ImagePlus, SwitchCamera, X } from "lucide-react";
import { Button } from "@/components/ui/button";

type FacingMode = "environment" | "user";

export const FLIP_CAMERA_BLOCKED_MESSAGE =
  "Camera access was blocked. Allow camera permission in your browser settings, or choose a photo from your gallery.";
export const FLIP_CAMERA_UNAVAILABLE_MESSAGE =
  "The camera could not be started on this device. Choose a photo from your gallery instead.";

function errorName(error: unknown): string {
  return typeof error === "object" && error !== null && "name" in error ? String((error as { name?: unknown }).name ?? "") : "";
}

function stopStream(stream: MediaStream | null | undefined) {
  stream?.getTracks().forEach((track) => {
    try {
      track.stop();
    } catch {
      // Already stopped.
    }
  });
}

/** True when the browser can open an in-page camera (getUserMedia). */
export function canUseInPageCamera(): boolean {
  return (
    typeof navigator !== "undefined" &&
    typeof navigator.mediaDevices !== "undefined" &&
    typeof navigator.mediaDevices?.getUserMedia === "function"
  );
}

export function FlipCameraModal({
  wallLabel,
  onCapture,
  onClose,
  onFallbackGallery,
}: {
  wallLabel: string;
  onCapture: (file: File) => void | Promise<void>;
  onClose: () => void;
  onFallbackGallery: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [facingMode, setFacingMode] = useState<FacingMode>("environment");
  const [ready, setReady] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let localStream: MediaStream | null = null;
    setReady(false);
    setError(null);

    const release = () => {
      stopStream(localStream);
      if (streamRef.current === localStream) streamRef.current = null;
      localStream = null;
    };

    async function start() {
      if (!canUseInPageCamera()) {
        if (!cancelled) setError(FLIP_CAMERA_UNAVAILABLE_MESSAGE);
        return;
      }
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facingMode }, width: { ideal: 1600 }, height: { ideal: 1200 } },
          audio: false,
        });
      } catch (firstError) {
        const name = errorName(firstError);
        if (name === "OverconstrainedError" || name === "NotFoundError") {
          try {
            stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
          } catch (fallbackError) {
            if (!cancelled) {
              const fallbackName = errorName(fallbackError);
              setError(
                fallbackName === "NotAllowedError" || fallbackName === "SecurityError"
                  ? FLIP_CAMERA_BLOCKED_MESSAGE
                  : FLIP_CAMERA_UNAVAILABLE_MESSAGE,
              );
            }
            return;
          }
        } else {
          if (!cancelled) {
            setError(name === "NotAllowedError" || name === "SecurityError" ? FLIP_CAMERA_BLOCKED_MESSAGE : FLIP_CAMERA_UNAVAILABLE_MESSAGE);
          }
          return;
        }
      }
      if (cancelled) {
        // Closed (or camera flipped) before the permission prompt resolved.
        stopStream(stream);
        return;
      }
      localStream = stream;
      streamRef.current = stream;
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        try {
          await video.play();
        } catch {
          // Autoplay may be deferred; the muted playsInline video starts on its own.
        }
      }
      if (!cancelled && video && video.videoWidth > 0) setReady(true);
    }

    void start();

    return () => {
      cancelled = true;
      release();
      const video = videoRef.current;
      if (video) video.srcObject = null;
    };
  }, [facingMode]);

  function stopAllTracks() {
    stopStream(streamRef.current);
    streamRef.current = null;
    const video = videoRef.current;
    if (video) video.srcObject = null;
  }

  function handleClose() {
    stopAllTracks();
    onClose();
  }

  function handleFallbackGallery() {
    stopAllTracks();
    onFallbackGallery();
  }

  function markReady() {
    const video = videoRef.current;
    if (video && video.videoWidth > 0 && streamRef.current) setReady(true);
  }

  async function handleCapture() {
    const video = videoRef.current;
    if (!video || video.videoWidth <= 0 || capturing) return;
    setCapturing(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("no 2d context");
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
      if (!blob) throw new Error("no blob");
      const file = new File([blob], "wall-photo.jpg", { type: "image/jpeg" });
      stopAllTracks();
      await onCapture(file);
    } catch {
      setError("This photo could not be captured. Try again, or choose a photo from your gallery.");
    } finally {
      setCapturing(false);
    }
  }

  const overlay = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Take wall photo"
      data-testid="flip-camera-modal"
      className="fixed inset-0 z-50 flex flex-col bg-black text-white"
    >
      <div className="flex items-center justify-between gap-2 px-4 py-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-white/60">Take wall photo</p>
          <p className="truncate text-base font-semibold" data-testid="flip-camera-wall-label">{wallLabel}</p>
        </div>
        <button
          type="button"
          aria-label="Close camera"
          onClick={handleClose}
          className="rounded-full p-2 text-white/90 hover:bg-white/10"
        >
          <X className="h-6 w-6" />
        </button>
      </div>

      {error ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
          <p role="alert" data-testid="flip-camera-error" className="max-w-sm rounded-md border border-amber-400/50 bg-amber-500/15 px-4 py-3 text-sm leading-6 text-amber-100">
            {error}
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button type="button" onClick={handleFallbackGallery}>
              <ImagePlus className="mr-1.5 h-4 w-4" />
              Choose from gallery
            </Button>
            <Button type="button" variant="outline" onClick={handleClose} className="border-white/40 bg-transparent text-white hover:bg-white/10 hover:text-white">
              Close
            </Button>
          </div>
        </div>
      ) : (
        <>
          <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-black">
            <video
              ref={videoRef}
              playsInline
              autoPlay
              muted
              onLoadedMetadata={markReady}
              onCanPlay={markReady}
              onPlaying={markReady}
              className="h-full w-full object-contain"
              data-testid="flip-camera-video"
            />
            <div className="pointer-events-none absolute inset-6 rounded-lg border-2 border-dashed border-white/40" />
            <p className="pointer-events-none absolute inset-x-4 top-4 text-center text-sm font-medium text-white drop-shadow">
              A wide or corner photo is fine. Include the wall you want measured.
            </p>
            {!ready && (
              <p className="pointer-events-none absolute inset-x-4 bottom-4 text-center text-xs text-white/70">Starting camera…</p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              className="border-white/40 bg-transparent text-white hover:bg-white/10 hover:text-white"
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="lg"
              disabled={!ready || capturing}
              onClick={handleCapture}
              className="min-w-40"
            >
              <Camera className="mr-1.5 h-4 w-4" />
              Capture photo
            </Button>
            <Button
              type="button"
              variant="outline"
              aria-label="Flip camera"
              onClick={() => setFacingMode((mode) => (mode === "environment" ? "user" : "environment"))}
              className="border-white/40 bg-transparent text-white hover:bg-white/10 hover:text-white"
            >
              <SwitchCamera className="mr-1.5 h-4 w-4" />
              Flip camera
            </Button>
          </div>
        </>
      )}
    </div>
  );

  return typeof document !== "undefined" ? createPortal(overlay, document.body) : overlay;
}
