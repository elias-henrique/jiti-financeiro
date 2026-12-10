// Previsão financeira: quanto deve sobrar no fim do mês (sem tratar previstos como dinheiro disponível).
import { previsaoDoMes, nomeDaFonte, corDaFonte } from '../financas/index.js';
import { emReais, formatarData, escaparHtml } from '../utilidades.js';
import { barraDoTopo, linhaDeValor, vazio, icone, etiquetaDeSituacao } from '../interface/index.js';
import { linhaDaCobranca } from './despesas.js';
import { linhaDoDiaDeTrabalho } from './diaristas.js';

/** Linha de um valor a receber: diárias abrem o evento; ganhos levam à tela de ganhos */
function linhaAReceber(item) {
  const evento = item.origem === 'evento';
  return `<a class="row-item" href="${evento ? '#/evento/' + item.id : '#/ganhos'}">
    <span class="dot" style="background:${corDaFonte(item.fonteId)}"></span>
    <div class="main"><div class="t">${escaparHtml(item.titulo)}</div><div class="s">${escaparHtml(nomeDaFonte(item.fonteId))} · ${item.previsto ? 'previsto para ' + formatarData(item.previsto) : 'sem data prevista'}</div></div>
    <div class="end"><div class="v num ${item.atrasado ? 'neg' : 'warn'}">${emReais(item.valor)}</div>${etiquetaDeSituacao(item.atrasado ? 'atrasado' : item.agendado ? (evento ? 'agendada' : 'agendado') : 'aReceber')}</div></a>`;
}

export function renderizar() {
  const previsao = previsaoDoMes();
  const linhas = previsao.aReceber.map(linhaAReceber).join('');
  const colunas = previsao.porFonte.length >= 3 ? 3 : 2;

  return `${barraDoTopo('Previsão do mês', '#/mais')}
  <p class="muted small mb">Estimativa até ${formatarData(previsao.fim)}. Valores previstos só viram saldo quando forem recebidos.</p>
  <div class="card">
    ${linhaDeValor('Saldo atual (disponível)', emReais(previsao.saldo))}
    ${linhaDeValor('<span class="pos">+ Previsto para receber</span>', emReais(previsao.previsto))}
    ${linhaDeValor('<span class="neg">− Despesas futuras</span>', emReais(previsao.despesasDoSaldo))}
    ${previsao.totalDiariasAPagar ? linhaDeValor('<span class="neg">− Diárias a pagar (diaristas)</span>', emReais(previsao.totalDiariasAPagar)) : ''}
    ${linhaDeValor('<span class="warn">− Separação prevista (reservas)</span>', emReais(previsao.separacao))}
    <div class="kv total big-total"><span class="k">Saldo estimado no fim do mês</span><span class="num ${previsao.estimado < 0 ? 'neg' : ''}">${emReais(previsao.estimado)}</span></div>
  </div>
  <div class="card mt">
    <div class="between"><span class="muted">Se nada mais for recebido</span><b class="num ${previsao.semReceber < 0 ? 'neg' : ''}">${emReais(previsao.semReceber)}</b></div>
    <div class="dim small mt-xs">Saldo atual menos as despesas do mês${previsao.totalDiariasAPagar ? ' e as diárias a pagar' : ''}. ${previsao.semReceber < 0 ? 'Atenção: o saldo atual não cobre as contas.' : ''}</div>
  </div>

  <h2>Previsto para receber <span class="num warn">${emReais(previsao.previsto)}</span></h2>
  ${previsao.porFonte.length ? `<div class="grid${colunas}">${previsao.porFonte.map(grupo => `<div class="card stat"><div class="label"><i class="dot" style="background:${grupo.cor}"></i> ${escaparHtml(grupo.rotulo)}</div><div class="val num">${emReais(grupo.valor)}</div></div>`).join('')}</div>` : ''}
  <div class="list mt">${linhas || vazio('Nada previsto para receber até o fim do mês.')}</div>

  <h2>Separação prevista dos recebimentos</h2>
  <div class="card">${previsao.porCategoria.length
    ? previsao.porCategoria.map(categoria => linhaDeValor(`<i class="dot" style="background:${categoria.cor}"></i>${escaparHtml(categoria.rotulo)}`, emReais(categoria.valor))).join('') + linhaDeValor('Total', emReais(previsao.separacao), 'total')
    : vazio('Você não separa parte dos ganhos. Dá para configurar em Minhas configurações.')}</div>

  <h2>Contas até o fim do mês <span class="num neg">${emReais(previsao.despesasDoSaldo + previsao.despesasDeOutrasContas)}</span></h2>
  <div class="list">${previsao.cobrancas.length ? previsao.cobrancas.map(linhaDaCobranca).join('') : vazio('Nenhuma despesa pendente até o fim do mês.')}</div>
  ${previsao.diariasAPagar.length ? `<h2>Diárias a pagar até o fim do mês <span class="num neg">${emReais(previsao.totalDiariasAPagar)}</span></h2>
  <div class="list">${previsao.diariasAPagar.map(dia => linhaDoDiaDeTrabalho(dia)).join('')}</div>` : ''}
  ${previsao.despesasDeOutrasContas ? `<p class="dim small mt-xs">${icone('info', 14)} ${emReais(previsao.despesasDeOutrasContas)} serão pagos com valores separados/reserva e não reduzem o saldo disponível.</p>` : ''}`;
}
