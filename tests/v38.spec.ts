import { expect, test, type Page } from "@playwright/test";
import tours from "../src/content/tours.json" with { type: "json" };
import { stubTurnstile } from "./turnstile";

/** TC-BS-58 (cabinet) and TC-BS-93 (site) · BS-R41 · SC-BS-22 · UC-BS-19. The database is mocked; its rules are TC-BS-94. */
const next = new Date().getFullYear() + 2;

async function cabinet(page: Page) {
  const rows: Record<string, unknown>[] = [{ id: "a1", artist: "safina", year: next, title: { ru: "Весенний тур", en: "Spring", it: "Primavera" }, photo: "tour-safina27.jpg", dates: [{ date: `${next}-03-01`, city: "Moscow" }], hidden: false, deleted_at: null }];
  const writes: { method: string; body: Record<string, any> }[] = [];
  await page.route(/supabase\.co\/(auth|rest)\//, async route => {
    const request = route.request(), name = new URL(request.url()).pathname.split("/").at(-1)!;
    if (name === "is_admin") return route.fulfill({ json: true });
    if (name !== "tours") return route.fulfill({ json: [] });
    if (request.method() === "GET") return route.fulfill({ json: rows });
    const body = request.postDataJSON();
    writes.push({ method: request.method(), body });
    if (request.method() === "POST") rows.push({ id: "a2", hidden: false, deleted_at: null, ...body });
    else Object.assign(rows.find(r => request.url().includes(`id=eq.${r.id}`))!, body);
    return route.fulfill({ status: 204 });
  });
  await page.addInitScript(() => localStorage.setItem("bs-admin", JSON.stringify({ access: "a", refresh: "r", expires: Date.now() + 3e6 })));
  await page.goto("admin.html");
  await page.click('#cabTabs [data-tab="tours"]');
  await expect(page.locator(".admin-tour")).toHaveCount(1);
  return writes;
}
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

test("TC-BS-58 add a tour with a new city; nothing is sent while a field is missing", async ({ page }) => {
  const writes = await cabinet(page);
  await expect(page.locator("#cabList")).toBeHidden();
  await page.click("#cabTourAdd");
  const go = () => page.click("#cabTourNext"), result = page.locator("#cabTourResult"), head = page.locator("#cabTourHead");
  await go();
  await expect(result).toContainText("Нажмите на артиста");
  await page.getByRole("button", { name: "Alessandro Safina" }).click();
  await go();
  await expect(result).toContainText("название тура");
  await page.fill("#cabTourRu", "Летний тур");
  await go();
  await expect(head).toHaveText("Когда и где?");
  await go();
  await expect(result).toContainText("хотя бы одну дату");
  await page.fill('[data-part="date"]', `${next}-07-10`);
  await go();
  await expect(result).toContainText("и дату, и город");
  await page.fill('[data-part="city"]', "Тула");
  await page.fill('[data-part="en"]', "Tula");
  await go();
  await expect(result).toContainText("Выберите страну для города «Тула»");
  await page.selectOption('[data-part="cc"]', { label: "Россия" });
  expect(await fits(page)).toBe(true);
  for (const button of await page.locator("#cabTour button:visible").all()) expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await go();
  await go(); // no photo: the site draws a cover
  await expect(head).toHaveText("Проверьте");
  expect(writes).toHaveLength(0);
  await go();
  await expect(page.locator(".admin-tour")).toHaveCount(2);
  expect(writes[0]).toEqual({ method: "POST", body: { artist: "safina", year: next, title: { ru: "Летний тур", en: "Летний тур", it: "Летний тур" }, photo: null, focus: null, dates: [{ date: `${next}-07-10`, city: "Tula", ru: "Тула", it: "Tula", cc: "RU" }] } });
  // the city is described once: the next tour already knows it
  await page.click("#cabTourAdd");
  await page.getByRole("button", { name: "Alessandro Safina" }).click();
  await page.fill("#cabTourRu", "Ещё тур");
  await go();
  await page.fill('[data-part="date"]', `${next}-08-10`);
  await page.fill('[data-part="city"]', "тула");
  await expect(page.locator(".admin-city-new")).toBeHidden();
  for (let i = 0; i < 3; i++) await go();
  await expect.poll(() => writes.length).toBe(2);
  expect(writes[1]!.body.dates).toEqual([{ date: `${next}-08-10`, city: "Tula", ru: "Тула", it: "Tula", cc: "RU" }]);
});

test("TC-BS-58 change, hide, delete with a confirmation, restore", async ({ page }) => {
  const writes = await cabinet(page);
  const row = page.locator(".admin-tour");
  await row.getByRole("button", { name: "Изменить" }).click();
  await page.click('#cabTourSteps [data-to="2"]');
  await expect(page.locator('[data-part="city"]')).toHaveValue("Москва");
  await page.fill('[data-part="city"]', "Казань");
  await page.click('#cabTour button[type="submit"]');
  await expect(page.locator("#cabTourResult")).toContainText("Сохранено");
  expect(writes[0]!.body.dates).toEqual([{ date: `${next}-03-01`, city: "Kazan" }]);
  expect(writes[0]!.body.photo).toBe("tour-safina27.jpg");
  await row.getByRole("button", { name: "Скрыть" }).click();
  await expect(row).toContainText("Скрыт");
  await row.getByRole("button", { name: "Удалить", exact: true }).click();
  await row.getByRole("button", { name: "Отмена" }).click();
  expect(writes).toHaveLength(2);
  await row.getByRole("button", { name: "Удалить", exact: true }).click();
  await row.getByRole("button", { name: "Да, удалить" }).click();
  await expect(row).toContainText("Удалён");
  await row.getByRole("button", { name: "Вернуть" }).click();
  await expect(row).toContainText("Скрыт");
  expect(writes.at(-1)!.body.deleted_at).toBeNull();
  expect(await fits(page)).toBe(true);
  await page.click('#cabTabs [data-tab="requests"]');
  await expect(page.locator("#cabShows")).toBeHidden();
  await expect(page.locator("#cabTools")).toBeVisible();
});

/** The tours of the build with one new tour at a city the site does not know. */
const live = [...tours.map(t => ({ ...t })), { id: "t-new", artist: "turner", year: next, title: { ru: "Тур из базы" }, photo: null, dates: [{ date: `${next}-05-05`, city: "Tula", ru: "Тула", it: "Tula", cc: "RU" }] }];

test("TC-BS-93 the site shows the tours from the database", async ({ page }) => {
  await page.route(/supabase\.co\/rest\/v1\/tours/, route => route.fulfill({ json: live, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } }));
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  await stubTurnstile(page);
  await page.goto("./");
  await expect(page.locator('[data-upcoming-tour="t-new"] .upcoming-next-city')).toHaveText("Тула");
  await expect(page.locator('.timeline [data-tour="t-new"]')).toContainText("Тур из базы");
  await expect(page.locator(".geo-ticker li", { hasText: "Тула" }).first()).toBeAttached();
  const concerts = live.reduce((n, t) => n + t.dates.length, 0);
  await expect(page.locator('[data-fact="concerts"] strong')).toHaveAttribute("data-count", String(concerts));
  await page.locator('.timeline [data-tour="t-new"]').click();
  await expect(page.locator("#modalDates")).toContainText("Тула");
  await page.click("#modalClose");
  await page.click("#searchToggle");
  await page.fill("#siteSearch", "Тула");
  await expect(page.locator('#searchResults [data-tour="t-new"]')).toBeVisible();
  expect(errors).toEqual([]);
});

test("TC-BS-93 without an answer the built tours stay", async ({ page }) => {
  await page.route(/supabase\.co\/rest\/v1\/tours/, route => route.fulfill({ status: 500, body: "" }));
  await stubTurnstile(page);
  await page.goto("./");
  await expect(page.locator("#tourScroller .tour-card").first()).toBeVisible();
  await expect(page.locator('[data-tour="t-new"]')).toHaveCount(0);
});
