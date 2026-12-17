// Contas e saldos. Para onde o dinheiro vai (estes nomes de conta ficam gravados nos dados):
//   livre      → saldo disponível para uso
//   reserva    → reserva de emergência
//   invest     → investimentos
//   aloc:<id>  → valor separado de uma categoria de distribuição (ex.: doações)
//   ext        → fora do app (entradas externas e gastos diretos)
//
// Os saldos são sempre CALCULADOS a partir de: ganhos recebidos (com a distribuição gravada),
// cobranças pagas, diárias pagas a quem trabalha para o usuário e movimentações manuais.
// Valores previstos ou pendentes nunca entram.
import { listar, obter, configuracoes, memorizar } from '../dados/estado.js';
import { DATA_MAXIMA, dentroDoPeriodo, somar, formatarData } from '../utilidades.js';
import { COR } from '../cores.js';
import { categoriasDeDistribuicao, contaDaParte, corDaCategoria } from './distribuicao.js';
import { nomeDaFonte, corDaFonte } from './fontes.js';
import { nomeDaCategoriaDeDespesa } from './categorias.js';
import { nomeDaPessoa } from './diaristas.js';

export const ROTULOS_DE_MOVIMENTACAO = {
  'res-dep': 'Depósito na reserva', 'res-ret': 'Retirada da reserva',
  'inv-aporte': 'Aporte', 'inv-ret': 'Resgate', 'inv-rend': 'Rendimento', 'inv-perda': 'Desvalorização',
  'liberar': 'Uso de valor separado', 'ajuste': 'Ajuste',
};

/** Nome de uma conta para exibir */
export function nomeDaConta(conta) {
  if (!conta || conta === 'livre') return 'Saldo disponível';
  if (conta === 'reserva') return 'Reserva de emergência';
  if (conta === 'invest') return 'Investimentos';
  if (conta === 'ext') return 'Externo';
  if (conta.startsWith('aloc:')) return 'Separado: ' + (obter('allocations', conta.slice(5))?.nome || 'categoria excluída');
  return conta;
}

/** Contas que podem pagar uma despesa, como opções [conta, rótulo] */
export function contasParaPagamento() {
  return [['livre', 'Saldo disponível'],
    ...categoriasDeDistribuicao().filter(categoria => categoria.destino === 'separado').map(categoria => ['aloc:' + categoria.id, 'Valor separado: ' + categoria.nome]),
    ['reserva', 'Reserva de emergência']];
}

function calcularSaldos(ate) {
  const saldo = { livre: configuracoes().saldoInicial || 0, reserva: 0, invest: 0 };
  const porInvestimento = {};
  const lancar = (conta, valor, investId) => {
    saldo[conta] = (saldo[conta] || 0) + valor;
    if (conta === 'invest') {
      const chave = investId && obter('investments', investId) ? investId : 'geral';
      porInvestimento[chave] = (porInvestimento[chave] || 0) + valor;
    }
  };
  for (const ganho of listar('incomes')) {
    if (ganho.status !== 'recebido' || ganho.data > ate) continue;
    let resto = ganho.valor;
    for (const parte of ganho.dist || []) { lancar(contaDaParte(parte), parte.valor, parte.investId); resto -= parte.valor; }
    lancar('livre', resto);
  }
  for (const cobranca of listar('bills')) {
    if (cobranca.status === 'paga' && cobranca.pagoEm <= ate) lancar(cobranca.conta || 'livre', -cobranca.pagoValor);
  }
  // Diárias pagas a quem trabalha para o usuário: saem do saldo disponível
  for (const dia of listar('workdays')) {
    if (dia.status === 'pago' && dia.pagoEm <= ate) lancar('livre', -dia.valor);
  }
  for (const movimentacao of listar('moves')) {
    if (movimentacao.data > ate) continue;
    if (movimentacao.de !== 'ext') lancar(movimentacao.de, -movimentacao.valor, movimentacao.investId);
    if (movimentacao.para !== 'ext') lancar(movimentacao.para, movimentacao.valor, movimentacao.investId);
  }
  saldo.porInvestimento = porInvestimento;
  saldo.separado = somar(Object.keys(saldo).filter(conta => conta.startsWith('aloc:')), conta => saldo[conta]);
  saldo.reservado = saldo.reserva + saldo.invest + saldo.separado;
  return saldo;
}

/**
 * Saldo de cada conta até a data (inclusive). Sem data: tudo o que foi registrado.
 * Retorna { livre, reserva, invest, 'aloc:<id>'…, porInvestimento, separado, reservado }.
 */
export const saldos = (ate = DATA_MAXIMA) => memorizar('saldos' + ate, () => calcularSaldos(ate));

/** Entradas e saídas efetivas de um período (porCategoria: o que foi separado, por categoria) */
export function fluxos(p) {
  const fluxo = { recebido: 0, pagas: 0, despesas: 0, aPagar: 0, livre: 0, porCategoria: new Map() };
  for (const ganho of listar('incomes')) {
    if (ganho.status !== 'recebido' || !dentroDoPeriodo(ganho.data, p)) continue;
    fluxo.recebido += ganho.valor;
    let resto = ganho.valor;
    for (const parte of ganho.dist || []) {
      resto -= parte.valor;
      const item = fluxo.porCategoria.get(parte.allocId) || { rotulo: obter('allocations', parte.allocId)?.nome || parte.nome, cor: corDaCategoria(parte.allocId), valor: 0 };
      item.valor += parte.valor;
      fluxo.porCategoria.set(parte.allocId, item);
    }
    fluxo.livre += resto;
  }
  for (const cobranca of listar('bills')) {
    const paga = cobranca.status === 'paga';
    if (paga && dentroDoPeriodo(cobranca.pagoEm, p)) fluxo.pagas += cobranca.pagoValor;
    if (dentroDoPeriodo(cobranca.venc, p)) {
      fluxo.despesas += paga ? cobranca.pagoValor : cobranca.valor;
      if (!paga) fluxo.aPagar += cobranca.valor;
    }
  }
  // Diárias de quem trabalha para o usuário: despesa do dia trabalhado; "paga" no dia do pagamento.
  // Dia cancelado e não pago não é despesa.
  for (const dia of listar('workdays')) {
    const pago = dia.status === 'pago';
    if (!pago && dia.andamento === 'cancelado') continue;
    if (pago && dentroDoPeriodo(dia.pagoEm, p)) fluxo.pagas += dia.valor;
    if (dentroDoPeriodo(dia.data, p)) {
      fluxo.despesas += dia.valor;
      if (!pago) fluxo.aPagar += dia.valor;
    }
  }
  return fluxo;
}

/** Tudo o que entrou e saiu de uma conta (reserva, investimentos, separados), do mais novo ao mais antigo */
export function historicoDaConta(conta) {
  const historico = [];
  for (const ganho of listar('incomes')) {
    if (ganho.status !== 'recebido') continue;
    for (const parte of ganho.dist || []) {
      if (contaDaParte(parte) === conta) historico.push({ data: ganho.data, valor: parte.valor, tipo: 'auto', investId: parte.investId, ganhoId: ganho.id, descricao: `${String(parte.pct).replace('.', ',')}% de ${ganho.descricao || nomeDaFonte(ganho.sourceId)}` });
    }
  }
  for (const cobranca of listar('bills')) {
    if (cobranca.status === 'paga' && (cobranca.conta || 'livre') === conta) historico.push({ data: cobranca.pagoEm, valor: -cobranca.pagoValor, tipo: 'conta', cobrancaId: cobranca.id, descricao: 'Pagamento: ' + cobranca.nome });
  }
  for (const movimentacao of listar('moves')) {
    const descricao = movimentacao.desc || ROTULOS_DE_MOVIMENTACAO[movimentacao.tipo] || 'Movimentação';
    const item = { data: movimentacao.data, tipo: movimentacao.tipo, investId: movimentacao.investId, movimentacaoId: movimentacao.id, descricao };
    if (movimentacao.para === conta) historico.push({ ...item, valor: movimentacao.valor });
    if (movimentacao.de === conta) historico.push({ ...item, valor: -movimentacao.valor });
  }
  return historico.sort((a, b) => b.data.localeCompare(a.data));
}

/**
 * Extrato: todas as movimentações efetivas de um período, da mais nova para a mais antiga.
 * tipo: 'entrada' | 'saida' | 'transferencia'. filtro/rotuloDoFiltro agrupam por fonte, categoria ou transferência.
 */
export function extrato(p) {
  const itens = [];
  for (const ganho of listar('incomes')) {
    if (ganho.status !== 'recebido' || !dentroDoPeriodo(ganho.data, p)) continue;
    const fonte = nomeDaFonte(ganho.sourceId);
    itens.push({ data: ganho.data, tipo: 'entrada', valor: ganho.valor, titulo: ganho.descricao || fonte, detalhe: fonte, filtro: 'fonte:' + ganho.sourceId, rotuloDoFiltro: fonte, cor: corDaFonte(ganho.sourceId), ganhoId: ganho.id });
  }
  for (const cobranca of listar('bills')) {
    if (cobranca.status !== 'paga' || !dentroDoPeriodo(cobranca.pagoEm, p)) continue;
    const categoria = nomeDaCategoriaDeDespesa(cobranca.categoriaId);
    const pagaComOutraConta = (cobranca.conta || 'livre') !== 'livre';
    itens.push({ data: cobranca.pagoEm, tipo: 'saida', valor: -cobranca.pagoValor, titulo: cobranca.nome, detalhe: categoria + (pagaComOutraConta ? ' · ' + nomeDaConta(cobranca.conta) : ''), filtro: 'categoria:' + (cobranca.categoriaId || ''), rotuloDoFiltro: categoria, cor: COR.vermelho, cobrancaId: cobranca.id });
  }
  for (const dia of listar('workdays')) {
    if (dia.status !== 'pago' || !dentroDoPeriodo(dia.pagoEm, p)) continue;
    itens.push({ data: dia.pagoEm, tipo: 'saida', valor: -dia.valor, titulo: 'Diária de ' + nomeDaPessoa(dia.workerId), detalhe: `${dia.funcao || 'Diarista'} · trabalhou em ${formatarData(dia.data)}`, filtro: 'diaristas', rotuloDoFiltro: 'Diaristas', cor: COR.violeta, diaDeTrabalhoId: dia.id });
  }
  for (const movimentacao of listar('moves')) {
    if (!dentroDoPeriodo(movimentacao.data, p)) continue;
    itens.push({ data: movimentacao.data, tipo: 'transferencia', valor: movimentacao.valor, titulo: movimentacao.desc || ROTULOS_DE_MOVIMENTACAO[movimentacao.tipo], detalhe: `${nomeDaConta(movimentacao.de)} → ${nomeDaConta(movimentacao.para)}`, filtro: 'transferencia', rotuloDoFiltro: 'Transferências', cor: COR.cinza, movimentacaoId: movimentacao.id });
  }
  return itens.sort((a, b) => b.data.localeCompare(a.data));
}
