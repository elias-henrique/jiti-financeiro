// Inicialização e roteamento (hash) do aplicativo.
import { load, onChange, commit } from './store.js';
import { billsToGenerate } from './finance.js';
import { setRenderer, closeAllSheets, ico } from './ui.js';
import * as inicio from './views/inicio.js';
import * as agenda from './views/agenda.js';
import * as festa from './views/festa.js';
import * as ganhos from './views/ganhos.js';
import * as despesas from './views/despesas.js';
import * as mais from './views/mais.js';
import * as previsao from './views/previsao.js';
import * as reserva from './views/reserva.js';
import * as invest from './views/invest.js';
import * as distrib from './views/distrib.js';
import * as extrato from './views/extrato.js';
import * as fontes from './views/fontes.js';
import * as config from './views/config.js';
import * as log from './views/log.js';
import './views/movs.js';

const routes = { inicio, agenda, festa, ganhos, despesas, mais, previsao, reserva, invest, distrib, extrato, fontes, config, log };
const TAB_OF = { festa: 'agenda', previsao: 'mais', reserva: 'mais', invest: 'mais', distrib: 'mais', extrato: 'mais', fontes: 'mais', config: 'mais', log: 'mais' };
const TABS = [['inicio', 'home', 'Início'], ['agenda', 'cal', 'Agenda'], ['ganhos', 'in', 'Ganhos'], ['despesas', 'out', 'Despesas'], ['mais', 'more', 'Mais']];

const view = document.getElementById('view');
const tabbar = document.getElementById('tabbar');
tabbar.innerHTML = TABS.map(([r, i, l]) => `<a href="#/${r}" data-tab="${r}">${ico(i, 22)}<span>${l}</span></a>`).join('');

function route() {
  const [name, ...params] = location.hash.replace(/^#\/?/, '').split('/');
  return { name: routes[name] ? name : 'inicio', params };
}

function render() {
  const { name, params } = route();
  const key = location.hash;
  const same = view.dataset.route === key;
  const y = window.scrollY;
  try {
    view.innerHTML = routes[name].render(...params);
  } catch (e) {
    console.error(e);
    view.innerHTML = `<div class="card"><b>Erro ao exibir esta tela.</b><p class="muted small">${String(e.message || e)}</p></div>`;
  }
  view.dataset.route = key;
  window.scrollTo(0, same ? y : 0);
  const tab = TAB_OF[name] || name;
  tabbar.querySelectorAll('a').forEach(a => a.classList.toggle('on', a.dataset.tab === tab));
}

setRenderer(render);
onChange(render);
window.addEventListener('hashchange', () => { closeAllSheets(); render(); });

/** Gera cobranças recorrentes que venceram/vão vencer (idempotente) */
async function generateBills() {
  const ops = billsToGenerate();
  const n = ops.filter(o => o.s === 'bills').length;
  if (ops.length) await commit(ops, n ? `${n} cobrança(s) recorrente(s) gerada(s) automaticamente` : null);
}

(async () => {
  try {
    await load();
    await generateBills();
  } catch (e) {
    view.innerHTML = `<div class="card"><b>Não foi possível abrir o banco de dados local.</b><p class="muted small">${String(e?.message || e)}</p></div>`;
    return;
  }
  render();
  // Ao voltar para o app em outro dia, atualiza datas e cobranças
  let lastDay = new Date().toDateString();
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState !== 'visible' || new Date().toDateString() === lastDay) return;
    lastDay = new Date().toDateString();
    await generateBills();
    render();
  });
  navigator.storage?.persist?.();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    // Quando uma versão nova do app é instalada, recarrega uma vez para já mostrar a versão nova
    const tinhaVersao = !!navigator.serviceWorker.controller;
    let recarregou = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!tinhaVersao || recarregou || document.querySelector('.sheet-wrap.open, .sheet.open')) return;
      recarregou = true; location.reload();
    });
    navigator.serviceWorker.register('sw.js').then(r => r.update()).catch(() => {});
  }
})();
