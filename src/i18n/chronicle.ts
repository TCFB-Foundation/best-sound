import type { Lang } from "./ui";

/** BS-R47: one line per year about what made it different. Checked against src/content/tours.json. */
export const chronicle: Record<number, Record<Lang, string>> = {
  2027: {
    ru: "После Калининграда, Петербурга и Москвы маршрут уходит на юг: Дон, Волга, Кавказские Минеральные Воды и Чёрное море.",
    en: "After Kaliningrad, Saint Petersburg and Moscow the route turns south: the Don, the Volga, the Caucasian spa towns and the Black Sea.",
    it: "Dopo Kaliningrad, San Pietroburgo e Mosca il percorso scende a sud: il Don, il Volga, le città termali del Caucaso e il Mar Nero."
  },
  2026: {
    ru: "Год начался в Ташкенте и Бишкеке, а закончился в Поволжье и Центральной России.",
    en: "The year opened in Tashkent and Bishkek and closed in the Volga region and central Russia.",
    it: "L'anno si è aperto a Tashkent e Bishkek e si è chiuso nella regione del Volga e nella Russia centrale."
  },
  2025: {
    ru: "Весной путь от Минска до Красноярска, осенью старинные города: Псков, Великий Новгород, Кострома, Владимир.",
    en: "From Minsk to Krasnoyarsk in spring, historic towns in autumn: Pskov, Velikiy Novgorod, Kostroma, Vladimir.",
    it: "In primavera da Minsk a Krasnojarsk, in autunno i centri storici: Pskov, Velikij Novgorod, Kostroma, Vladimir."
  },
  2024: {
    ru: "Единственный год, когда в афише были все три артиста: оперный тенор, рок-вокалист и тенор с гитарой.",
    en: "The only year with all three artists on the bill: an opera tenor, a rock vocalist and a tenor with a guitar.",
    it: "L'unico anno con tutti e tre gli artisti in cartellone: un tenore d'opera, una voce rock e un tenore con la chitarra."
  },
  2023: {
    ru: "Самый международный год: один тур начался в Казани, прошёл через Ташкент, Баку и Афины и закончился в Вене.",
    en: "The most international year: a single tour set out from Kazan, passed through Tashkent, Baku and Athens and ended in Vienna.",
    it: "L'anno più internazionale: un solo tour è partito da Kazan, ha toccato Tashkent, Baku e Atene e si è chiuso a Vienna."
  }
};
