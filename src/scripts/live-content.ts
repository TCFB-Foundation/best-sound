/** BS-R63, SC-BS-34, SC-BS-35: texts, photos, numbers and contacts of the page blocks as they are in the database now. */
import { chronicle } from "../i18n/chronicle";
import { requestText } from "../i18n/request";
import { CONTACT, tel, telegram, ui, type Lang } from "../i18n/ui";
import { isStored, type Localized } from "../lib/artists-view";
import { blocks, fields, hiddenBlocks, photosOf, valueOf, type BlockPhoto, type Content } from "../lib/content-schema";
import { setFrames, storedImage } from "./frames";
import { readTable } from "./live";
import { initTilt } from "./tilt";
import type { SiteData } from "./types";

const all = (selector: string) => document.querySelectorAll<HTMLElement>(selector);
const put = (node: Element, text: string) => { if (node.textContent !== text) node.textContent = text; };

/** The dictionaries change too: later redraws of the tours and the form messages use them. */
function remember(lang: Lang, key: string, value: string) {
  const step = /^request\.step(\d)$/.exec(key);
  if (step) requestText[lang].steps[Number(step[1]) - 1] = value;
  else if (key.startsWith("request.")) (requestText[lang] as unknown as Record<string, string>)[key.slice(8)] = value;
  else if (key.startsWith("year-")) { const year = chronicle[Number(key.slice(5))]; if (year) year[lang] = value; }
  else (ui[lang] as Record<string, string>)[key] = value;
}

function setContacts(email: string, phone: string) {
  const digits = phone.replace(/\D/g, "");
  CONTACT.email = email;
  CONTACT.phone = phone;
  CONTACT.whatsapp = digits.length === 11 && digits.startsWith("8") ? `7${digits.slice(1)}` : digits;
  all('[data-contact="email"]').forEach(n => put(n, email));
  all('[data-contact="phone"]').forEach(n => put(n, phone));
  document.querySelectorAll<HTMLAnchorElement>('a[href^="mailto:"]').forEach(a => { a.href = a.href.replace(/^mailto:[^?]*/, `mailto:${email}`); });
  document.querySelectorAll<HTMLAnchorElement>('a[href^="https://t.me/+"]').forEach(a => { a.href = telegram(); });
  document.querySelectorAll<HTMLAnchorElement>('a[href^="tel:"]').forEach(a => { a.href = tel(); });
  document.querySelectorAll<HTMLAnchorElement>('a[href^="https://wa.me/"]').forEach(a => { a.href = a.href.replace(/wa\.me\/\d*/, `wa.me/${CONTACT.whatsapp}`); });
}

function setHidden(ids: string[]) {
  for (const block of blocks) {
    if (!block.hideable) continue;
    const off = ids.includes(block.id), node = document.querySelector<HTMLElement>(block.at);
    node?.toggleAttribute("data-block-off", off);
    all(`#navLinks a[href="${block.at}"]`).forEach(a => a.toggleAttribute("data-block-off", off));
    if (block.id === "video") {
      if (off) node?.querySelectorAll("video").forEach(v => v.pause());
      document.getElementById("soundFab")?.toggleAttribute("data-block-off", off);
    }
  }
}

const shown = new Map<string, string>();
/** True when these photos differ from what the page shows now. */
function changed(set: string, photos: BlockPhoto[], built: BlockPhoto[]): boolean {
  const state = JSON.stringify(photos);
  if (state === (shown.get(set) ?? JSON.stringify(built))) return false;
  shown.set(set, state);
  return true;
}

let galleryNow: BlockPhoto[] | undefined;
/** BS-R65: an artist got another name or has just arrived. */
export function refreshGallery(data: SiteData): void {
  const grid = document.querySelector<HTMLElement>(".gallery-grid");
  if (grid) setGallery(grid, galleryNow ?? data.sitePhotos.gallery, data);
}

let tiles: { byFile: Map<string, HTMLElement>; shapes: string[] } | undefined;
function setGallery(grid: HTMLElement, photos: BlockPhoto[], data: SiteData) {
  const names = data.names;
  galleryNow = photos;
  tiles ??= {
    byFile: new Map([...grid.children].map(n => [n.querySelector<HTMLElement>("picture")!.dataset.file!, n as HTMLElement])),
    shapes: [...grid.children].map(n => n.className)
  };
  const { byFile, shapes } = tiles;
  grid.replaceChildren(...photos.map(({ src, focus, artist = "safina" }, i) => {
    let tile = byFile.get(src);
    if (!tile) {
      tile = document.createElement("button");
      tile.setAttribute("type", "button");
      const picture = document.createElement("picture"), caption = document.createElement("span");
      caption.className = "gallery-caption";
      picture.append(storedImage(src, "(max-width: 720px) 100vw, 40vw"));
      tile.append(picture, caption);
      tile.className = "gallery-item";
      const holder = document.createElement("div");
      holder.append(tile);
      initTilt(holder);
    }
    const name = names[artist] ?? names.safina ?? "";
    tile.className = shapes[i] ?? "gallery-item"; // the shape belongs to the place, not to the photo
    tile.dataset.artist = names[artist] ? artist : "safina";
    tile.dataset.initials = name.split(" ").map(w => w[0]).join("");
    tile.setAttribute("aria-label", `${ui[data.lang].seeDetails}: ${name}`);
    put(tile.querySelector(".gallery-caption")!, name);
    tile.querySelector("img")!.style.objectPosition = focus;
    return tile;
  }));
}

function setPhotos(content: Content, data: SiteData) {
  const hero = document.getElementById("heroSlides"), grid = document.querySelector<HTMLElement>(".gallery-grid"), about = document.querySelector<HTMLElement>(".editorial-image");
  const { sitePhotos: built } = data;
  const heroPhotos = photosOf("hero", content, built.hero), galleryPhotos = photosOf("gallery", content, built.gallery), aboutPhotos = photosOf("about", content, built.about);
  if (hero && changed("hero", heroPhotos, built.hero)) {
    setFrames(hero, heroPhotos, built.hero);
    // BS-R55: the light passes behind the face, wherever it is on the new photo.
    hero.querySelectorAll<HTMLImageElement>("img").forEach((img, i) => {
      if (!isStored(heroPhotos[i]!.src)) return;
      const [x = 50, y = 30] = heroPhotos[i]!.focus.split(" ").map(parseFloat);
      img.dataset.face = `${x / 100} ${y / 100} 0.09 0.17`;
      if (i === 0) img.loading = "eager";
    });
  }
  if (grid && changed("gallery", galleryPhotos, built.gallery)) setGallery(grid, galleryPhotos, data);
  if (about && changed("about", aboutPhotos, built.about)) {
    setFrames(about, aboutPhotos.slice(0, 1), built.about);
    about.querySelector("img")!.classList.remove("slide", "is-current"); // one photo, no slideshow
  }
}

export function applyContent(content: Content, lang: Lang, data?: SiteData): void {
  const value = (key: string) => valueOf(fields.find(f => f.key === key)!, content);
  for (const field of fields) {
    const v = valueOf(field, content);
    if (field.kind === "text" || field.kind === "long") {
      const text = (v as Localized)[lang];
      remember(lang, field.key, text);
      all(`[data-text="${field.key}"]`).forEach(n => put(n, text));
    } else if (field.kind === "number") {
      all(`[data-number="${field.key}"]`).forEach(n => {
        if (n.dataset.count === String(v)) return;
        n.dataset.count = String(v);
        n.textContent = new Intl.NumberFormat(document.documentElement.lang).format(v as number) + (n.dataset.suffix ?? "");
      });
    }
  }
  const words = String(value("heroName")).toUpperCase().trim().split(/\s+/);
  const lines = words.length > 1 ? [words.slice(0, -1).join(" "), words.at(-1)!] : [words[0]!, ""];
  all("[data-hero-title] span").forEach((n, i) => put(n, lines[i] ?? ""));
  setContacts(String(value("contactEmail")), String(value("contactPhone")));
  setHidden(hiddenBlocks(content));
  if (data) setPhotos(content, data);
}

export async function initLiveContent(lang: Lang, data?: SiteData): Promise<void> {
  const rows = await readTable<{ key: string; value: Content[string] }>("site_content?select=key,value", "content");
  if (rows?.length) applyContent(Object.fromEntries(rows.map(r => [r?.key, r?.value])), lang, data);
}
