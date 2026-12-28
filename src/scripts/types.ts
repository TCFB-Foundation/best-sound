export interface SiteData {
  lang: "ru" | "en" | "it";
  artists: { id: string; name: string; genre: string; description: string; bio: string; listen: { title: string; note: string }[]; sources: { name: string; url: string }[]; hidden?: boolean }[];
  tours: { id: string; artist: string; year: number; title: string; count: string; dates: { date: string; label: string; city: string; cityAll: string }[] }[];
  /** BS-R41: the tours of the build as they are stored, and how many of them are finished. */
  tourRows: import("../lib/tours-view").Tour[];
  archived: number;
  focus: { artists: Record<string, string>; tours: Record<string, string> };
  images: Record<string, string>;
  /** BS-R42: repository photos of each artist and their addresses by file name. */
  artistPhotos: Record<string, import("../lib/artists-view").ArtistPhoto[]>;
  artistShots: Record<string, string>;
  sitePhotos: Record<import("../lib/content-schema").PhotoSet, import("../lib/content-schema").BlockPhoto[]>;
  tourImages: Record<string, string>;
  /** BS-R88: small square copies for the search, by the address of the large photo. */
  thumbs: Record<string, string>;
  find: import("../i18n/find").FindWords;
  photos: import("../lib/tours-view").Photos;
  dialog: Record<string, string>;
  names: Record<string, string>;
  ui: { modalArchive: string; modalDates: string; modalRequest: string; modalBio: string; modalSource: string; modalListen: string };
}

export function $(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} not found`);
  return el;
}
