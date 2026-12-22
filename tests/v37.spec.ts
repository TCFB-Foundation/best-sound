import { existsSync, readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

/** TC-BS-91 · BS-R62 · SC-BS-32 · UC-BS-28. How the letter looks in a real mailbox is checked by hand (TC-BS-92). */
const html = readFileSync("supabase/templates/admin-link.html", "utf8");
const SITE = "https://tcfb-foundation.github.io/best-sound/";

test("TC-BS-91 the sign-in letter is in Russian and English and fits the screen", async ({ page }) => {
  await page.route(/github\.io/, route => route.fulfill({ path: "public/assets/mail/header.jpg" }));
  await page.setContent(html);
  await expect(page.locator('td[lang="ru"] a')).toHaveText("Открыть админку");
  await expect(page.locator('td[lang="en"] a')).toHaveText("Open the admin page");
  for (const link of await page.locator("td[lang] a").all()) {
    await expect(link).toHaveAttribute("href", "{{ .ConfirmationURL }}");
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
});

test("TC-BS-91 the letter has no scripts and its picture is on the site", () => {
  expect(html).not.toMatch(/<script|<style|\son\w+=/i);
  expect([...html.matchAll(/\{\{.*?\}\}/g)].map(m => m[0])).toEqual(["{{ .ConfirmationURL }}", "{{ .ConfirmationURL }}"]);
  const pictures = [...html.matchAll(/<img[^>]+src="([^"]+)"/g)].map(m => m[1]);
  expect(pictures).toHaveLength(1);
  expect(pictures[0].startsWith(SITE)).toBe(true);
  expect(existsSync(`dist/${pictures[0].slice(SITE.length)}`)).toBe(true);
});
