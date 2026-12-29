import { expect, test } from "@playwright/test";

/** TC-BS-154 · BS-R99 · SC-BS-63: everything on a page is in its language. */
for (const [path, lang, note] of [["./", "ru", ""], ["lang-en.html", "en", "(in Russian)"], ["lang-it.html", "it", "(in russo)"]] as const) {
  test(`TC-BS-154 translation of the ${lang} page`, async ({ page }) => {
    await page.goto(path);
    const alt = await page.locator('meta[property="og:image:alt"]').getAttribute("content");
    expect(/[а-яё]/i.test(alt!)).toBe(lang === "ru");
    await expect(page.locator(".cf-turnstile")).toHaveAttribute("data-language", lang);
    for (const file of ["privacy.html", "terms.html"]) {
      const link = page.locator(`.footer-meta a[href$="${file}"]`);
      await expect(link).toHaveAttribute("hreflang", "ru");
      expect((await link.textContent())!.includes("(in ")).toBe(note !== "");
      if (note) await expect(link).toContainText(note);
    }
    const genres = (await page.locator(".artist-card .card-overline").allTextContents()).join(" | ");
    const body = await page.evaluate(() => { const copy = document.body.cloneNode(true) as HTMLElement; copy.querySelectorAll("script").forEach(s => s.remove()); return copy.textContent!; });
    if (lang === "ru") expect(genres).not.toMatch(/[a-z]/i);
    if (lang === "en") expect(body).toContain("Veliky Novgorod");
    if (lang === "en") expect(body).not.toContain("Velikiy");
    if (lang === "it") expect(body).toContain("Kazan'");
  });
}
