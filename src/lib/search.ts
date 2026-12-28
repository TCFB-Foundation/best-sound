import type { Lang } from "../i18n/ui";
import { CONTACT, ui } from "../i18n/ui";
import { COMPANY } from "./company";

/** BS-R83: other ways people write the name. Only real spellings: engines punish lists of search words. */
const OTHER_NAMES = ["Best Sound", "BestSound", "Бест Саунд", "БестСаунд", COMPANY.name];

/**
 * BS-R83: tells search engines that the site belongs to the agency and which names mean it (schema.org).
 * The phone and the e-mail are left out: the organiser changes them in the cabinet, and this text is made at build time.
 */
export function agencyData(lang: Lang, home: string, page: string, image: string): string {
  const agency = `${home}#agency`;
  return JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization", "@id": agency, name: "BEST SOUND", alternateName: OTHER_NAMES,
        url: home, logo: `${home}assets/pwa/icon-512.png`, image,
        description: ui[lang].metaDescription, sameAs: [CONTACT.official, CONTACT.vk]
      },
      { "@type": "WebSite", "@id": `${home}#website`, name: "BEST SOUND", alternateName: OTHER_NAMES, url: home, publisher: { "@id": agency } },
      { "@type": "WebPage", "@id": page, url: page, name: ui[lang].metaTitle, inLanguage: lang, isPartOf: { "@id": `${home}#website` }, about: { "@id": agency } }
    ]
  }).replace(/</g, "\\u003c");
}
