/** BS-R42, UC-BS-20: the «Артисты» section of the organiser's cabinet. The database checks every write (migration 007). */
import built from "../content/artists.json";
import { photoUrl, usablePhotos, type ArtistPhoto, type ArtistRow, type Localized } from "../lib/artists-view";
import { button, byId, DOWN, formState, make, SAVED, type Api } from "./admin-dom";
import { guard } from "./admin-guard";
import { photoEditor } from "./admin-photos";
import type { Preview } from "./admin-preview";

const LANGS = ["ru", "en", "it"] as const;
const FIELDS = [["genre", "жанр"], ["description", "короткое описание"], ["bio", "биографию"]] as const;
type Texts = Record<(typeof FIELDS)[number][0], Localized>;
const MAX_PHOTOS = 6;

export function initArtists(api: Api, preview: Preview) {
  const list = byId<HTMLUListElement>("adArtistList"), form = byId<HTMLFormElement>("adArtist"), result = byId("adArtistResult");
  const head = byId("adArtistHead");
  const builtPhotos = JSON.parse(form.dataset.photos ?? "{}") as Record<string, ArtistPhoto[]>;
  const builtShots = JSON.parse(form.dataset.shots ?? "{}") as Record<string, string>;
  const originals = built.map(a => ({ id: a.id, name: a.name, genre: a.genre, description: a.description, bio: a.bio, photos: null as ArtistPhoto[] | null }));
  type Artist = (typeof originals)[number];
  let artists: Artist[] = originals;
  let editing: Artist | null = null;
  let before = "";
  let busy = false;
  const photos = photoEditor({
    list: byId<HTMLUListElement>("adPhotos"), picker: byId<HTMLInputElement>("adPhotoFile"), shots: builtShots,
    tell: text => { result.textContent = text; }, changed: () => show()
  });
  const state = () => formState(form) + JSON.stringify(photos.photos());

  const input = (key: string, lang: string) => form.elements.namedItem(`${key}-${lang}`) as HTMLInputElement | HTMLTextAreaElement;
  const photosOf = (a: Artist) => {
    const own = usablePhotos(a.photos, builtShots);
    return own.length ? own : builtPhotos[a.id]!;
  };
  const isBuilt = (artist: Artist, list: ArtistPhoto[]) => JSON.stringify(list) === JSON.stringify(builtPhotos[artist.id]);

  /** The page shows the form as it is now. */
  function show() {
    if (!editing) return;
    const draft = { ...editing, ...read(), photos: photos.photos() };
    preview.update({ artists: artists.map(a => a.id === draft.id ? draft : a), files: photos.files() });
  }

  function fill(from: Artist) {
    for (const [key] of FIELDS) for (const lang of LANGS) input(key, lang).value = from[key][lang];
    photos.set(photosOf(from).map(({ src, focus }) => ({ src, focus })), { folder: from.id, max: MAX_PHOTOS });
  }
  function open(artist: Artist) {
    editing = artist;
    form.reset();
    head.textContent = artist.name;
    fill(artist);
    before = state();
    result.textContent = "";
    form.hidden = false;
    list.hidden = true;
    preview.update({ artists, at: `.artist-card[data-artist="${artist.id}"]` });
    head.focus({ preventScroll: true });
    form.scrollIntoView({ block: "start" });
  }
  function close() {
    const was = editing;
    editing = null;
    photos.clear();
    form.hidden = true;
    list.hidden = false;
    if (was) preview.update({ artists });
  }

  function item(artist: Artist): HTMLLIElement {
    const li = make("li", "", "admin-tour");
    const own = photosOf(artist), img = make("img", "", "admin-artist-photo"), about = make("div");
    img.src = photoUrl(own[0]!.src, builtShots);
    img.style.objectPosition = own[0]!.focus;
    img.alt = "";
    about.append(make("strong", artist.name), make("span", artist.genre.ru), make("span", artist.description.ru), make("span", `Фото: ${own.length}`));
    li.append(about, img, button("Изменить", "btn btn-dark", () => open(artist)));
    return li;
  }

  async function load() {
    const rows = await (await api("rest/v1/artists?select=id,genre,description,bio,photos")).json() as ArtistRow[];
    artists = originals.map(o => ({ ...o, ...rows.find(r => r.id === o.id) }));
    list.replaceChildren(...artists.map(item));
    if (!editing) preview.update({ artists });
  }

  /** An empty translation takes the Russian text (like the tours, BS-R41). */
  function read(): Texts {
    return Object.fromEntries(FIELDS.map(([key]) => {
      const value = (lang: string) => {
        const text = input(key, lang).value.trim();
        return key === "bio" ? text.split(/\s*\n\s*/).join("\n\n") : text.replace(/\s+/g, " ");
      };
      const ru = value("ru");
      return [key, { ru, en: value("en") || ru, it: value("it") || ru }];
    })) as unknown as Texts;
  }

  async function save(): Promise<boolean> {
    if (busy || !editing) return false;
    const artist = editing, texts = read(), empty = FIELDS.find(([key]) => !texts[key].ru);
    if (empty) {
      result.textContent = `Напишите ${empty[1]} по-русски.`;
      input(empty[0], "ru").closest("details")!.open = true;
      input(empty[0], "ru").focus();
      return false;
    }
    busy = true;
    form.inert = true;
    result.textContent = "Сохраняю…";
    try {
      await photos.upload(api);
      const list = photos.photos();
      const row = { id: artist.id, ...texts, photos: isBuilt(artist, list) ? null : list };
      await api("rest/v1/artists?on_conflict=id", {
        method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ ...row, updated_at: new Date().toISOString() })
      });
      artists = artists.map(a => a.id === row.id ? { ...a, ...row } : a);
      close();
      await load();
      result.textContent = SAVED;
      result.focus();
      return true;
    } catch {
      result.textContent = `Не сохранено. ${DOWN}`;
      show(); // a photo may have got a new name
      return false;
    } finally { busy = false; form.inert = false; }
  }

  form.addEventListener("input", show);
  form.addEventListener("submit", event => { event.preventDefault(); void save(); });
  guard({ dirty: () => !!editing && state() !== before, save, discard: close });
  byId("adArtistCancel").addEventListener("click", () => { close(); result.textContent = ""; });
  byId("adArtistReset").addEventListener("click", () => {
    if (!editing) return;
    fill(originals.find(o => o.id === editing!.id)!);
    show();
    result.textContent = "Исходные тексты и фото подставлены. Нажмите «Сохранить», чтобы вернуть их на сайт.";
    result.focus();
  });

  return {
    async show() {
      result.textContent = "";
      try { await load(); } catch { result.textContent = DOWN; }
    },
    /** UC-BS-31: an artist touched in the preview. */
    pick(id: string) {
      const artist = artists.find(a => a.id === id);
      if (artist) open(artist);
    },
    clear() { artists = originals; list.replaceChildren(); close(); result.textContent = ""; }
  };
}
