/** BS-R65: names of the artists for the choices in the cabinet, the new ones included. */
import built from "../content/artists.json";
import type { Api } from "./admin-dom";

interface Named { id: string; name: string | null; hidden: boolean }
let rows: Named[] = [];

export const setNames = (next: Named[]) => { rows = next; };
export async function loadNames(api: Api): Promise<void> {
  const answer = await (await api("rest/v1/artists?select=id,name,hidden&order=created_at")).json() as Named[];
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
