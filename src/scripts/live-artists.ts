/** BS-R42, SC-BS-23: artists as they are in the database now. Without an answer the built page stays. */
import { ui } from "../i18n/ui";
import { isNewArtist, photoUrl, usablePhotos, type ArtistRow } from "../lib/artists-view";
import { setFrames } from "./frames";
import { initTilt } from "./tilt";
import type { SiteData } from "./types";

function setText(node: Element | null, text: string) {
  if (node && node.textContent !== text) node.textContent = text;
}

const initials = (name: string) => name.split(" ").map(w => w[0]).join("");
/** The artists of the build: every call starts from them, so a preview can also go back (BS-R64). */
let base: { artists: SiteData["artists"]; images: SiteData["images"]; names: SiteData["names"] } | undefined;
const cards = new Map<string, HTMLElement>();
const shown = new Map<string, string>();

/** BS-R65: a card for an artist who is not in the build, made from a built one. */
function newCard(sample: HTMLElement, id: string): HTMLElement {
  const card = sample.cloneNode(true) as HTMLElement;
  card.dataset.artist = id;
  card.removeAttribute("style");
  card.querySelectorAll("picture, .edit-chip").forEach(n => n.remove());
  const holder = document.createElement("div");
  holder.append(card);
  initTilt(holder);
  return card;
}

/** Visible cards in order; the first one is the big one. The request form offers the same artists. */
function place(grid: HTMLElement, data: SiteData) {
  const visible = data.artists.filter(a => !a.hidden);
  const next = visible.map(a => cards.get(a.id)!);
  if (next.length !== grid.children.length || next.some((c, i) => c !== grid.children[i])) grid.replaceChildren(...next);
  next.forEach((c, i) => c.classList.toggle("is-big", i === 0));
  const select = document.querySelector<HTMLSelectElement>("#rfArtist");
  if (!select) return;
  const chosen = select.value;
  select.replaceChildren(select.options[0]!, ...visible.map(a => new Option(a.name, a.id)));
  select.value = visible.some(a => a.id === chosen) ? chosen : "";
}

const seen = (data: SiteData) => JSON.stringify([data.names, data.artists.filter(a => a.hidden).map(a => a.id)]);
/** True when a name or who is on the page changed: the tours and the gallery depend on both. */
export function applyArtists(data: SiteData, rows: Partial<ArtistRow>[]): boolean {
  const grid = document.getElementById("artistScroller");
  if (!grid) return false;
  if (!base) {
    base = structuredClone({ artists: data.artists, images: data.images, names: data.names });
    grid.querySelectorAll<HTMLElement>(".artist-card").forEach(c => cards.set(c.dataset.artist!, c));
  }
  const before = seen(data);
  const added = rows.filter(r => isNewArtist(r?.id) && typeof r.name === "string");
  data.artists = [...structuredClone(base.artists), ...added.map(r => ({ id: r.id!, name: r.name!, genre: "", description: "", bio: "", listen: [], sources: [] }))];
  data.names = { ...base.names };
  for (const artist of data.artists) {
    const row = rows.find(r => r?.id === artist.id);
    const card = cards.get(artist.id) ?? newCard(cards.values().next().value!, artist.id);
    cards.set(artist.id, card);
    for (const key of ["genre", "description", "bio"] as const) {
      const text = row?.[key]?.[data.lang] || row?.[key]?.ru;
      if (typeof text === "string") artist[key] = text;
    }
    if (typeof row?.name === "string" && row.name.trim()) artist.name = row.name;
    artist.hidden = row?.hidden === true;
    data.names[artist.id] = artist.name;
    setText(card.querySelector(".card-title"), artist.name);
    setText(card.querySelector(".card-overline"), artist.genre);
    setText(card.querySelector(".card-desc"), artist.description);
    card.dataset.initials = initials(artist.name);
    card.setAttribute("aria-label", `${ui[data.lang].seeDetails}: ${artist.name}`);
    document.querySelectorAll(`[data-live-genre="${artist.id}"]`).forEach(n => setText(n, artist.genre));

    // A photo of this artist only: every card keeps its own photos (BS-R11).
    const builtIn = data.artistPhotos[artist.id] ?? [];
    const own = Object.fromEntries(builtIn.map(p => [p.src, data.artistShots[p.src]!]));
    const saved = usablePhotos(row?.photos, own);
    const photos = saved.length ? saved : builtIn;
    const state = JSON.stringify(photos);
    if (state === (shown.get(artist.id) ?? (builtIn.length ? JSON.stringify(builtIn) : ""))) continue;
    shown.set(artist.id, state);
    data.images[artist.id] = saved.length ? photoUrl(photos[0]!.src, own) : base.images[artist.id] ?? "";
    data.focus.artists[artist.id] = photos[0]?.focus ?? "50% 30%";
    setFrames(card, photos, builtIn);
  }
  // a broken answer that hides everybody is not believed
  if (data.artists.every(a => a.hidden)) data.artists.forEach(a => { a.hidden = false; });
  place(grid, data);
  return seen(data) !== before;
}
