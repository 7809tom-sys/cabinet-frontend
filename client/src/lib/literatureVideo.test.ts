// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import {
  LITERATURE_FILE_ACCEPT,
  LITERATURE_MAX_BYTES,
  LITERATURE_VIDEO_MIME,
  formatLiteratureBytes,
  isLiteratureVideo,
  literatureChoiceMessage,
  literatureOpenMessage,
  literatureUploadMime,
  readLiteratureDataUrl,
} from "./literatureVideo";

describe("literature video upload rules", () => {
  it("accepts the existing document types and MP4", () => {
    expect(LITERATURE_FILE_ACCEPT).toContain(".pdf,.docx,.xlsx,.pptx,.txt,application/pdf");
    expect(LITERATURE_FILE_ACCEPT).toContain(".mp4,video/mp4");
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

  it("reads a file as a data URL and reports progress", async () => {
    const file = new File(["hello"], "tour.mp4", { type: "video/mp4" });
    const seen: number[] = [];
    const url = await readLiteratureDataUrl(file, (percent) => seen.push(percent));
    expect(url.startsWith("data:")).toBe(true);
    expect(seen[seen.length - 1]).toBe(100);
  });
});
