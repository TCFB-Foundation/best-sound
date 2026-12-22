// @ts-check
import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

/** Pages that open offline (BS-R51). The admin page is left out on purpose. */
const PAGES = ["index.html", "lang-en.html", "lang-it.html", "privacy.html", "consent.html", "terms.html"];

/**
 * Writes dist/sw.js: the list of files for offline use and a version made from their content.
 * @returns {import("astro").AstroIntegration}
 */
export function pwa() {
  return {
    name: "best-sound-pwa",
    hooks: {
      "astro:build:done": async ({ dir, logger }) => {
        const root = fileURLToPath(dir);
        const html = (await Promise.all(PAGES.map(p => readFile(root + p, "utf8")))).join("\n");
        // Only code the public pages name themselves: lazy chunks and photos are kept when they are first used.
        const code = (await readdir(`${root}_astro`)).filter(f => /\.(css|js)$/.test(f));
        const used = new Set(code.filter(f => html.includes(f)));
        for (const f of [...used]) {
          const text = await readFile(`${root}_astro/${f}`, "utf8");
          for (const other of code) if (new RegExp(`(?:from|import)\\s*["']\\./${other.replace(/[.$]/g, "\\$&")}["']`).test(text)) used.add(other);
        }
        const fonts = (await readdir(`${root}assets/fonts`)).filter(f => f.endsWith(".woff2")).map(f => `assets/fonts/${f}`);
        const files = [...PAGES, ...[...used].sort().map(f => `_astro/${f}`), ...fonts, "assets/favicon.svg", "assets/pwa/icon-192.png"];
        const template = await readFile(new URL("./sw.js", import.meta.url), "utf8");
        const hash = createHash("sha256").update(template);
        for (const f of files) hash.update(f).update(await readFile(root + f));
        const list = files.map(f => (f === "index.html" ? "./" : f));
        await writeFile(`${root}sw.js`, template.replace("__VERSION__", hash.digest("hex").slice(0, 12)).replace("__PRECACHE__", JSON.stringify(list)));
        logger.info(`sw.js: ${files.length} files for offline use`);
      }
    }
  };
}
