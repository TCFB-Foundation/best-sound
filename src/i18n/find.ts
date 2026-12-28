import type { Lang } from "./ui";

/** BS-R88: words of the site search. `sections`: id on the page, its name and other words people look for. */
export interface FindWords {
  next: string; cities: string; sections: string; past: string; artists: string; similar: string;
  clear: string; empty: string; help: string; ask: string; found: string; more: string;
  /** Said by a screen reader when the search opens. */
  hint: string;
  places: [id: string, name: string, words: string][];
}

export const findWords: Record<Lang, FindWords> = {
  ru: {
    next: "Ближайшие концерты", cities: "Города, где мы бываем чаще всего", sections: "Разделы сайта", past: "Прошедшие концерты", artists: "Артисты",
    similar: "Точного совпадения нет. Вот похожее:", clear: "Очистить", empty: "Совпадений не найдено",
    help: "Проверьте слово или расскажите нам, кого и куда хотите пригласить.", ask: "Оставить заявку", found: "Найдено:", more: "ещё дат:",
    hint: "Начните печатать или выберите подсказку",
    places: [
      ["upcoming", "Ближайшие концерты", "афиша билеты расписание тур концерты"],
      ["artists", "Артисты", "певцы музыканты солисты исполнители"],
      ["gallery", "Фотогалерея", "фото фотографии снимки галерея"],
      ["video", "Видео", "записи ролики смотреть"],
      ["concerts", "Архив концертов", "архив прошедшие гастроли история"],
      ["about", "Об агентстве", "агентство компания бест саунд best sound"],
      ["contacts", "Контакты", "телефон почта адрес позвонить написать whatsapp telegram ватсап телеграм вк instagram"],
      ["request", "Оставить заявку", "заявка заказать пригласить организовать цена стоимость гонорар"]
    ]
  },
  en: {
    next: "Next concerts", cities: "Cities we visit most often", sections: "Sections", past: "Past concerts", artists: "Artists",
    similar: "No exact match. Similar results:", clear: "Clear", empty: "No matching results",
    help: "Check the word, or tell us whom you would like to invite and where.", ask: "Send a request", found: "Found:", more: "more dates:",
    hint: "Start typing or choose a suggestion",
    places: [
      ["upcoming", "Next concerts", "tickets schedule tour concerts dates"],
      ["artists", "Artists", "singers musicians performers"],
      ["gallery", "Photo gallery", "photos pictures images"],
      ["video", "Video", "videos clips watch recordings"],
      ["concerts", "Concert archive", "archive past history tours"],
      ["about", "About the agency", "agency company best sound"],
      ["contacts", "Contacts", "phone email address call write whatsapp telegram instagram"],
      ["request", "Send a request", "request book booking invite price fee cost"]
    ]
  },
  it: {
    next: "Prossimi concerti", cities: "Le città in cui torniamo più spesso", sections: "Sezioni", past: "Concerti passati", artists: "Artisti",
    similar: "Nessuna corrispondenza esatta. Risultati simili:", clear: "Cancella", empty: "Nessun risultato",
    help: "Controllate la parola o diteci chi volete invitare e dove.", ask: "Invia una richiesta", found: "Trovati:", more: "altre date:",
    hint: "Iniziate a scrivere o scegliete un suggerimento",
    places: [
      ["upcoming", "Prossimi concerti", "biglietti calendario tour concerti date"],
      ["artists", "Artisti", "cantanti musicisti solisti"],
      ["gallery", "Galleria fotografica", "foto immagini"],
      ["video", "Video", "filmati registrazioni guardare"],
      ["concerts", "Archivio concerti", "archivio passati storia"],
      ["about", "L'agenzia", "agenzia azienda best sound"],
      ["contacts", "Contatti", "telefono email indirizzo chiamare scrivere whatsapp telegram instagram"],
      ["request", "Invia una richiesta", "richiesta prenotare invitare prezzo costo compenso"]
    ]
  }
};
