// Testes das regras financeiras. Rodar em perfil de navegador LIMPO (usa o mesmo banco do app).
import { carregar, listar, obter, salvar, substituirTodosOsDados } from '../js/dados/estado.js';
import {
  percentualAtivo, resumoDoPagamento, aReceber, saldos, prepararGanho, fluxos, calcularDistribuicao, cobrancasAGerar,
  despesasEssenciaisPorMes, atividadesPorDiaria, atividadeDoEvento, previsaoDoMes,
} from '../js/financas/index.js';
import { lerDinheiro, somarMeses, hoje, somarDias, somar } from '../js/utilidades.js';

const linhas = [];
let falhas = 0;
const confere = (nome, obtido, esperado) => {
  const certo = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!certo) falhas++;
  linhas.push(`${certo ? 'OK  ' : 'FAIL'} ${nome}${certo ? '' : `  → obtido ${JSON.stringify(obtido)}, esperado ${JSON.stringify(esperado)}`}`);
};
/** Atalhos para montar operações de salvar */
const gravar = (tabela, registro) => ({ tabela, gravar: registro });
const excluir = (tabela, id) => ({ tabela, excluir: id });
const vencimentosGerados = operacoes => operacoes.filter(operacao => operacao.tabela === 'bills').map(operacao => operacao.gravar);

async function rodar() {
  await carregar();
  await substituirTodosOsDados({}); // começa do zero (com a configuração inicial)
  const dataHoje = hoje();

  // ---- utilidades ----
  confere('lerDinheiro 1.234,56', lerDinheiro('1.234,56'), 123456);
  confere('lerDinheiro 150', lerDinheiro('150'), 15000);
  confere('lerDinheiro 150.5', lerDinheiro('150.5'), 15050);
  confere('lerDinheiro R$ 1.500', lerDinheiro('R$ 1.500'), 150000);
  confere('lerDinheiro inválido', isNaN(lerDinheiro('abc')), true);
  confere('somarMeses 31/01 → 28/02', somarMeses('2026-01-31', 1), '2026-02-28');
  confere('somarMeses 31/01 +2 → 31/03', somarMeses('2026-01-31', 2), '2026-03-31');

  // ---- migração de dados antigos (diária global → por atividade) ----
  await substituirTodosOsDados({ settings: [{ id: 'main', diariaPadrao: 18000 }], sources: [{ id: 'garcom', nome: 'Garçom', tipo: 'garcom' }, { id: 'entregas', nome: 'Entregas', tipo: 'entrega' }] });
  confere('migração: diária vai para a atividade', [obter('sources', 'garcom').tipo, obter('sources', 'garcom').diaria, obter('sources', 'entregas').tipo], ['diaria', 18000, 'periodico']);
  await substituirTodosOsDados({});

  // ---- configuração inicial ----
  confere('atividade Garçom com diária R$150', [obter('sources', 'garcom').tipo, obter('sources', 'garcom').diaria], ['diaria', 15000]);
  confere('distribuição inicial 25%', percentualAtivo(), 25);

  // ---- diária + extras ----
  const evento = { id: 'ev1', sourceId: 'garcom', nome: 'Casamento', data: somarDias(dataHoje, -2), hora: '19:00', local: 'Salão', diaria: obter('sources', 'garcom').diaria, extras: [{ desc: 'Hora extra', valor: 3000 }, { desc: 'Gorjeta', valor: 2000 }], obs: '', status: 'realizado' };
  await salvar([gravar('events', evento)]);
  confere('total da diária = 200', resumoDoPagamento(evento).total, 20000);
  confere('diária pendente e atrasada', [resumoDoPagamento(evento).situacao, resumoDoPagamento(evento).atrasado], ['pendente', true]);
  confere('diária conta como a receber', aReceber().map(item => item.valor), [20000]);
  confere('saldo não inclui previsto', saldos().livre, 0);

  // ---- pagamento parcial ----
  const parcial = prepararGanho({ id: 'p1', sourceId: 'garcom', eventId: 'ev1', valor: 5000, data: dataHoje, status: 'recebido' });
  await salvar([gravar('incomes', parcial)]);
  confere('parcial: situação', resumoDoPagamento(evento).situacao, 'parcial');
  confere('parcial: restante', resumoDoPagamento(evento).restante, 15000);
  confere('parcial: distribuição 10/10/5%', parcial.dist.map(parte => parte.valor), [500, 500, 250]);
  const saldo = saldos();
  confere('parcial: saldos', [saldo.livre, saldo.reserva, saldo.invest, saldo['aloc:dizimo']], [3750, 500, 250, 500]);
  confere('parcial: a receber só o restante', aReceber().map(item => item.valor), [15000]);

  // ---- pagamento final: sem duplicar ----
  const final = prepararGanho({ id: 'p2', sourceId: 'garcom', eventId: 'ev1', valor: 15000, data: dataHoje, status: 'recebido' });
  await salvar([gravar('incomes', final)]);
  confere('pago: situação', resumoDoPagamento(evento).situacao, 'pago');
  confere('ganhos da diária = total (sem duplicar)', somar(listar('incomes').filter(ganho => ganho.eventId === 'ev1'), ganho => ganho.valor), 20000);
  confere('nada a receber', aReceber().length, 0);
  confere('recebido no mês', fluxos({ inicio: dataHoje, fim: dataHoje }).recebido, 20000);

  // ---- edição mantém os percentuais da época ----
  await salvar([gravar('allocations', { ...obter('allocations', 'dizimo'), pct: 20 })]);
  const finalEditado = prepararGanho({ ...final, valor: 10000 }, final);
  confere('edição usa % da época (10%)', finalEditado.dist[0].pct, 10);
  confere('edição recalcula valores', finalEditado.dist.map(parte => parte.valor), [1000, 1000, 500]);
  const outroGanho = prepararGanho({ id: 'x', sourceId: 'outros', valor: 10000, data: dataHoje, status: 'recebido' });
  confere('novo recebimento usa % atual (20%)', outroGanho.dist[0].valor, 2000);
  await salvar([gravar('allocations', { ...obter('allocations', 'dizimo'), pct: 10 })]);

  // ---- pendente não distribui; receber distribui uma vez ----
  const pendente = prepararGanho({ id: 'pen', sourceId: 'entregas', valor: 40000, data: somarDias(dataHoje, 3), status: 'pendente' });
  await salvar([gravar('incomes', pendente)]);
  confere('pendente sem distribuição', pendente.dist, undefined);
  const livreAntes = saldos().livre;
  const recebido = prepararGanho({ ...pendente, status: 'recebido', data: dataHoje }, pendente);
  await salvar([gravar('incomes', recebido)]);
  confere('recebido: +75% no saldo', saldos().livre - livreAntes, 30000);
  const salvoDeNovo = prepararGanho({ ...recebido }, recebido);
  confere('salvar de novo não recalcula a distribuição', salvoDeNovo.dist === recebido.dist, true);

  // ---- arredondamento: nunca passa do valor ----
  await salvar([gravar('allocations', { id: 'a33', nome: 'Teste', pct: 33.33, destino: 'separado', cor: '#fff', ativo: true })]);
  confere('soma da distribuição ≤ valor', somar(calcularDistribuicao(10001), parte => parte.valor) <= 10001, true);
  await salvar([excluir('allocations', 'a33')]);

  // ---- despesas recorrentes ----
  const academia = { id: 'acad', nome: 'Academia', valor: 9000, categoria: 'Saúde', inicio: '2026-01-31', freq: 'mensal', conta: 'livre', essencial: true, ativo: true, geradoAte: null };
  await salvar([gravar('expenses', academia)]);
  await salvar(cobrancasAGerar('2026-04-30'));
  confere('mensal: vencimentos com fim de mês', listar('bills').filter(cobranca => cobranca.expenseId === 'acad').map(cobranca => cobranca.venc).sort(), ['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30']);
  confere('gerar de novo não duplica', cobrancasAGerar('2026-04-30').length, 0);
  await salvar([excluir('bills', 'acad_2026-02-28')]);
  confere('cobrança excluída não volta', cobrancasAGerar('2026-04-30').length, 0);
  confere('próximo mês gera só 1', vencimentosGerados(cobrancasAGerar('2026-05-31')).map(cobranca => cobranca.venc), ['2026-05-31']);
  const lanche = { id: 'sem', nome: 'Lanche', valor: 1000, categoria: 'Alimentação', inicio: '2026-03-02', freq: 'semanal', conta: 'livre', essencial: false, ativo: true, geradoAte: null };
  await salvar([gravar('expenses', lanche)]);
  confere('semanal', vencimentosGerados(cobrancasAGerar('2026-03-20')).filter(cobranca => cobranca.expenseId === 'sem').map(cobranca => cobranca.venc), ['2026-03-02', '2026-03-09', '2026-03-16']);
  await salvar([excluir('expenses', 'sem')]);
  confere('essenciais por mês', despesasEssenciaisPorMes(), 9000);

  // ---- pagar despesa com valor separado (dízimo) ----
  const dizimoAntes = saldos()['aloc:dizimo'];
  const livreAntesDoDizimo = saldos().livre;
  await salvar([gravar('bills', { id: 'bd', expenseId: 'x', nome: 'Dízimo', valor: 1000, venc: dataHoje, status: 'paga', pagoEm: dataHoje, pagoValor: 1000, conta: 'aloc:dizimo' })]);
  confere('pagar com separado não mexe no disponível', saldos().livre, livreAntesDoDizimo);
  confere('pagar com separado desconta do separado', saldos()['aloc:dizimo'], dizimoAntes - 1000);
  await salvar([excluir('bills', 'bd')]);

  // ---- movimentações ----
  const livreAntesDoDeposito = saldos().livre;
  await salvar([gravar('moves', { id: 'm1', tipo: 'res-dep', valor: 1000, data: dataHoje, de: 'livre', para: 'reserva' })]);
  confere('depósito na reserva sai do disponível', [saldos().livre, saldos().reserva - 1000 >= 0], [livreAntesDoDeposito - 1000, true]);
  await salvar([gravar('moves', { id: 'm2', tipo: 'inv-rend', valor: 500, data: dataHoje, de: 'ext', para: 'invest' })]);
  confere('rendimento não mexe no disponível', saldos().livre, livreAntesDoDeposito - 1000);

  // ---- exclusão de recebimento atualiza tudo ----
  const antesDeExcluir = saldos();
  await salvar([excluir('incomes', 'p1')]);
  confere('excluir pagamento volta a parcial', resumoDoPagamento(evento).situacao, 'parcial');
  confere('excluir pagamento desconta 75% do disponível', antesDeExcluir.livre - saldos().livre, 3750);

  // ---- várias atividades por diária ----
  await salvar([gravar('sources', { id: 'diarista', nome: 'Diarista', tipo: 'diaria', diaria: 12000, cor: '#fff', ativo: true })]);
  confere('várias atividades por diária', atividadesPorDiaria().map(fonte => fonte.nome), ['Garçom', 'Diarista']);
  confere('diária antiga sem atividade usa a primeira', atividadeDoEvento({ id: 'z' }), 'garcom');
  await salvar([gravar('events', { id: 'ev3', sourceId: 'diarista', nome: 'Faxina', data: dataHoje, diaria: 12000, extras: [], status: 'confirmado' })]);
  confere('a receber pela atividade certa', aReceber().find(item => item.id === 'ev3').fonteId, 'diarista');
  await salvar([excluir('events', 'ev3')]);

  // ---- previsão ----
  await salvar([gravar('events', { id: 'ev2', nome: 'Aniversário', data: dataHoje, diaria: 15000, extras: [], status: 'confirmado' })]);
  const previsao = previsaoDoMes();
  confere('previsão: agrupada por atividade', previsao.porFonte.find(grupo => grupo.rotulo === 'Garçom').valor, 5000 + 15000);
  confere('previsão: estimado = saldo + previsto − separação − despesas', previsao.estimado, previsao.saldo + previsao.previsto - previsao.separacao - previsao.despesasDoSaldo);
  confere('previsão não altera o saldo', saldos().livre, previsao.saldo);

  linhas.push('', falhas ? `${falhas} FALHA(S)` : 'TODOS OS TESTES PASSARAM');
  document.getElementById('out').innerHTML = linhas.map(linha => `<span class="${linha.startsWith('FAIL') ? 'fail' : 'ok'}">${linha}</span>`).join('\n');
  document.title = falhas ? 'FALHOU' : 'PASSOU';
  enviarResultado(linhas.join('\n'));
}

// Envia o resultado ao servidor de testes, se houver (ignorado em servidores comuns)
const enviarResultado = texto => fetch('/__result', { method: 'POST', body: texto }).catch(() => {});
rodar().catch(erro => { document.getElementById('out').textContent = 'ERRO: ' + erro.stack; enviarResultado('ERRO: ' + erro.stack); });
