// Extrato: histórico completo de movimentações efetivas, com filtros por período, tipo e categoria.
import { all, get } from '../store.js';
import * as F from '../finance.js';
import { fmt, fmtDate, longDate, today, period, esc } from '../util.js';
import { onAct, onChangeAct, rerender, topBar, periodBar, periodActs, empty } from '../ui.js';
import { openIncomeForm } from './ganhos.js';
import { openBillSheet } from './despesas.js';
import { openMoveForm } from './movs.js';

const st = { type: 'mes', ref: today(), kind: 'all', cat: 'all' };
onAct({
  ...periodActs('ex', st),
  'ex-kind': el => { st.kind = el.dataset.v; st.cat = 'all'; rerender(); },
  'ex-open': el => {
    const d = el.dataset;
    if (d.income) openIncomeForm(get('incomes', d.income));
    else if (d.bill) openBillSheet(get('bills', d.bill));
    else if (d.move) openMoveForm(null, get('moves', d.move));
  },
});
onChangeAct({ 'ex-cat': el => { st.cat = el.value; rerender(); } });

export function render() {
  const p = period(st.type, st.ref);
  let list = F.ledger(p);
  if (st.kind !== 'all') list = list.filter(x => x.kind === st.kind);
  const cats = [...new Map(list.map(x => [x.cat, x.cat.startsWith('src:') ? F.sourceName(x.cat.slice(4)) : x.cat.startsWith('cat:') ? (x.cat.slice(4) || 'Sem categoria') : 'Transferências'])).entries()];
  if (st.cat !== 'all') list = list.filter(x => x.cat === st.cat);
  const ent = F.sum(list.filter(x => x.kind === 'entrada'), x => x.valor), sai = F.sum(list.filter(x => x.kind === 'saida'), x => -x.valor);

  let lastDay = '', rows = '';
  for (const x of list) {
    if (x.data !== lastDay) { rows += `<div class="day-head">${longDate(x.data)}</div>`; lastDay = x.data; }
    const attr = x.income ? `data-income="${x.income}"` : x.bill ? `data-bill="${x.bill}"` : `data-move="${x.move}"`;
    rows += `<button class="row-item" data-act="ex-open" ${attr}><span class="dot" style="background:${x.color}"></span>
      <div class="main"><div class="t">${esc(x.titulo)}</div><div class="s">${esc(x.sub)}</div></div>
      <div class="end"><div class="v num ${x.kind === 'entrada' ? 'pos' : x.kind === 'saida' ? 'neg' : 'muted'}">${x.kind === 'entrada' ? '+' : x.kind === 'saida' ? '−' : ''}${fmt(Math.abs(x.valor))}</div></div></button>`;
  }

  return `${topBar('Extrato', '#/mais')}
  ${periodBar(st, 'ex')}
  <div class="seg mt">${[['all', 'Tudo'], ['entrada', 'Entradas'], ['saida', 'Saídas'], ['transf', 'Transferências']].map(([v, l]) =>
    `<button class="${st.kind === v ? 'on' : ''}" data-act="ex-kind" data-v="${v}">${l}</button>`).join('')}</div>
  ${cats.length > 1 ? `<label class="field mt"><span>Categoria</span><select data-change="ex-cat"><option value="all">Todas</option>${cats.map(([v, l]) => `<option value="${esc(v)}" ${st.cat === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>` : ''}
  <div class="grid3 mt">
    <div class="card stat"><div class="label">Entradas</div><div class="val num pos">${fmt(ent)}</div></div>
    <div class="card stat"><div class="label">Saídas</div><div class="val num neg">${fmt(sai)}</div></div>
    <div class="card stat"><div class="label">Resultado</div><div class="val num ${ent - sai < 0 ? 'neg' : ''}">${fmt(ent - sai)}</div></div>
  </div>
  <div class="list mt">${rows || empty('Nenhuma movimentação neste período.')}</div>`;
}
