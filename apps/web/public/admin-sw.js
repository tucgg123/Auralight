/*
 * Service worker del panel de Auralight (solo /admin).
 *
 * Su único trabajo es que el panel se pueda instalar como app y que, si no hay internet,
 * se vea una pantalla amable en vez del error del navegador.
 *
 * A propósito NO guarda en caché las páginas, los datos ni las acciones del panel:
 * todo eso pasa directo a la red, así el inicio de sesión, las reservas, las ventas
 * y las estadísticas siempre están al día. Solo se guarda la pantalla «sin conexión».
 */
const CACHE = "auralight-panel-v1";
const SIN_CONEXION = "/app-admin/sin-conexion.html";
const ARCHIVOS = [SIN_CONEXION, "/app-admin/icono-192.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(ARCHIVOS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((nombres) => Promise.all(nombres.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  // Aperturas de página del panel: siempre a la red. Si no hay internet, la pantalla «sin conexión».
  if (req.mode === "navigate") {
    event.respondWith(fetch(req).catch(async () => (await caches.match(SIN_CONEXION)) || Response.error()));
    return;
  }

  // El ícono que usa la pantalla «sin conexión».
  const url = new URL(req.url);
  if (url.origin === self.location.origin && ARCHIVOS.includes(url.pathname)) {
    event.respondWith(caches.match(req).then((r) => r || fetch(req)));
  }

  // Todo lo demás (datos, fotos, formularios, inicio de sesión) lo maneja el navegador como siempre.
});
