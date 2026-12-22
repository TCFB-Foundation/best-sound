/**
 * BS-R78: who is responsible for the site and the data. The legal pages show only the lines that are filled in.
 * The tax number, the registry number and the address come from the company itself; never guess them.
 */
export const COMPANY = {
  fullName: "Общество с ограниченной ответственностью «Best Sound»",
  name: "ООО «Best Sound»",
  inn: "",
  ogrn: "",
  address: "",
  /** Who answers for personal data (152-ФЗ, ст. 22.1). */
  responsible: ""
};
export const companyRows = (): [string, string][] => ([
  ["Полное наименование", COMPANY.fullName], ["Сокращённое наименование", COMPANY.name], ["ИНН", COMPANY.inn], ["ОГРН", COMPANY.ogrn], ["Адрес", COMPANY.address], ["Ответственный за персональные данные", COMPANY.responsible]
] as [string, string][]).filter(([, v]) => v);

/** Changes together with the text of consent.html and is saved with every request. */
export const CONSENT_VERSION = "2026-12-23";
export const EDITION = "23 декабря 2026 года";
