/** BS-R41, UC-BS-19: the «Афиша» section of the organiser's cabinet. The database checks every write (migration 006). */
import { cityNames } from "../i18n/cities";
import type { Tour, TourDate } from "../lib/tours-view";
import { button, DOWN, formState, make, SAVED, type Api } from "./admin-dom";
import { artistOptions, isAway, loadNames, nameOf } from "./admin-names";
import { guard } from "./admin-guard";
import { photoEditor } from "./admin-photos";
import type { Preview } from "./admin-preview";

type Row = Tour & { hidden: boolean; deleted_at: string | null };

const byRussian = new Map(Object.entries(cityNames).flatMap(([key, [ru]]) => [[ru.toLowerCase(), key], [key.toLowerCase(), key]] as [string, string][]));
/** A new city asks for its country: with a silent "Russia" the country counter would be wrong (BS-R28). */
const COUNTRIES = "RU BY KZ UZ KG TJ TM AM AZ GE MD UA AT AE AL AR AU BA BE BG BH BR CA CH CL CN CO CU CY CZ DE DK DO DZ EE EG ES FI FR GB GR HK HR HU ID IE IL IN IS IT JO JP KE KR KW LB LI LT LU LV MA MC ME MK MN MT MX MY NL NO NZ OM PE PH PL PT QA RO RS SA SE SG SI SK SM TH TN TR TW US VA VE VN ZA".split(" ");
const countryName = new Intl.DisplayNames(["ru"], { type: "region" });
const countries = COUNTRIES.map(code => [code, countryName.of(code) ?? code] as const).sort((a, b) => a[1].localeCompare(b[1], "ru"));
const day = (iso: string) => iso.split("-").reverse().join(".");

function field(label: string, input: HTMLInputElement | HTMLSelectElement): HTMLLabelElement {
  const box = make("label", label);
  box.append(input);
  return box;
}
function text(value = "", max = 80): HTMLInputElement {
  const input = make("input");
  input.value = value;
  input.maxLength = max;
  input.autocomplete = "off";
  return input;
}
export function initTours(api: Api, preview: Preview) {
  const rest: Api = (path, init) => api(`rest/v1/${path}`, init);
  const list = document.getElementById("cabTours") as HTMLUListElement;
  const form = document.getElementById("cabTour") as HTMLFormElement;
  const add = document.getElementById("cabTourAdd") as HTMLButtonElement;
  const result = document.getElementById("cabTourResult") as HTMLElement;
  const artist = document.getElementById("cabTourArtist") as HTMLSelectElement;
  const titles = { ru: document.getElementById("cabTourRu") as HTMLInputElement, en: document.getElementById("cabTourEn") as HTMLInputElement, it: document.getElementById("cabTourIt") as HTMLInputElement };
  const dates = document.getElementById("cabTourDates") as HTMLElement;
  /** Photos of the build that a tour may take. */
  const ready = JSON.parse(form.dataset.photos ?? "{}") as Record<string, string>, faces = JSON.parse(form.dataset.focus ?? "{}") as Record<string, string>;
  const choices = document.getElementById("cabTourShots") as HTMLElement, choiceBox = document.getElementById("cabTourReady") as HTMLDetailsElement;
  const photo = photoEditor({
    list: document.getElementById("cabTourPhotos") as HTMLUListElement, picker: document.getElementById("cabTourFile") as HTMLInputElement,
    shots: ready, empty: true, tell: words => { result.textContent = words; }, changed: () => { hint(); show(); }
  });
  const setPhoto = (src?: string | null, focus?: string | null) => photo.set(src ? [{ src, focus: focus ?? faces[src] ?? "50% 30%" }] : [], { folder: "tours", max: 1 });
  /** The photo as two columns of the table; a point that is the same as in the build is left to the build. */
  const chosen = () => {
    const now = photo.photos()[0];
    return { photo: now?.src ?? null, focus: !now || now.focus === faces[now.src] ? null : now.focus };
  };
  const state = () => formState(form) + JSON.stringify(photo.photos());
  function hint() {
    document.getElementById("cabTourPhotoHint")!.textContent = photo.photos().length
      ? "Коснитесь лица на снимке, чтобы сайт его не обрезал." : "Сейчас фото нет: сайт сам рисует обложку.";
  }
  let rows: Row[] = [];
  let editing: string | null = null;
  let before = "";
  let busy = false;

  const cities = document.getElementById("cabCities") as HTMLDataListElement;

  /** Cities added earlier in other tours: the organiser describes a city once. */
  const used = () => new Map(rows.flatMap(r => r.dates).filter(d => d.ru && !cityNames[d.city]).map(d => [d.ru!.toLowerCase(), d]));

  /** One date with its city. A city the site does not know yet asks for its names and country. */
  function dateRow(d?: TourDate): HTMLElement {
    const box = make("fieldset", "", "admin-date-row");
    const when = text(d?.date ?? "", 10);
    when.type = "date";
    when.min = "2000-01-01";
    when.max = "2099-12-31";
    const known = d ? cityNames[d.city] : undefined;
    const city = text(known?.[0] ?? d?.ru ?? d?.city ?? "");
    city.setAttribute("list", "cabCities");
    const en = text(d && !known ? d.city : ""), it = text(d && !known ? d.it ?? "" : ""), cc = make("select");
    cc.append(new Option("Выберите страну", ""), ...countries.map(([code, name]) => new Option(name, code)));
    if (d?.cc && !COUNTRIES.includes(d.cc)) cc.append(new Option(countryName.of(d.cc) ?? d.cc, d.cc));
    cc.value = d?.cc ?? "";
    en.dataset.part = "en"; it.dataset.part = "it"; cc.dataset.part = "cc";
    when.dataset.part = "date"; city.dataset.part = "city";
    const extra = make("div", "", "admin-city-new");
    extra.append(field("Страна", cc), field("Город по-английски (можно не заполнять)", en), field("Город по-итальянски (можно не заполнять)", it));
    const check = () => { const name = city.value.trim().toLowerCase(); extra.hidden = !name || byRussian.has(name) || (d?.ru?.toLowerCase() !== name && used().has(name)); };
    city.addEventListener("input", check);
    check();
    const remove = button("Убрать дату", "admin-remove", () => { box.remove(); if (!dates.children.length) dates.append(dateRow()); show(); });
    box.append(field("Дата", when), field("Город", city), remove, extra);
    return box;
  }

  function collect(): TourDate[] | string {
    const out: TourDate[] = [];
    for (const box of dates.children) {
      const value = (part: string) => (box.querySelector(`[data-part="${part}"]`) as HTMLInputElement | HTMLSelectElement).value.trim();
      const date = value("date"), ru = value("city");
      if (!date && !ru) continue;
      if (!date || !ru) return "Заполните и дату, и город.";
      const key = byRussian.get(ru.toLowerCase());
      if (key) { out.push({ date, city: key }); continue; }
      const old = box.querySelector<HTMLElement>(".admin-city-new")!.hidden ? used().get(ru.toLowerCase()) : undefined;
      if (old) { out.push({ ...old, date }); continue; }
      const en = value("en") || ru, cc = value("cc");
      if (!cc) return `Выберите страну для города «${ru}».`;
      out.push({ date, city: en, ru, it: value("it") || en, cc });
    }
    return out.length ? out.sort((a, b) => a.date.localeCompare(b.date)) : "Добавьте хотя бы одну дату с городом.";
  }

  const visible = () => rows.filter(r => !r.hidden && !r.deleted_at);
  const readTitle = () => {
    const [ru, en, it] = [titles.ru, titles.en, titles.it].map(i => i.value.trim()) as [string, string, string];
    return { ru, en: en || ru, it: it || en || ru };
  };
  const placeOf = (id: string) => `[data-upcoming-tour="${id}"], [data-tour="${id}"]`;
  /** The page shows the form as it is now; a tour that is not finished yet keeps its last full dates. */
  function show(at?: string) {
    const days = collect(), id = editing ?? "new";
    const last = rows.find(r => r.id === editing)?.dates ?? [];
    const draft = { id, artist: artist.value, year: 0, title: readTitle(), ...chosen(), dates: typeof days === "string" ? last : days };
    draft.year = Number(draft.dates[0]?.date.slice(0, 4) ?? 0);
    preview.update({ tours: [...visible().filter(r => r.id !== id), draft], files: photo.files(), ...(at ? { at } : {}) });
  }

  function open(row?: Row) {
    editing = row?.id ?? null;
    form.reset();
    document.getElementById("cabTourHead")!.textContent = row ? "Изменить тур" : "Новый тур";
    artist.replaceChildren(...artistOptions(row?.artist));
    if (row) artist.value = row.artist;
    for (const lang of ["ru", "en", "it"] as const) titles[lang].value = row?.title[lang] ?? "";
    // a photo belongs to one card only (BS-R11)
    const taken = new Set(rows.filter(r => r.id !== editing && !r.deleted_at).map(r => r.photo));
    const free = Object.keys(ready).filter(f => !taken.has(f));
    choiceBox.hidden = !free.length;
    choiceBox.open = false;
    choices.replaceChildren(...free.map((f, i) => {
      const pick = button("", "admin-ready-shot", () => { setPhoto(f); hint(); show(placeOf(editing ?? "new")); }), img = make("img");
      img.src = ready[f]!;
      img.alt = `Готовое фото ${i + 1}`;
      img.loading = "lazy";
      pick.append(img);
      return pick;
    }));
    setPhoto(row?.photo, row?.focus);
    hint();
    dates.replaceChildren(...(row?.dates.length ? row.dates.map(dateRow) : [dateRow()]));
    before = state();
    show(row ? placeOf(row.id) : "#upcoming");
    result.textContent = "";
    form.hidden = false;
    add.hidden = list.hidden = true;
    artist.focus({ preventScroll: true });
    form.scrollIntoView({ block: "start" });
  }
  function close() {
    if (!form.hidden) preview.update({ tours: visible() });
    form.hidden = true;
    photo.clear();
    add.hidden = list.hidden = false;
  }

  const patch = (id: string, body: object) => rest(`tours?id=eq.${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ ...body, updated_at: new Date().toISOString() }) });
  async function change(row: Row, body: object, done: string) {
    result.textContent = "Сохраняю…";
    try {
      await patch(row.id, body);
      await load();
      result.textContent = done;
      result.focus();
    } catch { result.textContent = `Не сохранено. ${DOWN}`; }
  }

  function item(row: Row): HTMLLIElement {
    const li = make("li", "", "admin-tour");
    const first = row.dates[0]?.date, last = row.dates.at(-1)?.date;
    const state = row.deleted_at ? "Удалён" : row.hidden ? "Скрыт"
      : isAway(row.artist) ? "Артист убран с сайта: видны только прошедшие концерты" : "На сайте";
    const about = make("div");
    about.append(make("strong", `${nameOf(row.artist)} · ${row.year}`), make("span", row.title.ru),
      make("span", `${first ? `${day(first)} – ${day(last!)}` : "без дат"} · дат: ${row.dates.length} · ${state}`));
    const actions = make("div", "", "admin-tour-actions");
    if (row.deleted_at) actions.append(button("Вернуть", "btn btn-dark", () => void change(row, { deleted_at: null }, "Тур возвращён.")));
    else {
      const confirm = make("div", "", "admin-confirm");
      const no = button("Отмена", "btn btn-dark", () => { confirm.hidden = true; actions.hidden = false; remove.focus(); });
      confirm.hidden = true;
      confirm.append(make("p", "Убрать тур с сайта? Его можно будет вернуть."),
        button("Да, удалить", "btn btn-red", () => void change(row, { deleted_at: new Date().toISOString() }, "Тур удалён. Вернуть можно в этом же списке.")), no);
      const remove = button("Удалить", "admin-remove", () => { confirm.hidden = false; actions.hidden = true; no.focus(); });
      actions.append(button("Изменить", "btn btn-dark", () => open(row)),
        button(row.hidden ? "Показать" : "Скрыть", "btn btn-dark", () => void change(row, { hidden: !row.hidden }, row.hidden ? "Тур снова на сайте." : "Тур скрыт с сайта.")), remove);
      li.append(about, actions, confirm);
      return li;
    }
    li.classList.add("is-deleted");
    li.append(about, actions);
    return li;
  }

  async function load() {
    const [answer] = await Promise.all([rest("tours?select=id,artist,year,title,photo,focus,dates,hidden,deleted_at"), loadNames(api)]);
    const data = await answer.json() as Row[];
    const latest = (r: Row) => r.dates.at(-1)?.date ?? "";
    rows = data.sort((a, b) => Number(!!a.deleted_at) - Number(!!b.deleted_at) || latest(b).localeCompare(latest(a)));
    list.replaceChildren(...rows.map(item));
    cities.replaceChildren(...[...Object.values(cityNames).map(([ru]) => ru), ...[...used().values()].map(d => d.ru!)].map(ru => new Option(ru)));
    if (form.hidden) preview.update({ tours: visible() });
  }

  add.addEventListener("click", () => open());
  document.getElementById("cabTourDate")!.addEventListener("click", () => { const row = dateRow(); dates.append(row); row.querySelector("input")!.focus(); });
  document.getElementById("cabTourCancel")!.addEventListener("click", () => { close(); result.textContent = ""; add.focus(); });
  async function save(): Promise<boolean> {
    if (busy) return false;
    const title = readTitle(), days = collect();
    if (!title.ru) { result.textContent = "Напишите название тура по-русски."; titles.ru.focus(); return false; }
    if (typeof days === "string") { result.textContent = days; return false; }
    busy = true;
    form.inert = true;
    result.textContent = "Сохраняю…";
    try {
      await photo.upload(api);
      const body = { artist: artist.value, year: Number(days[0]!.date.slice(0, 4)), title, ...chosen(), dates: days };
      if (editing) await patch(editing, body);
      else await rest("tours", { method: "POST", body: JSON.stringify(body) });
      form.hidden = true; // the page keeps the new version while the list is loading
      close();
      await load();
      result.textContent = SAVED;
      result.focus();
      return true;
    } catch {
      result.textContent = `Не сохранено. ${DOWN}`;
      if (!form.hidden) show(); // a photo may have got a new name
      return false;
    }
    finally { busy = false; form.inert = false; }
  }
  form.addEventListener("input", () => show());
  form.addEventListener("change", () => show(placeOf(editing ?? "new")));
  form.addEventListener("submit", event => { event.preventDefault(); void save(); });
  guard({ dirty: () => !form.hidden && state() !== before, save, discard: close });

  return {
    async show() {
      result.textContent = "";
      try { await load(); } catch { result.textContent = DOWN; }
    },
    /** UC-BS-31: a tour touched in the preview. */
    pick(id: string) {
      const row = rows.find(r => r.id === id);
      if (row) open(row);
    },
    clear() { rows = []; list.replaceChildren(); close(); result.textContent = ""; }
  };
}
