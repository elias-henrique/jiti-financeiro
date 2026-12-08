// Service worker: guarda os arquivos do app para abrir rápido e funcionar sem internet.
// Estratégia: responde do cache imediatamente e atualiza o cache em segundo plano (stale-while-revalidate).
// Ao publicar mudanças, aumente a VERSION para forçar a limpeza do cache antigo.
const VERSION = 'jiti-v3';
const ASSETS = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/db.js', 'js/store.js', 'js/util.js', 'js/finance.js', 'js/ui.js', 'js/charts.js',
  'js/views/inicio.js', 'js/views/agenda.js', 'js/views/festa.js', 'js/views/ganhos.js', 'js/views/despesas.js',
  'js/views/mais.js', 'js/views/previsao.js', 'js/views/reserva.js', 'js/views/invest.js', 'js/views/distrib.js',
  'js/views/extrato.js', 'js/views/fontes.js', 'js/views/config.js', 'js/views/log.js', 'js/views/movs.js',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const network = caches.open(VERSION).then(c => fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; }));
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || network));
  e.waitUntil(network.catch(() => {}));
});
