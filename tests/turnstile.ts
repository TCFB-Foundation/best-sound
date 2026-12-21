import type { Page } from "@playwright/test";

/** BS-R39: Turnstile is stubbed in tests. The real widget rejects the test origin (error 110200) and would make network calls. */
export const TURNSTILE_HOST = "challenges.cloudflare.com";
const STUB = `document.querySelectorAll(".cf-turnstile").forEach(el => { const i = document.createElement("input"); i.type = "hidden"; i.name = "cf-turnstile-response"; i.value = "test-token"; el.appendChild(i); });`;

export async function stubTurnstile(page: Page): Promise<void> {
  await page.route(`**/${TURNSTILE_HOST}/**`, route => route.fulfill({ status: 200, contentType: "application/javascript", body: STUB }));
}
