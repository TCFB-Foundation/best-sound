# BEST SOUND — Concert Agency

Сайт концертного агентства BEST SOUND: первый экран с артистом, блок ближайших концертов, артисты, архив гастролей с поиском, фотогалерея и контакты. Языки: RU (основной), EN, IT.

Живой сайт: https://tcfb-foundation.github.io/best-sound/

## Документация (первична, код следует за ней)

| Документ | Что внутри |
|---|---|
| [docs/RAD.md](docs/RAD.md) | Требования BS-R / BS-NF, сценарии SC-BS, use case UC-BS |
| [docs/test/TCS.md](docs/test/TCS.md) | Тест-кейсы TC-BS-01…14 |
| [docs/TRACEABILITY.md](docs/TRACEABILITY.md) | Требование → сценарий → use case → тест → код |
| [docs/DECISIONS.md](docs/DECISIONS.md) | Технические решения BS-D |
| [IMPROVEMENTS.md](IMPROVEMENTS.md) | Список улучшений и их статус |
| [CONTENT_REQUEST.md](CONTENT_REQUEST.md) | Что нужно получить от агентства |

Порядок работы: сначала сценарий, по нему use case, по нему тест-кейс, затем код.

## Технологии

- **Astro 7 + TypeScript (strict)**: страницы собираются в статический HTML, тексты видны без JavaScript.
- **Content collections**: артисты и туры в `src/content/*.json`, схема в `src/content.config.ts`. Ошибка в данных (несуществующая дата, неизвестный город) останавливает сборку.
- **Изображения**: оригиналы в `src/assets/photos/` (JPEG). При сборке `astro:assets` + sharp создают AVIF и WebP нескольких ширин; браузер выбирает формат и размер сам. Для телефона отдельный вертикальный кадр первого экрана.
- **GSAP + ScrollTrigger**: появление секций, заголовок первого экрана, счётчики.
- **Three.js + GLSL**: свет сцены на первом экране (`src/scripts/stage-light.ts`). Загружается отдельным модулем только на экранах от 900 px с WebGL; останавливается, когда первый экран не виден.
- **PWA**: манифест на каждом языке (`src/pages/[manifest].webmanifest.ts`), service worker `pwa/sw.js`; список файлов для работы без сети подставляет `pwa/integration.mjs` при сборке. Установка, сообщения и обновление: `src/scripts/pwa.ts`.
- **Анимации выключаются** системной настройкой «уменьшить движение» или переключателем «Анимации» в подвале (выбор запоминается).
- **Inter** из `public/assets/fonts/` (OFL), без сторонних запросов.

## Разработка

Нужен Node.js 22.12+.

```bash
npm ci
npm run dev        # http://localhost:4321/best-sound/
npm run build      # проверка типов + сборка в dist/
npm test           # сборка + Playwright (80 проверок: 3 языка × десктоп/телефон)
```

Перед первым запуском тестов локально: `npx playwright install chromium`.

## Как обновить афишу или артистов (UC-BS-05)

1. Тур: добавить объект в `src/content/tours.json` (`id`, `artist`, `year`, `title` на трёх языках, `dates` с `YYYY-MM-DD` и городом). Новый город сначала добавить в `src/i18n/cities.ts`.
1a. Фото тура: положить файл в `src/assets/photos/` и указать его имя в поле `photo` тура (`src/content/tours.json`). Один файл нельзя использовать в двух карточках, сборка упадёт. Без `photo` карточка рисует генеративную обложку по id тура.
2. Артист: объект в `src/content/artists.json`, фото в `src/assets/photos/`, связь id → фото в `src/lib/site.ts`.
3. Открыть PR. CI проверит данные, соберёт сайт и прогонит тесты. После слияния сайт опубликуется.

Тур с датами в будущем показывается в «Ближайших концертах». Прошедшие даты скрываются у посетителя сразу, а в архив тур переходит при следующей сборке (CI пересобирает сайт каждый понедельник).

## Публикация

GitHub Actions (`.github/workflows/deploy.yml`): `npm ci` → `npm run build` → Playwright → деплой `dist/` на GitHub Pages. В **Settings → Pages → Build and deployment → Source** должно быть выбрано **GitHub Actions**.

## Фотографии

Взяты с официального сайта [sound-agency.ru](https://sound-agency.ru/) по решению владельца проекта (BS-D01). Перед коммерческой передачей нужно подтвердить у агентства права и авторов.

| Файл в `src/assets/photos/` | Где используется | Исходник на sound-agency.ru |
| --- | --- | --- |
| `hero-safina-piano.jpg`, `hero-safina-piano-mobile.jpg` | Первый экран (десктоп / телефон) | `/img/39771648.jpg` |
| `safina-card.jpg` | Карточка Safina | `/img/55157365.jpg` |
| `turner-card.jpg` | Карточка Joe Lynn Turner | `/img/37115371.jpg` |
| `paciotti-card.jpg` | Карточка Federico Paciotti | `/img/42207158.jpg` |
| `turner-stage.jpg` | Галерея | `/img/37115471.jpg` |
| `safina-orchestra.jpg` | Галерея | `/img/37115308.jpg` |
| `safina-flowers.jpg` | Галерея | `/img/37115350.jpg` |
| `safina-bow.jpg` | Блок «Об агентстве» | `/img/37115315.jpg` |
| `tour-safina27.jpg` | Ближайший тур 2027 (и окно тура) | `/img/55157403.jpg` |
| `tour-safina26autumn.jpg` | Тур Safina, осень 2026 | `/img/48522005.jpg` |
| `tour-safina26.jpg` | Тур Safina 2026 | `/img/49468101.jpg` |
| `tour-safina25.jpg` | Тур Safina 2025 | `/img/48521999.jpg` |
| `tour-safina25spring.jpg` | Тур Safina, весна 2025 | `/img/48522015.jpg` |
| `tour-safina24.jpg` | Тур Safina 2024 | `/img/47520163.jpg` |
| `tour-safina23.jpg` | Тур Safina 2023 | `/img/48522009.jpg` |
| `tour-turner24.jpg` | Тур Joe Lynn Turner 2024 | `/img/39771829.jpg` |
| `tour-turner23.jpg` | Тур Joe Lynn Turner 2023 | `/img/37115476.jpg` |
| `gallery-safina-open-air.jpg`, `-portrait`, `-band`, `-star`, `-microphone` | Галерея | `/img/55157407`, `43156727`, `49468107`, `37115300`, `55157405` |

## Структура

```text
docs/                 RAD, TCS, трассировка, решения
public/               favicon, og-preview, шрифты, robots.txt, sitemap.xml
src/
  content/            artists.json, tours.json (данные)
  content.config.ts   схема данных
  i18n/               тексты интерфейса RU/EN/IT, названия городов
  lib/site.ts         загрузка данных, фото, деление на ближайшие и архив
  components/         Header, Hero, Upcoming, ArtistCard, TourCard, Gallery, About, Contacts, Footer, DetailsDialog
  layouts/Layout.astro
  pages/              index, lang-en, lang-it, privacy (адреса как раньше: /lang-en.html и т. д.)
  scripts/            main.ts (меню, поиск, окна), upcoming.ts, motion.ts (GSAP), stage-light.ts (Three.js/GLSL)
  styles/global.css
tests/                smoke.spec.ts (TC-BS-01…14), serve.mjs
```

## Права и безопасность

`LICENSE`: **All rights reserved**. Уязвимости — по `SECURITY.md`. Сторонние материалы (фото, шрифт Inter по OFL) принадлежат их авторам.

У тура Federico Paciotti 2024 своего фото нет (на официальном сайте других снимков артиста нет): карточка рисует генеративную обложку.
