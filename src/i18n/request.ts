import type { Lang } from "./ui";

/** BS-R37, BS-R38: text of the request form. */
export const requestText = {
  ru: {
    eyebrow: "Связь с организаторами", title: "Расскажите, какой концерт вы хотите", steps: ["Заполните форму: хватит имени и телефона или почты.", "Организаторы прочитают заявку и напишут или позвонят вам.", "Вместе обсудите артиста, дату и условия."], errOffline: "Нет сети. Всё, что вы ввели, осталось на странице: отправьте заявку, когда появится связь.", text: "Чем точнее дата, город и тип события, тем предметнее будет ответ агентства.",
    name: "Имя", phone: "Телефон", email: "Почта", contactHint: "Нужен телефон или почта",
    artist: "Артист", anyArtist: "Пока не выбрал", city: "Город", date: "Желаемая дата", type: "Тип события", anyType: "Пока не решил",
    types: ["Корпоратив", "Свадьба", "Фестиваль", "Городской праздник", "Частное мероприятие", "Другое"],
    comment: "Комментарий",
    consent: "Согласен(на) на обработку персональных данных", consentText: "текст согласия", policy: "Политика обработки данных",
    send: "Отправить заявку", sending: "Отправляю…",
    ok: "Спасибо! Заявка отправлена, агентство свяжется с вами.",
    errName: "Укажите имя", errContact: "Укажите телефон или почту", errPhone: "Проверьте номер телефона", errEmail: "Проверьте адрес почты", errDate: "Проверьте дату: она уже прошла или слишком далёкая", left: "Осталось знаков:", errConsent: "Нужно согласие на обработку данных",
    errLimit: "Слишком много заявок с вашего адреса. Попробуйте позже или напишите на почту.",
    errDown: "Сейчас заявку отправить не удалось. Напишите нам на почту:",
    errCheck: "Не удалось проверить, что вы человек. Попробуйте ещё раз."
  },
  en: {
    eyebrow: "Talk to the organisers", title: "Tell us what concert you have in mind", steps: ["Fill in the form: a name and a phone or email are enough.", "The organisers read your request and write or call you.", "Together you discuss the artist, the date and the terms."], errOffline: "You are offline. Everything you typed is still on the page: send it once you are back online.", text: "The clearer the date, city and type of event, the more specific our answer.",
    name: "Name", phone: "Phone", email: "Email", contactHint: "Phone or email is required",
    artist: "Artist", anyArtist: "Not chosen yet", city: "City", date: "Preferred date", type: "Event type", anyType: "Not decided yet",
    types: ["Corporate event", "Wedding", "Festival", "City celebration", "Private event", "Other"],
    comment: "Comment",
    consent: "I agree to the processing of my personal data", consentText: "consent text (in Russian)", policy: "Data processing policy (in Russian)",
    send: "Send request", sending: "Sending…",
    ok: "Thank you! Your request has been sent and the agency will contact you.",
    errName: "Please enter your name", errContact: "Please enter a phone or email", errPhone: "Please check the phone number", errEmail: "Please check the email address", errDate: "Please check the date: it is in the past or too far ahead", left: "Characters left:", errConsent: "Consent to data processing is required",
    errLimit: "Too many requests from your address. Try again later or send an email.",
    errDown: "We could not send the request right now. Please write to us:",
    errCheck: "We could not confirm you are a human. Please try again."
  },
  it: {
    eyebrow: "Parlate con gli organizzatori", title: "Raccontateci il concerto che desiderate", steps: ["Compilate il modulo: bastano il nome e un telefono o un'email.", "Gli organizzatori leggono la richiesta e vi scrivono o vi chiamano.", "Insieme parlate dell'artista, della data e delle condizioni."], errOffline: "Siete offline. Quello che avete scritto resta nella pagina: inviatelo quando torna la rete.", text: "Più precisi sono data, città e tipo di evento, più concreta sarà la risposta.",
    name: "Nome", phone: "Telefono", email: "Email", contactHint: "Servono telefono o email",
    artist: "Artista", anyArtist: "Non ancora scelto", city: "Città", date: "Data desiderata", type: "Tipo di evento", anyType: "Non ancora deciso",
    types: ["Evento aziendale", "Matrimonio", "Festival", "Festa cittadina", "Evento privato", "Altro"],
    comment: "Commento",
    consent: "Acconsento al trattamento dei dati personali", consentText: "testo del consenso (in russo)", policy: "Informativa sul trattamento dei dati (in russo)",
    send: "Invia la richiesta", sending: "Invio…",
    ok: "Grazie! La richiesta è stata inviata e l'agenzia vi contatterà.",
    errName: "Inserite il nome", errContact: "Inserite telefono o email", errPhone: "Controllate il numero di telefono", errEmail: "Controllate l'indirizzo email", errDate: "Controllate la data: è passata o troppo lontana", left: "Caratteri rimasti:", errConsent: "Serve il consenso al trattamento dei dati",
    errLimit: "Troppe richieste dal vostro indirizzo. Riprovate più tardi o scrivete via email.",
    errDown: "Non è stato possibile inviare la richiesta. Scriveteci all'indirizzo:",
    errCheck: "Non è stato possibile verificare che siete una persona. Riprovate."
  }
} satisfies Record<Lang, Record<string, string | string[]>>;
