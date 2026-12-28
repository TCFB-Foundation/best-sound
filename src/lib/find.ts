/** BS-R88, UC-BS-40: how the site search understands a query. No page here, only words. */
import type { SiteData } from "../scripts/types";

export const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const wordsOf = (s: string) => norm(s).match(/[\p{L}\p{N}]+/gu) ?? [];

/** «Сафина» finds Safina: Cyrillic is spelled the way names usually are in Latin letters. */
const LATIN: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ж: "zh", з: "z", и: "i", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r",
  с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya"
};
const latin = (s: string) => s.replace(/дж/g, "j").replace(/[а-я]/g, c => LATIN[c] ?? c);

/** The same keys in the other layout: «rfpfym» is «казань». */
const EN = "`qwertyuiop[]asdfghjkl;'zxcvbnm,.", RU = "ёйцукенгшщзхъфывапролджэячсмитьбю";
export const otherLayout = (s: string) => [...s.toLowerCase()].map(c => RU[EN.indexOf(c)] ?? EN[RU.indexOf(c)] ?? c).join("");

const SHORT: Record<string, string> = { питер: "петербург", спб: "петербург", мск: "москва", екб: "екатеринбург" };
const FILLER = new Set("в во на и с со из для концерт концерты концерта тур туры город in at the and concert concerts tour a di il la concerto concerti".split(" "));

/** Edits that turn one word into another; a swap of two neighbours is one edit. */
function edits(a: string, b: string): number {
  let before: number[] = [], last = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(last[j]! + 1, row[j - 1]! + 1, last[j - 1]! + same);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j]!, before[j - 2]! + 1);
    }
    before = last; last = row;
  }
  return last[b.length]!;
}

function same(token: string, word: string, loose: boolean): boolean {
  if (/^\d+$/.test(token)) return token === word || (token.length > 1 && word.length === 4 && word.startsWith(token));
  const has = (t: string, w: string) => w.startsWith(t) || (t.length > 2 && w.includes(t)) ||
    (t.length > 4 && w.startsWith(t.slice(0, -1))); // «в Казани», «Сафину»
  const t = latin(token), w = latin(word);
  if (has(token, word) || (t !== token || w !== word) && t.length > 1 && has(t, w)) return true;
  if (!loose || t.length < 4 || /\d/.test(word)) return false;
  return t[0] === w[0] && edits(t, w) <= (t.length < 8 ? 1 : 2);
}

type Tour = SiteData["tours"][number];
type Day = Tour["dates"][number];
export interface Found {
  artists: SiteData["artists"];
  /** `day`: the date the query asks for (a city or a month), `more`: how many other dates fit. */
  tours: { tour: Tour; day?: Day | undefined; more: number }[];
  places: [id: string, name: string, words: string][];
  /** Words of the query as they were understood. */
  words: string[];
  similar: boolean;
}

const months = new Map<string, string>();
/** «март» and «марта», in the three languages of the site. */
function monthOf(date: string): string {
  const key = date.slice(5, 7);
  if (!months.has(key)) {
    const day = new Date(`2026-${key}-15T12:00:00`);
    months.set(key, ["ru-RU", "en-GB", "it-IT"].flatMap(l => [{ month: "long" }, { day: "numeric", month: "long" }].map(o =>
      new Intl.DateTimeFormat(l, o as Intl.DateTimeFormatOptions).format(day).replace(/\d+/g, ""))).join(" "));
  }
  return months.get(key)!;
}

function look(data: SiteData, places: Found["places"], query: string, today: string, loose: boolean): Found {
  const all = wordsOf(query).map(w => SHORT[w] ?? w), words = all.some(w => !FILLER.has(w)) ? all.filter(w => !FILLER.has(w)) : all;
  const names = new Map(data.artists.map(a => [a.id, a.name]));
  const every = (text: string[]) => words.length > 0 && words.every(t => text.some(w => same(t, w, loose)));
  const tours: Found["tours"] = [];
  for (const tour of data.tours) {
    const about = wordsOf(`${names.get(tour.artist) ?? tour.artist} ${tour.year} ${tour.title}`);
    if (every(about)) { tours.push({ tour, more: 0 }); continue; }
    const days = tour.dates.filter(d => every([...about, ...wordsOf(`${d.cityAll} ${monthOf(d.date)}`), d.date.slice(0, 4), String(Number(d.date.slice(8)))]));
    if (days.length) tours.push({ tour, day: days.find(d => d.date >= today) ?? days.at(-1), more: days.length - 1 });
  }
  // Coming concerts first, the nearest on top; then the past ones, the latest on top.
  const when = (f: Found["tours"][number]) => f.day?.date ?? f.tour.dates.find(d => d.date >= today)?.date ?? f.tour.dates.at(-1)?.date ?? "";
  tours.sort((a, b) => {
    const x = when(a), y = when(b);
    return x >= today && y >= today ? x.localeCompare(y) : y.localeCompare(x);
  });
  return {
    artists: data.artists.filter(a => !a.hidden && every(wordsOf(`${a.name} ${a.genre} ${a.description}`))),
    tours: tours.slice(0, 7), places: places.filter(p => every(wordsOf(`${p[1]} ${p[2]}`))), words, similar: false
  };
}

const count = (f: Found) => f.artists.length + f.tours.length + f.places.length;

/** First the query as it is, then in the other keyboard layout, then with a typo. */
export function find(data: SiteData, places: Found["places"], query: string, today: string): Found {
  const plain = look(data, places, query, today, false);
  if (count(plain)) return plain;
  const keys = look(data, places, otherLayout(query), today, false);
  if (count(keys)) return keys;
  return { ...look(data, places, query, today, true), similar: true };
}

/** What to show before the visitor types. */
export function suggest(data: SiteData, today: string) {
  const next = data.tours.flatMap(tour => tour.dates.filter(d => d.date >= today).map(day => ({ tour, day, more: 0 })))
    .sort((a, b) => a.day.date.localeCompare(b.day.date)).slice(0, 3);
  const often = new Map<string, number>();
  for (const { city } of data.tours.flatMap(t => t.dates)) often.set(city, (often.get(city) ?? 0) + 1);
  const cities = [...often].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 6).map(([city]) => city);
  return { next, cities, artists: data.artists.filter(a => !a.hidden).slice(0, 4) };
}
