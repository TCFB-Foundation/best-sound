import { expect, test, type Page } from "@playwright/test";

/** TC-BS-89 · BS-R61 · SC-BS-33 · UC-BS-29. The database is mocked; its own rules are checked by supabase/tests/admin_people.sql (TC-BS-90). */
const owner = { email: "owner@example.com", owner: true, me: true, last_sign_in: "2026-12-22T03:00:00Z" };
const second = { email: "second@example.com", owner: false, me: false, last_sign_in: null };

async function open(page: Page, people: object[], answers: Record<string, string> = {}) {
  const calls: { name: string; body: unknown }[] = [];
  await page.route(/supabase\.co\/(auth|rest)\//, async route => {
    const name = new URL(route.request().url()).pathname.split("/").at(-1)!;
    const body = route.request().postData() ? route.request().postDataJSON() : null;
    calls.push({ name, body });
    if (name === "is_admin") return route.fulfill({ json: true });
    if (name === "admin_list") return route.fulfill({ json: people });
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
  await expect(page.locator(".admin-person").nth(0)).toContainText(/owner@example\.com.*это вы · последний вход 22 декабря 2026/);
  await expect(page.locator(".admin-person").nth(1)).toContainText("ещё не входил");
  await expect(page.locator(".admin-person").nth(0).locator("button")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
  await page.click('#cabTabs [data-tab="home"]');
  await expect(page.locator("#cabSettings")).toBeHidden();
});

test("TC-BS-89 add an administrator", async ({ page }) => {
  const calls = await open(page, [owner]);
  await page.fill("#cabInviteEmail", "new@example.com");
  await page.click('#cabInvite button[type="submit"]');
  await expect(page.locator("#cabPeopleResult")).toContainText("Нет пароля или забыли его?");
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
