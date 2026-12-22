/** BS-R42, BS-R63: photos in a form of the cabinet: add, mark the face, choose the first one, remove. */
import { isStored, PHOTO_SIZES, photoUrl, smallName, type ArtistPhoto } from "../lib/artists-view";
import { button, make, type Api } from "./admin-dom";

/** A photo in the form. A new one keeps its two files here until «Сохранить». */
export interface Shot extends ArtistPhoto { artist?: string | undefined; url: string; files?: [Blob, Blob] | undefined }
interface Options {
  list: HTMLUListElement;
  picker: HTMLInputElement;
  /** Addresses of the photos of the build. */
  shots: Record<string, string>;
  tell(text: string): void;
  changed(): void;
  /** No photo at all is allowed here. */
  empty?: boolean;
  /** Words of a single photo: to add, to replace, to take away. */
  words?: [string, string, string];
  /** One more control under a photo. */
  extra?(shot: Shot): HTMLElement | null;
}
const MAX_FILE = 20 * 1024 * 1024;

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
const newName = (folder: string, file: Blob) => `${folder}/${crypto.randomUUID()}.${file.type === "image/webp" ? "webp" : "jpg"}`;

/** The photo ready for the form, or the reason it does not fit. */
async function prepare(file: File, folder: string): Promise<Shot | string> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return `«${file.name}»: нужен снимок JPEG, PNG или WebP.`;
  if (file.size > MAX_FILE) return `«${file.name}» больше 20 МБ. Выберите снимок поменьше.`;
  try {
    const source = await createImageBitmap(file);
    const files: [Blob, Blob] = [await resize(source, PHOTO_SIZES.large), await resize(source, PHOTO_SIZES.small)];
    source.close();
    return { src: newName(folder, files[0]), focus: "50% 30%", url: URL.createObjectURL(files[0]), files };
  } catch { return `«${file.name}» не открывается как снимок.`; }
}

export function photoEditor({ list, picker, shots: built, tell, changed, empty, extra, words = ["Загрузить своё фото", "Заменить своим фото", "Убрать"] }: Options) {
  let shots: Shot[] = [], folder = "", max = 0, visit = 0;

  function item(shot: Shot, index: number): HTMLLIElement {
    const li = make("li");
    const face = button("", "admin-face", () => {});
    const img = make("img"), dot = make("i");
    img.src = shot.url;
    img.alt = "";
    const point = () => shot.focus.split(" ").map(parseFloat) as [number, number];
    const mark = () => {
      const [x, y] = point();
      dot.style.left = `${x}%`;
      dot.style.top = `${y}%`;
      face.setAttribute("aria-label", `Фото ${index + 1}. Лицо: ${x}% слева, ${y}% сверху. Коснитесь лица или двигайте отметку стрелками`);
    };
    const set = (x: number, y: number) => {
      const fit = (n: number) => Math.round(Math.min(100, Math.max(0, n)));
      shot.focus = `${fit(x)}% ${fit(y)}%`;
      mark();
      changed();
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
    if (max > 1) actions.append(index ? button("Сделать главным", "admin-remove", () => { shots = [shot, ...shots.filter(s => s !== shot)]; redraw(); }) : make("span", "Главное фото"));
    if (shots.length > 1 || empty) actions.append(button(max > 1 ? "Убрать" : words[2], "admin-remove", () => { shots = shots.filter(s => s !== shot); redraw(); }));
    const more = extra?.(shot);
    li.append(face, actions, ...(more ? [more] : []));
    return li;
  }
  function draw() {
    list.replaceChildren(...shots.map(item));
    picker.disabled = max > 1 && shots.length >= max; // a single photo is replaced
    picker.multiple = max > 1;
    picker.parentElement!.hidden = picker.disabled;
    picker.parentElement!.firstChild!.textContent = max > 1 ? "Добавить фото" : words[shots.length ? 1 : 0]!;
  }
  const redraw = () => { draw(); changed(); };

  picker.addEventListener("change", async () => {
    const problems: string[] = [], now = visit;
    const files = [...(picker.files ?? [])];
    picker.value = "";
    if (!files.length) return;
    tell("Готовлю фото…");
    for (const file of files) {
      if (max > 1 && shots.length >= max) { problems.push(`Больше ${max} фото здесь быть не может.`); break; }
      const shot = await prepare(file, folder);
      if (visit !== now) return; // the form was closed meanwhile
      if (typeof shot === "string") problems.push(shot);
      else { shots = max > 1 ? [...shots, shot] : [shot]; redraw(); }
    }
    tell(problems.join(" ") || "Фото добавлено. Коснитесь лица на снимке, чтобы сайт его не обрезал.");
  });

  return {
    /** Shows these photos; new ones will be stored in the folder. */
    set(photos: (ArtistPhoto & { artist?: string })[], to: { folder: string; max: number }) {
      ({ folder, max } = to);
      visit++;
      shots = photos.map(p => ({ ...p, url: photoUrl(p.src, built) }));
      draw();
    },
    clear() { visit++; shots = []; list.replaceChildren(); },
    photos: () => shots.map(({ src, focus, artist }) => ({ src, focus, ...(artist ? { artist } : {}) })),
    /** Names and local addresses of the photos not stored yet, for the preview. They live as long as the page does. */
    files: () => shots.filter(s => s.files).flatMap(s => [[s.src, s.url], [smallName(s.src), s.url]] as [string, string][]),
    async upload(api: Api) {
      for (const shot of shots) {
        if (!shot.files || !isStored(shot.src)) continue;
        try {
          for (const [name, file] of [[smallName(shot.src), shot.files[1]], [shot.src, shot.files[0]]] as const)
            await api(`storage/v1/object/artists/${name}`, { method: "POST", headers: { "Content-Type": file.type, "cache-control": "max-age=31536000" }, body: file });
        } catch (error) {
          shot.src = newName(folder, shot.files[0]); // a stored file is never replaced: the next try needs a new name
          throw error;
        }
        shot.files = undefined; // a second try does not send it again
      }
    }
  };
}
