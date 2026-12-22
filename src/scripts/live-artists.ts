/** BS-R42, SC-BS-23: artists as they are in the database now. Without an answer the built page stays. */
import { SUPABASE_KEY, SUPABASE_URL } from "../lib/supabase";
import { isStored, PHOTO_SIZES, photoUrl, smallName, storedUrl, usablePhotos, type ArtistPhoto, type ArtistRow } from "../lib/artists-view";
import { resetSlideshow } from "./slideshow";
import type { SiteData } from "./types";

function setText(node: Element | null, text: string) {
  if (node && node.textContent !== text) node.textContent = text;
}

/** Frames already on the card are kept with their AVIF/WebP sources; uploaded ones are added. */
function setPhotos(card: HTMLElement, photos: ArtistPhoto[]) {
  const built = new Map([...card.querySelectorAll<HTMLElement>("picture[data-file]")].map(p => [p.dataset.file!, p]));
  const sizes = card.querySelector("source")?.sizes ?? "100vw";
  const frames = photos.map(({ src, focus }, i) => {
    let frame = built.get(src);
    if (!frame) {
      const img = document.createElement("img");
      img.alt = "";
      img.loading = "lazy";
      img.decoding = "async";
      img.sizes = sizes;
      if (isStored(src)) {
        img.srcset = `${storedUrl(smallName(src))} ${PHOTO_SIZES.small}w, ${storedUrl(src)} ${PHOTO_SIZES.large}w`;
        img.src = storedUrl(src);
      }
      frame = document.createElement("picture");
      frame.append(img);
    }
    const img = frame.querySelector("img")!;
    img.style.objectPosition = focus;
    img.classList.add("slide");
    img.classList.toggle("is-current", i === 0);
    return frame;
  });
  card.querySelectorAll(":scope > picture").forEach(p => p.remove());
  card.prepend(...frames);
  card.classList.remove("no-photo");
  resetSlideshow(card);
}

export async function initLiveArtists(data: SiteData): Promise<void> {
  let rows: ArtistRow[];
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/artists?select=id,genre,description,bio,photos`,
      { headers: { apikey: SUPABASE_KEY }, signal: AbortSignal.timeout(6000) });
    if (!res.ok) return;
    rows = await res.json() as ArtistRow[];
    if (!Array.isArray(rows)) return;
  } catch { return; }

  for (const row of rows) {
    const artist = data.artists.find(a => a.id === row.id);
    const card = document.querySelector<HTMLElement>(`.artist-card[data-artist="${artist?.id}"]`);
    if (!artist || !card) continue;
    for (const key of ["genre", "description", "bio"] as const) {
      const text = row[key]?.[data.lang] || row[key]?.ru;
      if (typeof text === "string") artist[key] = text;
    }
    setText(card.querySelector(".card-overline"), artist.genre);
    setText(card.querySelector(".card-desc"), artist.description);
    document.querySelectorAll(`[data-live-genre="${artist.id}"]`).forEach(n => setText(n, artist.genre));

    // A photo of this artist only: every card keeps its own photos (BS-R11).
    const own = Object.fromEntries(data.artistPhotos[artist.id]!.map(p => [p.src, data.artistShots[p.src]!]));
    const photos = usablePhotos(row.photos, own);
    if (!photos.length || JSON.stringify(photos) === JSON.stringify(data.artistPhotos[artist.id])) continue;
    data.images[artist.id] = photoUrl(photos[0]!.src, own);
    data.focus.artists[artist.id] = photos[0]!.focus;
    setPhotos(card, photos);
  }
}
