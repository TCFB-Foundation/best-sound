/**
 * BS-R21 / BS-R22 / UC-BS-12: cross-fading photo slideshows.
 * A container with [data-slideshow] holds children `.slide`; the one with `.is-current` is visible.
 * Extra frames stay `display:none` (no download) until the page is idle, so the first paint is unaffected.
 * Everything stops with the «Анимации» switch, `prefers-reduced-motion`, Save-Data, a hidden tab,
 * and (for cards) pointer hover or keyboard focus.
 */
const root = document.documentElement;

type Show = {
  el: HTMLElement;
  slides: HTMLElement[];
  dots: HTMLElement[];
  index: number;
  interval: number;
  offset: number;
  hold: boolean;
  visible: boolean;
  timer: number | undefined;
};

const shows: Show[] = [];
let ready = false;

const saveData = (): boolean => {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return Boolean(c?.saveData);
};
const motionOn = (): boolean => root.dataset.motion !== "off" && !saveData();
const running = (s: Show): boolean => ready && motionOn() && !document.hidden && !s.hold && s.visible;

function show(s: Show, to: number): void {
  const next = (to + s.slides.length) % s.slides.length;
  s.slides.forEach((slide, i) => slide.classList.toggle("is-current", i === next));
  s.dots.forEach((dot, i) => {
    if (i === next) dot.setAttribute("aria-current", "true");
    else dot.removeAttribute("aria-current");
  });
  s.index = next;
}

function schedule(s: Show, delay: number): void {
  window.clearTimeout(s.timer);
  s.timer = undefined;
  if (!running(s)) return;
  s.timer = window.setTimeout(() => {
    if (running(s)) show(s, s.index + 1);
    schedule(s, s.interval);
  }, delay);
}

function refresh(): void {
  const on = motionOn();
  if (ready && on) document.querySelectorAll(".slide").forEach(n => n.classList.add("is-ready"));
  for (const s of shows) {
    if (!on && s.index !== 0) show(s, 0);
    schedule(s, s.interval);
  }
  syncControls();
}

function syncControls(): void {
  document.querySelectorAll<HTMLElement>("[data-slide-controls]").forEach(box => {
    box.hidden = !(ready && motionOn());
  });
}

function bindDots(s: Show): void {
  s.dots[0]?.setAttribute("aria-current", "true");
  s.dots.forEach((dot, i) => dot.addEventListener("click", () => { show(s, i); schedule(s, s.interval); }));
}

function setup(el: HTMLElement): void {
  const slides = [...el.querySelectorAll<HTMLElement>(".slide")];
  if (slides.length < 2) return;
  const host = el.closest("section") ?? el;
  const dots = [...host.querySelectorAll<HTMLElement>("[data-slide-dot]")];
  const s: Show = {
    el, slides, dots, index: 0, hold: false, visible: false, timer: undefined,
    interval: Number(el.dataset.interval) || 6000,
    offset: Number(el.dataset.offset) || 0
  };
  shows.push(s);
  bindDots(s);
  if (el.matches("button, a")) {
    const hold = (v: boolean) => () => { s.hold = v; schedule(s, s.interval); };
    el.addEventListener("pointerenter", hold(true));
    el.addEventListener("pointerleave", hold(false));
    el.addEventListener("focus", hold(true));
    el.addEventListener("blur", hold(false));
  }
  new IntersectionObserver(entries => {
    for (const e of entries) { s.visible = e.isIntersecting; schedule(s, s.interval + s.offset * (s.index === 0 ? 1 : 0)); }
  }, { threshold: 0.25 }).observe(el);
}

/** BS-R42, BS-R63: the frames of a card or of the first screen were replaced; start again from the first one. */
export function resetSlideshow(el: HTMLElement): void {
  const s = shows.find(x => x.el === el);
  if (s) {
    s.slides = [...el.querySelectorAll<HTMLElement>(".slide")];
    s.index = 0;
    const box = s.dots[0]?.parentElement;
    if (box) {
      const sample = s.dots[0]!;
      s.dots = s.slides.map((_, i) => {
        const dot = sample.cloneNode(true) as HTMLElement;
        dot.removeAttribute("aria-current");
        dot.dataset.slideDot = String(i);
        dot.setAttribute("aria-label", (sample.getAttribute("aria-label") ?? "").replace(/\d+ \/ \d+/, `${i + 1} / ${s.slides.length}`));
        return dot;
      });
      box.replaceChildren(...s.dots);
      bindDots(s);
    }
  } else setup(el);
  refresh();
}

export function initSlideshows(): void {
  document.querySelectorAll<HTMLElement>("[data-slideshow]").forEach(setup);
  document.addEventListener("visibilitychange", refresh);
  new MutationObserver(refresh).observe(root, { attributes: true, attributeFilter: ["data-motion"] });
  const start = () => {
    if (ready) return;
    ready = true;
    refresh();
  };
  // Load the extra frames only when the page is idle (after the first screen is painted).
  const idle = () => { window.setTimeout(start, 1200); };
  if (document.readyState === "complete") idle();
  else window.addEventListener("load", idle, { once: true });
}
