# Матрица трассируемости · BEST SOUND

| Поле | Значение |
|---|---|
| Ссылка | BS-MT-ver1.10.0 |
| Версия | 1.10.0 |
| Дата | 21/12/2026 |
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
| BS-R11 | SC-BS-08 | UC-BS-08 | TC-BS-15, TC-BS-16 | `src/lib/site.ts`, `src/content.config.ts`, `src/components/TourCard.astro` |
| BS-R12 | SC-BS-09 | UC-BS-10 | TC-BS-20, TC-BS-25 | `src/components/Geography.astro`, `Timeline.astro`, `Home.astro` |
| BS-R13 | SC-BS-10 | UC-BS-09 | TC-BS-17, TC-BS-18 | `src/components/Footer.astro`, `src/scripts/settings.ts` |
| BS-R14 | SC-BS-10 | UC-BS-09 | TC-BS-18 | `src/scripts/settings.ts` |
| BS-R15 | SC-BS-11 | UC-BS-11 | TC-BS-21, TC-BS-22 | `src/scripts/main.ts`, `src/styles/global.css` |
| BS-R16 | SC-BS-08 | UC-BS-08 | TC-BS-24, TC-BS-26 | `src/styles/global.css` |
| BS-R17 | SC-BS-08 | UC-BS-08 | TC-BS-23, TC-BS-26 | `src/scripts/generative.ts` |
| BS-R18 | SC-BS-08 | UC-BS-08 | TC-BS-13 | `src/styles/global.css`, `src/layouts/Layout.astro` |
| BS-R19 | SC-BS-08, SC-BS-09 | UC-BS-08 | TC-BS-19, TC-BS-20 | `src/styles/global.css` |
| BS-R20 | SC-BS-08 | UC-BS-08 | TC-BS-19, TC-BS-26 | `src/scripts/main.ts`, `src/styles/global.css` |
| BS-NF06 | SC-BS-12 | UC-BS-11 | TC-BS-22, TC-BS-26 | `@supports`-блоки в `src/styles/global.css` |
| BS-NF07 | — | — | TC-BS-23, TC-BS-26 | `src/scripts/generative.ts`, `src/scripts/stage-light.ts` |
| BS-R21 | SC-BS-13 | UC-BS-12 | TC-BS-27, TC-BS-28, TC-BS-29, TC-BS-40 | `src/components/Hero.astro`, `src/scripts/slideshow.ts`, `src/styles/v22.css` |
| BS-R22 | SC-BS-13 | UC-BS-12 | TC-BS-28, TC-BS-29, TC-BS-30 | `src/components/ArtistCard.astro`, `src/scripts/slideshow.ts` |
| BS-R23 | SC-BS-14 | UC-BS-13 | TC-BS-31 | `src/components/Videos.astro`, `src/scripts/videos.ts`, `public/assets/video/` |
| BS-R24 | SC-BS-15 | — | TC-BS-32 | `src/i18n/ui.ts`, `src/pages/privacy.astro`, `src/components/About.astro`, `Footer.astro`, `Geography.astro` |
| BS-R25 | SC-BS-13 | UC-BS-12 | TC-BS-33 | `src/lib/photos.ts`, `src/lib/site.ts` |
| BS-NF08 | SC-BS-15 | — | TC-BS-34 | `src/styles/v22.css`, все компоненты |
| BS-R26 | SC-BS-15 | — | TC-BS-39 | `src/lib/site.ts`, `src/scripts/main.ts`, компоненты с фото |
| BS-R27 | SC-BS-08 | UC-BS-08 | TC-BS-36 | `src/content/tours.json`, `src/assets/photos/tour-paciotti24.jpg` |
| BS-R28 | SC-BS-09 | UC-BS-10 | TC-BS-37 | `src/components/About.astro`, `src/styles/v22.css` |
| BS-R29 | SC-BS-15 | UC-BS-03 | TC-BS-38 | `src/styles/v22.css` |
| BS-R30 | SC-BS-15 | — | TC-BS-35 | `src/styles/v22.css` |
| BS-R31 | SC-BS-14 | UC-BS-13 | TC-BS-41, TC-BS-42 | `src/scripts/videos.ts`, `src/components/Videos.astro`, `src/styles/v22.css` |
| BS-R32 | — | — | TC-BS-43 | `src/layouts/Layout.astro`, `public/assets/og-preview.jpg` |
| BS-NF09 | SC-BS-16 | UC-BS-14 | TC-BS-44, TC-BS-45, TC-BS-46 | `src/styles/mobile.css`, `src/layouts/Layout.astro` |
| BS-R33 | SC-BS-17 | UC-BS-03 | TC-BS-47 | `src/styles/v23.css`, `src/scripts/main.ts` |
| BS-R34 | SC-BS-18 | UC-BS-15 | TC-BS-48, TC-BS-49 | `src/content/artists.json`, `src/scripts/main.ts`, `src/components/DetailsDialog.astro` |
| BS-R35 | SC-BS-19 | — | TC-BS-50 | `src/components/Footer.astro`, `src/scripts/motion.ts`, `src/styles/v23.css` |
| BS-R36 | SC-BS-19 | UC-BS-16 | TC-BS-51 | `src/components/Header.astro`, `src/i18n/ui.ts`, `src/styles/v23.css` |
| BS-R37 | SC-BS-20 | UC-BS-17 | TC-BS-52, TC-BS-53, TC-BS-129 | `src/components/RequestForm.astro`, `src/scripts/request.ts`, `src/i18n/request.ts`, `supabase/migrations/` |
| BS-R38 | SC-BS-20 | UC-BS-17 | TC-BS-54, TC-BS-55 | `supabase/migrations/20261221_001_requests.sql`, `supabase/tests/requests_rls.sql` |
| BS-R39 | SC-BS-20 | UC-BS-17 | TC-BS-56 | ловушка и лимит 5/час: `request.ts`, триггер `requests_guard`; Turnstile: `supabase/functions/verify-request/`, `RequestForm.astro` (BS-D27) |
| BS-R40 | SC-BS-21 | UC-BS-18 | TC-BS-57, TC-BS-64, TC-BS-65, TC-BS-66 | `src/pages/admin.astro`, `src/scripts/admin.ts`, `src/styles/admin.css`, `src/components/Footer.astro`, `supabase/migrations/20261221_002_admin.sql`, `supabase/tests/admin_rls.sql` | |
| BS-R41 | SC-BS-22, SC-BS-38 | UC-BS-19 | TC-BS-58, TC-BS-93, TC-BS-94, TC-BS-105, TC-BS-110, TC-BS-111 | `src/scripts/admin-tours.ts`, `src/scripts/live-tours.ts`, `src/lib/tours-view.ts`, `supabase/migrations/20261222_006_tours.sql`, `supabase/migrations/20261222_010_tour_photos.sql` |
| BS-R42 | SC-BS-23 | UC-BS-20 | TC-BS-59, TC-BS-95, TC-BS-96 | `src/scripts/admin-artists.ts`, `src/scripts/live-artists.ts`, `src/lib/artists-view.ts`, `supabase/migrations/20261222_007_artists.sql` |
| BS-R43 | SC-BS-58 | UC-BS-21 | TC-BS-60, TC-BS-145 | `supabase/functions/verify-request/index.ts` |
| BS-R44 | SC-BS-20, SC-BS-21 | — | TC-BS-61 | этап 5: GitHub Actions по расписанию (код ещё не написан) |
| BS-R45 | SC-BS-24 | UC-BS-22 | TC-BS-64, TC-BS-67, TC-BS-68, TC-BS-119 | `src/scripts/admin.ts`, `src/pages/admin.astro`, `supabase/migrations/20261221_003_admin_delete.sql` |
| BS-R46 | SC-BS-25 | UC-BS-23 | TC-BS-69 | `src/pages/privacy.astro` |
| BS-R47 | SC-BS-26 | UC-BS-15 | TC-BS-70 | `src/i18n/ui.ts`, `src/i18n/chronicle.ts`, `src/content/artists.json`, `src/components/Timeline.astro` |
| BS-R48 | SC-BS-27 | UC-BS-24 | TC-BS-71, TC-BS-72 | `src/components/Hero.astro`, `Header.astro`, `CtaBar.astro`, `CtaBand.astro`, `src/scripts/cta.ts` |
| BS-R49 | SC-BS-27 | UC-BS-24 | TC-BS-73 | `src/components/RequestForm.astro`, `Contacts.astro`, `Home.astro` |
| BS-R50 | SC-BS-28 | UC-BS-25 | TC-BS-74, TC-BS-75 | `src/pages/[manifest].webmanifest.ts`, `public/assets/pwa/`, `src/scripts/pwa.ts` |
| BS-R51 | SC-BS-28 | UC-BS-25 | TC-BS-76 | `pwa/sw.js`, `pwa/integration.mjs`, `src/scripts/request.ts` |
| BS-R52 | SC-BS-28 | UC-BS-25 | TC-BS-77 | `pwa/sw.js`, `src/scripts/pwa.ts` |
| BS-R53 | SC-BS-01 | UC-BS-01 | TC-BS-78 | `src/components/Hero.astro`, `src/styles/v23.css` |
| BS-R54 | SC-BS-29 | UC-BS-18, UC-BS-22 | TC-BS-79 | `src/scripts/admin.ts`, `src/styles/admin.css` |
| BS-R55 | SC-BS-06 | UC-BS-07 | TC-BS-80, TC-BS-81 | `src/scripts/stage-light.ts`, `src/lib/site.ts` |
| BS-R56 | SC-BS-20 | UC-BS-17 | TC-BS-82, TC-BS-83 | `supabase/functions/verify-request/`, `src/scripts/request.ts` |
| BS-R57 | SC-BS-30 | UC-BS-26 | TC-BS-84 | `src/components/ConcertDialog.astro`, `src/scripts/concert.ts` |
| BS-R58 | SC-BS-20 | UC-BS-17 | TC-BS-85 | `src/styles/v23.css`, `src/components/RequestForm.astro` |
| BS-R59 | SC-BS-31 | UC-BS-27 | TC-BS-86, TC-BS-87 | `src/pages/admin.astro`, `src/scripts/admin.ts`, `supabase/migrations/20261222_004_admin_password.sql` |
| BS-R60 | SC-BS-32 | UC-BS-28 | TC-BS-88 | `src/pages/admin.astro`, `src/scripts/admin.ts` |
| BS-R61 | SC-BS-33 | UC-BS-29 | TC-BS-89, TC-BS-90, TC-BS-119 | `src/scripts/admin-people.ts`, `src/pages/admin.astro`, `supabase/migrations/20261222_005_admin_people.sql` |
| BS-R62 | SC-BS-32 | UC-BS-28 | TC-BS-91, TC-BS-92 | `supabase/templates/admin-link.html`, `public/assets/mail/envelope.jpg` |
| BS-R63 | SC-BS-34, SC-BS-35 | UC-BS-30 | TC-BS-97, TC-BS-98, TC-BS-99, TC-BS-109 | `src/lib/content-schema.ts`, `src/scripts/admin-site.ts`, `src/scripts/live-content.ts`, `supabase/migrations/20261222_008_site_content.sql` |
| BS-R64 | SC-BS-34 | UC-BS-31 | TC-BS-100 | `src/scripts/admin-preview.ts`, `src/scripts/edit-mode.ts`, `src/styles/admin.css` |
| BS-R65 | SC-BS-36 | UC-BS-32 | TC-BS-101, TC-BS-102, TC-BS-103, TC-BS-107 | `src/scripts/admin-artists.ts`, `src/scripts/live-artists.ts`, `supabase/migrations/20261222_009_new_artists.sql` |
| BS-R66 | SC-BS-37 | UC-BS-30, UC-BS-31 | TC-BS-104 | `src/pages/admin.astro` |
| BS-R67 | — | — | TC-BS-106 | `src/components/Footer.astro`, `src/styles/v21.css` |
| BS-R68 | SC-BS-39 | UC-BS-27 | TC-BS-108 | `src/scripts/admin.ts` |
| BS-R69 | SC-BS-40 | UC-BS-33 | TC-BS-112, TC-BS-113 | `src/pages/admin.astro`, `src/scripts/admin.ts`, `src/styles/cabinet.css` |
| BS-R70 | SC-BS-40 | UC-BS-33 | TC-BS-112 | `src/pages/admin.astro`, `src/scripts/admin-site.ts`, `scripts/cabinet-shots.mjs` |
| BS-R71 | SC-BS-40 | UC-BS-18, UC-BS-22 | TC-BS-114 | `src/scripts/admin.ts` |
| BS-R72 | SC-BS-41 | UC-BS-34 | TC-BS-115, TC-BS-120 | `src/scripts/admin-tours.ts` |
| BS-R73 | SC-BS-40 | UC-BS-33 | TC-BS-116 | `src/styles/global.css`, `src/styles/cabinet.css` |
| BS-R74 | SC-BS-42 | UC-BS-35 | TC-BS-117, TC-BS-118 | `src/scripts/admin-autosave.ts`, `src/scripts/admin.ts` |
| BS-R75 | SC-BS-43 | UC-BS-29 | TC-BS-119 | `src/pages/admin.astro`, `src/styles/cabinet.css`, `src/scripts/admin-people.ts` |
| BS-R76 | SC-BS-44 | UC-BS-28, UC-BS-29 | TC-BS-121, TC-BS-122 | `src/scripts/admin-people.ts`, `src/scripts/admin.ts`, `supabase/migrations/20261222_011_access_letter.sql` |
| BS-R77 | SC-BS-45 | UC-BS-17 | TC-BS-55, TC-BS-82, TC-BS-123 | `supabase/functions/verify-request/index.ts`, `supabase/migrations/20261222_012_requests_only_checked.sql` |
| BS-R78 | SC-BS-46 | UC-BS-23, UC-BS-36 | TC-BS-54, TC-BS-69, TC-BS-126 | `src/lib/company.ts`, `src/pages/privacy.astro`, `src/pages/consent.astro`, `src/pages/terms.astro` |
| BS-R79 | SC-BS-47 | UC-BS-24 | TC-BS-127 | `src/components/Contacts.astro`, `src/i18n/ui.ts`, `src/scripts/live-content.ts` |
| BS-R80 | — | — | TC-BS-124, TC-BS-125 | `scripts/csp.mjs`, `src/scripts/admin.ts` |
| BS-R81 | SC-BS-48 | UC-BS-37 | TC-BS-128 | `src/lib/laws.ts`, `src/components/Laws.astro`, `src/pages/privacy.astro`, `src/pages/consent.astro`, `src/pages/terms.astro` |
| BS-R82 | SC-BS-49 | UC-BS-24 | TC-BS-130 | `src/components/Header.astro` |
| BS-R83 | SC-BS-50 | UC-BS-38 | TC-BS-131, TC-BS-133 | `src/lib/search.ts`, `src/layouts/Layout.astro`, `src/i18n/ui.ts`, `src/components/Footer.astro` |
| BS-R84 | SC-BS-50 | UC-BS-38 | TC-BS-132, TC-BS-133 | `scripts/indexnow.mjs`, `.github/workflows/`, `public/sitemap.xml` |
| BS-R85 | SC-BS-50 | UC-BS-38 | TC-BS-131, TC-BS-133 | `src/lib/search.ts`, `src/layouts/Layout.astro` |
| BS-R86 | SC-BS-51 | UC-BS-03, UC-BS-17 | TC-BS-134 | `src/styles/v21.css`, `src/styles/v23.css`, `src/styles/global.css`, `scripts/app-shots.mjs`, `scripts/cabinet-shots.mjs` |
| BS-R87 | SC-BS-52 | UC-BS-39 | TC-BS-135, TC-BS-136 | `src/scripts/human.ts`, `src/scripts/admin.ts`, `src/pages/admin.astro` |
| BS-R88 | SC-BS-53 | UC-BS-40 | TC-BS-137, TC-BS-138 | `src/lib/find.ts`, `src/scripts/search.ts`, `src/i18n/find.ts`, `src/components/Header.astro` |
| BS-R89 | SC-BS-54 | UC-BS-29 | TC-BS-139 | `src/scripts/admin-people.ts`, `src/pages/admin.astro`, `src/styles/cabinet.css` |
| BS-R90 | SC-BS-55 | UC-BS-03 | TC-BS-140 | `src/styles/v21.css` |
| BS-R91 | SC-BS-56 | UC-BS-17 | TC-BS-141 | `src/components/RequestForm.astro`, `src/scripts/request.ts`, `src/i18n/request.ts` |
| BS-R92 | SC-BS-57 | UC-BS-17 | TC-BS-142 | `src/styles/v21.css`, `src/styles/v23.css`, `src/styles/global.css`, `src/scripts/videos.ts` |
| BS-R93 | SC-BS-58 | UC-BS-21 | TC-BS-60, TC-BS-143, TC-BS-144, TC-BS-145 | `supabase/functions/verify-request/letter.ts`, `public/assets/mail/request.jpg`, `scripts/mail-picture.mjs`, `src/scripts/admin.ts` |
| BS-R94 | SC-BS-59 | UC-BS-41 | TC-BS-146, TC-BS-147 | `supabase/functions/verify-request/index.ts`, `supabase/migrations/20261228_013_mail_key_check.sql` |
| BS-R95 | SC-BS-60 | UC-BS-42 | TC-BS-149 | `src/layouts/Layout.astro` |
| BS-R96 | — | — | TC-BS-150 | `src/components/Brand.astro`, `src/components/ArtistCard.astro`, `src/components/Hero.astro`, `src/components/CtaBar.astro`, `src/lib/tours-view.ts` |
| BS-R97 | SC-BS-62 | UC-BS-13 | TC-BS-152 | `src/styles/v23.css` |
| BS-R98 | — | UC-BS-01 | TC-BS-153 | `src/styles/global.css` |
| BS-R99 | SC-BS-63 | UC-BS-01 | TC-BS-154 | `src/i18n/cities.ts`, `src/i18n/chronicle.ts`, `src/content/artists.json`, `src/components/Footer.astro`, `src/components/RequestForm.astro`, `src/layouts/Layout.astro` |
| BS-NF10 | SC-BS-20, SC-BS-21 | — | TC-BS-55, TC-BS-62 | все этапы |
| BS-NF11 | SC-BS-20 | UC-BS-17 | TC-BS-63 | `src/scripts/request.ts` (сообщение и почта агентства), данные сайта из JSON при сборке |
