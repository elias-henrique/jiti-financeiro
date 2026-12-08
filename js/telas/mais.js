// Menu "Mais": acesso às áreas de planejamento, histórico e ajustes.
import { saldos, previsaoDoMes, situacaoDaReserva, percentualAtivo } from '../financas/index.js';
import { emReais, emPercentual } from '../utilidades.js';
import { itemDeMenu as itemDoMenu } from '../interface/index.js';

export function renderizar() {
  const saldo = saldos(), previsao = previsaoDoMes(), reserva = situacaoDaReserva(saldo);
  return `<div class="top"><h1 class="grow">Planejamento</h1></div>
  <div class="list">
    ${itemDoMenu('#/previsao', 'previsao', 'Previsão do mês', 'Quanto deve sobrar no fim do mês', emReais(previsao.estimado))}
    ${itemDoMenu('#/reserva', 'escudo', 'Reserva de emergência', reserva.meta ? `${Math.round(reserva.progresso * 100)}% da meta` : 'Defina sua meta', emReais(saldo.reserva))}
    ${itemDoMenu('#/investimentos', 'tendencia', 'Investimentos', 'Aportes, carteira e evolução', emReais(saldo.invest))}
    ${itemDoMenu('#/distribuicao', 'pizza', 'Separar parte dos ganhos', 'Guardar uma porcentagem de cada recebimento', emPercentual(percentualAtivo()))}
  </div>
  <h2>Histórico</h2>
  <div class="list">
    ${itemDoMenu('#/extrato', 'lista', 'Extrato', 'Todas as entradas, saídas e transferências')}
    ${itemDoMenu('#/registro', 'relogio', 'Registro de alterações', 'O que foi criado, editado ou excluído')}
  </div>
  <h2>Personalizar</h2>
  <div class="list">
    ${itemDoMenu('#/configuracoes', 'engrenagem', 'Minhas configurações', 'Fontes de renda, categorias de despesas, saldo inicial e backup')}
  </div>`;
}
