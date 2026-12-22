/**
 * Test cases TC-BS-15…26 from docs/test/TCS.md (version 2.1: photos, bento, switch, new web APIs).
 */
import { expect, test, type Page } from "@playwright/test";
import { stubTurnstile } from "./turnstile";

async function open(page: Page, path = "") {
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto(path);
  return errors;
}
const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1440) < 700;

test.beforeEach(async ({ page }) => stubTurnstile(page));

test("TC-BS-15 no photo is used by two cards", async ({ page }) => {
  await open(page);
  const names = await page.$$eval(".artist-card img, .tour-card img, .gallery-item img, .upcoming-photo img, .editorial-image img", imgs =>
    imgs.map(i => (i.getAttribute("src") ?? "").split("/").pop()!.split(".")[0]!)
  );
  expect(names.length).toBeGreaterThanOrEqual(5);
  expect(new Set(names).size).toBe(names.length);
});

test("TC-BS-16 every archive card has a photo or a generative cover", async ({ page }) => {
  await open(page);
  const cards = page.locator("#tourScroller .tour-card");
  const total = await cards.count();
  expect(total).toBeGreaterThan(5);
  for (const c of await cards.all()) {
    expect(await c.locator("img, canvas[data-art]").count()).toBeGreaterThan(0);
  }
});

test("TC-BS-17 animation switch is a level, named switch next to the view button", async ({ page }) => {
  await open(page);
  const sw = page.locator("#motionToggle");
  await sw.scrollIntoViewIfNeeded();
  await expect(sw).toHaveAttribute("role", "switch");
  await expect(sw).toHaveAttribute("aria-checked", "true");
  const a = (await sw.boundingBox())!;
  const b = (await page.locator("#viewBtn").boundingBox())!;
  expect(Math.abs(a.height - b.height)).toBeLessThanOrEqual(1);
  expect(Math.abs(a.y + a.height / 2 - (b.y + b.height / 2))).toBeLessThanOrEqual(1);
  await sw.click();
  await expect(sw).toHaveAttribute("aria-checked", "false");
  await expect(page.locator("html")).toHaveAttribute("data-motion", "off");
});

test("TC-BS-18 view panel: accent colour is applied, remembered and the panel stays on screen", async ({ page }) => {
  await open(page);
  await page.locator("#viewBtn").scrollIntoViewIfNeeded();
  await page.click("#viewBtn");
  const panel = page.locator("#viewPanel");
  await expect(panel).toBeVisible();
  const box = (await panel.boundingBox())!;
  const vp = page.viewportSize()!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(vp.width);
  expect(box.y + box.height).toBeLessThanOrEqual(vp.height);
  await page.click('[data-accent-set="teal"]');
  await expect(page.locator("html")).toHaveAttribute("data-accent", "teal");
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-accent", "teal");
});

test("TC-BS-19 hovering a card changes that card only", async ({ page }) => {
  test.skip(isPhone(page), "no hover on phones");
  await open(page);
  const cards = page.locator("#tourScroller .tour-card");
  await cards.first().scrollIntoViewIfNeeded();
  await cards.first().hover();
  await expect.poll(() => cards.first().evaluate(e => getComputedStyle(e).boxShadow)).not.toBe("none");
  const box = (await cards.first().boundingBox())!, away = cards.nth(2);
  await page.waitForTimeout(400); // the card has settled
  const before = await away.screenshot();
  await page.mouse.move(box.x + box.width + 6, box.y + box.height / 2); // the gap between two cards
  await page.waitForTimeout(400);
  expect((await away.screenshot()).equals(before)).toBe(true);
});

test("TC-BS-20 bento: asymmetric on desktop, one column on phone, no sideways scroll", async ({ page }) => {
  await open(page);
  const cards = page.locator("#artistScroller .artist-card");
  const first = (await cards.nth(0).boundingBox())!;
  const second = (await cards.nth(1).boundingBox())!;
  if (isPhone(page)) {
    expect(Math.abs(first.x - second.x)).toBeLessThan(2);
  } else {
    expect(first.width).toBeGreaterThan(second.width * 1.3);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});

test("TC-BS-21 artist dialog opens with the view transition and returns focus", async ({ page }) => {
  await open(page);
  const card = page.locator("#artistScroller .artist-card").first();
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await expect(page.locator("#detailsDialog")).toHaveJSProperty("open", true);
  expect(await page.evaluate(() => document.getElementById("detailsDialog")!.contains(document.activeElement))).toBe(true);
  await page.click("#modalDone");
  await expect(page.locator("#detailsDialog")).toHaveJSProperty("open", false);
  await expect(card).toBeFocused();
});

test("TC-BS-22 dialog works without the View Transitions API", async ({ page }) => {
  await page.addInitScript(() => { delete (Document.prototype as unknown as Record<string, unknown>)["startViewTransition"]; });
  const errors = await open(page);
  const card = page.locator("#artistScroller .artist-card").nth(1);
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await expect(page.locator("#detailsDialog")).toHaveJSProperty("open", true);
  await page.keyboard.press("Escape");
  await expect(page.locator("#detailsDialog")).toHaveJSProperty("open", false);
  expect(errors).toEqual([]);
});

test("TC-BS-23 generative cover is not blank, repeats per tour (and differs between tours when there are several)", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  const grab = () => page.$$eval("canvas[data-art]", cs => cs.slice(0, 3).map(c => ({ id: (c as HTMLCanvasElement).dataset.art!, url: (c as HTMLCanvasElement).toDataURL() })));
  const a = await grab();
  // Since 2.3 every tour has a photo; the generative cover is only a fallback for a tour added without one.
  test.skip(a.length === 0, "all tours have photos: no generative cover on the page");
  if (a.length > 1) expect(a[0]!.url).not.toBe(a[1]!.url);
  const blank = await page.evaluate(() => { const c = document.createElement("canvas"); c.width = 480; c.height = 300; return c.toDataURL(); });
  expect(a[0]!.url).not.toBe(blank);
  await page.reload();
  const b = await grab();
  expect(b[0]!.url).toBe(a[0]!.url);
});

test("TC-BS-24 scroll progress bar follows the scroll (animation-timeline)", async ({ page }) => {
  await open(page);
  await page.evaluate(() => window.scrollTo(0, (document.documentElement.scrollHeight - innerHeight) / 2));
  await expect.poll(async () => {
    const m = await page.locator(".scroll-progress").evaluate(e => getComputedStyle(e).transform);
    return Number(m.replace(/^matrix\(/, "").split(",")[0]);
  }).toBeGreaterThan(0.3);
  const m = await page.locator(".scroll-progress").evaluate(e => getComputedStyle(e).transform);
  expect(Number(m.replace(/^matrix\(/, "").split(",")[0])).toBeLessThan(0.7);
});

test("TC-BS-25 geography numbers come from the data", async ({ page }) => {
  await open(page);
  const shown = Number(await page.locator("[data-geo-count]").innerText());
  const listed = await page.$$eval(".geo-row li:not([aria-hidden])", li => li.map(l => l.textContent?.trim()));
  expect(shown).toBeGreaterThan(10);
  expect(listed.length).toBe(shown);
  expect(listed).toContain("Москва");
});

test("TC-BS-26 reduced motion: cards are static and visible", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  for (const sel of [".tour-card", ".artist-card", ".gallery-item"]) {
    const s = await page.locator(sel).first().evaluate(e => { const c = getComputedStyle(e); return { name: c.animationName, opacity: c.opacity }; });
    expect(s.name).toBe("none");
    expect(s.opacity).toBe("1");
  }
});
