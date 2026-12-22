import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import artists from "../src/content/artists.json" with { type: "json" };
import { stubTurnstile } from "./turnstile";

/** TC-BS-59 (cabinet) and TC-BS-95 (site) · BS-R42 · SC-BS-23 · UC-BS-20. The database is mocked; its rules are TC-BS-96. */
const photo = readFileSync("src/assets/photos/safina-bow.jpg");
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
const STORED = /^safina\/[0-9a-f-]{36}\.webp$/;

async function cabinet(page: Page) {
  const rows: Record<string, any>[] = [];
  const uploads: { name: string; type: string; size: number }[] = [];
  const state = { failUpload: false };
  await page.route(/supabase\.co\/(auth|rest|storage)\//, async route => {
    const request = route.request(), path = new URL(request.url()).pathname, name = path.split("/").at(-1)!;
    if (path.includes("/storage/v1/object/public/")) return route.fulfill({ contentType: "image/jpeg", body: photo });
    if (path.includes("/storage/")) {
      if (state.failUpload && !name.includes("-s.")) return route.fulfill({ status: 500, body: "" });
      uploads.push({ name: path.split("/artists/")[1]!, type: request.headers()["content-type"]!, size: request.postDataBuffer()!.length });
      return route.fulfill({ json: {} });
    }
    if (name === "is_admin") return route.fulfill({ json: true });
    if (name !== "artists") return route.fulfill({ json: [] });
    if (request.method() === "GET") return route.fulfill({ json: rows });
    rows.unshift(request.postDataJSON());
    return route.fulfill({ status: 201 });
  });
  await page.addInitScript(() => localStorage.setItem("bs-admin", JSON.stringify({ access: "a", refresh: "r", expires: Date.now() + 3e6 })));
  await page.goto("admin.html");
  await page.click('#cabTabs [data-tab="artists"]');
  await expect(page.locator("#cabArtistList li")).toHaveCount(3);
  return { rows, uploads, state };
}
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
const edit = (page: Page, name: string) => page.locator("#cabArtistList li", { hasText: name }).getByRole("button", { name: "Изменить" }).click();
const save = (page: Page) => page.click('#cabArtist button[type="submit"]');
const result = (page: Page) => page.locator("#cabArtistResult");

test("TC-BS-59 texts: Russian is required, empty translations take it", async ({ page }) => {
  const { rows } = await cabinet(page);
  await expect(page.locator("#cabList")).toBeHidden();
  await edit(page, "Turner");
  await expect(page.locator('[name="bio-ru"]')).toHaveValue(artists[1]!.bio.ru);
  await page.fill('[name="bio-ru"]', "");
  await save(page);
  await expect(result(page)).toContainText("Напишите биографию по-русски");
  await expect(result(page)).toBeInViewport({ ratio: 1 });
  await page.fill('[name="bio-ru"]', "Первый абзац.\nВторой абзац. ");
  await page.click('#cabArtist details:has([name="bio-en"]) summary');
  await page.fill('[name="bio-en"]', "");
  expect(rows).toHaveLength(0);
  expect(await fits(page)).toBe(true);
  for (const b of await page.locator("#cabArtist :is(button, summary, .admin-file):visible").all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await save(page);
  await expect(result(page)).toContainText("Сохранено");
  expect(rows[0]).toMatchObject({ id: "turner", photos: null, genre: artists[1]!.genre, bio: { ru: "Первый абзац.\n\nВторой абзац.", en: "Первый абзац.\n\nВторой абзац.", it: artists[1]!.bio.it } });
});

test("TC-BS-59 photos: upload, mark the face, make main, reject bad files, go back to the original", async ({ page }) => {
  const { rows, uploads, state } = await cabinet(page);
  await edit(page, "Safina");
  const frames = page.locator("#cabPhotos li");
  await expect(frames).toHaveCount(4);
  await page.setInputFiles("#cabPhotoFile", { name: "list.txt", mimeType: "text/plain", buffer: Buffer.from("no") });
  await expect(result(page)).toContainText("JPEG, PNG или WebP");
  await page.setInputFiles("#cabPhotoFile", { name: "fake.jpg", mimeType: "image/jpeg", buffer: Buffer.from("no") });
  await expect(result(page)).toContainText("не открывается");
  // Playwright refuses buffers over 50 MB, 21 MB is fine
  await page.setInputFiles("#cabPhotoFile", { name: "huge.png", mimeType: "image/png", buffer: Buffer.alloc(21 * 1024 * 1024) });
  await expect(result(page)).toContainText("больше 20 МБ");
  await expect(frames).toHaveCount(4);

  await page.setInputFiles("#cabPhotoFile", { name: "new.jpg", mimeType: "image/jpeg", buffer: photo });
  await expect(frames).toHaveCount(5);
  const face = frames.nth(4).locator(".admin-face");
  await face.locator("img").evaluate((i: HTMLImageElement) => i.decode());
  await face.scrollIntoViewIfNeeded();
  const box = (await face.boundingBox())!;
  await face.click({ position: { x: box.width * 0.25, y: box.height * 0.2 } });
  await expect(face).toHaveAttribute("aria-label", /Лицо: 25% слева, 20% сверху/);
  await face.press("ArrowRight");
  await expect(face).toHaveAttribute("aria-label", /Лицо: 30% слева/);
  await frames.nth(4).getByRole("button", { name: "Сделать главным" }).click();
  await frames.nth(4).getByRole("button", { name: "Убрать" }).click();
  expect(uploads).toHaveLength(0);

  state.failUpload = true;
  await save(page);
  await expect(result(page)).toContainText("Не сохранено");
  await expect(frames).toHaveCount(4);
  expect(rows).toHaveLength(0);
  state.failUpload = false;
  uploads.length = 0;
  await save(page);
  await expect(result(page)).toContainText("Сохранено");
  expect(uploads.map(u => u.type)).toEqual(["image/webp", "image/webp"]);
  expect(uploads[0]!.name).toBe(uploads[1]!.name.replace(".webp", "-s.webp"));
  expect(uploads[0]!.size).toBeLessThan(uploads[1]!.size);
  expect(uploads[1]!.size).toBeLessThan(photo.length);
  expect(rows[0]!.photos).toHaveLength(4);
  expect(rows[0]!.photos[0]).toEqual({ src: uploads[1]!.name, focus: "30% 20%" });
  expect(rows[0]!.photos[0].src).toMatch(STORED);
  expect(rows[0]!.photos[1].src).toBe("safina-card.jpg");
  expect(await fits(page)).toBe(true);

  await edit(page, "Safina");
  await expect(frames.first().locator("img")).toHaveAttribute("src", /storage\/v1\/object\/public\/artists\/safina\//);
  await page.click("#cabArtistReset");
  await expect(result(page)).toContainText("Исходные");
  expect(rows).toHaveLength(1);
  await save(page);
  await expect(result(page)).toContainText("Сохранено");
  expect(rows[0]!.photos).toBeNull();
});

const file = "00000000-0000-4000-8000-000000000001.webp";
const words = (text: string) => ({ ru: text, en: text, it: text });
async function site(page: Page, rows: unknown, status = 200) {
  await page.route(/supabase\.co\/rest\/v1\/artists/, route => route.fulfill({ status, json: rows, headers: CORS }));
  await page.route(/supabase\.co\/storage\//, route => route.fulfill({ contentType: "image/jpeg", body: photo }));
  const asked: string[] = [], errors: string[] = [];
  page.on("request", r => asked.push(r.url()));
  page.on("pageerror", e => errors.push(e.message));
  await stubTurnstile(page);
  await page.goto("./");
  return { asked, errors };
}

test("TC-BS-95 the site shows the artists from the database", async ({ page }) => {
  const { errors } = await site(page, [
    { id: "paciotti", genre: words("Жанр из базы"), description: words("Описание из базы"), bio: words("Абзац один\n\n<img src=x onerror=boom()>"), photos: [{ src: `paciotti/${file}`, focus: "10% 15%" }, { src: "paciotti-card.jpg", focus: "39% 22%" }] },
    { id: "safina", genre: words("Тенор из базы"), description: artists[0]!.description, bio: artists[0]!.bio, photos: null }
  ]);
  const card = page.locator('.artist-card[data-artist="paciotti"]');
  await expect(card.locator(".card-overline")).toHaveText("Жанр из базы");
  await expect(card.locator(".card-desc")).toHaveText("Описание из базы");
  await expect(page.locator('[data-live-genre="safina"]')).toHaveText("Тенор из базы");
  await expect(card.locator("img")).toHaveCount(2);
  const main = card.locator("img.is-current");
  await expect(main).toHaveAttribute("src", new RegExp(`artists/paciotti/${file}`));
  await expect(main).toHaveCSS("object-position", "10% 15%");
  await expect(page.locator('.artist-card[data-artist="safina"] img')).toHaveCount(4);
  await card.scrollIntoViewIfNeeded();
  await expect.poll(() => main.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  await card.click();
  await expect(page.locator("#modalBio p").nth(1)).toHaveText("<img src=x onerror=boom()>");
  await expect(page.locator("#modalImage")).toHaveAttribute("src", new RegExp(`artists/paciotti/${file}`));
  await page.click("#modalClose");
  await page.click("#searchToggle");
  await page.fill("#siteSearch", "Описание из базы");
  await expect(page.locator('#searchResults [data-artist="paciotti"]')).toBeVisible();
  expect(errors).toEqual([]);
});

test("TC-BS-95 broken rows and foreign addresses are ignored", async ({ page }) => {
  const { asked, errors } = await site(page, [
    { id: "nobody" }, { id: "turner", genre: null, description: null, bio: null, photos: [{ src: "https://evil.example/x.jpg", focus: "1% 1%" }, { src: "safina-card.jpg", focus: "1% 1%" }, { src: "turner-card.jpg", focus: "url(x)" }] }
  ]);
  const card = page.locator('.artist-card[data-artist="turner"]');
  await page.waitForTimeout(500);
  await expect(card.locator(".card-desc")).toHaveText(artists[1]!.description.ru);
  await expect(card.locator("picture")).toHaveCount(4);
  expect(asked.filter(u => u.includes("evil.example"))).toEqual([]);
  expect(errors).toEqual([]);
});

test("TC-BS-95 without an answer the built artists stay", async ({ page }) => {
  await site(page, "", 500);
  await expect(page.locator('.artist-card[data-artist="safina"] .card-desc')).toHaveText(artists[0]!.description.ru);
  await expect(page.locator('.artist-card[data-artist="safina"] picture')).toHaveCount(4);
});
