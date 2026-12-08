// Menu "Mais": acesso às áreas de planejamento, histórico e ajustes.
import { saldos, previsaoDoMes, situacaoDaReserva, percentualAtivo } from '../financas/index.js';
import { emReais, emPercentual } from '../utilidades.js';
import { itemDeMenu as itemDoMenu, ABAS, abaVisivel, botaoDosValores } from '../interface/index.js';
import { noApk, situacaoDaAtualizacao } from '../atualizacao.js';
import { VERSAO_DO_APP } from '../versao.js';
import { escaparHtml } from '../utilidades.js';

export function renderizar() {
  const saldo = saldos(), previsao = previsaoDoMes(), reserva = situacaoDaReserva(saldo);
  // Abas escondidas da barra de baixo continuam acessíveis por aqui
  const escondidas = ABAS.filter(aba => aba.tela !== 'mais' && !abaVisivel(aba.tela));
  return `<div class="top"><h1 class="grow">Planejamento</h1>${botaoDosValores()}</div>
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
  ${escondidas.length ? `<h2>Abas escondidas</h2>
  <div class="list">${escondidas.map(aba => itemDoMenu('#/' + aba.tela, aba.icone, aba.tela === 'diaristas' ? 'Gerenciar Diárias' : aba.rotulo, aba.descricao)).join('')}</div>` : ''}
  <h2>Personalizar</h2>
  <div class="list">
    ${itemDoMenu('#/configuracoes', 'engrenagem', 'Minhas configurações', 'Abas do aplicativo, fontes de renda, categorias, saldo inicial e backup')}
    ${noApk() ? itemDaAtualizacao() : ''}
  </div>`;
}

/** No APK: versão instalada, ou a versão nova para baixar */
function itemDaAtualizacao() {
  const situacao = situacaoDaAtualizacao();
  return situacao.disponivel
    ? itemDoMenu('#/atualizacao', 'baixar', 'Atualização do app', `Versão ${escaparHtml(situacao.ultima.versao)} pronta para baixar`, '<span class="etiqueta-nova">Nova</span>')
    : itemDoMenu('#/atualizacao', 'baixar', 'Atualização do app', `Versão ${VERSAO_DO_APP} instalada`);
}
