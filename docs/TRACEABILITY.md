# Матрица трассируемости · BEST SOUND

| Поле | Значение |
|---|---|
| Ссылка | BS-MT-ver1.0.0 |
| Версия | 1.0.0 |
| Дата | 17/12/2026 |
| Подготовил | Denis7Kom (DK) |

| Требование | Сценарий | Use case | Тест-кейс | Код |
|---|---|---|---|---|
| BS-R01 | SC-BS-03 | UC-BS-06 | TC-BS-10 | `src/pages/*.astro`, `src/i18n/` |
| BS-R02 | SC-BS-02, SC-BS-07 | UC-BS-03 | TC-BS-07, TC-BS-08 | `src/components/ArtistCard.astro`, `src/scripts/dialog.ts` |
| BS-R03 | SC-BS-02 | UC-BS-02 | TC-BS-05 | `src/components/TourCard.astro`, `src/content/tours/` |
| BS-R04 | SC-BS-01, SC-BS-04 | UC-BS-01 | TC-BS-01…04 | `src/components/Upcoming.astro`, `src/scripts/upcoming.ts` |
| BS-R05 | SC-BS-02 | UC-BS-02 | TC-BS-05, TC-BS-06 | `src/scripts/search.ts` |
| BS-R06 | SC-BS-01, SC-BS-02 | UC-BS-04 | TC-BS-04, TC-BS-09 | `src/components/Contacts.astro` |
| BS-R07 | — | UC-BS-03 | TC-BS-13 | `src/components/Gallery.astro` |
| BS-R08 | SC-BS-05 | UC-BS-05 | TC-BS-13 | `astro:assets` `<Picture>`, `src/assets/photos/` |
| BS-R09 | SC-BS-05 | UC-BS-05 | сборка в CI | `src/content.config.ts` |
| BS-R10 | SC-BS-06 | UC-BS-07 | TC-BS-11 | `src/scripts/motion.ts` |
| BS-NF01 | — | — | TC-BS-13 | `src/scripts/stage-light.ts` (динамический импорт) |
| BS-NF02 | SC-BS-07 | UC-BS-03 | TC-BS-07, TC-BS-14 | `src/styles/global.css` |
| BS-NF03 | SC-BS-06 | UC-BS-07 | TC-BS-11, TC-BS-12 | `src/scripts/motion.ts`, `src/scripts/stage-light.ts` |
| BS-NF04 | SC-BS-05 | UC-BS-05 | CI | `.github/workflows/deploy.yml` |
| BS-NF05 | — | — | TC-BS-13 | статическая сборка Astro |
