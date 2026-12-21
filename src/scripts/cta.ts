/**
 * BS-R48 · UC-BS-24: the way to the organisers.
 * The bottom bar (narrow screens) shows after the first screen and leaves once the form is reached.
 */
import { $ } from "./types";

export function initCtaBar(): void {
  const bar = $("ctaBar"), hero = $("home"), form = $("request");
  const seen = { hero: true, form: false };
  const sync = () => {
    const show = !seen.hero && !seen.form;
    bar.classList.toggle("is-shown", show);
    bar.inert = !show;
    document.documentElement.classList.toggle("has-cta-bar", show);
  };
  new IntersectionObserver(([e]) => { if (e) seen.hero = e.isIntersecting; sync(); }, { rootMargin: "-35% 0px 0px 0px" }).observe(hero);
  // Below the form counts as reached too: the footer needs no bar.
  new IntersectionObserver(([e]) => { if (e) seen.form = e.isIntersecting || e.boundingClientRect.top < 0; sync(); }).observe(form);
}

/** From the artist or tour window: go to the form with the artist already chosen. */
export function goToRequest(artistId: string): void {
  const select = $("rfArtist") as HTMLSelectElement;
  select.value = artistId;
  const title = $("requestTitle");
  title.focus({ preventScroll: true });
  $("request").scrollIntoView({ behavior: document.documentElement.dataset.motion === "off" ? "auto" : "smooth" });
}
