import { $, type SiteData } from "./types";
import { initUpcoming } from "./upcoming";
import { initMotionToggle } from "./motion";
import { initSettings } from "./settings";
import { initGenerative } from "./generative";
import { initTilt } from "./tilt";
import { initSlideshows } from "./slideshow";
import { initVideos } from "./videos";
import { initConcertDialog } from "./concert";
import { goToRequest, initCtaBar } from "./cta";
import { initPwa } from "./pwa";
import { initRequestForm } from "./request";
import { applyTours, initLiveTours, refreshTours } from "./live-tours";
import { type ArtistRow } from "../lib/artists-view";
import { applyArtists } from "./live-artists";
import { readTable } from "./live";
import { applyContent, initLiveContent, refreshGallery } from "./live-content";

const data = JSON.parse($("siteData").textContent ?? "{}") as SiteData;
const nav = $("siteNav");
const menu = $("menuToggle");
const searchToggle = $("searchToggle");
const searchPanel = $("searchPanel");
const search = $("siteSearch") as HTMLInputElement;
const results = $("searchResults");
const dialog = $("detailsDialog") as HTMLDialogElement;
let lastTrigger: HTMLElement | null = null;
let dialogArtist = "";
let toRequest = false;

// --- Header -------------------------------------------------------------
const updateNav = () => nav.classList.toggle("scrolled", window.scrollY > 30);
window.addEventListener("scroll", updateNav, { passive: true });
updateNav();

function setMenu(open: boolean) {
  nav.classList.toggle("open", open);
  menu.setAttribute("aria-expanded", String(open));
}
function setSearch(open: boolean) {
  searchPanel.classList.toggle("open", open);
  searchToggle.setAttribute("aria-expanded", String(open));
  if (open) { setMenu(false); search.focus(); }
}
menu.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
document.querySelectorAll("#navLinks a").forEach(a => a.addEventListener("click", () => setMenu(false)));
searchToggle.addEventListener("click", () => setSearch(!searchPanel.classList.contains("open")));

// --- Search (UC-BS-02) ----------------------------------------------------
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
function renderSearch() {
  const q = norm(search.value.trim());
  if (!q) { results.innerHTML = ""; return; }
  const aa = data.artists.filter(a => !a.hidden && norm(`${a.name} ${a.description}`).includes(q));
  const tt = data.tours.filter(x => norm(`${artistName(x.artist)} ${x.year} ${x.title} ${x.dates.map(d => d.cityAll).join(" ")}`).includes(q)).slice(0, 7);
  results.innerHTML =
    aa.map(a => `<button type="button" data-artist="${a.id}">${escapeHtml(a.name)}<small>${escapeHtml(a.description)}</small></button>`).join("") +
    tt.map(x => `<button type="button" data-tour="${x.id}">${escapeHtml(artistName(x.artist))} · ${x.year}<small>${escapeHtml(x.title)} · ${escapeHtml(x.count)}</small></button>`).join("") +
    (!aa.length && !tt.length ? `<p class="search-empty">${escapeHtml(data.ui.searchEmpty)}</p>` : "");
}
search.addEventListener("input", renderSearch);
const artistName = (id: string) => data.artists.find(a => a.id === id)?.name ?? id;

// --- Details dialog (UC-BS-03) --------------------------------------------
/** BS-R34: biography, recordings to start with and the sources; hidden for tours. */
function renderBio(artist?: SiteData["artists"][number]) {
  const box = $("modalBio");
  box.hidden = !artist;
  if (!artist) { box.textContent = ""; return; }
  const label = (text: string) => `<div class="section-label">${escapeHtml(text)}</div>`;
  const paragraphs = artist.bio.split("\n\n").map(p => `<p>${escapeHtml(p)}</p>`).join("");
  const listen = artist.listen.map(l => `<li><strong>${escapeHtml(l.title)}</strong> <span>${escapeHtml(l.note)}</span></li>`).join("");
  const sources = artist.sources.map(s => `<a class="modal-source" href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.name)} ↗</a>`).join("");
  // BS-R65: an artist added in the cabinet may have no biography, recordings or sources
  box.innerHTML = (artist.bio ? label(data.ui.modalBio) + paragraphs : "") +
    (listen ? `${label(data.ui.modalListen)}<ul class="modal-listen">${listen}</ul>` : "") +
    (sources ? `<p class="modal-sources">${escapeHtml(data.ui.modalSource)}: ${sources}</p>` : "");
}
function openDetail(kind: "tour" | "artist", id: string, trigger: HTMLElement) {
  setSearch(false);
  const meta = $("modalMeta"), title = $("modalTitle"), desc = $("modalDesc"), dates = $("modalDates");
  const image = $("modalImage") as HTMLImageElement;
  let artistId = id;
  if (kind === "tour") {
    const tour = data.tours.find(x => x.id === id);
    if (!tour) return;
    artistId = tour.artist;
    meta.textContent = `${data.ui.modalArchive} / ${tour.year} / ${tour.title}`;
    title.textContent = artistName(tour.artist);
    desc.textContent = tour.count;
    renderBio();
    dates.innerHTML = `<div class="section-label">${escapeHtml(data.ui.modalDates)}</div><ul class="modal-list">${tour.dates.map(d => `<li>${escapeHtml(d.label)} · ${escapeHtml(d.city)}</li>`).join("")}</ul>`;
  } else {
    const artist = data.artists.find(a => a.id === id);
    if (!artist) return;
    meta.textContent = artist.genre;
    title.textContent = artist.name;
    desc.textContent = artist.description;
    renderBio(artist);
    const list = data.tours.filter(x => x.artist === id).map(x => `<li>${x.year} · ${escapeHtml(x.title)} · ${escapeHtml(x.count)}</li>`).join("");
    dates.innerHTML = list && `<div class="section-label">${escapeHtml(data.ui.modalArchive)}</div><ul class="modal-list">${list}</ul>`;
  }
  const name = artistName(artistId);
  image.src = (kind === "tour" ? data.tourImages[id] : undefined) ?? data.images[artistId] ?? "";
  image.style.objectPosition = (kind === "tour" ? data.focus.tours[id] : undefined) ?? data.focus.artists[artistId] ?? "50% 30%";
  image.alt = name;
  dialogArtist = artistId;
  lastTrigger = trigger;
  morph(trigger, () => dialog.showModal(), "open");
}
// BS-R15 / UC-BS-11: the card photo grows into the dialog. No API or no motion: plain and instant.
function morph(trigger: HTMLElement | null, change: () => void, dir: "open" | "close") {
  const canMorph = typeof document.startViewTransition === "function" && document.documentElement.dataset.motion !== "off";
  const photo = trigger?.querySelector<HTMLElement>("img, canvas") ?? null;
  const banner = document.querySelector<HTMLElement>(".modal-banner");
  if (!canMorph || !photo || !banner) { change(); return; }
  const from = dir === "open" ? photo : banner;
  document.documentElement.classList.add("bs-morph");
  from.style.viewTransitionName = "card-photo";
  const t = document.startViewTransition(() => {
    from.style.viewTransitionName = "";
    (dir === "open" ? banner : photo).style.viewTransitionName = "card-photo";
    change();
  });
  void t.finished.finally(() => { document.documentElement.classList.remove("bs-morph"); photo.style.viewTransitionName = ""; banner.style.viewTransitionName = ""; });
}
function closeDialog() { morph(lastTrigger, () => dialog.close(), "close"); }
dialog.addEventListener("close", () => {
  if (toRequest) { toRequest = false; lastTrigger = null; goToRequest(dialogArtist); return; }
  const back = lastTrigger && lastTrigger.isConnected && lastTrigger.offsetParent !== null ? lastTrigger : searchToggle;
  back.focus();
  lastTrigger = null;
});
$("modalClose").addEventListener("click", closeDialog);
$("modalDone").addEventListener("click", closeDialog);
$("modalRequest").addEventListener("click", e => { e.preventDefault(); toRequest = true; dialog.close(); });
dialog.addEventListener("click", e => { if (e.target === dialog) closeDialog(); });

// --- Global clicks and keys -------------------------------------------
document.addEventListener("click", e => {
  const target = e.target as HTMLElement;
  const tour = target.closest<HTMLElement>("[data-tour]");
  const artist = target.closest<HTMLElement>("[data-artist]");
  const scroll = target.closest<HTMLButtonElement>("[data-scroll]");
  if (tour) openDetail("tour", tour.dataset.tour!, tour);
  else if (artist) openDetail("artist", artist.dataset.artist!, artist);
  else if (scroll) {
    const row = document.getElementById(scroll.dataset.scroll!);
    row?.scrollBy({ left: Math.round(row.clientWidth * 0.8) * Number(scroll.dataset.dir), behavior: "smooth" });
  }
  if (!target.closest("#searchPanel, #searchToggle") && searchPanel.classList.contains("open")) setSearch(false);
});
document.addEventListener("keydown", e => {
  if (e.key !== "Escape") return;
  if (searchPanel.classList.contains("open")) { setSearch(false); searchToggle.focus(); }
  if (nav.classList.contains("open")) { setMenu(false); menu.focus(); }
});

// --- Row arrows: disable when a row does not scroll ---------------------
function updateRowControls() {
  document.querySelectorAll<HTMLButtonElement>("[data-scroll]").forEach(b => {
    const row = document.getElementById(b.dataset.scroll!);
    b.disabled = !row || row.scrollWidth <= row.clientWidth + 2;
  });
}
window.addEventListener("resize", updateRowControls);
requestAnimationFrame(updateRowControls);

// --- Photo fallback: initials instead of an empty card -----------------
function markBroken(img: HTMLImageElement) {
  img.style.visibility = "hidden";
  img.closest(".artist-card, .gallery-item, .upcoming-photo, .editorial-image")?.classList.add("no-photo");
}
document.addEventListener("error", e => { if (e.target instanceof HTMLImageElement) markBroken(e.target); }, true);
document.querySelectorAll<HTMLImageElement>("img").forEach(img => { if (img.complete && img.naturalWidth === 0 && img.currentSrc) markBroken(img); });

initUpcoming();
initMotionToggle();
initRequestForm();
initSettings();
initGenerative();
initTilt();
initSlideshows();
initVideos();
initConcertDialog();
initCtaBar();
initPwa();
const refresh = (fresh: HTMLElement) => { initTilt(fresh); initGenerative(fresh); initUpcoming(); updateRowControls(); };
void initLiveContent(data.lang, data);
const showArtists = (rows: Partial<ArtistRow>[]) => { if (applyArtists(data, rows)) { refreshGallery(data); refreshTours(data, refresh); } };
void readTable<ArtistRow>("artists?select=*&order=created_at", "artists").then(rows => { if (rows) showArtists(rows); });
void initLiveTours(data, refresh);
// BS-R64: inside the organiser's cabinet the page shows edits that are not saved yet.
if (document.documentElement.dataset.edit !== undefined) void import("./edit-mode").then(m => m.initEditMode({
  content: content => applyContent(content, data.lang, data),
  artists: showArtists,
  tours: rows => applyTours(data, rows, refresh)
}));
