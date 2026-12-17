/**
 * BS-R10 / BS-NF03 / UC-BS-07: GSAP section reveals, hero title and counters,
 * plus the GLSL stage light. Everything is undone when motion is switched off.
 * <html data-motion="on|off"> is set before first paint by the inline script in Layout.astro.
 */
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

let ctx: gsap.Context | null = null;
let stopLight: (() => void) | null = null;
let lightRequest = 0;

const root = document.documentElement;
const isOn = () => root.dataset.motion !== "off";

function startGsap() {
  ctx = gsap.context(() => {
    const title = document.querySelectorAll("[data-hero-title] span");
    gsap.from(title, { yPercent: 60, opacity: 0, duration: 1.1, ease: "power4.out", stagger: 0.12 });
    gsap.from(".hero-eyebrow, .hero-hint, .hero-description, .hero-actions", { y: 18, opacity: 0, duration: 0.8, ease: "power2.out", stagger: 0.08, delay: 0.25 });

    ScrollTrigger.batch("[data-reveal]", {
      start: "top 88%",
      once: true,
      onEnter: batch => gsap.to(batch, { y: 0, opacity: 1, duration: 0.9, ease: "power3.out", stagger: 0.12, overwrite: true })
    });
    // Hide only what is still below the fold, so nothing visible blinks.
    gsap.utils.toArray<HTMLElement>("[data-reveal]").forEach(el => {
      if (el.getBoundingClientRect().top > window.innerHeight * 0.88) gsap.set(el, { opacity: 0, y: 36 });
    });

    const fmt = new Intl.NumberFormat(root.lang);
    gsap.utils.toArray<HTMLElement>("[data-count]").forEach(el => {
      const target = Number(el.dataset.count);
      const suffix = el.dataset.suffix ?? "";
      const counter = { v: 0 };
      gsap.to(counter, {
        v: target,
        duration: 1.8,
        ease: "power2.out",
        scrollTrigger: { trigger: el, start: "top 92%", once: true },
        onUpdate: () => { el.textContent = fmt.format(Math.round(counter.v)) + suffix; },
        onComplete: () => { el.textContent = fmt.format(target) + suffix; }
      });
    });
  });
}

/** Three.js is loaded only where the light is shown: wide screen, WebGL, motion on. */
async function startLight() {
  const host = document.getElementById("stageLight");
  if (!host || !window.matchMedia("(min-width: 900px)").matches) return;
  const probe = document.createElement("canvas");
  if (!(probe.getContext("webgl2") || probe.getContext("webgl"))) return;
  const request = ++lightRequest;
  const { mountStageLight } = await import("./stage-light");
  if (request !== lightRequest || !isOn()) return; // switched off while loading
  stopLight = mountStageLight(host);
}

function stopAll() {
  lightRequest++;
  stopLight?.();
  stopLight = null;
  ctx?.revert();
  ctx = null;
  // Make sure every animated element ends visible and in place.
  gsap.set("[data-reveal], [data-hero-title] span, .hero-eyebrow, .hero-hint, .hero-description, .hero-actions", { clearProps: "all" });
  document.querySelectorAll<HTMLElement>("[data-count]").forEach(el => {
    el.textContent = new Intl.NumberFormat(root.lang).format(Number(el.dataset.count)) + (el.dataset.suffix ?? "");
  });
}

function apply() {
  stopAll();
  if (isOn()) { startGsap(); void startLight(); }
}

export function initMotionToggle(): void {
  const button = document.getElementById("motionToggle");
  const label = button?.querySelector("[data-motion-state]");
  const sync = () => {
    button?.setAttribute("aria-pressed", String(isOn()));
    if (label && button) label.textContent = isOn() ? button.dataset.on ?? "on" : button.dataset.off ?? "off";
  };
  button?.addEventListener("click", () => {
    root.dataset.motion = isOn() ? "off" : "on";
    try { localStorage.setItem("bs-motion", root.dataset.motion); } catch { /* private mode */ }
    sync();
    apply();
  });
  // Follow a system change only if the visitor never chose explicitly.
  window.matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", e => {
    let stored: string | null = null;
    try { stored = localStorage.getItem("bs-motion"); } catch { /* ignore */ }
    if (stored) return;
    root.dataset.motion = e.matches ? "off" : "on";
    sync();
    apply();
  });
  sync();
  apply();
}
