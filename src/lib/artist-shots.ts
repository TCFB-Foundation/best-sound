import { getImage } from "astro:assets";
import { photoOf } from "./photos";
import { artistFile, artistFocus, artistSlides, type ArtistId } from "./site";
import type { ArtistPhoto } from "./artists-view";

/** BS-R42: the photos each artist has in the repository, first one is the main photo. */
export const builtPhotos = Object.fromEntries((Object.keys(artistFile) as ArtistId[]).map(id =>
  [id, [{ src: artistFile[id], focus: artistFocus[id] }, ...artistSlides[id].map(s => ({ src: s.file, focus: s.focus }))]]
)) as Record<ArtistId, ArtistPhoto[]>;

/** The same photos ready for the artist window and the cabinet, by file name. */
export async function artistShots(): Promise<Record<string, string>> {
  const files = Object.values(builtPhotos).flat().map(p => p.src);
  return Object.fromEntries(await Promise.all(files.map(async f =>
    [f, (await getImage({ src: photoOf(f), format: "webp", width: 900, quality: 70 })).src] as const)));
}
