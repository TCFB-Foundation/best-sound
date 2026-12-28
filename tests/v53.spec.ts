import { existsSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { letter, load, SITE } from "./request-function";
import { stubTurnstile } from "./turnstile";

const ID = "0b7c2d1e-1111-4222-8333-444455556666";
const ROW = { name: "Анна Петрова", phone: "+79991234567", email: "anna@example.com", artist: "safina", city: "Казань", event_date: "2027-05-12", event_type: "Фестиваль", comment: "Позвоните вечером", consent: true, lang: "ru" };
const ORGANISERS = ["one@example.com", "two@example.com", "three@example.com"];
const PRIVATE = /Анна|7999|anna@|вечером/;
const once = ({}, info: { project: { name: string } }) => test.skip(info.project.name !== "desktop", "no page here, once is enough");

const mail = (over: (url: string) => Response | undefined = () => undefined, secrets: Record<string, string> = { BREVO_API_KEY: "k" }) => load({
  secrets,
  insert: () => Response.json([{ id: ID }], { status: 201 }),
  answer: url => over(url) ?? (url.includes("requests?select=id&") ? Response.json([{ id: ID }])
    : url.includes("/admins") ? Response.json(ORGANISERS.map(email => ({ email })))
    : url.includes("/artists") ? Response.json([])
    : url.endsWith("/senders") ? Response.json({ senders: [{ name: "Old", email: "old@example.com", active: false }, { name: "Best", email: "from@example.com", active: true }] })
    : url.endsWith("/smtp/email") ? Response.json({ messageIds: ["1"] }, { status: 201 }) : undefined)
});
const letters = (fn: ReturnType<typeof load>) => fn.calls.filter(c => c.url.endsWith("/smtp/email"));

/** TC-BS-60 · BS-R43, BS-R93 · SC-BS-58 · UC-BS-21 */
test.describe("TC-BS-60 every organiser gets a letter about a request", () => {
  test.beforeEach(once);

  test("one letter each, without the visitor's name and contacts", async () => {
    const fn = mail();
    expect((await fn.post({ row: ROW, token: "t" })).status).toBe(201);
    await fn.done();
    expect(letters(fn)).toHaveLength(1);
    const { body, headers } = letters(fn)[0]!;
    expect(headers["api-key"]).toBe("k");
    expect(body.sender.email).toBe("from@example.com");
    expect(body.messageVersions).toEqual(ORGANISERS.map(email => ({ to: [{ email }] })));
    expect(body.subject).toBe("Новая заявка: Казань, 12 мая 2027 г.");
    expect(body.htmlContent).toContain(`${SITE}/best-sound/admin.html?request=${ID}`);
    expect(JSON.stringify(body)).not.toMatch(PRIVATE);
    expect(fn.log).toEqual([]);
  });

  test("a failure of the mail never loses the request", async () => {
    const down = () => Response.json({ code: "unauthorized", message: "one@example.com" }, { status: 401 });
    const cases: [ReturnType<typeof load>, RegExp, number][] = [
      [mail(undefined, {}), /BREVO_API_KEY is not set/, 0],
      [mail(url => url.endsWith("/senders") ? down() : undefined), /senders 401/, 0],
      [mail(url => url.endsWith("/smtp/email") ? down() : undefined), /401.*unauthorized/, 1],
      [mail(url => { if (url.includes("/admins")) throw new Error("connect"); return undefined; }), /connect/, 0],
      [mail(url => url.includes("requests?select=id&") ? Response.json(Array(51).fill({ id: ID })) : undefined), /day limit/, 0]
    ];
    for (const [fn, words, count] of cases) {
      expect((await fn.post({ row: ROW, token: "t" })).status).toBe(201);
      await fn.done();
      expect(fn.log.join()).toMatch(words);
      expect(fn.log.join()).not.toMatch(/Анна|7999|@/);
      expect(letters(fn)).toHaveLength(count);
    }
  });

  test("a refused request sends nothing", async () => {
    const fn = load({ secrets: { BREVO_API_KEY: "k" }, insert: () => Response.json({ message: "rate_limit" }, { status: 400 }) });
    await fn.post({ row: ROW, token: "t" });
    await fn.done();
    expect(letters(fn)).toEqual([]);
  });
});

/** TC-BS-143 · BS-R93 · SC-BS-58 */
test("TC-BS-143 the letter is beautiful, clear and safe", async ({ page }) => {
  await page.route(/github\.io/, route => route.fulfill({ path: "public/assets/mail/request.jpg" }));
  const full = letter({ id: ID, ...ROW, city: '<img src=x onerror="alert(1)">\nBcc: x', event_type: "Щ".repeat(40) }, "Новый артист");
  expect(full.subject).not.toMatch(/\n/);
  expect(full.html).not.toMatch(/<script|<img src=x/i);
  await page.setContent(full.html);
  await expect(page.locator("h1")).toHaveText(/Новая заявка на.концерт/);
  await expect(page.locator("body")).toContainText("Новый артист");
  await expect(page.locator("body")).toContainText("<img src=x");
  await expect(page.getByRole("img")).toHaveCount(1);
  const button = page.getByRole("link", { name: "Открыть заявку" });
  await expect(button).toHaveAttribute("href", `${SITE}/best-sound/admin.html?request=${ID}`);
  expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  expect(existsSync("dist/assets/mail/request.jpg")).toBe(true);
  const empty = letter({ id: ID });
  expect(empty.subject).toBe("Новая заявка");
  for (const words of ["Пока не выбран", "Не указан", "Не указана", "Нет"]) expect(empty.text).toContain(words);
});

/** TC-BS-144 · BS-R93 · SC-BS-58 */
async function cabinet(page: Page, id: string, signedIn = true) {
  await stubTurnstile(page);
  const row = { id: ID, created_at: "2026-12-28T10:00:00Z", budget: null, status: "new", admin_note: null, ...ROW };
  await page.route(/supabase\.co\//, route => {
    const url = route.request().url();
    return route.fulfill({ json: url.includes("/token") ? { access_token: "a", refresh_token: "r", expires_in: 3600 } : url.includes("is_admin") ? true : url.includes("/requests") ? [row] : [], headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } });
  });
  if (signedIn) await page.addInitScript(() => localStorage.setItem("bs-admin", JSON.stringify({ access: "a", refresh: "r", expires: Date.now() + 3e6 })));
  await page.goto(`admin.html?request=${id}`);
}
test("TC-BS-144 the letter opens its request, after the password too", async ({ page }) => {
  await cabinet(page, ID, false);
  await page.fill("#cabEmail", "one@example.com");
  await page.fill("#cabPass", "long-password");
  await page.locator("#cabLogin [type=submit]").click();
  await expect(page.locator("#cabOne")).toContainText("Анна Петрова");
  expect(page.url()).not.toContain("request=");
});
test("TC-BS-144 a deleted request leads to the list", async ({ page }) => {
  await cabinet(page, "11111111-1111-4111-8111-111111111111");
  await expect(page.locator("#cabStatus")).toContainText("Этой заявки уже нет");
  await expect(page.locator("#cabList")).toContainText("Анна Петрова");
});

/** TC-BS-146 · BS-R94 · SC-BS-59 · UC-BS-41 */
test("TC-BS-146 the weekly check uses the mail key and sends nothing", async ({}, info) => {
  once({}, info);
  const due = (answer: Response, over: (url: string) => Response | undefined = () => undefined, secrets?: Record<string, string>) =>
    mail(url => over(url) ?? (url.endsWith("/rpc/mail_check_due") ? answer : undefined), secrets);
  const cases: [ReturnType<typeof load>, number, RegExp][] = [
    [due(Response.json(true)), 1, /^$/],
    [due(Response.json(false)), 0, /^$/],
    [due(Response.json(true), undefined, {}), 0, /BREVO_API_KEY is not set/],
    [due(Response.json({}, { status: 404 })), 0, /database.*404/],
    [due(Response.json(true), url => url.endsWith("/senders") ? Response.json({}, { status: 401 }) : undefined), 1, /401/]
  ];
  for (const [fn, asked, words] of cases) {
    const res = await fn.post({ check: true, row: ROW });
    expect([res.status, await res.json()]).toEqual([200, { message: "ok" }]);
    await fn.done();
    expect(fn.calls.filter(c => c.url.includes("brevo.com")).map(c => c.url)).toEqual(Array(asked).fill("https://api.brevo.com/v3/senders"));
    expect(fn.calls.filter(c => /\/requests|siteverify/.test(c.url))).toEqual([]);
    expect(fn.log.join()).toMatch(words);
  }
});
