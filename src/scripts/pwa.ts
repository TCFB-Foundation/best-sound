/** BS-R50…R52 · UC-BS-25: install button, offline message, update on the visitor's word. */
import { $ } from "./types";

interface InstallPromptEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> }

export function initPwa(): void {
  initInstall();
  initNetwork();
  if (import.meta.env.PROD && "serviceWorker" in navigator) {
    if (document.readyState === "complete") void register();
    else window.addEventListener("load", () => void register(), { once: true });
  }
}

function initInstall(): void {
  const button = $("installBtn"), help = $("installHelp");
  if (matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone) return;
  let offer: InstallPromptEvent | null = null;
  window.addEventListener("beforeinstallprompt", e => {
    e.preventDefault();
    offer = e as InstallPromptEvent;
    button.hidden = false;
  });
  window.addEventListener("appinstalled", () => { offer = null; button.hidden = true; });
  // Safari on iPhone and iPad has no install prompt; a recent iPad calls itself a Mac.
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);
  if (ios) button.hidden = false;
  button.addEventListener("click", async () => {
    if (!offer) { help.togglePopover?.(); return; }
    const current = offer;
    offer = null; // a prompt works once
    await current.prompt();
    await current.userChoice;
    button.hidden = true;
  });
}

function initNetwork(): void {
  const chip = $("offlineChip");
  const sync = () => { chip.hidden = navigator.onLine; };
  window.addEventListener("online", sync);
  window.addEventListener("offline", sync);
  sync();
}

async function register(): Promise<void> {
  const base = import.meta.env.BASE_URL.replace(/\/?$/, "/");
  let registration: ServiceWorkerRegistration | undefined;
  try { registration = await navigator.serviceWorker.register(`${base}sw.js`, { scope: base, updateViaCache: "none" }); }
  catch { return; } // blocked by the browser: the site works as an ordinary page
  if (!registration) return; // the same, but without an error
  const reg = registration;

  const toast = $("updateToast");
  let accepted = false;
  const offerUpdate = () => { if (reg.waiting && navigator.serviceWorker.controller) toast.hidden = false; };
  const watch = (worker: ServiceWorker | null) => worker?.addEventListener("statechange", () => { if (worker.state === "installed") offerUpdate(); });
  offerUpdate();
  watch(reg.installing);
  reg.addEventListener("updatefound", () => watch(reg.installing));
  $("updateBtn").addEventListener("click", () => {
    accepted = true;
    if (!reg.waiting) { location.reload(); return; } // another tab has already switched to the new version
    reg.waiting.postMessage({ type: "activate" });
    setTimeout(() => location.reload(), 5000); // a busy old worker may keep the new one waiting: a reload lets it in
  });
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (accepted) location.reload(); });

  // An installed app can stay open for days: look for a new version when it comes back to the screen.
  let checked = Date.now();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible" || Date.now() - checked < 3_600_000) return;
    checked = Date.now();
    reg.update().catch(() => { /* offline */ });
  });

  const ready = await navigator.serviceWorker.ready;
  const urls = performance.getEntriesByType("resource").map(e => e.name).filter(u => u.startsWith(`${location.origin}${base}_astro/`));
  ready.active?.postMessage({ type: "keep", urls });
}
