// @ts-check
import { defineConfig } from "astro/config";

// GitHub Pages: https://tcfb-foundation.github.io/best-sound/
// build.format "file" keeps the historic URLs: /lang-en.html, /lang-it.html, /privacy.html
export default defineConfig({
  site: "https://tcfb-foundation.github.io",
  base: "/best-sound",
  build: { format: "file" },
  trailingSlash: "ignore",
  image: {
    // AVIF/WebP are produced by <Picture> at build time with sharp
    responsiveStyles: false
  }
});
