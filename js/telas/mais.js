// Menu "Mais": acesso às áreas de planejamento, histórico e ajustes.
import { saldos, previsaoDoMes, situacaoDaReserva, percentualAtivo } from '../financas/index.js';
import { emReais, emPercentual } from '../utilidades.js';
import { icone } from '../interface/index.js';

const itemDoMenu = (link, nomeDoIcone, titulo, descricao, valor = '') => `<a class="row-item" href="${link}"><span class="menu-ico">${icone(nomeDoIcone)}</span>
  <div class="main"><div class="t">${titulo}</div><div class="s">${descricao}</div></div><div class="end"><span class="v num">${valor}</span></div><span class="dim">${icone('direita', 18)}</span></a>`;

export function renderizar() {
  const saldo = saldos(), previsao = previsaoDoMes(), reserva = situacaoDaReserva(saldo);
  return `<div class="top"><h1 class="grow">Planejamento</h1></div>
  <div class="list">
    ${itemDoMenu('#/previsao', 'previsao', 'Previsão do mês', 'Quanto deve sobrar no fim do mês', emReais(previsao.estimado))}
    ${itemDoMenu('#/reserva', 'escudo', 'Reserva de emergência', reserva.meta ? `${Math.round(reserva.progresso * 100)}% da meta` : 'Defina sua meta', emReais(saldo.reserva))}
    ${itemDoMenu('#/investimentos', 'tendencia', 'Investimentos', 'Aportes, carteira e evolução', emReais(saldo.invest))}
    ${itemDoMenu('#/distribuicao', 'pizza', 'Distribuição dos ganhos', 'Percentuais automáticos', emPercentual(percentualAtivo()))}
  </div>
  <h2>Histórico</h2>
  <div class="list">
    ${itemDoMenu('#/extrato', 'lista', 'Extrato', 'Todas as entradas, saídas e transferências')}
    ${itemDoMenu('#/registro', 'relogio', 'Registro de alterações', 'O que foi criado, editado ou excluído')}
  </div>
  <h2>Ajustes</h2>
  <div class="list">
    ${itemDoMenu('#/fontes', 'etiqueta', 'Fontes de renda', 'Atividades por diária e outras rendas')}
    ${itemDoMenu('#/configuracoes', 'engrenagem', 'Configurações e backup', 'Atividades e diárias, saldo inicial, backup')}
  </div>`;
}
