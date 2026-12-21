import type { Lang } from "./ui";

/** BS-R37, BS-R38: text of the request form. */
export const requestText = {
  ru: {
    eyebrow: "Заявка", title: "Оставить заявку", text: "Расскажите о мероприятии, и агентство свяжется с вами. Можно и по-старому, письмом.",
    name: "Имя", phone: "Телефон", email: "Почта", contactHint: "Нужен телефон или почта",
    artist: "Артист", anyArtist: "Пока не выбрал", city: "Город", date: "Желаемая дата", type: "Тип события",
    types: ["Корпоратив", "Свадьба", "Фестиваль", "Городской праздник", "Частное мероприятие", "Другое"],
    budget: "Бюджет", comment: "Комментарий",
    consent: "Согласен(на) на обработку персональных данных", policy: "Политика обработки данных",
    send: "Отправить заявку", sending: "Отправляю…",
    ok: "Спасибо! Заявка отправлена, агентство свяжется с вами.",
    errName: "Укажите имя", errContact: "Укажите телефон или почту", errEmail: "Проверьте адрес почты", errConsent: "Нужно согласие на обработку данных",
    errLimit: "Слишком много заявок с вашего адреса. Попробуйте позже или напишите на почту.",
    errDown: "Сейчас заявку отправить не удалось. Напишите нам на почту:",
    errCheck: "Не удалось проверить, что вы человек. Попробуйте ещё раз."
  },
  en: {
    eyebrow: "Request", title: "Send a request", text: "Tell us about your event and the agency will get in touch. Email still works too.",
    name: "Name", phone: "Phone", email: "Email", contactHint: "Phone or email is required",
    artist: "Artist", anyArtist: "Not chosen yet", city: "City", date: "Preferred date", type: "Event type",
    types: ["Corporate event", "Wedding", "Festival", "City celebration", "Private event", "Other"],
    budget: "Budget", comment: "Comment",
    consent: "I agree to the processing of my personal data", policy: "Data processing policy",
    send: "Send request", sending: "Sending…",
    ok: "Thank you! Your request has been sent and the agency will contact you.",
    errName: "Please enter your name", errContact: "Please enter a phone or email", errEmail: "Please check the email address", errConsent: "Consent to data processing is required",
    errLimit: "Too many requests from your address. Try again later or send an email.",
    errDown: "We could not send the request right now. Please write to us:",
    errCheck: "We could not confirm you are a human. Please try again."
  },
  it: {
    eyebrow: "Richiesta", title: "Invia una richiesta", text: "Raccontateci l'evento e l'agenzia vi contatterà. Resta valida anche la email.",
    name: "Nome", phone: "Telefono", email: "Email", contactHint: "Servono telefono o email",
    artist: "Artista", anyArtist: "Non ancora scelto", city: "Città", date: "Data desiderata", type: "Tipo di evento",
    types: ["Evento aziendale", "Matrimonio", "Festival", "Festa cittadina", "Evento privato", "Altro"],
    budget: "Budget", comment: "Commento",
    consent: "Acconsento al trattamento dei dati personali", policy: "Informativa sul trattamento dei dati",
    send: "Invia la richiesta", sending: "Invio…",
    ok: "Grazie! La richiesta è stata inviata e l'agenzia vi contatterà.",
    errName: "Inserite il nome", errContact: "Inserite telefono o email", errEmail: "Controllate l'indirizzo email", errConsent: "Serve il consenso al trattamento dei dati",
    errLimit: "Troppe richieste dal vostro indirizzo. Riprovate più tardi o scrivete via email.",
    errDown: "Non è stato possibile inviare la richiesta. Scriveteci all'indirizzo:",
    errCheck: "Non è stato possibile verificare che siete una persona. Riprovate."
  }
} satisfies Record<Lang, Record<string, string | string[]>>;
