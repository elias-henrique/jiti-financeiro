// O que ainda vai entrar e sair: valores a receber, avisos e a previsão para o fim do mês.
import { listar } from '../dados/estado.js';
import { DATA_MAXIMA, hoje, somarDias, fimDoMes, somar, diaRelativo, formatarData } from '../utilidades.js';
import { saldos } from './saldos.js';
import { resumoDoPagamento, ganhoAtrasado } from './eventos.js';
import { nomeDaFonte, corDaFonte, atividadeDoEvento } from './fontes.js';
import { categoriasAtivas } from './distribuicao.js';
import { diariasAPagarAte, nomeDaPessoa, diasDeTrabalho, diaAPagar, pagamentoDoDiaAtrasado } from './diaristas.js';

/**
 * Tudo o que ainda não foi recebido: o restante das diárias não canceladas e os ganhos "a receber".
 * Cada item: { origem: 'evento' | 'ganho', id, titulo, data (dia do trabalho), previsto (previsão informada
 * ou ''), quando (previsto ou, sem previsão, a data), atrasado, agendado, valor, fonteId, semDist }.
 * agendado: o trabalho é depois de hoje (ainda não foi feito). Esses entram na previsão do mês, mas não no
 * "A receber" das telas, que só soma o que já foi trabalhado.
 * ate: só os itens cujo "quando" vai até essa data.
 */
export function aReceber(ate = DATA_MAXIMA) {
  const itens = [];
  for (const evento of listar('events')) {
    if (evento.status === 'cancelado') continue;
    const { restante, atrasado, agendada } = resumoDoPagamento(evento);
    const previsto = evento.previsto || '';
    if (restante > 0 && (previsto || evento.data) <= ate) itens.push({ origem: 'evento', id: evento.id, titulo: evento.nome, data: evento.data, previsto, quando: previsto || evento.data, atrasado, agendado: agendada, valor: restante, fonteId: atividadeDoEvento(evento), semDist: false });
  }
  const dataHoje = hoje();
  for (const ganho of listar('incomes')) {
    if (ganho.status !== 'pendente') continue;
    const previsto = ganho.previsto || '';
    if ((previsto || ganho.data) <= ate) itens.push({ origem: 'ganho', id: ganho.id, titulo: ganho.descricao || nomeDaFonte(ganho.sourceId), data: ganho.data, previsto, quando: previsto || ganho.data, atrasado: ganhoAtrasado(ganho), agendado: ganho.data > dataHoje, valor: ganho.valor, fonteId: ganho.sourceId, semDist: !!ganho.semDist });
  }
  // Atrasados primeiro; depois pela data
  return itens.sort((a, b) => (b.atrasado - a.atrasado) || a.quando.localeCompare(b.quando));
}

/**
 * Avisos da tela inicial, dos mais urgentes aos informativos. Cada aviso:
 * { tipo: 'danger' | 'warn' | 'info' (também é a classe do CSS), ordem, titulo, texto, detalhe, valor (centavos ou null) }
 * e link (endereço) ou cobrancaId (abre a conta para pagar).
 * Valores a receber sem previsão de recebimento não geram aviso: não estão atrasados.
 */
export function avisos() {
  const dataHoje = hoje(), daquiATresDias = somarDias(dataHoje, 3), lista = [];
  for (const evento of listar('events')) {
    if (evento.status === 'cancelado') continue;
    const resumo = resumoDoPagamento(evento);
    if (resumo.atrasado) lista.push({ tipo: 'danger', ordem: 0, link: '#/evento/' + evento.id, titulo: 'Pagamento atrasado', texto: evento.nome, detalhe: `Previsto para ${formatarData(evento.previsto)}`, valor: resumo.restante });
  }
  for (const ganho of listar('incomes')) {
    if (ganhoAtrasado(ganho)) lista.push({ tipo: 'danger', ordem: 0, link: '#/ganhos', titulo: 'Pagamento atrasado', texto: ganho.descricao || nomeDaFonte(ganho.sourceId), detalhe: `Previsto para ${formatarData(ganho.previsto)}`, valor: ganho.valor });
  }
  for (const cobranca of listar('bills')) {
    if (cobranca.status !== 'pendente') continue;
    if (cobranca.venc < dataHoje) lista.push({ tipo: 'danger', ordem: 0, cobrancaId: cobranca.id, contaAtrasada: true, titulo: 'Conta atrasada', texto: cobranca.nome, detalhe: `Venceu ${diaRelativo(cobranca.venc)}`, valor: cobranca.valor });
    else if (cobranca.venc <= daquiATresDias) lista.push({ tipo: 'warn', ordem: 1, cobrancaId: cobranca.id, titulo: 'Conta perto do vencimento', texto: cobranca.nome, detalhe: `Vence ${diaRelativo(cobranca.venc)}`, valor: cobranca.valor });
  }
  // Quem já trabalhou para o usuário (antes de hoje) e ainda não recebeu: um aviso por pessoa.
  // Com previsão de pagamento, vale a previsão: para hoje ou depois ainda não gera aviso; vencida, o aviso fica vermelho.
  const devidosPorPessoa = new Map();
  for (const dia of diasDeTrabalho()) {
    if (!diaAPagar(dia) || (dia.previsto ? dia.previsto >= dataHoje : dia.data >= dataHoje)) continue;
    const item = devidosPorPessoa.get(dia.workerId) || { dias: 0, valor: 0, ultimo: dia.data, atrasado: '' };
    item.dias++; item.valor += dia.valor; item.ultimo = dia.data;
    if (pagamentoDoDiaAtrasado(dia, dataHoje) && (!item.atrasado || dia.previsto < item.atrasado)) item.atrasado = dia.previsto;
    devidosPorPessoa.set(dia.workerId, item);
  }
  for (const [workerId, item] of devidosPorPessoa) {
    const trabalhou = item.dias === 1 ? `Trabalhou ${diaRelativo(item.ultimo)}` : `${item.dias} dias de trabalho, o último ${diaRelativo(item.ultimo)}`;
    lista.push({ tipo: item.atrasado ? 'danger' : 'warn', ordem: item.atrasado ? 0 : 1, link: '#/diaristas', titulo: 'Diária a pagar', texto: nomeDaPessoa(workerId),
      detalhe: item.atrasado ? `Pagamento previsto para ${formatarData(item.atrasado)}` : trabalhou, valor: item.valor });
  }
  return lista.sort((a, b) => a.ordem - b.ordem);
}

/**
 * Previsão para o fim do mês, sem tratar valores previstos como dinheiro disponível:
 * estimado = saldo disponível + a receber − separação prevista − despesas pagas com o saldo disponível
 *            − diárias a pagar a quem trabalha para o usuário.
 */
export function previsaoDoMes() {
  const fim = fimDoMes(hoje()), saldo = saldos().livre;
  const pendentes = aReceber(fim);
  const categorias = categoriasAtivas();
  const porFonte = new Map();
  const porCategoria = new Map(categorias.map(categoria => [categoria.id, { rotulo: categoria.nome, cor: categoria.cor, valor: 0 }]));
  let separacao = 0;
  for (const item of pendentes) {
    const grupo = porFonte.get(item.fonteId) || { rotulo: nomeDaFonte(item.fonteId), cor: corDaFonte(item.fonteId), valor: 0 };
    grupo.valor += item.valor;
    porFonte.set(item.fonteId, grupo);
    if (item.semDist) continue;
    for (const categoria of categorias) {
      const parte = Math.floor(item.valor * categoria.pct / 100);
      separacao += parte;
      porCategoria.get(categoria.id).valor += parte;
    }
  }
  const cobrancas = listar('bills').filter(cobranca => cobranca.status === 'pendente' && cobranca.venc <= fim).sort((a, b) => a.venc.localeCompare(b.venc));
  const pagaComSaldo = cobranca => (cobranca.conta || 'livre') === 'livre';
  const despesasDoSaldo = somar(cobrancas.filter(pagaComSaldo), cobranca => cobranca.valor);
  const despesasDeOutrasContas = somar(cobrancas.filter(cobranca => !pagaComSaldo(cobranca)), cobranca => cobranca.valor);
  const previsto = somar(pendentes, item => item.valor);
  // Diárias de quem trabalha para o usuário que ainda não foram pagas (até o fim do mês): saem do saldo disponível
  const diariasAPagar = diariasAPagarAte(fim), totalDiariasAPagar = somar(diariasAPagar, dia => dia.valor);
  return {
    fim, saldo, previsto, aReceber: pendentes, separacao, cobrancas, despesasDoSaldo, despesasDeOutrasContas, diariasAPagar, totalDiariasAPagar,
    porFonte: [...porFonte.values()].sort((a, b) => b.valor - a.valor),
    porCategoria: [...porCategoria.values()],
    estimado: saldo + previsto - separacao - despesasDoSaldo - totalDiariasAPagar,
    semReceber: saldo - despesasDoSaldo - totalDiariasAPagar,
  };
}
