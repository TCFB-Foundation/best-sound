/** BS-R63, UC-BS-30: the «Сайт» section of the organiser's cabinet. The database checks every write (migration 008). */
import {
  blocks, EMAIL, HIDDEN, hiddenBlocks, isPhone, original, photoKey, photosOf, valueOf,
  type Block, type BlockPhoto, type Content, type Field, type PhotoSet, type Value
} from "../lib/content-schema";
import type { Localized } from "../lib/artists-view";
import { button, byId, DOWN, formClosed, formOpened, formState, make, SAVED, type Api } from "./admin-dom";
import { artistOptions, loadNames } from "./admin-names";
import { guard, leave } from "./admin-guard";
import { photoEditor } from "./admin-photos";
import type { Preview } from "./admin-preview";

const OTHER = [["en", "по-английски"], ["it", "по-итальянски"]] as const;
/** Looks empty in the preview, but is not: an empty text would bring the original back. */
const NOTHING = "\u200b";
const many = (f: Field) => f.kind === "text" || f.kind === "long";
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function initSite(api: Api, preview: Preview, goTo: (tab: "tours" | "artists") => void) {
  const menu = byId("cabSiteMenu"), list = byId<HTMLOListElement>("cabBlocks"), form = byId<HTMLFormElement>("cabBlock"), result = byId("cabSiteResult");
  const head = byId("cabBlockHead"), box = byId("cabBlockFields"), shown = byId<HTMLInputElement>("cabBlockShown"), more = byId<HTMLButtonElement>("cabBlockMore");
  const built = JSON.parse(form.dataset.photos ?? "{}") as Record<PhotoSet, BlockPhoto[]>;
  const thumbs = JSON.parse(list.dataset.thumbs ?? "{}") as Record<string, string>, onSite = byId<HTMLButtonElement>("cabOnSite");
  let photosOnly = false;
  let saved: Content = {};
  let editing: Block | null = null;
  let before = "";
  let busy = false;

  const photos = photoEditor({
    list: byId<HTMLUListElement>("cabBlockPhotos"), picker: byId<HTMLInputElement>("cabBlockFile"),
    shots: JSON.parse(form.dataset.shots ?? "{}") as Record<string, string>,
    tell: text => { result.textContent = text; }, changed: () => show(),
    extra: shot => {
      if (editing?.id !== "gallery") return null;
      const label = make("label", "Кто на фото"), choice = make("select");
      shot.artist ??= "safina";
      choice.append(...artistOptions(shot.artist));
      choice.value = shot.artist;
      choice.addEventListener("change", () => { shot.artist = choice.value; show(); });
      label.append(choice);
      return label;
    }
  });
  const input = (key: string, lang = "ru") => form.elements.namedItem(`${key}|${lang}`) as HTMLInputElement | HTMLTextAreaElement;
  const state = () => formState(form) + JSON.stringify(photos.photos());

  function control(field: Field, lang: string, label: string): HTMLLabelElement {
    const wrap = make("label", label);
    const node = field.kind === "long" ? make("textarea") : make("input");
    node.name = `${field.key}|${lang}`;
    node.autocomplete = "off";
    node.maxLength = field.kind === "number" ? 9 : field.max;
    if (node instanceof HTMLTextAreaElement) node.rows = Math.min(8, Math.ceil(field.max / 60));
    else if (field.kind === "number") node.inputMode = "numeric";
    else if (field.kind === "email" || field.kind === "phone") node.type = field.kind === "email" ? "email" : "tel";
    const left = make("small");
    node.addEventListener("input", () => {
      const rest = node.maxLength - node.value.length;
      left.textContent = field.kind !== "number" && rest <= 15 ? `Осталось знаков: ${rest}` : "";
    });
    wrap.append(node);
    if (field.hint && lang === "ru") wrap.append(make("small", field.hint));
    wrap.append(left);
    return wrap;
  }

  /** Puts the values into the form. */
  function fill(block: Block, content: Content) {
    for (const field of block.fields) {
      const v = valueOf(field, content);
      if (many(field)) for (const lang of ["ru", "en", "it"] as const) input(field.key, lang).value = (v as Localized)[lang];
      else input(field.key).value = String(v);
    }
    shown.checked = !hiddenBlocks(content).includes(block.id);
    if (block.photos) photos.set(photosOf(block.photos.set, content, built[block.photos.set]), { folder: "site", max: block.photos.max });
  }

  /** What the form holds now, as rows of the table; null means the original. */
  function read(block: Block): Content {
    const out: Content = {};
    for (const field of block.fields) {
      const get = (lang?: string) => input(field.key, lang).value.trim().replace(/\s+/g, " ");
      const ru = get();
      const value: Value = many(field) ? { ru, en: get("en") || ru, it: get("it") || ru } : field.kind === "number" ? (/^[\d\s]+$/.test(ru) ? Number(ru.replace(/\s/g, "")) : NaN) : ru;
      out[field.key] = same(value, original[field.key]) ? null : value;
    }
    if (block.photos) {
      const now = photos.photos();
      out[photoKey(block.photos.set)] = same(now, built[block.photos.set]) ? null : now;
    }
    if (block.hideable) {
      const off = [...hiddenBlocks(saved).filter(id => id !== block.id), ...(shown.checked ? [] : [block.id])];
      out[HIDDEN] = off.length ? off : null;
    }
    return out;
  }

  /** The page shows the form as it is now. */
  function show() {
    if (!editing) return;
    const draft = read(editing);
    for (const field of editing.fields) {
      const v = draft[field.key];
      if (v === null || v === undefined) continue;
      if (many(field) && !(v as Localized).ru) draft[field.key] = { ru: NOTHING, en: NOTHING, it: NOTHING };
      else if (field.key === "heroName" && !v) draft[field.key] = NOTHING;
    }
    preview.update({ content: { ...saved, ...draft }, files: photos.files() });
  }

  function open(block: Block) {
    editing = block;
    head.textContent = block.title;
    box.replaceChildren(...block.fields.map(f => control(f, "ru", f.label)));
    const texts = block.fields.filter(many);
    if (texts.length) {
      const details = make("details");
      details.append(make("summary", "Другие языки"), make("p", "Изменили русский текст: проверьте перевод. Если его стереть, там будет русский."),
        ...texts.flatMap(f => OTHER.map(([lang, name]) => control(f, lang, `${f.label}, ${name}`))));
      box.append(details);
    }
    byId("cabBlockShownBox").hidden = !block.hideable;
    byId("cabBlockPhotoBox").hidden = !block.photos;
    byId("cabBlockPhotoHint").textContent = `${block.photos?.hint ?? ""} Коснитесь лица на снимке, чтобы сайт его не обрезал.`;
    more.hidden = !block.more;
    more.textContent = block.more?.label ?? "";
    fill(block, saved);
    before = state();
    result.textContent = "";
    form.hidden = false;
    menu.hidden = true;
    formOpened();
    preview.update({ content: saved, at: block.at });
    preview.look("beside");
    head.focus({ preventScroll: true });
    form.scrollIntoView({ block: "start" });
  }
  function close() {
    const was = editing;
    editing = null;
    photos.clear();
    box.replaceChildren();
    form.hidden = true;
    menu.hidden = false;
    choose(false);
    if (was) { preview.update({ content: saved }); formClosed(); }
  }
  /** The other way to find a part: a tap on the page itself. */
  function choose(on: boolean) {
    list.hidden = on;
    onSite.textContent = on ? "← Вернуться к списку" : "Выбрать прямо на сайте";
    preview.look(on ? "below" : null);
  }

  function draw() {
    const off = hiddenBlocks(saved);
    const shownBlocks = blocks.filter(b => !photosOnly || b.photos || b.id === "artists" || b.id === "archive");
    list.replaceChildren(...shownBlocks.map(block => {
      const li = make("li"), b = button("", "cab-block", () => { if (photosOnly && !block.photos && block.more) goTo(block.more.tab); else open(block); }), img = make("img");
      img.src = thumbs[block.id] ?? "";
      img.alt = "";
      img.loading = "lazy";
      b.append(img);
      b.dataset.open = block.id;
      b.append(make("strong", photosOnly && block.id === "archive" ? "Концерты" : block.title));
      if (off.includes(block.id)) b.append(make("span", "Скрыт"));
      li.append(b);
      return li;
    }));
  }
  async function load() {
    const [answer] = await Promise.all([api("rest/v1/site_content?select=key,value"), loadNames(api)]);
    const rows = await answer.json() as { key: string; value: Value }[];
    saved = Object.fromEntries(rows.map(r => [r.key, r.value]));
    draw();
    if (!editing) preview.update({ content: saved });
  }

  /** The first thing to correct, or null. */
  function problem(block: Block, values: Content): [Field, string] | null {
    for (const field of block.fields) {
      const v = values[field.key];
      if (v === null || v === undefined) continue;
      if (many(field) ? !(v as Localized).ru : v === "") return [field, `Заполните поле «${field.label}»${many(field) ? " по-русски" : ""}.`];
      if (field.kind === "number" && !(Number.isInteger(v) && (v as number) <= field.max)) return [field, `«${field.label}»: напишите число без букв, не больше ${field.max.toLocaleString("ru-RU")}.`];
      if (field.kind === "email" && !EMAIL.test(v as string)) return [field, "Проверьте почту: нужен адрес вида name@site.ru."];
      if (field.kind === "phone" && !isPhone(v as string)) return [field, "Проверьте телефон: нужен полный номер, например +7 (926) 000-00-00."];
    }
    return null;
  }

  async function save(): Promise<boolean> {
    if (busy || !editing) return false;
    const block = editing, wrong = problem(block, read(block));
    if (wrong) {
      result.textContent = wrong[1];
      input(wrong[0].key).focus();
      return false;
    }
    busy = true;
    form.inert = true;
    result.textContent = "Сохраняю…";
    try {
      if (block.photos) await photos.upload(api);
      const values = read(block);
      const updated_at = new Date().toISOString();
      const rows = Object.entries(values).filter(([key, value]) => !same(value, saved[key] ?? null)).map(([key, value]) => ({ key, value, updated_at }));
      if (rows.length) await api("rest/v1/site_content?on_conflict=key", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(rows) });
      saved = { ...saved, ...values };
      close();
      draw();
      result.textContent = rows.length ? SAVED : "Здесь ничего не изменилось.";
      result.focus();
      return true;
    } catch {
      result.textContent = `Не сохранено. ${DOWN}`;
      if (editing) show(); // a photo may have got a new name
      return false;
    } finally { busy = false; form.inert = false; }
  }

  form.addEventListener("input", show);
  form.addEventListener("submit", event => { event.preventDefault(); void save(); });
  byId("cabBlockCancel").addEventListener("click", () => leave(() => { close(); result.textContent = ""; }));
  onSite.addEventListener("click", () => choose(!list.hidden));
  byId("cabBlockReset").addEventListener("click", () => {
    if (!editing) return;
    fill(editing, {});
    show();
    result.textContent = "Исходный вариант подставлен. Нажмите «Сохранить», чтобы вернуть его на сайт.";
    result.focus();
  });
  more.addEventListener("click", () => { const tab = editing?.more?.tab; if (tab) leave(() => goTo(tab)); });
  guard({ dirty: () => !!editing && state() !== before, save, discard: close });

  return {
    async show() {
      result.textContent = "";
      photosOnly = false;
      choose(false);
      try { await load(); } catch { list.replaceChildren(); result.textContent = DOWN; }
    },
    /** BS-R70: only the parts that have photos. */
    only(kind: "photo") { photosOnly = kind === "photo"; draw(); },
    /** UC-BS-30: a block touched in the preview. */
    pick(id: string) {
      const block = blocks.find(b => b.id === id);
      if (block && list.children.length) open(block);
    },
    clear() { saved = {}; close(); list.replaceChildren(); result.textContent = ""; }
  };
}
