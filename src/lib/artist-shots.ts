import { getImage } from "astro:assets";
import { photoOf } from "./photos";
import { artistFile, artistFocus, artistSlides, sitePhotos, type ArtistId } from "./site";
import type { ArtistPhoto } from "./artists-view";

/** BS-R42: the photos each artist has in the repository, first one is the main photo. */
export const builtPhotos = Object.fromEntries((Object.keys(artistFile) as ArtistId[]).map(id =>
  [id, [{ src: artistFile[id], focus: artistFocus[id] }, ...artistSlides[id].map(s => ({ src: s.file, focus: s.focus }))]]
)) as Record<ArtistId, ArtistPhoto[]>;

/** The same photos ready for the artist window and the cabinet, by file name. */
const shotsOf = async (files: string[]): Promise<Record<string, string>> =>
  Object.fromEntries(await Promise.all(files.map(async f =>
    [f, (await getImage({ src: photoOf(f), format: "webp", width: 900, quality: 70 })).src] as const)));
export const artistShots = () => shotsOf(Object.values(builtPhotos).flat().map(p => p.src));
/** BS-R63: photos of the page blocks, for the cabinet only. */
export const blockShots = () => shotsOf(Object.values(sitePhotos).flat().map(p => p.src));
/** BS-R88: small copies for the search list. Takes file → large address, gives large address → small one. */
export const smallShots = async (large: Record<string, string>): Promise<Record<string, string>> =>
  Object.fromEntries(await Promise.all(Object.entries(large).map(async ([file, url]) =>
    [url, (await getImage({ src: photoOf(file), format: "webp", width: 160, quality: 65 })).src] as const)));
