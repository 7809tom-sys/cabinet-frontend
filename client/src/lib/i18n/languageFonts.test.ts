import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ensureLanguageFonts } from "./languageFonts";

function fakeDocument() {
  const added: { id: string; href: string }[] = [];
  const doc = {
    getElementById: (id: string) => added.find((link) => link.id === id) ?? null,
    createElement: () => ({}),
    head: { appendChild: (link: { id: string; href: string }) => added.push(link) },
  };
  return { added, doc: doc as unknown as Document };
}

describe("language fonts", () => {
  it("loads the Chinese fonts once, and only for Chinese", () => {
    const { added, doc } = fakeDocument();
    ensureLanguageFonts("en", doc);
    ensureLanguageFonts("es", doc);
    expect(added).toEqual([]);
    ensureLanguageFonts("zh", doc);
    ensureLanguageFonts("zh", doc);
    expect(added).toHaveLength(1);
    expect(added[0]!.href).toContain("Noto+Sans+SC");
  });

  it("keeps the Chinese fonts out of the page every visitor loads", () => {
    const html = readFileSync(new URL("../../../index.html", import.meta.url), "utf8");
    expect(html).toContain("family=Inter");
    expect(html).not.toContain("Noto+S");
  });
});
