/**
 * BS-R04 / UC-BS-01: hide dates that have passed by the visitor's clock, refresh the "next date",
 * hide a tour with no dates left and the whole block (and its menu link) when nothing is left.
 */
export function initUpcoming(now: Date = new Date()): void {
  const section = document.querySelector<HTMLElement>("[data-upcoming]");
  if (!section) return;
  const pad = (n: number) => String(n).padStart(2, "0");
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  let toursLeft = 0;
  section.querySelectorAll<HTMLElement>("[data-upcoming-tour]").forEach(card => {
    const items = [...card.querySelectorAll<HTMLLIElement>("li[data-date]")];
    const future = items.filter(li => (li.dataset.date ?? "") >= today);
    items.forEach(li => { li.hidden = !future.includes(li); });
    const first = future[0];
    if (!first) { card.hidden = true; return; }
    toursLeft++;
    const dateEl = card.querySelector<HTMLTimeElement>("[data-next-date]");
    const cityEl = card.querySelector<HTMLElement>("[data-next-city]");
    const time = first.querySelector("time");
    if (dateEl && time && dateEl.dateTime !== time.dateTime) {
      dateEl.dateTime = time.dateTime;
      dateEl.textContent = new Intl.DateTimeFormat(document.documentElement.lang, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(time.dateTime + "T12:00:00Z"));
    }
    if (cityEl) cityEl.textContent = first.querySelector(".upcoming-city")?.textContent ?? "";
    future.forEach((li, i) => li.classList.toggle("is-next", i === 0));
  });
  if (toursLeft === 0) {
    section.hidden = true;
    document.querySelectorAll<HTMLElement>("[data-upcoming-link]").forEach(a => { a.hidden = true; });
  }
}
