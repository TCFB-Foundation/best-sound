import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { stubTurnstile } from "./turnstile";

/** TC-BS-57, TC-BS-65, TC-BS-66 · BS-R40 · UC-BS-18. Auth and database are mocked; RLS is checked by supabase/tests/admin_rls.sql. */
const row = {
  id: "00000000-0000-0000-0000-000000000001", created_at: "2026-12-21T10:00:00Z", name: "<img src=x onerror=alert(1)>", phone: null,
  email: "t@example.com", artist: "safina", city: "Казань", event_date: "2027-03-01", event_type: null, budget: null,
  comment: "<b>жирный</b>", lang: "ru", status: "new", admin_note: null
};
const LINK = "admin.html#access_token=a&refresh_token=r&expires_in=3600&token_type=bearer";

const requests = (page: Page) => page.click('#cabTabs [data-tab="requests"]');
/** BS-R71: a request opens on its own screen. */
const openFirst = (page: Page) => page.locator(".cab-row .btn").first().click();

async function mock(page: Page, isAdmin: boolean, given: object[] = [row]) {
  const rows = given.map(r => ({ ...r }));
  const calls: { method: string; url: string; body: string | null }[] = [];
  await page.route(/supabase\.co\/(auth|rest)\//, async route => {
    const req = route.request(), url = req.url();
    calls.push({ method: req.method(), url, body: req.postData() });
    if (url.includes("/rpc/is_admin")) return route.fulfill({ json: isAdmin });
    if (req.method() === "PATCH") Object.assign(rows.find(r => url.includes(`id=eq.${(r as typeof row).id}`))!, req.postDataJSON());
    if (url.includes("/rest/v1/requests")) return route.fulfill({ json: rows });
    return route.fulfill({ json: {} });
  });
  return calls;
}

test("TC-BS-57 sign in by link, change status and note, sign out", async ({ page }) => {
  const calls = await mock(page, true);
  await page.goto("admin.html");
  await expect(page.locator("#cabLogin")).toBeVisible();
  await expect(page.locator(".admin-card")).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);

  await page.click("#cabForgot");
  await page.fill("#cabMailTo", "admin@example.com");
  await page.click('#cabMail button[type="submit"]');
  await expect(page.locator("#cabStatus")).toContainText("письмо уже отправлено");
  expect(calls[0]!.url).toContain("redirect_to=");

  await page.goto("about:blank");
  await page.goto(LINK);
  await requests(page);
  await expect(page.locator(".cab-row")).toHaveCount(1);
  expect(page.url()).not.toContain("access_token");
  await openFirst(page);

  await page.click('.cab-status [data-set="in_progress"]');
  await expect(page.locator(".admin-result").first()).toHaveText("✓ Сохранено");
  await page.fill('.admin-card [name="admin_note"]', "перезвонить");
  await expect(page.locator(".admin-result").last()).toHaveText("✓ Сохранено");
  expect(calls.filter(c => c.method === "PATCH").map(c => JSON.parse(c.body!))).toEqual([{ status: "in_progress" }, { admin_note: "перезвонить" }]);

  await page.click('#cabTabs [data-tab="home"]');
  await page.click("#cabLogout");
  await expect(page.locator(".admin-card, .cab-row")).toHaveCount(0);
  await expect(page.locator("#cabLogin")).toBeVisible();
});

test("TC-BS-65 stranger sees nothing", async ({ page }) => {
  const calls = await mock(page, false);
  await page.goto(LINK);
  await expect(page.locator("#cabStatus")).toContainText("Нет доступа");
  await expect(page.locator(".cab-row")).toHaveCount(0);
  await expect(page.locator("#cabTabs")).toBeHidden();
  await expect(page.locator("#cabLogout")).toBeVisible();
  expect(calls.some(c => c.url.includes("/rest/v1/requests"))).toBe(false);
});

test("TC-BS-65 expired link asks for a new one", async ({ page }) => {
  await mock(page, true);
  await page.goto("admin.html#error=access_denied&error_code=otp_expired");
  await expect(page.locator("#cabStatus")).toContainText("устарела");
  await expect(page.locator("#cabLogin")).toBeVisible();
});

test("TC-BS-65 visitor text is shown as text, page fits the screen", async ({ page }) => {
  await mock(page, true);
  await page.goto(LINK);
  await requests(page);
  await expect(page.locator(".cab-row h2")).toHaveText(row.name);
  await expect(page.locator(".cab-row img, .cab-row b")).toHaveCount(0);
  await openFirst(page);
  await expect(page.locator(".admin-card h2")).toHaveText(row.name);
  await expect(page.locator(".admin-card img, .admin-card b")).toHaveCount(0);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(overflow).toBe(false);
});

for (const path of ["./", "lang-en.html", "lang-it.html"]) {
  test(`TC-BS-66 quiet admin link in the footer of ${path}`, async ({ page }) => {
    await stubTurnstile(page);
    await mock(page, true);
    await page.goto(path);
    await page.locator(".footer-admin").click();
    await expect(page).toHaveURL(/admin\.html$/);
    await expect(page.locator("#cabLogin")).toBeVisible();
  });
}

test("TC-BS-66 filter by status, counters, contact links", async ({ page }) => {
  const second = { ...row, id: "00000000-0000-0000-0000-000000000002", name: "Анна", phone: "+7 900 000-00-00", status: "closed" };
  await mock(page, true, [row, second]);
  await page.goto(LINK);
  await requests(page);
  const button = (value: string) => page.locator(`#cabFilters [data-filter="${value}"]`);
  await expect(button("all").locator("b")).toHaveText("2");
  await button("closed").click();
  await expect(page.locator(".cab-row h2")).toHaveText(["Анна"]);
  await openFirst(page);
  await expect(page.locator('.admin-card a[href="tel:+79000000000"]').first()).toBeVisible();
  await page.click("#cabUp");
  await button("new").click();
  await expect(page.locator(".cab-row")).toHaveCount(1);
  await openFirst(page);
  await page.click('.cab-status [data-set="in_progress"]');
  await expect(page.locator('.cab-status [aria-pressed="true"]')).toContainText("В работе");
  await page.click("#cabUp");
  await expect(button("new").locator("b")).toHaveText("0");
  await expect(button("in_progress").locator("b")).toHaveText("1");
});

const three = [
  { ...row, id: "1", name: "Анна", city: "Казань", phone: "8 (900) 000-00-00", event_date: "2027-05-01", created_at: "2026-12-21T10:00:00Z" },
  { ...row, id: "2", name: "=1+1", city: "Сочи", event_date: null, created_at: "2026-12-20T10:00:00Z" },
  { ...row, id: "3", name: "Marco", city: "Roma", event_date: "2027-01-01", created_at: "2026-12-19T10:00:00Z", lang: "it" }
];

test("TC-BS-67 search, order, note, reply links and CSV", async ({ page }) => {
  await mock(page, true, three);
  await page.goto(LINK);
  await requests(page);
  const names = page.locator(".cab-row h2");
  await expect(names).toHaveText(["Анна", "=1+1", "Marco"]);
  await expect(page).toHaveTitle(/^\(3\)/);
  await page.click("#cabMore summary");
  await page.getByLabel("По дате мероприятия").check();
  await expect(names).toHaveText(["Marco", "Анна", "=1+1"]);
  await page.fill("#cabSearch", "900000");
  await expect(names).toHaveText(["Анна"]);
  await openFirst(page);
  await expect(page.locator(".admin-reply a").nth(1)).toHaveAttribute("href", "https://wa.me/79000000000");
  await expect(page.locator(".admin-reply a").last()).toHaveAttribute("href", /^mailto:.*subject=/);

  await page.fill('.admin-card [name="admin_note"]', "черновик");
  await page.click("#cabUp");
  await page.fill("#cabSearch", "сочи");
  await expect(names).toHaveText(["=1+1"]);
  await page.click("#cabMore summary");
  const [file] = await Promise.all([page.waitForEvent("download"), page.click("#cabCsv")]);
  const csv = readFileSync(await file.path(), "utf8");
  expect(csv).toContain(`"'=1+1"`);
  expect(csv).not.toContain("Marco");
  await page.fill("#cabSearch", "казань");
  await openFirst(page);
  await expect(page.locator('.admin-card [name="admin_note"]')).toHaveValue("черновик");
  await page.click("#cabUp");
  await page.fill("#cabSearch", "нет такого");
  await expect(page.locator("#cabStatus")).toContainText("Ничего не найдено");
});

test("TC-BS-68 delete asks first and keeps the card on failure", async ({ page }) => {
  const calls = await mock(page, true, three.slice(0, 1));
  await page.goto(LINK);
  const deletes = () => calls.filter(c => c.method === "DELETE").length;
  await requests(page);
  await openFirst(page);
  await page.click(".admin-remove");
  await page.click(".admin-confirm .btn-dark");
  expect(deletes()).toBe(0);
  await expect(page.locator(".admin-card")).toHaveCount(1);

  await page.route(/rest\/v1\/requests\?id=/, route => route.fulfill({ status: 500, body: "" }));
  await page.click(".admin-remove");
  await page.click(".admin-confirm .btn-red");
  await expect(page.locator(".admin-result").last()).toContainText("Не удалено");
  await page.unroute(/rest\/v1\/requests\?id=/);

  await page.click(".admin-remove");
  await page.click(".admin-confirm .btn-red");
  await expect(page.locator("#cabStatus")).toHaveText("Заявка удалена.");
  await expect(page.locator(".cab-row")).toHaveCount(0);
  expect(deletes()).toBe(1);
  expect(calls.find(c => c.method === "DELETE")!.url).toContain("id=eq.1");
});

test("TC-BS-69 the policy describes what the site really does", async ({ page }) => {
  await page.goto("privacy.html");
  const text = page.locator("main");
  for (const part of ["Заявка на концерт", "Supabase", "Cloudflare Turnstile", "GitHub Pages", "удалить", "Франкфурт", "152-ФЗ", "Роскомнадзор"]) await expect(text).toContainText(part);
  await expect(text).not.toContainText(/нет встроенной формы|не ведётся собственная база/);
});

/** TC-BS-79 · BS-R54 · SC-BS-29: the admin on a phone. */
test("TC-BS-79 the admin is handy on a phone", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "phone layout");
  await mock(page, true, three);
  await page.goto(LINK);
  await page.click("#cabPassClose"); // the password form opens after the e-mail link (BS-R59)
  await requests(page);
  const first = page.locator(".cab-row").first(), card = page.locator(".admin-card");
  await expect(first).toContainText("Казань · 01.05.2027 · Alessandro Safina");
  await expect(first.getByRole("button")).toBeInViewport({ ratio: 1 });
  await openFirst(page);
  for (const name of ["WhatsApp", "Позвонить", "Письмо"]) await expect(card.getByRole("link", { name, exact: true })).toBeInViewport({ ratio: 1 });
  await expect(card.locator('.cab-status [data-set="in_progress"]')).toBeInViewport({ ratio: 1 });
  const low = await page.locator(".cab :is(button, select, input, summary, .admin-reply a)").evaluateAll(els => els.filter(e => (e as HTMLElement).offsetParent && e.getBoundingClientRect().height < 43.5).map(e => e.textContent));
  expect(low).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
});
