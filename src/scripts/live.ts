import { SUPABASE_KEY, SUPABASE_URL } from "../lib/supabase";

export type Part = "content" | "artists" | "tours";
/** BS-R64: parts the cabinet preview has taken over; a late answer of the database must not replace them. */
export const held = new Set<Part>();

/** Reads a public table. No answer, or an answer that is not a list: null, and the built page stays (BS-NF11). */
export async function readTable<T>(path: string, part: Part): Promise<T[] | null> {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: { apikey: SUPABASE_KEY }, signal: AbortSignal.timeout(6000) });
    if (!res.ok) return null;
    const rows = await res.json() as T[];
    return Array.isArray(rows) && !held.has(part) ? rows : null;
  } catch { return null; }
}
