import { initTours } from "./admin-tours";
import { initArtists } from "./admin-artists";
import { leave, unsaved } from "./admin-guard";
import { loadNames, nameOf } from "./admin-names";
import { initPeople } from "./admin-people";
import { initPreview } from "./admin-preview";
import { initSite } from "./admin-site";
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
const STATUSES: [string, string][] = [["new", "Новая"], ["in_progress", "В работе"], ["closed", "Закрыта"]];
const FILTERS: [string, string][] = [["all", "Все"], ["new", "Новые"], ["in_progress", "В работе"], ["closed", "Закрытые"]];
let rows: Row[] = [];
let filter = "all";
let isAdmin = false;
let people: ReturnType<typeof initPeople>;
let tours: ReturnType<typeof initTours>;
let cards: ReturnType<typeof initArtists>;
let site: ReturnType<typeof initSite>;
let preview: ReturnType<typeof initPreview>;
/** Unsaved edits by request id: they survive filtering, search and automatic refresh. */
const drafts = new Map<string, { status: string; note: string }>();
/** BS-R54: on a phone the card is short and opens on tap; wide screens show everything at once. */
const narrow = matchMedia("(max-width: 720px)");
const opened = new Set<string>();
const COLUMNS = "id,created_at,name,phone,email,artist,city,event_date,event_type,budget,comment,lang,status,admin_note";
const SUBJECT: Record<string, string> = { ru: "Ваша заявка в BEST SOUND", en: "Your request to BEST SOUND", it: "La vostra richiesta a BEST SOUND" };
const CLOSED = "Доступ к кабинету закрыт. Попросите другого организатора вернуть вашу почту в список.";
const DOWN = "База сейчас не отвечает. Попробуйте ещё раз.";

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

const TABS = { requests: "Заявки", site: "Сайт", tours: "Афиша", artists: "Артисты" };
type Tab = keyof typeof TABS;
let current: Tab = "requests";
/** BS-R41, BS-R42, BS-R63: sections of the cabinet; the requests keep refreshing while another one is open. */
function openTab(tab: Tab) {
  const other = tab !== "requests";
  current = tab;
  $("cabWork").hidden = !other;
  $("main").classList.toggle("is-wide", other);
  preview.open(other);
  $("cabSite").hidden = tab !== "site";
  $("cabShows").hidden = tab !== "tours";
  $("cabArtists").hidden = tab !== "artists";
  for (const id of ["cabFilters", "cabTools", "cabList", "cabStatus"]) $(id).classList.toggle("admin-off", other);
  $("cabHead").textContent = TABS[tab];
  $("cabTabs").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.tab === tab)));
}

/** Opens a section with fresh data. */
async function goTab(tab: Tab) {
  closePassword();
  openSettings(false);
  openTab(tab);
  await { requests: async () => {}, site: () => site.show(), tours: () => tours.show(), artists: () => cards.show() }[tab]();
}

function showLogin(message: string) {
  rows = [];
  isAdmin = false;
  drafts.clear();
  document.title = TITLE;
  $("cabFilters").hidden = true;
  $("cabTools").hidden = true;
  $("cabList").replaceChildren();
  $("cabBar").hidden = true;
  closePassword();
  openSettings(false);
  people.clear();
  tours.clear();
  cards.clear();
  site.clear();
  openTab("requests");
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

function card(row: Row): HTMLLIElement {
  const item = el("li", "", "admin-card");
  item.dataset.status = row.status;
  const head = el("div", "", "admin-head");
  const badge = el("span", STATUSES.find(([v]) => v === row.status)?.[1], "admin-badge");
  head.append(el("h2", row.name), badge);
  const created = new Date(row.created_at).toLocaleString("ru-RU", { dateStyle: "medium", timeStyle: "short" });
  item.append(head, el("p", `Получена ${created}`, "admin-date"));
  const brief = el("div", "", "admin-brief");
  brief.append(el("p", [row.city, row.event_date && day(row.event_date), row.artist && nameOf(row.artist)].filter(Boolean).join(" · ")));
  if (row.comment) brief.append(el("p", row.comment, "admin-quote"));
  item.append(brief);
  const facts = el("dl");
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
    facts.append(el("dt", label), dd);
  }

  const reply = el("div", "", "admin-reply");
  const wa = row.phone && whatsapp(row.phone);
  if (wa) {
    const a = link(wa, "WhatsApp");
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    reply.append(a);
  }
  if (row.phone) reply.append(link(`tel:${row.phone.replace(/[^\d+]/g, "")}`, "Позвонить"));
  if (row.email) reply.append(link(`mailto:${encodeURIComponent(row.email)}?subject=${encodeURIComponent(SUBJECT[row.lang] ?? SUBJECT.ru!)}`, "Письмо"));
  reply.hidden = !reply.childElementCount;

  const draft = drafts.get(row.id);
  const status = el("select");
  status.name = "status";
  for (const [value, label] of STATUSES) status.append(new Option(label, value));
  status.value = draft?.status ?? row.status;
  const note = el("textarea");
  note.name = "admin_note";
  note.maxLength = 2000;
  note.value = draft?.note ?? row.admin_note ?? "";
  const statusLabel = el("label", "Статус"), noteLabel = el("label", "Заметка");
  statusLabel.append(status);
  noteLabel.append(note);
  const saveButton = button("Сохранить", "btn btn-red");
  const removeButton = button("Удалить", "admin-remove");
  const result = el("p", "", "admin-result");
  result.setAttribute("role", "status");

  const track = () => {
    const dirty = status.value !== row.status || note.value !== (row.admin_note ?? "");
    if (dirty) drafts.set(row.id, { status: status.value, note: note.value });
    else drafts.delete(row.id);
    saveButton.disabled = !dirty;
    if (dirty) result.textContent = "Есть несохранённые изменения";
  };
  track();
  status.addEventListener("change", track);
  note.addEventListener("input", track);

  saveButton.addEventListener("click", async () => {
    const sent = { status: status.value, admin_note: note.value || null };
    saveButton.disabled = true;
    try {
      const res = await rest(`requests?id=eq.${encodeURIComponent(row.id)}`, {
        method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify(sent)
      });
      if (!(await res.json() as unknown[]).length) { result.textContent = "Не сохранено: нет доступа или заявка удалена."; saveButton.disabled = false; return; }
      Object.assign(row, sent);
      item.dataset.status = row.status;
      badge.textContent = STATUSES.find(([v]) => v === row.status)?.[1] ?? "";
      result.textContent = "Сохранено";
      track(); // text typed while saving stays a draft
      renderFilters(); // the card stays in place until the list is drawn again
    } catch {
      result.textContent = "Не сохранено. " + DOWN;
      saveButton.disabled = false;
    }
  });

  const actions = el("div", "", "admin-actions");
  const confirm = el("div", "", "admin-confirm");
  const yes = button("Да, удалить", "btn btn-red"), no = button("Отмена", "btn btn-dark");
  confirm.hidden = true;
  confirm.setAttribute("role", "group");
  confirm.setAttribute("aria-label", "Подтверждение удаления");
  confirm.append(el("p", "Удалить заявку навсегда? Вернуть её будет нельзя."), yes, no);
  const ask = (open: boolean) => { confirm.hidden = !open; actions.hidden = open; removeButton.hidden = open; (open ? no : removeButton).focus(); };
  removeButton.addEventListener("click", () => ask(true));
  no.addEventListener("click", () => ask(false));
  yes.addEventListener("click", async () => {
    yes.disabled = true;
    try {
      const res = await rest(`requests?id=eq.${encodeURIComponent(row.id)}`, { method: "DELETE", headers: { Prefer: "return=representation" } });
      if (!(await res.json() as unknown[]).length) throw new Error("not-deleted");
      rows = rows.filter(r => r.id !== row.id);
      drafts.delete(row.id);
      renderList();
      say("Заявка удалена.");
      $("cabStatus").focus();
    } catch {
      ask(false);
      result.textContent = "Не удалено. " + DOWN;
    } finally {
      yes.disabled = false;
    }
  });
  actions.append(saveButton);
  const more = el("details", "", "admin-more");
  more.append(el("summary", "Вся заявка и заметка"), facts, noteLabel, removeButton);
  more.open = !narrow.matches || opened.has(row.id) || Boolean(draft);
  more.addEventListener("toggle", () => { if (narrow.matches) opened[more.open ? "add" : "delete"](row.id); });
  item.append(reply, statusLabel, more, actions, confirm, result);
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
  const sort = $<HTMLSelectElement>("cabSort").value;
  const list = rows.filter(r => matches(r, filter) && found(r, query));
  const newest = (a: Row, b: Row) => b.created_at.localeCompare(a.created_at);
  if (sort === "old") return list.sort((a, b) => -newest(a, b));
  if (sort === "event") return list.sort((a, b) => (a.event_date ?? "9999").localeCompare(b.event_date ?? "9999") || newest(a, b)); // no date: last
  return list.sort(newest);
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
  $("cabList").replaceChildren(...shown.map(card));
  say(!rows.length ? "Заявок пока нет. Новые появятся здесь после отправки формы на сайте."
    : !shown.length ? "Ничего не найдено. Измените поиск или статус."
    : rows.length === 200 ? "Показаны последние 200 заявок." : "");
}

const fetchRows = async () => await (await rest(`requests?select=${COLUMNS}&order=created_at.desc&limit=200`)).json() as Row[];

/** Quiet refresh once a minute. It never redraws cards while the admin works inside the list. */
async function refresh() {
  if (!isAdmin || document.hidden || $("cabList").contains(document.activeElement)) return;
  try {
    const next = await fetchRows();
    if (!isAdmin || $("cabList").contains(document.activeElement) || JSON.stringify(next) === JSON.stringify(rows)) return;
    rows = next;
    renderList();
  } catch { /* the next minute tries again; the list on the screen stays */ }
}

async function showList() {
  $("cabLogin").hidden = true;
  $("cabBar").hidden = false;
  $("cabFilters").hidden = true;
  $("cabTools").hidden = true;
  say("Загрузка…");
  try {
    isAdmin = await (await rest("rpc/is_admin", { method: "POST", body: "{}" })).json() as boolean;
    if (!isAdmin) {
      $("cabList").replaceChildren();
      $("cabReload").hidden = true;
      $("cabSetOpen").hidden = true;
      say("Нет доступа: эта почта не в списке администраторов.");
      return;
    }
    // the list works without the new names too
    [rows] = await Promise.all([fetchRows(), loadNames(api).catch(() => undefined)]);
    $("cabReload").hidden = false;
    $("cabSetOpen").hidden = false;
    $("cabTabs").hidden = false;
    $("cabFilters").hidden = false;
    $("cabTools").hidden = false;
    renderList();
  } catch (error) {
    if (!(error instanceof Error && error.message === "signed-out")) say(DOWN);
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
  $("cabPassword").hidden = false;
  $(byPassword ? "cabOldPass" : "cabNewPass").focus({ preventScroll: true }); // the fixed header would cover the buttons
}

function openSettings(open: boolean) {
  $("cabSettings").hidden = !open;
  $("cabSetOpen").setAttribute("aria-expanded", String(open));
}

function closePassword() {
  $<HTMLFormElement>("cabPassword").reset();
  $<HTMLInputElement>("cabNewPass").type = "password";
  $("cabPassword").hidden = true;
}

const errorCode = async (res: Response) =>
  (await res.json().catch(() => ({})) as { error_code?: string }).error_code ?? "";

async function savePassword(password: string): Promise<string> {
  if (!$("cabOldBox").hidden) {
    const check = await auth("token?grant_type=password", { email: claims().email, password: $<HTMLInputElement>("cabOldPass").value });
    if (check.status === 429) return "Слишком много попыток. Подождите немного и попробуйте снова.";
    if (check.status >= 500) return `Пароль не сохранён. ${DOWN}`;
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
  closePassword();
  say("Пароль сохранён. Теперь можно входить с любого устройства.");
  $("cabSetOpen").focus();
  return "";
}

export function initAdmin() {
  const form = $<HTMLFormElement>("cabLogin");
  const base = $("main").dataset.base ?? "/";
  people = initPeople(rest);
  preview = initPreview(({ block, tour, artist }) => leave(() => {
    if (tour) void goTab("tours").then(() => tours.pick(tour));
    else if (artist) void goTab("artists").then(() => cards.pick(artist));
    else void goTab("site").then(() => site.pick(block));
  }));
  tours = initTours(api, preview);
  cards = initArtists(api, preview);
  site = initSite(api, preview, tab => void goTab(tab));
  $("cabTabs").querySelectorAll("button").forEach(b => b.addEventListener("click", () => {
    leave(() => void goTab(b.dataset.tab as Tab));
  }));

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const pass = $<HTMLInputElement>("cabPass");
    say("Вхожу…");
    try {
      const res = await auth("token?grant_type=password", { email: $<HTMLInputElement>("cabEmail").value.trim(), password: pass.value });
      if (res.ok) {
        const d = await res.json() as Tokens;
        pass.value = "";
        save(session(d.access_token, d.refresh_token, d.expires_in));
        await showList();
      } else {
        say(res.status === 429 ? "Слишком много попыток. Подождите немного и попробуйте снова."
          : res.status >= 500 ? DOWN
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
    const back = encodeURIComponent(new URL(`${base}admin.html`, location.origin).href);
    say("Отправляю…");
    try {
      const res = await auth(`otp?redirect_to=${back}`, { email, create_user: true });
      say(res.ok ? "Письмо отправлено. Откройте ссылку из него на том устройстве, где удобно задать пароль. Если письма нет, проверьте «Спам»."
        : res.status === 429 ? "Слишком много писем подряд. Подождите час и попробуйте снова."
        : await errorCode(res) === "email_address_not_authorized" ? "Сайт пока не может отправлять письма на эту почту. Напишите владельцу сайта."
        : "Не удалось отправить письмо. " + DOWN);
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
  $("cabCsv").addEventListener("click", downloadCsv);
  narrow.addEventListener("change", () => { if (isAdmin && !$("cabList").contains(document.activeElement)) renderList(); });
  setInterval(() => void refresh(), 60_000);
  window.addEventListener("beforeunload", event => { if (drafts.size || unsaved()) event.preventDefault(); });
  $("cabSetOpen").addEventListener("click", () => {
    const open = $("cabSettings").hidden === true;
    closePassword();
    openSettings(open);
    if (open) void people.show();
  });
  $("cabPassOpen").addEventListener("click", () => { openSettings(false); openPassword(); });
  $("cabPassClose").addEventListener("click", () => { closePassword(); $("cabSetOpen").focus(); });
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
  $("cabReload").addEventListener("click", () => leave(() => { void showList(); void goTab(current); }));
  $("cabLogout").addEventListener("click", () => leave(async () => {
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
