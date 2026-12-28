import { autosave } from "./admin-autosave";
import { initTours } from "./admin-tours";
import { initArtists } from "./admin-artists";
import { leave, unsaved } from "./admin-guard";
import { loadNames, nameOf } from "./admin-names";
import { initPeople } from "./admin-people";
import { initPreview } from "./admin-preview";
import { initSite } from "./admin-site";
import { human, warmUp } from "./human";
import { SUPABASE_KEY, SUPABASE_URL } from "../lib/supabase";

/** BS-R40, BS-R45, BS-R59, UC-BS-18, UC-BS-22, UC-BS-27: request admin. Sign-in by password or e-mail link; the database decides who may read (RLS). */
interface Tokens { access_token: string; refresh_token: string; expires_in: number }
interface Session { access: string; refresh: string; expires: number }
interface Row {
  id: string; created_at: string; name: string; phone: string | null; email: string | null; artist: string | null;
  city: string | null; event_date: string | null; event_type: string | null; budget: string | null;
  comment: string | null; lang: string; status: string; admin_note: string | null;
}

const STORE = "bs-admin";
const STATUSES: [string, string, string][] = [["new", "Новая", "ещё не ответили"], ["in_progress", "В работе", "ответили, договариваемся"], ["closed", "Закрыта", "вопрос решён"]];
const FILTERS: [string, string][] = [["all", "Все"], ["new", "Новые"], ["in_progress", "В работе"], ["closed", "Закрытые"]];
let rows: Row[] = [];
let filter = "all";
let isAdmin = false;
let people: ReturnType<typeof initPeople>;
let tours: ReturnType<typeof initTours>;
let cards: ReturnType<typeof initArtists>;
let site: ReturnType<typeof initSite>;
let preview: ReturnType<typeof initPreview>;
/** Where the open request says «Сохранено»: next to what was changed last. */
let heard: HTMLElement | null = null;
/** Grows with every saved edit: a list asked for before it is already old. */
let edits = 0;
let fetched = 0;
let retry = 0;
let warned = false;
/** The request on the screen (BS-R71). */
let openId = "";
const COLUMNS = "id,created_at,name,phone,email,artist,city,event_date,event_type,budget,comment,lang,status,admin_note";
const SUBJECT: Record<string, string> = { ru: "Ваша заявка в BEST SOUND", en: "Your request to BEST SOUND", it: "La vostra richiesta a BEST SOUND" };
const ROBOT = "Проверка «вы не робот» не прошла. Обновите страницу и попробуйте снова. Если не помогло, отключите блокировщик рекламы.";
const CLOSED = "Доступ к кабинету закрыт. Попросите другого организатора вернуть вашу почту в список.";
const DOWN = "База сейчас не отвечает. Попробуйте ещё раз.";
const DOWN_WAIT = "База сейчас не отвечает. Кабинет сам попробует ещё раз через несколько секунд.";

const TITLE = document.title;
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const say = (text: string) => { $("cabStatus").textContent = text; };

function save(s: Session | null) {
  if (s) localStorage.setItem(STORE, JSON.stringify(s));
  else localStorage.removeItem(STORE);
}
function load(): Session | null {
  try { return JSON.parse(localStorage.getItem(STORE) ?? "null") as Session | null; } catch { return null; }
}

function session(access: string, refresh: string, expiresIn: number): Session {
  return { access, refresh, expires: Date.now() + expiresIn * 1000 };
}

/** Tokens (or an error) arrive in the URL fragment after the e-mail link. The fragment is removed at once. */
function fromLink(): "ok" | "expired" | null {
  const h = new URLSearchParams(location.hash.slice(1));
  const access = h.get("access_token"), refresh = h.get("refresh_token");
  if (!access && !h.get("error")) return null;
  history.replaceState(null, "", location.pathname + location.search);
  if (!access || !refresh) return "expired";
  save(session(access, refresh, Number(h.get("expires_in")) || 3600));
  return "ok";
}

const auth = (path: string, body: unknown, token?: string, method = "POST") =>
  fetch(`${SUPABASE_URL}/auth/v1/${path}`, {
    method,
    headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body)
  });

/** BS-R87: a password or a letter is asked for together with the proof that a person does it. */
async function guarded(path: string, body: Record<string, unknown>): Promise<Response> {
  const token = await human();
  return auth(path, token ? { ...body, gotrue_meta_security: { captcha_token: token } } : body);
}

/** Returns a live access token, refreshing it when needed; null means "sign in again". */
async function token(): Promise<string | null> {
  const s = load();
  if (!s) return null;
  if (s.expires - Date.now() > 60_000) return s.access;
  const res = await auth("token?grant_type=refresh_token", { refresh_token: s.refresh });
  if (res.status >= 500 || res.status === 429) throw new Error("down"); // a passing refusal: the sign-in stays
  if (!res.ok) { save(null); return null; }
  const d = await res.json() as Tokens;
  save(session(d.access_token, d.refresh_token, d.expires_in));
  return d.access_token;
}

/** BS-R68: a refused call may mean that this person is no longer an organiser. */
async function shutOut(t: string): Promise<boolean> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/is_admin`, { method: "POST", headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${t}`, "Content-Type": "application/json" }, body: "{}" }).catch(() => undefined);
  if (!res?.ok || await res.json() !== false) return false;
  save(null);
  return true;
}

/** A call to the database or the photo storage as the signed-in organiser. */
async function api(path: string, init: RequestInit = {}): Promise<Response> {
  const t = await token();
  if (!t) { showLogin("Вход истёк. Войдите снова."); throw new Error("signed-out"); }
  const res = await fetch(`${SUPABASE_URL}/${path}`, {
    ...init,
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${t}`, "Content-Type": "application/json", ...init.headers }
  });
  if (res.status === 403 && await shutOut(t)) { showLogin(CLOSED); throw new Error("signed-out"); }
  if (!res.ok) throw new Error("down");
  return res;
}

const rest = (path: string, init?: RequestInit) => api(`rest/v1/${path}`, init);

/** BS-R69: screens of the cabinet: title, a line under it, the menu item it belongs to, the way back. */
const TABS = {
  home: { title: "Что хотите сделать?", sub: "" },
  requests: { title: "Заявки", sub: "Сверху те, на которые ещё не ответили." },
  request: { title: "Заявка", sub: "", menu: "requests", up: "Все заявки" },
  tours: { title: "Концерты", sub: "Прошедшие сами переходят в архив." },
  artists: { title: "Артисты", sub: "В таком порядке они стоят на сайте." },
  site: { title: "Сайт", sub: "Нажмите на ту часть страницы, которую хотите изменить." },
  settings: { title: "Настройки", sub: "" },
  password: { title: "Мой пароль", sub: "", menu: "settings", up: "Настройки" }
} satisfies Record<string, { title: string; sub: string; menu?: string; up?: string }>;
type Tab = keyof typeof TABS;
interface Place { tab: Tab; id?: string; form?: boolean }
let current: Tab = "home";
const heading = (title: string, sub: string) => { $("cabHead").textContent = title; $("cabSub").textContent = sub; };
/** The requests keep refreshing while another screen is open. */
function openTab(tab: Tab) {
  const info: { title: string; sub: string; menu?: string; up?: string } = TABS[tab], work = tab === "site" || tab === "tours" || tab === "artists";
  current = tab;
  $("main").dataset.tab = document.body.dataset.cab = tab;
  $("cabHome").hidden = tab !== "home";
  $("cabOne").hidden = tab !== "request";
  $("cabWork").hidden = !work;
  preview.open(work);
  $("cabSite").hidden = tab !== "site";
  $("cabShows").hidden = tab !== "tours";
  $("cabArtists").hidden = tab !== "artists";
  $("cabSettings").hidden = tab !== "settings";
  $("cabPassword").hidden = tab !== "password";
  $<HTMLDetailsElement>("cabMore").open = false;
  for (const id of ["cabMore", "cabFilters", "cabTools", "cabList"]) $(id).hidden = tab !== "requests";
  $("cabUp").hidden = !info.up;
  $("cabUp").textContent = `← ${info.up ?? ""}`;
  heading(info.title, info.sub);
  $("cabTabs").querySelectorAll("button").forEach(b => { if (b.dataset.tab === (info.menu ?? tab)) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
  $("cabSetOpen").toggleAttribute("aria-current", (info.menu ?? tab) === "settings");
}

const place = () => history.state as Place | null;
/** Opens a screen with fresh data. `step` is false when the browser itself went back or forward. */
async function goTab(tab: Tab, { step = true, id = "" } = {}) {
  const was = place();
  const next: Place = { tab, ...(id ? { id } : {}) };
  if (step && was?.tab && JSON.stringify(was) !== JSON.stringify(next)) history.pushState(next, "");
  else history.replaceState(next, "");
  if (tab !== "password") closePassword();
  void auto.flush();
  openId = id;
  say("");
  openTab(tab);
  scrollTo(0, 0);
  if (tab === "requests" || tab === "home") { renderList(); if (Date.now() - fetched > 5000) void refresh(); }
  if (tab === "request") showOne();
  if (tab === "settings") { $("cabMe").textContent = claims().email; await people.show(); }
  if (tab === "site") await site.show();
  if (tab === "tours") await tours.show();
  if (tab === "artists") await cards.show();
}

/** BS-R71: one request on the screen. */
function showOne() {
  const row = rows.find(r => r.id === openId);
  if (!row) { void goTab("requests", { step: false }); return; }
  $("cabOne").replaceChildren(card(row));
}

/** The big cards of the first screen. */
const DEEDS: Record<string, () => void> = {
  requests: () => void goTab("requests"),
  "tour-add": () => void goTab("tours").then(() => tours.add()),
  photo: () => void goTab("site").then(() => { heading("Какое фото поменять?", "Выберите, где оно стоит."); site.only("photo"); }),
  text: () => void goTab("site").then(() => heading("Где исправить текст?", "Нажмите на ту часть страницы, где он стоит.")),
  "artist-add": () => void goTab("artists").then(() => cards.add()),
  tours: () => void goTab("tours")
};

function showLogin(message: string) {
  rows = [];
  isAdmin = false;
  auto.clear();
  clearTimeout(retry);
  document.title = TITLE;
  $("cabList").replaceChildren();
  $("cabOne").replaceChildren();
  $("cabBar").hidden = true;
  document.body.classList.remove("cab-in");
  people.clear();
  tours.clear();
  cards.clear();
  site.clear();
  history.replaceState(null, "");
  openTab("home");
  closePassword();
  heading("Кабинет организатора", "");
  $("cabHome").hidden = true;
  $("cabTabs").hidden = true;
  $("cabMail").hidden = true;
  $("cabLogin").hidden = false;
  say(message);
}

/** Everything from a visitor goes in through textContent: a request can never add markup. */
function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = "", cls = ""): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}

/** "2027-03-01" becomes "01.03.2027" without any time-zone shift. */
const day = (iso: string) => iso.split("-").reverse().join(".");

function link(href: string, text: string) {
  const a = el("a", text);
  a.href = href;
  return a;
}

/** WhatsApp needs an international number; a Russian "8 9xx…" becomes "7 9xx…". Too short means no link. */
function whatsapp(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  const full = !phone.trim().startsWith("+") && digits.length === 11 && digits.startsWith("8") ? `7${digits.slice(1)}` : digits;
  return full.length >= 10 ? `https://wa.me/${full}` : null;
}

function button(text: string, cls: string): HTMLButtonElement {
  const b = el("button", text, cls);
  b.type = "button";
  return b;
}

const facts = (row: Row) => [row.city, row.event_date && day(row.event_date), row.artist && nameOf(row.artist)].filter(Boolean).join(" · ");
/** The row as the database has it: a refresh may have replaced the one the card was drawn from. */
const stored = (row: Row) => rows.find(r => r.id === row.id) ?? row;
const auto = autosave(async (id, body) => {
  const res = await rest(`requests?id=eq.${encodeURIComponent(id)}`, { method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify(body) });
  if (!(await res.json() as unknown[]).length) return false;
  edits++;
  const row = rows.find(r => r.id === id);
  if (row) Object.assign(row, body);
  renderFilters();
  return true;
}, (id, state) => {
  if (current === "request" && openId === id && heard) heard.textContent = {
    saving: "Сохраняю…", saved: "✓ Сохранено", gone: "Не сохранено: нет доступа или заявка удалена.", down: `Пока не сохранено. ${DOWN_WAIT}`
  }[state];
  if (current === "requests" && state !== "saving" && !$("cabList").contains(document.activeElement)) renderList();
});
const statusOf = (row: Row) => STATUSES.find(([v]) => v === row.status)?.[1] ?? "";

/** BS-R71: a line of the list: who, where, when, and one button. */
function line(row: Row): HTMLLIElement {
  const item = el("li", "", "cab-row"), about = el("div"), open = button("Открыть", `btn ${row.status === "new" ? "btn-red" : "btn-dark"}`);
  item.dataset.status = row.status;
  about.append(el("h2", row.name), el("p", facts(row)));
  if (row.comment) about.append(el("p", row.comment, "admin-quote"));
  about.append(el("span", statusOf(row), "admin-badge"));
  if (auto.failed(row.id)) about.append(el("span", "Не сохранено", "admin-badge"));
  open.setAttribute("aria-label", `Открыть заявку: ${row.name}`);
  open.addEventListener("click", () => void goTab("request", { id: row.id }));
  item.append(about, open);
  return item;
}

function card(row: Row): HTMLElement {
  const item = el("article", "", "admin-card");
  item.dataset.status = row.status;
  const head = el("div", "", "admin-head");
  head.append(el("h2", row.name));
  const created = new Date(row.created_at).toLocaleString("ru-RU", { dateStyle: "medium", timeStyle: "short" });
  item.append(head, el("p", `Получена ${created}`, "admin-date"));
  const list = el("dl");
  const fields: [string, string | HTMLElement | null][] = [
    ["Телефон", row.phone && link(`tel:${row.phone.replace(/[^\d+]/g, "")}`, row.phone)],
    ["Почта", row.email && link(`mailto:${encodeURIComponent(row.email)}`, row.email)],
    ["Артист", row.artist && nameOf(row.artist)], ["Город", row.city],
    ["Дата", row.event_date && day(row.event_date)], ["Событие", row.event_type], ["Бюджет", row.budget],
    ["Комментарий", row.comment], ["Язык", row.lang.toUpperCase()]
  ];
  for (const [label, value] of fields) {
    if (!value) continue;
    const dd = el("dd");
    dd.append(value);
    list.append(el("dt", label), dd);
  }

  const reply = el("div", "", "admin-reply");
  if (row.phone) reply.append(link(`tel:${row.phone.replace(/[^\d+]/g, "")}`, "Позвонить"));
  const wa = row.phone && whatsapp(row.phone);
  if (wa) {
    const a = link(wa, "WhatsApp");
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    reply.append(a);
  }
  if (row.email) reply.append(link(`mailto:${encodeURIComponent(row.email)}?subject=${encodeURIComponent(SUBJECT[row.lang] ?? SUBJECT.ru!)}`, "Письмо"));
  reply.hidden = !reply.childElementCount;

  // BS-R74: a press on a status and a typed note are saved by themselves
  const draft = auto.get(row.id);
  const status = el("div", "", "cab-status"), statusResult = el("p", "", "admin-result"), noteResult = el("p", "", "admin-result");
  status.setAttribute("role", "group");
  status.setAttribute("aria-label", "Статус");
  statusResult.setAttribute("role", "status");
  noteResult.setAttribute("role", "status");
  heard = null;
  const paint = (now: string) => {
    item.dataset.status = now;
    status.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.set === now)));
  };
  status.append(...STATUSES.map(([value, label, hint]) => {
    const b = button(label, "");
    b.dataset.set = value;
    b.append(el("small", hint));
    b.addEventListener("click", () => {
      paint(value);
      noteResult.textContent = "";
      heard = statusResult;
      auto.set(row.id, "status", value, stored(row).status);
    });
    return b;
  }));
  paint(draft.status ?? row.status);
  const note = el("textarea");
  note.name = "admin_note";
  note.maxLength = 2000;
  note.placeholder = "О чём договорились, когда перезвонить…";
  note.value = (draft.admin_note === undefined ? row.admin_note : draft.admin_note) ?? "";
  const noteLabel = el("label", "Заметка для организаторов");
  noteLabel.append(note);
  const typed = (wait: number) => {
    heard = noteResult;
    auto.set(row.id, "admin_note", note.value || null, stored(row).admin_note, wait);
  };
  note.addEventListener("input", () => { statusResult.textContent = noteResult.textContent = ""; typed(800); });
  note.addEventListener("blur", () => { if (auto.get(row.id).admin_note !== undefined) typed(0); });
  const removeButton = button("Удалить заявку", "admin-remove");

  const confirm = el("div", "", "admin-confirm");
  const yes = button("Да, удалить", "btn btn-red"), no = button("Отмена", "btn btn-dark");
  confirm.hidden = true;
  confirm.setAttribute("role", "group");
  confirm.setAttribute("aria-label", "Подтверждение удаления");
  confirm.append(el("p", "Удалить заявку навсегда? Вернуть её будет нельзя."), yes, no);
  const ask = (open: boolean) => { confirm.hidden = !open; removeButton.hidden = open; (open ? no : removeButton).focus(); };
  removeButton.addEventListener("click", () => ask(true));
  no.addEventListener("click", () => ask(false));
  yes.addEventListener("click", async () => {
    yes.disabled = true;
    try {
      const res = await rest(`requests?id=eq.${encodeURIComponent(row.id)}`, { method: "DELETE", headers: { Prefer: "return=representation" } });
      if (!(await res.json() as unknown[]).length) throw new Error("not-deleted");
      rows = rows.filter(r => r.id !== row.id);
      auto.drop(row.id);
      await goTab("requests", { step: false });
      say("Заявка удалена.");
      $("cabStatus").focus();
    } catch {
      ask(false);
      noteResult.textContent = "Не удалено. " + DOWN;
    } finally {
      yes.disabled = false;
    }
  });
  item.append(reply, el("h3", "Как продвигается"), status, statusResult, list, noteLabel, noteResult, removeButton, confirm);
  return item;
}

const matches = (row: Row, value: string) => value === "all" || row.status === value;

function renderFilters() {
  for (const button of $("cabFilters").querySelectorAll<HTMLButtonElement>("button")) {
    const value = button.dataset.filter ?? "all";
    button.setAttribute("aria-pressed", String(value === filter));
    button.querySelector("b")!.textContent = String(rows.filter(r => matches(r, value)).length);
  }
  const fresh = rows.filter(r => r.status === "new").length;
  document.title = fresh ? `(${fresh}) ${TITLE}` : TITLE;
  $("cabBadge").textContent = String(fresh);
  $("cabNewsHead").textContent = `Новых заявок: ${fresh}`;
  $("cabBadge").hidden = $("cabNews").hidden = !fresh;
}

function found(row: Row, query: string): boolean {
  if (!query) return true;
  const text = [row.name, row.email, row.phone, row.city, row.comment, row.admin_note, row.event_type, row.artist && nameOf(row.artist)].join(" ").toLowerCase();
  const digits = query.replace(/[\s()+-]/g, "");
  return text.includes(query) || (/^\d{3,}$/.test(digits) && (row.phone ?? "").replace(/\D/g, "").includes(digits));
}

/** What is on the screen now: status, search and order together. The CSV uses the same list. */
function shownRows(): Row[] {
  const query = $<HTMLInputElement>("cabSearch").value.trim().toLowerCase();
  const sort = document.querySelector<HTMLInputElement>("#cabSort input:checked")?.value;
  const list = rows.filter(r => matches(r, filter) && found(r, query));
  const newest = (a: Row, b: Row) => b.created_at.localeCompare(a.created_at);
  if (sort === "old") return list.sort((a, b) => -newest(a, b));
  if (sort === "event") return list.sort((a, b) => (a.event_date ?? "9999").localeCompare(b.event_date ?? "9999") || newest(a, b)); // no date: last
  return list.sort((a, b) => Number(b.status === "new") - Number(a.status === "new") || newest(a, b)); // those who wait stand first
}

/** Excel runs cells that start with = + - @ as formulas, so visitor text gets a leading apostrophe. */
function cell(value: string | null): string {
  const text = value ?? "";
  return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
}

function downloadCsv() {
  const head = ["Получена", "Имя", "Телефон", "Почта", "Артист", "Город", "Дата", "Событие", "Бюджет", "Комментарий", "Язык", "Статус", "Заметка"];
  const lines = shownRows().map(r => [
    new Date(r.created_at).toLocaleString("ru-RU"), r.name, r.phone, r.email, r.artist && nameOf(r.artist), r.city,
    r.event_date && day(r.event_date), r.event_type, r.budget, r.comment, r.lang, STATUSES.find(([v]) => v === r.status)?.[1] ?? r.status, r.admin_note
  ].map(cell).join(";"));
  const url = URL.createObjectURL(new Blob(["\ufeff" + [head.map(cell).join(";"), ...lines].join("\r\n")], { type: "text/csv;charset=utf-8" }));
  const a = link(url, "");
  a.download = `best-sound-zayavki-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function renderList() {
  renderFilters();
  const shown = shownRows();
  $<HTMLButtonElement>("cabCsv").disabled = !shown.length;
  $("cabList").replaceChildren(...shown.map(line));
  if (current === "requests") say(!rows.length ? "Заявок пока нет. Новые появятся здесь после отправки формы на сайте."
    : !shown.length ? "Ничего не найдено. Измените поиск или статус."
    : rows.length === 200 ? "Показаны последние 200 заявок." : "");
}

const fetchRows = async () => {
  const list = await (await rest(`requests?select=${COLUMNS}&order=created_at.desc&limit=200`)).json() as Row[];
  fetched = Date.now();
  return list;
};

/** Quiet refresh once a minute and whenever the person comes back to the list: there is no button for it (BS-R45). It never redraws the list or the request under the hand. */
async function refresh() {
  if (!isAdmin || document.hidden || current === "request" || $("cabList").contains(document.activeElement)) return;
  const before = edits;
  try {
    const next = await fetchRows();
    if (!isAdmin || edits !== before || (current as Tab) === "request" || $("cabList").contains(document.activeElement) || JSON.stringify(next) === JSON.stringify(rows)) return;
    rows = next;
    renderList();
  } catch { /* the next minute tries again; the list on the screen stays */ }
}

/** After the sign-in: the screen that was open before a reload, otherwise the first one. */
async function showList(again = false) {
  clearTimeout(retry);
  const last = place();
  document.body.classList.add("cab-in");
  $("cabLogin").hidden = true;
  $("cabBar").hidden = false;
  if (!isAdmin) { openTab("home"); $("cabHome").hidden = true; heading("Кабинет организатора", ""); }
  if (!again) say("Загрузка…");
  try {
    isAdmin = await (await rest("rpc/is_admin", { method: "POST", body: "{}" })).json() as boolean;
    if (!isAdmin) {
      $("cabSetOpen").hidden = $("cabTabs").hidden = true;
      say("Нет доступа: эта почта не в списке администраторов.");
      return;
    }
    // the list works without the new names too
    [rows] = await Promise.all([fetchRows(), loadNames(api).catch(() => undefined)]);
    $("cabSetOpen").hidden = $("cabTabs").hidden = false;
    // BS-R93: the letter about a new request opens that request, also after the password was asked
    const wanted = new URLSearchParams(location.search).get("request");
    if (wanted) {
      history.replaceState(history.state, "", location.pathname);
      if (!rows.some(r => r.id === wanted)) { await goTab("requests", { step: false }); say("Этой заявки уже нет: её удалили."); return; }
      await goTab("request", { step: false, id: wanted });
      return;
    }
    const tab = last?.tab && last.tab !== "password" && last.tab in TABS ? last.tab : "home";
    await goTab(tab, { step: false, ...(tab === "request" && last?.id ? { id: last.id } : {}) });
  } catch (error) {
    if (!(error instanceof Error && error.message === "signed-out")) { say(DOWN_WAIT); retry = window.setTimeout(() => void showList(true), 10_000); }
  }
}

/** BS-R60: the first sign-in and a forgotten password are one way: an e-mail link, then a new password. */
function openMail() {
  $<HTMLInputElement>("cabMailTo").value = $<HTMLInputElement>("cabEmail").value;
  $("cabLogin").hidden = true;
  $("cabMail").hidden = false;
  say("");
  $("cabMailTo").focus({ preventScroll: true });
}

/** Who is signed in and how. It only decides which fields to show: the database checks the rights itself. */
function claims(): { email: string; byPassword: boolean } {
  try {
    const part = (load()?.access.split(".")[1] ?? "").replace(/-/g, "+").replace(/_/g, "/");
    const data = JSON.parse(atob(part)) as { email?: string; amr?: { method: string }[] };
    return { email: data.email ?? "", byPassword: !!data.amr?.some(m => m.method === "password") };
  } catch { return { email: "", byPassword: false }; }
}

/** BS-R59, BS-R60: a new password after the e-mail link, or a change that asks for the current one. */
function openPassword() {
  const { email, byPassword } = claims();
  $("cabPassTitle").textContent = byPassword ? "Сменить пароль" : "Задайте пароль";
  $("cabOldBox").hidden = !byPassword;
  $<HTMLInputElement>("cabOldPass").disabled = !byPassword; // a disabled field is not required
  $("cabPassResult").textContent = "";
  $<HTMLInputElement>("cabPassUser").value = email;
  void goTab("password");
  $(byPassword ? "cabOldPass" : "cabNewPass").focus({ preventScroll: true }); // the fixed header would cover the buttons
}

function closePassword() {
  $<HTMLFormElement>("cabPassword").reset();
  $<HTMLInputElement>("cabNewPass").type = "password";
}

const errorCode = async (res: Response) =>
  (await res.json().catch(() => ({})) as { error_code?: string }).error_code ?? "";

async function savePassword(password: string): Promise<string> {
  if (!$("cabOldBox").hidden) {
    const check = await guarded("token?grant_type=password", { email: claims().email, password: $<HTMLInputElement>("cabOldPass").value });
    if (check.status === 429) return "Слишком много попыток. Подождите немного и попробуйте снова.";
    if (check.status >= 500) return `Пароль не сохранён. ${DOWN}`;
    if (await errorCode(check.clone()) === "captcha_failed") return ROBOT;
    if (!check.ok) return "Текущий пароль не подходит. Если забыли его, нажмите «Выйти», затем «Нет пароля или забыли его?».";
    const d = await check.json() as Tokens;
    save(session(d.access_token, d.refresh_token, d.expires_in));
  }
  const t = await token();
  if (!t) { showLogin("Вход истёк. Войдите снова."); return ""; }
  const res = await auth("user", { password }, t, "PUT");
  if (!res.ok) {
    const code = await errorCode(res);
    if (code === "weak_password") return "Этот пароль слишком простой. Придумайте другой.";
    if (code === "reauthentication_needed") return "Для смены пароля выйдите, нажмите «Нет пароля или забыли его?» и задайте новый по ссылке из письма.";
    // the same password again is fine: only the permission below may be missing
    if (code !== "same_password") return `Пароль не сохранён. ${DOWN}`;
  }
  const ready = await (await rest("rpc/admin_password_ready", { method: "POST", body: "{}" })).json() as boolean;
  if (!ready) return "Пароль не включён: у этой почты нет доступа к кабинету.";
  await goTab("home", { step: false });
  say("Пароль сохранён. Теперь можно входить с любого устройства.");
  $("cabStatus").focus();
  return "";
}

export function initAdmin() {
  // BS-R80: a foreign page must not show the cabinet inside itself and lure the organiser into pressing its buttons
  if (window.top !== window) { document.body.textContent = "Кабинет открывается только в отдельной вкладке."; return; }
  const form = $<HTMLFormElement>("cabLogin");
  const base = $("main").dataset.base ?? "/";
  const back = encodeURIComponent(new URL(`${base}admin.html`, location.origin).href);
  /** BS-R76: only a new organiser gets an account, and only from the one who opened the access. */
  const letter = (email: string, create: boolean) => guarded(`otp?redirect_to=${back}`, { email, create_user: create });
  const refused = async (res: Response) => {
    if (res.status === 429) return "Письма уходили слишком часто. Подождите немного и попробуйте снова.";
    const code = await errorCode(res);
    return code === "email_address_not_authorized" ? "Сайт пока не может отправлять письма на эту почту. Напишите владельцу сайта."
      : code === "captcha_failed" ? ROBOT : DOWN;
  };
  people = initPeople(rest, async email => {
    try { const res = await letter(email, true); return res.ok ? "" : await refused(res); } catch { return DOWN; }
  });
  preview = initPreview(({ block, tour, artist }) => leave(() => {
    if (tour) void goTab("tours").then(() => tours.pick(tour));
    else if (artist) void goTab("artists").then(() => cards.pick(artist));
    else void goTab("site").then(() => site.pick(block));
  }));
  tours = initTours(api, preview);
  cards = initArtists(api, preview);
  site = initSite(api, preview, tab => void goTab(tab));
  document.querySelectorAll<HTMLElement>("[data-do]").forEach(b => b.addEventListener("click", () => DEEDS[b.dataset.do!]?.()));
  $("cabTabs").querySelectorAll("button").forEach(b => b.addEventListener("click", () => {
    leave(() => void goTab(b.dataset.tab as Tab));
  }));

  [form, $("cabMail")].forEach(f => f.addEventListener("focusin", () => void warmUp(), { once: true }));
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const pass = $<HTMLInputElement>("cabPass");
    say("Вхожу…");
    try {
      const res = await guarded("token?grant_type=password", { email: $<HTMLInputElement>("cabEmail").value.trim(), password: pass.value });
      if (res.ok) {
        const d = await res.json() as Tokens;
        pass.value = "";
        save(session(d.access_token, d.refresh_token, d.expires_in));
        await showList();
      } else {
        say(res.status === 429 ? "Слишком много попыток. Подождите немного и попробуйте снова."
          : res.status >= 500 ? DOWN
          : await errorCode(res) === "captcha_failed" ? ROBOT
          : "Почта или пароль не подходят. Нажмите «Нет пароля или забыли его?» под формой.");
      }
    } catch {
      say(DOWN);
    }
  });
  $("cabForgot").addEventListener("click", openMail);
  $("cabMailBack").addEventListener("click", () => { showLogin(""); $("cabEmail").focus({ preventScroll: true }); });
  $("cabMail").addEventListener("submit", async event => {
    event.preventDefault();
    const email = $<HTMLInputElement>("cabMailTo").value.trim();
    say("Отправляю…");
    try {
      const res = await letter(email, false);
      // one answer for a listed and an unlisted address: a stranger does not learn who is an organiser
      const sent = res.ok || await errorCode(res.clone()) === "otp_disabled";
      say(sent ? "Если этой почте открыт доступ, письмо уже отправлено. Откройте ссылку из него на том устройстве, где удобно задать пароль. Письма нет? Проверьте «Спам» или попросите другого организатора открыть вам доступ."
        : "Письмо не отправлено. " + await refused(res));
    } catch {
      say("Не удалось отправить письмо. " + DOWN);
    }
  });
  $("cabFilters").append(...FILTERS.map(([value, label]) => {
    const button = el("button", `${label} `);
    button.type = "button";
    button.dataset.filter = value;
    button.append(el("b"));
    button.addEventListener("click", () => { filter = value; renderList(); });
    return button;
  }));
  $("cabSearch").addEventListener("input", renderList);
  $("cabSort").addEventListener("change", renderList);
  const more = $<HTMLDetailsElement>("cabMore");
  $("cabCsv").addEventListener("click", () => { downloadCsv(); more.open = false; });
  // a tapped order closes the panel, the list is under it; the arrows of a keyboard leave it open
  $("cabSort").querySelectorAll("label").forEach(l => l.addEventListener("click", event => { if (event.detail) setTimeout(() => { more.open = false; }); }));
  document.addEventListener("click", event => { if (!more.contains(event.target as Node)) more.open = false; });
  more.addEventListener("keydown", event => { if (event.key === "Escape") { more.open = false; more.querySelector("summary")!.focus(); } });
  setInterval(() => void refresh(), 60_000);
  document.addEventListener("visibilitychange", () => { if (document.hidden) void auto.flush(); else void refresh(); });
  window.addEventListener("beforeunload", event => { if (auto.pending() || unsaved()) event.preventDefault(); void auto.flush(); });
  $("cabSetOpen").addEventListener("click", () => leave(() => void goTab("settings")));
  $("cabUp").addEventListener("click", () => void goTab(current === "password" ? "settings" : "requests"));
  $("cabPassOpen").addEventListener("click", openPassword);
  $("cabPassClose").addEventListener("click", () => void goTab("home"));
  // «Back» of the browser or the phone leads to the screen before, never out of the cabinet by surprise
  document.addEventListener("cab-open", () => { $("main").classList.add("is-form"); if (!place()?.form) history.pushState({ tab: current, form: true } satisfies Place, ""); });
  document.addEventListener("cab-close", () => { $("main").classList.remove("is-form"); if (place()?.form) history.replaceState({ tab: current } satisfies Place, ""); });
  window.addEventListener("popstate", event => {
    const to = event.state as Place | null;
    if (!isAdmin || !to?.tab) return;
    const dirty = unsaved(), tab = to.tab === "password" ? "settings" : to.tab;
    if (dirty) history.pushState({ tab: current, form: true } satisfies Place, "");
    leave(() => void goTab(tab, { step: dirty, ...(to.id ? { id: to.id } : {}) }));
  });
  $("cabShowPass").addEventListener("change", () => {
    $<HTMLInputElement>("cabNewPass").type = $<HTMLInputElement>("cabShowPass").checked ? "text" : "password";
  });
  $("cabPassword").addEventListener("submit", async event => {
    event.preventDefault();
    const result = $("cabPassResult");
    result.textContent = "Сохраняю…";
    try { result.textContent = await savePassword($<HTMLInputElement>("cabNewPass").value); }
    catch { result.textContent = `Пароль не сохранён. ${DOWN}`; }
  });
  $("cabLogout").addEventListener("click", () => leave(async () => {
    await auto.flush();
    if (auto.pending() && !warned) {
      warned = true;
      say("Последняя правка заявки ещё не записана: база не отвечает. Подождите немного. Если нажмёте «Выйти» ещё раз, она пропадёт.");
      return;
    }
    warned = false;
    const s = load();
    save(null);
    showLogin("Вы вышли.");
    if (s) await auth("logout?scope=local", {}, s.access).catch(() => undefined);
  }));

  // On a phone the site is above the form: two buttons lead there and back.
  $("cabWork").querySelectorAll("[data-look]").forEach(b => b.addEventListener("click", () => $("cabPreview").scrollIntoView({ block: "start" })));
  $("cabBack").addEventListener("click", () => $("cabWork").querySelector("section:not([hidden]) > form")?.scrollIntoView({ block: "start" }));

  const link = fromLink();
  if (link === "expired") { save(null); showLogin("Ссылка устарела или уже использована. Запросите новую."); }
  else if (link === "ok") void showList().then(() => { if (isAdmin) openPassword(); });
  else if (load()) void showList();
  else showLogin("");
}
