/** BS-R42, UC-BS-20: the «Артисты» section of the organiser's cabinet. The database checks every write (migration 007). */
import built from "../content/artists.json";
import { PHOTO_SIZES, photoUrl, smallName, usablePhotos, type ArtistPhoto, type ArtistRow, type Localized } from "../lib/artists-view";

type Api = (path: string, init?: RequestInit) => Promise<Response>;
/** A photo in the form. A new one keeps its two files here until «Сохранить». */
interface Shot extends ArtistPhoto { url: string; files?: [Blob, Blob] | undefined }

const DOWN = "База сейчас не отвечает. Ничего не потерялось, попробуйте ещё раз.";
const LANGS = ["ru", "en", "it"] as const;
const FIELDS = [["genre", "жанр"], ["description", "короткое описание"], ["bio", "биографию"]] as const;
const MAX_FILE = 20 * 1024 * 1024;
const MAX_PHOTOS = 6;

function make<K extends keyof HTMLElementTagNameMap>(tag: K, text = "", cls = ""): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
function button(label: string, cls: string, act: () => void): HTMLButtonElement {
  const b = make("button", label, cls);
  b.type = "button";
  b.addEventListener("click", act);
  return b;
}

/** Redrawing the photo makes it small and drops hidden data such as the place it was taken. */
async function resize(source: ImageBitmap, longest: number): Promise<Blob> {
  const scale = Math.min(1, longest / Math.max(source.width, source.height));
  const canvas = make("canvas");
  canvas.width = Math.round(source.width * scale);
  canvas.height = Math.round(source.height * scale);
  const draw = canvas.getContext("2d")!;
  draw.fillStyle = "#101114"; // behind a transparent PNG
  draw.fillRect(0, 0, canvas.width, canvas.height);
  draw.imageSmoothingQuality = "high";
  draw.drawImage(source, 0, 0, canvas.width, canvas.height);
  const encode = (type: string) => new Promise<Blob | null>(done => canvas.toBlob(done, type, 0.82));
  // Safari cannot write WebP and answers with a PNG: take JPEG there.
  let blob = await encode("image/webp");
  if (blob?.type !== "image/webp") blob = await encode("image/jpeg");
  if (!blob) throw new Error("encode");
  return blob;
}

/** The photo ready for the form, or the reason it does not fit. */
async function prepare(file: File): Promise<Shot | string> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return `«${file.name}»: нужен снимок JPEG, PNG или WebP.`;
  if (file.size > MAX_FILE) return `«${file.name}» больше 20 МБ. Выберите снимок поменьше.`;
  try {
    const source = await createImageBitmap(file);
    const files: [Blob, Blob] = [await resize(source, PHOTO_SIZES.large), await resize(source, PHOTO_SIZES.small)];
    source.close();
    return { src: "", focus: "50% 30%", url: URL.createObjectURL(files[0]), files };
  } catch { return `«${file.name}» не открывается как снимок.`; }
}

export function initArtists(api: Api) {
  const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  const list = byId<HTMLUListElement>("adArtistList"), form = byId<HTMLFormElement>("adArtist"), result = byId("adArtistResult");
  const head = byId("adArtistHead"), photoList = byId<HTMLUListElement>("adPhotos"), picker = byId<HTMLInputElement>("adPhotoFile");
  const builtPhotos = JSON.parse(form.dataset.photos ?? "{}") as Record<string, ArtistPhoto[]>;
  const builtShots = JSON.parse(form.dataset.shots ?? "{}") as Record<string, string>;
  const originals = built.map(a => ({ id: a.id, name: a.name, genre: a.genre, description: a.description, bio: a.bio, photos: null as ArtistPhoto[] | null }));
  type Artist = (typeof originals)[number];
  let artists: Artist[] = originals;
  let editing: Artist | null = null;
  let shots: Shot[] = [];
  let busy = false;

  const input = (key: string, lang: string) => form.elements.namedItem(`${key}-${lang}`) as HTMLInputElement | HTMLTextAreaElement;
  const photosOf = (a: Artist) => {
    const own = usablePhotos(a.photos, builtShots);
    return own.length ? own : builtPhotos[a.id]!;
  };
  function forget() {
    for (const s of shots) if (s.url.startsWith("blob:")) URL.revokeObjectURL(s.url);
    shots = [];
  }

  function photoItem(shot: Shot, index: number): HTMLLIElement {
    const li = make("li");
    const face = button("", "admin-face", () => {});
    const img = make("img"), dot = make("i");
    img.src = shot.url;
    img.alt = "";
    const point = () => shot.focus.split(" ").map(parseFloat) as [number, number];
    const set = (x: number, y: number) => {
      const fit = (n: number) => Math.round(Math.min(100, Math.max(0, n)));
      shot.focus = `${fit(x)}% ${fit(y)}%`;
      mark();
    };
    const mark = () => {
      const [x, y] = point();
      dot.style.left = `${x}%`;
      dot.style.top = `${y}%`;
      face.setAttribute("aria-label", `Фото ${index + 1}. Лицо: ${x}% слева, ${y}% сверху. Коснитесь лица или двигайте отметку стрелками`);
    };
    face.addEventListener("click", e => {
      if (!e.detail) return; // Enter or Space: there is no point to take
      const box = face.getBoundingClientRect();
      set((e.clientX - box.left) / box.width * 100, (e.clientY - box.top) / box.height * 100);
    });
    face.addEventListener("keydown", e => {
      const step = ({ ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] } as Record<string, [number, number]>)[e.key];
      if (!step) return;
      e.preventDefault();
      const [x, y] = point();
      set(x + step[0], y + step[1]);
    });
    face.append(img, dot);
    mark();
    const actions = make("div", "", "admin-tour-actions");
    actions.append(index ? button("Сделать главным", "admin-remove", () => { shots = [shot, ...shots.filter(s => s !== shot)]; drawPhotos(); }) : make("span", "Главное фото"));
    if (shots.length > 1) actions.append(button("Убрать", "admin-remove", () => { shots = shots.filter(s => s !== shot); drawPhotos(); }));
    li.append(face, actions);
    return li;
  }
  function drawPhotos() {
    photoList.replaceChildren(...shots.map(photoItem));
    picker.disabled = shots.length >= MAX_PHOTOS;
    picker.parentElement!.hidden = picker.disabled;
  }

  function fill(from: Artist) {
    for (const [key] of FIELDS) for (const lang of LANGS) input(key, lang).value = from[key][lang];
    forget();
    shots = photosOf(from).map(p => ({ src: p.src, focus: p.focus, url: photoUrl(p.src, builtShots) }));
    drawPhotos();
  }
  function open(artist: Artist) {
    editing = artist;
    form.reset();
    head.textContent = artist.name;
    fill(artist);
    result.textContent = "";
    form.hidden = false;
    list.hidden = true;
    head.focus({ preventScroll: true });
    form.scrollIntoView({ block: "start" });
  }
  function close() {
    editing = null;
    forget();
    photoList.replaceChildren();
    form.hidden = true;
    list.hidden = false;
  }

  function item(artist: Artist): HTMLLIElement {
    const li = make("li", "", "admin-tour");
    const photos = photosOf(artist), img = make("img", "", "admin-artist-photo"), about = make("div");
    img.src = photoUrl(photos[0]!.src, builtShots);
    img.style.objectPosition = photos[0]!.focus;
    img.alt = "";
    about.append(make("strong", artist.name), make("span", artist.genre.ru), make("span", artist.description.ru), make("span", `Фото: ${photos.length}`));
    li.append(about, img, button("Изменить", "btn btn-dark", () => open(artist)));
    return li;
  }

  async function load() {
    const rows = await (await api("rest/v1/artists?select=id,genre,description,bio,photos")).json() as ArtistRow[];
    artists = originals.map(o => ({ ...o, ...rows.find(r => r.id === o.id) }));
    list.replaceChildren(...artists.map(item));
  }

  picker.addEventListener("change", async () => {
    const artist = editing, problems: string[] = [];
    const files = [...(picker.files ?? [])];
    picker.value = "";
    if (!artist || !files.length) return;
    result.textContent = "Готовлю фото…";
    for (const file of files) {
      if (shots.length >= MAX_PHOTOS) { problems.push(`Больше ${MAX_PHOTOS} фото у артиста быть не может.`); break; }
      const shot = await prepare(file);
      if (editing !== artist) return; // the form was closed meanwhile
      if (typeof shot === "string") problems.push(shot);
      else { shots.push(shot); drawPhotos(); }
    }
    result.textContent = problems.join(" ") || "Фото добавлено. Отметьте на нём лицо и нажмите «Сохранить».";
  });

  /** Russian is required; an empty translation takes the Russian text (like the tours, BS-R41). */
  function collect(): Record<(typeof FIELDS)[number][0], Localized> | null {
    const out = {} as Record<(typeof FIELDS)[number][0], Localized>;
    for (const [key, label] of FIELDS) {
      const value = (lang: string) => {
        const text = input(key, lang).value.trim();
        return key === "bio" ? text.split(/\s*\n\s*/).join("\n\n") : text.replace(/\s+/g, " ");
      };
      const ru = value("ru");
      if (!ru) {
        result.textContent = `Напишите ${label} по-русски.`;
        input(key, "ru").closest("details")!.open = true;
        input(key, "ru").focus();
        return null;
      }
      out[key] = { ru, en: value("en") || ru, it: value("it") || ru };
    }
    return out;
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (busy || !editing) return;
    const artist = editing, texts = collect();
    if (!texts) return;
    const saving = [...shots];
    busy = true;
    result.textContent = "Сохраняю…";
    try {
      for (const shot of saving) {
        if (!shot.files) continue;
        // a new name on every try: a stored file is never replaced
        const src = `${artist.id}/${crypto.randomUUID()}.${shot.files[0].type === "image/webp" ? "webp" : "jpg"}`;
        for (const [name, file] of [[smallName(src), shot.files[1]], [src, shot.files[0]]] as const)
          await api(`storage/v1/object/artists/${name}`, { method: "POST", headers: { "Content-Type": file.type, "cache-control": "max-age=31536000" }, body: file });
        shot.src = src;
        shot.files = undefined; // a second try does not send it again
      }
      const photos = saving.map(({ src, focus }) => ({ src, focus }));
      const same = JSON.stringify(photos) === JSON.stringify(builtPhotos[artist.id]);
      await api("rest/v1/artists?on_conflict=id", {
        method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({ id: artist.id, ...texts, photos: same ? null : photos, updated_at: new Date().toISOString() })
      });
      if (editing === artist) close();
      await load();
      result.textContent = "Сохранено. Обновите сайт, и изменения уже там.";
      result.focus();
    } catch { result.textContent = `Не сохранено. ${DOWN}`; }
    finally { busy = false; }
  });
  byId("adArtistCancel").addEventListener("click", () => { close(); result.textContent = ""; });
  byId("adArtistReset").addEventListener("click", () => {
    if (!editing) return;
    fill(originals.find(o => o.id === editing!.id)!);
    result.textContent = "Исходные тексты и фото подставлены. Нажмите «Сохранить», чтобы вернуть их на сайт.";
    result.focus();
  });

  return {
    async show() {
      result.textContent = "";
      try { await load(); } catch { result.textContent = DOWN; }
    },
    clear() { artists = originals; list.replaceChildren(); close(); result.textContent = ""; }
  };
}
