import { SUPABASE_URL } from "../src/lib/supabase";
/**
 * Smoke tests: test cases TC-BS-01…14 from docs/test/TCS.md.
 * Each test runs for RU, EN, IT on desktop (1440×900) and phone (390×844).
 */
import { expect, test, type Page } from "@playwright/test";
import { stubTurnstile, TURNSTILE_HOST } from "./turnstile";

const pages = [
  { lang: "ru", path: "", archive: "Архив концертов", city: "Калининград", next: "Санкт-Петербург", search: "Казань", empty: "Совпадений не найдено", motion: "Анимации" },
  { lang: "en", path: "lang-en.html", archive: "Concert archive", city: "Kaliningrad", next: "Saint Petersburg", search: "Kazan", empty: "No matching results", motion: "Animations" },
  { lang: "it", path: "lang-it.html", archive: "Archivio concerti", city: "Kaliningrad", next: "San Pietroburgo", search: "Kazan", empty: "Nessun risultato", motion: "Animazioni" }
] as const;

async function open(page: Page, path: string) {
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto(path);
  return errors;
}

for (const p of pages) {
  test.describe(p.lang, () => {
    test("TC-BS-01 upcoming block shows the next date", async ({ page }) => {
      await page.clock.setFixedTime(new Date("2027-02-01T10:00:00"));
      await open(page, p.path);
      const block = page.locator("[data-upcoming]");
      await expect(block).toBeVisible();
      await expect(block.locator("[data-next-date]")).toHaveAttribute("datetime", "2027-02-28");
      await expect(block.locator("[data-next-city]")).toHaveText(p.city);
    });

    test("TC-BS-02 past dates disappear without a rebuild", async ({ page }) => {
      await page.clock.setFixedTime(new Date("2027-03-01T10:00:00"));
      await open(page, p.path);
      const block = page.locator("[data-upcoming]");
      await expect(block.locator("[data-next-date]")).toHaveAttribute("datetime", "2027-03-03");
      await expect(block.locator("[data-next-city]")).toHaveText(p.next);
      await expect(block.locator('li[data-date="2027-02-28"]')).toBeHidden();
    });

    test("TC-BS-03 block and menu link hide when no dates are left", async ({ page }) => {
      await page.clock.setFixedTime(new Date("2027-04-01T10:00:00"));
      await open(page, p.path);
      await expect(page.locator("[data-upcoming]")).toBeHidden();
      await expect(page.locator("[data-upcoming-link]")).toBeHidden();
    });

    test("TC-BS-04 ticket request mail has artist, city and date", async ({ page }) => {
      await page.clock.setFixedTime(new Date("2027-02-01T10:00:00"));
      await open(page, p.path);
      const href = await page.locator(".upcoming-dates li.is-next .upcoming-ask").getAttribute("href");
      expect(href).toMatch(/^mailto:/);
      const subject = decodeURIComponent(href!.split("subject=")[1]!);
      expect(subject).toContain("Alessandro Safina");
      expect(subject).toContain(p.city);
      expect(subject).toMatch(/28[./]02[./]2027/);
    });

    test("TC-BS-05/06 search finds a city and reports no match", async ({ page }) => {
      await open(page, p.path);
      await page.click("#searchToggle");
      await page.fill("#siteSearch", p.search);
      const first = page.locator("#searchResults button").first();
      await expect(first).toBeVisible();
      await first.click();
      await expect(page.locator("#detailsDialog")).toHaveJSProperty("open", true);
      await expect(page.locator("#modalDates li").first()).toBeVisible();
      await page.keyboard.press("Escape");
      await page.click("#searchToggle");
      await page.fill("#siteSearch", "qwertyzz");
      await expect(page.locator("#searchResults")).toContainText(p.empty);
    });

    test("TC-BS-07 artist dialog by keyboard returns focus", async ({ page }) => {
      await open(page, p.path);
      const card = page.locator("#artistScroller .artist-card").first();
      await card.focus();
      await page.keyboard.press("Enter");
      await expect(page.locator("#detailsDialog")).toHaveJSProperty("open", true);
      await page.keyboard.press("Escape");
      await expect(page.locator("#detailsDialog")).toHaveJSProperty("open", false);
      await expect(card).toBeFocused();
    });

    test("TC-BS-08 broken photo shows initials", async ({ page }) => {
      await page.route(/turner-card.*\.(avif|webp|jpg)$/, r => r.abort());
      const errors = await open(page, p.path);
      const card = page.locator('#artistScroller .artist-card[data-artist="turner"]');
      await card.scrollIntoViewIfNeeded();
      await expect(card).toHaveClass(/no-photo/);
      expect(errors).toEqual([]);
    });

    test("TC-BS-09 contact links", async ({ page }) => {
      await open(page, p.path);
      await expect(page.locator('#contacts a[href^="mailto:"]').first()).toBeVisible();
      await expect(page.locator('#contacts a[href^="https://wa.me/"]')).toBeVisible();
    });

    test("TC-BS-10 language switch", async ({ page }) => {
      await open(page, p.path);
      await expect(page.locator("html")).toHaveAttribute("lang", p.lang);
      await expect(page.locator("#concerts .section-title")).toHaveText(p.archive);
      await page.click('.lang a[lang="en"]');
      await expect(page).toHaveURL(/lang-en\.html$/);
      await page.click('.lang a[lang="it"]');
      await expect(page).toHaveURL(/lang-it\.html$/);
    });

    test("TC-BS-11 motion toggle is remembered", async ({ page }) => {
      await open(page, p.path);
      const toggle = page.locator("#motionToggle");
      await expect(toggle).toContainText(p.motion);
      await toggle.click();
      await expect(page.locator("html")).toHaveAttribute("data-motion", "off");
      await page.reload();
      await expect(page.locator("html")).toHaveAttribute("data-motion", "off");
      await expect(page.locator(".stage-light-canvas")).toHaveCount(0);
      await expect(toggle).toHaveAttribute("aria-checked", "false");
    });

    test("TC-BS-12 reduced motion shows everything at once", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await open(page, p.path);
      await expect(page.locator("html")).toHaveAttribute("data-motion", "off");
      for (const el of await page.locator("[data-reveal]").all()) {
        expect(await el.evaluate(e => getComputedStyle(e).opacity)).toBe("1");
      }
      await expect(page.locator(".stage-light-canvas")).toHaveCount(0);
      await expect(page.locator("[data-count]").nth(2)).toHaveText(/50.?000\+/);
    });

    test("TC-BS-13 images load, use AVIF/WebP, no third-party requests", async ({ page, baseURL }) => {
      const origin = new URL(baseURL!).origin;
      const foreign: string[] = [];
      page.on("request", r => { const u = r.url(); if (!u.startsWith(origin) && !u.startsWith("data:") && !u.includes(TURNSTILE_HOST) && !u.startsWith(`${SUPABASE_URL}/rest/v1/tours?`) && !u.startsWith(`${SUPABASE_URL}/rest/v1/artists?`) && !u.startsWith(`${SUPABASE_URL}/rest/v1/site_content?`)) foreign.push(u); });
      await open(page, p.path);
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 400) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); }
      });
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForFunction(() => [...document.images].filter(i => i.id !== "modalImage").every(i => i.complete), undefined, { timeout: 15_000 });
      await page.waitForTimeout(500); // videos stream continuously, so "networkidle" never comes
      const broken = await page.$$eval("img", imgs => imgs.filter(i => i.id !== "modalImage" && (!i.complete || i.naturalWidth === 0)).map(i => i.currentSrc || i.src));
      expect(broken).toEqual([]);
      expect(await page.locator('#artistScroller source[type="image/avif"]').count()).toBeGreaterThan(0);
      expect(await page.locator('#artistScroller source[type="image/webp"]').count()).toBeGreaterThan(0);
      expect(await page.evaluate(() => document.fonts.check("700 16px Inter"))).toBe(true);
      expect(foreign).toEqual([]);
    });

    test("TC-BS-14 keyboard start, no horizontal scroll, mobile menu", async ({ page, isMobile }) => {
      const errors = await open(page, p.path);
      await page.keyboard.press("Tab");
      await expect(page.locator(".skip")).toBeFocused();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      if (isMobile) {
        await page.click("#menuToggle");
        await expect(page.locator("#navLinks")).toBeVisible();
        await page.click("#navLinks a[href='#contacts']");
        await expect(page.locator("#navLinks")).toBeHidden();
      }
      expect(errors).toEqual([]);
    });
  });
}

test.beforeEach(async ({ page }) => stubTurnstile(page));

test("privacy page", async ({ page }) => {
  await page.goto("privacy.html");
  await expect(page.locator("h1")).toHaveText("Политика обработки персональных данных");
});
