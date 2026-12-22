/** BS-R65: names of the artists for the choices in the cabinet, the new ones included. */
import built from "../content/artists.json";
import { photoUrl, usablePhotos, type ArtistPhoto } from "../lib/artists-view";
import { byId, type Api } from "./admin-dom";

interface Named { id: string; name: string | null; hidden: boolean; photos?: ArtistPhoto[] | null }
let rows: Named[] = [];

export const setNames = (next: Named[]) => { rows = next; };
export async function loadNames(api: Api): Promise<void> {
  const answer = await (await api("rest/v1/artists?select=id,name,photos,hidden&order=created_at")).json() as Named[];
  if (Array.isArray(answer)) setNames(answer); // otherwise the names of the build stay
}
const all = () => {
  const own = new Map(rows.map(r => [r.id, r]));
  return [...built.map(b => ({ id: b.id, name: own.get(b.id)?.name || b.name, hidden: own.get(b.id)?.hidden ?? false })),
    ...rows.filter(r => !built.some(b => b.id === r.id)).map(r => ({ ...r, name: r.name ?? r.id }))];
};
export const nameOf = (id: string) => all().find(a => a.id === id)?.name ?? id;
export const isAway = (id: string) => all().some(a => a.id === id && a.hidden);
/** Choices for a list; an artist who is off the page stays only where already chosen. */
export const artistOptions = (chosen?: string | null) =>
  all().filter(a => !a.hidden || a.id === chosen).map(a => new Option(a.name, a.id));

/** BS-R72: the main photo of every artist who may be chosen. */
export function artistFaces(chosen?: string | null) {
  const { photos = "{}", shots = "{}" } = byId("cabArtist").dataset;
  const built = JSON.parse(photos) as Record<string, ArtistPhoto[]>, urls = JSON.parse(shots) as Record<string, string>;
  return all().filter(a => !a.hidden || a.id === chosen).map(({ id, name }) => {
    const photo = usablePhotos(rows.find(r => r.id === id)?.photos, urls)[0] ?? built[id]?.[0];
    return { id, name, url: photo && photoUrl(photo.src, urls), focus: photo?.focus ?? "50% 30%" };
  });
}
