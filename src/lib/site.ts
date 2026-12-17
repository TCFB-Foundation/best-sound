import { getCollection, type CollectionEntry } from "astro:content";
import type { ImageMetadata } from "astro";
import { cityNames } from "../i18n/cities";
import { cityCount, formatDate, langIndex, type Lang } from "../i18n/ui";

import heroDesktop from "../assets/photos/hero-safina-piano.jpg";
import heroMobile from "../assets/photos/hero-safina-piano-mobile.jpg";
import safinaCard from "../assets/photos/safina-card.jpg";
import turnerCard from "../assets/photos/turner-card.jpg";
import paciottiCard from "../assets/photos/paciotti-card.jpg";
import turnerStage from "../assets/photos/turner-stage.jpg";
import safinaOrchestra from "../assets/photos/safina-orchestra.jpg";
import safinaFlowers from "../assets/photos/safina-flowers.jpg";
import safinaBow from "../assets/photos/safina-bow.jpg";

export type ArtistId = CollectionEntry<"tours">["data"]["artist"];

export const photos = { heroDesktop, heroMobile, safinaBow };
export const artistPhoto: Record<ArtistId, ImageMetadata> = { safina: safinaCard, turner: turnerCard, paciotti: paciottiCard };
/** Focus point of each card photo (CSS object-position). */
export const artistFocus: Record<ArtistId, string> = { safina: "center 30%", turner: "center 22%", paciotti: "center 24%" };
export const gallery: { artist: ArtistId; image: ImageMetadata; focus: string }[] = [
  { artist: "turner", image: turnerStage, focus: "center 40%" },
  { artist: "safina", image: safinaOrchestra, focus: "center 20%" },
  { artist: "paciotti", image: paciottiCard, focus: "center 25%" },
  { artist: "safina", image: safinaFlowers, focus: "center 35%" }
];

export function city(lang: Lang, name: string): string {
  return cityNames[name]?.[langIndex[lang]] ?? name;
}

export function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function loadSite(lang: Lang) {
  const artists = (await getCollection("artists")).map(a => ({ id: a.id as ArtistId, ...a.data })).sort((x, y) => x.order - y.order);
  const tours = (await getCollection("tours")).map(t => ({ id: t.id, ...t.data }));
  const now = today();
  const lastDate = (t: (typeof tours)[number]) => t.dates[t.dates.length - 1]!.date;
  // Upcoming: tours that still have dates today or later (client re-checks with the visitor's clock).
  const upcoming = tours
    .filter(t => lastDate(t) >= now)
    .map(t => ({ ...t, dates: t.dates.filter(d => d.date >= now) }))
    .sort((a, b) => a.dates[0]!.date.localeCompare(b.dates[0]!.date));
  // Archive: finished tours, newest first. A tour moves here on the next build after its last date.
  const archive = tours.filter(t => lastDate(t) < now).sort((a, b) => lastDate(b).localeCompare(lastDate(a)));

  // Data for client-side search and dialogs (localized, small).
  const clientData = {
    lang,
    artists: artists.map(a => ({ id: a.id, name: a.name, genre: a.genre[lang], description: a.description[lang] })),
    tours: [...upcoming, ...archive].map(t => ({
      id: t.id,
      artist: t.artist,
      year: t.year,
      title: t.title[lang],
      count: cityCount(lang, t.dates.length),
      dates: t.dates.map(d => ({ date: d.date, label: formatDate(lang, d.date), city: city(lang, d.city), cityAll: (cityNames[d.city] ?? [d.city]).join(" ") }))
    }))
  };
  return { artists, upcoming, archive, clientData };
}
