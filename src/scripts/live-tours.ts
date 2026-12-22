/** BS-R41, SC-BS-22: the tours as they are in the database now. Without an answer the built page stays. */
import { plural, ui } from "../i18n/ui";
import { SUPABASE_KEY, SUPABASE_URL } from "../lib/supabase";
import { archiveHtml, clientTours, summarize, tickerHtml, timelineHtml, upcomingHtml, type Tour } from "../lib/tours-view";
import type { SiteData } from "./types";

export async function initLiveTours(data: SiteData, refresh: (scope: HTMLElement) => void): Promise<void> {
  let rows: Tour[];
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/tours?select=id,artist,year,title,photo,dates&hidden=eq.false&deleted_at=is.null`,
      { headers: { apikey: SUPABASE_KEY }, signal: AbortSignal.timeout(6000) });
    if (!res.ok) return;
    rows = await res.json() as Tour[];
    if (!Array.isArray(rows)) return;
  } catch { return; }

  const { lang, names, photos } = data;
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const { tours, upcoming, archive, places, stats } = summarize(rows, `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`);
  const next = clientTours(lang, [...upcoming, ...archive]);
  const images = Object.fromEntries(tours.filter(t => t.photo && data.dialog[t.photo]).map(t => [t.id, data.dialog[t.photo!]!]));
  if (JSON.stringify([next, images]) === JSON.stringify([data.tours, data.tourImages])) return; // nothing changed: no redraw
  data.tours = next;
  data.tourImages = images;
  data.focus.tours = Object.fromEntries(tours.filter(t => t.photo && photos.focus[t.photo]).map(t => [t.id, photos.focus[t.photo!]!]));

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
