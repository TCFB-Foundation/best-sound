/**
 * BS-R23 / UC-BS-13: clips start (muted) when they scroll into view and pause when they leave.
 * Nothing is downloaded before the first start. With motion off there is no autoplay, only the poster.
 */
const root = document.documentElement;
const motionOn = (): boolean => root.dataset.motion !== "off";
const saveData = (): boolean => Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);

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

  const reveal = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) { e.target.querySelector(".video-card")?.classList.add("is-in"); reveal.unobserve(e.target); }
  }, { threshold: 0.15 });

  const watch = new IntersectionObserver(entries => {
    for (const e of entries) {
      const card = e.target.querySelector<HTMLElement>(".video-card")!;
      const video = card.querySelector("video");
      if (!video) continue;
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
