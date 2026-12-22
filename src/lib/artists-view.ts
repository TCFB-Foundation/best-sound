/** BS-R42: artists as the database keeps them. Rows are edits on top of src/content/artists.json. */
import { SUPABASE_URL } from "./supabase";

export interface Localized { ru: string; en: string; it: string }
/** `src` is a file of the repository ("safina-card.jpg") or of the storage ("safina/<uuid>.webp"); `focus` is the face. */
export interface ArtistPhoto { src: string; focus: string }
export interface ArtistRow { id: string; genre: Localized; description: Localized; bio: Localized; photos: ArtistPhoto[] | null }

/** Longer side of the two stored sizes. */
export const PHOTO_SIZES = { large: 1600, small: 800 };
const STORED = /^(safina|turner|paciotti|site)\/[0-9a-f-]{36}\.(webp|jpg)$/;
const FOCUS = /^(\d{1,2}|100)% (\d{1,2}|100)%$/;

export const isStored = (src: string) => STORED.test(src);
export const smallName = (src: string) => src.replace(/\.(\w+)$/, "-s.$1");
/** BS-R64: photos chosen in the cabinet and not sent yet, so that the preview can show them. */
export const localFiles = new Map<string, string>();
export const storedUrl = (src: string) => localFiles.get(src) ?? `${SUPABASE_URL}/storage/v1/object/public/artists/${src}`;

/** Only photos the site can show: a known repository file or a file of the agency's own storage. */
export function usablePhotos(photos: unknown, builtIn: Record<string, string>): ArtistPhoto[] {
  if (!Array.isArray(photos)) return [];
  return (photos as Partial<ArtistPhoto>[]).filter((p): p is ArtistPhoto =>
    typeof p?.src === "string" && typeof p.focus === "string" && FOCUS.test(p.focus) && (isStored(p.src) || Object.hasOwn(builtIn, p.src)));
}
export const photoUrl = (src: string, builtIn: Record<string, string>) => isStored(src) ? storedUrl(src) : builtIn[src] ?? "";
