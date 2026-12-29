import { expect, test } from "@playwright/test";
import { stubTurnstile } from "./turnstile";

const DB = "**/functions/v1/verify-request";
const LIMITS = { name: 120, phone: 40, email: 120, city: 80, comment: 1000 };
const day = (years: number, days = 0) => { const d = new Date(); return new Date(Date.UTC(d.getFullYear() + years, d.getMonth(), d.getDate() + days)).toISOString().slice(0, 10); };

/** TC-BS-141 · BS-R91 · SC-BS-56 · UC-BS-17 */
for (const [path, left] of [["./", "Осталось знаков: 0"], ["lang-en.html", "Characters left: 0"], ["lang-it.html", "Caratteri rimasti: 0"]] as const) {
  test(`TC-BS-141 a full field says so, a wrong date is not sent: ${path}`, async ({ page }) => {
    const sent: { event_date: string }[] = [];
    await stubTurnstile(page);
    await page.route(DB, async route => { sent.push(route.request().postDataJSON().row); await route.fulfill({ status: 201, body: "" }); });
    await page.goto(path);
    for (const [name, max] of Object.entries(LIMITS)) {
      const field = page.locator(`#requestForm [name="${name}"]`), note = page.locator(`[data-left="${name}"]`);
      await expect(note).toBeHidden();
      await field.focus();
      await page.evaluate(() => document.execCommand("insertText", false, "7".repeat(1500)));
      expect((await field.inputValue()).length).toBe(max);
      await expect(note).toHaveText(left);
    }
    await page.fill("#rfEmail", "t@example.com");
    await expect(page.locator('[data-left="email"]')).toBeHidden();
    await page.locator("#requestForm .consent input").check();
    for (const wrong of ["0002-01-01", day(0, -1), "2046-01-01"]) {
      await page.fill("#rfDate", wrong);
      await page.click("#rfSend");
      await expect(page.locator('[data-err="date"]')).not.toBeEmpty();
    }
    expect(sent).toHaveLength(0);
    await page.fill("#rfDate", "2045-12-31");
    await page.click("#rfSend");
    await expect(page.locator("#rfStatus.is-ok")).toBeVisible();
    expect(sent.map(r => r.event_date)).toEqual(["2045-12-31"]);
    await expect(page.locator('[data-left="city"]')).toBeHidden();
  });
}

/** TC-BS-142 · BS-R92 · SC-BS-57 */
for (const width of [320, 375, 1280]) {
  test(`TC-BS-142 long names stay on the page at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await stubTurnstile(page);
    const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
    const long = { id: "t1", artist: "safina", title: { ru: "Щ".repeat(120), en: "W".repeat(120), it: "W".repeat(120) }, dates: [{ date: day(1), city: "W".repeat(80), ru: "Щ".repeat(80), country: "RU" }], photo: null, focus: null, visible: true };
    await page.goto("./");
    const broken = await page.locator(".upcoming-city").evaluateAll(cities => cities.filter(c => {
      const range = document.createRange(); // a word on two lines has two boxes
      return [...c.textContent!.matchAll(/[^\s-]+/g)].some(m => { range.setStart(c.firstChild!, m.index); range.setEnd(c.firstChild!, m.index + m[0].length); return range.getClientRects().length > 1; });
    }).map(c => c.textContent));
    expect(broken).toEqual([]);
    await page.route(/supabase\.co\/rest/, route => route.fulfill({ json: route.request().url().includes("/tours") ? [long] : [] }));
    await page.reload();
    await expect(page.locator("#upcoming")).toContainText("Щ".repeat(80));
    expect(await fits()).toBe(true);
    const sound = page.locator("#soundFab");
    if (width < 720) {
      if (width > 340) await expect(sound).toBeVisible(); // BS-R97
      await expect(sound).toHaveAttribute("aria-pressed", "false");
      await page.locator("#rfCity").scrollIntoViewIfNeeded();
      await expect(sound).toBeHidden();
      await sound.evaluate(e => e.setAttribute("aria-pressed", "true")); // as while the sound plays
      await expect(sound).toBeVisible();
      await expect(sound).toHaveAccessibleName(/звук/i);
      const [a, b] = [(await sound.boundingBox())!, (await page.locator("#rfSend").boundingBox())!];
      expect(a.width).toBe(44);
      expect(a.x).toBeGreaterThanOrEqual(b.x + b.width);
    }
  });
}
