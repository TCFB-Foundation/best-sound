import { expect, test } from "@playwright/test";
import { stubTurnstile } from "./turnstile";

/** TC-BS-134 · BS-R86 · SC-BS-51: faces, answers and the way back on a phone. */
test("TC-BS-134 nothing is covered or cut on a phone", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "phone layout");
  await stubTurnstile(page);
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    for (const path of ["./", "lang-en.html", "lang-it.html"]) {
      await page.goto(path);
      const free = await page.locator(".artist-card").evaluateAll(cards => cards.map(card => {
        const box = card.getBoundingClientRect(), text = card.querySelector(".card-content")!.getBoundingClientRect();
        return (text.top - box.top) / box.height;
      }));
      expect(Math.min(...free), `${path} ${width}`).toBeGreaterThan(0.5);
      for (const id of ["#rfArtist", "#rfType"]) {
        const cut = await page.locator(id).evaluate(el => {
          const select = el as HTMLSelectElement, style = getComputedStyle(select);
          const pen = document.createElement("canvas").getContext("2d")!;
          pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
          const room = select.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
          return [...select.options].filter(o => pen.measureText(o.text).width > room).map(o => o.text);
        });
        expect(cut, `${path} ${width} ${id}`).toEqual([]);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    }
    await page.goto("privacy.html");
    expect((await page.locator(".nav-back").boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
});
