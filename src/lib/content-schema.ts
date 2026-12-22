/**
 * BS-R63, BS-D47: what an organiser can change on the page, block by block, from top to bottom.
 * The cabinet draws its forms from this list and the site takes from the database only what is listed here.
 */
import { chronicle } from "../i18n/chronicle";
import { requestText } from "../i18n/request";
import { CONTACT, languages, ui, type Lang } from "../i18n/ui";
import { usablePhotos, type ArtistPhoto, type Localized } from "./artists-view";

export type Kind = "text" | "long" | "plain" | "number" | "email" | "phone";
export interface Field { key: string; label: string; kind: Kind; max: number; hint?: string }
export type PhotoSet = "hero" | "gallery" | "about";
export interface Block {
  id: string;
  title: string;
  /** Where the block is on the page. */
  at: string;
  fields: Field[];
  photos?: { set: PhotoSet; max: number; hint: string };
  /** The block may be taken off the page. */
  hideable?: boolean;
  /** The rest of the block lives in another section of the cabinet. */
  more?: { tab: "tours" | "artists"; label: string };
}

const text = (key: string, label: string, max = 60, hint?: string): Field => ({ key, label, kind: "text", max, ...(hint ? { hint } : {}) });
const long = (key: string, label: string, max = 400): Field => ({ key, label, kind: "long", max });
const head = (name: string): Field[] => [text(`${name}Title`, "Заголовок"), text(`${name}Info`, "Строка под заголовком", 160)];
export const yearKey = (year: number | string) => `year-${year}`;

export const blocks: Block[] = [
  { id: "nav", title: "Верхняя строка", at: "#siteNav", fields: [text("ctaRequest", "Надпись на красной кнопке", 24, "Та же кнопка стоит внизу экрана на телефоне.")] },
  {
    id: "hero", title: "Первый экран", at: "#home",
    fields: [
      text("heroKicker", "Маленькая надпись над именем", 40),
      { key: "heroName", label: "Крупное имя", kind: "plain", max: 24, hint: "Последнее слово встаёт на вторую строку." },
      text("heroUpcoming", "Надпись под именем", 40), long("heroDesc", "Описание", 260),
      text("ctaTalk", "Красная кнопка", 28), text("watch", "Кнопка с видео", 28)
    ],
    photos: { set: "hero", max: 8, hint: "Первое фото видно сразу, остальные сменяют его. Лучше широкие снимки, где артист справа: слева стоит имя." }
  },
  { id: "stripe", title: "Строка под первым экраном", at: ".feature-stripe", fields: [text("stripe", "Начало строки"), text("stripeEnd", "Конец строки")] },
  { id: "upcoming", title: "Ближайшие концерты", at: "#upcoming", fields: [...head("upcoming"), text("ticketsInfo", "Ссылка у каждой даты", 40)], more: { tab: "tours", label: "Изменить даты и города" } },
  { id: "artists", title: "Артисты", at: "#artists", fields: head("artists"), more: { tab: "artists", label: "Изменить артистов" } },
  { id: "gallery", title: "Фотогалерея", at: "#gallery", hideable: true, fields: head("gallery"), photos: { set: "gallery", max: 18, hint: "Первое фото самое большое. Касание фото на сайте открывает артиста, который под ним выбран." } },
  {
    id: "video", title: "Видео", at: "#video", hideable: true,
    fields: [...head("video"), text("videoIstanbul", "Подпись первого видео", 40), text("videoAstana", "Подпись второго видео", 40), text("videoBaku", "Подпись третьего видео", 40), text("videoYerevan", "Подпись четвёртого видео", 40)]
  },
  { id: "band", title: "Приглашение", at: "#ctaBand", hideable: true, fields: [text("bandTitle", "Заголовок", 80), long("bandText", "Текст", 240)] },
  { id: "archive", title: "Архив концертов", at: "#concerts", hideable: true, fields: head("archive"), more: { tab: "tours", label: "Изменить туры" } },
  { id: "geo", title: "География", at: "#geography", hideable: true, fields: head("geo") },
  {
    id: "timeline", title: "Хроника", at: "#timeline", hideable: true,
    fields: [...head("timeline"), ...Object.keys(chronicle).sort().reverse().map(year => long(yearKey(year), `О ${year} годе`, 300))]
  },
  {
    id: "about", title: "Об агентстве", at: "#about", hideable: true,
    fields: [
      text("feature", "Маленькая надпись", 40), text("featureTitle", "Заголовок", 90), long("featureDesc", "Текст", 500),
      { key: "numYears", label: "Первая цифра", kind: "number", max: 1000 }, text("statYears", "Подпись к ней", 40),
      { key: "numEvents", label: "Вторая цифра", kind: "number", max: 1000000 }, text("statEvents", "Подпись к ней", 40),
      { key: "numAudience", label: "Третья цифра", kind: "number", max: 100000000 }, text("statAudience", "Подпись к ней", 40)
    ],
    photos: { set: "about", max: 1, hint: "Одно фото рядом с текстом." }
  },
  {
    id: "request", title: "Форма заявки", at: "#request",
    fields: [text("request.eyebrow", "Маленькая надпись", 40), text("request.title", "Заголовок", 80), long("request.text", "Текст под заголовком", 260),
      long("request.step1", "Первый шаг", 160), long("request.step2", "Второй шаг", 160), long("request.step3", "Третий шаг", 160)]
  },
  {
    id: "contacts", title: "Контакты", at: "#contacts",
    fields: [text("contactTitle", "Заголовок"), long("contactText", "Текст", 200),
      { key: "contactEmail", label: "Почта агентства", kind: "email", max: 80, hint: "На неё пишут посетители со всего сайта." },
      { key: "contactPhone", label: "Телефон", kind: "phone", max: 24, hint: "По этому номеру звонят и открываются WhatsApp и Telegram." }]
  }
];
export const fields = blocks.flatMap(b => b.fields);
export const HIDDEN = "hidden";
export const photoKey = (set: PhotoSet) => `photos-${set}`;

export interface BlockPhoto extends ArtistPhoto { artist?: string }
export type Value = Localized | string | number | BlockPhoto[] | string[] | null;
export type Content = Record<string, Value>;

const isLocalized = (kind: Kind) => kind === "text" || kind === "long";
export const EMAIL = /^[^@\s<>"'?&]+@[^@\s<>"'?&]+\.[a-zA-Z]{2,}$/;
/** Ten digits or more: a shorter number cannot open WhatsApp. */
export const isPhone = (v: string) => /^[+\d][\d\s()-]+$/.test(v) && /^\d{10,15}$/.test(v.replace(/\D/g, ""));
const step = /^request\.step(\d)$/;

function read(lang: Lang, key: string): string {
  const n = step.exec(key);
  if (n) return requestText[lang].steps[Number(n[1]) - 1] ?? "";
  if (key.startsWith("request.")) return String((requestText[lang] as Record<string, unknown>)[key.slice(8)] ?? "");
  if (key.startsWith("year-")) return chronicle[Number(key.slice(5))]?.[lang] ?? "";
  return String((ui[lang] as Record<string, string>)[key] ?? "");
}
const plain: Content = { heroName: "Alessandro Safina", numYears: 20, numEvents: 100, numAudience: 50000, contactEmail: CONTACT.email, contactPhone: CONTACT.phone };
/** The texts of the build, taken before anything from the database changes them. */
export const original: Content = Object.fromEntries(fields.map(f =>
  [f.key, isLocalized(f.kind) ? Object.fromEntries(languages.map(l => [l, read(l, f.key)])) as unknown as Localized : plain[f.key] ?? null]));

/** A value from the database if it is what the field expects, otherwise the original. */
export function valueOf(field: Field, content: Content): Value {
  const v = content[field.key], back = original[field.key]!;
  if (v === null || v === undefined) return back;
  if (isLocalized(field.kind)) {
    const t = v as Partial<Localized>;
    if (typeof t !== "object" || typeof t.ru !== "string" || !t.ru.trim()) return back;
    const or = (x: unknown) => typeof x === "string" && x.trim() ? x : t.ru!;
    return { ru: t.ru, en: or(t.en), it: or(t.it) };
  }
  if (field.kind === "number") return typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= field.max ? v : back;
  if (typeof v !== "string" || !v.trim()) return back;
  if (field.kind === "email" && !EMAIL.test(v)) return back;
  if (field.kind === "phone" && !isPhone(v)) return back;
  return v;
}
export const hiddenBlocks = (content: Content): string[] =>
  Array.isArray(content[HIDDEN]) ? blocks.filter(b => b.hideable && (content[HIDDEN] as unknown[]).includes(b.id)).map(b => b.id) : [];
export function photosOf(set: PhotoSet, content: Content, built: BlockPhoto[]): BlockPhoto[] {
  const own = usablePhotos(content[photoKey(set)], Object.fromEntries(built.map(p => [p.src, ""]))) as BlockPhoto[];
  return own.length ? own : built;
}
