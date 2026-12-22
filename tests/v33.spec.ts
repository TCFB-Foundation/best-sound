import { expect, test, type Page } from "@playwright/test";

type Box = { x: number; y: number; width: number; height: number };

/** Leaves only the light on screen: photos, texts and tints are hidden but keep their places. */
async function lightOnly(page: Page): Promise<Box> {
  // The shader reads performance.now(); the test holds it so a slow machine cannot stretch the gap between two frames.
  await page.addInitScript(() => {
    const real = performance.now.bind(performance);
    const held = window as unknown as { heldTime?: number };
    performance.now = () => held.heldTime ?? real();
  });
  await page.goto("./");
  await page.locator(".stage-light-canvas.is-on").waitFor({ timeout: 20_000 });
  await page.addStyleTag({ content: `
    .hero-bg, .hero-content, .hero-controls, .nav, .sound-toggle, main > :not(.hero) { visibility: hidden !important; }
    body *:not(.hero, .hero *, :has(.hero)) { visibility: hidden !important; }
    .hero::before, .hero::after { display: none !important; }
    .hero { background: #000 !important; }
    .stage-light-canvas { opacity: 1 !important; transition: none !important; }` });
  return page.evaluate(() => {
    const img = document.querySelector<HTMLImageElement>("img.slide[data-face]")!;
    const [x, y, rx, ry] = img.dataset.face!.split(" ").map(Number) as [number, number, number, number];
    const b = img.getBoundingClientRect();
    const k = Math.max(b.width / img.naturalWidth, b.height / img.naturalHeight);
    const w = img.naturalWidth * k, h = img.naturalHeight * k;
    const [px, py] = getComputedStyle(img).objectPosition.split(" ").map(parseFloat) as [number, number];
    const cx = b.left + (b.width - w) * px / 100 + x * w, cy = b.top + (b.height - h) * py / 100 + y * h;
    return { x: cx - rx * w, y: cy - ry * h, width: 2 * rx * w, height: 2 * ry * h };
  });
}

/** Holds the shader clock at `ms` and waits until that moment is drawn. */
async function holdTime(page: Page, ms: number) {
  await page.evaluate(async t => {
    (window as unknown as { heldTime?: number }).heldTime = t;
    for (let i = 0; i < 4; i++) await new Promise(r => requestAnimationFrame(r));
  }, ms);
}

/** Pixel brightness (0–255) of a part of the page. */
async function brightness(page: Page, clip: Box) {
  const png = (await page.screenshot({ clip })).toString("base64");
  return page.evaluate(async src => {
    const img = new Image();
    img.src = `data:image/png;base64,${src}`;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.width; c.height = img.height;
    const g = c.getContext("2d")!;
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    return { width: c.width, values: Array.from({ length: d.length / 4 }, (_, i) => Math.max(d[i * 4]!, d[i * 4 + 1]!, d[i * 4 + 2]!)) };
  }, png);
}

/** Small spots clearly brighter than the light around them. */
function motes({ width, values }: { width: number; values: number[] }) {
  const found: [number, number][] = [];
  const height = values.length / width;
  for (let y = 6; y < height - 6; y++) for (let x = 6; x < width - 6; x++) {
    const v = values[y * width + x]!;
    const around = [values[(y - 6) * width + x]!, values[(y + 6) * width + x]!, values[y * width + x - 6]!, values[y * width + x + 6]!];
    if (v - Math.max(...around) > 24 && !found.some(([a, b]) => Math.hypot(a - x, b - y) < 8)) found.push([x, y]);
  }
  return found;
}

test.describe("BS-R55 stage light", () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== "desktop", "the light is shown on wide screens"));

  /** TC-BS-80 · BS-R55 · SC-BS-06 */
  test("TC-BS-80 beams pass behind the singer, not over the face", async ({ page }) => {
    const face = await lightOnly(page);
    const inFace = await brightness(page, { x: face.x + face.width * .15, y: face.y + face.height * .15, width: face.width * .7, height: face.height * .7 });
    const beside = await brightness(page, { x: face.x - 260, y: 0, width: 260, height: face.y + face.height * .5 });
    expect(Math.max(...inFace.values), "light on the face").toBeLessThanOrEqual(6);
    expect(Math.max(...beside.values), "light next to the head").toBeGreaterThan(60);
  });

  /** TC-BS-81 · BS-R55 · SC-BS-06 */
  test("TC-BS-81 dust floats instead of blinking", async ({ page }) => {
    const face = await lightOnly(page);
    const clip = { x: face.x - 260, y: 0, width: 260, height: 560 };
    await holdTime(page, 60_000);
    const first = motes(await brightness(page, clip));
    await holdTime(page, 60_550);
    const second = motes(await brightness(page, clip));
    expect(second.length, "motes are visible").toBeGreaterThan(2);
    const kept = second.filter(([x, y]) => first.some(([a, b]) => Math.hypot(a - x, b - y) <= 16));
    expect(kept.length / second.length, "motes stay near their places").toBeGreaterThanOrEqual(.6);
  });
});
