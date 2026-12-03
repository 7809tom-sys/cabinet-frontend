/**
 * Full-screen checks for the selected-cabinet strip and the phone sheet.
 *
 *   PHASE=after pnpm exec playwright test e2e/placement-strip-screenshot.spec.ts
 *   PHASE=before pnpm exec playwright test e2e/placement-strip-screenshot.spec.ts --grep "before"
 */
import { expect, test, type Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";

const OUT_DIR = "/opt/cursor/artifacts";
const PHASE = process.env.PHASE === "before" ? "before" : "after";
const EMAIL = "designer@cabinetdealz.test";
const DRAFT_KEY = `cabinet-dealz:designer-draft:v2:owner:${EMAIL}`;

function cabinet(input: {
  uid: string; code: string; description: string; placement: "base" | "wall";
  x: number; y: number; width: number; depth: number; height: number; rotation: number; wallId: "top" | "left";
}) {
  return {
    uid: input.uid, cabinetId: input.placement === "base" ? 15 : 30, masterCode: input.code,
    description: input.description, category: input.placement === "base" ? "Base Cabinets" : "Wall Cabinets",
    subCategory: input.placement === "base" ? "Base Cabinets" : "Wall Cabinets", placement: input.placement,
    x: input.x, y: input.y, width: input.width, depth: input.depth, height: input.height, rotation: input.rotation,
    wallId: input.wallId, wallOffset: input.wallId === "top" ? input.x : input.y,
    numberOfDoors: input.width >= 24 ? 2 : 1, numberOfDrawers: input.code.startsWith("3DB") ? 3 : 0, styleId: null,
  };
}

const draft = {
  v: 2, originScope: "owner", savedAt: Date.now(), roomType: "kitchen",
  room: { width: 144, depth: 120, ceilingHeight: 96 },
  placed: [
    cabinet({ uid: "base-b24", code: "B24", description: '24" Base Cabinet', placement: "base", x: 0, y: 0, width: 24, depth: 24, height: 34.5, rotation: 0, wallId: "top" }),
    cabinet({ uid: "base-b30", code: "B30", description: '30" Base Cabinet', placement: "base", x: 24, y: 0, width: 30, depth: 24, height: 34.5, rotation: 0, wallId: "top" }),
    cabinet({ uid: "base-b18", code: "B18", description: '18" Base Cabinet', placement: "base", x: 54, y: 0, width: 18, depth: 24, height: 34.5, rotation: 0, wallId: "top" }),
    cabinet({ uid: "base-3db15", code: "3DB15", description: '15" 3 Drawer Base Cabinet', placement: "base", x: 100, y: 0, width: 15, depth: 24, height: 34.5, rotation: 0, wallId: "top" }),
    cabinet({ uid: "wall-w3012", code: "W3012", description: '30" Wall Cabinet', placement: "wall", x: 0, y: 48, width: 30, depth: 12, height: 30, rotation: 90, wallId: "left" }),
    cabinet({ uid: "wall-w3030", code: "W3030", description: '30" Wall Cabinet', placement: "wall", x: 0, y: 78, width: 30, depth: 12, height: 30, rotation: 90, wallId: "left" }),
  ],
  openings: [], sinks: [], furniture: [], countertop: true, toeKick: true, activeWall: "top", styleId: 1,
};

async function seed(page: Page, view: "threeD" | "plan") {
  await page.addInitScript(([key, value]) => window.localStorage.setItem(key, value), [DRAFT_KEY, JSON.stringify(draft)] as const);
  await page.goto(`/design${view === "plan" ? "?view=plan" : ""}`, { waitUntil: "domcontentloaded" });
  const gate = page.getByPlaceholder("you@example.com");
  const toolbar = page.getByTestId("designer-toolbar");
  await expect.poll(async () => (await gate.isVisible().catch(() => false)) || (await toolbar.isVisible().catch(() => false)), { timeout: 60_000 }).toBe(true);
  if (await gate.isVisible().catch(() => false)) {
    await gate.fill(EMAIL);
    await page.getByRole("button", { name: /Launch Designer/i }).click();
  }
  await expect(toolbar).toBeVisible({ timeout: 45_000 });
  if (view === "threeD") {
    await page.waitForFunction(() => document.querySelector("canvas") != null, { timeout: 20_000 }).catch(() => undefined);
    await page.evaluate(() => new Promise<void>((resolve) => {
      let frames = 0;
      const step = () => { frames += 1; if (frames >= 2) resolve(); else requestAnimationFrame(step); };
      requestAnimationFrame(step);
    })).catch(() => undefined);
  }
}

async function clickCode(page: Page, code: string) {
  return page.evaluate((wanted) => {
    const rows = Array.from(document.querySelectorAll("div")).filter((element) => {
      const className = String(element.className || "");
      return className.includes("cursor-pointer") && (element.textContent || "").includes(wanted);
    });
    rows.sort((left, right) => (left.textContent || "").length - (right.textContent || "").length);
    const row = rows[0] as HTMLElement | undefined;
    if (!row) return false;
    row.click();
    return true;
  }, code);
}

async function openList(page: Page) {
  await page.evaluate(() => {
    const cart = document.querySelector('[data-testid="tablet-price-cart"]') as HTMLElement | null;
    if (cart && cart.getBoundingClientRect().width > 0) { cart.click(); return; }
    const mobile = Array.from(document.querySelectorAll("button")).find((button) => (button.getAttribute("aria-label") || "") === "Open Designer cart") as HTMLElement | undefined;
    mobile?.click();
  });
  await page.waitForTimeout(400);
}

async function closeList(page: Page) {
  await page.evaluate(() => {
    const popover = document.querySelector('[data-testid="missing-price-popover"] button[aria-label="Dismiss"]') as HTMLElement | null;
    popover?.click();
    for (const sheet of Array.from(document.querySelectorAll('[data-slot="sheet-content"]'))) {
      if (sheet.querySelector('[data-testid="selected-cabinet-placement"]')) continue;
      const text = sheet.textContent || "";
      if (!/Base Cabinets|Estimate|3DB15|B24/.test(text)) continue;
      const close = Array.from(sheet.querySelectorAll("button")).find((button) => (button.textContent || "").includes("Close")) as HTMLElement | undefined;
      close?.click();
    }
  });
  await page.waitForTimeout(250);
}

async function selectBase(page: Page) {
  if (await clickCode(page, "3DB15")) {
    await closeList(page);
    if (await controlsReady(page)) return;
  }
  await openList(page);
  const found = await clickCode(page, "3DB15");
  if (!found) {
    await page.evaluate(() => {
      const label = Array.from(document.querySelectorAll("span")).find((element) => (element.textContent || "").trim() === "3DB15") as HTMLElement | undefined;
      label?.click();
    });
  }
  await closeList(page);
  await expect.poll(() => controlsReady(page), { timeout: 12_000 }).toBe(true);
}

async function controlsReady(page: Page) {
  return page.evaluate(() => Boolean(
    document.querySelector('[data-testid="selected-cabinet-placement"]')
    || document.querySelector('[data-testid="three-d-cabinet-attributes"]')
    || document.querySelector('[data-testid="mobile-selected-cabinet-controls"]'),
  ));
}

async function clickId(page: Page, testId: string) {
  let clicked = false;
  for (let attempt = 0; attempt < 2 && !clicked; attempt += 1) {
    clicked = await Promise.race([
      page.evaluate((id) => {
        const nodes = Array.from(document.querySelectorAll(`[data-testid="${id}"]`)) as HTMLElement[];
        const visible = nodes.reverse().find((node) => node.getBoundingClientRect().width > 0);
        const target = visible ?? nodes[0];
        if (!target) return false;
        target.click();
        return true;
      }, testId),
      new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 8_000)),
    ]);
  }
  expect(clicked, testId).toBe(true);
}

async function nudge(page: Page, direction: "left" | "right") {
  await page.evaluate((id) => {
    const target = document.querySelector(`[data-testid="${id}"]`);
    target?.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, pointerId: 1, pointerType: "mouse", isPrimary: true, button: 0, buttons: 1 }));
  }, `selected-cabinet-move-${direction}`);
}

async function placementText(page: Page) {
  return page.evaluate(() => (document.querySelector('[data-testid="selected-cabinet-placement"]')?.textContent || "").replace(/\s+/g, " ").trim());
}

async function measure(page: Page) {
  return page.evaluate(() => {
    const strip = document.querySelector('[data-testid="selected-cabinet-strip"]') as HTMLElement | null;
    const sheet = document.querySelector('[data-testid="mobile-selected-cabinet-controls"]') as HTMLElement | null;
    const dock = document.querySelector('[data-testid="three-d-cabinet-attributes"]') as HTMLElement | null;
    const canvas = document.querySelector("canvas");
    const host = strip ?? sheet;
    const required = ["selected-cabinet-placement", "selected-cabinet-move-right", "selected-cabinet-move-distance", "selected-cabinet-end-panels", "selected-cabinet-remove"];
    const problems: string[] = [];
    if (host) {
      const hostBox = host.getBoundingClientRect();
      for (const id of required) {
        const element = host.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
        if (!element) { problems.push(`${id} missing`); continue; }
        const box = element.getBoundingClientRect();
        if (box.width < 2 || box.right > hostBox.right + 2 || box.left < hostBox.left - 2 || box.bottom > window.innerHeight + 2) problems.push(`${id} cut off`);
        const x = Math.min(hostBox.right - 2, Math.max(hostBox.left + 2, box.left + Math.min(box.width / 2, 12)));
        const y = box.top + box.height / 2;
        const top = document.elementFromPoint(x, y);
        if (top && !host.contains(top) && top !== element) problems.push(`${id} covered`);
      }
    }
    return {
      stripHeight: strip ? Math.round(strip.getBoundingClientRect().height) : null,
      canvasHeight: canvas ? Math.round(canvas.getBoundingClientRect().height) : null,
      dockHeight: dock ? Math.round(dock.getBoundingClientRect().height) : 0,
      problems,
    };
  });
}

async function shot(page: Page, name: string) {
  await page.screenshot({ path: `${OUT_DIR}/${PHASE}-${name}.png`, animations: "disabled", timeout: 15_000 });
}

test.beforeAll(() => mkdirSync(OUT_DIR, { recursive: true }));
test.beforeEach(() => test.setTimeout(180_000));

const sizes = [
  { name: "1920x1080", width: 1920, height: 1080, phone: false },
  { name: "1440x900", width: 1440, height: 900, phone: false },
  { name: "1280x800", width: 1280, height: 800, phone: false },
  { name: "1024x768", width: 1024, height: 768, phone: false },
  { name: "768x1024", width: 768, height: 1024, phone: true },
  { name: "390x844", width: 390, height: 844, phone: true },
] as const;

for (const size of sizes) {
  for (const view of ["plan", "threeD"] as const) {
    const beforeOnly = PHASE === "before" && !["1920x1080", "1024x768"].includes(size.name);
    test(`${PHASE} ${size.name} ${view}`, async ({ page }) => {
      test.skip(beforeOnly, "Before shots are the two comparison sizes");
      await page.setViewportSize({ width: size.width, height: size.height });
      await seed(page, view);
      if (PHASE === "before") {
        await selectBase(page).catch(() => undefined);
      } else {
        await selectBase(page);
      }
      await page.waitForTimeout(400);
      const layout = await measure(page);
      await shot(page, `${size.name}-${view}`);
      writeFileSync(`${OUT_DIR}/${PHASE}-${size.name}-${view}.json`, JSON.stringify(layout, null, 2));
      if (PHASE === "before") return;

      expect(layout.problems, "controls cut off or covered").toEqual([]);
      if (!size.phone) {
        expect(layout.stripHeight, "strip height").not.toBeNull();
        expect(layout.stripHeight!, "strip taller than 104px").toBeLessThanOrEqual(104);
        if (view === "threeD") expect(layout.dockHeight, "bottom dock still taking height").toBeLessThan(8);
      }

      const before = await placementText(page);
      await nudge(page, "right");
      await expect.poll(() => placementText(page), { timeout: 8_000 }).not.toBe(before);
      await page.evaluate(() => {
        const input = document.querySelector('[data-testid="selected-cabinet-move-distance"]') as HTMLInputElement | null;
        if (!input) return;
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
        setter?.call(input, "3");
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.dispatchEvent(new Event("change", { bubbles: true }));
        input.blur();
      });
      const afterOne = await placementText(page);
      await nudge(page, "right");
      await expect.poll(() => placementText(page), { timeout: 8_000 }).not.toBe(afterOne);

      await clickId(page, "tablet-cabinet-lock-toggle");
      await expect.poll(() => page.evaluate(() => document.querySelector('[data-testid="tablet-cabinet-lock-toggle"]')?.getAttribute("aria-pressed")), { timeout: 5_000 }).toBe("true");
      const locked = await placementText(page);
      await nudge(page, "right");
      await page.waitForTimeout(300);
      expect(await placementText(page)).toBe(locked);
      await clickId(page, "tablet-cabinet-lock-toggle");

      await clickId(page, "selected-cabinet-end-panels");
      const editor = page.locator("[role='dialog']").filter({ has: page.getByRole("button", { name: "Done" }) });
      await expect(editor).toBeVisible({ timeout: 8_000 });
      await page.evaluate(() => {
        const dialogs = Array.from(document.querySelectorAll("[role='dialog']"));
        const dialog = dialogs.find((node) => node.querySelector('[data-testid="cabinet-attributes-more-options"]'));
        const details = dialog?.querySelector('[data-testid="cabinet-attributes-more-options"]') as HTMLDetailsElement | null;
        (details?.querySelector("summary") as HTMLElement | null)?.click();
        if (details) details.open = true;
      });
      const editorText = await page.evaluate(() => {
        const dialog = Array.from(document.querySelectorAll("[role='dialog']")).find((node) => Array.from(node.querySelectorAll("button")).some((button) => (button.textContent || "").trim() === "Done"));
        return dialog?.textContent || "";
      });
      expect(editorText.includes("End Panel Treatment") || editorText.includes("Editing this cabinet"), "attributes editor").toBe(true);
      await page.evaluate(() => {
        const dialogs = Array.from(document.querySelectorAll("[role='dialog']"));
        const dialog = dialogs.find((node) => Array.from(node.querySelectorAll("button")).some((button) => (button.textContent || "").trim() === "Done"));
        const done = dialog ? Array.from(dialog.querySelectorAll("button")).find((button) => (button.textContent || "").trim() === "Done") as HTMLElement | undefined : undefined;
        done?.click();
      });
      await expect(editor).toBeHidden({ timeout: 5_000 });
      await page.waitForTimeout(2_000);

      const attributesInSheet = await Promise.race([
        page.evaluate(() => document.querySelector('[data-testid="desktop-touch-attributes-trigger"]') != null),
        new Promise<boolean>((resolve) => setTimeout(() => resolve(true), 15_000)),
      ]);
      await clickId(page, attributesInSheet ? "desktop-touch-attributes-trigger" : "mobile-designer-attributes");
      await expect(editor).toBeVisible({ timeout: 8_000 });
      await page.evaluate(() => {
        const dialogs = Array.from(document.querySelectorAll("[role='dialog']"));
        const dialog = dialogs.find((node) => Array.from(node.querySelectorAll("button")).some((button) => (button.textContent || "").trim() === "Done"));
        const done = dialog ? Array.from(dialog.querySelectorAll("button")).find((button) => (button.textContent || "").trim() === "Done") as HTMLElement | undefined : undefined;
        done?.click();
      });

      const finish = await page.evaluate(() => document.querySelector('[data-testid="selected-cabinet-finish-trigger"]') != null);
      if (!finish) test.info().annotations.push({ type: "finish", description: "Finish picker hidden because the door-style catalog did not load offline" });

      const removeVisible = await Promise.race([
        page.evaluate(() => document.querySelector('[data-testid="selected-cabinet-remove"]') != null),
        new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 8_000)),
      ]);
      if (!removeVisible) {
        await openList(page);
        await clickCode(page, "B24");
        await closeList(page);
        await openList(page);
        await clickCode(page, "3DB15");
        await closeList(page);
      }
      const confirmDelete = page.waitForEvent("dialog", { timeout: 8_000 });
      await page.evaluate(() => {
        window.setTimeout(() => {
          const button = document.querySelector('[data-testid="selected-cabinet-remove"]') as HTMLElement | null;
          button?.click();
        }, 0);
      });
      await (await confirmDelete).accept();
      await expect.poll(() => page.evaluate(() => document.body.innerText.includes("3DB15")), { timeout: 8_000 }).toBe(false);
    });
  }
}
