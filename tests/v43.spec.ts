import { expect, test, type Page } from "@playwright/test";
import tours from "../src/content/tours.json" with { type: "json" };
import { fields } from "../src/lib/content-schema";
import { stubTurnstile } from "./turnstile";

/** TC-BS-107 (tours of an artist who left), TC-BS-108 (sign-in) and TC-BS-109 (long words) · BS-R63, BS-R65, BS-R68 · SC-BS-39. */
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
/** Every table answers with its rows; `status` replaces the answer of one path. */
async function mock(page: Page, rows: Record<string, unknown>, status: Record<string, () => number> = {}) {
  const calls: string[] = [];
  await page.route(/supabase\.co\/(auth|rest)\//, route => {
    const url = new URL(route.request().url()), name = url.pathname.split("/").at(-1)!;
    calls.push(`${route.request().method()} ${name}${url.search}`);
    const code = status[`${route.request().method()} ${name}`]?.() ?? 200;
    return code === 200 ? route.fulfill({ json: name === "is_admin" ? true : rows[name] ?? [], headers: CORS }) : route.fulfill({ status: code, json: {}, headers: CORS });
  });
  await stubTurnstile(page);
  return calls;
}
const signedIn = (page: Page, expires = 3e6) => page.addInitScript(left => {
  if (!sessionStorage.getItem("once")) localStorage.setItem("bs-admin", JSON.stringify({ access: "a", refresh: "r", expires: Date.now() + left }));
  sessionStorage.setItem("once", "1");
}, expires);
const kept = (page: Page) => page.evaluate(() => localStorage.getItem("bs-admin") !== null);

/** One concert is played, one is ahead. */
const half = { id: "t-half", artist: "turner", year: 2028, title: { ru: "Тур Тёрнера" }, photo: null, dates: [{ date: "2028-05-01", city: "Moscow" }, { date: "2028-05-20", city: "Paris", ru: "Париж", it: "Parigi", cc: "FR" }] };

test("TC-BS-107 an artist who left keeps only the concerts already played", async ({ page }) => {
  const artists = [{ id: "turner", hidden: true }], rows = { tours: [...tours, half], artists };
  await mock(page, rows);
  await page.addInitScript(() => localStorage.setItem("bs-motion", "off"));
  await page.clock.install({ time: new Date("2028-05-10T12:00:00") });
  await page.goto("./");
  await expect(page.locator('#tourScroller [data-tour="t-half"]')).toHaveCount(1);
  await expect(page.locator('[data-upcoming-tour="t-half"]')).toHaveCount(0);
  await expect(page.locator("#upcoming")).toBeHidden();
  await expect(page.locator('[data-fact="concerts"] strong')).toHaveText(String(tours.reduce((n, t) => n + t.dates.length, 0) + 1));
  await expect(page.locator(".geo-ticker")).not.toContainText("Париж");

  artists[0]!.hidden = false; // the artist is back, and so are the concerts
  await page.goto("./");
  await expect(page.locator('[data-upcoming-tour="t-half"]')).toBeVisible();
  await expect(page.locator(".geo-ticker")).toContainText("Париж");
});

test("TC-BS-107 the tour list says why the concerts are not on the site", async ({ page }) => {
  await mock(page, { tours: [{ ...half, hidden: false, deleted_at: null }], artists: [{ id: "turner", name: null, hidden: true }] });
  await signedIn(page);
  await page.goto("admin.html");
  await page.click('#cabTabs [data-tab="tours"]');
  await expect(page.locator("#cabTours li")).toContainText("Артист убран с сайта");
});

test("TC-BS-108 a passing refusal keeps the sign-in", async ({ page }) => {
  await mock(page, {}, { "POST token": () => 429 });
  await signedIn(page, -1000);
  await page.goto("admin.html");
  await expect(page.locator("#cabStatus")).toContainText("не отвечает");
  expect(await kept(page)).toBe(true);
});

test("TC-BS-108 closed access is named, and leaving ends one device only", async ({ page }) => {
  let shut = false;
  const answers: Record<string, unknown> = {};
  const calls = await mock(page, answers, { "POST site_content": () => shut ? 403 : 200 });
  await page.route(/rpc\/is_admin/, route => route.fulfill({ json: !shut, headers: CORS }));
  await signedIn(page);
  await page.goto("admin.html");
  await page.click('#cabTabs [data-tab="site"]');
  await page.click('[data-open="stripe"]');
  await page.locator("#cabBlockFields input").first().fill("Новая строка");
  shut = true;
  await page.click('#cabBlock button[type="submit"]');
  await expect(page.locator("#cabStatus")).toContainText("Доступ к кабинету закрыт");
  await expect(page.locator("#cabLogin")).toBeVisible();
  expect(await kept(page)).toBe(false);

  shut = false;
  await page.evaluate(() => sessionStorage.clear());
  await page.goto("admin.html");
  await expect(page.locator("#cabHome")).toBeVisible();
  await page.click("#cabLogout");
  await expect(page.locator("#cabStatus")).toContainText("Вы вышли");
  await expect.poll(() => calls.filter(c => c.startsWith("POST logout"))).toEqual(["POST logout?scope=local"]);
});

test("TC-BS-109 a long word does not widen the page", async ({ page }) => {
  const word = (max: number) => "Ж".repeat(Math.min(40, max));
  const site_content = fields.filter(f => f.kind === "text" || f.kind === "long").map(f => ({ key: f.key, value: { ru: word(f.max) } }));
  await mock(page, { site_content });
  await page.goto("./");
  await expect(page.locator('[data-text="artistsTitle"]')).toHaveText(word(40));
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});
