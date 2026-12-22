import { expect, test, type Page } from "@playwright/test";
import tours from "../src/content/tours.json" with { type: "json" };
import { stubTurnstile } from "./turnstile";

/** TC-BS-112…TC-BS-116 · BS-R69…BS-R73 · SC-BS-40, SC-BS-41 · UC-BS-33, UC-BS-34: the way through the cabinet. */
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
const next = new Date().getFullYear() + 2;
const request = (id: string, name: string, status: string) => ({
  id, created_at: `2026-12-2${id}T10:00:00Z`, name, phone: "+7 555 012-34-56", email: null, artist: "safina", city: "Казань", event_date: null,
  event_type: null, budget: null, comment: null, lang: "ru", status, admin_note: null
});

async function cabinet(page: Page) {
  const state = { down: false }, writes: { method: string; body: Record<string, any> }[] = [];
  const requests = [request("3", "Павел", "in_progress"), request("2", "Ирина", "new"), request("1", "Анна", "new")];
  const rows: Record<string, any>[] = tours.map(t => ({ hidden: false, deleted_at: null, ...t }));
  await page.route(/supabase\.co\/(auth|rest)\//, route => {
    const call = route.request(), name = new URL(call.url()).pathname.split("/").at(-1)!;
    if (state.down) return route.fulfill({ status: 500, body: "", headers: CORS });
    if (call.method() === "PATCH" || (call.method() === "POST" && name === "tours")) {
      const body = call.postDataJSON();
      writes.push({ method: call.method(), body });
      if (name === "tours" && call.method() === "POST") rows.push({ id: "t-new", hidden: false, deleted_at: null, ...body });
      return route.fulfill({ json: [body], headers: CORS });
    }
    return route.fulfill({ json: name === "is_admin" ? true : name === "requests" ? requests : name === "tours" ? rows : [], headers: CORS });
  });
  await stubTurnstile(page);
  await page.addInitScript(() => localStorage.setItem("bs-admin", JSON.stringify({ access: "a", refresh: "r", expires: Date.now() + 3e6 })));
  await page.goto("admin.html");
  await expect(page.locator("#cabHome")).toBeVisible();
  return { state, writes };
}
const tab = (page: Page, id: string) => page.locator(`#cabTabs [data-tab="${id}"]`);
const head = (page: Page) => page.locator("#cabHead");
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

test("TC-BS-112 every big card leads to its place", async ({ page }) => {
  await cabinet(page);
  await expect(head(page)).toHaveText("Что хотите сделать?");
  await expect(page.locator("#cabNewsHead")).toHaveText("Новых заявок: 2");
  const places: [string, string][] = [["requests", "#cabTools"], ["tour-add", "#cabTour"], ["photo", "#cabBlocks"], ["text", "#cabBlocks"], ["artist-add", "#cabArtist"], ["tours", "#cabTours"]];
  for (const [deed, place] of places) {
    await page.click(`[data-do="${deed}"]`);
    await expect(page.locator(place)).toBeVisible();
    if (deed === "photo") await expect(page.locator("#cabBlocks strong")).toHaveText(["Первый экран", "Артисты", "Фотогалерея", "Концерты", "Об агентстве"]);
    if (deed === "text") await expect(page.locator("#cabBlocks li")).toHaveCount(14);
    await tab(page, "home").click();
    await expect(page.locator("#cabHome")).toBeVisible();
  }
  await expect(page.locator(".cab-do a")).toHaveAttribute("target", "_blank");
});

test("TC-BS-112 the menu is always in sight, large and with words", async ({ page }) => {
  const { state } = await cabinet(page);
  for (const id of ["requests", "tours", "artists", "site", "home"]) {
    await tab(page, id).click();
    await expect(tab(page, id)).toHaveAttribute("aria-current", "page");
    await expect(page.locator("#cabTabs [aria-current]")).toHaveCount(1);
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    for (const item of await page.locator("#cabTabs button").all()) {
      await expect(item).toBeInViewport({ ratio: 1 });
      expect((await item.boundingBox())!.height).toBeGreaterThanOrEqual(56);
      expect((await item.innerText()).trim().length).toBeGreaterThan(3);
    }
    expect(await fits(page)).toBe(true);
  }
  await page.click("#cabSetOpen");
  await expect(head(page)).toHaveText("Организаторы и пароль");
  await tab(page, "artists").click();
  await page.reload();
  await expect(page.locator("#cabArtistList li")).toHaveCount(3);
  await expect(head(page)).toHaveText("Артисты");

  state.down = true;
  await page.reload();
  await expect(page.locator("#cabStatus")).toContainText("не отвечает");
  state.down = false;
  await page.click("#cabReload");
  await expect(tab(page, "home")).toBeVisible();
});

test("TC-BS-113 «Back» of the browser walks through the cabinet and asks about an edit", async ({ page }) => {
  await cabinet(page);
  await tab(page, "requests").click();
  await page.locator(".cab-row .btn").first().click();
  await expect(page.locator("#cabOne h2")).toHaveText("Ирина");
  await page.goBack();
  await expect(page.locator(".cab-row")).toHaveCount(3);
  await page.goForward();
  await expect(page.locator("#cabOne h2")).toHaveText("Ирина");
  await page.reload();
  await expect(page.locator("#cabOne h2")).toHaveText("Ирина");

  await tab(page, "tours").click();
  await page.locator("#cabTours li").first().getByRole("button", { name: "Изменить" }).click();
  await page.goBack();
  await expect(page.locator("#cabTour")).toBeHidden();
  await expect(page.locator("#cabTours")).toBeVisible();

  await page.locator("#cabTours li").first().getByRole("button", { name: "Изменить" }).click();
  await page.fill("#cabTourRu", "Другое имя");
  await page.goBack();
  await page.click('#cabLeave button[value=""]');
  await expect(page.locator("#cabTourRu")).toHaveValue("Другое имя");
  await page.goBack();
  await page.click('#cabLeave button[value="drop"]');
  await expect(page.locator("#cabTours")).toBeVisible();
  await expect(page.locator("#cabTour")).toBeHidden();
});

test("TC-BS-114 those who wait stand first; one tap marks a request as answered", async ({ page }) => {
  const { writes } = await cabinet(page);
  await tab(page, "requests").click();
  await expect(page.locator(".cab-row h2")).toHaveText(["Ирина", "Анна", "Павел"]);
  await page.getByRole("button", { name: "Открыть заявку: Ирина" }).click();
  await page.getByRole("button", { name: "Отметить: я ответил(а)" }).click();
  await expect(page.locator(".admin-result")).toHaveText("Сохранено");
  await expect(page.getByRole("button", { name: "Отметить: я ответил(а)" })).toBeHidden();
  expect(writes).toEqual([{ method: "PATCH", body: { status: "in_progress", admin_note: null } }]);
  await expect(page.locator("#cabBadge")).toHaveText("1");
  await page.click("#cabUp");
  await expect(page.locator(".cab-row h2")).toHaveText(["Анна", "Павел", "Ирина"]);
});

test("TC-BS-115 a concert step by step, with a way back", async ({ page }) => {
  const { writes } = await cabinet(page);
  await page.click('[data-do="tour-add"]');
  const go = () => page.click("#cabTourNext"), question = page.locator("#cabTourHead"), site = page.frameLocator("#cabFrame");
  await expect(question).toHaveText("Кто выступает?");
  await expect(page.locator('#cabTourSteps [data-to="2"]')).toBeDisabled();
  await page.getByRole("button", { name: "Joe Lynn Turner" }).click();
  await page.fill("#cabTourRu", "Весенний тур");
  await go();
  await page.fill('[data-part="date"]', `${next}-04-10`);
  await page.fill('[data-part="city"]', "Казань");
  await go();
  await expect(question).toHaveText("Какое фото поставить?");
  await go();
  await expect(question).toHaveText("Проверьте");
  await expect(page.locator("#cabPreview")).toBeVisible();
  await expect(site.locator('[data-upcoming-tour="new"]')).toContainText("Joe Lynn Turner");
  await expect(site.locator('[data-upcoming-tour="new"]')).toBeInViewport();

  await page.click('#cabTourSteps [data-to="1"]');
  await expect(page.getByRole("button", { name: "Joe Lynn Turner" })).toHaveAttribute("aria-pressed", "true");
  await page.fill("#cabTourRu", "Летний тур");
  await page.click('#cabTourSteps [data-to="4"]');
  await expect(site.locator('[data-upcoming-tour="new"]')).toContainText("Летний тур");
  expect(writes).toHaveLength(0);
  await expect(page.locator("#cabTourNext")).toHaveText("Поставить на сайт");
  await go();
  await expect(page.locator("#cabTourResult")).toContainText("Изменения уже на сайте");
  expect(writes).toHaveLength(1);
  expect(writes[0]!.body).toMatchObject({ artist: "turner", title: { ru: "Летний тур" }, dates: [{ date: `${next}-04-10`, city: "Kazan" }] });

  // a saved concert opens on any step, and every step can save
  await expect(page.locator("#cabTours h2")).toHaveText(["Скоро", "Прошли"]);
  await page.locator("#cabTours li", { hasText: "Летний тур" }).getByRole("button", { name: "Изменить" }).click();
  await page.click('#cabTourSteps [data-to="2"]');
  await expect(page.locator('[data-part="city"]')).toHaveValue("Казань");
  await expect(page.locator("#cabTourNext")).toHaveText("Сохранить");
  expect(await fits(page)).toBe(true);
});

test("TC-BS-116 a button does not tremble under a pointer at its edge", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "a finger does not hover");
  const trembles = async (at: string) => {
    const button = page.locator(at);
    await button.scrollIntoViewIfNeeded();
    const box = (await button.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height - 1);
    await page.waitForTimeout(400); // the transition of the hover ends
    return button.evaluate(async b => {
      const tops = new Set<number>();
      for (let i = 0; i < 30; i++) { await new Promise(requestAnimationFrame); tops.add(Math.round(b.getBoundingClientRect().top * 10)); }
      return tops.size;
    });
  };
  await cabinet(page);
  expect(await trembles("#cabNews .btn")).toBe(1);
  await page.goto("./");
  expect(await trembles("#rfSend")).toBe(1);
});
