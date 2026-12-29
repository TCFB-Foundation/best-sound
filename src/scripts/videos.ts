/**
 * BS-R23 / UC-BS-13: clips start (muted) when they scroll into view and pause when they leave.
 * Nothing is downloaded before the first start. With motion off there is no autoplay, only the poster.
 */
const root = document.documentElement;
const motionOn = (): boolean => root.dataset.motion !== "off";
const saveData = (): boolean => Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);

let introActive = false;

/** BS-R31: the Istanbul clip plays with sound as the page opens; if the browser refuses, the first gesture unlocks it. */
function startIntro(): void {
  const video = document.querySelector<HTMLVideoElement>("video[data-intro]");
  const fab = document.getElementById("soundFab");
  if (!video || video.closest("[data-block-off]") || !fab || !motionOn() || saveData()) return;
  const text = fab.querySelector("[data-sound-text]");
  const sync = () => {
    fab.setAttribute("aria-pressed", String(!video.muted && !video.paused));
    if (text) text.textContent = !video.muted && !video.paused ? fab.dataset.on ?? "" : fab.dataset.off ?? "";
  };
  const unlock = () => {
    if (video.closest("[data-block-off]")) { off(); return; } // BS-R63: the section was taken off the page
    const wasPlaying = !video.paused;
    video.muted = false;
    // A scroll by touch is not yet "a gesture" for the browser: keep listening until one is.
    video.play().then(() => { introActive = true; off(); sync(); }).catch(() => {
      video.muted = true;
      if (wasPlaying) void video.play().catch(() => { /* poster stays */ });
      sync();
    });
  };
  const events = ["pointerdown", "keydown", "touchend"] as const;
  const off = () => events.forEach(ev => window.removeEventListener(ev, unlock));
  introActive = true;
  fab.hidden = false;
  // The button must never cover the footer controls (BS-NF08): hide it while the footer is on screen.
  const footer = document.querySelector(".footer");
  if (footer) new IntersectionObserver(es => fab.classList.toggle("is-away", es.some(e => e.isIntersecting))).observe(footer);
  // BS-R92: on a phone a silent button does not lie on the form either. While sound plays it stays as a small round one at the right, to switch it off.
  const request = document.getElementById("request");
  if (request) new IntersectionObserver(es => fab.classList.toggle("is-form", es.at(-1)!.isIntersecting), { rootMargin: "0px 0px -60px" }).observe(request);
  video.muted = false;
  video.volume = 0.8;
  video.play().then(() => { off(); sync(); }).catch(() => {
    // BS-D71: nothing is played (or downloaded) behind the edge of the screen; BS-R23 takes over when it is seen.
    introActive = false;
    video.muted = true;
    events.forEach(ev => window.addEventListener(ev, unlock, { once: false, passive: true }));
    sync();
  });
  fab.addEventListener("click", ev => {
    ev.stopPropagation();
    if (video.paused || video.muted) { introActive = true; video.muted = false; void video.play().then(sync).catch(sync); }
    else { video.muted = true; }
    off();
    sync();
  });
  video.addEventListener("volumechange", sync);
  video.addEventListener("play", sync);
  video.addEventListener("pause", sync);
}

export function initVideos(): void {
  const grid = document.getElementById("videoGrid");
  if (!grid) return;
  const cells = [...grid.querySelectorAll<HTMLElement>(".video-cell")];
  const cards = cells.map(c => c.querySelector<HTMLElement>(".video-card")!);
  grid.dataset.ready = "true";
  cards.forEach((card, i) => card.style.setProperty("--i", String(i)));

  const play = (card: HTMLElement, video: HTMLVideoElement) => {
    if (!motionOn() || saveData() || document.hidden) return;
    video.preload = "auto";
    void video.play().catch(() => { /* the browser refused autoplay: the poster and controls remain */ });
  };

  const begin = () => startIntro();
  if (document.readyState === "complete") begin();
  else window.addEventListener("load", begin, { once: true });

  const reveal = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) { e.target.querySelector(".video-card")?.classList.add("is-in"); reveal.unobserve(e.target); }
  }, { threshold: 0.15 });

  const watch = new IntersectionObserver(entries => {
    for (const e of entries) {
      const card = e.target.querySelector<HTMLElement>(".video-card")!;
      const video = card.querySelector("video");
      if (!video) continue;
      if (video.hasAttribute("data-intro") && introActive) continue; // keeps playing while scrolling
      if (e.isIntersecting) play(card, video);
      else video.pause();
    }
  }, { threshold: 0.55 });

  cells.forEach((cell, i) => {
    const card = cards[i]!;
    const video = card.querySelector("video");
    reveal.observe(cell);
    watch.observe(cell);
    video?.addEventListener("play", () => card.classList.add("is-playing"));
    video?.addEventListener("pause", () => card.classList.remove("is-playing"));
  });

  document.addEventListener("visibilitychange", () => { if (document.hidden) cards.forEach(c => c.querySelector("video")?.pause()); });
  new MutationObserver(() => {
    if (!motionOn()) cards.forEach(c => c.querySelector("video")?.pause());
  }).observe(root, { attributes: true, attributeFilter: ["data-motion"] });
}
