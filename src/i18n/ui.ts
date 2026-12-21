export const languages = ["ru", "en", "it"] as const;
export type Lang = (typeof languages)[number];

export const localeOf: Record<Lang, string> = { ru: "ru-RU", en: "en-GB", it: "it-IT" };
export const pathOf: Record<Lang, string> = { ru: "", en: "lang-en.html", it: "lang-it.html" };
export const langIndex: Record<Lang, 0 | 1 | 2> = { ru: 0, en: 1, it: 2 };

const ru = {
  metaTitle: "BEST SOUND — Концертное агентство",
  metaDescription: "BEST SOUND — концертное агентство. Ближайшие концерты, артисты, архив гастролей и контакты.",
  navUpcoming: "Концерты", navArtists: "Артисты", navArchive: "Архив концертов", navGallery: "Галерея", navAbout: "Об агентстве", navContacts: "Контакты",
  heroKicker: "Избранный артист",
  heroDesc: "Итальянский тенор. Мировые сцены, выдающийся голос и концерты в сопровождении симфонического оркестра.",
  heroUpcoming: "Новый тур 2027", archive: "Архив гастролей", discover: "Даты тура", aboutArtist: "Об артисте",
  stripe: "Концертные проекты BEST SOUND", stripeEnd: "Искусство живого звука",
  upcomingTitle: "Ближайшие концерты", upcomingInfo: "Даты с официального сайта агентства",
  nextDate: "Ближайшая дата", moreDates: "Ещё даты", ticketsInfo: "Узнать о билетах", allDates: "Все даты тура",
  artistsTitle: "Артисты BEST SOUND", artistsInfo: "Музыканты, представленные в проектах агентства",
  archiveTitle: "Архив концертов", archiveInfo: "Подтверждённые события прошлых лет",
  galleryTitle: "Фотогалерея артистов", galleryInfo: "Фотографии исполнителей BEST SOUND",
  feature: "Концертное агентство", featureTitle: "Наши концерты — произведение искусства.",
  featureDesc: "Более 20 лет опыта. Концерты с мировыми звёздами, широкая география и десятки тысяч зрителей — именно так BEST SOUND описывает свою работу.",
  source: "Официальный сайт агентства", statYears: "лет опыта", statEvents: "успешных событий", statAudience: "довольных зрителей",
  contactEyebrow: "Связаться с нами", contactTitle: "Создадим следующий концерт вместе",
  contactText: "Для организации выступления, сотрудничества и запросов артистов свяжитесь с командой BEST SOUND.",
  email: "Электронная почта", messengers: "WhatsApp", rights: "Все права защищены", privacy: "Политика обработки данных",
  modalArchive: "Архив выступлений", modalRequest: "Запросить артиста", modalDates: "Даты и города", close: "Закрыть",
  search: "Поиск", searchPlaceholder: "Поиск артиста или города", searchEmpty: "Совпадений не найдено",
  seeDetails: "Подробнее", skip: "Перейти к содержанию", menu: "Меню", prev: "Назад", next: "Вперёд",
  factCities: "городов в хронике", factTours: "туров", factConcerts: "концертов в архиве",
  geoTitle: "География", geoInfo: "Города, где прошли и пройдут концерты", geoCities: "городов",
  timelineTitle: "Хроника", timelineInfo: "Туры по годам",
  view: "Вид", viewTitle: "Оформление", accent: "Акцентный цвет", accentRed: "Красный", accentGold: "Золото", accentTeal: "Бирюза",
  motion: "Анимации", motionOn: "вкл", motionOff: "выкл", language: "Язык"
};
type Dict = typeof ru;

const en: Dict = {
  metaTitle: "BEST SOUND — Concert Agency",
  metaDescription: "BEST SOUND concert agency. Upcoming concerts, artists, tour archive and contacts.",
  navUpcoming: "Concerts", navArtists: "Artists", navArchive: "Concert archive", navGallery: "Gallery", navAbout: "About", navContacts: "Contacts",
  heroKicker: "Featured artist",
  heroDesc: "Italian tenor. International stages, an extraordinary voice and symphonic orchestra performances.",
  heroUpcoming: "New tour 2027", archive: "Tour archive", discover: "Tour dates", aboutArtist: "About the artist",
  stripe: "BEST SOUND concert projects", stripeEnd: "The art of live music",
  upcomingTitle: "Upcoming concerts", upcomingInfo: "Dates from the agency's official website",
  nextDate: "Next date", moreDates: "More dates", ticketsInfo: "Ask about tickets", allDates: "All tour dates",
  artistsTitle: "BEST SOUND artists", artistsInfo: "Performers featured in the agency's concert projects",
  archiveTitle: "Concert archive", archiveInfo: "Published events from previous years",
  galleryTitle: "Artist gallery", galleryInfo: "Photographs of BEST SOUND performers",
  feature: "Concert agency", featureTitle: "Our concerts are works of art.",
  featureDesc: "Over 20 years of experience. Concerts with international stars, a wide touring geography and tens of thousands of spectators — as described by BEST SOUND.",
  source: "Agency website", statYears: "years of experience", statEvents: "successful events", statAudience: "satisfied spectators",
  contactEyebrow: "Get in touch", contactTitle: "Let's create the next show",
  contactText: "Contact BEST SOUND for artist booking, concert production and partnerships.",
  email: "Email", messengers: "WhatsApp", rights: "All rights reserved", privacy: "Privacy policy",
  modalArchive: "Performance archive", modalRequest: "Request an artist", modalDates: "Dates and cities", close: "Close",
  search: "Search", searchPlaceholder: "Search artists or cities", searchEmpty: "No matching results",
  seeDetails: "View details", skip: "Skip to content", menu: "Menu", prev: "Previous", next: "Next",
  factCities: "cities in the chronicle", factTours: "tours", factConcerts: "concerts in the archive",
  geoTitle: "Geography", geoInfo: "Cities where concerts took place or are planned", geoCities: "cities",
  timelineTitle: "Chronicle", timelineInfo: "Tours by year",
  view: "View", viewTitle: "Appearance", accent: "Accent colour", accentRed: "Red", accentGold: "Gold", accentTeal: "Teal",
  motion: "Animations", motionOn: "on", motionOff: "off", language: "Language"
};

const it: Dict = {
  metaTitle: "BEST SOUND — Agenzia di concerti",
  metaDescription: "BEST SOUND, agenzia di concerti. Prossimi concerti, artisti, archivio delle tournée e contatti.",
  navUpcoming: "Concerti", navArtists: "Artisti", navArchive: "Archivio concerti", navGallery: "Galleria", navAbout: "Agenzia", navContacts: "Contatti",
  heroKicker: "Artista in evidenza",
  heroDesc: "Tenore italiano. Palcoscenici internazionali, una voce straordinaria e concerti con orchestra sinfonica.",
  heroUpcoming: "Nuovo tour 2027", archive: "Archivio tournée", discover: "Date del tour", aboutArtist: "Scopri l'artista",
  stripe: "Progetti concertistici BEST SOUND", stripeEnd: "L'arte della musica dal vivo",
  upcomingTitle: "Prossimi concerti", upcomingInfo: "Date dal sito ufficiale dell'agenzia",
  nextDate: "Prossima data", moreDates: "Altre date", ticketsInfo: "Info sui biglietti", allDates: "Tutte le date",
  artistsTitle: "Artisti BEST SOUND", artistsInfo: "Musicisti dei progetti concertistici dell'agenzia",
  archiveTitle: "Archivio concerti", archiveInfo: "Eventi pubblicati degli anni passati",
  galleryTitle: "Galleria degli artisti", galleryInfo: "Fotografie degli artisti BEST SOUND",
  feature: "Agenzia di concerti", featureTitle: "I nostri concerti sono opere d'arte.",
  featureDesc: "Oltre 20 anni di esperienza. Concerti con star internazionali, tournée in numerosi Paesi e decine di migliaia di spettatori: così BEST SOUND presenta la propria attività.",
  source: "Sito ufficiale dell'agenzia", statYears: "anni di esperienza", statEvents: "eventi di successo", statAudience: "spettatori soddisfatti",
  contactEyebrow: "Contattaci", contactTitle: "Creiamo insieme il prossimo concerto",
  contactText: "Contatta BEST SOUND per artist booking, produzione concerti e collaborazioni.",
  email: "Email", messengers: "WhatsApp", rights: "Tutti i diritti riservati", privacy: "Informativa privacy",
  modalArchive: "Archivio esibizioni", modalRequest: "Richiedi un artista", modalDates: "Date e città", close: "Chiudi",
  search: "Cerca", searchPlaceholder: "Cerca artisti o città", searchEmpty: "Nessun risultato",
  seeDetails: "Dettagli", skip: "Vai al contenuto", menu: "Menu", prev: "Precedente", next: "Successivo",
  factCities: "città nella cronologia", factTours: "tournée", factConcerts: "concerti in archivio",
  geoTitle: "Geografia", geoInfo: "Città dei concerti passati e futuri", geoCities: "città",
  timelineTitle: "Cronologia", timelineInfo: "Tournée per anno",
  view: "Aspetto", viewTitle: "Aspetto", accent: "Colore d'accento", accentRed: "Rosso", accentGold: "Oro", accentTeal: "Turchese",
  motion: "Animazioni", motionOn: "on", motionOff: "off", language: "Lingua"
};

export const ui: Record<Lang, Dict> = { ru, en, it };

/** "12 городов" / "12 cities" / "12 città" with Russian plural rules. */
export function cityCount(lang: Lang, n: number): string {
  if (lang === "en") return `${n} ${n === 1 ? "city" : "cities"}`;
  if (lang === "it") return `${n} città`;
  const v = n % 100, k = n % 10;
  const word = v >= 11 && v <= 14 ? "городов" : k === 1 ? "город" : k >= 2 && k <= 4 ? "города" : "городов";
  return `${n} ${word}`;
}

export function formatDate(lang: Lang, iso: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }): string {
  return new Intl.DateTimeFormat(localeOf[lang], { ...opts, timeZone: "UTC" }).format(new Date(iso + "T12:00:00Z"));
}

export const CONTACT = { email: "BESTJU@YANDEX.RU", whatsapp: "79269115740", phone: "+7 (926) 911-57-40", official: "https://sound-agency.ru/" };

export function mailto(subject: string): string {
  return `mailto:${CONTACT.email}?subject=${encodeURIComponent(subject)}`;
}
