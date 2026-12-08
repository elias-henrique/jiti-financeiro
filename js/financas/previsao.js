// O que ainda vai entrar e sair: valores a receber, avisos e a previsão para o fim do mês.
import { listar } from '../dados/estado.js';
import { DATA_MAXIMA, hoje, somarDias, fimDoMes, somar, emReais, diaRelativo } from '../utilidades.js';
import { saldos } from './saldos.js';
import { resumoDoPagamento } from './eventos.js';
import { nomeDaFonte, corDaFonte, atividadeDoEvento } from './fontes.js';
import { categoriasAtivas } from './distribuicao.js';

/**
 * Tudo o que ainda não foi recebido até a data: o restante dos eventos não cancelados e os ganhos pendentes.
 * origem: 'evento' | 'ganho'.
 */
export function aReceber(ate = DATA_MAXIMA) {
  const itens = [];
  for (const evento of listar('events')) {
    if (evento.status === 'cancelado' || evento.data > ate) continue;
    const { restante } = resumoDoPagamento(evento);
    if (restante > 0) itens.push({ origem: 'evento', id: evento.id, titulo: evento.nome, data: evento.data, valor: restante, fonteId: atividadeDoEvento(evento), semDist: false });
  }
  for (const ganho of listar('incomes')) {
    if (ganho.status === 'pendente' && ganho.data <= ate) itens.push({ origem: 'ganho', id: ganho.id, titulo: ganho.descricao || nomeDaFonte(ganho.sourceId), data: ganho.data, valor: ganho.valor, fonteId: ganho.sourceId, semDist: !!ganho.semDist });
  }
  return itens.sort((a, b) => a.data.localeCompare(b.data));
}

/**
 * Avisos da tela inicial, dos mais urgentes aos informativos.
 * tipo: 'danger' | 'warn' | 'info' (também é a classe do CSS). Avisos de cobrança trazem cobrancaId; os outros, link.
 */
export function avisos() {
  const dataHoje = hoje(), daquiAUmaSemana = somarDias(dataHoje, 7), daquiATresDias = somarDias(dataHoje, 3), lista = [];
  for (const evento of listar('events')) {
    if (evento.status === 'cancelado') continue;
    const resumo = resumoDoPagamento(evento);
    if (resumo.atrasado) lista.push({ tipo: 'danger', ordem: 0, link: '#/evento/' + evento.id, texto: `Pagamento atrasado: ${evento.nome} — falta ${emReais(resumo.restante)}` });
    if (evento.status === 'confirmado' && evento.data >= dataHoje && evento.data <= daquiAUmaSemana) lista.push({ tipo: 'info', ordem: 2, link: '#/evento/' + evento.id, texto: `${nomeDaFonte(atividadeDoEvento(evento))} ${diaRelativo(evento.data)}${evento.hora ? ' às ' + evento.hora : ''}: ${evento.nome}` });
  }
  for (const ganho of listar('incomes')) {
    if (ganho.status === 'pendente' && ganho.data < dataHoje) lista.push({ tipo: 'warn', ordem: 1, link: '#/ganhos', texto: `Recebimento atrasado: ${ganho.descricao || nomeDaFonte(ganho.sourceId)} — ${emReais(ganho.valor)}` });
  }
  for (const cobranca of listar('bills')) {
    if (cobranca.status !== 'pendente') continue;
    if (cobranca.venc < dataHoje) lista.push({ tipo: 'danger', ordem: 0, cobrancaId: cobranca.id, contaAtrasada: true, texto: `Conta atrasada: ${cobranca.nome} — ${emReais(cobranca.valor)}` });
    else if (cobranca.venc <= daquiATresDias) lista.push({ tipo: 'warn', ordem: 1, cobrancaId: cobranca.id, texto: `${cobranca.nome} vence ${diaRelativo(cobranca.venc)} — ${emReais(cobranca.valor)}` });
  }
  return lista.sort((a, b) => a.ordem - b.ordem);
}

/**
 * Previsão para o fim do mês, sem tratar valores previstos como dinheiro disponível:
 * estimado = saldo disponível + a receber − separação prevista − despesas pagas com o saldo disponível.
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
  return {
    fim, saldo, previsto, aReceber: pendentes, separacao, cobrancas, despesasDoSaldo, despesasDeOutrasContas,
    porFonte: [...porFonte.values()].sort((a, b) => b.valor - a.valor),
    porCategoria: [...porCategoria.values()],
    estimado: saldo + previsto - separacao - despesasDoSaldo,
    semReceber: saldo - despesasDoSaldo,
  };
}
