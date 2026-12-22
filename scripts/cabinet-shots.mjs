/** BS-R70: draws the small pictures of the page blocks for the cabinet. Run after `npm run build` when the page looks different: node scripts/cabinet-shots.mjs */
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { chromium } from "playwright";
import sharp from "sharp";

/** Node cannot load the TypeScript module with its imports, so the pairs are read from its text. */
const blocks = [...readFileSync("src/lib/content-schema.ts", "utf8").matchAll(/\bid: "([\w-]+)", title: "[^"]+", at: "([^"]+)"/g)].map(([, id, at]) => ({ id, at }));

const own = await fetch("http://localhost:4321/best-sound/").then(() => null, () => spawn("node", ["tests/serve.mjs"], { stdio: "ignore" }));
if (own) await new Promise(done => setTimeout(done, 1000));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.route(/supabase\.co|cloudflare/, route => route.abort());
await page.addInitScript(() => localStorage.setItem("bs-motion", "off"));
await page.goto("http://localhost:4321/best-sound/");
await page.waitForLoadState("networkidle");
mkdirSync("src/assets/cabinet", { recursive: true });
for (const { id, at } of blocks) {
  await page.evaluate(sel => {
    const top = sel === "#siteNav" ? 0 : document.querySelector(sel).getBoundingClientRect().top + scrollY;
    scrollTo({ top: Math.max(0, top - 80), behavior: "instant" });
  }, at);
  await page.waitForTimeout(700);
  const png = await page.screenshot({ clip: id === "nav" ? { x: 0, y: 0, width: 1280, height: 720 } : { x: 0, y: 72, width: 1152, height: 648 } });
  await sharp(png).resize(560).webp({ quality: 72 }).toFile(`src/assets/cabinet/${id}.webp`);
}
await browser.close();
own?.kill();
