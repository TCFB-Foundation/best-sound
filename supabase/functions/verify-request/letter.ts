// BS-R43 · BS-R93 · UC-BS-21: письмо организаторам о новой заявке.
// Имени, телефона, почты и комментария посетителя здесь нет намеренно: письмо идёт через почтовый сервис (BS-D69).
const SITE = "https://tcfb-foundation.github.io/best-sound/";
const NAMES: Record<string, string> = { safina: "Alessandro Safina", turner: "Joe Lynn Turner", paciotti: "Federico Paciotti" };

export interface Request { id: string; artist?: unknown; city?: unknown; event_date?: unknown; event_type?: unknown; comment?: unknown }

/** Слова посетителя: без переводов строки, которые ломают тему, и без разметки. */
const plain = (value: unknown) => (typeof value === "string" ? value.replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").trim() : "");
const safe = (text: string) => text.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const day = (value: unknown) => {
  const date = new Date(`${plain(value)}T12:00:00Z`);
  return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(date);
};

export function letter(request: Request, artistName = "", now = new Date()) {
  const city = plain(request.city), date = day(request.event_date), artist = plain(request.artist);
  const came = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Moscow" }).format(now);
  const link = `${SITE}admin.html?request=${encodeURIComponent(request.id)}`;
  const facts: [string, string][] = [
    ["Артист", plain(artistName) || NAMES[artist] || (artist ? "Указан в заявке" : "Пока не выбран")],
    ["Город", city || "Не указан"],
    ["Дата", date || "Не указана"],
    ["Событие", plain(request.event_type) || "Не указано"],
    ["Комментарий", plain(request.comment) ? "Есть, прочитайте в кабинете" : "Нет"],
  ];
  const subject = ["Новая заявка", [city, date].filter(Boolean).join(", ")].filter(Boolean).join(": ");
  const text = `Новая заявка на концерт\n\n${facts.map(f => f.join(": ")).join("\n")}\nПолучена: ${came} по Москве\n\nИмя и контакты в кабинете: ${link}\n`;
  const rows = facts.map(([name, value], i) => `<tr>
<td valign="top" style="padding:14px 12px 14px 18px;${i ? "border-top:1px solid #2b2c34;" : ""}font-size:15px;line-height:22px;color:#a6a8b3;width:112px;">${name}</td>
<td valign="top" style="padding:14px 18px 14px 0;${i ? "border-top:1px solid #2b2c34;" : ""}font-size:17px;line-height:23px;font-weight:700;color:#f8f8fa;word-break:break-word;">${safe(value)}</td>
</tr>`).join("\n");
  const html = `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Новая заявка</title>
</head>
<body style="margin:0;padding:0;background:#ececf0;">
<div style="display:none;max-height:0;overflow:hidden;">Откройте кабинет: там имя и контакты</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ececf0">
<tr><td align="center" style="padding:28px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#08090b" style="max-width:560px;background:#08090b;border-radius:18px;overflow:hidden;font-family:Inter,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">

<tr><td style="font-size:0;line-height:0;">
<a href="${link}" style="text-decoration:none;"><img src="${SITE}assets/mail/request.jpg" width="560" alt="BEST SOUND: новая заявка" style="display:block;width:100%;height:auto;border:0;color:#f8f8fa;font-size:22px;line-height:34px;text-align:center;font-weight:800;"></a>
</td></tr>

<tr><td align="center" style="padding:24px 22px 32px;color:#f8f8fa;text-align:center;">
<h1 style="margin:0 0 8px;font-size:26px;line-height:32px;font-weight:800;color:#f8f8fa;">Новая заявка на&nbsp;концерт</h1>
<p style="margin:0 0 22px;font-size:15px;line-height:22px;color:#a6a8b3;">Получена ${came} по Москве</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#15161a" style="background:#15161a;border:1px solid #2b2c34;border-radius:12px;text-align:left;">
${rows}
</table>
<p style="margin:22px auto;max-width:420px;font-size:16px;line-height:25px;color:#d3d4dc;">Имя, телефон и почта ждут вас в кабинете. Там же можно сразу позвонить или написать.</p>
<table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#e50914" style="background:#e50914;border-radius:12px;">
<a href="${link}" style="display:inline-block;padding:16px 34px;color:#ffffff;font-size:18px;line-height:24px;font-weight:700;text-decoration:none;">Открыть заявку</a>
</td></tr></table>
</td></tr>

<tr><td align="center" style="padding:16px 28px;border-top:1px solid #26272e;font-size:13px;line-height:20px;color:#9a9ca8;">
Письмо получают все, у кого есть доступ в кабинет организатора <a href="${SITE}" style="color:#d3d4dc;">BEST SOUND</a>. Отвечать на него не нужно.
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
  return { subject, html, text };
}
