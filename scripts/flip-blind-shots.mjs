/** Take the 50 blind Flip pictures: node scripts/flip-blind-shots.mjs OUT_DIR [BASE_URL] */
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const out = process.argv[2] ?? "flip-blind";
const base = process.argv[3] ?? "http://127.0.0.1:5178";
const SHOTS = ["front", "from-left", "from-right", "high", "phone"];
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
page.on("pageerror", (error) => console.log("[pageerror]", error.message));
const key = [];
for (let kitchen = 0; kitchen < 10; kitchen += 1) for (const shot of SHOTS) {
  await page.goto(`${base}/dev/flip-shot.html?kitchen=${kitchen}&shot=${shot}`);
  await page.waitForFunction(() => window.__flipShot, null, { timeout: 120_000 });
  const answer = await page.evaluate(() => window.__flipShot);
  if (answer.error) throw new Error(answer.error);
  // Neutral file names: the picture must not give away the kitchen.
  const file = `picture-${String(key.length + 1).padStart(2, "0")}.jpg`;
  await page.screenshot({ path: `${out}/${file}`, type: "jpeg", quality: 90 });
  key.push({ file, ...answer });
  console.log(file, answer.kitchen, shot, `${answer.answers.filter((a) => a.visible).length}/${answer.answers.length} visible`, `${answer.outlets} outlets`);
}
writeFileSync(`${out}/answer-key.json`, JSON.stringify(key, null, 1));
await browser.close();
