import { defineConfig, devices } from "@playwright/test";

// Runs against the production build served by `astro preview` (BS-NF04).
export default defineConfig({
  testDir: "tests",
  timeout: 30_000,
  fullyParallel: true,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: "http://localhost:4321/best-sound/", trace: "off", serviceWorkers: "block" },
  webServer: { command: "node tests/serve.mjs", url: "http://localhost:4321/best-sound/", reuseExistingServer: !process.env.CI, timeout: 60_000 },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "phone", use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } }
  ]
});
