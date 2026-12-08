// Dashboard: visão geral, avisos, próximos compromissos e gráficos.
import { all, cfg } from '../store.js';
import * as F from '../finance.js';
import { fmt, today, period, longDate, esc } from '../util.js';
import { onAct, rerender, periodBar, periodActs, empty, progress, ico, stat } from '../ui.js';
import { barChart, lineChart, stackBar } from '../charts.js';
import { eventRow } from './agenda.js';
import { billRow } from './despesas.js';

const st = { type: 'mes', ref: today(), allAlerts: false };
onAct({ ...periodActs('dash', st), 'dash-alerts': () => { st.allAlerts = true; rerender(); } });

const alertHtml = a => {
  const icon = a.kind === 'info' ? 'cal' : a.kind === 'danger' ? 'alert' : 'bell';
  const attrs = a.bill ? `data-act="bill-open" data-id="${a.bill}"` : `href="${a.href}"`;
  return `<a class="alert ${a.kind}" ${attrs}>${ico(icon, 17)}<span>${esc(a.text)}</span></a>`;
};

export function render() {
  const t = today(), p = period(st.type, st.ref), b = F.balances(), fl = F.flows(p);
  const rec = F.receivables(), recTot = F.sum(rec, r => r.valor), recLate = F.sum(rec.filter(r => r.data < t), r => r.valor);
  const res = F.reserveInfo(b), inv = F.investInfo(b), fc = F.forecast();
  const al = F.alerts().filter(a => !a.late);
  const late = all('bills').filter(x => x.status === 'pendente' && x.venc < t).sort((a, c) => a.venc.localeCompare(c.venc));
  const nextBills = all('bills').filter(x => x.status === 'pendente' && x.venc >= t).sort((a, c) => a.venc.localeCompare(c.venc)).slice(0, 5);
  const nextEvents = all('events').filter(e => e.status !== 'cancelado' && e.data >= t).sort((a, c) => (a.data + (a.hora || '')).localeCompare(c.data + (c.hora || ''))).slice(0, 5);

  const buckets = F.chartBuckets(st.type, st.ref);
  const bals = buckets.map(bk => F.balances(bk.end));
  const ge = buckets.map(bk => { const f = F.flows(bk); return { short: bk.short, v: { g: f.recebido, d: f.pagas } }; });
  const sep = F.sum([...fl.dist.values()], d => d.v);
  const plabel = { semana: 'na semana', mes: 'no mês', ano: 'no ano' }[st.type];

  return `<div class="top"><div class="grow"><div class="sub">${longDate(t)}</div><h1>Visão geral</h1></div>
    <a class="icon-btn" href="#/config" aria-label="Configurações">${ico('gear')}</a></div>

  <div class="card hero">
    <div class="label">Saldo disponível</div>
    <div class="big num ${b.livre < 0 ? 'neg' : ''}">${fmt(b.livre)}</div>
    <div class="dim small">Dinheiro já recebido, menos despesas pagas e valores separados. Não inclui previsões.</div>
  </div>

  ${al.length ? `<div class="alerts mt">${al.slice(0, st.allAlerts ? 99 : 4).map(alertHtml).join('')}${al.length > 4 && !st.allAlerts ? `<button class="alert more" data-act="dash-alerts">Ver mais ${al.length - 4} aviso(s)</button>` : ''}</div>` : ''}

  <div class="mt">${periodBar(st, 'dash')}</div>
  <div class="grid2">
    ${stat(`Recebido ${plabel}`, fmt(fl.recebido), sep ? `${fmt(sep)} separados` : 'somente valores efetivados', 'pos', '#/ganhos')}
    ${stat(`Despesas ${plabel}`, fmt(fl.despesas), `pagas ${fmt(fl.pagas)} · a pagar ${fmt(fl.aPagar)}`, '', '#/despesas')}
    ${stat('A receber', fmt(recTot), recLate ? `<span class="neg">${fmt(recLate)} atrasado</span>` : 'diárias e ganhos pendentes', 'warn', '#/agenda')}
    ${stat('Total reservado', fmt(b.reservado), 'reserva, investimentos e separados', '', '#/distrib')}
    <a class="card stat" href="#/reserva"><div class="label">Reserva de emergência</div><div class="val num">${fmt(b.reserva)}</div>
      ${res.meta ? `${progress(res.prog)}<div class="foot">${Math.round(res.prog * 100)}% da meta de ${fmt(res.meta)}</div>` : '<div class="foot">defina uma meta</div>'}</a>
    <a class="card stat" href="#/invest"><div class="label">Investimentos</div><div class="val num">${fmt(b.invest)}</div>
      ${inv.meta ? `${progress(inv.aportesMes / inv.meta, 'var(--blue)')}<div class="foot">${fmt(inv.aportesMes)} de ${fmt(inv.meta)} no mês</div>` : `<div class="foot">aportes no mês: ${fmt(inv.aportesMes)}</div>`}</a>
  </div>

  <a class="card mt forecast-card" href="#/previsao">
    <div class="between"><div><div class="label">Previsão para o fim do mês</div><div class="mid num ${fc.estimado < 0 ? 'neg' : ''}">${fmt(fc.estimado)}</div></div>${ico('chev')}</div>
    <div class="dim small">Considera ${fmt(fc.previsto)} a receber, ${fmt(fc.despLivre)} em despesas e ${fmt(fc.reservas)} de separação.</div></a>

  ${late.length ? `<h2 class="neg">Contas atrasadas</h2><div class="list">${late.map(billRow).join('')}</div>` : ''}
  <h2>Próximas diárias <a href="#/agenda">Agenda</a></h2>
  <div class="list">${nextEvents.length ? nextEvents.map(eventRow).join('') : empty('Nenhuma diária agendada.')}</div>
  <h2>Próximas despesas <a href="#/despesas">Ver todas</a></h2>
  <div class="list">${nextBills.length ? nextBills.map(billRow).join('') : empty('Nenhuma despesa pendente.')}</div>

  <h2>Ganhos × despesas pagas</h2>
  <div class="card chart">${barChart(ge, [{ key: 'g', label: 'Ganhos', color: '#5ee49a' }, { key: 'd', label: 'Despesas', color: '#ff7a7a' }])}</div>
  <h2>Evolução do saldo disponível</h2>
  <div class="card chart">${lineChart(buckets.map((bk, i) => ({ short: bk.short, v: bals[i].livre })), '#e4e4e7')}</div>
  <h2>Distribuição dos recebimentos ${plabel}</h2>
  <div class="card">${stackBar([...fl.dist.values(), { label: 'Livre para uso', color: '#52525b', v: fl.livre }])}</div>
  <h2>Reserva de emergência</h2>
  <div class="card chart">${lineChart(buckets.map((bk, i) => ({ short: bk.short, v: bals[i].reserva })), '#5ee49a')}</div>
  <h2>Investimentos</h2>
  <div class="card chart">${lineChart(buckets.map((bk, i) => ({ short: bk.short, v: bals[i].invest })), '#6aa8ff')}</div>
  ${!cfg().lastBackup && all('incomes').length > 5 ? `<a class="alert warn mt2" href="#/config">${ico('db', 17)}<span>Você ainda não fez nenhum backup. Toque para exportar seus dados.</span></a>` : ''}`;
}
