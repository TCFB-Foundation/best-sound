import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { stubTurnstile } from "./turnstile";

const HOME = "https://tcfb-foundation.github.io/best-sound/";

/** TC-BS-131 · BS-R83 · SC-BS-50, UC-BS-38: search engines learn the name of the agency and its other spellings. */
test("TC-BS-131 every language page names the agency for search engines", async ({ page }) => {
  await stubTurnstile(page);
  for (const [path, lang] of [["./", "ru"], ["lang-en.html", "en"], ["lang-it.html", "it"]] as const) {
    await page.goto(path);
    await expect(page).toHaveTitle(/BEST SOUND/);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /BEST SOUND/);
    await expect(page.locator(".footer-meta")).toContainText("BEST SOUND");
    if (lang === "ru") {
      await expect(page.locator('meta[name="google-site-verification"]')).toHaveAttribute("content", /^[\w-]{43}$/);
      await expect(page).toHaveTitle(/Бест Саунд/);
      await expect(page.locator(".footer-meta")).toContainText("Бест Саунд");
    }
    const graph = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!)["@graph"];
    const [agency, site, self] = graph;
    expect([agency["@type"], site["@type"], self["@type"]]).toEqual(["Organization", "WebSite", "WebPage"]);
    for (const item of [agency, site]) {
      expect(item).toMatchObject({ name: "BEST SOUND", url: HOME });
      expect(item.alternateName).toEqual(expect.arrayContaining(["BestSound", "Бест Саунд"]));
    }
    expect(self).toMatchObject({ inLanguage: lang, url: await page.locator('link[rel="canonical"]').getAttribute("href") });
    expect((await page.request.get(agency.logo.replace(HOME, "./"))).status()).toBe(200);
  }
  await page.goto("admin.html");
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

/** TC-BS-132 · BS-R84: the notice to Yandex and Bing is made but not sent. */
test("TC-BS-132 the notice to search engines names real pages and the right key", async ({ request }) => {
  const notice = JSON.parse(execFileSync("node", ["scripts/indexnow.mjs", "--print"], { encoding: "utf8" }));
  expect(notice.host).toBe("tcfb-foundation.github.io");
  expect(await (await request.get(notice.keyLocation.replace(HOME, "./"))).text()).toBe(notice.key);
  const map = await (await request.get("sitemap.xml")).text();
  expect(map).toContain('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"'); // the standard name, with http: Google refuses another one
  expect(notice.urlList).toEqual([...map.matchAll(/<loc>(.+?)<\/loc>/g)].map(m => m[1]));
  for (const url of notice.urlList) {
    expect(url.startsWith(HOME)).toBe(true);
    expect((await request.get(url.replace(HOME, "./"))).status(), url).toBe(200);
  }
});
