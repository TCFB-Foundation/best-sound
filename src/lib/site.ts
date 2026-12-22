import { getCollection, type CollectionEntry } from "astro:content";
import type { ImageMetadata } from "astro";
import { cityNames, countryOf } from "../i18n/cities";
import { cityCount, formatDate, langIndex, type Lang } from "../i18n/ui";

import { assertUniquePhotos, photoOf } from "./photos";
import heroDesktop from "../assets/photos/hero-safina-microphone.jpg";

export type ArtistId = CollectionEntry<"tours">["data"]["artist"];

export const photos = { heroDesktop, about: photoOf("safina-bow.jpg") };
/** BS-R55: the head on the first hero photo, "x y rx ry" as shares of the file. Stage light passes behind it. */
export const heroFace = "0.605 0.25 0.092 0.175";
/** Widths of the first hero photo for srcset and the preload link; `sizes` follow the boxes in v23.css. */
export const heroWidths = [800, 1280, 1600];
export const heroSizes = { desktop: "(min-width: 1720px) 70vw, 1210px", phone: "600px" };
/** Artist card photos. Each file is used by one card only (BS-R11). */
export const artistFile: Record<ArtistId, string> = { safina: "safina-card.jpg", turner: "turner-card.jpg", paciotti: "paciotti-card.jpg" };
export const artistPhoto: Record<ArtistId, ImageMetadata> = {
  safina: photoOf(artistFile.safina), turner: photoOf(artistFile.turner), paciotti: photoOf(artistFile.paciotti)
};
/** Focus point of each card photo (CSS object-position). */
export const artistFocus: Record<ArtistId, string> = { safina: "37% 22%", turner: "42% 12%", paciotti: "39% 22%" };
/** BS-R26: face point of each tour photo and the About photo (CSS object-position). */
export const photoFocus: Record<string, string> = {
  "tour-safina27.jpg": "34% 20%", "tour-safina26autumn.jpg": "47% 20%", "tour-safina26.jpg": "57% 26%",
  "tour-safina25.jpg": "50% 45%", "tour-safina25spring.jpg": "50% 50%", "tour-safina24.jpg": "42% 42%",
  "tour-safina23.jpg": "45% 28%", "tour-turner24.jpg": "50% 50%", "tour-turner23.jpg": "50% 45%",
  "tour-paciotti24.jpg": "40% 30%", "safina-bow.jpg": "50% 17%"
};
export const focusOf = (file: string | undefined): string => (file && photoFocus[file]) || "50% 30%";

export type Slide = { file: string; focus: string };
/** BS-R21: extra hero frames (the first frame is the preloaded piano photo). */
export const heroSlides: Slide[] = [
  { file: "hero-slide-band.jpg", focus: "60% 40%" },
  { file: "hero-slide-handshake.jpg", focus: "72% 30%" },
  { file: "hero-slide-hall.jpg", focus: "55% 55%" },
  { file: "hero-slide-arena.jpg", focus: "60% 60%" }
];
/** BS-R22: extra card frames per artist; the card photo itself is the first frame. */
export const artistSlides: Record<ArtistId, Slide[]> = {
  safina: [
    { file: "safina-slide-signing.jpg", focus: "50% 15%" },
    { file: "safina-slide-blue.jpg", focus: "57% 35%" },
    { file: "safina-slide-orchestra.jpg", focus: "50% 60%" }
  ],
  turner: [
    { file: "turner-slide-mic.jpg", focus: "50% 28%" },
    { file: "turner-slide-purple.jpg", focus: "50% 28%" },
    { file: "turner-slide-stage.jpg", focus: "50% 60%" }
  ],
  paciotti: []
};
/** BS-R23: compressed clips with posters in public/assets/video. */
export const videos = ["istanbul", "astana", "baku", "yerevan"] as const;
export type VideoId = (typeof videos)[number];

export type GalleryItem = { artist: ArtistId; file: string; focus: string; span: "wide" | "tall" | "big" | "" };
export const gallery: GalleryItem[] = [
  { artist: "turner", file: "turner-stage.jpg", focus: "15% 48%", span: "big" },
  { artist: "safina", file: "safina-orchestra.jpg", focus: "55% 40%", span: "wide" },
  { artist: "safina", file: "safina-flowers.jpg", focus: "45% 22%", span: "wide" },
  { artist: "safina", file: "gallery-safina-open-air.jpg", focus: "50% 45%", span: "" },
  { artist: "safina", file: "gallery-safina-portrait.jpg", focus: "50% 32%", span: "tall" },
  { artist: "safina", file: "gallery-safina-band.jpg", focus: "32% 28%", span: "" },
  { artist: "safina", file: "gallery-safina-star.jpg", focus: "74% 25%", span: "" },
  { artist: "safina", file: "gallery-safina-piano.jpg", focus: "57% 42%", span: "" },
  { artist: "safina", file: "gallery-strings.jpg", focus: "50% 55%", span: "" },
  { artist: "safina", file: "gallery-orchestra-group.jpg", focus: "50% 40%", span: "" },
  { artist: "turner", file: "gallery-crowd.jpg", focus: "50% 60%", span: "" }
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
  // BS-R11: every card has its own file; the build fails on a repeat.
  assertUniquePhotos([
    ...artists.map(a => ({ where: `artist ${a.id}`, file: artistFile[a.id] })),
    ...tours.filter(t => t.photo).map(t => ({ where: `tour ${t.id}`, file: t.photo! })),
    ...heroSlides.map(h => ({ where: `hero slide ${h.file}`, file: h.file })),
    ...(Object.entries(artistSlides) as [ArtistId, Slide[]][]).flatMap(([id, list]) => list.map(x => ({ where: `${id} slide ${x.file}`, file: x.file }))),
    ...gallery.map(g => ({ where: `gallery ${g.file}`, file: g.file })),
    { where: "about", file: "safina-bow.jpg" }
  ]);
  const stats = {
    tours: tours.length,
    concerts: tours.reduce((n, t) => n + t.dates.length, 0),
    cities: new Set(tours.flatMap(t => t.dates.map(d => d.city))).size,
    countries: new Set(tours.flatMap(t => t.dates.map(d => countryOf(d.city)))).size
  };
  const cities = [...new Set(tours.flatMap(t => t.dates.map(d => d.city)))].sort((a, b) => a.localeCompare(b));

  const clientData = {
    lang,
    focus: {
      artists: Object.fromEntries(artists.map(a => [a.id, artistFocus[a.id]])),
      tours: Object.fromEntries(tours.filter(t => t.photo).map(t => [t.id, focusOf(t.photo)]))
    },
    artists: artists.map(a => ({ id: a.id, name: a.name, genre: a.genre[lang], description: a.description[lang], bio: a.bio[lang], listen: a.listen.map(l => ({ title: l.title, note: l.note[lang] })), sources: a.sources })),
    tours: [...upcoming, ...archive].map(t => ({
      id: t.id,
      artist: t.artist,
      year: t.year,
      title: t.title[lang],
      count: cityCount(lang, t.dates.length),
      dates: t.dates.map(d => ({ date: d.date, label: formatDate(lang, d.date), city: city(lang, d.city), cityAll: (cityNames[d.city] ?? [d.city]).join(" ") }))
    }))
  };
  return { artists, upcoming, archive, clientData, stats, cities, tours };
}
