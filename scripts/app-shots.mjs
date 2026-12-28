/** BS-R50: the two pictures a phone or a computer shows before it installs the site. Run after `npm run build` when the first screen looks different: node scripts/app-shots.mjs */
import { spawn } from "node:child_process";
import { chromium } from "playwright";

const site = "http://localhost:4321/best-sound/";
const own = await fetch(site).then(() => null, () => spawn("node", ["tests/serve.mjs"], { stdio: "ignore" }));
if (own) await new Promise(done => setTimeout(done, 1000));
const browser = await chromium.launch();
const shots = [
  { name: "screen-wide", viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  { name: "screen-phone", viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
];
for (const { name, ...device } of shots) {
  const page = await browser.newPage(device);
  await page.route(/supabase\.co|cloudflare/, route => route.abort());
  await page.addInitScript(() => localStorage.setItem("bs-motion", "off"));
  await page.goto(site);
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: `public/assets/pwa/${name}.jpg`, type: "jpeg", quality: 82 });
}
await browser.close();
own?.kill();
