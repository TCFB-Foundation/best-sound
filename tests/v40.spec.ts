import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import tours from "../src/content/tours.json" with { type: "json" };
import { ui } from "../src/i18n/ui";
import { stubTurnstile } from "./turnstile";

/** TC-BS-97, TC-BS-98, TC-BS-100 · BS-R63, BS-R64 · UC-BS-30, UC-BS-31. The database is mocked; its rules are TC-BS-99. */
const photo = readFileSync("src/assets/photos/safina-bow.jpg");
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
type Row = { key: string; value: any };

async function cabinet(page: Page, start: Row[] = []) {
  const rows = [...start], writes: Row[][] = [], uploads: string[] = [], state = { down: false };
  await page.route(/supabase\.co\/(auth|rest|storage)\//, async route => {
    const request = route.request(), path = new URL(request.url()).pathname, name = path.split("/").at(-1)!;
    const json = (body: unknown) => route.fulfill({ json: body, headers: CORS });
    if (path.includes("/storage/v1/object/public/")) return route.fulfill({ contentType: "image/jpeg", body: photo });
    if (path.includes("/storage/")) { uploads.push(path.split("/artists/")[1]!); return json({}); }
    if (name === "is_admin") return json(true);
    if (name === "tours") return json(tours.map(t => ({ hidden: false, deleted_at: null, ...t })));
    if (name !== "site_content") return json([]);
    if (request.method() === "GET") return json(rows);
    if (state.down) return route.fulfill({ status: 500, body: "" });
    const sent = request.postDataJSON() as Row[];
    writes.push(sent);
    for (const { key, value } of sent) { rows.splice(0, rows.length, ...rows.filter(r => r.key !== key), { key, value }); }
    return route.fulfill({ status: 201, headers: CORS });
  });
  await stubTurnstile(page);
  await page.addInitScript(() => localStorage.setItem("bs-admin", JSON.stringify({ access: "a", refresh: "r", expires: Date.now() + 3e6 })));
  await page.goto("admin.html");
  await page.click('#cabTabs [data-tab="site"]');
  await expect(page.locator("#cabBlocks li")).toHaveCount(14);
  await expect(page.locator("#cabPreview")).toHaveClass(/is-ready/);
  return { rows, writes, uploads, state, site: page.frameLocator("#cabFrame") };
}
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
const ru = (page: Page, key: string) => page.locator(`[name="${key}|ru"]`);
const save = (page: Page) => page.click('#cabBlock button[type="submit"]');
const result = (page: Page) => page.locator("#cabSiteResult");

test("TC-BS-100 a touch on the page opens its form and typing changes the page at once", async ({ page }) => {
  const { writes, site } = await cabinet(page);
  await page.click("#cabOnSite");
  await site.locator('[data-text="heroDesc"]').click();
  await expect(page.locator("#cabBlockHead")).toHaveText("Первый экран");
  await expect(ru(page, "heroDesc")).toHaveValue(ui.ru.heroDesc);
  await ru(page, "heroDesc").fill("Новое описание");
  await expect(site.locator('[data-text="heroDesc"]')).toHaveText("Новое описание");
  await ru(page, "heroName").fill("Мария де Санта");
  await expect(site.locator("[data-hero-title] span").last()).toHaveText("САНТА");
  await expect(page.locator("#cabBlock .admin-save button").first()).toBeInViewport({ ratio: 1 });
  expect(await fits(page)).toBe(true);
  for (const f of await page.locator("#cabBlock :is(input:not([type=checkbox], [type=file]), textarea):visible").all())
    expect(parseFloat(await f.evaluate(n => getComputedStyle(n).fontSize))).toBeGreaterThanOrEqual(18);
  for (const b of await page.locator("#cabBlock :is(button:not(.admin-face), summary, .admin-file):visible").all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(48);
  expect(writes).toHaveLength(0);

  // leaving with an unsaved edit asks; staying keeps it, dropping brings the page back
  await site.locator('.artist-card[data-artist="turner"]').click();
  await page.click('#cabLeave button[value=""]');
  await expect(ru(page, "heroDesc")).toHaveValue("Новое описание");
  await page.locator('#cabTabs [data-tab="requests"]').click();
  await page.click('#cabLeave button[value="drop"]');
  await expect(page.locator("#cabWork")).toBeHidden();
  await page.click('#cabTabs [data-tab="site"]');
  await expect(site.locator('[data-text="heroDesc"]')).toHaveText(ui.ru.heroDesc);
  expect(writes).toHaveLength(0);
});

test("TC-BS-100 a touch on an artist or a tour opens that artist or tour, with a live card", async ({ page }) => {
  const { site } = await cabinet(page);
  await page.click("#cabOnSite");
  await site.locator('.artist-card[data-artist="turner"]').click();
  await expect(page.locator("#cabArtistHead")).toHaveText("Joe Lynn Turner");
  await page.fill('[name="genre-ru"]', "Проба жанра");
  await expect(site.locator('.artist-card[data-artist="turner"] .card-overline')).toHaveText("Проба жанра");
  await page.click("#cabArtistCancel");
  await page.click('#cabLeave button[value="drop"]');
  await expect(site.locator('.artist-card[data-artist="turner"] .card-overline')).not.toHaveText("Проба жанра");
  await page.click('#cabTabs [data-tab="site"]');
  await page.click("#cabOnSite");
  const tour = tours.find(t => t.id === "safina24") ?? tours.at(-1)!;
  await site.locator(`.tour-card[data-tour="${tour.id}"]`).click();
  await expect(page.locator("#cabTourRu")).toHaveValue(tour.title.ru);
  await page.fill("#cabTourRu", "Проба тура");
  await expect(site.locator(`.tour-card[data-tour="${tour.id}"] .tour-artist`)).toHaveText("Проба тура");
  await page.click("#cabTourCancel");
  await page.click('#cabLeave button[value="drop"]');
  await expect(site.locator(`.tour-card[data-tour="${tour.id}"] .tour-artist`)).toHaveText(tour.title.ru);
  expect(await fits(page)).toBe(true);
});

test("TC-BS-100 the edit mode does not start outside the cabinet", async ({ page }) => {
  await stubTurnstile(page);
  await page.goto("./?edit=1");
  await expect(page.locator("#home")).toBeVisible();
  await expect(page.locator(".edit-chip")).toHaveCount(0);
  await page.evaluate(() => window.postMessage({ type: "bs-preview", content: { heroDesc: { ru: "Чужое", en: "x", it: "x" } } }, "*"));
  await page.waitForTimeout(300);
  await expect(page.locator('[data-text="heroDesc"]')).toHaveText(ui.ru.heroDesc);
});

test("TC-BS-97 texts, numbers and contacts: mistakes are explained, a refusal keeps the form", async ({ page }) => {
  const { writes, state, site } = await cabinet(page);
  await page.click('[data-open="contacts"]');
  await ru(page, "contactTitle").fill(" ");
  await save(page);
  await expect(result(page)).toContainText("Заполните поле «Заголовок» по-русски");
  await expect(result(page)).toBeInViewport({ ratio: 1 });
  await ru(page, "contactTitle").fill("Пишите нам");
  await ru(page, "contactEmail").fill("нет");
  await save(page);
  await expect(result(page)).toContainText("Проверьте почту");
  await ru(page, "contactEmail").fill("new@example.com");
  await ru(page, "contactPhone").fill("8 (900) 111");
  await save(page);
  await expect(result(page)).toContainText("Проверьте телефон");
  await ru(page, "contactPhone").fill("8 (900) 111-22-33");
  expect(writes).toHaveLength(0);
  state.down = true;
  await save(page);
  await expect(result(page)).toContainText("Не сохранено");
  await expect(ru(page, "contactPhone")).toHaveValue("8 (900) 111-22-33");
  state.down = false;
  await save(page);
  await expect(result(page)).toContainText("Сохранено");
  expect(Object.fromEntries(writes[0]!.map(r => [r.key, r.value]))).toEqual({
    contactTitle: { ru: "Пишите нам", en: ui.en.contactTitle, it: ui.it.contactTitle }, contactEmail: "new@example.com", contactPhone: "8 (900) 111-22-33"
  });
  await expect(site.locator('[data-contact="email"]').first()).toHaveText("new@example.com");
  await expect(site.locator('#contacts a[href^="https://wa.me/"]').first()).toHaveAttribute("href", /wa\.me\/79001112233/);

  await page.click('[data-open="about"]');
  await ru(page, "numYears").fill("много");
  await save(page);
  await expect(result(page)).toContainText("число без букв");
  await ru(page, "numYears").fill("25");
  await expect(site.locator('[data-number="numYears"]')).toHaveText("25+");
  await save(page);
  await expect(page.locator("#cabBlock")).toBeHidden();
  expect(writes[1]!.map(r => [r.key, r.value])).toEqual([["numYears", 25]]);
});

test("TC-BS-97 photos, hiding a section and going back to the original", async ({ page }) => {
  const { writes, uploads, site } = await cabinet(page);
  await page.click('[data-open="gallery"]');
  const frames = page.locator("#cabBlockPhotos li"), tiles = site.locator(".gallery-grid .gallery-item");
  await expect(frames).toHaveCount(11);
  await page.setInputFiles("#cabBlockFile", { name: "new.jpg", mimeType: "image/jpeg", buffer: photo });
  await expect(frames).toHaveCount(12);
  await frames.nth(11).locator("select").selectOption("turner");
  await frames.nth(11).getByRole("button", { name: "Сделать главным" }).click();
  await expect(tiles).toHaveCount(12);
  await expect(tiles.first()).toHaveAttribute("data-artist", "turner");
  await expect.poll(() => tiles.first().locator("img").evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  expect(uploads).toHaveLength(0);
  await page.uncheck("#cabBlockShown");
  await expect(site.locator("#gallery .edit-chip")).toBeVisible();
  await expect(site.locator("#gallery")).toHaveAttribute("data-block-off", "");
  await save(page);
  await expect(result(page)).toContainText("Сохранено");
  const sent = Object.fromEntries(writes[0]!.map(r => [r.key, r.value]));
  expect(sent.hidden).toEqual(["gallery"]);
  expect(sent["photos-gallery"]).toHaveLength(12);
  expect(sent["photos-gallery"][0]).toMatchObject({ src: uploads[1], artist: "turner" });
  expect(uploads[1]).toMatch(/^site\/[0-9a-f-]{36}\.webp$/);
  await expect(page.locator('[data-open="gallery"]')).toContainText("Скрыт");

  await page.click('[data-open="gallery"]');
  await page.click("#cabBlockReset");
  await expect(tiles).toHaveCount(11);
  await save(page);
  await expect(result(page)).toContainText("Сохранено");
  expect(Object.fromEntries(writes[1]!.map(r => [r.key, r.value]))).toEqual({ hidden: null, "photos-gallery": null });

  await page.click('[data-open="about"]');
  await page.setInputFiles("#cabBlockFile", { name: "new.jpg", mimeType: "image/jpeg", buffer: photo });
  await expect(result(page)).toContainText("Фото добавлено");
  await expect(frames).toHaveCount(1); // the only photo is replaced
  expect(await fits(page)).toBe(true);
});

const file = "site/00000000-0000-4000-8000-000000000001.webp";
async function visit(page: Page, rows: unknown, status = 200, path = "./") {
  await page.route(/supabase\.co\/rest\/v1\/site_content/, route => route.fulfill({ status, json: rows, headers: CORS }));
  await page.route(/supabase\.co\/storage\//, route => route.fulfill({ contentType: "image/jpeg", body: photo }));
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  await stubTurnstile(page);
  await page.goto(path);
  return errors;
}

test("TC-BS-98 the site shows the blocks from the database", async ({ page }) => {
  const errors = await visit(page, [
    { key: "heroDesc", value: { ru: "<img src=x onerror=boom()>", en: "", it: "" } }, { key: "ticketsInfo", value: { ru: "Про билеты", en: "a", it: "b" } },
    { key: "numAudience", value: 70000 }, { key: "contactEmail", value: "new@example.com" }, { key: "contactPhone", value: "+7 900 111 22 33" },
    { key: "year-2027", value: { ru: "Год из базы", en: "a", it: "b" } }, { key: "hidden", value: ["video", "about", "contacts"] },
    { key: "photos-hero", value: [{ src: file, focus: "70% 20%" }] }
  ]);
  await expect(page.locator('[data-text="heroDesc"]')).toHaveText("<img src=x onerror=boom()>");
  await expect(page.locator(".upcoming-ask-text").first()).toHaveText("Про билеты");
  await expect(page.locator('[data-text="year-2027"]')).toHaveText("Год из базы");
  await expect(page.locator('[data-number="numAudience"]')).toHaveAttribute("data-count", "70000");
  await expect(page.locator("#heroSlides picture")).toHaveCount(1);
  await expect(page.locator("#heroSlides img")).toHaveCSS("object-position", "70% 20%");
  await expect(page.locator("#video")).toBeHidden();
  await expect(page.locator("#about")).toBeHidden();
  await expect(page.locator("#contacts")).toBeVisible(); // this block cannot be hidden
  await expect(page.locator("#soundFab")).toBeHidden();
  await page.mouse.click(5, 300);
  await page.waitForTimeout(300);
  expect(await page.locator("#video video").evaluateAll(v => v.every(x => (x as HTMLVideoElement).paused))).toBe(true);
  expect(await page.locator('a[href^="mailto:"]').evaluateAll(a => a.every(x => (x as HTMLAnchorElement).href.startsWith("mailto:new@example.com")))).toBe(true);
  expect(await page.locator('a[href^="https://wa.me/"]').evaluateAll(a => a.length > 0 && a.every(x => (x as HTMLAnchorElement).href.includes("/79001112233")))).toBe(true);
  expect(errors).toEqual([]);
});

test("TC-BS-98 broken rows are ignored, other pages take their part", async ({ page }) => {
  const errors = await visit(page, [
    null, { key: "heroDesc", value: 5 }, { key: "numYears", value: "x" }, { key: "contactEmail", value: "a?bcc=b@c.dd" }, { key: "hidden", value: "gallery" },
    { key: "photos-hero", value: [{ src: "https://evil.example/x.jpg", focus: "1% 1%" }] }, { key: "bandTitle", value: { ru: "Заголовок из базы" } }
  ]);
  await expect(page.locator('[data-text="bandTitle"]')).toHaveText("Заголовок из базы");
  await expect(page.locator('[data-text="heroDesc"]')).toHaveText(ui.ru.heroDesc);
  await expect(page.locator("#gallery")).toBeVisible();
  await expect(page.locator("#heroSlides picture")).toHaveCount(5);
  expect(errors).toEqual([]);
  await visit(page, [{ key: "contactEmail", value: "new@example.com" }], 200, "privacy.html");
  await expect(page.locator('[data-contact="email"]').first()).toHaveText("new@example.com");
});

test("TC-BS-98 without an answer the built page stays", async ({ page }) => {
  await visit(page, "", 500);
  await expect(page.locator('[data-text="heroDesc"]')).toHaveText(ui.ru.heroDesc);
  await expect(page.locator("#gallery .gallery-item")).toHaveCount(11);
});
