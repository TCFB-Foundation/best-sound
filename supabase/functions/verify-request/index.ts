// BS-R39 · UC-BS-17: проверка Cloudflare Turnstile, затем вставка заявки под правами анонима (RLS).
// Секрет TURNSTILE_SECRET задаётся в Supabase (Edge Functions → Secrets), в репозитории его нет.
const ALLOWED = ["name", "phone", "email", "artist", "city", "event_date", "event_type", "budget", "comment", "lang", "consent"];

Deno.serve(async req => {
  if (req.method !== "POST") return new Response("method not allowed", { status: 405 });
  const secret = Deno.env.get("TURNSTILE_SECRET");
  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  if (!secret || !url || !anon) return Response.json({ message: "not_configured" }, { status: 500 });

  let body: { row?: Record<string, unknown>; token?: string };
  try { body = await req.json(); } catch { return Response.json({ message: "bad_json" }, { status: 400 }); }
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";

  if (!body.token) return Response.json({ message: "turnstile_failed" }, { status: 403 });
  const verify = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ secret, response: body.token, remoteip: ip }),
  });
  const result = (await verify.json()) as { success?: boolean };
  if (!result.success) return Response.json({ message: "turnstile_failed" }, { status: 403 });

  // Пропускаем только поля формы: остальное (статус, заметка, адрес) задать нельзя.
  const row: Record<string, unknown> = {};
  for (const key of ALLOWED) if (body.row && body.row[key] !== undefined) row[key] = body.row[key];

  const insert = await fetch(`${url}/rest/v1/requests`, {
    method: "POST",
    headers: {
      apikey: anon,
      Authorization: `Bearer ${anon}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
      "x-forwarded-for": ip, // триггер requests_guard считает лимит по этому адресу
    },
    body: JSON.stringify(row),
  });
  return new Response(await insert.text(), { status: insert.status, headers: { "Content-Type": "application/json" } });
});
