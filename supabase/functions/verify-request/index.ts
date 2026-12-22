// BS-R39 · BS-R56 · BS-R77 · UC-BS-17: проверка Cloudflare Turnstile, затем вставка заявки. Другого пути в таблицу нет.
// Секрет TURNSTILE_SECRET задаётся в Supabase (Edge Functions → Secrets), в репозитории его нет.
// Служебный ключ SUPABASE_SERVICE_ROLE_KEY Supabase сам даёт функции; в браузер он не попадает.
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

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return reply("method_not_allowed", 405);
  const secret = Deno.env.get("TURNSTILE_SECRET");
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!secret || !url || !key) return reply("not_configured", 500);

  let body: { row?: Record<string, unknown>; token?: string };
  try { body = await req.json(); } catch { return reply("bad_json", 400); }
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

    const insert = await fetch(`${url}/rest/v1/requests`, {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
        "x-forwarded-for": ip, // триггер requests_guard считает лимит по этому адресу
      },
      body: JSON.stringify(row),
    });
    if (insert.ok) return reply("ok", 201);
    const problem = (await insert.json().catch(() => ({}))) as { code?: string; message?: string };
    console.error("insert", insert.status, problem.code, problem.message); // без поля details: в нём данные посетителя
    return reply(problem.message?.includes("rate_limit") ? "rate_limit" : "insert_failed", insert.status);
  } catch (error) {
    console.error("upstream", error instanceof Error ? error.message : "unknown");
    return reply("upstream_failed", 502);
  }
});
