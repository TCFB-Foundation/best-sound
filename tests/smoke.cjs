// Smoke test for BEST SOUND: all three languages, navigation, search, cards, dialogs, keyboard.
// Run: python -m http.server 8000  (in another terminal), then: node tests/smoke.cjs [baseUrl]
// Needs Playwright: npm i -g playwright && npx playwright install chromium
const { chromium } = require("playwright");

const base = (process.argv[2] || "http://localhost:8000/").replace(/\/?$/, "/");
const pages = [
  { path: "", lang: "ru", archive: "Архив концертов", search: "Казань" },
  { path: "lang-en.html", lang: "en", archive: "Concert archive", search: "Kazan" },
  { path: "lang-it.html", lang: "it", archive: "Archivio concerti", search: "Kazan" },
];
const viewports = [{ width: 1440, height: 900 }, { width: 390, height: 844 }];
let failures = 0;
const check = (ok, msg) => { if (!ok) { failures++; console.error("FAIL", msg); } };

(async () => {
const browser = await chromium.launch();
for (const vp of viewports) for (const p of pages) {
  const tag = `${p.lang}@${vp.width}`;
  const page = await browser.newPage({ viewport: vp });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("requestfailed", r => errors.push("request failed: " + r.url()));
  await page.goto(base + p.path, { waitUntil: "networkidle" });

  check((await page.textContent("#concerts .section-title")) === p.archive, `${tag} archive title`);
  check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${tag} no horizontal scroll`);
  const broken = await page.$$eval("img", imgs => imgs.filter(i => i.complete && i.src && i.naturalWidth === 0).map(i => i.src));
  check(broken.length === 0, `${tag} broken images: ${broken.join(", ")}`);
  check(await page.evaluate(() => document.fonts.check("700 16px Inter")), `${tag} Inter font loaded`);

  // Search finds a tour by city
  await page.click("#searchToggle");
  await page.fill("#siteSearch", p.search);
  check((await page.$$("#searchResults button")).length > 0, `${tag} search results for ${p.search}`);
  await page.keyboard.press("Escape");

  // Artist card opens dialog, Escape closes it and returns focus
  const card = page.locator("#artistScroller .artist-card").first();
  await card.focus();
  await page.keyboard.press("Enter");
  check(await page.evaluate(() => document.getElementById("detailsDialog").open), `${tag} artist dialog opens with Enter`);
  await page.keyboard.press("Escape");
  check(await page.evaluate(() => !document.getElementById("detailsDialog").open), `${tag} dialog closes with Escape`);
  check(await card.evaluate(el => el === document.activeElement), `${tag} focus returns to card`);

  // Tour card dialog lists dates
  await page.locator("#tourScroller .tour-card").first().click();
  check((await page.$$("#modalDates li")).length > 0, `${tag} tour dialog lists dates`);
  await page.click("#modalDone");

  // Mobile menu
  if (vp.width < 720) {
    await page.click("#menuToggle");
    check(await page.isVisible("#navLinks"), `${tag} mobile menu opens`);
    await page.click("#navLinks a[href='#contacts']");
    check(!(await page.isVisible("#navLinks")), `${tag} mobile menu closes after link`);
  }

  // Skip link is first in tab order
  await page.goto(base + p.path, { waitUntil: "domcontentloaded" });
  await page.keyboard.press("Tab");
  check(await page.evaluate(() => document.activeElement.classList.contains("skip")), `${tag} skip link first in tab order`);

  check(errors.length === 0, `${tag} errors: ${errors.join(" | ")}`);
  await page.close();
}
await browser.close();
console.log(failures ? `${failures} check(s) failed` : "All smoke checks passed");
process.exit(failures ? 1 : 0);
})();
