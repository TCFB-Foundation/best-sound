import { $, type SiteData } from "./types";
import { esc } from "../lib/tours-view";
import { find, norm, suggest, type Found } from "../lib/find";
import { formatDate } from "../i18n/ui";

/** BS-R05, BS-R88, UC-BS-02, UC-BS-40: the search of the page. It reads `data` anew each time, so live edits are found too. */
export function initSearch(data: SiteData, onOpen: () => void) {
  const toggle = $("searchToggle"), panel = $("searchPanel"), results = $("searchResults"), said = $("searchSaid"), clear = $("searchClear");
  const field = $("siteSearch") as HTMLInputElement;
  const t = data.find;
  const isOpen = () => panel.classList.contains("open");

  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const nameOf = (id: string) => data.artists.find(a => a.id === id)?.name ?? id;
  /** Parts of the page that exist and are shown now: the cabinet can hide them. */
  const places = () => t.places.filter(([id]) => document.getElementById(id)?.getClientRects().length);
  /** Marks the beginning of each word that the query asked for. */
  const mark = (text: string, words: string[]) => text.split(/([\p{L}\p{N}]+)/u).map((part, i) => {
    const hit = i % 2 ? words.filter(w => norm(part).startsWith(w)).sort((a, b) => b.length - a.length)[0] : undefined;
    return hit ? `<mark>${esc(part.slice(0, hit.length))}</mark>${esc(part.slice(hit.length))}` : esc(part);
  }).join("");
  const photo = (src: string | undefined, focus: string | undefined, name: string) => src
    ? `<img src="${esc(data.thumbs[src] ?? src)}" alt="" width="52" height="52" loading="lazy" decoding="async" style="object-position:${esc(focus ?? "50% 30%")}">`
    : `<span class="search-letter" aria-hidden="true">${esc(name.slice(0, 1))}</span>`;
  const row = (kind: "artist" | "tour", id: string, picture: string, title: string, note: string) =>
    `<li><button type="button" class="search-row" data-${kind}="${esc(id)}">${picture}<span><b>${title}</b><small>${note}</small></span></button></li>`;
  const group = (title: string, rows: string[], cls = "") => rows.length
    ? `<section class="search-group"><h3>${esc(title)}</h3><ul${cls && ` class="${cls}"`}>${rows.join("")}</ul></section>` : "";
  const artistRow = (a: SiteData["artists"][number], words: string[]) =>
    row("artist", a.id, photo(data.images[a.id], data.focus.artists[a.id], a.name), mark(a.name, words), mark(a.description || a.genre, words));
  const tourRow = ({ tour, day, more }: Found["tours"][number], words: string[]) => {
    const name = nameOf(tour.artist), picture = photo(data.tourImages[tour.id], data.focus.tours[tour.id], name);
    return day
      ? row("tour", tour.id, picture, `${mark(day.city, words)} · ${mark(formatDate(data.lang, day.date, { day: "numeric", month: "long", year: "numeric" }).replace(/\s?г\.$/, ""), words)}`,
        `${mark(name, words)} · ${mark(tour.title, words)}${more ? ` · ${esc(t.more)} ${more}` : ""}`)
      : row("tour", tour.id, picture, `${mark(name, words)} · ${mark(String(tour.year), words)}`, `${mark(tour.title, words)} · ${esc(tour.count)}`);
  };
  const place = ([id, name]: Found["places"][number]) => `<li><a class="search-chip" href="#${id}">${esc(name)}</a></li>`;

  function render() {
    const query = field.value.trim();
    clear.hidden = !field.value;
    results.scrollTop = 0;
    if (!query) {
      const { next, cities, artists } = suggest(data, today());
      results.innerHTML = group(t.next, next.map(x => tourRow(x, []))) + group(t.artists, artists.map(a => artistRow(a, []))) +
        group(t.cities, cities.map(c => `<li><button type="button" class="search-chip" data-word="${esc(c)}">${esc(c)}</button></li>`), "search-chips") +
        group(t.sections, places().map(place), "search-chips");
      said.textContent = t.hint;
      return;
    }
    const found = find(data, places(), query, today()), total = found.artists.length + found.tours.length + found.places.length;
    const people = group(t.artists, found.artists.map(a => artistRow(a, found.words))), day = today();
    // A visitor must not take a past concert for a coming one.
    const coming = (x: Found["tours"][number]) => x.day ? x.day.date >= day : x.tour.dates.some(d => d.date >= day);
    const tours = group(t.next, found.tours.filter(coming).map(x => tourRow(x, found.words))) + group(t.past, found.tours.filter(x => !coming(x)).map(x => tourRow(x, found.words)));
    const parts = group(t.sections, found.places.map(place), "search-chips");
    results.innerHTML = total
      ? (found.similar ? `<p class="search-note">${esc(t.similar)}</p>` : "") + people + tours + parts
      : `<div class="search-empty"><p>${esc(t.empty)}</p><p>${esc(t.help)}</p><a class="btn btn-red" href="#request">${esc(t.ask)}</a></div>`;
    said.textContent = total ? `${found.similar ? `${t.similar} ` : ""}${t.found} ${total}` : t.empty;
  }

  function set(open: boolean) {
    panel.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", String(open));
    if (!open) return;
    onOpen();
    render();
    field.focus();
    field.select();
  }

  toggle.addEventListener("click", () => set(!isOpen()));
  field.addEventListener("input", render);
  const again = (word: string) => { field.value = word; render(); field.focus(); };
  clear.addEventListener("click", () => again(""));
  results.addEventListener("click", e => {
    const target = e.target as HTMLElement, word = target.closest<HTMLElement>("[data-word]")?.dataset.word;
    if (word) { e.stopPropagation(); again(word); } // the list is redrawn, so the page must not take it for a click outside
    else if (target.closest("a")) set(false);
  });
  panel.addEventListener("keydown", e => {
    const items = [...results.querySelectorAll<HTMLElement>("button, a")], at = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Enter" && e.target === field && field.value.trim() && !e.isComposing) { e.preventDefault(); items.find(i => !i.closest(".search-empty"))?.click(); }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    (items[at + (e.key === "ArrowDown" ? 1 : -1)] ?? (e.key === "ArrowUp" ? field : items.at(-1)))?.focus();
  });
  document.addEventListener("click", e => { if (isOpen() && !(e.target as HTMLElement).closest("#searchPanel, #searchToggle")) set(false); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && isOpen()) { set(false); toggle.focus(); } });
  return { close: () => set(false) };
}
