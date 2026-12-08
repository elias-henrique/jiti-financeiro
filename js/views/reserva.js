// Caixa de emergência: meta, sugestão baseada nas despesas essenciais, progresso e histórico.
import { saveSettings } from '../store.js';
import * as F from '../finance.js';
import { fmt, fmtPct, today, parseMoney } from '../util.js';
import { onAct, toast, topBar, empty, progress, kv, ico, money } from '../ui.js';
import { lineChart } from '../charts.js';
import { histList } from './movs.js';

onAct({
  'rs-meta': async el => {
    const v = el.dataset.v != null ? +el.dataset.v : parseMoney(document.querySelector('#rs-meta').value);
    if (isNaN(v) || v < 0) return toast('Meta inválida');
    await saveSettings({ metaReserva: v }, `Meta da reserva de emergência definida: ${fmt(v)}`);
    toast('Meta atualizada');
  },
});

export function render() {
  const r = F.reserveInfo(), hist = F.accountHistory('reserva');
  const buckets = F.chartBuckets('mes', today()).concat();
  const pts = buckets.map(b => ({ short: b.short, v: F.balances(b.end).reserva }));

  return `${topBar('Reserva de emergência', '#/mais')}
  <div class="card hero">
    <div class="label">Guardado</div><div class="big num">${fmt(r.guardado)}</div>
    ${r.meta ? `${progress(r.prog)}<div class="between mt-xs small"><span>${Math.round(r.prog * 100)}% da meta</span><span class="${r.falta ? 'warn' : 'pos'}">${r.falta ? 'faltam ' + fmt(r.falta) : 'meta atingida'}</span></div>` : '<div class="dim small">Defina uma meta abaixo para acompanhar o progresso.</div>'}
  </div>
  <div class="row mt"><button class="btn primary" data-act="mv-new" data-k="res-dep">Depositar</button><button class="btn" data-act="mv-new" data-k="res-ret">Retirar</button></div>

  ${r.completa
    ? `<div class="alert info mt">${ico('shield', 17)}<span>Reserva completa! Agora você pode direcionar mais dos seus ganhos para investimentos.</span></div>`
    : `<div class="alert warn mt">${ico('shield', 17)}<span>Prioridade: complete a reserva de emergência antes de aumentar os aportes em investimentos.</span></div>`}

  <h2>Meta</h2>
  <div class="card">
    <div class="row-end">${money('meta', 'Meta da reserva', r.meta, 'id="rs-meta"')}<button class="btn" data-act="rs-meta">Salvar</button></div>
    ${r.essencial ? `<p class="muted small">Suas despesas essenciais somam <b>${fmt(r.essencial)}/mês</b>. O recomendado é guardar de 3 a 6 meses:</p>
      <div class="row mt-xs"><button class="btn sm" data-act="rs-meta" data-v="${r.sug3}">3 meses · ${fmt(r.sug3)}</button><button class="btn sm" data-act="rs-meta" data-v="${r.sug6}">6 meses · ${fmt(r.sug6)}</button></div>`
    : '<p class="muted small">Cadastre suas despesas essenciais (casa, academia, mãe…) para receber uma sugestão de meta de 3 a 6 meses.</p>'}
  </div>

  <h2>Quanto guardar</h2>
  <div class="card">
    ${kv('Percentual automático atual', r.pct ? fmtPct(r.pct) + ' de cada recebimento' : '<span class="warn">nenhum</span>')}
    ${kv('Média de ganhos (últimos meses)', fmt(r.media))}
    ${r.falta ? kv('Para completar em 12 meses', fmt(r.porMes) + '/mês') : ''}
    ${r.falta && r.pctSug ? kv('Percentual sugerido', '≈ ' + fmtPct(r.pctSug)) : ''}
    ${r.falta && r.pctSug > r.pct ? `<p class="hint">Aumente a reserva para cerca de ${fmtPct(r.pctSug)} em <a href="#/distrib">Distribuição</a> para atingir a meta em um ano.</p>` : ''}
    ${r.media ? `<p class="dim small mt-xs">Em um recebimento de ${fmt(20000)}, a reserva fica com ${fmt(Math.floor(20000 * r.pct / 100))}.</p>` : ''}
  </div>

  <h2>Evolução (6 meses)</h2>
  <div class="card chart">${lineChart(pts, '#5ee49a')}</div>
  <h2>Histórico de movimentações</h2>
  ${histList(hist, 'reserva', 'Nenhuma movimentação ainda.')}`;
}
