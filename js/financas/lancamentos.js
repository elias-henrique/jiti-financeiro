// Números e lançamentos que a Calculadora Financeira mostra: os indicadores (saldo, a receber, futuro,
// recebido, gasto) e a lista de ganhos e gastos de um período, pagos ou não, para consultar e somar.
import { listar } from '../dados/estado.js';
import { dentroDoPeriodo, somar, hoje, formatarData } from '../utilidades.js';
import { COR } from '../cores.js';
import { saldos, fluxos } from './saldos.js';
import { aReceber } from './previsao.js';
import { nomeDaFonte, corDaFonte } from './fontes.js';
import { nomeDaCategoriaDeDespesa, corDaCategoriaDeDespesa } from './categorias.js';
import { nomeDaPessoa, diaCancelado, diaAgendado } from './diaristas.js';

/** Situações de um lançamento, na ordem dos filtros */
export const SITUACOES_DO_LANCAMENTO = { recebido: 'Recebido', aReceber: 'A receber', agendado: 'Agendado', pago: 'Pago', aPagar: 'A pagar' };

/**
 * Indicadores da calculadora:
 *   saldo     saldo disponível hoje (o mesmo da tela inicial)
 *   aReceber  trabalho já feito que ainda não foi pago
 *   futuro    o que ainda vai receber por trabalhos agendados (depois de hoje)
 *   recebido  o que entrou no período
 *   gasto     o que foi pago no período (contas e diárias)
 *   sobrou    recebido − gasto no período
 */
export function indicadoresDaCalculadora(p) {
  const pendentes = aReceber(), fluxo = fluxos(p);
  return {
    saldo: saldos().livre,
    aReceber: somar(pendentes.filter(item => !item.agendado), item => item.valor),
    futuro: somar(pendentes.filter(item => item.agendado), item => item.valor),
    recebido: fluxo.recebido,
    gasto: fluxo.pagas,
    sobrou: fluxo.recebido - fluxo.pagas,
  };
}

/**
 * Ganhos e gastos do período, do mais novo ao mais antigo. Cada item:
 * { chave, data, titulo, detalhe, valor (centavos: + entrada, − saída), situacao (chave de SITUACOES_DO_LANCAMENTO),
 *   categoria (chave para o filtro), rotuloDaCategoria, cor }
 * A data é a do pagamento (pagos e recebidos), do vencimento (contas a pagar) ou do dia do trabalho (a receber e diárias a pagar).
 * comDiaristas: inclui as diárias ainda não pagas a quem trabalha para o usuário (as pagas sempre entram: saíram do saldo;
 * as canceladas e não pagas nunca entram).
 */
export function lancamentosDoPeriodo(p, { comDiaristas = true, dataHoje = hoje() } = {}) {
  const itens = [];
  const daFonte = id => ({ categoria: 'fonte:' + (id || ''), rotuloDaCategoria: nomeDaFonte(id), cor: corDaFonte(id) });
  for (const ganho of listar('incomes')) {
    if (ganho.status !== 'recebido' || !dentroDoPeriodo(ganho.data, p)) continue;
    itens.push({ chave: 'ganho:' + ganho.id, data: ganho.data, titulo: ganho.descricao || nomeDaFonte(ganho.sourceId), detalhe: nomeDaFonte(ganho.sourceId), valor: ganho.valor, situacao: 'recebido', ...daFonte(ganho.sourceId) });
  }
  for (const item of aReceber()) {
    if (!dentroDoPeriodo(item.data, p)) continue;
    const detalhe = nomeDaFonte(item.fonteId) + (item.previsto ? ' · previsto para ' + formatarData(item.previsto) : '');
    itens.push({ chave: item.origem + ':' + item.id, data: item.data, titulo: item.titulo, detalhe, valor: item.valor, situacao: item.agendado ? 'agendado' : 'aReceber', ...daFonte(item.fonteId) });
  }
  for (const cobranca of listar('bills')) {
    const paga = cobranca.status === 'paga';
    if (!paga && cobranca.status !== 'pendente') continue;
    const data = paga ? cobranca.pagoEm : cobranca.venc;
    if (!dentroDoPeriodo(data, p)) continue;
    const categoria = nomeDaCategoriaDeDespesa(cobranca.categoriaId);
    itens.push({ chave: 'cobranca:' + cobranca.id, data, titulo: cobranca.nome, detalhe: categoria + (paga ? '' : ' · vence ' + formatarData(cobranca.venc)), valor: -(paga ? cobranca.pagoValor : cobranca.valor), situacao: paga ? 'pago' : 'aPagar',
      categoria: 'categoria:' + (cobranca.categoriaId || ''), rotuloDaCategoria: categoria, cor: corDaCategoriaDeDespesa(cobranca.categoriaId) });
  }
  for (const dia of listar('workdays')) {
    const pago = dia.status === 'pago';
    if (!pago && (!comDiaristas || diaCancelado(dia))) continue;
    const data = pago ? dia.pagoEm : dia.data;
    if (!dentroDoPeriodo(data, p)) continue;
    itens.push({ chave: 'diaria:' + dia.id, data, titulo: 'Diária de ' + nomeDaPessoa(dia.workerId), detalhe: `${dia.funcao || 'Diarista'} · trabalho em ${formatarData(dia.data)}`, valor: -dia.valor,
      situacao: pago ? 'pago' : diaAgendado(dia, dataHoje) ? 'agendado' : 'aPagar', categoria: 'diaristas', rotuloDaCategoria: 'Diaristas', cor: COR.violeta });
  }
  return itens.sort((a, b) => b.data.localeCompare(a.data));
}
