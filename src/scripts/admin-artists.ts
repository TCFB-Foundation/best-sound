/** BS-R42, UC-BS-20: the «Артисты» section of the organiser's cabinet. The database checks every write (migration 007). */
import built from "../content/artists.json";
import { isNewArtist, photoUrl, usablePhotos, type ArtistPhoto, type ArtistRow, type Localized } from "../lib/artists-view";
import { button, byId, DOWN, formClosed, formOpened, formState, make, SAVED, type Api } from "./admin-dom";
import { setNames } from "./admin-names";
import { guard, leave } from "./admin-guard";
import { photoEditor } from "./admin-photos";
import type { Preview } from "./admin-preview";

const LANGS = ["ru", "en", "it"] as const;
const FIELDS = [["genre", "жанр"], ["description", "короткое описание"], ["bio", "биографию"]] as const;
type Texts = Record<(typeof FIELDS)[number][0], Localized>;
const MAX_PHOTOS = 6;

export function initArtists(api: Api, preview: Preview) {
  const list = byId<HTMLUListElement>("cabArtistList"), form = byId<HTMLFormElement>("cabArtist"), result = byId("cabArtistResult");
  const head = byId("cabArtistHead");
  const builtPhotos = JSON.parse(form.dataset.photos ?? "{}") as Record<string, ArtistPhoto[]>;
  const builtShots = JSON.parse(form.dataset.shots ?? "{}") as Record<string, string>;
  type Artist = Texts & { id: string; name: string; hidden: boolean; photos: ArtistPhoto[] | null };
  const originals: Artist[] = built.map(a => ({ id: a.id, name: a.name, genre: a.genre, description: a.description, bio: a.bio, photos: null, hidden: false }));
  const add = byId<HTMLButtonElement>("cabArtistAdd"), name = byId<HTMLInputElement>("cabArtistName"), reset = byId("cabArtistReset");
  let artists: Artist[] = originals;
  let editing: Artist | null = null;
  let before = "";
  let busy = false;
  const photos = photoEditor({
    list: byId<HTMLUListElement>("cabPhotos"), picker: byId<HTMLInputElement>("cabPhotoFile"), shots: builtShots,
    tell: text => { result.textContent = text; }, changed: () => show()
  });
  const state = () => formState(form) + JSON.stringify(photos.photos());

  const input = (key: string, lang: string) => form.elements.namedItem(`${key}-${lang}`) as HTMLInputElement | HTMLTextAreaElement;
  const photosOf = (a: Artist) => {
    const own = usablePhotos(a.photos, builtShots);
    return own.length ? own : builtPhotos[a.id] ?? [];
  };
  const readName = () => name.value.trim().replace(/\s+/g, " ");
  const placeOf = (id: string) => `.artist-card[data-artist="${id}"]`;
  const isBuilt = (artist: Artist, list: ArtistPhoto[]) => JSON.stringify(list) === JSON.stringify(builtPhotos[artist.id]);

  /** The page shows the form as it is now. */
  function show() {
    if (!editing) return;
    const draft = { ...editing, ...read(), name: readName() || "Имя артиста", photos: photos.photos(), hidden: false };
    const known = artists.some(a => a.id === draft.id);
    preview.update({ artists: known ? artists.map(a => a.id === draft.id ? draft : a) : [...artists, draft], files: photos.files(), ...(known ? {} : { at: placeOf(draft.id) }) });
  }

  function fill(from: Artist) {
    name.value = from.name;
    for (const [key] of FIELDS) for (const lang of LANGS) input(key, lang).value = from[key][lang];
    photos.set(photosOf(from).map(({ src, focus }) => ({ src, focus })), { folder: from.id, max: MAX_PHOTOS });
  }
  function open(artist: Artist) {
    editing = artist;
    form.reset();
    head.textContent = artist.name || "Новый артист";
    reset.hidden = isNewArtist(artist.id);
    fill(artist);
    before = state();
    result.textContent = "";
    form.hidden = false;
    add.hidden = list.hidden = true;
    formOpened();
    preview.look("beside");
    preview.update({ artists, at: placeOf(artist.id) });
    if (!artist.name) show();
    head.focus({ preventScroll: true });
    form.scrollIntoView({ block: "start" });
  }
  function close() {
    const was = editing;
    editing = null;
    photos.clear();
    form.hidden = true;
    add.hidden = list.hidden = false;
    preview.look(null);
    if (was) { preview.update({ artists }); formClosed(); }
  }

  function item(artist: Artist): HTMLLIElement {
    const li = make("li", "", "cab-row admin-tour");
    const own = photosOf(artist), img = make("img", "", "admin-artist-photo"), about = make("div");
    img.src = photoUrl(own[0]!.src, builtShots);
    img.style.objectPosition = own[0]!.focus;
    img.alt = "";
    about.append(make("strong", artist.name), make("span", artist.genre.ru), make("span", artist.description.ru), make("span", `Фото: ${own.length}`));
    const actions = make("div", "", "admin-tour-actions"), confirm = make("div", "", "admin-confirm");
    const no = button("Отмена", "btn btn-dark", () => { confirm.hidden = true; actions.hidden = false; remove.focus(); });
    const remove = button("Убрать с сайта", "admin-remove", () => {
      if (artists.filter(a => !a.hidden).length < 2) { result.textContent = "Это последний артист на сайте. Сначала добавьте другого."; result.focus(); return; }
      confirm.hidden = false;
      actions.hidden = true;
      no.focus();
    });
    confirm.hidden = true;
    confirm.append(make("p", "Убрать артиста с сайта? Будущие концерты тоже уйдут, прошедшие останутся. Артиста можно будет вернуть."), button("Да, убрать", "btn btn-red", () => void toggle(artist, true)), no);
    if (artist.hidden) {
      about.append(make("span", "Скрыт"));
      li.classList.add("is-deleted");
      actions.append(button("Вернуть на сайт", "btn btn-dark", () => void toggle(artist, false)));
    } else actions.append(button("Изменить", "btn btn-dark", () => open(artist)), remove);
    li.append(img, about, actions, confirm);
    return li;
  }

  async function load() {
    const rows = await (await api("rest/v1/artists?select=id,name,genre,description,bio,photos,hidden&order=created_at")).json() as ArtistRow[];
    setNames(rows);
    artists = [...originals.map(o => { const row = rows.find(r => r.id === o.id); return { ...o, ...row, name: row?.name || o.name, hidden: row?.hidden ?? false }; }),
      ...rows.filter(r => isNewArtist(r.id)).map(r => ({ ...r, name: r.name ?? "" }))];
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

  /** One row of the table; what is the same as in the build is left to the build. */
  async function send(artist: Artist) {
    const original = originals.find(o => o.id === artist.id);
    const row = { ...artist, name: artist.name === original?.name ? null : artist.name, photos: artist.photos && isBuilt(artist, artist.photos) ? null : artist.photos };
    await api("rest/v1/artists?on_conflict=id", {
      method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ ...row, updated_at: new Date().toISOString() })
    });
  }
  async function toggle(artist: Artist, hidden: boolean) {
    if (busy) return;
    busy = true;
    result.textContent = "Сохраняю…";
    try {
      await send({ ...artist, hidden });
      await load();
      result.textContent = hidden ? "Артист убран с сайта. Вернуть можно в этом же списке." : "Артист снова на сайте.";
      result.focus();
    } catch { result.textContent = `Не сохранено. ${DOWN}`; }
    finally { busy = false; }
  }

  async function save(): Promise<boolean> {
    if (busy || !editing) return false;
    const artist = editing, fresh = isNewArtist(artist.id), texts = read(), empty = FIELDS.find(([key]) => !texts[key].ru && !(fresh && key === "bio"));
    if (!readName()) { result.textContent = "Напишите имя артиста."; name.focus(); return false; }
    if (empty) {
      result.textContent = `Напишите ${empty[1]} по-русски.`;
      input(empty[0], "ru").closest("details")!.open = true;
      input(empty[0], "ru").focus();
      return false;
    }
    if (!photos.photos().length) { result.textContent = "Добавьте хотя бы одно фото."; byId("cabPhotoFile").focus(); return false; }
    busy = true;
    form.inert = true;
    result.textContent = "Сохраняю…";
    try {
      await photos.upload(api);
      const row: Artist = { ...artist, ...texts, name: readName(), photos: photos.photos(), hidden: false };
      await send(row);
      artists = artists.some(a => a.id === row.id) ? artists.map(a => a.id === row.id ? row : a) : [...artists, row];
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
  function fresh() {
    const blank = () => ({ ru: "", en: "", it: "" });
    open({ id: `a-${crypto.randomUUID()}`, name: "", genre: blank(), description: blank(), bio: blank(), photos: null, hidden: false });
    name.focus({ preventScroll: true });
  }
  add.addEventListener("click", fresh);
  byId("cabArtistCancel").addEventListener("click", () => leave(() => { close(); result.textContent = ""; }));
  reset.addEventListener("click", () => {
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
    add: fresh,
    /** UC-BS-31: an artist touched in the preview. */
    pick(id: string) {
      const artist = artists.find(a => a.id === id);
      if (artist) open(artist);
    },
    clear() { artists = originals; list.replaceChildren(); close(); result.textContent = ""; }
  };
}
