export interface SiteData {
  lang: "ru" | "en" | "it";
  artists: { id: string; name: string; genre: string; description: string; bio: string; wiki: string }[];
  tours: { id: string; artist: string; year: number; title: string; count: string; dates: { date: string; label: string; city: string; cityAll: string }[] }[];
  focus: { artists: Record<string, string>; tours: Record<string, string> };
  images: Record<string, string>;
  tourImages: Record<string, string>;
  ui: { modalArchive: string; modalDates: string; searchEmpty: string; modalRequest: string; modalBio: string; modalSource: string };
}

export function $(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} not found`);
  return el;
}
