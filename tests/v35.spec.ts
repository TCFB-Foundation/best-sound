import { expect, test, type Page } from "@playwright/test";

/** TC-BS-86 · BS-R59 · SC-BS-31 · UC-BS-27. Auth and database are mocked; the rule itself is checked by supabase/tests/admin_rls.sql (TC-BS-87). */
const EMAIL = "admin@example.com", PASSWORD = "correct horse battery";
const token = (method: string) => `h.${Buffer.from(JSON.stringify({ email: EMAIL, amr: [{ method }] })).toString("base64url")}.s`;
const ACCESS = token("otp"), BY_PASSWORD = token("password");
const LINK = `admin.html#access_token=${ACCESS}&refresh_token=r&expires_in=3600&token_type=bearer`;
const row = { id: "1", created_at: "2026-12-21T10:00:00Z", name: "Анна", phone: "+7 900 000-00-00", email: null, artist: "safina", city: "Казань", event_date: null, event_type: null, budget: null, comment: null, lang: "ru", status: "new", admin_note: null };

async function mock(page: Page, { login = 200, mail = { status: 200, json: {} as object }, change = { status: 200, json: {} as object }, ready = true } = {}) {
  const calls: { method: string; path: string; body: unknown }[] = [];
  await page.route(/supabase\.co\/(auth|rest)\//, async route => {
    const req = route.request(), url = new URL(req.url()), path = url.pathname + url.search;
    calls.push({ method: req.method(), path, body: req.postData() ? req.postDataJSON() : null });
    if (path.includes("grant_type=password")) {
      return route.fulfill(login === 200 ? { json: { access_token: BY_PASSWORD, refresh_token: "r", expires_in: 3600 } } : { status: login, json: { error_code: "invalid_credentials" } });
    }
    if (path.startsWith("/auth/v1/otp")) return route.fulfill(mail);
    if (path === "/auth/v1/user") return route.fulfill(change);
    if (path.includes("/rpc/is_admin")) return route.fulfill({ json: true });
    if (path.includes("/rpc/admin_password_ready")) return route.fulfill({ json: ready });
    if (path.includes("/rest/v1/requests")) return route.fulfill({ json: [row] });
    return route.fulfill({ json: {} });
  });
  return calls;
}

test("TC-BS-86 sign in with a password, stay signed in", async ({ page }) => {
  const calls = await mock(page);
  await page.goto("admin.html");
  await page.fill("#cabEmail", EMAIL);
  await page.fill("#cabPass", PASSWORD);
  await page.click('#cabLogin button[type="submit"]');
  await expect(page.locator("#cabTabs")).toBeVisible();
  expect(calls[0]).toEqual({ method: "POST", path: "/auth/v1/token?grant_type=password", body: { email: EMAIL, password: PASSWORD } });
  await expect(page.locator("#cabPassword")).toBeHidden();
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).not.toContain(PASSWORD);
  await page.goto("about:blank");
  await page.goto("admin.html");
  await expect(page.locator("#cabTabs")).toBeVisible();
  expect(calls.filter(c => c.path.includes("grant_type=password"))).toHaveLength(1);
});

for (const [status, text] of [[400, "не подходят"], [429, "Слишком много попыток"], [500, "База сейчас не отвечает"]] as const) {
  test(`TC-BS-86 refused sign-in explains itself (${status})`, async ({ page }) => {
    await mock(page, { login: status });
    await page.goto("admin.html");
    await page.fill("#cabEmail", EMAIL);
    await page.fill("#cabPass", "wrong");
    await page.click('#cabLogin button[type="submit"]');
    await expect(page.locator("#cabStatus")).toContainText(text);
    await expect(page.locator("#cabLogin")).toBeVisible();
    await expect(page.locator("#cabTabs")).toBeHidden();
  });
}

test("TC-BS-86 the e-mail link opens the password form, the password is switched on", async ({ page }) => {
  const calls = await mock(page);
  await page.goto(LINK);
  await expect(page.locator("#cabPassword")).toBeVisible();
  await expect(page.locator("#cabPassUser")).toHaveValue(EMAIL);
  await page.fill("#cabNewPass", "short");
  await page.locator('#cabPassword button[type="submit"]').click();
  expect(calls.some(c => c.method === "PUT")).toBe(false);
  await page.fill("#cabNewPass", "");
  await page.locator("#cabNewPass").pressSequentially(PASSWORD);
  await page.locator("#cabShowPass").check();
  await expect(page.locator("#cabNewPass")).toHaveAttribute("type", "text");
  await page.locator('#cabPassword button[type="submit"]').click();
  await expect(page.locator("#cabStatus")).toContainText("Пароль сохранён");
  await expect(page.locator("#cabPassword")).toBeHidden();
  await expect(page.locator("#cabNewPass")).toHaveValue("");
  const put = calls.findIndex(c => c.method === "PUT"), on = calls.findIndex(c => c.path.includes("admin_password_ready"));
  expect(calls[put]).toEqual({ method: "PUT", path: "/auth/v1/user", body: { password: PASSWORD } });
  expect(on).toBeGreaterThan(put);
});

test("TC-BS-86 a refused password is not switched on", async ({ page }) => {
  const calls = await mock(page, { change: { status: 422, json: { error_code: "weak_password" } } });
  await page.goto(LINK);
  await expect(page.locator("#cabPassUser")).toHaveValue(EMAIL);
  await page.click("#cabPassClose");
  await expect(page.locator("#cabHome")).toBeVisible();
  await expect(page.locator("#cabPassword")).toBeHidden();
  await page.click("#cabSetOpen");
  await page.click("#cabPassOpen");
  await page.fill("#cabNewPass", "aaaaaaaaaa");
  await page.locator('#cabPassword button[type="submit"]').click();
  await expect(page.locator("#cabPassResult")).toContainText("слишком простой");
  expect(calls.some(c => c.path.includes("admin_password_ready"))).toBe(false);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
});

/** TC-BS-88 · BS-R60 · SC-BS-32 · UC-BS-28 */
test("TC-BS-88 one link sends the e-mail for a first or a forgotten password", async ({ page }) => {
  const calls = await mock(page);
  await page.goto("admin.html");
  await page.fill("#cabEmail", EMAIL);
  await page.getByRole("button", { name: "Нет пароля или забыли его?" }).click();
  await expect(page.locator("#cabLogin")).toBeHidden();
  await expect(page.locator("#cabMailTo")).toHaveValue(EMAIL);
  await page.click('#cabMail button[type="submit"]');
  await expect(page.locator("#cabStatus")).toContainText("письмо уже отправлено");
  expect(calls.at(-1)).toMatchObject({ method: "POST", body: { email: EMAIL, create_user: false } });
  expect(decodeURIComponent(calls.at(-1)!.path)).toMatch(/^\/auth\/v1\/otp\?redirect_to=.*\/admin\.html$/);
  await page.click("#cabMailBack");
  await expect(page.locator("#cabLogin")).toBeVisible();
  await expect(page.locator("#cabMail")).toBeHidden();
});

test("TC-BS-88 an address the mail service refuses is explained", async ({ page }) => {
  await mock(page, { mail: { status: 400, json: { error_code: "email_address_not_authorized" } } });
  await page.goto("admin.html");
  await page.click("#cabForgot");
  await page.fill("#cabMailTo", "second@example.com");
  await page.click('#cabMail button[type="submit"]');
  await expect(page.locator("#cabStatus")).toContainText("не может отправлять письма");
});

async function signIn(page: Page) {
  await page.goto("admin.html");
  await page.fill("#cabEmail", EMAIL);
  await page.fill("#cabPass", PASSWORD);
  await page.click('#cabLogin button[type="submit"]');
  await expect(page.locator("#cabTabs")).toBeVisible();
  await page.click("#cabSetOpen");
  await page.click("#cabPassOpen");
  await expect(page.locator("#cabPassTitle")).toHaveText("Сменить пароль");
}

test("TC-BS-88 changing the password asks for the current one first", async ({ page }) => {
  const calls = await mock(page);
  await signIn(page);
  await page.fill("#cabNewPass", "another long password");
  await page.locator('#cabPassword button[type="submit"]').click();
  expect(calls.some(c => c.method === "PUT"), "the current password is required").toBe(false);
  await page.fill("#cabOldPass", PASSWORD);
  await page.locator('#cabPassword button[type="submit"]').click();
  await expect(page.locator("#cabStatus")).toContainText("Пароль сохранён");
  const put = calls.findIndex(c => c.method === "PUT");
  expect(calls[put]!.body).toEqual({ password: "another long password" });
  expect(calls[put - 1]).toEqual({ method: "POST", path: "/auth/v1/token?grant_type=password", body: { email: EMAIL, password: PASSWORD } });
});

test("TC-BS-88 a wrong current password changes nothing", async ({ page }) => {
  const calls = await mock(page);
  await signIn(page);
  await page.route(/grant_type=password/, route => route.fulfill({ status: 400, json: { error_code: "invalid_credentials" } }));
  await page.fill("#cabOldPass", "wrong");
  await page.fill("#cabNewPass", "another long password");
  await page.locator('#cabPassword button[type="submit"]').click();
  await expect(page.locator("#cabPassResult")).toContainText("Текущий пароль не подходит");
  expect(calls.some(c => c.method === "PUT")).toBe(false);
  await expect(page.locator("#cabTabs")).toBeVisible(); // still signed in
});
