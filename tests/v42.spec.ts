import { expect, test, type Page } from "@playwright/test";
import tours from "../src/content/tours.json" with { type: "json" };
import { stubTurnstile } from "./turnstile";

/** TC-BS-104 (names), TC-BS-105 (a finished tour) and TC-BS-106 (footer) · BS-R41, BS-R66, BS-R67 · SC-BS-37, SC-BS-38. */
test("TC-BS-104 no name on the pages looks like an advertisement", async ({ page }) => {
  await stubTurnstile(page);
  for (const path of ["admin.html", "./", "privacy.html"]) {
    await page.goto(path);
    const names = await page.evaluate(() => [...document.querySelectorAll("[id], [class]")].flatMap(e => [e.id, ...e.classList]).filter(Boolean));
    expect(names.length).toBeGreaterThan(20);
    // what lists such as EasyList hide by name: adSite, ad-box, ads, advert, sponsor
    expect(names.filter(n => /^ads?(?![a-z])|[-_]ads?(?![a-z])|advert|sponsor/i.test(n))).toEqual([]);
  }
});

/** One evening in a country the agency has not been to: the last day of the tour is also its only day. */
const paris = { id: "t-paris", artist: "turner", year: 2028, title: { ru: "Вечер в Париже" }, photo: null, dates: [{ date: "2028-05-05", city: "Paris", ru: "Париж", it: "Parigi", cc: "FR" }] };
async function open(page: Page, time: string, rows: unknown[] | null) {
  await page.route(/supabase\.co\/rest\/v1\//, route => {
    const mine = route.request().url().includes("/tours");
    return mine && !rows ? route.fulfill({ status: 500, body: "" }) : route.fulfill({ json: mine ? rows : [], headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } });
  });
  await stubTurnstile(page);
  await page.addInitScript(() => { localStorage.setItem("bs-motion", "off"); });
  await page.clock.install({ time: new Date(time) });
  await page.goto("./");
}
const number = (page: Page, key: string) => page.locator(`[data-fact="${key}"] strong`);

test("TC-BS-105 a new tour is counted at once and moves to the archive after its last day", async ({ page }) => {
  await open(page, "2028-05-05T23:58:30", [...tours, paris]);
  await expect(page.locator('[data-upcoming-tour="t-paris"]')).toBeVisible();
  await expect(page.locator('#tourScroller [data-tour="t-paris"]')).toHaveCount(0);
  await expect(number(page, "tours")).toHaveText(String(tours.length + 1));
  await expect(number(page, "concerts")).toHaveText(String(tours.reduce((n, t) => n + t.dates.length, 0) + 1));
  const countries = Number(await number(page, "countries").textContent());

  await page.clock.fastForward(180_000); // midnight passes while the page is open
  const card = page.locator('#tourScroller [data-tour="t-paris"]');
  await expect(card).toHaveCount(1);
  await expect(card.locator(".tour-year")).toHaveText("2028");
  await expect(card.locator("canvas.art")).toBeAttached();
  expect(await card.evaluate(e => e.className)).toBe(await page.locator("#tourScroller > *").last().evaluate(e => e.className));
  await expect(page.locator("#upcoming")).toBeHidden();
  const year = page.locator(".timeline-year").first();
  await expect(year.locator("h3")).toHaveText("2028");
  await expect(year.locator(".timeline-note")).toHaveText("1 город: Париж.");
  await expect(year.locator('[data-tour="t-paris"]')).toContainText("Вечер в Париже");
  await expect(number(page, "countries")).toHaveText(String(countries));

  await page.unrouteAll();
  await open(page, "2028-05-06T10:00:00", tours);
  await expect(number(page, "countries")).toHaveText(String(countries - 1)); // France came with the tour
});

test("TC-BS-105 without the database a finished tour of the build is in the archive too", async ({ page }) => {
  await open(page, "2031-01-01T10:00:00", null);
  await expect(page.locator("#tourScroller .tour-card")).toHaveCount(tours.length);
  await expect(page.locator("#upcoming")).toBeHidden();
});

test("TC-BS-106 the footer buttons stand together on the right", async ({ page }) => {
  await stubTurnstile(page);
  await page.goto("./");
  await page.evaluate(() => { document.getElementById("installBtn")!.hidden = false; });
  const inner = (await page.locator(".footer > .container").boundingBox())!;
  const boxes = await Promise.all(["#installBtn", "#motionToggle", "#viewBtn"].map(async s => (await page.locator(s).boundingBox())!));
  expect(new Set(boxes.map(b => Math.round(b.y + b.height / 2))).size).toBe(1);
  expect(Math.abs(boxes[2]!.x + boxes[2]!.width - (inner.x + inner.width))).toBeLessThanOrEqual(1);
  expect(boxes[0]!.x).toBeGreaterThanOrEqual(inner.x);
});
