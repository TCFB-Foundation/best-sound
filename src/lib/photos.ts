import type { ImageMetadata } from "astro";

const files = import.meta.glob<{ default: ImageMetadata }>("../assets/photos/*.{jpg,jpeg,png}", { eager: true });

/** All photos in src/assets/photos, by file name. */
export const photoByName: Record<string, ImageMetadata> = Object.fromEntries(
  Object.entries(files).map(([path, mod]) => [path.split("/").pop()!, mod.default])
);

export function photoOf(name: string): ImageMetadata {
  const found = photoByName[name];
  if (!found) throw new Error(`Photo not found in src/assets/photos: ${name}`);
  return found;
}

/** BS-R11: one file must not appear in two cards. Throws at build time. */
export function assertUniquePhotos(usage: { where: string; file: string }[]): void {
  const seen = new Map<string, string>();
  for (const u of usage) {
    const prev = seen.get(u.file);
    if (prev) throw new Error(`Photo ${u.file} is used twice: ${prev} and ${u.where}. Every card needs its own photo (BS-R11).`);
    seen.set(u.file, u.where);
  }
}
