/** BS-R41, UC-BS-19: the «Афиша» section of the organiser's cabinet. The database checks every write (migration 006). */
import { cityNames } from "../i18n/cities";
import type { Tour, TourDate } from "../lib/tours-view";
import { button, byId, DOWN, formClosed, formOpened, formState, make, SAVED, today, type Api } from "./admin-dom";
import { photoUrl } from "../lib/artists-view";
import { artistFaces, artistOptions, isAway, loadNames, nameOf } from "./admin-names";
import { guard, leave } from "./admin-guard";
import { photoEditor } from "./admin-photos";
import { drawStill } from "./generative";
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
  const list = byId("cabTours"), who = byId("cabTourWho"), head = byId("cabTourHead"), next = byId("cabTourNext"), prev = byId("cabTourPrev");
  const toStep = [...byId("cabTourSteps").querySelectorAll("button")];
  /** BS-R72: one question on the screen. A new concert goes step by step, a saved one opens on any step. */
  const QUESTIONS = ["Кто выступает?", "Когда и где?", "Какую обложку поставить?", "Проверьте"];
  let step = 1, reached = 1;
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
    shots: ready, empty: true, words: ["Загрузить свою обложку", "Заменить своей обложкой", "Вернуть рисунок сайта"], tell: words => { result.textContent = words; }, changed: () => { hint(); show(); }
  });
  const drawn = byId<HTMLCanvasElement>("cabTourDrawn");
  const setPhoto = (src?: string | null, focus?: string | null) => photo.set(src ? [{ src, focus: focus ?? faces[src] ?? "50% 30%" }] : [], { folder: "tours", max: 1 });
  /** The photo as two columns of the table; a point that is the same as in the build is left to the build. */
  const chosen = () => {
    const now = photo.photos()[0];
    return { photo: now?.src ?? null, focus: !now || now.focus === faces[now.src] ? null : now.focus };
  };
  const state = () => formState(form) + JSON.stringify(photo.photos());
  function hint() {
    const own = photo.photos().length > 0;
    byId("cabTourPhotoHint").textContent = own ? "Коснитесь лица на снимке, чтобы сайт его не обрезал."
      : "Сейчас стоит рисунок сайта. Можно оставить его или поставить свою обложку.";
    drawn.hidden = own;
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

  function goStep(to: number, focus = true) {
    step = to;
    reached = Math.max(reached, to);
    form.querySelectorAll<HTMLElement>("[data-step]").forEach(part => { part.hidden = part.dataset.step !== String(to); });
    toStep.forEach((b, i) => {
      b.disabled = !editing && i >= reached;
      b.classList.toggle("is-done", i + 1 < to);
      b.toggleAttribute("aria-current", i + 1 === to);
    });
    head.textContent = QUESTIONS[to - 1]!;
    next.textContent = editing ? "Сохранить" : to < 4 ? "Дальше" : "Поставить на сайт";
    prev.hidden = !!editing || to === 1;
    preview.look(to === 4 ? "below" : null);
    if (to === 4) show(editing ? placeOf(editing) : '[data-upcoming-tour="new"], [data-tour="new"]');
    if (focus) { result.textContent = ""; head.focus({ preventScroll: true }); form.scrollIntoView({ block: "start" }); }
  }
  /** What is missing on a step, in plain words. */
  function problem(at: number): string {
    if (at === 1) return !artist.value ? "Нажмите на артиста." : !readTitle().ru ? "Напишите название тура." : "";
    if (at === 2) { const days = collect(); return typeof days === "string" ? days : ""; }
    return "";
  }
  function complain(at: number, words: string) {
    if (at !== step) goStep(at);
    result.textContent = words;
    if (at === 1 && artist.value) titles.ru.focus();
  }
  function drawWho(chosen?: string) {
    who.replaceChildren(...artistFaces(chosen).map(a => {
      const pick = button("", "cab-face", () => {
        artist.value = a.id;
        who.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b === pick)));
        show();
      }), img = make("img");
      pick.setAttribute("aria-pressed", String(a.id === chosen));
      if (a.url) img.src = a.url;
      img.alt = "";
      img.style.objectPosition = a.focus;
      pick.append(img, a.name);
      return pick;
    }));
  }

  function open(row?: Row, at = 1) {
    editing = row?.id ?? null;
    drawn.dataset.art = editing ?? "new";
    drawStill(drawn);
    form.reset();
    byId("cabTourKind").textContent = row ? `${nameOf(row.artist)} · ${row.title.ru}` : "Новый концерт";
    byId("cabTourSteps").classList.toggle("is-free", !!row);
    artist.replaceChildren(...artistOptions(row?.artist));
    artist.value = row?.artist ?? "";
    drawWho(row?.artist);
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
    form.hidden = false;
    add.hidden = list.hidden = true;
    formOpened();
    reached = 1;
    goStep(at);
  }
  function close() {
    if (!form.hidden) { preview.update({ tours: visible() }); formClosed(); }
    form.hidden = true;
    preview.look(null);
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
    const li = make("li", "", "cab-row admin-tour");
    const first = row.dates[0]?.date, last = row.dates.at(-1)?.date;
    const state = row.deleted_at ? "Удалён" : row.hidden ? "Скрыт"
      : isAway(row.artist) ? "Артист убран с сайта: видны только прошедшие концерты" : "На сайте";
    const about = make("div"), img = make(row.photo ? "img" : "canvas", "", "admin-artist-photo");
    if (img instanceof HTMLImageElement) {
      img.src = photoUrl(row.photo!, ready);
      img.alt = "";
      img.loading = "lazy";
      img.style.objectPosition = row.focus ?? faces[row.photo!] ?? "50% 30%";
    } else {
      [img.width, img.height] = [300, 216];
      img.dataset.art = row.id;
      drawStill(img);
    }
    const cover = button("", "cab-cover-pick", () => open(row, 3));
    cover.setAttribute("aria-label", `Сменить обложку: ${row.title.ru}`);
    cover.append(img, make("b", "Сменить обложку"));
    about.append(make("strong", `${nameOf(row.artist)} · ${row.year}`), make("span", row.title.ru),
      make("span", `${first ? `${day(first)} – ${day(last!)}` : "без дат"} · дат: ${row.dates.length}`), make("span", state, "admin-badge"));
    const actions = make("div", "", "admin-tour-actions");
    if (row.deleted_at) actions.append(button("Вернуть", "btn btn-dark", () => void change(row, { deleted_at: null }, "Концерт возвращён.")));
    else {
      const confirm = make("div", "", "admin-confirm");
      const no = button("Отмена", "btn btn-dark", () => { confirm.hidden = true; actions.hidden = false; remove.focus(); });
      confirm.hidden = true;
      confirm.append(make("p", "Убрать концерт с сайта? Его можно будет вернуть."),
        button("Да, удалить", "btn btn-red", () => void change(row, { deleted_at: new Date().toISOString() }, "Концерт удалён. Вернуть можно в этом же списке.")), no);
      const remove = button("Удалить", "admin-remove", () => { confirm.hidden = false; actions.hidden = true; no.focus(); });
      actions.append(button("Изменить", "btn btn-dark", () => open(row)),
        button(row.hidden ? "Показать" : "Скрыть", "btn btn-dark", () => void change(row, { hidden: !row.hidden }, row.hidden ? "Концерт снова на сайте." : "Концерт скрыт с сайта.")), remove);
      li.append(cover, about, actions, confirm);
      return li;
    }
    li.classList.add("is-deleted");
    li.append(img, about, actions);
    return li;
  }

  async function load() {
    const [answer] = await Promise.all([rest("tours?select=id,artist,year,title,photo,focus,dates,hidden,deleted_at"), loadNames(api)]);
    const data = await answer.json() as Row[];
    const latest = (r: Row) => r.dates.at(-1)?.date ?? "";
    rows = data.sort((a, b) => Number(!!a.deleted_at) - Number(!!b.deleted_at) || latest(b).localeCompare(latest(a)));
    // the nearest concert first, then the archive, then what was taken away
    const last = (r: Row) => r.dates.at(-1)?.date ?? "9999", now = today();
    const groups: [string, Row[]][] = [
      ["Скоро", rows.filter(r => !r.deleted_at && last(r) >= now).reverse()], ["Прошли", rows.filter(r => !r.deleted_at && last(r) < now)], ["Удалённые", rows.filter(r => r.deleted_at)]
    ];
    list.replaceChildren(...groups.filter(([, group]) => group.length).flatMap(([name, group]) => {
      const ul = make("ul", "", "cab-list");
      ul.append(...group.map(item));
      return [make("h2", name), ul];
    }));
    cities.replaceChildren(...[...Object.values(cityNames).map(([ru]) => ru), ...[...used().values()].map(d => d.ru!)].map(ru => new Option(ru)));
    if (form.hidden) preview.update({ tours: visible() });
  }

  add.addEventListener("click", () => open());
  document.getElementById("cabTourDate")!.addEventListener("click", () => { const row = dateRow(); dates.append(row); row.querySelector("input")!.focus(); });
  document.getElementById("cabTourCancel")!.addEventListener("click", () => leave(() => { close(); result.textContent = ""; add.focus(); }));
  prev.addEventListener("click", () => goStep(step - 1));
  toStep.forEach((b, i) => b.addEventListener("click", () => goStep(i + 1)));
  async function save(): Promise<boolean> {
    if (busy) return false;
    const title = readTitle(), days = collect();
    const wrong = [1, 2].find(at => problem(at));
    if (wrong || typeof days === "string") { complain(wrong ?? 2, problem(wrong ?? 2)); return false; }
    busy = true;
    form.inert = true;
    result.textContent = "Сохраняю…";
    try {
      await photo.upload(api);
      const body = { artist: artist.value, year: Number(days[0]!.date.slice(0, 4)), title, ...chosen(), dates: days };
      if (editing) await patch(editing, body);
      else await rest("tours", { method: "POST", body: JSON.stringify(body) });
      form.hidden = true; // the page keeps the new version while the list is loading
      formClosed();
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
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (editing || step === 4) { void save(); return; }
    const words = problem(step);
    if (words) complain(step, words); else goStep(step + 1);
  });
  guard({ dirty: () => !form.hidden && state() !== before, save, discard: close });

  return {
    async show() {
      result.textContent = "";
      try { await load(); } catch { result.textContent = DOWN; }
    },
    add: () => open(),
    /** UC-BS-31: a tour touched in the preview. */
    pick(id: string) {
      const row = rows.find(r => r.id === id);
      if (row) open(row);
    },
    clear() { rows = []; list.replaceChildren(); close(); result.textContent = ""; }
  };
}
