import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import tours from "../src/content/tours.json" with { type: "json" };
import { stubTurnstile } from "./turnstile";

/** TC-BS-110 · BS-R41 · SC-BS-22 · UC-BS-19: the organiser's own photo of a tour. The rules of the database are TC-BS-111. */
const photo = readFileSync("src/assets/photos/safina-bow.jpg");
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
const file = "tours/00000000-0000-4000-8000-000000000001.webp";
const next = new Date().getFullYear() + 2;

async function mock(page: Page, rows: Record<string, unknown>[]) {
  const uploads: string[] = [], writes: Record<string, any>[] = [];
  await page.route(/supabase\.co\/(auth|rest|storage)\//, route => {
    const request = route.request(), path = new URL(request.url()).pathname, name = path.split("/").at(-1)!;
    if (path.includes("/object/public/")) return route.fulfill({ contentType: "image/jpeg", body: photo });
    if (path.includes("/storage/")) { uploads.push(path.split("/artists/")[1]!); return route.fulfill({ json: {}, headers: CORS }); }
    if (name === "tours" && request.method() !== "GET") {
      const body = request.postDataJSON();
      writes.push(body);
      if (request.method() === "POST") rows.push({ id: "t-new", hidden: false, deleted_at: null, ...body }); else Object.assign(rows.find(r => request.url().includes(`id=eq.${r.id}`))!, body);
      return route.fulfill({ status: 204, headers: CORS });
    }
    return route.fulfill({ json: name === "is_admin" ? true : name === "tours" ? rows : [], headers: CORS });
  });
  await stubTurnstile(page);
  return { uploads, writes };
}
const loaded = (page: { locator: Page["locator"] }, at: string) => expect.poll(() => page.locator(`${at} img`).evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);

test("TC-BS-110 upload a photo of a new tour, take a ready one, take it away", async ({ page }) => {
  const { uploads, writes } = await mock(page, tours.map(t => ({ hidden: false, deleted_at: null, ...t })));
  await page.addInitScript(() => localStorage.setItem("bs-admin", JSON.stringify({ access: "a", refresh: "r", expires: Date.now() + 3e6 })));
  await page.goto("admin.html");
  await page.click('#cabTabs [data-tab="tours"]');
  await expect(page.locator("#cabPreview")).toHaveClass(/is-ready/);
  await page.click("#cabTourAdd");
  await page.getByRole("button", { name: "Alessandro Safina" }).click();
  await page.fill("#cabTourRu", "Тур со своим фото");
  await page.click("#cabTourNext");
  await page.fill('[data-part="date"]', `${next}-07-10`);
  await page.fill('[data-part="city"]', "Москва");
  await page.click("#cabTourNext");
  await page.setInputFiles("#cabTourFile", { name: "a.txt", mimeType: "text/plain", buffer: Buffer.from("x") });
  await expect(page.locator("#cabTourResult")).toContainText("нужен снимок");
  await expect(page.locator("#cabTourPhotos li")).toHaveCount(0);

  await page.setInputFiles("#cabTourFile", { name: "tour.jpg", mimeType: "image/jpeg", buffer: photo });
  await expect(page.locator("#cabTourPhotos li")).toHaveCount(1);
  const face = page.locator("#cabTourPhotos .admin-face"), box = (await face.boundingBox())!;
  await face.click({ position: { x: box.width * 0.4, y: box.height * 0.2 } });
  const site = page.frameLocator("#cabFrame");
  await page.click("#cabTourNext");
  await loaded(site, '[data-upcoming-tour="new"]');
  expect(uploads).toHaveLength(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await page.click('#cabTour button[type="submit"]');
  await expect(page.locator("#cabTourResult")).toContainText("Сохранено");
  expect(uploads).toHaveLength(2);
  expect(writes[0]!.photo).toMatch(/^tours\/[0-9a-f-]{36}\.(webp|jpg)$/);
  expect(writes[0]!.photo).toBe(uploads[1]);
  expect(writes[0]!.focus).toMatch(/^(39|40|41)% (19|20|21)%$/);

  const row = page.locator("#cabTours li", { hasText: "Тур со своим фото" });
  await row.getByRole("button", { name: "Изменить" }).click();
  await page.click('#cabTourSteps [data-to="3"]');
  await expect(page.locator("#cabTourPhotos li")).toHaveCount(1);
  await page.locator("#cabTourPhotos").getByRole("button", { name: "Вернуть рисунок сайта" }).click();
  await expect(page.locator("#cabTourPhotoHint")).toContainText("рисунок сайта");
  await expect(site.locator('[data-upcoming-tour="t-new"] canvas')).toBeAttached();
  await page.click('#cabTour button[type="submit"]');
  await expect.poll(() => writes.length).toBe(2);
  expect(writes[1]).toMatchObject({ photo: null, focus: null });

  // a photo of a removed tour is free again
  const last = page.locator("#cabTours li").last();
  await last.getByRole("button", { name: "Удалить", exact: true }).click();
  await last.getByRole("button", { name: "Да, удалить" }).click();
  await expect(page.locator("#cabTourResult")).toContainText("Концерт удалён");
  await row.getByRole("button", { name: "Изменить" }).click();
  await page.click('#cabTourSteps [data-to="3"]');
  await page.click("#cabTourReady summary");
  await page.locator(".admin-ready-shot").first().click();
  await expect(page.locator("#cabTourPhotos li")).toHaveCount(1);
  await page.click('#cabTour button[type="submit"]');
  await expect(page.locator("#cabTourResult")).toContainText("Сохранено");
  expect(writes.at(-1)).toMatchObject({ focus: null });
  expect(writes.at(-1)!.photo).toMatch(/^tour-/);
  expect(uploads).toHaveLength(2);
});

test("TC-BS-110 the site shows the photo on the card, in the archive and in the window", async ({ page }) => {
  const own = (id: string, year: number, focus: string) => ({ id, artist: "turner", year, title: { ru: "Свой снимок" }, photo: file, focus, dates: [{ date: `${year}-05-05`, city: "Moscow" }] });
  await mock(page, [...tours, own("t-ahead", next, "40% 20%"), own("t-past", 2020, "0;color:red")]);
  await page.goto("./");
  const ahead = page.locator('[data-upcoming-tour="t-ahead"]'), past = page.locator('#tourScroller [data-tour="t-past"]');
  await ahead.scrollIntoViewIfNeeded();
  await loaded(page, '[data-upcoming-tour="t-ahead"]');
  await expect(ahead.locator("img")).toHaveCSS("object-position", "40% 20%");
  await past.scrollIntoViewIfNeeded();
  await loaded(page, '#tourScroller [data-tour="t-past"]');
  await expect(past.locator("img")).toHaveCSS("object-position", "50% 30%"); // a broken point is not used
  await past.click();
  await expect(page.locator("#detailsDialog img")).toHaveAttribute("src", new RegExp(file));
});
