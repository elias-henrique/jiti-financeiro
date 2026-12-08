// Previsão financeira: quanto deve sobrar no fim do mês (sem tratar previstos como dinheiro disponível).
import * as F from '../finance.js';
import { fmt, fmtDate, esc, today } from '../util.js';
import { topBar, kv, empty, ico, badge } from '../ui.js';
import { billRow } from './despesas.js';

export function render() {
  const fc = F.forecast(), t = today();
  const recRows = fc.rec.map(r => `<a class="row-item" href="${r.kind === 'festa' ? '#/festa/' + r.id : '#/ganhos'}">
    <span class="dot" style="background:${F.sourceColor(r.src)}"></span>
    <div class="main"><div class="t">${esc(r.titulo)}</div><div class="s">${esc(F.sourceName(r.src))}${r.kind === 'festa' ? ' · diária' : ''} · ${fmtDate(r.data)}</div></div>
    <div class="end"><div class="v num">${fmt(r.valor)}</div>${r.data < t ? badge('Atrasado', 'red') : ''}</div></a>`).join('');

  return `${topBar('Previsão do mês', '#/mais')}
  <p class="muted small mb">Estimativa até ${fmtDate(fc.end)}. Valores previstos só viram saldo quando forem recebidos.</p>
  <div class="card">
    ${kv('Saldo atual (disponível)', fmt(fc.saldo))}
    ${kv('<span class="pos">+ Previsto para receber</span>', fmt(fc.previsto))}
    ${kv('<span class="neg">− Despesas futuras</span>', fmt(fc.despLivre))}
    ${kv('<span class="warn">− Separação prevista (reservas)</span>', fmt(fc.reservas))}
    <div class="kv total big-total"><span class="k">Saldo estimado no fim do mês</span><span class="num ${fc.estimado < 0 ? 'neg' : ''}">${fmt(fc.estimado)}</span></div>
  </div>
  <div class="card mt">
    <div class="between"><span class="muted">Se nada mais for recebido</span><b class="num ${fc.semReceber < 0 ? 'neg' : ''}">${fmt(fc.semReceber)}</b></div>
    <div class="dim small mt-xs">Saldo atual menos as despesas do mês. ${fc.semReceber < 0 ? 'Atenção: o saldo atual não cobre as contas.' : ''}</div>
  </div>

  <h2>Previsto para receber · ${fmt(fc.previsto)}</h2>
  ${fc.grupos.length ? `<div class="grid${fc.grupos.length >= 3 ? 3 : 2}">${fc.grupos.map(g => `<div class="card stat"><div class="label"><i class="dot" style="background:${g.color}"></i> ${esc(g.label)}</div><div class="val num">${fmt(g.v)}</div></div>`).join('')}</div>` : ''}
  <div class="list mt">${recRows || empty('Nada previsto para receber até o fim do mês.')}</div>

  <h2>Separação prevista dos recebimentos</h2>
  <div class="card">${fc.porCategoria.length ? fc.porCategoria.map(c => kv(`<i class="dot" style="background:${c.color}"></i>${esc(c.label)}`, fmt(c.v))).join('') + kv('Total', fmt(fc.reservas), 'total') : '<div class="empty">Nenhuma categoria de distribuição ativa.</div>'}</div>

  <h2>Despesas até o fim do mês · ${fmt(fc.despLivre + fc.despOutras)}</h2>
  <div class="list">${fc.bills.length ? fc.bills.map(billRow).join('') : empty('Nenhuma despesa pendente até o fim do mês.')}</div>
  ${fc.despOutras ? `<p class="dim small mt-xs">${ico('info', 14)} ${fmt(fc.despOutras)} serão pagos com valores separados/reserva e não reduzem o saldo disponível.</p>` : ''}`;
}
