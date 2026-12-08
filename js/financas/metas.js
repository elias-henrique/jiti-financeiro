// Metas: reserva de emergência e investimentos.
import { listar, configuracoes } from '../dados/estado.js';
import { hoje, somarMeses, inicioDoMes, periodo, dentroDoPeriodo, somar } from '../utilidades.js';
import { saldos, historicoDaConta } from './saldos.js';
import { percentualPara } from './distribuicao.js';
import { despesasEssenciaisPorMes } from './despesas.js';

/** Meses para completar a reserva na sugestão de "quanto guardar por mês" */
const MESES_PARA_COMPLETAR_A_RESERVA = 12;
/** Teto do percentual sugerido para a reserva */
const PERCENTUAL_SUGERIDO_MAXIMO = 50;

const recebidoNoPeriodo = p => somar(listar('incomes').filter(ganho => ganho.status === 'recebido' && dentroDoPeriodo(ganho.data, p)), ganho => ganho.valor);

/** Média mensal recebida nos últimos 3 meses completos que tiveram ganhos (ou o mês atual, se ainda não há histórico) */
export function mediaMensalDeGanhos() {
  const dataHoje = hoje();
  let total = 0, mesesComGanhos = 0;
  for (let i = 1; i <= 3; i++) {
    const recebido = recebidoNoPeriodo(periodo('mes', somarMeses(inicioDoMes(dataHoje), -i)));
    if (recebido > 0) { total += recebido; mesesComGanhos++; }
  }
  if (!mesesComGanhos) return recebidoNoPeriodo(periodo('mes', dataHoje));
  return Math.round(total / mesesComGanhos);
}

/** Reserva de emergência: meta, progresso, quanto falta e sugestões (meta de 3 ou 6 meses de despesas essenciais; percentual) */
export function situacaoDaReserva(saldo = saldos()) {
  const meta = configuracoes().metaReserva || 0, guardado = saldo.reserva, essencialPorMes = despesasEssenciaisPorMes();
  const falta = Math.max(0, meta - guardado);
  const mediaDeGanhos = mediaMensalDeGanhos();
  const porMes = falta ? Math.ceil(falta / MESES_PARA_COMPLETAR_A_RESERVA) : 0;
  return {
    meta, guardado, falta, essencialPorMes, mediaDeGanhos, porMes,
    percentual: percentualPara('reserva'),
    percentualSugerido: mediaDeGanhos && falta ? Math.min(PERCENTUAL_SUGERIDO_MAXIMO, Math.ceil(porMes / mediaDeGanhos * 100)) : 0,
    progresso: meta ? Math.min(1, guardado / meta) : 0,
    sugestao3Meses: essencialPorMes * 3, sugestao6Meses: essencialPorMes * 6,
    completa: meta > 0 && guardado >= meta,
  };
}

/** Investimentos: total, saldo de cada um, aportes do mês (sem rendimentos), meta mensal e percentual automático */
export function situacaoDosInvestimentos(saldo = saldos()) {
  const mesAtual = periodo('mes', hoje());
  const aportesNoMes = somar(historicoDaConta('invest').filter(item => dentroDoPeriodo(item.data, mesAtual) && item.valor > 0 && item.tipo !== 'inv-rend'), item => item.valor);
  return { total: saldo.invest, porInvestimento: saldo.porInvestimento, aportesNoMes, meta: configuracoes().metaInvestMensal || 0, percentual: percentualPara('invest') };
}
