// Menu "Mais": acesso às áreas de planejamento e configurações.
import * as F from '../finance.js';
import { fmt, fmtPct } from '../util.js';
import { ico } from '../ui.js';

const item = (href, icon, t, s, v = '') => `<a class="row-item" href="${href}"><span class="menu-ico">${ico(icon)}</span>
  <div class="main"><div class="t">${t}</div><div class="s">${s}</div></div><div class="end"><span class="v num">${v}</span></div><span class="dim">${ico('chev', 18)}</span></a>`;

export function render() {
  const b = F.balances(), fc = F.forecast(), r = F.reserveInfo(b);
  return `<div class="top"><h1 class="grow">Planejamento</h1></div>
  <div class="list">
    ${item('#/previsao', 'forecast', 'Previsão do mês', 'Quanto deve sobrar no fim do mês', fmt(fc.estimado))}
    ${item('#/reserva', 'shield', 'Reserva de emergência', r.meta ? `${Math.round(r.prog * 100)}% da meta` : 'Defina sua meta', fmt(b.reserva))}
    ${item('#/invest', 'trend', 'Investimentos', 'Aportes, carteira e evolução', fmt(b.invest))}
    ${item('#/distrib', 'pie', 'Distribuição dos ganhos', 'Percentuais automáticos', fmtPct(F.pctAtivo()))}
  </div>
  <h2>Histórico</h2>
  <div class="list">
    ${item('#/extrato', 'list', 'Extrato', 'Todas as entradas, saídas e transferências')}
    ${item('#/log', 'clock', 'Registro de alterações', 'O que foi criado, editado ou excluído')}
  </div>
  <h2>Ajustes</h2>
  <div class="list">
    ${item('#/fontes', 'tag', 'Fontes de renda', 'Atividades por diária e outras rendas')}
    ${item('#/config', 'gear', 'Configurações e backup', 'Atividades e diárias, saldo inicial, backup')}
  </div>`;
}
