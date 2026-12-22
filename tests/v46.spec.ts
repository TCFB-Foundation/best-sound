import { expect, test, type Page } from "@playwright/test";
import tours from "../src/content/tours.json" with { type: "json" };
import { stubTurnstile } from "./turnstile";

/** TC-BS-117…TC-BS-120 · BS-R45, BS-R61, BS-R72, BS-R74, BS-R75: a request saves itself, rare tools, dangerous access, a cover. */
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
const request = (id: string, name: string) => ({
  id, created_at: `2026-12-2${id}T10:00:00Z`, name, phone: "+7 555 012-34-56", email: null, artist: "safina", city: "Казань", event_date: null,
  event_type: null, budget: null, comment: null, lang: "ru", status: "new", admin_note: null as string | null
});

async function cabinet(page: Page) {
  const state = { down: false, hold: null as Promise<void> | null }, writes: Record<string, unknown>[] = [];
  const requests = [request("2", "Ирина"), request("1", "Анна")];
  const rows = tours.map((t, i) => ({ hidden: false, deleted_at: null, ...t, ...(i ? {} : { photo: null }) }));
  await page.route(/supabase\.co\/(auth|rest)\//, async route => {
    const call = route.request(), name = new URL(call.url()).pathname.split("/").at(-1)!;
    if (state.down) return route.fulfill({ status: 500, body: "", headers: CORS });
    if (call.method() === "PATCH") {
      const body = call.postDataJSON() as Record<string, unknown>;
      writes.push(body);
      await state.hold;
      if (name === "requests") Object.assign(requests.find(r => call.url().includes(`id=eq.${r.id}`))!, body);
      return route.fulfill({ json: [body], headers: CORS });
    }
    return route.fulfill({ json: name === "is_admin" ? true : name === "requests" ? requests : name === "tours" ? rows : name === "admin_list" ? [{ email: "second@example.com", owner: false, me: false, last_sign_in: null }] : [], headers: CORS });
  });
  await stubTurnstile(page);
  await page.addInitScript(() => localStorage.setItem("bs-admin", JSON.stringify({ access: "a", refresh: "r", expires: Date.now() + 3e7 })));
  await page.goto("admin.html");
  await expect(page.locator("#cabHome")).toBeVisible();
  return { state, writes, requests, rows };
}
const tab = (page: Page, id: string) => page.locator(`#cabTabs [data-tab="${id}"]`);
const open = async (page: Page, name: string) => { await tab(page, "requests").click(); await page.getByRole("button", { name: `Открыть заявку: ${name}` }).click(); };
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
const note = '#cabOne [name="admin_note"]';

test("TC-BS-117 the note saves itself once the person stops typing or leaves", async ({ page }) => {
  const { state, writes } = await cabinet(page);
  await open(page, "Ирина");
  await expect(page.locator("#cabOne").getByRole("button", { name: "Сохранить" })).toHaveCount(0);
  await page.locator(note).pressSequentially("Позвонить завтра", { delay: 15 });
  await expect(page.locator("#cabOne .admin-result").last()).toHaveText("✓ Сохранено");
  expect(writes).toEqual([{ admin_note: "Позвонить завтра" }]);

  // words typed while the answer is on its way are sent after it
  let go = () => {};
  state.hold = new Promise(done => { go = done; });
  await page.fill(note, "Первое");
  await expect.poll(() => writes.length).toBe(2);
  await page.fill(note, "Первое и второе");
  state.hold = null;
  go();
  await expect.poll(() => writes.at(-1)).toEqual({ admin_note: "Первое и второе" });
  expect(writes).toHaveLength(3);

  // leaving at once loses nothing
  await page.fill(note, "Последнее слово");
  await page.click("#cabUp");
  await expect.poll(() => writes.at(-1)).toEqual({ admin_note: "Последнее слово" });
  await open(page, "Ирина");
  await expect(page.locator(note)).toHaveValue("Последнее слово");
  await page.fill(note, "");
  await expect.poll(() => writes.at(-1)).toEqual({ admin_note: null });
});

test("TC-BS-118 with the database down nothing is lost and it is sent again by itself", async ({ page }) => {
  const { state, writes, requests } = await cabinet(page);
  await open(page, "Ирина");
  state.down = true;
  await page.getByRole("button", { name: /^Закрыта/ }).click();
  await expect(page.locator("#cabOne .admin-result").first()).toContainText("Пока не сохранено");
  await page.click("#cabUp");
  await expect(page.locator(".cab-row").first()).toContainText("Не сохранено");
  await open(page, "Ирина");
  await expect(page.locator('.cab-status [aria-pressed="true"]')).toContainText("Закрыта");
  await page.click("#cabUp");
  await tab(page, "home").click();
  await page.click("#cabLogout");
  await expect(page.locator("#cabStatus")).toContainText("не записана");
  await expect(page.locator("#cabLogin")).toBeHidden();
  state.down = false;
  await expect.poll(() => writes, { timeout: 15_000 }).toEqual([{ status: "closed" }]);
  expect(requests[0]!.status).toBe("closed");
  await tab(page, "requests").click();
  await expect(page.locator(".cab-row", { hasText: "Не сохранено" })).toHaveCount(0);
});

test("TC-BS-119 rare tools stand on the right, new requests come without a button", async ({ page }, info) => {
  const { requests } = await cabinet(page);
  await tab(page, "requests").click();
  await expect(page.getByRole("button", { name: "Обновить" })).toHaveCount(0);
  const more = page.locator("#cabMore summary"), panel = page.locator("#cabMore > div");
  await expect(more).toHaveText("Порядок и таблица для Excel");
  if (info.project.name === "desktop") {
    const [button, title] = [(await more.boundingBox())!, (await page.locator("#cabHead").boundingBox())!];
    expect(button.x).toBeGreaterThan(title.x + title.width);
    expect(Math.abs(button.x + button.width - await page.locator("#cabList").evaluate(l => l.getBoundingClientRect().right))).toBeLessThan(2);
  }
  await more.click();
  await expect(panel).toBeVisible();
  for (const part of [more, panel]) {
    const box = (await part.boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width - 14);
  }
  expect(await fits(page)).toBe(true);
  expect(await panel.evaluate(p => p.scrollWidth <= p.clientWidth)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await more.click();
  await page.click("#cabHead");
  await expect(panel).toBeHidden();

  requests.push(request("3", "Новый человек"));
  await page.waitForTimeout(5100); // a list younger than this is not asked for again
  await tab(page, "home").click();
  await expect(page.locator("#cabNewsHead")).toHaveText("Новых заявок: 3");
});

test("TC-BS-119 my password and the access of other people are two separate parts", async ({ page }) => {
  await cabinet(page);
  await page.click("#cabSetOpen");
  const mine = page.locator(".cab-part").first(), danger = page.locator(".cab-danger");
  await expect(page.locator(".cab-part h2")).toHaveText(["Мой пароль", "Опасная зона: доступ других людей"]);
  await expect(mine.getByRole("button")).toHaveText(["Сменить мой пароль"]);
  await expect(danger.locator(".admin-person")).toHaveCount(1);
  await expect(danger.getByRole("button", { name: "Открыть доступ" })).toBeVisible();
  const border = (l: typeof mine) => l.evaluate(e => getComputedStyle(e).borderColor);
  expect(await border(mine)).not.toBe(await border(danger));
  expect(await fits(page)).toBe(true);
  await page.click("#cabPassOpen");
  await expect(page.locator("#cabPassword")).toBeVisible();
  await page.click("#cabUp");
  await expect(danger).toBeVisible();
});

test("TC-BS-120 a drawn cover is changed right from the list", async ({ page }) => {
  await cabinet(page);
  await tab(page, "tours").click();
  const first = tours[0]!, row = page.getByRole("button", { name: `Сменить обложку: ${first.title.ru}` }).first();
  await row.click();
  await expect(page.locator("#cabTourHead")).toHaveText("Какую обложку поставить?");
  await expect(page.locator("#cabTourDrawn")).toBeVisible();
  const painted = await page.locator("#cabTourDrawn").evaluate((c: HTMLCanvasElement) => new Set(c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data).size);
  expect(painted).toBeGreaterThan(20);
  const drop = page.locator(".cab-drop");
  await expect(drop).toContainText("Загрузить свою обложку");
  expect((await drop.boundingBox())!.height).toBeGreaterThan(140);
  await page.setInputFiles("#cabTourFile", "src/assets/photos/safina-bow.jpg");
  await expect(page.locator("#cabTourPhotos li")).toHaveCount(1);
  await expect(page.locator("#cabTourDrawn")).toBeHidden();
  await expect(drop).toContainText("Заменить своей обложкой");
  expect(await fits(page)).toBe(true);
  await page.getByRole("button", { name: "Вернуть рисунок сайта" }).click();
  await expect(page.locator("#cabTourDrawn")).toBeVisible();
});
