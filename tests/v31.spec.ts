import { expect, test, type Page } from "@playwright/test";
import { stubTurnstile } from "./turnstile";

/** TC-BS-57, TC-BS-65, TC-BS-66 · BS-R40 · UC-BS-18. Auth and database are mocked; RLS is checked by supabase/tests/admin_rls.sql. */
const row = {
  id: "00000000-0000-0000-0000-000000000001", created_at: "2026-12-21T10:00:00Z", name: "<img src=x onerror=alert(1)>", phone: null,
  email: "t@example.com", artist: "safina", city: "Казань", event_date: "2027-03-01", event_type: null, budget: null,
  comment: "<b>жирный</b>", lang: "ru", status: "new", admin_note: null
};
const LINK = "admin.html#access_token=a&refresh_token=r&expires_in=3600&token_type=bearer";

async function mock(page: Page, isAdmin: boolean, rows: object[] = [row]) {
  const calls: { method: string; url: string; body: string | null }[] = [];
  await page.route(/supabase\.co\/(auth|rest)\//, async route => {
    const req = route.request(), url = req.url();
    calls.push({ method: req.method(), url, body: req.postData() });
    if (url.includes("/rpc/is_admin")) return route.fulfill({ json: isAdmin });
    if (url.includes("/rest/v1/requests")) return route.fulfill({ json: rows });
    return route.fulfill({ json: {} });
  });
  return calls;
}

test("TC-BS-57 sign in by link, change status and note, sign out", async ({ page }) => {
  const calls = await mock(page, true);
  await page.goto("admin.html");
  await expect(page.locator("#adLogin")).toBeVisible();
  await expect(page.locator(".admin-card")).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);

  await page.fill("#adEmail", "admin@example.com");
  await page.click('#adLogin button[type="submit"]');
  await expect(page.locator("#adStatus")).toContainText("письмо");
  expect(calls[0]!.url).toContain("redirect_to=");

  await page.goto("about:blank");
  await page.goto(LINK);
  await expect(page.locator(".admin-card")).toHaveCount(1);
  expect(page.url()).not.toContain("access_token");

  await page.selectOption('.admin-card [name="status"]', "in_progress");
  await page.fill('.admin-card [name="admin_note"]', "перезвонить");
  await page.click(".admin-card button");
  await expect(page.locator(".admin-result")).toHaveText("Сохранено");
  const patch = calls.find(c => c.method === "PATCH")!;
  expect(JSON.parse(patch.body!)).toEqual({ status: "in_progress", admin_note: "перезвонить" });

  await page.click("#adLogout");
  await expect(page.locator(".admin-card")).toHaveCount(0);
  await expect(page.locator("#adLogin")).toBeVisible();
});

test("TC-BS-65 stranger sees nothing", async ({ page }) => {
  const calls = await mock(page, false);
  await page.goto(LINK);
  await expect(page.locator("#adStatus")).toContainText("Нет доступа");
  await expect(page.locator(".admin-card")).toHaveCount(0);
  expect(calls.some(c => c.url.includes("/rest/v1/requests"))).toBe(false);
});

test("TC-BS-65 expired link asks for a new one", async ({ page }) => {
  await mock(page, true);
  await page.goto("admin.html#error=access_denied&error_code=otp_expired");
  await expect(page.locator("#adStatus")).toContainText("устарела");
  await expect(page.locator("#adLogin")).toBeVisible();
});

test("TC-BS-65 visitor text is shown as text, page fits the screen", async ({ page }) => {
  await mock(page, true);
  await page.goto(LINK);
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
    await expect(page.locator("#adLogin")).toBeVisible();
  });
}

test("TC-BS-66 filter by status, counters, contact links", async ({ page }) => {
  const second = { ...row, id: "00000000-0000-0000-0000-000000000002", name: "Анна", phone: "+7 900 000-00-00", status: "closed" };
  await mock(page, true, [row, second]);
  await page.goto(LINK);
  const button = (value: string) => page.locator(`#adFilters [data-filter="${value}"]`);
  await expect(button("all").locator("b")).toHaveText("2");
  await button("closed").click();
  await expect(page.locator(".admin-card h2")).toHaveText(["Анна"]);
  await expect(page.locator('.admin-card a[href="tel:+79000000000"]')).toBeVisible();
  await button("new").click();
  await expect(page.locator(".admin-card")).toHaveCount(1);
  await page.selectOption('.admin-card [name="status"]', "in_progress");
  await page.click(".admin-card button");
  await expect(page.locator(".admin-badge")).toHaveText("В работе");
  await expect(button("new").locator("b")).toHaveText("0");
  await expect(button("in_progress").locator("b")).toHaveText("1");
});
