// Service worker: guarda os arquivos do app para abrir rápido e funcionar sem internet.
// Estratégia: responde do cache imediatamente e atualiza o cache em segundo plano (stale-while-revalidate).
// Ao publicar mudanças, aumente a VERSAO para forçar a limpeza do cache antigo.
const VERSAO = 'jiti-v15';
const ARQUIVOS = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/utilidades.js', 'js/cores.js', 'js/celular.js', 'js/versao.js', 'js/atualizacao.js',
  'js/dados/banco.js', 'js/dados/estado.js',
  'js/financas/index.js', 'js/financas/fontes.js', 'js/financas/categorias.js', 'js/financas/distribuicao.js', 'js/financas/saldos.js',
  'js/financas/eventos.js', 'js/financas/agenda.js', 'js/financas/diaristas.js', 'js/financas/despesas.js', 'js/financas/previsao.js', 'js/financas/metas.js',
  'js/financas/calculadora.js', 'js/financas/lancamentos.js', 'js/financas/planilhas.js',
  'js/interface/index.js', 'js/interface/icones.js', 'js/interface/acoes.js', 'js/interface/folhas.js',
  'js/interface/componentes.js', 'js/interface/graficos.js', 'js/interface/abas.js', 'js/interface/privacidade.js', 'js/interface/arquivos.js',
  'js/telas/inicio.js', 'js/telas/agenda.js', 'js/telas/evento.js', 'js/telas/ganhos.js', 'js/telas/despesas.js', 'js/telas/diaristas.js',
  'js/telas/mais.js', 'js/telas/previsao.js', 'js/telas/reserva.js', 'js/telas/investimentos.js', 'js/telas/distribuicao.js',
  'js/telas/extrato.js', 'js/telas/fontes.js', 'js/telas/categorias.js', 'js/telas/configuracoes.js', 'js/telas/registro.js', 'js/telas/movimentacoes.js', 'js/telas/atualizacao.js', 'js/telas/calculadora.js',
  'icons/jiti-financeiro-logo.png', 'icons/jiti-financeiro-favicon.png',
  'icons/jiti-financeiro-icon-192.png', 'icons/jiti-financeiro-icon-512.png', 'icons/jiti-financeiro-icon-maskable.png',
];

self.addEventListener('install', evento => {
  evento.waitUntil(caches.open(VERSAO)
    .then(cache => cache.addAll(ARQUIVOS.map(endereco => new Request(endereco, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', evento => {
  evento.waitUntil(caches.keys()
    .then(versoes => Promise.all(versoes.filter(versao => versao !== VERSAO).map(versao => caches.delete(versao))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', evento => {
  const pedido = evento.request;
  if (pedido.method !== 'GET' || new URL(pedido.url).origin !== location.origin) return;
  const daRede = caches.open(VERSAO).then(cache => fetch(pedido).then(resposta => {
    if (resposta.ok) cache.put(pedido, resposta.clone());
    return resposta;
  }));
  evento.respondWith(caches.match(pedido, { ignoreSearch: true }).then(doCache => doCache || daRede));
  evento.waitUntil(daRede.catch(() => {}));
});
