import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

describe("native video training", () => {
  it("plays a private MP4/WebM upload instead of requiring YouTube", () => {
    const source = read("client/src/components/affiliate/AffiliateResourcesHub.tsx");
    expect(source).toContain("function isVideoFile");
    expect(source).toContain("nativeVideo = !embed && isVideoFile(item)");
    expect(source).toContain('item.type === "video" || isVideoFile(item)');
    expect(source).toContain('item.type === "guide" && !isVideoFile(item)');
    expect(source).toContain('requestFileRef.current(item.id, "file")');
    expect(source).toContain("data-testid={`native-video-${item.id}`}");
    expect(source).toContain("<video");
    expect(source).toContain("controls");
    expect(source).toContain("onEnded={() => onVideoProgress(item, 100, true)}");
  });

  it("keeps YouTube embeds and the placeholder fallback", () => {
    const source = read("client/src/components/affiliate/AffiliateResourcesHub.tsx");
    expect(source).toContain("youtubeNocookieEmbed(item.url, start)");
    expect(source).toContain("An admin still needs to add the video file or YouTube link for this placeholder.");
  });

  it("tells admins they can upload an MP4/WebM up to 24 MB", () => {
    const source = read("client/src/components/admin/AffiliateResourcesAdmin.tsx");
    expect(source).toContain("MP4/WebM up to 24 MB");
    expect(source).toContain("nextFile?.type.startsWith(\"video/\")");
    expect(source).toContain('accept=".pdf,.png,.jpg,.jpeg,.webp,.avif,.gif,.mp4,.webm,.txt');
    expect(source).toContain('video/webm');
  });
});
