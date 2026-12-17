# Improvement proposals — BEST SOUND

These are proposed improvements for the existing multilingual concert-agency website.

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
