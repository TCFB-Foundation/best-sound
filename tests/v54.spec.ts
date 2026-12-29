import { expect, test, type Page } from "@playwright/test";

/** TC-BS-148 · BS-R31: when sound is refused, the clip does not run behind the edge of the screen. */
test("TC-BS-148 no hidden playback when sound is refused; muted play once seen", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __played: boolean[] };
    w.__played = [];
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      if (!this.muted) return Promise.reject(new DOMException("blocked", "NotAllowedError"));
      if (this.hasAttribute("data-intro")) w.__played.push(true);
      return Promise.resolve();
    };
  });
  const played = () => page.evaluate(() => (window as unknown as { __played: boolean[] }).__played.length);
  await page.goto("./");
  await page.waitForTimeout(800);
  expect(await played()).toBe(0);
  await expect(page.locator("video[data-intro]")).toHaveAttribute("preload", /^(?!auto).*/);
  await page.locator("video[data-intro]").scrollIntoViewIfNeeded();
  await expect.poll(played).toBeGreaterThan(0);
});

const motionWith = async (page: Page, device: { memory?: number; network?: string; stored?: string }) => {
  await page.addInitScript(d => {
    if (d.memory) Object.defineProperty(navigator, "deviceMemory", { value: d.memory, configurable: true });
    if (d.network) Object.defineProperty(navigator, "connection", { value: { effectiveType: d.network, saveData: false }, configurable: true });
    if (d.stored) localStorage.setItem("bs-motion", d.stored);
  }, device);
  await page.goto("./");
  return page.locator("html").getAttribute("data-motion");
};

/** TC-BS-149 · BS-R95: a weak device or a slow network gets the calm page; a stored choice wins. */
for (const [name, device, expected] of [
  ["2 GB of memory", { memory: 2 }, "off"],
  ["a 2G network", { memory: 8, network: "2g" }, "off"],
  ["an ordinary computer far from the server", { memory: 32, network: "3g" }, "on"],
  ["an ordinary device", { memory: 8, network: "4g" }, "on"],
  ["a weak device where motion was switched on", { memory: 2, stored: "on" }, "on"]
] as const) {
  test(`TC-BS-149 ${name}: motion ${expected}`, async ({ page }) => {
    expect(await motionWith(page, device)).toBe(expected);
    if (expected === "off") await expect(page.locator("#soundFab")).toBeHidden();
  });
}

/** TC-BS-150 · BS-R96: accessible names contain the visible words. */
test("TC-BS-150 names of the logo link, artist cards and the first screen", async ({ page }) => {
  await page.goto("./");
  await expect(page.locator(".nav .brand")).toHaveAccessibleName(/CONCERT AGENCY\s*BEST SOUND/i);
  const card = page.locator(".artist-card").first();
  const title = (await card.locator(".card-title").textContent())!.trim();
  await expect(card).toHaveAccessibleName(new RegExp(`${title}.*Подробнее`, "i"));
  await expect(page.getByRole("region", { name: "Alessandro Safina", exact: true })).toBeAttached();
  const concert = page.locator(".tour-card").first();
  await expect(concert).toHaveAccessibleName(new RegExp(`${(await concert.locator(".tour-name").textContent())!.trim()}.*Подробнее`, "i"));
});

/** TC-BS-151 · BS-NF02: header targets on a phone. */
test("TC-BS-151 header buttons are 44 px on a phone", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phone only");
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 760 });
    await page.goto("./");
    for (const selector of ["#searchToggle", "#menuToggle", ".nav .brand"]) {
      const box = (await page.locator(selector).boundingBox())!;
      expect(box.height, `${selector} at ${width}`).toBeGreaterThanOrEqual(44);
      expect(box.width, `${selector} at ${width}`).toBeGreaterThanOrEqual(44);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

/** TC-BS-152 · BS-R92, BS-R97: the sound button never lies on other buttons. */
for (const [width, height, place] of [[320, 568, "#home"], [844, 390, "#home"], [820, 700, "#request"]] as const) {
  test(`TC-BS-152 the sound button gives way at ${width}x${height}`, async ({ page }) => {
    await page.addInitScript(() => { HTMLMediaElement.prototype.play = () => Promise.reject(new DOMException("blocked", "NotAllowedError")); });
    await page.setViewportSize({ width, height });
    await page.goto("./");
    const sound = page.locator("#soundFab");
    await expect(sound).not.toHaveAttribute("hidden");
    await page.locator(place).evaluate(e => e.scrollIntoView({ behavior: "instant" }));
    await expect(sound).toBeHidden();
    await sound.evaluate(e => e.setAttribute("aria-pressed", "true")); // as while the sound plays
    await expect(sound).toBeVisible();
    const box = (await sound.boundingBox())!;
    expect(box.width).toBe(44);
    expect(box.x + box.width).toBeGreaterThan(width - 30);
  });
}

/** TC-BS-153 · BS-R98: nothing in the card of a coming concert is cut. */
test("TC-BS-153 dates and ticket links fit in the card", async ({ page }) => {
  for (const width of [320, 600, 721, 768, 820, 900, 1024, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("./");
    const over = await page.locator(".upcoming-card").first().evaluate(card => {
      const edge = card.getBoundingClientRect().right;
      return Math.max(...[...card.querySelectorAll("a, time, span, h3")].map(e => e.getBoundingClientRect().right - edge));
    });
    expect(over, `at ${width}`).toBeLessThanOrEqual(0);
  }
});
