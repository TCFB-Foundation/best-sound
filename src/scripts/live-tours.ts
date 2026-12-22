/** BS-R41, SC-BS-22: the tours as they are in the database now. Without an answer the built page stays. */
import { plural, ui } from "../i18n/ui";
import { isStored, storedUrl } from "../lib/artists-view";
import { archiveHtml, clientTours, focusOfTour, summarize, tickerHtml, timelineHtml, upcomingHtml, type Tour } from "../lib/tours-view";
import { held, readTable } from "./live";
import type { SiteData } from "./types";

export type Refresh = (scope: HTMLElement) => void;

let last: { rows: Tour[]; names: string } | undefined;
/** BS-R65: an artist got another name, has just arrived, left the page or came back. */
export function refreshTours(data: SiteData, refresh: Refresh): void {
  if (last) applyTours(data, last.rows, refresh);
}

export async function initLiveTours(data: SiteData, refresh: Refresh): Promise<void> {
  const rows = await readTable<Tour>("tours?select=*&hidden=eq.false&deleted_at=is.null", "tours");
  // no answer: the tours of the build, sorted by today's date and not by the day of the build
  if (rows || !held.has("tours")) applyTours(data, rows ?? data.tourRows, refresh);
  // a page that stays open: after midnight a finished tour moves to the archive by itself
  let day = today();
  const check = () => {
    if (day === today() || !last) return;
    day = today();
    applyTours(data, last.rows, refresh);
  };
  setInterval(check, 60_000);
  document.addEventListener("visibilitychange", check);
}

/** The same values; the order of the tours in a dictionary does not matter. */
const sorted = (_: string, v: unknown) => v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))) : v;
const same = (a: unknown, b: unknown) => JSON.stringify(a, sorted) === JSON.stringify(b, sorted);

const today = () => {
  const now = new Date(), pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

export function applyTours(data: SiteData, rows: Tour[], refresh: Refresh): void {
  const { lang, names, photos } = data;
  const renamed = JSON.stringify(names) !== (last?.names ?? JSON.stringify(names));
  last = { rows, names: JSON.stringify(names) };
  // BS-R65: an artist who left the page keeps only the concerts already played
  const gone = new Set(data.artists.filter(a => a.hidden).map(a => a.id));
  const { tours, upcoming, archive, places, stats } = summarize(rows.map(t => gone.has(t.artist) ? { ...t, dates: t.dates.filter(d => d.date < today()) } : t), today());
  const next = clientTours(lang, [...upcoming, ...archive]);
  const images = Object.fromEntries(tours.flatMap(t => {
    const url = !t.photo ? undefined : isStored(t.photo) ? storedUrl(t.photo) : data.dialog[t.photo];
    return url ? [[t.id, url]] : [];
  }));
  const focus = Object.fromEntries(tours.filter(t => images[t.id]).map(t => [t.id, focusOfTour(t, photos.focus)]));
  if (!renamed && same([next, images, archive.length, focus], [data.tours, data.tourImages, data.archived, data.focus.tours])) return; // nothing changed: no redraw
  data.archived = archive.length;
  data.tours = next;
  data.tourImages = images;
  data.focus.tours = focus;

  const fill = (selector: string, html: string) => {
    const box = document.querySelector<HTMLElement>(selector);
    if (box) { box.innerHTML = html; refresh(box); }
  };
  const section = document.querySelector<HTMLElement>("[data-upcoming]");
  if (section) section.hidden = !upcoming.length;
  document.querySelectorAll<HTMLElement>("[data-upcoming-link]").forEach(a => { a.hidden = !upcoming.length; });
  fill("[data-upcoming-list]", upcomingHtml(lang, upcoming, names, photos));
  fill("#tourScroller", archiveHtml(lang, archive, names, photos));
  fill(".timeline-grid", timelineHtml(lang, tours, names));
  fill(".geo-ticker", tickerHtml(lang, places));

  const geo = document.querySelector<HTMLElement>("[data-geo-count]");
  if (geo) geo.textContent = String(stats.cities);
  const geoLabel = document.querySelector<HTMLElement>("[data-geo-label]");
  if (geoLabel) geoLabel.textContent = plural(lang, stats.cities, ui[lang].geoCities);
  const forms = { countries: ui[lang].factCountries, tours: ui[lang].factTours, concerts: ui[lang].factConcerts };
  for (const key of ["countries", "tours", "concerts"] as const) {
    const box = document.querySelector<HTMLElement>(`[data-fact="${key}"]`);
    const value = box?.querySelector("strong"), label = box?.querySelector("span");
    if (value && label) {
      value.dataset.count = String(stats[key]);
      value.textContent = String(stats[key]);
      label.textContent = plural(lang, stats[key], forms[key]);
    }
  }
}
