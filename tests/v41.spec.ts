import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import artists from "../src/content/artists.json" with { type: "json" };
import tours from "../src/content/tours.json" with { type: "json" };
import { stubTurnstile } from "./turnstile";

/** TC-BS-101 (cabinet) and TC-BS-102 (site) · BS-R65 · SC-BS-36 · UC-BS-32. The database is mocked; its rules are TC-BS-103. */
const photo = readFileSync("src/assets/photos/safina-bow.jpg");
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
const ID = "a-00000000-0000-4000-8000-000000000001";
const words = (text: string) => ({ ru: text, en: text, it: text });
const fresh = { id: ID, name: "Мария Тест", genre: words("Сопрано"), description: words("Новый голос"), bio: words(""), photos: [{ src: `${ID}/00000000-0000-4000-8000-000000000002.webp`, focus: "40% 20%" }], hidden: false };
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

async function mock(page: Page, rows: Record<string, any>[], more: Record<string, unknown> = {}) {
  await page.route(/supabase\.co\/(auth|rest|storage)\//, async route => {
    const request = route.request(), path = new URL(request.url()).pathname, name = path.split("/").at(-1)!;
    const json = (body: unknown) => route.fulfill({ json: body, headers: CORS });
    if (path.includes("/storage/v1/object/public/")) return route.fulfill({ contentType: "image/jpeg", body: photo });
    if (path.includes("/storage/")) return json({});
    if (name === "is_admin") return json(true);
    if (name === "artists" && request.method() === "POST") {
      const row = request.postDataJSON(), old = rows.findIndex(r => r.id === row.id);
      if (old < 0) rows.push(row); else rows[old] = row;
      return route.fulfill({ status: 201, headers: CORS });
    }
    return json(name === "artists" ? rows : more[name] ?? []);
  });
  await stubTurnstile(page);
}
async function cabinet(page: Page, rows: Record<string, any>[] = []) {
  await mock(page, rows, { tours: tours.map(t => ({ hidden: false, deleted_at: null, ...t })) });
  await page.addInitScript(() => localStorage.setItem("bs-admin", JSON.stringify({ access: "a", refresh: "r", expires: Date.now() + 3e6 })));
  await page.goto("admin.html");
  await page.click('#cabTabs [data-tab="artists"]');
  await expect(page.locator("#cabArtistList li")).toHaveCount(artists.length + rows.filter(r => r.id === ID).length);
  await expect(page.locator("#cabPreview")).toHaveClass(/is-ready/);
  return page.frameLocator("#cabFrame");
}
const result = (page: Page) => page.locator("#cabArtistResult");
const save = (page: Page) => page.click('#cabArtist button[type="submit"]');
const item = (page: Page, name: string) => page.locator("#cabArtistList li", { hasText: name });

test("TC-BS-101 add an artist: mistakes are explained, the card is seen before saving", async ({ page }) => {
  const rows: Record<string, any>[] = [], site = await cabinet(page, rows);
  await page.click("#cabArtistAdd");
  await save(page);
  await expect(result(page)).toContainText("Напишите имя");
  await page.fill("#cabArtistName", "Мария  Тест");
  await page.fill('[name="genre-ru"]', "Сопрано");
  await page.fill('[name="description-ru"]', "Новый голос");
  const card = site.locator(".artist-card").last();
  await expect(card.locator(".card-title")).toHaveText("Мария Тест");
  if (await page.locator("#cabArtist [data-look]").isVisible()) await page.click("#cabArtist [data-look]"); // the site is under the form on a phone
  await expect(card).toBeInViewport();
  await save(page);
  await expect(result(page)).toContainText("хотя бы одно фото");
  await page.setInputFiles("#cabPhotoFile", { name: "new.jpg", mimeType: "image/jpeg", buffer: photo });
  await expect(page.locator("#cabPhotos li")).toHaveCount(1);
  await expect.poll(() => card.locator("img").evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  expect(rows).toHaveLength(0);
  expect(await fits(page)).toBe(true);
  await save(page);
  await expect(result(page)).toContainText("Сохранено");
  expect(rows[0]).toMatchObject({ name: "Мария Тест", genre: words("Сопрано"), bio: words(""), hidden: false });
  expect(rows[0]!.id).toMatch(/^a-[0-9a-f-]{36}$/);
  expect(rows[0]!.photos[0].src.startsWith(`${rows[0]!.id}/`)).toBe(true);
  await expect(page.locator("#cabArtistList li")).toHaveCount(4);

  await page.click('#cabTabs [data-tab="tours"]');
  await expect(page.locator("#cabTours li")).toHaveCount(tours.length);
  await page.click("#cabTourAdd");
  await expect(page.locator("#cabTourArtist option")).toHaveText([...artists.map(a => a.name), "Мария Тест"]);
  await page.click('#cabTabs [data-tab="site"]');
  await page.click('[data-open="gallery"]');
  await expect(page.locator("#cabBlockPhotos select").first().locator("option")).toHaveCount(4);
});

test("TC-BS-101 rename, take off the page, bring back; the last one stays", async ({ page }) => {
  const rows: Record<string, any>[] = [{ ...fresh }], site = await cabinet(page, rows);
  await item(page, "Turner").getByRole("button", { name: "Изменить" }).click();
  await page.fill("#cabArtistName", "Джо Линн Тёрнер");
  await expect(site.locator('.artist-card[data-artist="turner"] .card-title')).toHaveText("Джо Линн Тёрнер");
  await expect(site.locator('.tour-card[data-tour="turner24"] .tour-name')).toHaveText("Джо Линн Тёрнер");
  await save(page);
  await expect(result(page)).toContainText("Сохранено");
  expect(rows.find(r => r.id === "turner")).toMatchObject({ name: "Джо Линн Тёрнер", photos: null });

  for (const name of ["Safina", "Paciotti", "Тёрнер"]) {
    await item(page, name).getByRole("button", { name: "Убрать с сайта" }).click();
    await item(page, name).getByRole("button", { name: "Да, убрать" }).click();
    await expect(item(page, name)).toContainText("Скрыт");
  }
  expect(rows.find(r => r.id === "safina")).toMatchObject({ hidden: true, name: null });
  await expect(site.locator(".artist-card")).toHaveCount(1);
  await item(page, "Мария").getByRole("button", { name: "Убрать с сайта" }).click();
  await expect(result(page)).toContainText("последний артист");
  await item(page, "Safina").getByRole("button", { name: "Вернуть на сайт" }).click();
  await expect(site.locator(".artist-card")).toHaveCount(2);
  await expect(site.locator(".artist-card").first()).toHaveClass(/is-big/);
  expect(await fits(page)).toBe(true);
});

test("TC-BS-102 the site shows a new, a renamed and a hidden artist", async ({ page }) => {
  await mock(page, [fresh, { id: "turner", name: "Джо <b>Тёрнер</b>" }, { id: "paciotti", hidden: true }], {
    tours: [...tours, { id: "t-new", artist: ID, year: 2020, title: { ru: "Первый тур" }, photo: null, dates: [{ date: "2020-05-05", city: "Moscow" }] }],
    site_content: [{ key: "photos-gallery", value: [{ src: "turner-stage.jpg", focus: "15% 48%", artist: ID }] }]
  });
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto("./");
  const cards = page.locator(".artist-card"), card = page.locator(`.artist-card[data-artist="${ID}"]`);
  await expect(cards.locator(".card-title")).toHaveText(["Alessandro Safina", "Джо <b>Тёрнер</b>", "Мария Тест"]);
  await expect(page.locator("#rfArtist option")).toHaveCount(4);
  await expect(page.locator(".gallery-caption").first()).toHaveText("Мария Тест");
  await expect(page.locator('.tour-card[data-tour="t-new"] .tour-name')).toHaveText("Мария Тест");
  await card.scrollIntoViewIfNeeded();
  await expect.poll(() => card.locator("img").evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  await card.click();
  await expect(page.locator("#modalTitle")).toHaveText("Мария Тест");
  await expect(page.locator("#modalBio")).toHaveText(""); // no empty headings
  await page.click("#modalRequest");
  await expect(page.locator("#rfArtist")).toHaveValue(ID);
  await page.click("#searchToggle");
  await page.fill("#siteSearch", "Новый голос");
  await expect(page.locator(`#searchResults [data-artist="${ID}"]`)).toBeVisible();
  await page.fill("#siteSearch", "Paciotti");
  await expect(page.locator('#searchResults [data-artist="paciotti"]')).toHaveCount(0);
  await expect(page.locator('#searchResults [data-tour="paciotti24"]')).toBeVisible();
  expect(errors).toEqual([]);
});

test("TC-BS-102 the grid has no empty places with one to seven artists; broken rows are ignored", async ({ page }) => {
  for (const count of [1, 2, 4, 5, 6, 7]) {
    const rows: Record<string, any>[] = [{ id: 'a-"><img src=x onerror=boom()>', name: "x" }, { id: "a-1", name: "y" }];
    for (let i = 3; i < count; i++) rows.push({ ...fresh, id: ID.replace(/.$/, String(i)), name: `Артист ${i}`, photos: null });
    for (const a of artists.slice(count)) rows.push({ id: a.id, hidden: true });
    await page.unrouteAll({ behavior: "ignoreErrors" });
    await mock(page, rows);
    await page.goto("./");
    await expect(page.locator(".artist-card")).toHaveCount(count);
    const free = await page.evaluate(() => {
      document.documentElement.dataset.motion = "off";
      const grid = document.getElementById("artistScroller")!, gap = parseFloat(getComputedStyle(grid).columnGap), box = grid.getBoundingClientRect();
      const used = [...grid.children].reduce((sum, c) => sum + ((c as HTMLElement).offsetWidth + gap) * ((c as HTMLElement).offsetHeight + gap), 0);
      return Math.abs(1 - used / ((box.width + gap) * (grid.offsetHeight + gap)));
    });
    expect(free, `${count} artists`).toBeLessThan(0.01);
    expect(await fits(page)).toBe(true);
  }
});
