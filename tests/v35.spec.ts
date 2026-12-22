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
  await page.fill("#adEmail", EMAIL);
  await page.fill("#adPass", PASSWORD);
  await page.click('#adLogin button[type="submit"]');
  await expect(page.locator(".admin-card")).toHaveCount(1);
  expect(calls[0]).toEqual({ method: "POST", path: "/auth/v1/token?grant_type=password", body: { email: EMAIL, password: PASSWORD } });
  await expect(page.locator("#adPassword")).toBeHidden();
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).not.toContain(PASSWORD);
  await page.goto("about:blank");
  await page.goto("admin.html");
  await expect(page.locator(".admin-card")).toHaveCount(1);
  expect(calls.filter(c => c.path.includes("grant_type=password"))).toHaveLength(1);
});

for (const [status, text] of [[400, "не подходят"], [429, "Слишком много попыток"], [500, "База сейчас не отвечает"]] as const) {
  test(`TC-BS-86 refused sign-in explains itself (${status})`, async ({ page }) => {
    await mock(page, { login: status });
    await page.goto("admin.html");
    await page.fill("#adEmail", EMAIL);
    await page.fill("#adPass", "wrong");
    await page.click('#adLogin button[type="submit"]');
    await expect(page.locator("#adStatus")).toContainText(text);
    await expect(page.locator("#adLogin")).toBeVisible();
    await expect(page.locator(".admin-card")).toHaveCount(0);
  });
}

test("TC-BS-86 the e-mail link opens the password form, the password is switched on", async ({ page }) => {
  const calls = await mock(page);
  await page.goto(LINK);
  await expect(page.locator("#adPassword")).toBeVisible();
  await expect(page.locator("#adPassUser")).toHaveValue(EMAIL);
  await page.fill("#adNewPass", "short");
  await page.locator('#adPassword button[type="submit"]').click();
  expect(calls.some(c => c.method === "PUT")).toBe(false);
  await page.fill("#adNewPass", "");
  await page.locator("#adNewPass").pressSequentially(PASSWORD);
  await page.locator("#adShowPass").check();
  await expect(page.locator("#adNewPass")).toHaveAttribute("type", "text");
  await page.locator('#adPassword button[type="submit"]').click();
  await expect(page.locator("#adStatus")).toContainText("Пароль сохранён");
  await expect(page.locator("#adPassword")).toBeHidden();
  await expect(page.locator("#adNewPass")).toHaveValue("");
  const put = calls.findIndex(c => c.method === "PUT"), on = calls.findIndex(c => c.path.includes("admin_password_ready"));
  expect(calls[put]).toEqual({ method: "PUT", path: "/auth/v1/user", body: { password: PASSWORD } });
  expect(on).toBeGreaterThan(put);
});

test("TC-BS-86 a refused password is not switched on", async ({ page }) => {
  const calls = await mock(page, { change: { status: 422, json: { error_code: "weak_password" } } });
  await page.goto(LINK);
  await expect(page.locator("#adLogout")).toBeInViewport({ ratio: 1 });
  await page.click("#adPassClose");
  await expect(page.locator("#adPassword")).toBeHidden();
  await page.click("#adSetOpen");
  await page.click("#adPassOpen");
  await page.fill("#adNewPass", "aaaaaaaaaaaa");
  await page.locator('#adPassword button[type="submit"]').click();
  await expect(page.locator("#adPassResult")).toContainText("слишком простой");
  expect(calls.some(c => c.path.includes("admin_password_ready"))).toBe(false);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
});

/** TC-BS-88 · BS-R60 · SC-BS-32 · UC-BS-28 */
for (const [button, title] of [["#adFirst", "Первый вход"], ["#adForgot", "Восстановить пароль"]] as const) {
  test(`TC-BS-88 «${title}» sends the e-mail link`, async ({ page }) => {
    const calls = await mock(page);
    await page.goto("admin.html");
    await page.fill("#adEmail", EMAIL);
    await page.click(button);
    await expect(page.locator("#adMailTitle")).toHaveText(title);
    await expect(page.locator("#adLogin")).toBeHidden();
    await expect(page.locator("#adMailTo")).toHaveValue(EMAIL);
    await page.click('#adMail button[type="submit"]');
    await expect(page.locator("#adStatus")).toContainText("Письмо отправлено");
    expect(calls.at(-1)).toMatchObject({ method: "POST", body: { email: EMAIL } });
    expect(decodeURIComponent(calls.at(-1)!.path)).toMatch(/^\/auth\/v1\/otp\?redirect_to=.*\/admin\.html$/);
    await page.click("#adMailBack");
    await expect(page.locator("#adLogin")).toBeVisible();
    await expect(page.locator("#adMail")).toBeHidden();
  });
}

test("TC-BS-88 an address the mail service refuses is explained", async ({ page }) => {
  await mock(page, { mail: { status: 400, json: { error_code: "email_address_not_authorized" } } });
  await page.goto("admin.html");
  await page.click("#adFirst");
  await page.fill("#adMailTo", "second@example.com");
  await page.click('#adMail button[type="submit"]');
  await expect(page.locator("#adStatus")).toContainText("не может отправлять письма");
});

async function signIn(page: Page) {
  await page.goto("admin.html");
  await page.fill("#adEmail", EMAIL);
  await page.fill("#adPass", PASSWORD);
  await page.click('#adLogin button[type="submit"]');
  await expect(page.locator(".admin-card")).toHaveCount(1);
  await page.click("#adSetOpen");
  await page.click("#adPassOpen");
  await expect(page.locator("#adPassTitle")).toHaveText("Сменить пароль");
}

test("TC-BS-88 changing the password asks for the current one first", async ({ page }) => {
  const calls = await mock(page);
  await signIn(page);
  await page.fill("#adNewPass", "another long password");
  await page.locator('#adPassword button[type="submit"]').click();
  expect(calls.some(c => c.method === "PUT"), "the current password is required").toBe(false);
  await page.fill("#adOldPass", PASSWORD);
  await page.locator('#adPassword button[type="submit"]').click();
  await expect(page.locator("#adStatus")).toContainText("Пароль сохранён");
  const put = calls.findIndex(c => c.method === "PUT");
  expect(calls[put]!.body).toEqual({ password: "another long password" });
  expect(calls[put - 1]).toEqual({ method: "POST", path: "/auth/v1/token?grant_type=password", body: { email: EMAIL, password: PASSWORD } });
});

test("TC-BS-88 a wrong current password changes nothing", async ({ page }) => {
  const calls = await mock(page);
  await signIn(page);
  await page.route(/grant_type=password/, route => route.fulfill({ status: 400, json: { error_code: "invalid_credentials" } }));
  await page.fill("#adOldPass", "wrong");
  await page.fill("#adNewPass", "another long password");
  await page.locator('#adPassword button[type="submit"]').click();
  await expect(page.locator("#adPassResult")).toContainText("Текущий пароль не подходит");
  expect(calls.some(c => c.method === "PUT")).toBe(false);
  await expect(page.locator(".admin-card")).toHaveCount(1);
});
