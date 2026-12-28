import { expect, test, type Page } from "@playwright/test";

/** TC-BS-89 · BS-R61 · SC-BS-33 · UC-BS-29. The database is mocked; its own rules are checked by supabase/tests/admin_people.sql (TC-BS-90). */
const owner = { email: "owner@example.com", owner: true, me: true, last_sign_in: "2026-12-22T03:00:00Z" };
const second = { email: "second@example.com", owner: false, me: false, last_sign_in: null };

async function open(page: Page, people: object[], answers: Record<string, string> = {}) {
  await page.clock.setFixedTime(new Date("2026-12-28T12:00:00Z"));
  const calls: { name: string; body: unknown }[] = [];
  await page.route(/supabase\.co\/(auth|rest)\//, async route => {
    const name = new URL(route.request().url()).pathname.split("/").at(-1)!;
    const body = route.request().postData() ? route.request().postDataJSON() : null;
    calls.push({ name, body });
    if (name === "is_admin") return route.fulfill({ json: true });
    if (name === "admin_list") return route.fulfill({ json: people });
    if (name === "otp") return route.fulfill(answers.mail ? { status: 429, json: { error_code: answers.mail } } : { json: {} });
    if (name === "admin_add") {
      const answer = answers.add ?? "ok";
      if (answer === "ok") people.push({ ...second, email: body.new_email });
      return route.fulfill({ json: answer });
    }
    if (name === "admin_remove") {
      const answer = answers.remove ?? "ok";
      if (answer === "ok") people.splice(people.findIndex(p => (p as typeof second).email === body.old_email), 1);
      return route.fulfill({ json: answer });
    }
    return route.fulfill({ json: [] });
  });
  await page.addInitScript(() => localStorage.setItem("bs-admin", JSON.stringify({ access: "a", refresh: "r", expires: Date.now() + 3e6 })));
  await page.goto("admin.html");
  await page.click("#cabSetOpen");
  await expect(page.locator(".admin-person")).toHaveCount(people.length);
  return calls;
}

test("TC-BS-89 the list shows e-mails and the last sign-in", async ({ page }) => {
  await open(page, [owner, second]);
  await expect(page.locator(".admin-person").nth(0)).toContainText(/owner@example\.com.*Это вы Владелец Последний вход: 22 декабря/);
  await expect(page.locator(".admin-person").nth(1)).toContainText("Ещё не входил");
  await expect(page.locator(".admin-person").nth(0).locator("button")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
  await page.click('#cabTabs [data-tab="home"]');
  await expect(page.locator("#cabSettings")).toBeHidden();
});

test("TC-BS-89 add an administrator", async ({ page }) => {
  const calls = await open(page, [owner]);
  await page.fill("#cabInviteEmail", "new@example.com");
  await page.click('#cabInvite button[type="submit"]');
  await expect(page.locator("#cabPeopleResult")).toHaveText("Доступ открыт. Письмо со входом отправлено на new@example.com.");
  await expect(page.locator(".admin-person")).toHaveCount(2);
  await expect(page.locator("#cabInviteEmail")).toHaveValue("");
  expect(calls.find(c => c.name === "admin_add")!.body).toEqual({ new_email: "new@example.com" });
});

test("TC-BS-89 removing asks first", async ({ page }) => {
  const calls = await open(page, [owner, second]);
  const row = page.locator(".admin-person").nth(1);
  await row.getByRole("button", { name: "Удалить second@example.com" }).click();
  await row.getByRole("button", { name: "Отмена" }).click();
  expect(calls.some(c => c.name === "admin_remove")).toBe(false);
  await row.getByRole("button", { name: "Удалить second@example.com" }).click();
  await row.getByRole("button", { name: "Да, удалить" }).click();
  await expect(page.locator(".admin-person")).toHaveCount(1);
  await expect(page.locator("#cabPeopleResult")).toHaveText("second@example.com: доступ закрыт.");
  expect(calls.find(c => c.name === "admin_remove")!.body).toEqual({ old_email: "second@example.com" });
});

test("TC-BS-89 a refusal is explained and changes nothing", async ({ page }) => {
  await open(page, [owner, second], { add: "exists", remove: "owner" });
  await page.fill("#cabInviteEmail", second.email);
  await page.click('#cabInvite button[type="submit"]');
  await expect(page.locator("#cabPeopleResult")).toHaveText("Эта почта уже в списке.");
  await expect(page.locator("#cabInviteEmail")).toHaveValue(second.email);
  await page.locator(".admin-person .admin-remove").click();
  await page.getByRole("button", { name: "Да, удалить" }).click();
  await expect(page.locator("#cabPeopleResult")).toHaveText("Владельца удалить нельзя.");
  await expect(page.locator(".admin-person")).toHaveCount(2);
});

/** TC-BS-121 · BS-R76 · SC-BS-44 · UC-BS-29: «access is open» is never said before it is. */
test("TC-BS-121 the letter goes only after the access is open", async ({ page }) => {
  const calls = await open(page, [owner]);
  await page.fill("#cabInviteEmail", " New@Example.com ");
  await page.click('#cabInvite button[type="submit"]');
  await expect(page.locator("#cabPeopleResult")).toContainText("Письмо со входом отправлено");
  const names = calls.map(c => c.name);
  expect(names.filter(n => n === "otp")).toHaveLength(1);
  expect(names.indexOf("otp")).toBeGreaterThan(names.indexOf("admin_add"));
  expect(calls.find(c => c.name === "otp")!.body).toEqual({ email: "new@example.com", create_user: true });
});

test("TC-BS-121 no access, no letter; a letter that failed can be sent again", async ({ page }) => {
  const answers: Record<string, string> = { add: "exists", mail: "over_email_send_rate_limit" };
  const calls = await open(page, [owner], answers), letters = () => calls.filter(c => c.name === "otp").length;
  await page.fill("#cabInviteEmail", "new@example.com");
  await page.click('#cabInvite button[type="submit"]');
  await expect(page.locator("#cabPeopleResult")).toHaveText("Эта почта уже в списке.");
  expect(letters()).toBe(0);
  answers.add = "ok";
  await page.click('#cabInvite button[type="submit"]');
  await expect(page.locator("#cabPeopleResult")).toContainText("Доступ открыт. Письмо не ушло.");
  answers.mail = "";
  await page.getByRole("button", { name: "Отправить письмо ещё раз на new@example.com" }).click();
  await expect(page.locator("#cabPeopleResult")).toHaveText("Письмо со входом отправлено на new@example.com.");
  expect(letters()).toBe(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});

test("TC-BS-121 a stranger who asks for a letter gets no account and learns nothing", async ({ page }) => {
  const said: string[] = [];
  for (const status of [200, 422]) {
    await page.unrouteAll();
    await page.route(/auth\/v1\/otp/, route => {
      expect(route.request().postDataJSON()).toEqual({ email: "x@example.com", create_user: false });
      return route.fulfill({ status, json: status === 200 ? {} : { error_code: "otp_disabled" } });
    });
    await page.goto("admin.html");
    await page.click("#cabForgot");
    await page.fill("#cabMailTo", "x@example.com");
    await page.click('#cabMail button[type="submit"]');
    await expect(page.locator("#cabStatus")).toContainText("Если этой почте открыт доступ");
    said.push(await page.locator("#cabStatus").innerText());
  }
  expect(said[0]).toBe(said[1]);
});
