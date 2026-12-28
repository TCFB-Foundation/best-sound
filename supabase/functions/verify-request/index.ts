// BS-R39 · BS-R56 · BS-R77 · UC-BS-17: проверка Cloudflare Turnstile, затем вставка заявки. Другого пути в таблицу нет.
// BS-R93 · UC-BS-21: затем письмо организаторам через Brevo. Секрет BREVO_API_KEY задаётся там же, где TURNSTILE_SECRET.
// Секрет TURNSTILE_SECRET задаётся в Supabase (Edge Functions → Secrets), в репозитории его нет.
// Служебный ключ SUPABASE_SERVICE_ROLE_KEY Supabase сам даёт функции; в браузер он не попадает.
import { letter, type Request as Received } from "./letter.ts";

const ALLOWED = ["name", "phone", "email", "artist", "city", "event_date", "event_type", "budget", "comment", "lang", "consent", "consent_version"];

// Сайт и функция живут на разных адресах. Браузер сначала спрашивает разрешение запросом OPTIONS (CORS)
// и без этих заголовков не отправляет саму заявку.
const SITE = "https://tcfb-foundation.github.io";
const CORS = {
  "Access-Control-Allow-Origin": SITE,
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Max-Age": "86400",
  Vary: "Origin",
};
const reply = (message: string, status: number) => Response.json({ message }, { status, headers: CORS });

// Работа после ответа посетителю: https://supabase.com/docs/guides/functions/background-tasks
declare const EdgeRuntime: { waitUntil(task: Promise<unknown>): void };
/** Больше заявок за сутки похоже на атаку: письма останавливаются, чтобы хватило писем для входа (300 в день на всё). */
const DAY_LIMIT = 50;

/** BS-R43, BS-R93 · UC-BS-21: письмо каждому организатору. Сбой не мешает заявке: она уже в базе. */
async function notify(url: string, key: string, request: Received) {
  const mail = Deno.env.get("BREVO_API_KEY");
  if (!mail) return console.warn("mail", "BREVO_API_KEY is not set");
  const get = async <T>(address: string, headers: Record<string, string>): Promise<T> => {
    const res = await fetch(address, { headers });
    if (!res.ok) throw new Error(`${new URL(address).pathname} ${res.status}`);
    return await res.json() as T;
  };
  try {
    const db = <T>(path: string) => get<T[]>(`${url}/rest/v1/${path}`, { apikey: key, Authorization: `Bearer ${key}` });
    const since = new Date(Date.now() - 86_400_000).toISOString();
    const recent = await db<{ id: string }>(`requests?select=id&created_at=gte.${since}&limit=${DAY_LIMIT + 1}`);
    if (recent.length > DAY_LIMIT) return console.warn("mail", "day limit");
    const [people, names, { senders }] = await Promise.all([
      db<{ email: string }>("admins?select=email"),
      typeof request.artist === "string" ? db<{ name: string | null }>(`artists?select=name&id=eq.${encodeURIComponent(request.artist)}`) : [],
      get<{ senders?: { name: string; email: string; active: boolean }[] }>("https://api.brevo.com/v3/senders", { "api-key": mail, accept: "application/json" }),
    ]);
    const from = Deno.env.get("MAIL_FROM") ?? senders?.find(s => s.active)?.email;
    if (!from || !people.length) return console.error("mail", from ? "no organisers" : "no active sender");
    const { subject, html, text } = letter(request, names[0]?.name ?? "");
    const sent = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": mail, "Content-Type": "application/json", accept: "application/json" },
      // отдельное письмо каждому: чужих адресов в нём не видно
      body: JSON.stringify({ sender: { name: "BEST SOUND", email: from }, subject, htmlContent: html, textContent: text, messageVersions: people.map(p => ({ to: [{ email: p.email }] })) }),
    });
    if (!sent.ok) console.error("mail", sent.status, ((await sent.json().catch(() => ({}))) as { code?: string }).code); // только код: в тексте ошибки бывает адрес
  } catch (error) {
    console.error("mail", error instanceof Error ? error.message : "unknown");
  }
}

/** BS-R94 · UC-BS-41: Brevo отключает ключ, которым 90 дней не пользовались. База просит проверить его раз в неделю. */
async function checkMail(url: string, key: string) {
  const mail = Deno.env.get("BREVO_API_KEY");
  if (!mail) return console.warn("mail check", "BREVO_API_KEY is not set");
  try {
    const due = await fetch(`${url}/rest/v1/rpc/mail_check_due`, { method: "POST", headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: "{}" });
    if (!due.ok) return console.error("mail check", "database", due.status);
    if (await due.json() !== true) return; // сегодня уже проверяли
    const res = await fetch("https://api.brevo.com/v3/senders", { headers: { "api-key": mail, accept: "application/json" } });
    if (!res.ok) console.error("mail check", res.status);
  } catch (error) {
    console.error("mail check", error instanceof Error ? error.message : "unknown");
  }
}

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return reply("method_not_allowed", 405);
  const secret = Deno.env.get("TURNSTILE_SECRET");
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!secret || !url || !key) return reply("not_configured", 500);

  let body: { row?: Record<string, unknown>; token?: string; check?: boolean };
  try { body = await req.json(); } catch { return reply("bad_json", 400); }
  if (body?.check === true) {
    EdgeRuntime.waitUntil(checkMail(url, key));
    return reply("ok", 200); // итог только в журнале
  }
  // Начало X-Forwarded-For посетитель может написать сам, поэтому сначала адрес, который видит Cloudflare.
  const ip = req.headers.get("cf-connecting-ip")?.trim() || (req.headers.get("x-forwarded-for") ?? "").split(",").at(-1)!.trim() || "unknown";

  if (!body?.token) return reply("turnstile_failed", 403);
  try {
    const verify = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret, response: body.token, remoteip: ip }),
    });
    const result = (await verify.json()) as { success?: boolean; "error-codes"?: string[] };
    if (!result.success) {
      console.warn("turnstile", result["error-codes"]); // только коды ошибок, без данных посетителя
      return reply("turnstile_failed", 403);
    }

    // Пропускаем только поля формы: остальное (статус, заметка, адрес) задать нельзя.
    const row: Record<string, unknown> = {};
    for (const key of ALLOWED) if (body.row && body.row[key] !== undefined) row[key] = body.row[key];

    const insert = await fetch(`${url}/rest/v1/requests?select=id`, {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        Prefer: "return=representation",
        "x-forwarded-for": ip, // триггер requests_guard считает лимит по этому адресу
      },
      body: JSON.stringify(row),
    });
    if (insert.ok) {
      const [saved] = (await insert.json().catch(() => [])) as { id: string }[];
      if (saved) EdgeRuntime.waitUntil(notify(url, key, { ...row, id: saved.id })); // посетитель письма не ждёт
      return reply("ok", 201);
    }
    const problem = (await insert.json().catch(() => ({}))) as { code?: string; message?: string };
    console.error("insert", insert.status, problem.code, problem.message); // без поля details: в нём данные посетителя
    return reply(problem.message?.includes("rate_limit") ? "rate_limit" : "insert_failed", insert.status);
  } catch (error) {
    console.error("upstream", error instanceof Error ? error.message : "unknown");
    return reply("upstream_failed", 502);
  }
});
