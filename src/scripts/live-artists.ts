/** BS-R42, SC-BS-23: artists as they are in the database now. Without an answer the built page stays. */
import { photoUrl, usablePhotos, type ArtistRow } from "../lib/artists-view";
import { setFrames } from "./frames";
import { readTable } from "./live";
import type { SiteData } from "./types";

function setText(node: Element | null, text: string) {
  if (node && node.textContent !== text) node.textContent = text;
}

/** The artists of the build: every call starts from them, so a preview can also go back (BS-R64). */
let base: { artists: SiteData["artists"]; images: SiteData["images"]; focus: Record<string, string> } | undefined;
const shown = new Map<string, string>();

export function applyArtists(data: SiteData, rows: Partial<ArtistRow>[]): void {
  base ??= structuredClone({ artists: data.artists, images: data.images, focus: data.focus.artists });
  for (const artist of data.artists) {
    const card = document.querySelector<HTMLElement>(`.artist-card[data-artist="${artist.id}"]`);
    if (!card) continue;
    const row = rows.find(r => r?.id === artist.id), original = base.artists.find(a => a.id === artist.id)!;
    for (const key of ["genre", "description", "bio"] as const) {
      const text = row?.[key]?.[data.lang] || row?.[key]?.ru;
      artist[key] = typeof text === "string" ? text : original[key];
    }
    setText(card.querySelector(".card-overline"), artist.genre);
    setText(card.querySelector(".card-desc"), artist.description);
    document.querySelectorAll(`[data-live-genre="${artist.id}"]`).forEach(n => setText(n, artist.genre));

    // A photo of this artist only: every card keeps its own photos (BS-R11).
    const builtIn = data.artistPhotos[artist.id]!;
    const own = Object.fromEntries(builtIn.map(p => [p.src, data.artistShots[p.src]!]));
    const saved = usablePhotos(row?.photos, own);
    const photos = saved.length ? saved : builtIn;
    const state = JSON.stringify(photos);
    if (state === (shown.get(artist.id) ?? JSON.stringify(builtIn))) continue;
    shown.set(artist.id, state);
    data.images[artist.id] = saved.length ? photoUrl(photos[0]!.src, own) : base.images[artist.id]!;
    data.focus.artists[artist.id] = photos[0]!.focus;
    setFrames(card, photos, builtIn);
  }
}

export async function initLiveArtists(data: SiteData): Promise<void> {
  const rows = await readTable<ArtistRow>("artists?select=id,genre,description,bio,photos", "artists");
  if (rows) applyArtists(data, rows);
}
