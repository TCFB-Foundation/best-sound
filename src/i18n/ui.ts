export const languages = ["ru", "en", "it"] as const;
export type Lang = (typeof languages)[number];

export const localeOf: Record<Lang, string> = { ru: "ru-RU", en: "en-GB", it: "it-IT" };
export const pathOf: Record<Lang, string> = { ru: "", en: "lang-en.html", it: "lang-it.html" };
export const langIndex: Record<Lang, 0 | 1 | 2> = { ru: 0, en: 1, it: 2 };

const ru = {
  metaTitle: "BEST SOUND (Бест Саунд) — концертное агентство",
  metaDescription: "Концертное агентство BEST SOUND (Бест Саунд): Alessandro Safina, Joe Lynn Turner, Federico Paciotti. Афиша на 2027 год, биографии артистов, видео с концертов, заявка на выступление.",
  navUpcoming: "Концерты", navArtists: "Артисты", navArchive: "Архив", navGallery: "Фото и видео", navVideo: "Видео", navAbout: "Об агентстве", navContacts: "Контакты",
  heroKicker: "Избранный артист",
  heroDesc: "Тенор из Сиены, которому одинаково близки оперная ария и поп-баллада. На сцене с ним большой оркестр.",
  heroUpcoming: "Новый тур 2027", archive: "Архив гастролей", watch: "Смотреть концерт", watchTitle: "Концерт в Ереване", aboutArtist: "Об артисте",
  stripe: "Опера, кроссовер, рок", stripeEnd: "Искусство живого звука",
  upcomingTitle: "Ближайшие концерты", upcomingInfo: "Выберите город и спросите о билетах: письмо с датой подготовится само",
  nextDate: "Ближайшая дата", moreDates: "Ещё даты", ticketsInfo: "Узнать о билетах", allDates: "Все даты тура",
  artistsTitle: "Артисты", artistsInfo: "Нажмите на карточку: внутри биография и записи, с которых стоит начать",
  archiveTitle: "Архив концертов", archiveInfo: "Откройте тур, чтобы увидеть маршрут по датам",
  galleryTitle: "Фотогалерея", galleryInfo: "Оркестр, зал и солисты крупным планом",
  feature: "Концертное агентство", brandLine: "BEST SOUND (Бест Саунд), концертное агентство", featureTitle: "Наши концерты — произведение искусства.",
  featureDesc: "Мы привозим оперных и рок-музыкантов не только в столицы. В наших маршрутах есть Псков, Кострома, Ессентуки и Геленджик.",
  source: "Официальный сайт агентства", statYears: "лет опыта", statEvents: "успешных событий", statAudience: "довольных зрителей",
  contactTitle: "Удобнее написать самим?",
  contactText: "Партнёрам, площадкам и прессе отвечаем по тем же адресам.",
  email: "Электронная почта", call: "Позвонить", socials: "Соцсети", metaNote: "* Принадлежит компании Meta, которая признана в России экстремистской и запрещена.", terms: "Правила сайта", rights: "Все права защищены", privacy: "Политика обработки данных", adminLink: "Кабинет организатора",
  modalArchive: "Архив выступлений", modalBio: "Биография", modalSource: "Источники", modalListen: "С чего начать слушать", modalRequest: "Запросить артиста", modalDates: "Даты и города", close: "Закрыть",
  search: "Поиск", searchPlaceholder: "Поиск артиста или города", searchEmpty: "Совпадений не найдено",
  seeDetails: "Подробнее", skip: "Перейти к содержанию", menu: "Меню", prev: "Назад", next: "Вперёд",
  factCountries: "страна в маршрутах|страны в маршрутах|стран в маршрутах", factTours: "тур|тура|туров", factConcerts: "концерт в архиве|концерта в архиве|концертов в архиве",
  geoTitle: "География", geoInfo: "От Вены на западе до Красноярска на востоке", geoCities: "город|города|городов",
  videoTitle: "Видео", videoInfo: "Четыре зала, четыре города. Включите звук", videoIstanbul: "Стамбул", videoAstana: "Астана", videoBaku: "Баку", videoYerevan: "Ереван", videoPlay: "Смотреть видео", soundOn: "Звук включён", soundOff: "Включить звук",
  slidesLabel: "Смена фото", photoN: "Фото",
  timelineTitle: "Хроника", timelineInfo: "Чем запомнился каждый сезон",
  view: "Вид", viewTitle: "Оформление", accent: "Акцентный цвет", accentRed: "Красный", accentGold: "Золото", accentTeal: "Бирюза",
  motion: "Анимации", motionOn: "вкл", motionOff: "выкл", language: "Язык",
  ctaTalk: "Обсудить концерт", ctaRequest: "Оставить заявку", bandTitle: "Хотите такой вечер в своём городе?", bandText: "Расскажите о городе, дате и площадке. Дальше разговор продолжат организаторы.", waText: "Здравствуйте! Хочу обсудить концерт.", install: "Установить", installHelp: "Чтобы поставить сайт на экран: нажмите «Поделиться» в браузере и выберите «На экран „Домой“».", offline: "Нет сети. Афиша и биографии доступны, заявку можно отправить, когда появится связь.", updateReady: "Вышла новая версия сайта", updateBtn: "Обновить"
};
type Dict = typeof ru;

const en: Dict = {
  metaTitle: "BEST SOUND — Concert Agency",
  metaDescription: "BEST SOUND concert agency: Alessandro Safina, Joe Lynn Turner, Federico Paciotti. 2027 dates, artist biographies, concert videos and booking requests.",
  navUpcoming: "Concerts", navArtists: "Artists", navArchive: "Archive", navGallery: "Photo & video", navVideo: "Video", navAbout: "About", navContacts: "Contacts",
  heroKicker: "Featured artist",
  heroDesc: "A tenor from Siena, equally at home in an opera aria and a pop ballad. On stage he is joined by a grand orchestra.",
  heroUpcoming: "New tour 2027", archive: "Tour archive", watch: "Watch a concert", watchTitle: "Concert in Yerevan", aboutArtist: "About the artist",
  stripe: "Opera, crossover, rock", stripeEnd: "The art of live music",
  upcomingTitle: "Upcoming concerts", upcomingInfo: "Pick a city and ask about tickets: the email with the date writes itself",
  nextDate: "Next date", moreDates: "More dates", ticketsInfo: "Ask about tickets", allDates: "All tour dates",
  artistsTitle: "Artists", artistsInfo: "Open a card for the biography and the recordings to start with",
  archiveTitle: "Concert archive", archiveInfo: "Open a tour to follow its route date by date",
  galleryTitle: "Photo gallery", galleryInfo: "The orchestra, the hall and the soloists up close",
  feature: "Concert agency", brandLine: "BEST SOUND, concert agency", featureTitle: "Our concerts are works of art.",
  featureDesc: "We bring opera and rock musicians beyond the capitals too. Our routes include Pskov, Kostroma, Essentuki and Gelendzhik.",
  source: "Agency website", statYears: "years of experience", statEvents: "successful events", statAudience: "satisfied spectators",
  contactTitle: "Prefer to write yourself?",
  contactText: "Partners, venues and press can use the same addresses.",
  email: "Email", call: "Call", socials: "Social media", metaNote: "* Owned by Meta, which is designated extremist and banned in Russia.", terms: "Terms of use", rights: "All rights reserved", privacy: "Privacy policy", adminLink: "Organiser sign-in",
  modalArchive: "Performance archive", modalBio: "Biography", modalSource: "Sources", modalListen: "Where to start listening", modalRequest: "Request an artist", modalDates: "Dates and cities", close: "Close",
  search: "Search", searchPlaceholder: "Search artists or cities", searchEmpty: "No matching results",
  seeDetails: "View details", skip: "Skip to content", menu: "Menu", prev: "Previous", next: "Next",
  factCountries: "country on the routes|countries on the routes", factTours: "tour|tours", factConcerts: "concert in the archive|concerts in the archive",
  geoTitle: "Geography", geoInfo: "From Vienna in the west to Krasnoyarsk in the east", geoCities: "city|cities",
  videoTitle: "Video", videoInfo: "Four halls, four cities. Turn the sound on", videoIstanbul: "Istanbul", videoAstana: "Astana", videoBaku: "Baku", videoYerevan: "Yerevan", videoPlay: "Play video", soundOn: "Sound on", soundOff: "Turn sound on",
  slidesLabel: "Photo slideshow", photoN: "Photo",
  timelineTitle: "Chronicle", timelineInfo: "What made each season different",
  view: "View", viewTitle: "Appearance", accent: "Accent colour", accentRed: "Red", accentGold: "Gold", accentTeal: "Teal",
  motion: "Animations", motionOn: "on", motionOff: "off", language: "Language",
  ctaTalk: "Discuss a concert", ctaRequest: "Send a request", bandTitle: "Want an evening like this in your city?", bandText: "Tell us the city, the date and the venue. The organisers will take it from there.", waText: "Hello! I would like to discuss a concert.", install: "Install", installHelp: "To put the site on your screen, tap Share in the browser and choose “Add to Home Screen”.", offline: "You are offline. Dates and biographies still open; a request can be sent once you are back online.", updateReady: "A new version of the site is ready", updateBtn: "Update"
};

const it: Dict = {
  metaTitle: "BEST SOUND — Agenzia di concerti",
  metaDescription: "Agenzia di concerti BEST SOUND: Alessandro Safina, Joe Lynn Turner, Federico Paciotti. Date 2027, biografie, video dei concerti e richieste di ingaggio.",
  navUpcoming: "Concerti", navArtists: "Artisti", navArchive: "Archivio", navGallery: "Foto e video", navVideo: "Video", navAbout: "Agenzia", navContacts: "Contatti",
  heroKicker: "Artista in evidenza",
  heroDesc: "Un tenore di Siena, a suo agio nell'aria d'opera come nella ballata pop. Sul palco lo accompagna una grande orchestra.",
  heroUpcoming: "Nuovo tour 2027", archive: "Archivio tournée", watch: "Guarda un concerto", watchTitle: "Concerto a Erevan", aboutArtist: "Scopri l'artista",
  stripe: "Opera, crossover, rock", stripeEnd: "L'arte della musica dal vivo",
  upcomingTitle: "Prossimi concerti", upcomingInfo: "Scegliete una città e chiedete dei biglietti: l'email con la data si compila da sola",
  nextDate: "Prossima data", moreDates: "Altre date", ticketsInfo: "Info sui biglietti", allDates: "Tutte le date",
  artistsTitle: "Artisti", artistsInfo: "Aprite una scheda: dentro trovate la biografia e i brani da cui cominciare",
  archiveTitle: "Archivio concerti", archiveInfo: "Aprite un tour per seguirne il percorso data per data",
  galleryTitle: "Galleria fotografica", galleryInfo: "L'orchestra, la sala e i solisti da vicino",
  feature: "Agenzia di concerti", brandLine: "BEST SOUND, agenzia di concerti", featureTitle: "I nostri concerti sono opere d'arte.",
  featureDesc: "Portiamo musicisti d'opera e rock anche lontano dalle capitali. Nei nostri percorsi ci sono Pskov, Kostroma, Essentuki e Gelendžik.",
  source: "Sito ufficiale dell'agenzia", statYears: "anni di esperienza", statEvents: "eventi di successo", statAudience: "spettatori soddisfatti",
  contactTitle: "Preferite scriverci voi?",
  contactText: "Partner, sale e stampa possono usare gli stessi recapiti.",
  email: "Email", call: "Chiamare", socials: "Social", metaNote: "* Appartiene a Meta, riconosciuta come estremista e vietata in Russia.", terms: "Condizioni d'uso", rights: "Tutti i diritti riservati", privacy: "Informativa privacy", adminLink: "Accesso organizzatori",
  modalArchive: "Archivio esibizioni", modalBio: "Biografia", modalSource: "Fonti", modalListen: "Da dove cominciare l'ascolto", modalRequest: "Richiedi un artista", modalDates: "Date e città", close: "Chiudi",
  search: "Cerca", searchPlaceholder: "Cerca artisti o città", searchEmpty: "Nessun risultato",
  seeDetails: "Dettagli", skip: "Vai al contenuto", menu: "Menu", prev: "Precedente", next: "Successivo",
  factCountries: "Paese nei percorsi|Paesi nei percorsi", factTours: "tournée|tournée", factConcerts: "concerto in archivio|concerti in archivio",
  geoTitle: "Geografia", geoInfo: "Da Vienna a ovest a Krasnojarsk a est", geoCities: "città|città",
  videoTitle: "Video", videoInfo: "Quattro sale, quattro città. Attivate l'audio", videoIstanbul: "Istanbul", videoAstana: "Astana", videoBaku: "Baku", videoYerevan: "Erevan", videoPlay: "Guarda il video", soundOn: "Audio attivo", soundOff: "Attiva audio",
  slidesLabel: "Presentazione di foto", photoN: "Foto",
  timelineTitle: "Cronologia", timelineInfo: "Che cosa ha distinto ogni stagione",
  view: "Aspetto", viewTitle: "Aspetto", accent: "Colore d'accento", accentRed: "Rosso", accentGold: "Oro", accentTeal: "Turchese",
  motion: "Animazioni", motionOn: "on", motionOff: "off", language: "Lingua",
  ctaTalk: "Parliamo di un concerto", ctaRequest: "Invia una richiesta", bandTitle: "Volete una serata così nella vostra città?", bandText: "Diteci città, data e sala. Al resto della conversazione pensano gli organizzatori.", waText: "Buongiorno! Vorrei parlare di un concerto.", install: "Installa", installHelp: "Per avere il sito sulla schermata: toccate Condividi nel browser e scegliete «Aggiungi alla schermata Home».", offline: "Siete offline. Date e biografie restano disponibili; la richiesta si può inviare al ritorno della rete.", updateReady: "È pronta una nuova versione del sito", updateBtn: "Aggiorna"
};

export const ui: Record<Lang, Dict> = { ru, en, it };

/** Picks the right word form: ru "one|few|many", en/it "one|other". */
export function plural(lang: Lang, n: number, forms: string): string {
  const [one = "", few = "", many = ""] = forms.split("|");
  if (lang !== "ru") return n === 1 ? one : few;
  const v = n % 100, k = n % 10;
  return v >= 11 && v <= 14 ? many : k === 1 ? one : k >= 2 && k <= 4 ? few : many;
}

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

export const CONTACT = { email: "BESTJU@YANDEX.RU", whatsapp: "79269115740", phone: "+7 (926) 911-57-40", official: "https://sound-agency.ru/", vk: "https://vk.com/the.best.sound", instagram: "https://www.instagram.com/best.julia/" };

/** Opens a chat by the phone number: the agency's site names Telegram on the same number and gives no user name. */
export const telegram = (): string => `https://t.me/+${CONTACT.whatsapp}`;
export const tel = (): string => `tel:+${CONTACT.whatsapp}`;

export function mailto(subject: string): string {
  return `mailto:${CONTACT.email}?subject=${encodeURIComponent(subject)}`;
}

/** WhatsApp chat with the agency and a first line already typed. */
export function whatsapp(text: string): string {
  return `https://wa.me/${CONTACT.whatsapp}?text=${encodeURIComponent(text)}`;
}
