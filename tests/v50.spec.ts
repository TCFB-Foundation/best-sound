import { expect, test, type Page } from "@playwright/test";
import { TURNSTILE_HOST } from "./turnstile";

/** TC-BS-135 · BS-R87 · SC-BS-52 · UC-BS-39: every password and every letter goes with a fresh answer of the robot check. */
const EMAIL = "admin@example.com", PASSWORD = "correct horse battery";
const ACCESS = `h.${Buffer.from(JSON.stringify({ email: EMAIL, amr: [{ method: "password" }] })).toString("base64url")}.s`;
const session = { access_token: ACCESS, refresh_token: "r", expires_in: 3600 };
/** Like the real one: the answer comes a little later, and each answer is new. */
const STUB = `let n = 0, o; window.turnstile = { render: (box, options) => { o = options; return "w"; }, reset() {}, execute() { setTimeout(() => o.callback("proof-" + ++n), 30); } };`;

async function mock(page: Page, login: { status?: number; json: object } = { json: session }) {
  const calls: { path: string; proof?: string }[] = [], scripts: string[] = [];
  await page.route(`**/${TURNSTILE_HOST}/**`, route => { scripts.push(route.request().url()); return route.fulfill({ contentType: "application/javascript", body: STUB }); });
  await page.route(/supabase\.co\/(auth|rest)\//, route => {
    const url = new URL(route.request().url()), path = url.pathname + url.search;
    const body = (route.request().postData() ? route.request().postDataJSON() : {}) as { gotrue_meta_security?: { captcha_token: string } };
    if (path.startsWith("/auth/v1/")) calls.push({ path, proof: body.gotrue_meta_security?.captcha_token });
    if (path.includes("grant_type=password")) return route.fulfill(login);
    if (path.includes("/rpc/is_admin") || path.includes("/rpc/admin_password_ready")) return route.fulfill({ json: true });
    if (path.includes("/rpc/admin_add")) return route.fulfill({ json: "ok" });
    return route.fulfill({ json: path.startsWith("/auth/") ? {} : [] });
  });
  return { calls, scripts };
}

async function signIn(page: Page) {
  await page.goto("admin.html");
  await page.fill("#cabEmail", EMAIL);
  await page.fill("#cabPass", PASSWORD);
  await page.click('#cabLogin button[type="submit"]');
}

test("TC-BS-135 the sign-in, the invitation and the current password carry their own proof", async ({ page }) => {
  const { calls } = await mock(page);
  await signIn(page);
  await expect(page.locator("#cabTabs")).toBeVisible();
  await page.click("#cabSetOpen");
  await page.fill("#cabInviteEmail", "new@example.com");
  await page.click('#cabInvite button[type="submit"]');
  await expect(page.locator("#cabPeopleResult")).toContainText("Письмо со входом отправлено");
  await page.click("#cabPassOpen");
  await page.fill("#cabOldPass", PASSWORD);
  await page.fill("#cabNewPass", "another long password");
  await page.locator('#cabPassword button[type="submit"]').click();
  await expect(page.locator("#cabStatus")).toContainText("Пароль сохранён");
  expect(calls.filter(c => /password|otp/.test(c.path)).map(c => c.proof)).toEqual(["proof-1", "proof-2", "proof-3"]);
});

test("TC-BS-135 a forgotten password: the letter carries the proof", async ({ page }) => {
  const { calls } = await mock(page);
  await page.goto("admin.html");
  await page.click("#cabForgot");
  await page.fill("#cabMailTo", EMAIL);
  await page.click('#cabMail button[type="submit"]');
  await expect(page.locator("#cabStatus")).toContainText("письмо уже отправлено");
  expect(calls.map(c => c.proof)).toEqual(["proof-1"]);
});

test("TC-BS-135 a refused check explains itself", async ({ page }) => {
  await mock(page, { status: 400, json: { error_code: "captcha_failed" } });
  await signIn(page);
  await expect(page.locator("#cabStatus")).toContainText("Проверка «вы не робот» не прошла");
  await expect(page.locator("#cabLogin")).toBeVisible();
});

test("TC-BS-135 one who is already inside never loads the check", async ({ page }) => {
  const { scripts } = await mock(page);
  await page.addInitScript(s => localStorage.setItem("bs-admin", s), JSON.stringify({ access: ACCESS, refresh: "r", expires: Date.now() + 3_600_000 }));
  await page.goto("admin.html");
  await expect(page.locator("#cabTabs")).toBeVisible();
  expect(scripts).toEqual([]);
});

test("TC-BS-135 when a tap is needed, the request stands in the middle and goes away afterwards", async ({ page }) => {
  await mock(page);
  await page.route(`**/${TURNSTILE_HOST}/**`, route => route.fulfill({ contentType: "application/javascript", body:
    `let o; window.turnstile = { render(box, options) { o = options; box.innerHTML = '<button type="button" style="width:300px;height:65px">tap</button>'; box.firstChild.onclick = () => o.callback("proof"); return "w"; }, reset() {}, execute() { setTimeout(() => o["before-interactive-callback"](), 30); } };` }));
  await page.setViewportSize({ width: 320, height: 640 });
  await signIn(page);
  await expect(page.locator("#cabHumanText")).toBeVisible();
  await expect(page.locator("#cabHuman")).toBeInViewport({ ratio: 1 });
  await page.locator("#cabHuman button").click();
  await expect(page.locator("#cabTabs")).toBeVisible();
  await expect(page.locator("#cabHumanText")).toBeHidden();
});
