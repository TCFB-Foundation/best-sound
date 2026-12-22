/**
 * BS-R51, BS-R52 · UC-BS-25: offline copy of the site and calm updates.
 * pwa/integration.mjs fills in the two constants below at build time and writes dist/sw.js.
 */
const VERSION = "__VERSION__";
const PRECACHE = __PRECACHE__;
const SHELL = `bs-shell-${VERSION}`;
const MEDIA = "bs-media"; // photos and lazy chunks: names carry a hash, so they outlive a version
const MEDIA_LIMIT = 150;
const PAGE_TIMEOUT = 4000;
const scope = new URL(self.registration.scope);

self.addEventListener("install", event => {
  // "reload" skips the HTTP cache: GitHub Pages keeps files there for ten minutes.
  event.waitUntil(caches.open(SHELL).then(cache => cache.addAll(PRECACHE.map(path => new Request(new URL(path, scope), { cache: "reload" })))));
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith("bs-shell-") && key !== SHELL) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener("message", event => {
  if (event.data?.type === "activate") self.skipWaiting();
  // Photos shown before the worker took control on the first visit.
  if (event.data?.type === "keep" && Array.isArray(event.data.urls)) event.waitUntil(keep(event.data.urls));
});

const isMedia = url => url.origin === scope.origin && url.pathname.startsWith(`${scope.pathname}_astro/`);
const isAdmin = url => url.pathname.startsWith(`${scope.pathname}admin`);

async function store(request, response) {
  const cache = await caches.open(MEDIA);
  await cache.put(request, response);
  const keys = await cache.keys();
  for (const old of keys.slice(0, Math.max(0, keys.length - MEDIA_LIMIT))) await cache.delete(old);
}

async function keep(urls) {
  for (const href of urls) {
    const url = new URL(href, scope);
    if (!isMedia(url) || (await caches.match(url))) continue;
    try {
      const response = await fetch(url);
      if (response.ok) await store(url, response);
    } catch { return; }
  }
}

/** Pages: network first, so the dates are fresh. No answer in time: the copy from the last installed version. */
async function page(request) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/index\.html$/, "");
  const shell = await caches.open(SHELL);
  const saved = (await shell.match(new URL(path, scope))) ?? null;
  const network = fetch(request);
  if (!saved) return network.catch(async () => (await shell.match(scope)) ?? Response.error());
  let timer;
  const slow = new Promise(resolve => { timer = setTimeout(() => resolve(saved), PAGE_TIMEOUT); });
  return Promise.race([network.catch(() => saved), slow]).finally(() => clearTimeout(timer));
}

async function asset(event) {
  const saved = await caches.match(event.request);
  if (saved) return saved;
  const response = await fetch(event.request);
  if (response.status === 200 && isMedia(new URL(event.request.url))) event.waitUntil(store(event.request, response.clone()));
  return response;
}

self.addEventListener("fetch", event => {
  const { request } = event;
  const url = new URL(request.url);
  // Requests to the database, the human check, the admin page and video go straight to the network.
  if (request.method !== "GET" || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  if (isAdmin(url) || request.headers.has("range") || url.pathname.endsWith(".mp4")) return;
  event.respondWith(request.mode === "navigate" ? page(request) : asset(event));
});
