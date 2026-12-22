import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { stubTurnstile, TURNSTILE_HOST } from "./turnstile";

type Call = { url: string; body: Record<string, unknown>; headers: Record<string, string> };
type Setup = { human?: boolean; insert?: () => Response };
const SITE = "https://tcfb-foundation.github.io";
const ts = await import("typescript");

/** Runs the real function code with a fake Deno, Cloudflare and database. */
function load({ human = true, insert = () => new Response(null, { status: 201 }) }: Setup = {}) {
  const calls: Call[] = [], log: string[] = [];
  let handler!: (req: Request) => Promise<Response>;
  const Deno = { env: { get: (name: string) => ({ TURNSTILE_SECRET: "s", SUPABASE_URL: "https://db.test", SUPABASE_SERVICE_ROLE_KEY: "service" })[name] }, serve: (h: typeof handler) => { handler = h; } };
  const fakeFetch = async (url: string, init: RequestInit) => {
    calls.push({ url, body: JSON.parse(String(init.body)), headers: init.headers as Record<string, string> });
    return url.includes("siteverify") ? Response.json({ success: human, "error-codes": human ? [] : ["invalid-input-response"] }) : insert();
  };
  const write = (...parts: unknown[]) => { log.push(parts.map(p => JSON.stringify(p)).join(" ")); };
  const source = readFileSync("supabase/functions/verify-request/index.ts", "utf8");
  const code = ts.default.transpileModule(source, { compilerOptions: { target: ts.default.ScriptTarget.ES2022 } }).outputText;
  new Function("Deno", "fetch", "console", code)(Deno, fakeFetch, { warn: write, error: write, log: write });
  const post = (body: unknown) => handler(new Request("https://fn.test", { method: "POST", headers: { origin: SITE, "x-forwarded-for": "6.6.6.6, 1.2.3.4" }, body: JSON.stringify(body) }));
  return { calls, log, post, options: () => handler(new Request("https://fn.test", { method: "OPTIONS", headers: { origin: SITE } })) };
}
const row = { name: "Анна Петрова", phone: "+79991234567", consent: true, lang: "ru" };

/** TC-BS-82 · BS-R56 · UC-BS-17 */
test.describe("TC-BS-82 the request function works from a browser", () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== "desktop", "no page here, once is enough"));

  test("answers the preflight question", async () => {
    const res = await load().options();
    expect(res.status).toBe(204);
    expect(res.headers.get("access-control-allow-origin")).toBe(SITE);
    // the headers that src/scripts/request.ts sends
    for (const name of ["authorization", "apikey", "content-type"]) expect(res.headers.get("access-control-allow-headers")).toContain(name);
    expect(res.headers.get("access-control-allow-methods")).toContain("POST");
  });

  test("saves only the form fields", async () => {
    const fn = load();
    const res = await fn.post({ row: { ...row, status: "closed", admin_note: "x" }, token: "t" });
    expect(res.status).toBe(201);
    expect(res.headers.get("access-control-allow-origin")).toBe(SITE);
    expect(fn.calls.at(-1)).toMatchObject({ url: "https://db.test/rest/v1/requests", headers: { apikey: "service", "x-forwarded-for": "1.2.3.4" } }); // BS-R77: not the address the visitor made up
    expect(fn.calls.at(-1)!.body).toEqual(row);
  });

  test("every failure is readable for the page and keeps the visitor out of the log", async () => {
    const failing = (code: string, message: string, status: number) => () => Response.json({ code, message, details: "Failing row contains (Анна Петрова, +79991234567)" }, { status });
    const cases: [Setup, unknown, number, string][] = [
      [{}, { row }, 403, "turnstile_failed"],
      [{ human: false }, { row, token: "t" }, 403, "turnstile_failed"],
      [{ insert: failing("P0001", "rate_limit", 400) }, { row, token: "t" }, 400, "rate_limit"],
      [{ insert: failing("23514", "violates check constraint", 400) }, { row, token: "t" }, 400, "insert_failed"],
      [{ insert: () => { throw new Error("connect"); } }, { row, token: "t" }, 502, "upstream_failed"]
    ];
    for (const [setup, body, status, message] of cases) {
      const fn = load(setup);
      const res = await fn.post(body);
      expect(res.status, message).toBe(status);
      expect(res.headers.get("access-control-allow-origin"), message).toBe(SITE);
      expect(await res.json()).toEqual({ message });
      expect(fn.log.join()).not.toMatch(/Анна|7999/);
    }
  });
});

/** TC-BS-83 · BS-R56 · UC-BS-17: a Turnstile token works once. */
test("TC-BS-83 the second try gets a new token", async ({ page }) => {
  await page.route(`**/${TURNSTILE_HOST}/**`, route => route.fulfill({ contentType: "application/javascript", body: `
    let n = 1; const i = document.createElement("input"); i.type = "hidden"; i.name = "cf-turnstile-response"; i.value = "token-1";
    document.querySelector(".cf-turnstile").append(i); window.turnstile = { reset() { i.value = "token-" + ++n; } };` }));
  const tokens: string[] = [];
  await page.route("**/functions/v1/verify-request", route => {
    tokens.push(route.request().postDataJSON().token);
    return route.fulfill(tokens.length === 1 ? { status: 502, json: { message: "upstream_failed" } } : { status: 201, json: { message: "ok" } });
  });
  await page.goto("./");
  await page.fill("#rfName", "Тест");
  await page.fill("#rfPhone", "123");
  await page.locator("#requestForm .consent input").check();
  await page.locator("#rfSend").click();
  await expect(page.locator('[data-err="contact"]')).toHaveText("Проверьте номер телефона");
  expect(tokens).toEqual([]);
  await page.fill("#rfPhone", "+7 999 123-45-67");
  await page.locator("#rfSend").click();
  await expect(page.locator("#rfStatus.is-err")).toBeVisible();
  await page.locator("#rfSend").click();
  await expect(page.locator("#rfStatus.is-ok")).toBeVisible();
  expect(tokens).toEqual(["token-1", "token-2"]);
});

/** TC-BS-84 · BS-R57 · SC-BS-30 · UC-BS-26 */
for (const [path, name] of [["./", "Смотреть концерт"], ["lang-en.html", "Watch a concert"], ["lang-it.html", "Guarda un concerto"]] as const) {
  test(`TC-BS-84 watch a concert from the first screen on ${path}`, async ({ page }) => {
    const asked: string[] = [];
    page.on("request", r => { if (r.url().endsWith("yerevan.mp4")) asked.push(r.url()); });
    await stubTurnstile(page);
    // the test browser has no H.264: remember what the page asks the player to do
    await page.addInitScript(() => {
      const log: string[] = [];
      Object.assign(window, { player: log });
      HTMLMediaElement.prototype.play = function () { log.push(`play ${this.id} ${this.muted ? "muted" : "sound"}`); return Promise.resolve(); };
      HTMLMediaElement.prototype.pause = function () { log.push(`pause ${this.id}`); };
    });
    const player = () => page.evaluate(() => (window as unknown as { player: string[] }).player);
    await page.goto(path);
    const open = page.locator("#heroWatch"), dialog = page.locator("#concertDialog");
    await expect(open).toHaveText(name);
    expect(asked).toEqual([]);
    await open.click();
    await expect(dialog).toBeVisible();
    expect(await player()).toContain("play concertVideo sound");
    await expect(page.locator("#concertRequest")).toBeInViewport({ ratio: 1 });
    await page.locator("#concertClose").click();
    await expect(dialog).toBeHidden();
    await expect.poll(async () => (await player()).at(-1)).toBe("pause concertVideo");
    await expect(open).toBeFocused();
    await open.click();
    await page.locator("#concertRequest").click();
    await expect(dialog).toBeHidden();
    await expect(page.locator("#requestTitle")).toBeInViewport();
    await expect(page.locator("#rfArtist")).toHaveValue("safina");
  });
}

/** TC-BS-85 · BS-R58 */
test("TC-BS-85 list arrows line up with the calendar icon", async ({ page }) => {
  await stubTurnstile(page);
  await page.goto("./");
  const right = await page.locator("#rfDate").evaluate(el => getComputedStyle(el).paddingRight);
  for (const id of ["#rfArtist", "#rfType"]) {
    const list = page.locator(id);
    expect(await list.evaluate(el => getComputedStyle(el).appearance)).toBe("none");
    expect(await list.evaluate(el => getComputedStyle(el).backgroundPosition)).toContain(`100% - ${right}`);
    expect(await list.evaluate(el => (el as HTMLSelectElement).selectedOptions[0]!.text)).not.toBe("");
  }
});
