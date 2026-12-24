// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import {
  LITERATURE_FILE_ACCEPT,
  LITERATURE_JPEG_MIME,
  LITERATURE_MAX_BYTES,
  LITERATURE_PNG_MIME,
  LITERATURE_UNSUPPORTED_IMAGE_MESSAGE,
  LITERATURE_VIDEO_MIME,
  LITERATURE_WEBP_MIME,
  formatLiteratureBytes,
  isLiteratureImage,
  isLiteratureVideo,
  literatureChoiceMessage,
  literatureOpenMessage,
  literatureSelectionPrefix,
  literatureUploadMime,
  readLiteratureDataUrl,
} from "./literatureVideo";

describe("literature video upload rules", () => {
  it("accepts the existing document types, MP4, and PNG, JPG, and WebP", () => {
    expect(LITERATURE_FILE_ACCEPT).toContain(".pdf,.docx,.xlsx,.pptx,.txt,application/pdf");
    expect(LITERATURE_FILE_ACCEPT).toContain(".mp4,video/mp4");
    expect(LITERATURE_FILE_ACCEPT).toContain(".png,.jpg,.jpeg,.webp,.avif,image/png,image/jpeg,image/webp,image/avif");
    expect(LITERATURE_MAX_BYTES).toBe(24 * 1024 * 1024);
  });

  it("sends video/mp4 when the browser leaves the type empty", () => {
    expect(literatureUploadMime({ name: "Showroom Walkthrough.MP4", type: "" })).toBe(LITERATURE_VIDEO_MIME);
    expect(literatureUploadMime({ name: "tour.mp4", type: "video/mp4;codecs=avc1.42E01E" })).toBe(LITERATURE_VIDEO_MIME);
    expect(literatureUploadMime({ name: "notes.pdf", type: "" })).toBe("application/pdf");
    expect(literatureUploadMime({ name: "notes.docx", type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }))
      .toBe("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
  });

  it("treats a video/mp4 row as a video, including a codec parameter", () => {
    expect(isLiteratureVideo("video/mp4", "tour.mp4")).toBe(true);
    expect(isLiteratureVideo("video/mp4;codecs=avc1", null)).toBe(true);
    expect(isLiteratureVideo("", "Tour.mp4")).toBe(true);
    expect(isLiteratureVideo("application/pdf", "guide.pdf")).toBe(false);
    expect(isLiteratureVideo(null, null)).toBe(false);
  });

  it("rejects an empty file and anything over 24 MB before upload", () => {
    expect(literatureChoiceMessage({ name: "empty.mp4", type: "video/mp4", size: 0 }))
      .toBe("That file is empty. Choose a file between 1 byte and 24 MB.");
    expect(literatureChoiceMessage({ name: "big.mp4", type: "video/mp4", size: LITERATURE_MAX_BYTES + 1 }))
      .toMatch(/24 MB or smaller/);
    expect(literatureChoiceMessage({ name: "big.mp4", type: "video/mp4", size: LITERATURE_MAX_BYTES + 1 }))
      .toContain(formatLiteratureBytes(LITERATURE_MAX_BYTES + 1));
    expect(literatureChoiceMessage({ name: "ok.mp4", type: "", size: LITERATURE_MAX_BYTES })).toBeNull();
    expect(literatureChoiceMessage({ name: "ok.mp4", type: "", size: 1 })).toBeNull();
  });

  it("rejects video types other than MP4", () => {
    expect(literatureChoiceMessage({ name: "clip.webm", type: "video/webm", size: 100 })).toMatch(/MP4/);
    expect(literatureChoiceMessage({ name: "clip.mov", type: "", size: 100 })).toMatch(/MP4/);
    expect(literatureChoiceMessage({ name: "guide.pdf", type: "application/pdf", size: 100 })).toBeNull();
  });

  it("maps signed-link errors to the affiliate library messages", () => {
    expect(literatureOpenMessage(Object.assign(new Error("missing"), { data: { code: "NOT_FOUND" } }), "fallback"))
      .toBe("That document is not available.");
    expect(literatureOpenMessage(new Error("That document is not available."), "fallback"))
      .toBe("That document is not available.");
    expect(literatureOpenMessage(Object.assign(new Error("Please login (10001)"), { data: { code: "UNAUTHORIZED" } }), "fallback"))
      .toBe("You are signed out. Sign in to open this.");
    expect(literatureOpenMessage(Object.assign(new Error("Affiliate access required."), { data: { code: "FORBIDDEN" } }), "fallback"))
      .toBe("Only affiliates can open this.");
    expect(literatureOpenMessage(new Error("Database unavailable"), "fallback")).toBe("Database unavailable");
    expect(literatureOpenMessage("nope", "fallback")).toBe("fallback");
  });

  it("normalizes PNG, JPG/JPEG, and WebP, including an empty type or image/jpg", () => {
    expect(literatureUploadMime({ name: "finish.PNG", type: "" })).toBe(LITERATURE_PNG_MIME);
    expect(literatureUploadMime({ name: "finish.png", type: "image/png" })).toBe(LITERATURE_PNG_MIME);
    expect(literatureUploadMime({ name: "finish.png", type: "image/png;charset=binary" })).toBe(LITERATURE_PNG_MIME);
    expect(literatureUploadMime({ name: "finish.png", type: "application/octet-stream" })).toBe(LITERATURE_PNG_MIME);
    expect(literatureUploadMime({ name: "finish.jpg", type: "" })).toBe(LITERATURE_JPEG_MIME);
    expect(literatureUploadMime({ name: "finish.JPEG", type: "" })).toBe(LITERATURE_JPEG_MIME);
    expect(literatureUploadMime({ name: "finish.jpg", type: "image/jpg" })).toBe(LITERATURE_JPEG_MIME);
    expect(literatureUploadMime({ name: "finish.jpeg", type: "image/jpeg" })).toBe(LITERATURE_JPEG_MIME);
    expect(literatureUploadMime({ name: "finish.jpg", type: "IMAGE/JPG" })).toBe(LITERATURE_JPEG_MIME);
    expect(literatureUploadMime({ name: "finish.webp", type: "" })).toBe(LITERATURE_WEBP_MIME);
    expect(literatureUploadMime({ name: "finish.webp", type: "image/webp" })).toBe(LITERATURE_WEBP_MIME);
    expect(literatureUploadMime({ name: "Showroom Walkthrough.MP4", type: "" })).toBe(LITERATURE_VIDEO_MIME);
    expect(literatureUploadMime({ name: "notes.pdf", type: "" })).toBe("application/pdf");
    expect(literatureSelectionPrefix({ name: "finish.png", type: "" })).toBe("PNG image · ");
    expect(literatureSelectionPrefix({ name: "finish.jpg", type: "image/jpg" })).toBe("JPG image · ");
    expect(literatureSelectionPrefix({ name: "finish.jpeg", type: "" })).toBe("JPG image · ");
    expect(literatureSelectionPrefix({ name: "finish.webp", type: "image/webp" })).toBe("WebP image · ");
    expect(literatureSelectionPrefix({ name: "tour.mp4", type: "" })).toBe("MP4 video · ");
  });

  it("treats PNG, JPG/JPEG, and WebP rows as images and leaves documents and video alone", () => {
    expect(isLiteratureImage("image/png", "finish.png")).toBe(true);
    expect(isLiteratureImage("image/jpeg", "finish.jpg")).toBe(true);
    expect(isLiteratureImage("image/jpg", "finish.jpeg")).toBe(true);
    expect(isLiteratureImage("image/webp", "finish.webp")).toBe(true);
    expect(isLiteratureImage("", "Finish.PNG")).toBe(true);
    expect(isLiteratureImage("", "finish.JPG")).toBe(true);
    expect(isLiteratureImage("", "finish.jpeg")).toBe(true);
    expect(isLiteratureImage(null, "finish.webp")).toBe(true);
    expect(isLiteratureImage("image/svg+xml", "logo.svg")).toBe(false);
    expect(isLiteratureImage("image/heic", "photo.heic")).toBe(false);
    expect(isLiteratureImage("application/pdf", "guide.pdf")).toBe(false);
    expect(isLiteratureImage("video/mp4", "tour.mp4")).toBe(false);
    expect(isLiteratureImage(null, null)).toBe(false);
    expect(isLiteratureVideo("image/png", "finish.png")).toBe(false);
    expect(isLiteratureVideo("video/mp4", "tour.mp4")).toBe(true);
  });

  it("applies the 24 MB limit to PNG, JPG, and WebP and rejects other image types", () => {
    expect(literatureChoiceMessage({ name: "finish.png", type: "", size: LITERATURE_MAX_BYTES })).toBeNull();
    expect(literatureChoiceMessage({ name: "finish.jpg", type: "image/jpg", size: 1 })).toBeNull();
    expect(literatureChoiceMessage({ name: "finish.jpeg", type: "", size: LITERATURE_MAX_BYTES })).toBeNull();
    expect(literatureChoiceMessage({ name: "finish.webp", type: "image/webp", size: LITERATURE_MAX_BYTES })).toBeNull();
    expect(literatureChoiceMessage({ name: "empty.png", type: "image/png", size: 0 }))
      .toBe("That file is empty. Choose a file between 1 byte and 24 MB.");
    const tooBig = literatureChoiceMessage({ name: "big.jpg", type: "image/jpeg", size: LITERATURE_MAX_BYTES + 1 });
    expect(tooBig).toMatch(/24 MB or smaller/);
    expect(tooBig).toMatch(/PNG, JPG, WebP, and AVIF images/);
    expect(tooBig).toContain(formatLiteratureBytes(LITERATURE_MAX_BYTES + 1));
    expect(literatureChoiceMessage({ name: "big.webp", type: "", size: LITERATURE_MAX_BYTES + 1 })).toMatch(/24 MB or smaller/);
    expect(literatureChoiceMessage({ name: "finish.avif", type: "image/avif", size: 100 })).toBeNull();
    expect(literatureChoiceMessage({ name: "finish.AVIF", type: "", size: 100 })).toBeNull();
    expect(literatureChoiceMessage({ name: "logo.svg", type: "image/svg+xml", size: 100 })).toBe(LITERATURE_UNSUPPORTED_IMAGE_MESSAGE);
    expect(literatureChoiceMessage({ name: "photo.HEIC", type: "", size: 100 })).toBe(LITERATURE_UNSUPPORTED_IMAGE_MESSAGE);
    expect(literatureChoiceMessage({ name: "photo.heif", type: "image/heif", size: 100 })).toBe(LITERATURE_UNSUPPORTED_IMAGE_MESSAGE);
    expect(literatureChoiceMessage({ name: "anim.gif", type: "image/gif", size: 100 })).toBe(LITERATURE_UNSUPPORTED_IMAGE_MESSAGE);
    expect(LITERATURE_UNSUPPORTED_IMAGE_MESSAGE).toMatch(/SVG/);
    expect(LITERATURE_UNSUPPORTED_IMAGE_MESSAGE).toMatch(/HEIC/);
    expect(literatureChoiceMessage({ name: "guide.pdf", type: "application/pdf", size: 100 })).toBeNull();
    expect(literatureChoiceMessage({ name: "ok.mp4", type: "", size: 1 })).toBeNull();
  });

  it("reads a file as a data URL and reports progress", async () => {
    const file = new File(["hello"], "tour.mp4", { type: "video/mp4" });
    const seen: number[] = [];
    const url = await readLiteratureDataUrl(file, (percent) => seen.push(percent));
    expect(url.startsWith("data:")).toBe(true);
    expect(seen[seen.length - 1]).toBe(100);
  });
});
