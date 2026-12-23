// Keeps one page on the device, so the store can sell when the internet drops. Nothing else is cached.
const CACHE = "sem-internet";
const PAGE = "/sem-internet";
const IMAGES = ["/logo.svg", "/logo-simbolo.svg"];
const PATIENCE = 8000;

async function save() {
  const page = await fetch(PAGE, { cache: "no-store" });
  if (!page.ok || page.redirected) return;
  const html = await page.clone().text();
  const files = new Set([...html.matchAll(/\/_next\/static\/[\w\-./~%]+\.(?:js|css)/g)].map(([path]) => path));
  for (const path of [...files].filter((p) => p.endsWith(".css"))) {
    const css = await (await fetch(path)).text();
    for (const [, font] of css.matchAll(/url\(["']?([^"')]+\.woff2)["']?\)/g)) {
      files.add(new URL(font, new URL(path, location.origin)).pathname);
    }
  }
  const cache = await caches.open(CACHE);
  // The page is replaced last: until every file is here, the previous copy keeps working.
  const missing = [];
  for (const path of [...files, ...IMAGES]) if (!(await cache.match(path))) missing.push(path);
  await cache.addAll(missing);
  await cache.put(PAGE, page);
  const wanted = new Set([PAGE, ...IMAGES, ...files]);
  for (const request of await cache.keys()) {
    if (!wanted.has(new URL(request.url).pathname)) await cache.delete(request);
  }
}

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(save());
});
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("message", (event) => {
  if (event.data === "refresh") event.waitUntil(save().catch(() => {}));
});

async function openPage(request) {
  const cached = await caches.match(PAGE);
  if (!cached) return fetch(request);
  // Wi-Fi without internet does not fail, it hangs.
  const giveUp = new Promise((resolve) => setTimeout(() => resolve(cached), PATIENCE));
  return Promise.race([fetch(request).catch(() => cached), giveUp]);
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin) return;
  if (request.mode === "navigate") event.respondWith(openPage(request));
  else if (url.pathname.startsWith("/_next/static/") || IMAGES.includes(url.pathname)) {
    event.respondWith(caches.match(request, { ignoreSearch: true }).then((hit) => hit ?? fetch(request)));
  }
});
