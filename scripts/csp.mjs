// @ts-check
import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const DATABASE = "https://iplvdbvtgvahbaddcbhu.supabase.co";
const TURNSTILE = "https://challenges.cloudflare.com";

/**
 * BS-R80: tells the browser which scripts and addresses a page may use, so that foreign code put into a page does not run.
 * GitHub Pages cannot send headers, hence a <meta>. Inline scripts are allowed by their hash.
 * @returns {import("astro").AstroIntegration}
 */
export function csp() {
  return {
    name: "best-sound-csp",
    hooks: {
      "astro:build:done": async ({ dir, logger }) => {
        const root = fileURLToPath(dir);
        const pages = (await readdir(root)).filter(f => f.endsWith(".html"));
        for (const page of pages) {
          const html = await readFile(root + page, "utf8");
          const human = html.includes(`${TURNSTILE}/`); // only pages with the request form
          const inline = [...html.matchAll(/<script(?![^>]*\ssrc=)([^>]*)>([\s\S]*?)<\/script>/g)].filter(m => !/type="application\/(ld\+)?json"/.test(m[1] ?? ""));
          const hashes = inline.map(m => `'sha256-${createHash("sha256").update(m[2] ?? "").digest("base64")}'`);
          const policy = [
            "default-src 'self'",
            `script-src 'self' ${[...new Set(hashes)].join(" ")}${human ? ` ${TURNSTILE}` : ""}`,
            "style-src 'self' 'unsafe-inline'",
            `img-src 'self' data: blob: ${DATABASE}`,
            `connect-src 'self' ${DATABASE}`,
            `frame-src 'self'${human ? ` ${TURNSTILE}` : ""}`,
            "object-src 'none'", "base-uri 'none'", "form-action 'self'"
          ].join("; ");
          const place = '<meta charset="utf-8">';
          if (!html.includes(place)) throw new Error(`${page}: no place for the security policy`);
          await writeFile(root + page, html.replace(place, `${place}<meta http-equiv="Content-Security-Policy" content="${policy}">`));
        }
        logger.info(`security policy in ${pages.length} pages`);
      }
    }
  };
}
