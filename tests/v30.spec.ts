import { expect, test, type Page } from "@playwright/test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { stubTurnstile } from "./turnstile";

/** TC-BS-52…54, 56, 62, 63 · BS-R37…R39, BS-NF10, BS-NF11 · UC-BS-17. The database is mocked: tests never create real requests. */
const DB = "**/functions/v1/verify-request";
const pages = ["./", "lang-en.html", "lang-it.html"] as const;

async function fill(page: Page, over: Record<string, string> = {}) {
  const v: Record<string, string> = { name: "Тест Тестов", email: "t@example.com", ...over };
  await page.fill('[name="name"]', v.name);
  if (v.email) await page.fill('[name="email"]', v.email);
  if (v.phone) await page.fill('[name="phone"]', v.phone);
}

test.describe("request form", () => {
  for (const path of pages) {
    test(`TC-BS-52 sends a request on ${path}`, async ({ page }) => {
      const sent: Record<string, unknown>[] = [];
      await stubTurnstile(page);
      await page.route(DB, async route => { sent.push(route.request().postDataJSON().row); await route.fulfill({ status: 201, body: "" }); });
      await page.goto(path);
      await fill(page);
      await page.locator("#requestForm .consent input").check();
      await page.locator("#rfSend").click();
      await expect(page.locator("#rfStatus.is-ok")).toBeVisible();
      expect(sent).toHaveLength(1);
      expect(sent[0]).toMatchObject({ name: "Тест Тестов", email: "t@example.com", consent: true, consent_version: "2026-12-28", phone: null });
      expect(sent[0].lang).toBe(path === "./" ? "ru" : path.includes("en") ? "en" : "it");
    });
  }

  test("TC-BS-53 validation messages, nothing sent", async ({ page }) => {
    let calls = 0;
    await stubTurnstile(page);
    await page.route(DB, async route => { calls++; await route.fulfill({ status: 201, body: "" }); });
    await page.goto("./");
    const consent = page.locator("#requestForm .consent input");
    await consent.check();
    await page.locator("#rfSend").click();
    await expect(page.locator('[data-err="name"]')).not.toBeEmpty();
    await expect(page.locator('[data-err="contact"]')).not.toBeEmpty();
    await fill(page, { email: "not-an-email" });
    await page.locator("#rfSend").click();
    await expect(page.locator('[data-err="name"]')).toBeEmpty();
    await expect(page.locator('[data-err="contact"]')).not.toBeEmpty();
    expect(calls).toBe(0);
  });

  test("TC-BS-54 no consent, no request, policy link nearby", async ({ page }) => {
    let calls = 0;
    await stubTurnstile(page);
    await page.route(DB, async route => { calls++; await route.fulfill({ status: 201, body: "" }); });
    await page.goto("./");
    await fill(page);
    await page.locator("#rfSend").click();
    await expect(page.locator('[data-err="consent"]')).not.toBeEmpty();
    expect(calls).toBe(0);
    await expect(page.locator("#requestForm .consent a").first()).toHaveAttribute("href", /consent\.html$/);
    await expect(page.locator("#requestForm .consent a").last()).toHaveAttribute("href", /privacy\.html$/);
    await expect(page.locator("#requestForm .consent input")).not.toBeChecked();
  });

  test("TC-BS-56 hidden trap gets a fake success and sends nothing", async ({ page }) => {
    let calls = 0;
    await stubTurnstile(page);
    await page.route(DB, async route => { calls++; await route.fulfill({ status: 201, body: "" }); });
    await page.goto("./");
    await fill(page);
    await page.locator("#requestForm .consent input").check();
    await page.locator('[name="website"]').fill("http://spam.example", { force: true });
    await page.locator("#rfSend").click();
    await expect(page.locator("#rfStatus.is-ok")).toBeVisible();
    expect(calls).toBe(0);
  });

  test("TC-BS-56 rate limit message", async ({ page }) => {
    await stubTurnstile(page);
    await page.route(DB, route => route.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ message: "rate_limit" }) }));
    await page.goto("./");
    await fill(page);
    await page.locator("#requestForm .consent input").check();
    await page.locator("#rfSend").click();
    await expect(page.locator("#rfStatus.is-err")).toContainText("Слишком много");
  });

  test("TC-BS-56b no token: nothing is sent, check message shows", async ({ page }) => {
    let calls = 0;
    await page.route("**/challenges.cloudflare.com/**", route => route.fulfill({ status: 200, contentType: "application/javascript", body: "" }));
    await page.route(DB, async route => { calls++; await route.fulfill({ status: 201, body: "" }); });
    await page.goto("./");
    await fill(page);
    await page.locator("#requestForm .consent input").check();
    await page.locator("#rfSend").click();
    await expect(page.locator('[data-err="check"]')).not.toBeEmpty();
    expect(calls).toBe(0);
  });

  test("TC-BS-63 database down: site works, form shows the agency email", async ({ page }) => {
    await stubTurnstile(page);
    await page.route("**/*.supabase.co/**", route => route.abort());
    await page.goto("./");
    await expect(page.locator(".artist-card").first()).toBeVisible();
    await fill(page);
    await page.locator("#requestForm .consent input").check();
    await page.locator("#rfSend").click();
    await expect(page.locator("#rfStatus.is-err")).toContainText("BESTJU@YANDEX.RU");
  });

  test("TC-BS-37b form fits the screen with usable targets", async ({ page }) => {
    await stubTurnstile(page);
    await page.goto("./");
    await page.locator("#request").scrollIntoViewIfNeeded();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(overflow).toBe(false);
    const small = await page.locator("#requestForm :is(input:not([type=checkbox]):not([type=hidden]):not([name=website]), select, textarea, button)").evaluateAll(els => els.filter(e => e.getBoundingClientRect().height < 40).length);
    expect(small).toBe(0);
  });
});

/** TC-BS-62 · BS-NF10: no secret keys in the repository sources or in the built site. */
test("TC-BS-62 no secret keys in source or dist", () => {
  const roots = ["src", "dist", "supabase", "docs", "tests", ".github"].filter(existsSync);
  // `set local role service_role;` in the SQL tests and `grant execute on function name() to service_role;` name a database role, not a key
  const bad = /(?<!set local role |grant execute on function public\.\w+\(\) to )service_role|sb_secret_|-----BEGIN [A-Z ]*PRIVATE KEY|eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/;
  const hits: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      const st = statSync(full);
      if (st.isDirectory()) { walk(full); continue; }
      if (!/\.(html|js|css|ts|astro|json|md|sql|yml|yaml|mjs)$/.test(name) || st.size > 2_000_000) continue;
      if (full.endsWith("v30.spec.ts")) continue;
      if (bad.test(readFileSync(full, "utf8"))) hits.push(full);
    }
  };
  roots.forEach(walk);
  expect(hits).toEqual([]);
});
