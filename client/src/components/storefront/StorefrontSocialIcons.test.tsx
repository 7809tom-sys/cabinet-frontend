// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { StorefrontSocialIcons } from "./StorefrontSocialIcons";

afterEach(cleanup);

describe("storefront social icons", () => {
  it("skips empty links and unsafe schemes", () => {
    const { container } = render(<StorefrontSocialIcons links={[
      { platform: "instagram", label: "Instagram", url: "" },
      { platform: "facebook", label: "Facebook", url: "   " },
      { platform: "custom", label: "Site", url: "javascript:alert(1)" },
      { platform: "yelp", label: "Yelp", url: "not a link" },
    ]} />);
    expect(container.querySelector("a")).toBeNull();
    expect(screen.queryByTestId("storefront-social-icons")).toBeNull();
  });

  it("renders only the filled https link", () => {
    render(<StorefrontSocialIcons links={[
      { platform: "instagram", label: "Instagram", url: "" },
      { platform: "facebook", label: "Facebook", url: "https://facebook.com/example" },
    ]} />);
    const link = screen.getByRole("link", { name: /Facebook/ });
    expect(link.getAttribute("href")).toBe("https://facebook.com/example");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(screen.queryByRole("link", { name: /Instagram/ })).toBeNull();
  });

  it("uses a brand mark instead of a letter circle", () => {
    const source = readFileSync(resolve(process.cwd(), "client/src/components/storefront/StorefrontSocialIcons.tsx"), "utf8");
    expect(source).not.toContain("<text");
    render(<StorefrontSocialIcons links={[
      { platform: "tiktok", label: "TikTok", url: "https://www.tiktok.com/@example" },
      { platform: "yelp", label: "Yelp", url: "https://yelp.to/abc" },
      { platform: "google_business", label: "Google", url: "https://share.google/abc" },
    ]} />);
    expect(screen.getByRole("link", { name: /TikTok/ }).querySelector("path")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Yelp/ }).querySelector("path")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Google/ }).querySelector("path")).toBeTruthy();
  });
});
