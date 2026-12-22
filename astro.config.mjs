// @ts-check
import { defineConfig } from "astro/config";
import { csp } from "./scripts/csp.mjs";
import { pwa } from "./pwa/integration.mjs";

// GitHub Pages: https://tcfb-foundation.github.io/best-sound/
// build.format "file" keeps the historic URLs: /lang-en.html, /lang-it.html, /privacy.html
export default defineConfig({
  site: "https://tcfb-foundation.github.io",
  base: "/best-sound",
  build: { format: "file" },
  trailingSlash: "ignore",
  integrations: [csp(), pwa()], // csp first: sw.js counts its version from the finished pages
  image: {
    // AVIF/WebP are produced by <Picture> at build time with sharp
    responsiveStyles: false
  }
});
