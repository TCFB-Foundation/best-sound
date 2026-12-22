/** City names keyed by the English name used in src/content/tours.json: [ru, en, it]. */
export const cityNames: Record<string, readonly [string, string, string]> = {
  Tashkent: ["Ташкент", "Tashkent", "Tashkent"], Bishkek: ["Бишкек", "Bishkek", "Bishkek"], Minsk: ["Минск", "Minsk", "Minsk"],
  Kaliningrad: ["Калининград", "Kaliningrad", "Kaliningrad"], "Saint Petersburg": ["Санкт-Петербург", "Saint Petersburg", "San Pietroburgo"],
  Moscow: ["Москва", "Moscow", "Mosca"], Chelyabinsk: ["Челябинск", "Chelyabinsk", "Čeljabinsk"], Ufa: ["Уфа", "Ufa", "Ufa"],
  Ekaterinburg: ["Екатеринбург", "Ekaterinburg", "Ekaterinburg"], Samara: ["Самара", "Samara", "Samara"], Novosibirsk: ["Новосибирск", "Novosibirsk", "Novosibirsk"],
  Omsk: ["Омск", "Omsk", "Omsk"], Krasnodar: ["Краснодар", "Krasnodar", "Krasnodar"], Essentuki: ["Ессентуки", "Essentuki", "Essentuki"],
  Sochi: ["Сочи", "Sochi", "Soči"], Volgograd: ["Волгоград", "Volgograd", "Volgograd"], Kostroma: ["Кострома", "Kostroma", "Kostroma"],
  Pskov: ["Псков", "Pskov", "Pskov"], "Velikiy Novgorod": ["Великий Новгород", "Velikiy Novgorod", "Velikij Novgorod"],
  Cherepovets: ["Череповец", "Cherepovets", "Cherepovets"], Ivanovo: ["Иваново", "Ivanovo", "Ivanovo"], Vladimir: ["Владимир", "Vladimir", "Vladimir"],
  Kazan: ["Казань", "Kazan", "Kazan"], Perm: ["Пермь", "Perm", "Perm"], Izhevsk: ["Ижевск", "Izhevsk", "Izhevsk"], Tyumen: ["Тюмень", "Tyumen", "Tjumen"],
  Krasnoyarsk: ["Красноярск", "Krasnoyarsk", "Krasnojarsk"], "Nizhny Novgorod": ["Нижний Новгород", "Nizhny Novgorod", "Nižnij Novgorod"],
  Gelendzhik: ["Геленджик", "Gelendzhik", "Gelendžik"], Yerevan: ["Ереван", "Yerevan", "Erevan"], Saratov: ["Саратов", "Saratov", "Saratov"],
  Astana: ["Астана", "Astana", "Astana"], Almaty: ["Алматы", "Almaty", "Almaty"], Baku: ["Баку", "Baku", "Baku"], Tbilisi: ["Тбилиси", "Tbilisi", "Tbilisi"],
  Istanbul: ["Стамбул", "Istanbul", "Istanbul"], Ankara: ["Анкара", "Ankara", "Ankara"], Athens: ["Афины", "Athens", "Atene"], Vienna: ["Вена", "Vienna", "Vienna"],
  Yaroslavl: ["Ярославль", "Yaroslavl", "Jaroslavl'"], Kaluga: ["Калуга", "Kaluga", "Kaluga"], Penza: ["Пенза", "Penza", "Penza"],
  Voronezh: ["Воронеж", "Voronezh", "Voronež"], "Rostov-on-Don": ["Ростов-на-Дону", "Rostov-on-Don", "Rostov sul Don"], Stavropol: ["Ставрополь", "Stavropol", "Stavropol'"]
};

/** BS-R28: the country of a tour city. Every city that is not listed here is in Russia: add foreign cities to both maps. */
const abroad: Record<string, string> = {
  Tashkent: "UZ", Bishkek: "KG", Minsk: "BY", Yerevan: "AM", Astana: "KZ", Almaty: "KZ", Baku: "AZ", Tbilisi: "GE",
  Istanbul: "TR", Ankara: "TR", Athens: "GR", Vienna: "AT"
};
export const countryOf = (city: string): string => abroad[city] ?? "RU";
