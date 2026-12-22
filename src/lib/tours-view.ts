/**
 * BS-R41: one renderer for the tour sections. The build and the browser (live data from the database) both use it,
 * so there is no second copy of the markup. Everything from the database is escaped here.
 */
import { cityNames, countryOf } from "../i18n/cities";
import { chronicle } from "../i18n/chronicle";
import { FOCUS, isStored, PHOTO_SIZES, smallName, storedUrl } from "./artists-view";
import { cityCount, formatDate, langIndex, mailto, ui, type Lang } from "../i18n/ui";

export interface TourDate { date: string; city: string; ru?: string | undefined; it?: string | undefined; cc?: string | undefined }
export interface Tour {
  id: string; artist: string; year: number; photo?: string | null | undefined;
  /** The face on the photo; without it the point of the build is used. */
  focus?: string | null | undefined;
  title: { ru: string; en?: string | undefined; it?: string | undefined };
  dates: TourDate[];
}
export interface Picture { avif: string; webp: string; src: string; width: number; height: number }
export interface Photos { card: Record<string, Picture>; upcoming: Record<string, Picture>; focus: Record<string, string> }

export const esc = (s: string | number) => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export const titleOf = (tour: Tour, lang: Lang) => tour.title[lang] || tour.title.ru;
const namesOf = (d: TourDate) => cityNames[d.city] ?? [d.ru || d.city, d.city, d.it || d.city];
export const cityOf = (d: TourDate, lang: Lang) => namesOf(d)[langIndex[lang]]!;
export const cityAll = (d: TourDate) => namesOf(d).join(" ");

/** Finished and upcoming tours by the given day, plus the numbers shown on the page. */
export function summarize(list: Tour[], today: string) {
  const tours = list.filter(t => t.dates.length).map(t => ({ ...t, dates: [...t.dates].sort((a, b) => a.date.localeCompare(b.date)) }))
    .sort((a, b) => b.dates[0]!.date.localeCompare(a.dates[0]!.date));
  const lastDate = (t: Tour) => t.dates[t.dates.length - 1]!.date;
  const upcoming = tours.filter(t => lastDate(t) >= today)
    .map(t => ({ ...t, dates: t.dates.filter(d => d.date >= today) }))
    .sort((a, b) => a.dates[0]!.date.localeCompare(b.dates[0]!.date));
  const archive = tours.filter(t => lastDate(t) < today).sort((a, b) => lastDate(b).localeCompare(lastDate(a)));
  const all = tours.flatMap(t => t.dates);
  const places = [...new Map(all.map(d => [d.city, d])).values()].sort((a, b) => a.city.localeCompare(b.city));
  const stats = {
    tours: tours.length, concerts: all.length, cities: places.length,
    countries: new Set(all.map(d => d.cc || countryOf(d.city))).size
  };
  return { tours, upcoming, archive, places, stats };
}

/** BS-R41: a photo of the build or of the agency's own storage; undefined means a drawn cover. */
function shotOf(tour: Tour, built: Record<string, Picture>): Picture | undefined {
  const src = tour.photo;
  if (!src) return undefined;
  if (!isStored(src)) return built[src];
  const webp = `${storedUrl(smallName(src))} ${PHOTO_SIZES.small}w, ${storedUrl(src)} ${PHOTO_SIZES.large}w`;
  return { avif: "", webp, src: storedUrl(src), width: 1600, height: 1000 }; // the styles crop every cover, so the size only holds the place
}
export const focusOfTour = (tour: Tour, built: Record<string, string>): string =>
  tour.focus && FOCUS.test(tour.focus) ? tour.focus : built[tour.photo ?? ""] ?? "50% 30%";

export function picture(p: Picture, sizes: string, alt: string, focus: string): string {
  if (!p.avif) return `<picture><img srcset="${esc(p.webp)}" sizes="${sizes}" src="${esc(p.src)}" width="${p.width}" height="${p.height}" alt="${esc(alt)}" loading="lazy" decoding="async" style="object-position:${esc(focus)}"></picture>`;
  return `<picture><source type="image/avif" srcset="${esc(p.avif)}" sizes="${sizes}"><source type="image/webp" srcset="${esc(p.webp)}" sizes="${sizes}">` +
    `<img src="${esc(p.src)}" width="${p.width}" height="${p.height}" alt="${esc(alt)}" loading="lazy" decoding="async" style="object-position:${esc(focus)}"></picture>`;
}

export function upcomingHtml(lang: Lang, tours: Tour[], names: Record<string, string>, photos: Photos): string {
  const t = ui[lang];
  return tours.map(tour => {
    const name = names[tour.artist] ?? tour.artist;
    const first = tour.dates[0]!;
    const shot = shotOf(tour, photos.upcoming);
    const items = tour.dates.map(d => {
      const place = cityOf(d, lang);
      const ask = mailto(`${name} — ${place}, ${formatDate(lang, d.date, { day: "2-digit", month: "2-digit", year: "numeric" })}`);
      return `<li data-date="${esc(d.date)}"><time datetime="${esc(d.date)}">${esc(formatDate(lang, d.date, { day: "numeric", month: "short", weekday: "short" }))}</time>` +
        `<span class="upcoming-city">${esc(place)}</span><a class="upcoming-ask" href="${esc(ask)}"><span class="upcoming-ask-text" data-text="ticketsInfo">${esc(t.ticketsInfo)}</span> <span aria-hidden="true">↗</span></a></li>`;
    }).join("");
    return `<article class="upcoming-card" data-upcoming-tour="${esc(tour.id)}"><div class="upcoming-photo">` +
      (shot ? picture(shot, "(max-width: 720px) 100vw, 420px", name, focusOfTour(tour, photos.focus))
        : `<canvas class="art" data-art="${esc(tour.id)}" width="840" height="900" role="img" aria-label="${esc(name)}"></canvas>`) +
      `</div><div class="upcoming-body"><div class="eyebrow">${esc(titleOf(tour, lang))}</div><h3 class="upcoming-artist">${esc(name)}</h3>` +
      `<div class="upcoming-next" data-next><span class="upcoming-next-label">${esc(t.nextDate)}</span>` +
      `<time class="upcoming-next-date" datetime="${esc(first.date)}" data-next-date>${esc(formatDate(lang, first.date, { day: "numeric", month: "long", year: "numeric" }))}</time>` +
      `<span class="upcoming-next-city" data-next-city>${esc(cityOf(first, lang))}</span></div>` +
      `<ol class="upcoming-dates" aria-label="${esc(t.allDates)}">${items}</ol></div></article>`;
  }).join("");
}

export function archiveHtml(lang: Lang, tours: Tour[], names: Record<string, string>, photos: Photos): string {
  return tours.map(tour => {
    const name = names[tour.artist] ?? tour.artist;
    const title = titleOf(tour, lang);
    const shot = shotOf(tour, photos.card);
    return `<button class="tour-card" type="button" data-tour="${esc(tour.id)}" data-initials="${esc(name.split(" ").map(w => w[0]).join(""))}" aria-label="${esc(`${ui[lang].seeDetails}: ${name} ${tour.year}, ${title}`)}">` +
      `<span class="tour-cover" aria-hidden="true">` +
      (shot ? picture(shot, "(max-width: 720px) 50vw, 300px", "", focusOfTour(tour, photos.focus)) : `<canvas class="art" data-art="${esc(tour.id)}" width="480" height="300"></canvas>`) +
      `<span class="tour-year">${tour.year}</span></span><span class="tour-artist">${esc(title)}</span><span class="tour-name">${esc(name)}</span>` +
      `<span class="tour-city">${esc(cityCount(lang, tour.dates.length))}<span class="tour-arrow" aria-hidden="true">↗</span></span></button>`;
  }).join("");
}

export function timelineHtml(lang: Lang, tours: Tour[], names: Record<string, string>): string {
  /** A year nobody has written about yet names its cities (BS-R28). */
  const note = (year: number) => {
    const cities = [...new Set(tours.filter(x => x.year === year).flatMap(x => x.dates).map(d => cityOf(d, lang)))];
    return `${cityCount(lang, cities.length)}: ${cities.slice(0, 6).join(", ")}${cities.length > 6 ? "…" : "."}`;
  };
  return [...new Set(tours.map(x => x.year))].sort((a, b) => b - a).map(year =>
    `<li class="timeline-year"><h3>${year}</h3><p class="timeline-note" data-text="year-${year}">${esc(chronicle[year]?.[lang] ?? note(year))}</p><ul>` +
    tours.filter(x => x.year === year).map(x => `<li><button type="button" data-tour="${esc(x.id)}"><span>${esc(names[x.artist] ?? x.artist)}</span><small>${esc(titleOf(x, lang))}</small></button></li>`).join("") +
    `</ul></li>`).join("");
}

export function tickerHtml(lang: Lang, places: TourDate[]): string {
  const names = places.map(p => cityOf(p, lang));
  const half = Math.ceil(names.length / 2);
  return [names.slice(0, half), names.slice(half)].map((row, i) =>
    `<ul class="geo-row${i ? " reverse" : ""}">` + [0, 1].map(copy => row.map(n => `<li${copy ? ' aria-hidden="true"' : ""}>${esc(n)}</li>`).join("")).join("") + `</ul>`).join("");
}

/** Small localized data for search and dialogs. */
export function clientTours(lang: Lang, tours: Tour[]) {
  return tours.map(t => ({
    id: t.id, artist: t.artist, year: t.year, title: titleOf(t, lang), count: cityCount(lang, t.dates.length),
    dates: t.dates.map(d => ({ date: d.date, label: formatDate(lang, d.date), city: cityOf(d, lang), cityAll: cityAll(d) }))
  }));
}
