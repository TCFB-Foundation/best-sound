import { expect, test } from "@playwright/test";

/** TC-BS-27…34 · BS-R21…R25, BS-NF08 · UC-BS-12, UC-BS-13 */
/** The GLSL light is not under test here; without WebGL it never starts, so the fake clock stays cheap. */
async function fastClock(page: import("@playwright/test").Page) {
  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      if (type === "webgl" || type === "webgl2") return null;
      return (orig as (...a: unknown[]) => unknown).call(this, type, ...rest) as never;
    } as typeof orig;
  });
  await page.clock.install();
}
const current = (page: import("@playwright/test").Page, sel: string) =>
  page.locator(`${sel} .slide`).evaluateAll(els => els.findIndex(e => e.classList.contains("is-current")));

test("TC-BS-27 hero slides change", async ({ page }) => {
  await fastClock(page);
  await page.goto("./");
  await page.clock.runFor(3000);
  await expect(page.locator("#heroSlides .slide.is-current")).toHaveCount(1);
  const dots = await page.locator("[data-slide-dot]").count();
  expect(dots).toBe(await page.locator("#heroSlides .slide").count());
  const first = await current(page, "#heroSlides");
  await page.clock.runFor(7000);
  expect(await current(page, "#heroSlides")).not.toBe(first);
  await expect(page.locator("#heroSlides .slide.is-current")).toHaveCount(1);
});

test("TC-BS-28 pause and play", async ({ page }) => {
  test.setTimeout(90_000);
  await fastClock(page);
  await page.goto("./");
  await page.clock.runFor(3000);
  const toggle = page.locator("[data-slide-toggle]");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  const at = await current(page, "#heroSlides");
  await page.clock.runFor(14000);
  expect(await current(page, "#heroSlides")).toBe(at);
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await page.clock.runFor(7000);
  expect(await current(page, "#heroSlides")).not.toBe(at);
});

test("TC-BS-29 reduced motion keeps one frame", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await fastClock(page);
  await page.goto("./");
  await page.clock.runFor(30000);
  expect(await current(page, "#heroSlides")).toBe(0);
  await expect(page.locator("[data-slide-controls]")).toBeHidden();
  expect(await page.locator("#heroSlides .slide").evaluateAll(els => els.filter(e => getComputedStyle(e).display !== "none").length)).toBe(1);
});

test("TC-BS-30 artist card slides", async ({ page }) => {
  await fastClock(page);
  await page.goto("./");
  await page.locator("#artists").scrollIntoViewIfNeeded();
  await page.clock.runFor(3000);
  const card = page.locator('.artist-card[data-artist="safina"]');
  const start = await current(page, '.artist-card[data-artist="safina"]');
  await page.clock.runFor(16000);
  expect(await current(page, '.artist-card[data-artist="safina"]')).not.toBe(start);
  expect(await page.locator('.artist-card[data-artist="paciotti"] .slide').count()).toBe(0);
  await card.hover();
  const held = await current(page, '.artist-card[data-artist="safina"]');
  await page.clock.runFor(20000);
  expect(await current(page, '.artist-card[data-artist="safina"]')).toBe(held);
});

test("TC-BS-31 videos are lazy", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", r => { if (r.url().endsWith(".mp4")) requests.push(r.url()); });
  await page.goto("./");
  await page.locator("#video").scrollIntoViewIfNeeded();
  await page.waitForTimeout(800);
  const vids = page.locator("#video video");
  await expect(vids).toHaveCount(4);
  for (const v of await vids.all()) {
    await expect(v).toHaveAttribute("poster", /\.jpg$/);
    await expect(v).toHaveAttribute("preload", "none");
    await expect(v).toHaveAttribute("controls", "");
    expect(await v.getAttribute("autoplay")).toBeNull();
  }
  expect(requests).toEqual([]);
});

for (const path of ["", "lang-en.html", "lang-it.html", "privacy.html"]) {
  test(`TC-BS-32 clean text ${path || "ru"}`, async ({ page }) => {
    await page.goto(path || "./");
    const text = (await page.locator("body").innerText()).toLowerCase();
    for (const bad of ["тестов", "не настоящ", "должна быть дополнена", "placeholder", "lorem", "sample"]) expect(text).not.toContain(bad);
    if (path !== "privacy.html") expect(await page.locator('a[href*="sound-agency.ru"]').count()).toBeGreaterThan(0);
  });
}

test("TC-BS-32 plural forms", async ({ page }) => {
  await page.goto("./");
  const n = Number(await page.locator("[data-geo-count]").innerText());
  const word = (await page.locator(".geo-count span").innerText()).trim();
  const k = n % 10, v = n % 100;
  const want = v >= 11 && v <= 14 ? "городов" : k === 1 ? "город" : k >= 2 && k <= 4 ? "города" : "городов";
  expect(word).toBe(want);
});

test("TC-BS-33 every photo is a separate file", async ({ page }) => {
  await page.goto("./");
  await page.waitForTimeout(1500);
  const names = await page.evaluate(() => {
    const out: string[] = [];
    document.querySelectorAll("img").forEach(img => {
      const src = img.currentSrc || img.src || img.getAttribute("src") || "";
      const m = src.match(/\/([a-z0-9-]+)\.[A-Za-z0-9_-]+_[A-Za-z0-9]+\.(?:jpg|webp|avif)/i) || src.match(/\/([a-z0-9-]+)\.[A-Za-z0-9]+\.(?:jpg|webp|avif)/i);
      if (m && !img.closest("[aria-hidden=true]")) out.push(img.closest(".hero-bg") && !img.classList.contains("slide") ? "x" : m[1]!);
    });
    return out;
  });
  const hero = await page.locator("#heroSlides .slide").count();
  expect(hero).toBeGreaterThan(3);
  const files = await page.locator("img").evaluateAll(els => els.map(e => (e.getAttribute("src") || "").split("/").pop()!.replace(/\.[^.]+\.[^.]+$/, "").replace(/\.[A-Za-z0-9_-]{8,}.*$/, "")));
  const dup = files.filter((f, i) => f && files.indexOf(f) !== i);
  // the hero uses a desktop and a mobile crop of one photo; every other file must be unique
  expect(dup.filter(f => !f.startsWith("hero-safina-piano"))).toEqual([]);
  expect(names.length).toBeGreaterThan(10);
});

test("TC-BS-34 accessible names, targets, overflow, alt", async ({ page }) => {
  await page.goto("./");
  await page.waitForTimeout(1500);
  const bad = await page.evaluate(() => {
    const problems: string[] = [];
    const visible = (el: Element) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
    document.querySelectorAll("a[href],button,[role=switch],[role=radio],video").forEach(el => {
      if (!visible(el)) return;
      const name = el.getAttribute("aria-label") || el.textContent?.trim() || el.getAttribute("title");
      if (!name) problems.push(`no name: ${el.outerHTML.slice(0, 80)}`);
      const r = el.getBoundingClientRect();
      if ((r.width < 24 || r.height < 24) && !(el.tagName === "A" && getComputedStyle(el).display === "inline")) problems.push(`small: ${el.tagName}.${el.className} ${Math.round(r.width)}x${Math.round(r.height)}`);
    });
    document.querySelectorAll("img").forEach(i => { if (!i.hasAttribute("alt")) problems.push(`no alt: ${i.src.slice(-40)}`); });
    if (document.documentElement.scrollWidth > document.documentElement.clientWidth) problems.push("horizontal scroll");
    return problems;
  });
  expect(bad).toEqual([]);
});
