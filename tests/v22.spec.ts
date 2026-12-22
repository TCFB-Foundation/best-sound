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

test("TC-BS-28 switching animations off returns to the first frame and stops", async ({ page }) => {
  await fastClock(page);
  await page.goto("./");
  await page.clock.runFor(10000);
  await page.evaluate(() => { document.documentElement.dataset.motion = "off"; });
  await page.clock.runFor(100);
  expect(await current(page, "#heroSlides")).toBe(0);
  await page.clock.runFor(15000);
  expect(await current(page, "#heroSlides")).toBe(0);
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

test("TC-BS-31 videos start in view and wait otherwise", async ({ page }) => {
  // Playwright's Chromium has no H.264, so play() is stubbed to record what the page asks for.
  await page.addInitScript(() => {
    const flag = (el: HTMLMediaElement, paused: boolean) => Object.defineProperty(el, "paused", { value: paused, configurable: true });
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) { flag(this, false); this.dispatchEvent(new Event("play")); return Promise.resolve(); };
    HTMLMediaElement.prototype.pause = function (this: HTMLMediaElement) { flag(this, true); this.dispatchEvent(new Event("pause")); };
  });
  const requests: string[] = [];
  page.on("request", r => { if (r.url().endsWith(".mp4")) requests.push(r.url()); });
  await page.goto("./");
  await page.waitForTimeout(800);
  expect(requests.filter(u => !u.includes("istanbul"))).toEqual([]);
  const vids = page.locator("#video video");
  await expect(vids).toHaveCount(4);
  for (const v of await vids.all()) {
    await expect(v).toHaveAttribute("poster", /\.jpg$/);
    await expect(v).toHaveAttribute("controls", "");
    if (await v.getAttribute("data-intro") === null) await expect(v).toHaveJSProperty("muted", true);
    await expect(v).toHaveJSProperty("loop", true);
    expect(await v.getAttribute("autoplay")).toBeNull();
  }
  await page.locator("#videoGrid").scrollIntoViewIfNeeded();
  await page.locator("#video .video-cell").first().scrollIntoViewIfNeeded();
  await expect.poll(() => page.locator("#video video").evaluateAll(vs => vs.some(v => !(v as HTMLVideoElement).paused)), { timeout: 8000 }).toBe(true);
  await page.evaluate(() => window.scrollTo(0, 0));
  // the intro clip keeps playing; the others stop when they leave the screen
  await expect.poll(() => page.locator("#video video:not([data-intro])").evaluateAll(vs => vs.every(v => (v as HTMLVideoElement).paused)), { timeout: 5000 }).toBe(true);
});

test("TC-BS-31 no autoplay with motion off", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("bs-motion", "off");
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) { Object.defineProperty(this, "paused", { value: false, configurable: true }); return Promise.resolve(); };
  });
  await page.goto("./");
  await page.locator("#video .video-cell").first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(1500);
  expect(await page.locator("#video video").evaluateAll(vs => vs.every(v => (v as HTMLVideoElement).paused))).toBe(true);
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

test("TC-BS-35 plus is centred and top-left", async ({ page }) => {
  await page.goto("./");
  for (const el of await page.locator(".artist-card").all()) {
    const r = await el.evaluate(card => {
      const plus = card.querySelector(".round-plus")!;
      const c = card.getBoundingClientRect(), p = plus.getBoundingClientRect();
      const b = getComputedStyle(plus, "::before"), a = getComputedStyle(plus, "::after");
      return { left: p.left - c.left, top: p.top - c.top, lx: parseFloat(b.left) - p.width / 2, ly: parseFloat(b.top) - p.height / 2, same: b.translate === a.translate };
    });
    expect(r.left).toBeGreaterThan(8);
    expect(r.left).toBeLessThan(30);
    expect(Math.abs(r.lx)).toBeLessThan(1);
    expect(Math.abs(r.ly)).toBeLessThan(1);
    expect(r.same).toBe(true);
  }
});

test("TC-BS-36 every tour has a photo", async ({ page }) => {
  await page.goto("./");
  expect(await page.locator("canvas.art").count()).toBe(0);
  expect(await page.locator(".tour-card .tour-cover img").count()).toBe(await page.locator(".tour-card").count());
});

test("TC-BS-37 facts are counters", async ({ page }) => {
  await page.goto("./");
  const facts = page.locator(".bento-facts .metric");
  await expect(facts).toHaveCount(6);
  expect(await page.locator(".bento-facts [data-count]").count()).toBe(6);
  expect(await page.locator(".bento-facts .metric.fact").count()).toBe(0);
});

test("TC-BS-38 details window has no nested scrollbars", async ({ page }) => {
  await page.goto("./");
  await page.locator('.tour-card[data-tour="safina23"]').click();
  const dialog = page.locator("#detailsDialog");
  await expect(dialog).toBeVisible();
  const r = await page.evaluate(() => {
    const d = document.getElementById("detailsDialog")!;
    const nested = [...d.querySelectorAll("*")].filter(el => { const o = getComputedStyle(el).overflowY; return (o === "auto" || o === "scroll") && el.scrollHeight > el.clientHeight + 1; });
    return { nested: nested.length, fits: d.getBoundingClientRect().height <= window.innerHeight };
  });
  expect(r.nested).toBe(0);
  expect(r.fits).toBe(true);
});

test("TC-BS-39 every photo has an explicit focus point", async ({ page }) => {
  await page.goto("./");
  const pos = await page.locator(".artist-card img, .tour-cover img, .gallery-item img").evaluateAll(els => els.map(e => (e as HTMLElement).style.objectPosition));
  expect(pos.length).toBeGreaterThan(15);
  expect(pos.filter(p => !p).length).toBe(0);
});

test("TC-BS-40 no pause button", async ({ page }) => {
  await page.goto("./");
  expect(await page.locator("[data-slide-toggle]").count()).toBe(0);
});

test("TC-BS-41 intro clip asks to play with sound", async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { __play: boolean[] }).__play = [];
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) { (window as unknown as { __play: boolean[] }).__play.push(this.muted); Object.defineProperty(this, "paused", { value: false, configurable: true }); return Promise.resolve(); };
  });
  await page.goto("./");
  await page.waitForTimeout(800);
  const first = await page.evaluate(() => (window as unknown as { __play: boolean[] }).__play[0]);
  expect(first).toBe(false); // muted=false on the first attempt
  await expect(page.locator("#soundFab")).toBeVisible();
});

test("TC-BS-42 first gesture unlocks sound after a refusal", async ({ page }) => {
  await page.addInitScript(() => {
    let allowed = false;
    addEventListener("pointerdown", () => { allowed = true; }, true);
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      if (!this.muted && !allowed) return Promise.reject(new DOMException("blocked", "NotAllowedError"));
      Object.defineProperty(this, "paused", { value: false, configurable: true });
      return Promise.resolve();
    };
  });
  await page.goto("./");
  await page.waitForTimeout(600);
  const intro = page.locator("video[data-intro]");
  await expect(intro).toHaveJSProperty("muted", true);
  await page.mouse.click(20, 300);
  await expect(intro).toHaveJSProperty("muted", false);
  const fab = page.locator("#soundFab");
  await expect(fab).toHaveAttribute("aria-pressed", "true");
  await page.mouse.wheel(0, 3000);
  await page.waitForTimeout(500);
  await expect(intro).toHaveJSProperty("paused", false);
  await fab.click();
  await expect(fab).toHaveAttribute("aria-pressed", "false");
});

/** TC-BS-43 · BS-R32: a link preview needs a raster image of 1200×630 and absolute tags. */
test("TC-BS-43 link preview image is a 1200x630 JPEG with absolute URLs", async ({ page, baseURL, request }) => {
  await page.goto("./");
  const img = await page.locator('meta[property="og:image"]').getAttribute("content");
  expect(img).toMatch(/\/assets\/og-preview\.jpg$/);
  expect(img!.startsWith("http")).toBe(true);
  expect(await page.locator('meta[property="og:image:width"]').getAttribute("content")).toBe("1200");
  expect(await page.locator('meta[property="og:image:height"]').getAttribute("content")).toBe("630");
  expect(await page.locator('meta[name="twitter:card"]').getAttribute("content")).toBe("summary_large_image");
  const res = await request.get(new URL(new URL(baseURL!).pathname.replace(/\/$/, "") + "/assets/og-preview.jpg", new URL(baseURL!).origin).href);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("image/jpeg");
});

/** TC-BS-44, TC-BS-45 · BS-NF09 · UC-BS-14: heavy effects are off on phones and stay on desktop. */
test("TC-BS-44/45 heavy effects follow the screen", async ({ page }, info) => {
  await page.goto("./");
  await page.locator(".tour-cover img").first().waitFor({ state: "attached" });
  const s = await page.evaluate(() => {
    const css = (sel: string, prop: string, pseudo?: string) => {
      const el = document.querySelector(sel);
      return el ? getComputedStyle(el, pseudo)[prop as never] as string : "missing";
    };
    return {
      grain: css("body", "display", "::after"),
      glass: css(".artist-card .card-content", "backdropFilter"),
      cover: css(".tour-cover img", "filter"),
      heroAnim: css(".hero-bg img", "animationName"),
      h1Anim: css(".hero h1", "animationName")
    };
  });
  if (info.project.name === "phone") {
    expect(s.grain).toBe("none");
    expect(s.glass).toBe("none");
    expect(s.cover).not.toContain("url(");
    expect(s.heroAnim).toBe("none");
    expect(s.h1Anim).toBe("none");
  } else {
    expect(s.grain).toBe("block");
    expect(s.cover).toContain("url(");
    expect(s.heroAnim).toContain("bs-hero-drift");
    expect(s.h1Anim).toContain("bs-weight");
  }
});

/** TC-BS-47 · BS-R33: opening the card window does not move the page. */
test("TC-BS-47 card window keeps page width and position", async ({ page }) => {
  await page.goto("./");
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollbarGutter)).toContain("stable");
  await page.locator("#artists").scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => ({ w: document.documentElement.clientWidth, y: scrollY, nav: document.querySelector(".nav-links")!.getBoundingClientRect().left }));
  await page.evaluate(() => (document.querySelector(".artist-card[data-artist]") as HTMLElement).click());
  await expect(page.locator("#detailsDialog")).toHaveAttribute("open", "");
  await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains("bs-morph"))).toBe(false);
  const after = await page.evaluate(() => ({ w: document.documentElement.clientWidth, y: scrollY, nav: document.querySelector(".nav-links")!.getBoundingClientRect().left }));
  expect(after).toEqual(before);
});

/** TC-BS-48 · BS-R34: every artist has a biography, recordings and sources in three languages. */
test("TC-BS-48 biography, recordings and sources", async ({ page }) => {
  for (const id of ["safina", "turner", "paciotti"]) {
    const seen = new Set<string>();
    for (const path of ["./", "lang-en.html", "lang-it.html"]) {
      await page.goto(path);
      await page.evaluate(i => (document.querySelector(`.artist-card[data-artist="${i}"]`) as HTMLElement).click(), id);
      await expect(page.locator("#modalBio")).toBeVisible();
      expect(await page.locator("#modalBio p:not(.modal-sources)").count()).toBeGreaterThanOrEqual(3);
      expect(await page.locator("#modalBio .modal-listen li").count()).toBeGreaterThanOrEqual(3);
      const link = page.locator("#modalBio a.modal-source").first();
      await expect(link).toHaveAttribute("href", /^https:/);
      await expect(link).toHaveAttribute("rel", /noopener/);
      await expect(link).toHaveAttribute("target", "_blank");
      seen.add(await page.locator("#modalBio p").first().innerText());
    }
    expect(seen.size).toBe(3);
  }
});

/** TC-BS-49 · BS-R34: a tour window has no biography. */
test("TC-BS-49 biography only in the artist window", async ({ page }) => {
  await page.goto("./");
  await page.evaluate(() => (document.querySelector('.artist-card[data-artist="paciotti"]') as HTMLElement).click());
  await expect(page.locator("#modalBio")).toContainText("Gazosa");
  await expect(page.locator("#modalBio")).toBeVisible(); // the text is ready a moment before the window opens
  await page.keyboard.press("Escape");
  await expect(page.locator("#detailsDialog")).not.toHaveAttribute("open", "");
  await page.evaluate(() => (document.querySelector(".tour-card") as HTMLElement).click());
  await expect(page.locator("#detailsDialog")).toHaveAttribute("open", "");
  await expect(page.locator("#modalBio")).toBeHidden();
});

/** TC-BS-70 · BS-R47: nothing is said twice. */
for (const path of ["./", "lang-en.html", "lang-it.html"]) {
  test(`TC-BS-70 texts do not repeat on ${path}`, async ({ page }) => {
    await page.goto(path);
    const { texts, artists } = await page.evaluate(() => ({
      texts: [...document.querySelectorAll(".section-intro, .hero-description, .editorial-copy p, .card-desc, .timeline-note, .request-copy p:not(.eyebrow), #contacts p")].map(e => e.textContent!.trim()),
      artists: (JSON.parse(document.getElementById("siteData")!.textContent!) as { artists: { bio: string; listen: { title: string }[] }[] }).artists
    }));
    const sentences = [...texts, ...artists.map(a => a.bio)].flatMap(t => t.split(/(?<=[.!?])\s+/)).map(t => t.toLowerCase());
    expect(sentences.length).toBeGreaterThan(30);
    expect(sentences.filter((t, i) => sentences.indexOf(t) !== i)).toEqual([]);
    for (const a of artists) for (const l of a.listen) expect(a.bio).not.toContain(l.title);
    expect(await page.locator(".timeline-year").count()).toBe(await page.locator(".timeline-note").count());
  });
}

/** TC-BS-50 · BS-R35: the switch is a slider with a name and no on/off words. */
test("TC-BS-50 animation switch has no on/off text", async ({ page }) => {
  await page.goto("./");
  const sw = page.locator("#motionToggle");
  await expect(sw).toHaveAttribute("aria-checked", "true");
  expect(((await sw.textContent()) ?? "").replace(/\s+/g, " ").trim()).toBe("Анимации");
  await sw.click();
  await expect(sw).toHaveAttribute("aria-checked", "false");
});

/** TC-BS-51 · BS-R36: five menu items. */
test("TC-BS-51 compact menu with five items", async ({ page }, info) => {
  await page.goto("./");
  const links = page.locator("#navLinks a");
  const hrefs = await links.evaluateAll(as => as.map(a => (a as HTMLAnchorElement).getAttribute("href")));
  expect(hrefs.filter(h => h !== "#upcoming")).toEqual(["#artists", "#gallery", "#concerts", "#contacts"]);
  expect(hrefs.length).toBeLessThanOrEqual(5);
  if (info.project.name === "desktop") {
    const tops = await links.evaluateAll(as => new Set(as.map(a => Math.round(a.getBoundingClientRect().top))).size);
    expect(tops).toBe(1);
  }
});
