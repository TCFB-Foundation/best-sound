/** BS-R42, BS-R63: photos from the database in a slideshow of the page. */
import { isStored, PHOTO_SIZES, smallName, storedUrl, type ArtistPhoto } from "../lib/artists-view";
import { resetSlideshow } from "./slideshow";

export function storedImage(src: string, sizes: string): HTMLImageElement {
  const img = document.createElement("img");
  img.alt = "";
  img.loading = "lazy";
  img.decoding = "async";
  img.sizes = sizes;
  if (isStored(src)) {
    img.srcset = `${storedUrl(smallName(src))} ${PHOTO_SIZES.small}w, ${storedUrl(src)} ${PHOTO_SIZES.large}w`;
    img.src = storedUrl(src);
  }
  return img;
}

/** Built frames by file name: they keep their AVIF/WebP sources and come back when the organiser returns them. */
const built = new WeakMap<HTMLElement, Map<string, HTMLElement>>();

export function setFrames(host: HTMLElement, photos: ArtistPhoto[], original: ArtistPhoto[]): void {
  if (!built.has(host)) built.set(host, new Map([...host.querySelectorAll<HTMLElement>("picture[data-file]")].map(p => [p.dataset.file!, p])));
  const known = built.get(host)!;
  const sizes = known.values().next().value?.querySelector("source")?.sizes ?? "100vw";
  const frames = photos.map(({ src, focus }, i) => {
    let frame = known.get(src);
    if (!frame) {
      frame = document.createElement("picture");
      frame.append(storedImage(src, sizes));
    }
    const img = frame.querySelector("img")!;
    img.dataset.focus ??= img.style.objectPosition; // some built photos take their position from the styles
    img.style.objectPosition = original.find(p => p.src === src)?.focus === focus ? img.dataset.focus : focus;
    img.classList.add("slide");
    img.classList.toggle("is-current", i === 0);
    return frame;
  });
  host.querySelectorAll(":scope > picture").forEach(p => p.remove());
  host.prepend(...frames);
  host.classList.toggle("no-photo", !frames.length);
  resetSlideshow(host);
}
