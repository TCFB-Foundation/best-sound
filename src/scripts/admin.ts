import { SUPABASE_KEY, SUPABASE_URL } from "../lib/supabase";

/** BS-R40, UC-BS-18: request admin. Sign-in by e-mail link; the database decides who may read (RLS). */
interface Session { access: string; refresh: string; expires: number }
interface Row {
  id: string; created_at: string; name: string; phone: string | null; email: string | null; artist: string | null;
  city: string | null; event_date: string | null; event_type: string | null; budget: string | null;
  comment: string | null; lang: string; status: string; admin_note: string | null;
}

const STORE = "bs-admin";
const STATUSES: [string, string][] = [["new", "Новая"], ["in_progress", "В работе"], ["closed", "Закрыта"]];
const DOWN = "База сейчас не отвечает. Попробуйте ещё раз.";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const say = (text: string) => { $("adStatus").textContent = text; };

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

const auth = (path: string, body: unknown, token?: string) =>
  fetch(`${SUPABASE_URL}/auth/v1/${path}`, {
    method: "POST",
    headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body)
  });

/** Returns a live access token, refreshing it when needed; null means "sign in again". */
async function token(): Promise<string | null> {
  const s = load();
  if (!s) return null;
  if (s.expires - Date.now() > 60_000) return s.access;
  const res = await auth("token?grant_type=refresh_token", { refresh_token: s.refresh });
  if (res.status >= 500) throw new Error("down");
  if (!res.ok) { save(null); return null; }
  const d = await res.json() as { access_token: string; refresh_token: string; expires_in: number };
  save(session(d.access_token, d.refresh_token, d.expires_in));
  return d.access_token;
}

async function rest(path: string, init: RequestInit = {}): Promise<Response> {
  const t = await token();
  if (!t) { showLogin("Вход истёк. Запросите новую ссылку."); throw new Error("signed-out"); }
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${t}`, "Content-Type": "application/json", ...init.headers }
  });
  if (!res.ok) throw new Error("down");
  return res;
}

function showLogin(message: string) {
  $("adList").replaceChildren();
  $("adBar").hidden = true;
  $("adLogin").hidden = false;
  say(message);
}

/** Everything from a visitor goes in through textContent: a request can never add markup. */
function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = "", cls = ""): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}

function card(row: Row): HTMLLIElement {
  const item = el("li", "", "admin-card");
  item.append(el("h2", row.name), el("p", new Date(row.created_at).toLocaleString("ru-RU"), "admin-date"));
  const facts = el("dl");
  const fields: [string, string | null][] = [
    ["Телефон", row.phone], ["Почта", row.email], ["Артист", row.artist], ["Город", row.city],
    ["Дата события", row.event_date], ["Тип", row.event_type], ["Бюджет", row.budget], ["Комментарий", row.comment], ["Язык", row.lang]
  ];
  for (const [label, value] of fields) if (value) facts.append(el("dt", label), el("dd", value));

  const status = el("select");
  status.name = "status";
  for (const [value, label] of STATUSES) status.append(new Option(label, value, false, value === row.status));
  const note = el("textarea");
  note.name = "admin_note";
  note.maxLength = 2000;
  note.value = row.admin_note ?? "";
  const statusLabel = el("label", "Статус"), noteLabel = el("label", "Заметка");
  statusLabel.append(status);
  noteLabel.append(note);
  const button = el("button", "Сохранить", "btn btn-red");
  button.type = "button";
  const result = el("p", "", "admin-result");
  result.setAttribute("role", "status");

  button.addEventListener("click", async () => {
    button.disabled = true;
    result.textContent = "";
    try {
      const res = await rest(`requests?id=eq.${encodeURIComponent(row.id)}`, {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({ status: status.value, admin_note: note.value || null })
      });
      const changed = await res.json() as unknown[];
      result.textContent = changed.length ? "Сохранено" : "Не сохранено: нет доступа или заявка удалена.";
    } catch {
      result.textContent = "Не сохранено. " + DOWN;
    } finally {
      button.disabled = false;
    }
  });
  item.append(facts, statusLabel, noteLabel, button, result);
  return item;
}

async function showList() {
  $("adLogin").hidden = true;
  $("adBar").hidden = false;
  say("Загрузка…");
  try {
    const isAdmin = await (await rest("rpc/is_admin", { method: "POST", body: "{}" })).json() as boolean;
    if (!isAdmin) {
      $("adList").replaceChildren();
      $("adReload").hidden = true;
      say("Нет доступа: эта почта не в списке администраторов.");
      return;
    }
    const columns = "id,created_at,name,phone,email,artist,city,event_date,event_type,budget,comment,lang,status,admin_note";
    const rows = await (await rest(`requests?select=${columns}&order=created_at.desc&limit=200`)).json() as Row[];
    $("adReload").hidden = false;
    $("adList").replaceChildren(...rows.map(card));
    say(rows.length ? `Заявок: ${rows.length}${rows.length === 200 ? " (показаны последние 200)" : ""}` : "Заявок пока нет.");
  } catch (error) {
    if (!(error instanceof Error && error.message === "signed-out")) say(DOWN);
  }
}

export function initAdmin() {
  const form = $<HTMLFormElement>("adLogin");
  const base = $("main").dataset.base ?? "/";

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const email = $<HTMLInputElement>("adEmail").value.trim();
    const back = encodeURIComponent(new URL(`${base}admin.html`, location.origin).href);
    say("Отправляю…");
    try {
      const res = await auth(`otp?redirect_to=${back}`, { email, create_user: true });
      say(res.ok ? "Если эта почта может войти, на неё придёт письмо со ссылкой. Откройте её в этом же браузере."
        : res.status === 429 ? "Слишком много писем подряд. Подождите час и попробуйте снова."
        : "Не удалось отправить письмо. " + DOWN);
    } catch {
      say("Не удалось отправить письмо. " + DOWN);
    }
  });
  $("adReload").addEventListener("click", () => void showList());
  $("adLogout").addEventListener("click", async () => {
    const s = load();
    save(null);
    showLogin("Вы вышли.");
    if (s) await auth("logout", {}, s.access).catch(() => undefined);
  });

  const link = fromLink();
  if (link === "expired") { save(null); showLogin("Ссылка устарела или уже использована. Запросите новую."); }
  else if (load()) void showList();
  else showLogin("");
}
