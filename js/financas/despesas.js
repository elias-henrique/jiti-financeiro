// Despesas recorrentes: cada despesa gera suas cobranças (vencimentos) automaticamente.
import { listar, obter } from '../dados/estado.js';
import { hoje, somarDias, somarMeses, inicioDoMes, fimDoMes, somar } from '../utilidades.js';

export const FREQUENCIAS = { mensal: 'Mensal', semanal: 'Semanal', anual: 'Anual', unica: 'Única' };
/** Proteção contra laço infinito ao gerar ocorrências */
const LIMITE_DE_OCORRENCIAS = 2000;

/** Valor mensal equivalente de uma despesa (semanal × 52 ÷ 12; anual ÷ 12; única não conta) */
export const equivalenteMensal = despesa => (despesa.freq === 'mensal' ? despesa.valor
  : despesa.freq === 'semanal' ? Math.round(despesa.valor * 52 / 12)
  : despesa.freq === 'anual' ? Math.round(despesa.valor / 12) : 0);

/** Total mensal das despesas ativas marcadas como essenciais (base da reserva de emergência) */
export const despesasEssenciaisPorMes = () => somar(listar('expenses').filter(despesa => despesa.ativo && despesa.essencial), equivalenteMensal);

/** id da cobrança de uma despesa num vencimento. É sempre o mesmo, o que impede duplicatas. */
export const idDaCobranca = (despesa, vencimento) => despesa.id + '_' + vencimento;

/** n-ésima ocorrência a partir do primeiro vencimento (calculada sempre do início: o dia não se desloca) */
export function ocorrencia(despesa, n) {
  if (despesa.freq === 'semanal') return somarDias(despesa.inicio, 7 * n);
  if (despesa.freq === 'anual') return somarMeses(despesa.inicio, 12 * n);
  return somarMeses(despesa.inicio, n);
}

const criarCobranca = (despesa, vencimento) => ({
  id: idDaCobranca(despesa, vencimento), expenseId: despesa.id, nome: despesa.nome, categoriaId: despesa.categoriaId ?? null, valor: despesa.valor,
  venc: vencimento, status: 'pendente', conta: despesa.conta || 'livre', createdAt: new Date().toISOString(),
});

/** Até onde as cobranças são geradas: o fim do mês seguinte */
const horizontePadrao = () => fimDoMes(somarMeses(inicioDoMes(hoje()), 1));

/**
 * Operações que criam as próximas cobranças das despesas ativas, até o horizonte.
 * Não duplica: cada despesa guarda até onde já gerou (geradoAte) e cada cobrança tem id fixo (despesa_data).
 * Por isso uma cobrança excluída à mão não volta.
 */
export function cobrancasAGerar(horizonte = horizontePadrao()) {
  const operacoes = [];
  for (const despesa of listar('expenses')) {
    if (!despesa.ativo) continue;
    if (despesa.freq === 'unica') {
      if (!despesa.geradoAte) {
        if (!obter('bills', idDaCobranca(despesa, despesa.inicio))) operacoes.push({ tabela: 'bills', gravar: criarCobranca(despesa, despesa.inicio) });
        operacoes.push({ tabela: 'expenses', gravar: { ...despesa, geradoAte: despesa.inicio } });
      }
      continue;
    }
    const geradoAte = despesa.geradoAte || '';
    let ultimoGerado = geradoAte;
    for (let n = 0; n < LIMITE_DE_OCORRENCIAS; n++) {
      const vencimento = ocorrencia(despesa, n);
      if (vencimento > horizonte) break;
      if (vencimento <= geradoAte) continue;
      if (!obter('bills', idDaCobranca(despesa, vencimento))) operacoes.push({ tabela: 'bills', gravar: criarCobranca(despesa, vencimento) });
      ultimoGerado = vencimento;
    }
    if (ultimoGerado !== geradoAte) operacoes.push({ tabela: 'expenses', gravar: { ...despesa, geradoAte: ultimoGerado } });
  }
  return operacoes;
}
