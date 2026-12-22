import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { stubTurnstile } from "./turnstile";

const PATHS = ["./", "lang-en.html", "lang-it.html"];
const root = new URL("../dist/", import.meta.url).pathname;

test.beforeEach(({ page }) => stubTurnstile(page));

/** TC-BS-71 · BS-R48: the request button is always at hand. */
for (const path of PATHS) {
  test(`TC-BS-71 the way to the organisers on ${path}`, async ({ page }, info) => {
    await page.goto(path);
    await expect(page.locator('.hero-actions a[href="#request"]')).toBeInViewport();
    const bar = page.locator("#ctaBar");
    await expect(bar).toBeHidden();
    await page.locator("#artists").scrollIntoViewIfNeeded();
    if (info.project.name === "desktop") {
      await expect(page.locator(".nav-cta")).toBeInViewport();
      await expect(bar).toBeHidden();
    } else {
      await expect(bar.locator('a[href="#request"]')).toBeInViewport();
      await expect(bar.locator('a[href^="https://wa.me/"]')).toBeInViewport();
      await bar.locator('a[href="#request"]').click();
      await expect(page.locator("#requestTitle")).toBeInViewport();
      await expect(bar).toBeHidden();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
  });
}

/** TC-BS-72 · BS-R06, BS-R48: the artist window leads to the form with the artist chosen. */
test("TC-BS-72 request from the artist window", async ({ page }) => {
  await page.goto("./");
  await page.locator('.artist-card[data-artist="turner"]').click();
  await page.locator("#modalRequest").click();
  await expect(page.locator("#detailsDialog")).not.toHaveAttribute("open", "");
  await expect(page.locator("#rfArtist")).toHaveValue("turner");
  await expect(page.locator("#requestTitle")).toBeInViewport();
});

/** TC-BS-73 · BS-R49: one contact section, sections in the agreed order. */
for (const path of PATHS) {
  test(`TC-BS-73 one contact section on ${path}`, async ({ page }) => {
    await page.goto(path);
    const box = page.locator("#request");
    await expect(box.locator(".request-steps li")).toHaveCount(3);
    await expect(box.locator("#requestForm")).toHaveCount(1);
    await expect(box.locator('#contacts a[href^="mailto:"]')).toHaveCount(1);
    await expect(box.locator('#contacts a[href^="https://wa.me/"]')).toHaveCount(1);
    const wanted = ["upcoming", "artists", "gallery", "video", "ctaBand", "concerts", "geography", "timeline", "about", "request"];
    const found = await page.evaluate(ids => [...document.querySelectorAll("[id]")].map(e => e.id).filter(id => ids.includes(id)), wanted);
    expect(found).toEqual(wanted.filter(id => found.includes(id)));
    for (const id of ["artists", "gallery", "video", "ctaBand", "concerts", "request"]) expect(found).toContain(id);
  });
}

/** TC-BS-74 · BS-R50: the manifest and every file it names. */
for (const [path, lang] of [["./", "ru"], ["lang-en.html", "en"], ["lang-it.html", "it"]] as const) {
  test(`TC-BS-74 web app manifest ${lang}`, async ({ page, request }) => {
    await page.goto(path);
    const href = await page.locator('link[rel="manifest"]').evaluate(l => (l as HTMLLinkElement).href);
    const m = await (await request.get(href)).json();
    expect(m).toMatchObject({ lang, short_name: "BEST SOUND", display: "standalone", id: "/best-sound/", scope: "/best-sound/" });
    expect(new URL(m.start_url, href).href).toBe(page.url());
    expect(m.icons.map((i: { sizes: string }) => i.sizes)).toEqual(["192x192", "512x512", "512x512"]);
    expect(m.icons.some((i: { purpose?: string }) => i.purpose === "maskable")).toBe(true);
    expect(m.shortcuts).toHaveLength(2);
    for (const pic of [...m.icons, ...m.screenshots] as { src: string; sizes: string }[]) {
      const size = await page.evaluate(src => new Promise<string>((ok, no) => { const i = new Image(); i.onload = () => ok(`${i.naturalWidth}x${i.naturalHeight}`); i.onerror = no; i.src = src; }), pic.src);
      expect(size).toBe(pic.sizes);
    }
  });
}

/** TC-BS-75 · BS-R50: the install button shows only when it can do something. */
test("TC-BS-75 install button", async ({ page }) => {
  await page.goto("./");
  const button = page.locator("#installBtn");
  await expect(button).toBeHidden();
  await page.evaluate(() => {
    const e = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
      prompt: async () => { document.documentElement.dataset.prompted = "yes"; }, userChoice: Promise.resolve({ outcome: "accepted" })
    });
    window.dispatchEvent(e);
  });
  await button.click();
  await expect(page.locator("html")).toHaveAttribute("data-prompted", "yes");
  await expect(button).toBeHidden();
});
test("TC-BS-75b install hint on iPhone", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL: baseURL!, serviceWorkers: "block", userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1", viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await stubTurnstile(page);
  await page.goto("./");
  await page.locator("#installBtn").click();
  await expect(page.locator("#installHelp")).toBeVisible();
  await context.close();
});

/** TC-BS-78 · BS-R53: the face on the first photo is whole and clear of the title. */
test("TC-BS-78 the face is not cut", async ({ page }, info) => {
  const sizes = info.project.name === "phone" ? [[320, 640], [360, 740], [390, 844]] : [[768, 1024], [1024, 768], [1440, 900], [1920, 1080]];
  for (const [width, height] of sizes as [number, number][]) {
    await page.setViewportSize({ width, height });
    await page.goto("./");
    await page.waitForFunction(() => document.querySelector<HTMLImageElement>("#heroSlides picture img")!.naturalWidth > 0);
    const m = await page.evaluate(() => {
      const img = document.querySelector<HTMLImageElement>("#heroSlides picture img")!;
      const box = img.getBoundingClientRect(), css = getComputedStyle(img);
      const [px, py] = css.objectPosition.split(" ").map(v => parseFloat(v) / 100) as [number, number];
      const W = img.naturalWidth, H = img.naturalHeight, scale = Math.max(box.width / W, box.height / H);
      const x = (v: number) => box.left + (box.width - W * scale) * px + v * W * scale, y = (v: number) => box.top + (box.height - H * scale) * py + v * H * scale;
      // The head as shares of the photo: centre and radii.
      const [fx, fy, rx, ry] = img.dataset.face!.split(" ").map(Number) as [number, number, number, number];
      // Letters only: the lines of the title are blocks wider than their text.
      const title: DOMRect[] = [], walk = document.createTreeWalker(document.querySelector(".hero h1")!, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) { const range = document.createRange(); range.selectNodeContents(walk.currentNode); title.push(...range.getClientRects()); }
      const face = { left: x(fx - rx), right: x(fx + rx), top: y(fy - ry), bottom: y(fy + ry) };
      return { face, frame: { left: box.left, right: box.right, bottom: box.bottom }, covered: title.some(t => t.left < face.right && t.right > face.left && t.top < face.bottom - 12 && t.bottom > face.top) };
    });
    const at = `${width}x${height}`;
    expect(m.face.left, at).toBeGreaterThan(Math.max(0, m.frame.left));
    expect(m.face.right, at).toBeLessThan(Math.min(width, m.frame.right));
    expect(m.face.top, at).toBeGreaterThan(60);
    expect(m.face.bottom, at).toBeLessThan(Math.min(height, m.frame.bottom));
    expect(m.covered, at).toBe(false);
  }
});

const controlled = (page: Page) => page.waitForFunction(() => navigator.serviceWorker.controller?.state === "activated");

test.describe("with the service worker", () => {
  test.use({ serviceWorkers: "allow" });

  /** TC-BS-76 · BS-R51: the site opens without a network. */
  test("TC-BS-76 offline", async ({ page, context }) => {
    await page.goto("./");
    await controlled(page);
    await context.setOffline(true);
    for (const path of ["lang-en.html", "privacy.html", "./"]) {
      await page.goto(path);
      await expect(page.locator("h1")).toBeVisible();
      expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).not.toBe("rgba(0, 0, 0, 0)");
    }
    await expect(page.locator("#offlineChip")).toBeVisible();
    await page.locator("#rfName").fill("Анна");
    await page.locator("#rfPhone").fill("+79990000000");
    await page.locator("#requestForm .consent input").check();
    await page.locator("#rfSend").click();
    await expect(page.locator("#rfStatus.is-err")).toContainText("Нет сети");
    await expect(page.locator("#rfName")).toHaveValue("Анна");
    const kept = await page.evaluate(async () => (await Promise.all((await caches.keys()).map(async k => (await (await caches.open(k)).keys()).map(r => r.url)))).flat());
    expect(kept.filter(u => /\.mp4|admin|supabase\.co|cloudflare/.test(u))).toEqual([]);
    await context.setOffline(false);
    await expect(page.locator("#offlineChip")).toBeHidden();
  });

  /** TC-BS-77 · BS-R52: a new version waits for the visitor. A private server plays the deploy. */
  test("TC-BS-77 update on request", async ({ page }) => {
    let release = "one";
    const types: Record<string, string> = { html: "text/html", js: "text/javascript", css: "text/css", svg: "image/svg+xml" };
    const server: Server = createServer(async (req, res) => {
      const name = decodeURIComponent(new URL(req.url!, "http://x").pathname.replace("/best-sound/", "")) || "index.html";
      try {
        let body: Buffer | string = await readFile(root + name);
        if (name === "sw.js") body = body.toString().replace(/const VERSION = "[^"]+"/, `const VERSION = "${release}"`);
        res.writeHead(200, { "content-type": types[name.split(".").pop()!] ?? "application/octet-stream" }).end(body);
      } catch { res.writeHead(404).end(); }
    });
    await new Promise<void>(ok => server.listen(0, "localhost", ok));
    try {
      await page.goto(`http://localhost:${(server.address() as AddressInfo).port}/best-sound/`);
      await controlled(page);
      await expect(page.locator("#updateToast")).toBeHidden();
      await page.locator("#rfName").fill("Анна");
      release = "two";
      await page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration())!.update(); });
      await expect(page.locator("#updateToast")).toBeVisible();
      await expect(page.locator("#rfName")).toHaveValue("Анна");
      // a second tab offers the same version
      const second = await page.context().newPage();
      await stubTurnstile(second);
      await second.goto(page.url());
      await expect(second.locator("#updateToast")).toBeVisible();
      await Promise.all([page.waitForEvent("load"), page.locator("#updateBtn").click()]);
      await controlled(page);
      await Promise.all([second.waitForEvent("load"), second.locator("#updateBtn").click()]);
      await expect(second.locator("#updateToast")).toBeHidden();
      expect((await page.evaluate(() => caches.keys())).filter(k => k.startsWith("bs-shell-"))).toEqual(["bs-shell-two"]);
      await expect(page.locator("#updateToast")).toBeHidden();
    } finally {
      server.closeAllConnections();
      server.close();
    }
  });
});
