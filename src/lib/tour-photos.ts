import { getImage } from "astro:assets";
import { photoByName } from "./photos";
import { focusOf } from "./site";
import type { Photos, Picture } from "./tours-view";

/** BS-R41: every photo a tour may use, prepared at build so that live data needs no image server. */
const build = async (file: string, widths: number[], quality: number): Promise<Picture> => {
  const src = photoByName[file]!;
  const [avif, webp] = await Promise.all((["avif", "webp"] as const).map(format => getImage({ src, format, widths, quality })));
  return { avif: avif!.srcSet.attribute, webp: webp!.srcSet.attribute, src: webp!.src, width: src.width, height: src.height };
};

export async function tourPhotos(files: string[]): Promise<Photos & { dialog: Record<string, string> }> {
  const each = async <T>(make: (file: string) => Promise<T>) => Object.fromEntries(await Promise.all(files.map(async f => [f, await make(f)] as const)));
  return {
    card: await each(f => build(f, [320, 520, 760], 60)),
    upcoming: await each(f => build(f, [480, 800], 62)),
    dialog: await each(async f => (await getImage({ src: photoByName[f]!, format: "webp", width: 900, quality: 70 })).src),
    focus: Object.fromEntries(files.map(f => [f, focusOf(f)]))
  };
}

/** Files a tour may show: tour photos only, so artist, gallery and hero photos stay unique (BS-R11). */
export const tourPhotoFiles = Object.keys(photoByName).filter(f => f.startsWith("tour-")).sort();
