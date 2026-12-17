# Improvement proposals — BEST SOUND

These are proposed improvements for the existing multilingual concert-agency website.

## Status (17 Dec 2026, v2.0)
- Done: photos from sound-agency.ru stored in the repo; AVIF/WebP in several widths generated at build time (`astro:assets` + sharp).
- Done: contacts and privacy text updated (no third-party requests at runtime, localStorage only for the animation switch). Legal operator details still to be supplied by the agency.
- Done: archive vs. upcoming separated automatically by date; upcoming dates (Safina 2027) taken from the official site; past dates hide on the visitor's side, the archive refreshes on the weekly CI rebuild.
- Done: responsive layout, keyboard navigation, focus return, language switching and reduced motion covered by Playwright (TC-BS-01…14, 80 checks).
- Done: images optimised; Three.js loaded only on wide screens with WebGL and animations on; GSAP bundle ~47 KB gzip.
- Done: content editing via JSON content collections with a schema, validated in CI (UC-BS-05). A hosted CMS is not needed yet.
- Done: GSAP reveals/counters and a GLSL stage-light shader (Three.js) with reduced-motion and switch fallbacks.
- Done: TypeScript (strict) via Astro.
- Open: Lighthouse/field performance measurement after deployment; confirm photo rights; confirm "November 31, 2026 — Kirov" with the agency.

## High priority
- Replace externally hosted artist photographs with approved assets or confirm usage rights and hosting terms, as described in CONTENT_REQUEST.md and the README.
- Verify contact details, privacy information and client-approved content before commercial handover.
- Keep the existing tour archive clearly distinguished from current events. Publish new dates only after confirmation.
- Check responsive layouts, keyboard navigation, focus states, language switching and reduced-motion behavior.

## Next
- Measure loading performance; optimize approved images and defer nonessential visual effects.
- Add browser smoke tests for search, artist cards, tour details, navigation and all three languages.
- Consider a simple content editing workflow or headless CMS if staff need to update artists and events without developer help. Document roles and access control.
- Explore restrained GSAP or shader-based lighting effects where they support the design, with low-motion and mobile fallbacks.

## Technology
The existing static HTML, CSS and JavaScript are appropriate for the current site. TypeScript can help if interaction grows; Rust is not required. Any form or CMS integration needs server-side validation and a secure deployment.
