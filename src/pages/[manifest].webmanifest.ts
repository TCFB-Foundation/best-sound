import type { APIRoute, GetStaticPaths } from "astro";
import { languages, pathOf, ui, type Lang } from "../i18n/ui";

/** BS-R50: one web app manifest per language: manifest-ru.webmanifest and so on. */
export const getStaticPaths: GetStaticPaths = () => languages.map(lang => ({ params: { manifest: `manifest-${lang}` }, props: { lang } }));

export const GET: APIRoute<{ lang: Lang }> = ({ props: { lang } }) => {
  const t = ui[lang];
  const base = import.meta.env.BASE_URL.replace(/\/?$/, "/");
  const start = base + pathOf[lang];
  const file = (name: string) => `${base}assets/pwa/${name}`;
  const icon = { src: file("icon-192.png"), sizes: "192x192", type: "image/png" };
  return new Response(JSON.stringify({
    id: base,
    name: t.metaTitle,
    short_name: "BEST SOUND",
    description: t.metaDescription,
    lang,
    start_url: start,
    scope: base,
    display: "standalone",
    background_color: "#090a0c",
    theme_color: "#090a0c",
    categories: ["music", "entertainment"],
    icons: [
      icon,
      { src: file("icon-512.png"), sizes: "512x512", type: "image/png" },
      { src: file("icon-maskable-512.png"), sizes: "512x512", type: "image/png", purpose: "maskable" }
    ],
    shortcuts: [
      { name: t.ctaRequest, url: `${start}#request`, icons: [icon] },
      { name: t.upcomingTitle, url: `${start}#upcoming`, icons: [icon] }
    ],
    screenshots: [
      { src: file("screen-wide.jpg"), sizes: "1440x900", type: "image/jpeg", form_factor: "wide", label: "BEST SOUND" },
      { src: file("screen-phone.jpg"), sizes: "780x1688", type: "image/jpeg", form_factor: "narrow", label: "BEST SOUND" }
    ]
  }), { headers: { "Content-Type": "application/manifest+json" } });
};
