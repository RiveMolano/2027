// Con conexión se usa siempre lo último publicado; sin ella, la copia guardada.
const CACHE = 'mi2027-v9';
const ARCHIVOS = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css', 'js/app.js', 'js/almacen.js',
  'js/gimnasio.js', 'js/cuerpo.js', 'js/hevy.js', 'js/fechas.js', 'js/graficas.js', 'js/iconos.js', 'js/dieta.js',
  'js/habitos.js', 'js/calculos.js', 'js/cardio.js', 'js/intervals.js', 'js/salud.js', 'js/formato.js',
  'data/rutina.json', 'data/menu.json', 'data/recetas.json', 'data/habitos.json',
  'iconos/icono-180.png', 'iconos/icono-192.png', 'iconos/icono-512.png',
];

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ARCHIVOS.map((a) => new Request(a, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (evento) => {
  // Solo se borran cachés propias: el dominio puede compartirse con otras páginas.
  evento.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((c) => c.startsWith('mi2027-') && c !== CACHE).map((c) => caches.delete(c))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (evento) => {
  const { request } = evento;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  evento.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const respuesta = await fetch(request, { cache: 'no-cache', signal: AbortSignal.timeout(4000) });
      if (respuesta.ok) await cache.put(request, respuesta.clone());
      return respuesta;
    } catch (error) {
      const guardada = await cache.match(request, { ignoreSearch: true });
      if (guardada) return guardada;
      throw error;
    }
  })());
});
