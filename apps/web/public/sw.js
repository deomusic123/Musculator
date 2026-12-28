/*
 * Musculator service worker.
 * - Static build assets (/_next/static, icons, fonts): cache-first (they are content-hashed).
 * - Page navigations: network-first, falling back to the cached page, then to the cached home.
 * - API calls are never cached: training data must always be fresh.
 */
const VERSION = "v5";
const STATIC_CACHE = `musculator-static-${VERSION}`;
const PAGE_CACHE = `musculator-pages-${VERSION}`;
const APP_SHELL = ["/", "/train", "/coach", "/progress", "/nutrition", "/live", "/report", "/notificaciones", "/manifest.webmanifest", "/icons/icon.svg"];

/*
 * Guarda las paginas y los archivos que usan, para que la primera vez sin señal ya funcione.
 * De a una por vez y leyendo cada respuesta entera: en paralelo se traban las conexiones.
 */
async function precache() {
  const pages = await caches.open(PAGE_CACHE);
  const files = await caches.open(STATIC_CACHE);
  const assets = new Set();

  for (const path of APP_SHELL) {
    const response = await fetch(path, { cache: "no-store" });
    const body = await response.blob();
    if (!response.ok || response.redirected) continue;
    await pages.put(path, new Response(body, { headers: response.headers }));
    if (!body.type.includes("text/html")) continue;
    for (const asset of (await body.text()).match(/\/_next\/static\/[^"'\\\s<>]+/g) ?? []) assets.add(asset);
  }

  for (const asset of assets) {
    if (!(await files.match(asset))) await files.add(asset).catch(() => undefined);
  }
}

/*
 * Todos los objetos, para que sin señal no falte ninguna imagen (unos 5 MB, una sola vez).
 * Va aparte de la instalación: la app ya funciona sin señal mientras bajan, y si se corta
 * sigue desde donde quedó la próxima vez que se abre.
 */
let saving = null;

async function saveGear() {
  const files = await caches.open(STATIC_CACHE);
  const gear = await fetch("/gear/lista.json", { cache: "no-store" }).then((response) => response.json());
  const saved = new Set((await files.keys()).map((request) => new URL(request.url).pathname));
  const missing = gear.filter((path) => !saved.has(path));

  const next = async () => {
    for (let path = missing.shift(); path; path = missing.shift()) await files.add(path);
  };
  await Promise.all([next(), next(), next()]);
}

self.addEventListener("message", (event) => {
  if (event.data !== "save-gear") return;
  saving ??= saveGear()
    .catch(() => undefined)
    .finally(() => {
      saving = null;
    });
  event.waitUntil(saving);
});

self.addEventListener("install", (event) => {
  event.waitUntil(
    precache()
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key.startsWith("musculator-") && ![STATIC_CACHE, PAGE_CACHE].includes(key)).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

function isStaticAsset(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/app-icon/") ||
    url.pathname === "/apple-icon" ||
    /\.(?:woff2?|png|svg|ico|webp)$/.test(url.pathname)
  );
}

self.addEventListener("fetch", (event) => {
  const { request } = event;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) {
    return;
  }

  if (isStaticAsset(url)) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(request);

        if (cached) return cached;

        const response = await fetch(request);

        if (response.ok) cache.put(request, response.clone());

        return response;
      }),
    );
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          // Un pase a la pantalla de ingreso no es la pagina pedida: no se guarda.
          if (response.ok && !response.redirected && url.pathname !== "/sign-in") {
            const copy = response.clone();
            caches.open(PAGE_CACHE).then((cache) => cache.put(request, copy));
          }

          return response;
        })
        .catch(async () => (await caches.match(request)) ?? (await caches.match("/")) ?? Response.error()),
    );
  }
});

/*
 * Avisos. Los manda el servidor. Cada tipo reemplaza al anterior del mismo tipo,
 * para que no se junten cinco "tomá agua" en la pantalla.
 */
self.addEventListener("push", (event) => {
  let notice = {};
  try {
    notice = event.data.json();
  } catch {
    // Sin datos legibles igual hay que mostrar algo: iOS corta el permiso si no.
  }
  event.waitUntil(
    self.registration.showNotification(notice.title || "Musculator", {
      body: notice.body || "",
      icon: "/app-icon/192",
      badge: "/app-icon/192",
      tag: notice.kind || "musculator",
      renotify: true,
      vibrate: notice.kind === "descanso" ? [200, 80, 200] : [120],
      data: { url: notice.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      const open = windows[0];
      if (!open) return self.clients.openWindow(url);
      // Navega la app por dentro: no se recarga ni se pierde lo que estaba en pantalla.
      open.postMessage({ open: url });
      return open.focus();
    }),
  );
});
