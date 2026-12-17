// Testes das regras financeiras. Rodar em perfil de navegador LIMPO (usa o mesmo banco do app).
import { carregar, listar, obter, salvar, substituirTodosOsDados, exportarDados, configuracoes } from '../js/dados/estado.js';
import {
  percentualAtivo, resumoDoPagamento, aReceber, avisos, saldos, prepararGanho, fluxos, calcularDistribuicao, cobrancasAGerar,
  despesasEssenciaisPorMes, atividadesPorDiaria, atividadeDoEvento, previsaoDoMes, ganhoAtrasado,
  listarFontes, fontesParaEscolher, nomeDaFonte, usosDaFonte,
  listarCategoriasDeDespesa, categoriasParaEscolher, nomeDaCategoriaDeDespesa, usosDaCategoria,
  quandoAcontece, duracao, lembretesDasDiarias, diariasParaConfirmar, contagemDaAgenda, configDosLembretes, proximasDiarias,
  listarPessoas, pessoaPeloNome, grupoDaData, resumoDosDiaristas, diasAPagarDaPessoa, jaMarcado, extrato,
  contaVazia, teclarNaConta, calcularConta, textoDaConta, contaTemOperacao, inserirValorNaConta, contaDaSoma, formatarResultado,
  indicadoresDaCalculadora, lancamentosDoPeriodo,
  situacaoDoDia, diaJaFeito, diaAgendado, diariaDoDia, diariasAPagarAte, resumoDoMesDosDiaristas, planilhaDosDiaristas, montarCsv,
} from '../js/financas/index.js';
import { lerDinheiro, somarMeses, hoje, somarDias, somar, moverNaOrdem, periodo, fimDoMes, deslocarReferencia, formatarData, diaRelativo } from '../js/utilidades.js';
import { compararVersoes, lerVersaoPublicada, situacaoDaAtualizacao, novidadesEmHtml, procurarAtualizacao } from '../js/atualizacao.js';
import { VERSAO_DO_APP } from '../js/versao.js';
import { esconderValores } from '../js/interface/privacidade.js';
import { emReais, emReaisCurto } from '../js/utilidades.js';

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
const atrasosNosAvisos = () => avisos().filter(aviso => aviso.titulo === 'Pagamento atrasado').map(aviso => aviso.valor);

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
  const tres = [{ id: 'a', ordem: 0 }, { id: 'b', ordem: 1 }, { id: 'c', ordem: 2 }];
  confere('moverNaOrdem: subir troca só os dois', moverNaOrdem(tres, 'b', -1).map(item => [item.id, item.ordem]), [['b', 0], ['a', 1]]);
  confere('moverNaOrdem: o primeiro não sobe', moverNaOrdem(tres, 'a', -1), []);
  confere('moverNaOrdem: o último não desce', moverNaOrdem(tres, 'c', 1), []);
  confere('moverNaOrdem: registros antigos sem ordem ganham ordem', moverNaOrdem([{ id: 'a' }, { id: 'b' }], 'a', 1).map(item => [item.id, item.ordem]), [['b', 0], ['a', 1]]);

  // ---- primeiro uso: nada de profissão ou dado pessoal pré-cadastrado ----
  confere('primeiro uso: nenhuma fonte de renda', listar('sources').length, 0);
  confere('primeiro uso: nenhuma categoria de despesa', listar('categories').length, 0);
  confere('primeiro uso: nenhuma separação de ganhos', [listar('allocations').length, percentualAtivo()], [0, 0]);
  confere('primeiro uso: configurações zeradas', [configuracoes().saldoInicial, configuracoes().metaReserva], [0, 0]);

  // ---- migração de dados antigos (diária global → por fonte) ----
  await substituirTodosOsDados({ settings: [{ id: 'main', diariaPadrao: 18000 }], sources: [{ id: 'garcom', nome: 'Garçom', tipo: 'garcom' }, { id: 'entregas', nome: 'Entregas', tipo: 'entrega' }], events: [{ id: 'antiga', nome: 'Festa antiga', data: '2025-05-01', diaria: 18000, extras: [], status: 'realizado' }] });
  confere('migração: diária vai para a fonte', [obter('sources', 'garcom').tipo, obter('sources', 'garcom').diaria, obter('sources', 'entregas').tipo], ['diaria', 18000, 'periodico']);
  confere('migração: fontes de quem já usa o app são mantidas', listarFontes().map(fonte => fonte.nome), ['Entregas', 'Garçom']);
  confere('migração: diária antiga sem fonte fica gravada na fonte por diária', obter('events', 'antiga').sourceId, 'garcom');
  await salvar([gravar('sources', { ...obter('sources', 'garcom'), excluido: true })]);
  confere('migração: excluir a fonte não muda a fonte da diária antiga', [atividadeDoEvento(obter('events', 'antiga')), nomeDaFonte(atividadeDoEvento(obter('events', 'antiga')))], ['garcom', 'Garçom']);

  // ---- migração: categoria em texto livre → cadastro de categorias ----
  const despesaAntiga = (id, nome, categoria) => ({ id, nome, valor: 1000, categoria, inicio: '2026-01-10', freq: 'mensal', conta: 'livre', essencial: false, ativo: true, geradoAte: null });
  await substituirTodosOsDados({
    expenses: [despesaAntiga('e1', 'Academia', 'Saúde'), despesaAntiga('e2', 'Remédio', ' saúde '), despesaAntiga('e3', 'Cinema', 'Lazer'), despesaAntiga('e4', 'Sem nada', '')],
    bills: [
      { id: 'e1_2026-01-10', expenseId: 'e1', nome: 'Academia', valor: 1000, venc: '2026-01-10', status: 'paga', pagoEm: '2026-01-10', pagoValor: 1000, conta: 'livre', categoria: 'Saúde' },
      { id: 'av1', expenseId: null, nome: 'Feira', valor: 3000, venc: '2026-01-12', status: 'paga', pagoEm: '2026-01-12', pagoValor: 3000, conta: 'livre', categoria: 'Mercado' },
    ],
  });
  const categoriaDe = (tabela, id) => nomeDaCategoriaDeDespesa(obter(tabela, id).categoriaId);
  confere('migração: uma categoria por nome (sem diferenciar maiúsculas)', listarCategoriasDeDespesa().map(categoria => categoria.nome).sort(), ['Lazer', 'Mercado', 'Saúde']);
  confere('migração: despesas apontam para a categoria', [categoriaDe('expenses', 'e1'), categoriaDe('expenses', 'e2'), categoriaDe('expenses', 'e3'), obter('expenses', 'e4').categoriaId], ['Saúde', 'Saúde', 'Lazer', null]);
  confere('migração: cobranças também', [categoriaDe('bills', 'e1_2026-01-10'), categoriaDe('bills', 'av1')], ['Saúde', 'Mercado']);
  confere('migração: o texto antigo sai do registro', [...listar('expenses'), ...listar('bills')].some(registro => 'categoria' in registro), false);
  confere('migração: nenhum lançamento perdido', [listar('expenses').length, listar('bills').length, somar(listar('bills'), cobranca => cobranca.pagoValor)], [4, 2, 4000]);
  const idsDasCategorias = listar('categories').map(categoria => categoria.id).sort();
  await substituirTodosOsDados(exportarDados());
  confere('migração: rodar de novo não duplica nada', listar('categories').map(categoria => categoria.id).sort(), idsDasCategorias);
  await substituirTodosOsDados({ categories: [{ id: 'c1', nome: 'Saúde', cor: '#fff', ordem: 0 }], expenses: [despesaAntiga('e1', 'Academia', 'SAÚDE')] });
  confere('migração: reaproveita a categoria já cadastrada', [listar('categories').length, obter('expenses', 'e1').categoriaId], [1, 'c1']);

  // ---- excluir categoria ou fonte em uso: some das opções, mas o histórico mantém o nome ----
  await salvar([gravar('categories', { ...obter('categories', 'c1'), excluido: true })]);
  confere('categoria excluída some da lista', listarCategoriasDeDespesa().length, 0);
  confere('categoria excluída mantém o nome nas despesas', nomeDaCategoriaDeDespesa('c1'), 'Saúde');
  confere('categoria excluída só aparece na despesa que já a usa', [categoriasParaEscolher('c1').length, categoriasParaEscolher(null).length], [1, 0]);
  confere('usos da categoria', usosDaCategoria('c1'), 1);
  confere('sem categoria', nomeDaCategoriaDeDespesa(null), 'Sem categoria');
  await salvar([
    gravar('sources', { id: 's1', nome: 'Salário', tipo: 'outro', cor: '#fff', ativo: true, ordem: 0 }),
    gravar('sources', { id: 's2', nome: 'Vendas', tipo: 'outro', cor: '#fff', ativo: false, ordem: 1 }),
    gravar('sources', { id: 's3', nome: 'Bico antigo', tipo: 'outro', cor: '#fff', ativo: true, ordem: 2, excluido: true }),
    gravar('incomes', { id: 'g1', sourceId: 's3', valor: 1000, data: dataHoje, status: 'recebido' }),
  ]);
  confere('fonte excluída some da lista', listarFontes().map(fonte => fonte.id), ['s1', 's2']);
  confere('fonte oculta e excluída só aparecem no registro que já as usa', [fontesParaEscolher(null).map(fonte => fonte.id), fontesParaEscolher('s3').map(fonte => fonte.id), fontesParaEscolher('s2').map(fonte => fonte.id)], [['s1'], ['s1', 's3'], ['s1', 's2']]);
  confere('fonte excluída mantém o nome nos ganhos', [nomeDaFonte('s3'), usosDaFonte('s3')], ['Bico antigo', 1]);

  // ---- cenário: fontes de renda e separação cadastradas pelo próprio usuário ----
  await substituirTodosOsDados({});
  await salvar([
    gravar('sources', { id: 'diarias', nome: 'Diárias', tipo: 'diaria', diaria: 15000, cor: '#a78bfa', ativo: true, ordem: 0 }),
    gravar('sources', { id: 'entregas', nome: 'Entregas', tipo: 'outro', cor: '#60a5fa', ativo: true, ordem: 1 }),
    gravar('sources', { id: 'outros', nome: 'Outras rendas', tipo: 'outro', cor: '#2dd4bf', ativo: true, ordem: 2 }),
    gravar('allocations', { id: 'ajuda', nome: 'Ajuda à família', pct: 10, destino: 'separado', cor: '#fbbf24', ativo: true, ordem: 0 }),
    gravar('allocations', { id: 'reserva', nome: 'Reserva de emergência', pct: 10, destino: 'reserva', cor: '#5ee49a', ativo: true, ordem: 1 }),
    gravar('allocations', { id: 'invest', nome: 'Investimentos', pct: 5, destino: 'invest', cor: '#60a5fa', ativo: true, ordem: 2 }),
  ]);
  confere('separação cadastrada: 25%', percentualAtivo(), 25);

  // ---- diária + extras; atraso só com previsão de pagamento vencida ----
  const evento = { id: 'ev1', sourceId: 'diarias', nome: 'Casamento', data: somarDias(dataHoje, -2), hora: '19:00', local: 'Salão', diaria: 15000, extras: [{ desc: 'Hora extra', valor: 3000 }, { desc: 'Adicional', valor: 2000 }], obs: '', status: 'realizado' };
  await salvar([gravar('events', evento)]);
  confere('total da diária = 200', resumoDoPagamento(evento).total, 20000);
  confere('diária já feita e sem previsão: a receber, não atrasada', [resumoDoPagamento(evento).situacao, resumoDoPagamento(evento).atrasado], ['pendente', false]);
  confere('sem previsão: nenhum aviso de atraso', atrasosNosAvisos(), []);
  await salvar([gravar('events', { ...evento, previsto: somarDias(dataHoje, -1) })]);
  confere('previsão de pagamento já passou: atrasada', resumoDoPagamento(obter('events', 'ev1')).atrasado, true);
  confere('previsão vencida gera aviso com o valor', atrasosNosAvisos(), [20000]);
  await salvar([gravar('events', { ...evento, previsto: dataHoje })]);
  confere('previsão para hoje: ainda não está atrasada', [resumoDoPagamento(obter('events', 'ev1')).atrasado, atrasosNosAvisos()], [false, []]);
  await salvar([gravar('events', { ...evento, status: 'cancelado', previsto: somarDias(dataHoje, -1) })]);
  confere('diária cancelada nunca fica atrasada', [resumoDoPagamento(obter('events', 'ev1')).atrasado, aReceber().length], [false, 0]);
  await salvar([gravar('events', evento)]);
  confere('diária conta como a receber', aReceber().map(item => item.valor), [20000]);
  confere('saldo não inclui o que ainda vai receber', saldos().livre, 0);

  // ---- pagamento parcial ----
  const parcial = prepararGanho({ id: 'p1', sourceId: 'diarias', eventId: 'ev1', valor: 5000, data: dataHoje, status: 'recebido' });
  await salvar([gravar('incomes', parcial)]);
  confere('parcial: situação', resumoDoPagamento(evento).situacao, 'parcial');
  confere('parcial: restante', resumoDoPagamento(evento).restante, 15000);
  confere('parcial: separação 10/10/5%', parcial.dist.map(parte => parte.valor), [500, 500, 250]);
  const saldo = saldos();
  confere('parcial: saldos', [saldo.livre, saldo.reserva, saldo.invest, saldo['aloc:ajuda']], [3750, 500, 250, 500]);
  confere('parcial: a receber só o restante', aReceber().map(item => item.valor), [15000]);

  // ---- pagamento final: sem duplicar ----
  const final = prepararGanho({ id: 'p2', sourceId: 'diarias', eventId: 'ev1', valor: 15000, data: dataHoje, status: 'recebido' });
  await salvar([gravar('incomes', final)]);
  confere('recebido: situação', resumoDoPagamento(evento).situacao, 'pago');
  confere('ganhos da diária = total (sem duplicar)', somar(listar('incomes').filter(ganho => ganho.eventId === 'ev1'), ganho => ganho.valor), 20000);
  confere('nada a receber', aReceber().length, 0);
  confere('recebido no mês', fluxos({ inicio: dataHoje, fim: dataHoje }).recebido, 20000);
  await salvar([gravar('events', { ...evento, previsto: somarDias(dataHoje, -5) })]);
  confere('recebido não fica atrasado mesmo com previsão antiga', [resumoDoPagamento(obter('events', 'ev1')).atrasado, atrasosNosAvisos()], [false, []]);
  await salvar([gravar('events', evento)]);

  // ---- edição mantém os percentuais da época ----
  await salvar([gravar('allocations', { ...obter('allocations', 'ajuda'), pct: 20 })]);
  const finalEditado = prepararGanho({ ...final, valor: 10000 }, final);
  confere('edição usa % da época (10%)', finalEditado.dist[0].pct, 10);
  confere('edição recalcula valores', finalEditado.dist.map(parte => parte.valor), [1000, 1000, 500]);
  const outroGanho = prepararGanho({ id: 'x', sourceId: 'outros', valor: 10000, data: dataHoje, status: 'recebido' });
  confere('novo recebimento usa % atual (20%)', outroGanho.dist[0].valor, 2000);
  await salvar([gravar('allocations', { ...obter('allocations', 'ajuda'), pct: 10 })]);

  // ---- ganho "a receber": não separa; ao receber, separa uma vez ----
  const pendente = prepararGanho({ id: 'pen', sourceId: 'entregas', valor: 40000, data: somarDias(dataHoje, -10), status: 'pendente' });
  await salvar([gravar('incomes', pendente)]);
  confere('a receber: sem separação', pendente.dist, undefined);
  confere('a receber sem previsão, mesmo antigo: não atrasado', [ganhoAtrasado(pendente), atrasosNosAvisos()], [false, []]);
  await salvar([gravar('incomes', { ...pendente, previsto: somarDias(dataHoje, -1) })]);
  confere('a receber com previsão vencida: atrasado e no aviso', [ganhoAtrasado(obter('incomes', 'pen')), atrasosNosAvisos()], [true, [40000]]);
  await salvar([gravar('events', { id: 'ev9', sourceId: 'diarias', nome: 'Evento futuro', data: somarDias(dataHoje, -20), diaria: 9000, extras: [], status: 'realizado' })]);
  confere('a receber: atrasados primeiro', aReceber().map(item => item.id), ['pen', 'ev9']);
  await salvar([excluir('events', 'ev9')]);
  const livreAntes = saldos().livre;
  const recebido = prepararGanho({ ...obter('incomes', 'pen'), status: 'recebido', data: dataHoje }, obter('incomes', 'pen'));
  delete recebido.previsto;
  await salvar([gravar('incomes', recebido)]);
  confere('recebido: +75% no saldo', saldos().livre - livreAntes, 30000);
  confere('recebido: sai dos atrasos', atrasosNosAvisos(), []);
  const salvoDeNovo = prepararGanho({ ...recebido }, recebido);
  confere('salvar de novo não recalcula a separação', salvoDeNovo.dist === recebido.dist, true);

  // ---- arredondamento: nunca passa do valor ----
  await salvar([gravar('allocations', { id: 'a33', nome: 'Teste', pct: 33.33, destino: 'separado', cor: '#fff', ativo: true })]);
  confere('soma da separação ≤ valor', somar(calcularDistribuicao(10001), parte => parte.valor) <= 10001, true);
  await salvar([excluir('allocations', 'a33')]);

  // ---- despesas recorrentes (com categoria cadastrada) ----
  await salvar([gravar('categories', { id: 'saude', nome: 'Saúde', cor: '#fff', ordem: 0 })]);
  const academia = { id: 'acad', nome: 'Academia', valor: 9000, categoriaId: 'saude', inicio: '2026-01-31', freq: 'mensal', conta: 'livre', essencial: true, ativo: true, geradoAte: null };
  await salvar([gravar('expenses', academia)]);
  await salvar(cobrancasAGerar('2026-04-30'));
  const cobrancasDaAcademia = listar('bills').filter(cobranca => cobranca.expenseId === 'acad');
  confere('mensal: vencimentos com fim de mês', cobrancasDaAcademia.map(cobranca => cobranca.venc).sort(), ['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30']);
  confere('cobranças herdam a categoria', [...new Set(cobrancasDaAcademia.map(cobranca => cobranca.categoriaId))], ['saude']);
  confere('gerar de novo não duplica', cobrancasAGerar('2026-04-30').length, 0);
  await salvar([excluir('bills', 'acad_2026-02-28')]);
  confere('cobrança excluída não volta', cobrancasAGerar('2026-04-30').length, 0);
  confere('próximo mês gera só 1', vencimentosGerados(cobrancasAGerar('2026-05-31')).map(cobranca => cobranca.venc), ['2026-05-31']);
  const lanche = { id: 'sem', nome: 'Lanche', valor: 1000, categoriaId: null, inicio: '2026-03-02', freq: 'semanal', conta: 'livre', essencial: false, ativo: true, geradoAte: null };
  await salvar([gravar('expenses', lanche)]);
  confere('semanal', vencimentosGerados(cobrancasAGerar('2026-03-20')).filter(cobranca => cobranca.expenseId === 'sem').map(cobranca => cobranca.venc), ['2026-03-02', '2026-03-09', '2026-03-16']);
  await salvar([excluir('expenses', 'sem')]);
  confere('essenciais por mês', despesasEssenciaisPorMes(), 9000);

  // ---- pagar despesa com valor separado ----
  const separadoAntes = saldos()['aloc:ajuda'];
  const livreAntesDoSeparado = saldos().livre;
  await salvar([gravar('bills', { id: 'bd', expenseId: 'x', nome: 'Ajuda', valor: 1000, venc: dataHoje, status: 'paga', pagoEm: dataHoje, pagoValor: 1000, conta: 'aloc:ajuda' })]);
  confere('pagar com separado não mexe no disponível', saldos().livre, livreAntesDoSeparado);
  confere('pagar com separado desconta do separado', saldos()['aloc:ajuda'], separadoAntes - 1000);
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

  // ---- várias fontes por diária ----
  await salvar([gravar('sources', { id: 'diarista', nome: 'Diarista', tipo: 'diaria', diaria: 12000, cor: '#fff', ativo: true, ordem: 3 })]);
  confere('várias fontes por diária', atividadesPorDiaria().map(fonte => fonte.nome), ['Diárias', 'Diarista']);
  confere('diária antiga sem fonte usa a primeira', atividadeDoEvento({ id: 'z' }), 'diarias');
  await salvar([gravar('events', { id: 'ev3', sourceId: 'diarista', nome: 'Faxina', data: dataHoje, diaria: 12000, extras: [], status: 'confirmado' })]);
  confere('a receber pela fonte certa', aReceber().find(item => item.id === 'ev3').fonteId, 'diarista');
  await salvar([excluir('events', 'ev3')]);

  // ---- previsão ----
  await salvar([gravar('events', { id: 'ev2', nome: 'Aniversário', data: dataHoje, diaria: 15000, extras: [], status: 'confirmado' })]);
  const previsao = previsaoDoMes();
  confere('previsão: agrupada por fonte', previsao.porFonte.find(grupo => grupo.rotulo === 'Diárias').valor, 5000 + 15000);
  confere('previsão: estimado = saldo + previsto − separação − despesas', previsao.estimado, previsao.saldo + previsao.previsto - previsao.separacao - previsao.despesasDoSaldo);
  confere('previsão não altera o saldo', saldos().livre, previsao.saldo);

  // ---- agenda: quando cada diária acontece (com um "agora" fixo: terça, 08/12/2026, 17:00) ----
  const agora = new Date(2026, 11, 8, 17, 0);
  const em = (data, hora = '') => quandoAcontece({ data, hora }, agora);
  confere('duração: minutos e horas', [duracao(40), duracao(120), duracao(135)], ['40 min', '2 h', '2 h 15 min']);
  confere('hoje, começa em até 3 h: em breve', [em('2026-12-08', '19:00').fase, em('2026-12-08', '19:00').curto, em('2026-12-08', '19:00').texto], ['emBreve', 'em 2 h', 'Hoje às 19:00 · daqui a 2 h']);
  confere('hoje, o horário já chegou: começou', [em('2026-12-08', '16:30').fase, em('2026-12-08', '16:30').grupo], ['comecou', 'hoje']);
  confere('hoje, mais tarde', [em('2026-12-08', '22:00').fase, em('2026-12-08', '22:00').curto], ['hoje', 'hoje 22:00']);
  confere('hoje, sem horário', [em('2026-12-08').fase, em('2026-12-08').texto], ['hoje', 'Hoje']);
  confere('amanhã', [em('2026-12-09', '08:00').fase, em('2026-12-09', '08:00').texto, em('2026-12-09', '08:00').curto], ['amanha', 'Amanhã às 08:00', 'amanhã 08:00']);
  confere('nos próximos 7 dias', [em('2026-12-11', '19:00').grupo, em('2026-12-11', '19:00').texto], ['semana', 'Sexta, 11/12 às 19:00 · em 3 dias']);
  confere('mais adiante', [em('2026-12-20').grupo, em('2026-12-20').curto], ['depois', '20/12']);
  confere('já passou', [em('2026-12-07', '19:00').fase, em('2026-12-07', '19:00').texto], ['passou', 'Foi ontem às 19:00']);

  const diaria = (id, data, hora, status = 'confirmado') => ({ id, sourceId: 'f1', nome: id, data, hora, local: id === 'e1' ? 'Salão' : '', diaria: 15000, extras: [], status });
  await substituirTodosOsDados({
    sources: [{ id: 'f1', nome: 'Eventos', tipo: 'diaria', diaria: 15000, cor: '#fff', ativo: true, ordem: 0 }],
    events: [diaria('e1', '2026-12-08', '20:00'), diaria('e2', '2026-12-09', '08:00'), diaria('e3', '2026-12-10', ''), diaria('e4', '2026-12-09', '10:00', 'cancelado'),
      diaria('e5', '2026-12-09', '12:00', 'realizado'), diaria('e6', '2027-03-01', '10:00'), diaria('e7', '2026-12-05', '19:00'), diaria('e8', '2026-12-06', '19:00', 'realizado')],
  });
  confere('lembretes: ligados por padrão, 2 h antes e na véspera', configDosLembretes(), { ativo: true, antes: 120, vespera: true });
  const lembretes = lembretesDasDiarias({ antes: 120, vespera: true }, agora);
  confere('lembretes: só diárias confirmadas, horários futuros, em ordem', lembretes.map(lembrete => lembrete.titulo), ['Daqui a 2 h: e1', 'Amanhã: e2', 'Daqui a 2 h: e2', 'Amanhã: e3', 'Hoje: e3']);
  confere('lembretes: horários (2 h antes, véspera 19h, sem horário às 7h)', lembretes.map(lembrete => new Date(lembrete.quando).toLocaleString('pt-BR').slice(0, 17)), ['08/12/2026, 18:00', '08/12/2026, 19:00', '09/12/2026, 06:00', '09/12/2026, 19:00', '10/12/2026, 07:00']);
  confere('lembrete: texto e link para a diária', [lembretes[0].texto, lembretes[0].link], ['Eventos · às 20:00 · Salão · R$ 150,00', '#/evento/e1']);
  confere('lembretes sem a véspera', lembretesDasDiarias({ antes: 60, vespera: false }, agora).map(lembrete => lembrete.titulo), ['Daqui a 1 h: e1', 'Daqui a 1 h: e2', 'Hoje: e3']);
  confere('próximas diárias: sem canceladas e sem as que passaram', proximasDiarias(agora).map(evento => evento.id), ['e1', 'e2', 'e5', 'e3', 'e6']);
  confere('diárias que passaram e falta confirmar', diariasParaConfirmar(agora).map(evento => evento.id), ['e7']);
  confere('contagem para a aba Agenda', contagemDaAgenda(agora), { hoje: 1, amanha: 2 });

  // ---- Diária agendada: o que ainda vai acontecer não é "a receber" (só entra na previsão) ----
  const diariaDoTeste = (id, dias, valor, status = 'confirmado') => ({ id, sourceId: 'eventos', nome: id, data: somarDias(dataHoje, dias), diaria: valor, extras: [], status });
  await substituirTodosOsDados({
    sources: [{ id: 'eventos', nome: 'Eventos', tipo: 'diaria', diaria: 10000 }],
    events: [diariaDoTeste('passou', -1, 10000), diariaDoTeste('hoje', 0, 20000), diariaDoTeste('futura', 3, 30000), diariaDoTeste('feitaAntes', 2, 5000, 'realizado'), diariaDoTeste('cancelada', 4, 9000, 'cancelado')],
    incomes: [{ id: 'ganhoFuturo', sourceId: 'eventos', valor: 7000, data: somarDias(dataHoje, 5), status: 'pendente' }],
  });
  confere('agendada: só a diária depois de hoje que ainda não aconteceu', ['passou', 'hoje', 'futura', 'feitaAntes', 'cancelada'].map(id => resumoDoPagamento(obter('events', id)).agendada), [false, false, true, false, false]);
  confere('a receber: o que já foi trabalhado; agendado: os próximos dias', [aReceber().filter(item => !item.agendado).map(item => item.id).sort(), aReceber().filter(item => item.agendado).map(item => item.id).sort()],
    [['feitaAntes', 'hoje', 'passou'], ['futura', 'ganhoFuturo']]);
  const noMesAtual = dias => somarDias(dataHoje, dias) <= fimDoMes(dataHoje);
  confere('previsão do mês continua contando as agendadas', previsaoDoMes().previsto, 10000 + 20000 + (noMesAtual(2) ? 5000 : 0) + (noMesAtual(3) ? 30000 : 0) + (noMesAtual(5) ? 7000 : 0));

  // ---- Gerenciar Diárias: quem trabalha para o usuário (datas relativas a hoje) ----
  const ontem = somarDias(dataHoje, -1), anteontem = somarDias(dataHoje, -2), amanha = somarDias(dataHoje, 1), daquiDez = somarDias(dataHoje, 10);
  const trabalho = (id, workerId, data, valor, pagoEm) => ({ id, workerId, data, funcao: workerId === 'w1' ? 'Pedreiro' : 'Diarista', valor, status: pagoEm ? 'pago' : 'aPagar', ...(pagoEm ? { pagoEm } : {}) });
  const diasDoTeste = [trabalho('t1', 'w1', anteontem, 15000, ontem), trabalho('t2', 'w1', ontem, 15000), trabalho('t3', 'w1', dataHoje, 15000),
    trabalho('t4', 'w2', dataHoje, 12000), trabalho('t5', 'w2', amanha, 12000), trabalho('t6', 'w1', daquiDez, 15000)];
  await substituirTodosOsDados({
    settings: [{ id: 'main', saldoInicial: 100000, metaReserva: 0, metaInvestMensal: 0 }],
    workers: [{ id: 'w1', nome: 'João', funcao: 'Pedreiro', diaria: 15000 }, { id: 'w2', nome: 'Maria', funcao: 'Diarista', diaria: 12000 }, { id: 'w3', nome: 'Zé', funcao: 'Ajudante', diaria: 8000, excluido: true }],
    workdays: diasDoTeste,
  });
  confere('diaristas: pessoas sem as excluídas, em ordem alfabética', listarPessoas().map(pessoa => pessoa.nome), ['João', 'Maria']);
  confere('diaristas: acha a pessoa pelo nome (sem diferenciar maiúsculas)', pessoaPeloNome('  joão ')?.id, 'w1');
  confere('diaristas: grupos das datas', [ontem, dataHoje, amanha, somarDias(dataHoje, 7), daquiDez].map(data => grupoDaData(data)), ['passou', 'hoje', 'amanha', 'semana', 'depois']);
  const resumoDiaristas = resumoDosDiaristas();
  confere('diaristas: hoje, falta pagar e próximos', [resumoDiaristas.deHoje.map(dia => dia.id), resumoDiaristas.atrasados.map(dia => dia.id), resumoDiaristas.proximos.map(dia => dia.id)], [['t3', 't4'], ['t2'], ['t5', 't6']]);
  confere('diaristas: falta pagar = dias já trabalhados sem pagamento (até hoje)', [resumoDiaristas.faltaPagar, resumoDiaristas.diasFaltaPagar, resumoDiaristas.aPagarDepois], [42000, 3, 27000]);
  confere('diaristas: dias a pagar de uma pessoa', diasAPagarDaPessoa('w1').map(dia => dia.id), ['t2', 't3']);
  confere('diaristas: não marca a mesma pessoa duas vezes no dia', [jaMarcado('w1', ontem), jaMarcado('w1', amanha), jaMarcado('w1', ontem, 't2')], [true, false, false]);
  confere('diária paga sai do saldo disponível (só a paga)', saldos().livre, 100000 - 15000);
  const mesDeHoje = periodo('mes', dataHoje), noMes = data => data >= mesDeHoje.inicio && data <= mesDeHoje.fim;
  const fluxoDoMes = fluxos(mesDeHoje);
  confere('diárias entram nas despesas do mês (pelo dia trabalhado) e nas pagas (pelo pagamento)', [fluxoDoMes.despesas, fluxoDoMes.pagas, fluxoDoMes.aPagar],
    [somar(diasDoTeste.filter(dia => noMes(dia.data)), dia => dia.valor), noMes(ontem) ? 15000 : 0, somar(diasDoTeste.filter(dia => noMes(dia.data) && dia.status !== 'pago'), dia => dia.valor)]);
  const saidaNoExtrato = extrato(periodo('mes', ontem)).find(item => item.diaDeTrabalhoId === 't1');
  confere('diária paga aparece no extrato como saída', saidaNoExtrato && [saidaNoExtrato.tipo, saidaNoExtrato.valor, saidaNoExtrato.titulo], ['saida', -15000, 'Diária de João']);
  confere('aviso de diária a pagar: só quem já trabalhou antes de hoje', avisos().filter(aviso => aviso.titulo === 'Diária a pagar').map(aviso => [aviso.texto, aviso.valor]), [['João', 15000]]);
  const previsaoComDiaristas = previsaoDoMes(), aPagarNoMes = somar(diasDoTeste.filter(dia => dia.status !== 'pago' && dia.data <= fimDoMes(dataHoje)), dia => dia.valor);
  confere('previsão do mês desconta as diárias a pagar', [previsaoComDiaristas.totalDiariasAPagar, previsaoComDiaristas.estimado], [aPagarNoMes, 85000 - aPagarNoMes]);

  // ---- Diaristas: status (cancelada, realizada), extras e previsão de pagamento (datas relativas a hoje) ----
  const diaEm = (id, workerId, dias, valor, extra = {}) => ({ id, workerId, data: somarDias(dataHoje, dias), funcao: 'Pedreiro', valor, status: 'aPagar', ...extra });
  const diasComStatus = [
    diaEm('a1', 'w1', -3, 15000), // marcado antes dos campos novos: sem diária nem extras
    diaEm('a2', 'w1', -1, 15000, { andamento: 'cancelado' }),
    diaEm('a3', 'w1', -2, 15000, { andamento: 'cancelado', status: 'pago', pagoEm: somarDias(dataHoje, -1) }),
    diaEm('a4', 'w2', -1, 15000, { diaria: 12000, extras: [{ desc: 'Hora extra', valor: 3000 }], previsto: somarDias(dataHoje, -1) }),
    diaEm('a5', 'w2', -2, 12000, { previsto: somarDias(dataHoje, 2) }),
    diaEm('a6', 'w1', 1, 15000, { andamento: 'realizado' }),
    diaEm('a7', 'w2', 3, 12000),
    diaEm('a8', 'w2', 4, 12000, { previsto: somarDias(dataHoje, -1) }),
  ];
  await substituirTodosOsDados({
    settings: [{ id: 'main', saldoInicial: 100000, metaReserva: 0, metaInvestMensal: 0 }],
    workers: [{ id: 'w1', nome: 'João', funcao: 'Pedreiro', diaria: 15000 }, { id: 'w2', nome: 'Maria', funcao: 'Diarista', diaria: 12000 }],
    workdays: diasComStatus,
  });
  confere('diaristas: situação de cada dia (paga, cancelada, atrasada, agendada, a pagar)', diasComStatus.map(dia => situacaoDoDia(dia, dataHoje)),
    ['aPagar', 'cancelado', 'pago', 'atrasado', 'aPagar', 'aPagar', 'agendado', 'atrasado']);
  confere('diaristas: já feito = o dia chegou ou foi marcado como realizado (cancelado nunca)', diasComStatus.map(dia => diaJaFeito(dia, dataHoje)), [true, false, false, true, true, true, false, false]);
  confere('diaristas: agendado = ainda não chegou, nem cancelado nem realizado', diasComStatus.map(dia => diaAgendado(dia, dataHoje)), [false, false, false, false, false, false, true, true]);
  confere('diaristas: diária sem os extras (dia antigo: o próprio valor)', [diariaDoDia(diasComStatus[0]), diariaDoDia(diasComStatus[3]), diariaDoDia({ valor: 20000, extras: [{ desc: 'x', valor: 5000 }] })], [15000, 12000, 15000]);
  const resumoComStatus = resumoDosDiaristas();
  confere('diaristas: cancelada não entra em falta pagar; realizada antes do dia já entra', [resumoComStatus.atrasados.map(dia => dia.id), resumoComStatus.proximos.map(dia => dia.id),
    resumoComStatus.faltaPagar, resumoComStatus.diasFaltaPagar, resumoComStatus.aPagarDepois], [['a1', 'a5', 'a4'], ['a6', 'a7', 'a8'], 57000, 4, 24000]);
  confere('diaristas: dias a pagar da pessoa sem os cancelados', diasAPagarDaPessoa('w1').map(dia => dia.id), ['a1', 'a6']);
  confere('diaristas: a pagar até hoje usa a previsão de pagamento quando tem', diariasAPagarAte(dataHoje).map(dia => dia.id), ['a1', 'a4', 'a8']);
  confere('aviso de diária: previsão vencida fica vermelha, previsão futura não avisa, cancelada some',
    avisos().filter(aviso => aviso.titulo === 'Diária a pagar').map(aviso => [aviso.texto, aviso.tipo, aviso.valor, aviso.detalhe]),
    [['Maria', 'danger', 27000, `Pagamento previsto para ${formatarData(somarDias(dataHoje, -1))}`], ['João', 'warn', 15000, `Trabalhou ${diaRelativo(somarDias(dataHoje, -3))}`]]);
  const fluxoComStatus = fluxos({ inicio: somarDias(dataHoje, -10), fim: somarDias(dataHoje, 10) });
  confere('diaristas: cancelada e não paga não é despesa; cancelada paga continua', [fluxoComStatus.despesas, fluxoComStatus.aPagar, fluxoComStatus.pagas, saldos().livre], [96000, 81000, 15000, 85000]);
  confere('calc: movimentações sem a diária cancelada', lancamentosDoPeriodo({ inicio: somarDias(dataHoje, -10), fim: somarDias(dataHoje, 10) }).filter(item => item.categoria === 'diaristas').map(item => `${item.chave}=${item.situacao}`).sort(),
    ['diaria:a1=aPagar', 'diaria:a3=pago', 'diaria:a4=aPagar', 'diaria:a5=aPagar', 'diaria:a6=aPagar', 'diaria:a7=agendado', 'diaria:a8=agendado']);

  // ---- Diaristas: planilha do mês (CSV para Excel e Google Planilhas), com datas fixas ----
  await substituirTodosOsDados({
    workers: [{ id: 'w1', nome: 'João', funcao: 'Pedreiro', diaria: 15000 }, { id: 'w2', nome: 'Maria', funcao: 'Diarista', diaria: 12000 }],
    workdays: [
      { id: 'p1', workerId: 'w1', data: '2026-03-02', funcao: 'Pedreiro', valor: 15000, diaria: 15000, extras: [], status: 'pago', pagoEm: '2026-03-03', descricao: 'Reforma; banheiro', hora: '07:30', local: 'Rua A, 10', andamento: 'realizado' },
      { id: 'p2', workerId: 'w1', data: '2026-03-05', funcao: 'Pedreiro', valor: 19050, diaria: 15000, extras: [{ desc: 'Hora extra', valor: 4050 }], status: 'aPagar', previsto: '2026-03-08', obs: 'Trouxe "material"' },
      { id: 'p3', workerId: 'w2', data: '2026-03-06', funcao: 'Diarista', valor: 12000, status: 'aPagar', andamento: 'cancelado', descricao: '=HYPERLINK("x")' },
      { id: 'p4', workerId: 'w2', data: '2026-03-20', funcao: 'Diarista', valor: 12000, status: 'aPagar', previsto: '2026-03-25' },
      { id: 'p5', workerId: 'w1', data: '2026-04-01', funcao: 'Pedreiro', valor: 15000, status: 'aPagar' },
      { id: 'p6', workerId: 'w2', data: '2026-02-28', funcao: 'Diarista', valor: 12000, status: 'pago', pagoEm: '2026-03-01' },
    ],
  });
  const { dias: diasDoMes, periodo: periodoDoMes, ...resumoDoMes } = resumoDoMesDosDiaristas('2026-03-10', '2026-03-10');
  confere('planilha: resumo do mês (feitos, agendados, cancelados, total, pago, falta pagar)', [diasDoMes.map(dia => dia.id), resumoDoMes], [['p1', 'p2', 'p3', 'p4'], {
    marcados: 3, feitos: 2, pagos: 1, total: 46050, pago: 15000, faltaPagar: 19050, agendados: 1, cancelados: 1, aPagarDepois: 12000,
    porPessoa: [{ workerId: 'w1', nome: 'João', dias: 2, feitos: 2, pagos: 1, total: 34050, pago: 15000, faltaPagar: 19050 },
      { workerId: 'w2', nome: 'Maria', dias: 1, feitos: 0, pagos: 0, total: 12000, pago: 0, faltaPagar: 0 }] }]);
  const planilha = planilhaDosDiaristas('2026-03-10', '2026-03-10', new Date(2026, 2, 10, 14, 5));
  const linhasDaPlanilha = planilha.conteudo.replace(/^\uFEFF/, '').split('\r\n');
  confere('planilha: nome do arquivo, BOM do UTF-8 e linhas em CRLF', [planilha.nome, planilha.conteudo.charCodeAt(0), planilha.conteudo.endsWith('\r\n'), planilha.conteudo.replace(/\r\n/g, '').includes('\n')],
    ['diaristas-2026-03.csv', 0xFEFF, true, false]);
  confere('planilha: título e resumo do mês no começo', linhasDaPlanilha.slice(0, 13), [`Diaristas: ${periodo('mes', '2026-03-10').rotulo}`, 'Gerada em 10/03/2026 às 14:05 pelo Jiti Financeiro', '',
    'Resumo do mês', 'Total do mês (R$);460,50', 'Já pago (R$);150,00', 'Falta pagar do trabalho já feito (R$);190,50', 'Ainda vai pagar dos dias agendados (R$);120,00',
    'Dias de trabalho;3', 'Dias já feitos;2', 'Dias agendados;1', 'Dias cancelados;1', '']);
  confere('planilha: um dia por linha ("Trabalho feito?", "Pago?", extras, previsão, aspas e proteção contra fórmula)', linhasDaPlanilha.slice(13, 20), [
    'Todos os dias do mês',
    'Data;Pessoa;O que faz;Descrição;Horário;Local;Diária (R$);Extras (R$);Motivo dos extras;Total (R$);Trabalho feito?;Pago?;Previsão de pagamento;Observações',
    '02/03/2026;João;Pedreiro;"Reforma; banheiro";07:30;Rua A, 10;150,00;0,00;;150,00;Sim;Sim, em 03/03/2026;;',
    '05/03/2026;João;Pedreiro;;;;150,00;40,50;Hora extra (40,50);190,50;Sim;Não (atrasado);08/03/2026;"Trouxe ""material"""',
    '06/03/2026;Maria;Diarista;"\'=HYPERLINK(""x"")";;;120,00;0,00;;120,00;Cancelado;Não precisa (cancelado);;',
    '20/03/2026;Maria;Diarista;;;;120,00;0,00;;120,00;Ainda não;Não;25/03/2026;',
    'Total (sem os cancelados);;;;;;420,00;40,50;;460,50']);
  confere('planilha: por pessoa no fim', linhasDaPlanilha.slice(20), ['', 'Por pessoa', 'Pessoa;Dias;Já feitos;Pagos;Total (R$);Já pago (R$);Falta pagar (R$)',
    'João;2;2;1;340,50;150,00;190,50', 'Maria;1;0;0;120,00;0,00;0,00', '']);
  confere('planilha: mês sem dias ainda gera o arquivo', ['Dias de trabalho;0', 'Nenhum dia de trabalho neste mês'].every(parte => planilhaDosDiaristas('2026-07-10', '2026-03-10').conteudo.includes(parte)), true);
  confere('csv: aspas, separador e quebra de linha', montarCsv([['a;b', 'c"d', 'e\nf', 'g']]), '\uFEFF"a;b";"c""d";"e\nf";g\r\n');

  // ---- Calculadora Financeira: o motor (teclas, conta, porcentagem, valores do app) ----
  const digitar = (teclas, conta = contaVazia()) => { for (const tecla of teclas) conta = teclarNaConta(conta, tecla); return conta; };
  const resultadoDe = teclas => calcularConta(digitar(teclas).pedacos);
  const depoisDoIgual = { pedacos: ['750'], aposIgual: true, anterior: '150 + 200 × 3' };
  confere('calc: × e ÷ antes de + e − (150 + 200 × 3 = 750)', resultadoDe([...'150+200×3']), { valor: 75000 });
  confere('calc: vários valores numa conta, com decimais', resultadoDe([...'1000−250−125,5+80']), { valor: 70450 });
  confere('calc: conta com pontos de milhar', textoDaConta(digitar([...'1500,5+200']).pedacos), '1.500,5 + 200');
  confere('calc: porcentagem soma e desconta (200 + 10% = 220; 750 − 10% = 675)', [resultadoDe([...'200+10%']), resultadoDe([...'750−10%'])], [{ valor: 22000 }, { valor: 67500 }]);
  confere('calc: porcentagem de um valor (200 × 15% = 30)', resultadoDe([...'200×15%']), { valor: 3000 });
  confere('calc: divisão arredonda nos centavos (10 ÷ 3 = 3,33)', resultadoDe([...'10÷3']), { valor: 333 });
  confere('calc: sem erro de ponto flutuante (0,1 + 0,2 = 0,3)', resultadoDe([...'0,1+0,2']), { valor: 30 });
  confere('calc: dividir por zero avisa', resultadoDe([...'5÷0']), { erro: 'Não dá para dividir por zero' });
  confere('calc: número grande demais avisa', resultadoDe([...'999999999999×999999999999']), { erro: 'Número grande demais' });
  confere('calc: operação sobrando no fim é ignorada; conta vazia', [resultadoDe([...'150+']), calcularConta([])], [{ valor: 15000 }, { vazia: true }]);
  confere('calc: trocar a operação e começar com uma operação', [textoDaConta(digitar([...'5+×2']).pedacos), textoDaConta(digitar([...'−200']).pedacos)], ['5 × 2', '0 − 200']);
  confere('calc: no máximo 2 casas e 12 dígitos', [textoDaConta(digitar([...'1,239']).pedacos), digitar([...'1234567890123']).pedacos[0]], ['1,23', '123456789012']);
  confere('calc: tecla 00 e zero à esquerda', [digitar(['5', '00']).pedacos[0], digitar(['00', '7']).pedacos[0], digitar([...',5']).pedacos[0]], ['500', '7', '0,5']);
  confere('calc: apagar o último e limpar tudo', [textoDaConta(digitar([...'12+3', '⌫', '⌫']).pedacos), digitar([...'12+3', 'C']).pedacos], ['12', []]);
  confere('calc: só vai para o histórico com uma operação de verdade', ['150', '150+', '150+2', '50%'].map(teclas => contaTemOperacao(digitar([...teclas]).pedacos)), [false, false, true, false]);
  confere('calc: depois do "=", número começa outra conta e operação continua', [digitar(['7'], depoisDoIgual).pedacos, digitar([...'+1'], depoisDoIgual).pedacos], [['7'], ['750', '+', '1']]);
  confere('calc: valor do app entra somando; negativo vira subtração', textoDaConta(inserirValorNaConta(inserirValorNaConta(digitar([...'500']), 25050), -10000).pedacos), '500 + 250,50 − 100');
  confere('calc: valor do app depois de um resultado começa outra conta', inserirValorNaConta(depoisDoIgual, 1000).pedacos, ['10']);
  confere('calc: soma de uma lista com sinais', [textoDaConta(contaDaSoma([50000, -20000, 10050]).pedacos), calcularConta(contaDaSoma([50000, -20000, 10050]).pedacos)], ['500 − 200 + 100,50', { valor: 40050 }]);
  confere('calc: resultado formatado', [formatarResultado(123456789), formatarResultado(-2050), formatarResultado(75000)], ['1.234.567,89', '−20,50', '750']);
  confere('período de um dia', [periodo('dia', '2026-12-16'), deslocarReferencia('dia', '2026-12-31', 1)], [{ tipo: 'dia', inicio: '2026-12-16', fim: '2026-12-16', rotulo: 'Quarta, 16/12/2026' }, '2027-01-01']);

  // ---- Calculadora Financeira: seus números e movimentações (datas relativas a hoje) ----
  const emDias = dias => somarDias(dataHoje, dias);
  await substituirTodosOsDados({
    settings: [{ id: 'main', saldoInicial: 100000, metaReserva: 0, metaInvestMensal: 0 }],
    sources: [{ id: 'eventos', nome: 'Eventos', tipo: 'diaria', diaria: 10000 }],
    categories: [{ id: 'c1', nome: 'Mercado', cor: '#f5c451' }],
    incomes: [{ id: 'r1', sourceId: 'eventos', valor: 50000, data: emDias(-1), status: 'recebido', descricao: 'Casamento' }, { id: 'p1', sourceId: 'eventos', valor: 7000, data: emDias(5), status: 'pendente' }],
    events: [diariaDoTeste('e1', -1, 20000), diariaDoTeste('e2', 3, 30000)],
    bills: [{ id: 'b1', nome: 'Compra do mês', categoriaId: 'c1', valor: 12000, venc: emDias(-1), status: 'paga', pagoEm: emDias(-1), pagoValor: 12000, conta: 'livre' },
      { id: 'b2', nome: 'Luz', categoriaId: 'c1', valor: 8000, venc: emDias(2), status: 'pendente', conta: 'livre' }],
    workers: [{ id: 'w1', nome: 'João', funcao: 'Pedreiro', diaria: 15000 }],
    workdays: [trabalho('d1', 'w1', emDias(-2), 15000, emDias(-1)), trabalho('d2', 'w1', dataHoje, 15000), trabalho('d3', 'w1', emDias(1), 15000)],
  });
  const periodoLargo = { inicio: emDias(-40), fim: emDias(40) };
  confere('calc: seus números (saldo, a receber, futuro, recebido, gasto, sobrou)', indicadoresDaCalculadora(periodoLargo),
    { saldo: 100000 + 50000 - 12000 - 15000, aReceber: 20000, futuro: 30000 + 7000, recebido: 50000, gasto: 12000 + 15000, sobrou: 50000 - 27000 });
  confere('calc: movimentações com a situação de cada uma, da mais nova à mais antiga', lancamentosDoPeriodo(periodoLargo).map(item => [item.chave, item.situacao, item.valor]), [
    ['ganho:p1', 'agendado', 7000], ['evento:e2', 'agendado', 30000], ['cobranca:b2', 'aPagar', -8000], ['diaria:d3', 'agendado', -15000], ['diaria:d2', 'aPagar', -15000],
    ['ganho:r1', 'recebido', 50000], ['evento:e1', 'aReceber', 20000], ['cobranca:b1', 'pago', -12000], ['diaria:d1', 'pago', -15000]]);
  confere('calc: categorias das movimentações', [...new Set(lancamentosDoPeriodo(periodoLargo).map(item => item.categoria + '=' + item.rotuloDaCategoria))], ['fonte:eventos=Eventos', 'categoria:c1=Mercado', 'diaristas=Diaristas']);
  confere('calc: sem a aba Diaristas, só as diárias já pagas entram', lancamentosDoPeriodo(periodoLargo, { comDiaristas: false }).filter(item => item.categoria === 'diaristas').map(item => item.chave), ['diaria:d1']);
  confere('calc: movimentações de um dia', lancamentosDoPeriodo(periodo('dia', dataHoje)).map(item => item.chave), ['diaria:d2']);
  confere('calc: histórico dos cálculos fica no banco e no backup', 'calculos' in exportarDados() && Array.isArray(exportarDados().calculos), true);

  // ---- Atualizador: versão publicada no GitHub (fetch simulado) ----
  confere('versões: mais nova, mais velha e iguais', [compararVersoes('1.2.0', '1.1.0'), compararVersoes('v1.10.0', '1.9.9'), compararVersoes('1.2.0', '1.3.0'), compararVersoes('1.2', 'v1.2.0')], [1, 1, -1, 0]);
  const linkDoApk = 'https://github.com/elias-henrique/jiti-financeiro/releases/download/v99.1.0/jiti-financeiro-v99.1.0.apk';
  const release = { tag_name: 'v99.1.0', html_url: 'https://github.com/elias-henrique/jiti-financeiro/releases/tag/v99.1.0', body: '## Novidades\n- Coisa **nova**', published_at: '2026-12-10T12:00:00Z',
    assets: [{ name: 'notas.txt', browser_download_url: 'https://github.com/x/notas.txt', size: 10 }, { name: 'jiti-financeiro-v99.1.0.apk', browser_download_url: linkDoApk, size: 1450000 }] };
  confere('lê a versão publicada: versão, APK, página, novidades e data', lerVersaoPublicada(release),
    { versao: '99.1.0', apk: linkDoApk, tamanho: 1450000, pagina: release.html_url, notas: release.body, publicadaEm: '2026-12-10' });
  confere('APK de fora do GitHub é ignorado', lerVersaoPublicada({ ...release, assets: [{ name: 'x.apk', browser_download_url: 'https://exemplo.com/x.apk' }] }).apk, '');
  confere('novidades viram HTML seguro (títulos, listas, negrito, itálico)', novidadesEmHtml('## Novidades\n- Coisa **nova** e *simples*\n\n<script>x</script>'), '<h4>Novidades</h4><ul><li>Coisa <b>nova</b> e <i>simples</i></li></ul><p>&lt;script&gt;x&lt;/script&gt;</p>');
  const fetchOriginal = window.fetch;
  let pedidosAoGitHub = 0;
  window.fetch = async () => { pedidosAoGitHub++; return { ok: true, json: async () => release }; };
  localStorage.removeItem('jiti-atualizacao');
  confere('procurar: acha a versão nova no GitHub', [await procurarAtualizacao(), situacaoDaAtualizacao().disponivel, situacaoDaAtualizacao().ultima.versao], [{ ok: true, mudou: true }, true, '99.1.0']);
  confere('procura automática espera 6 horas para perguntar de novo', [await procurarAtualizacao(), pedidosAoGitHub], [{ ok: true, mudou: false }, 1]);
  window.fetch = async () => ({ ok: true, json: async () => ({ ...release, tag_name: 'v' + VERSAO_DO_APP }) });
  confere('mesma versão instalada: nada para baixar', [await procurarAtualizacao({ forcar: true }), situacaoDaAtualizacao().disponivel], [{ ok: true, mudou: true }, false]);
  window.fetch = async () => { throw new TypeError('Failed to fetch'); };
  confere('sem internet: não quebra e mantém o que já sabia', [await procurarAtualizacao({ forcar: true }), situacaoDaAtualizacao().ultima.versao], [{ ok: false, mudou: false }, VERSAO_DO_APP]);
  window.fetch = fetchOriginal;
  localStorage.removeItem('jiti-atualizacao');

  // ---- Olhinho: esconder os valores ----
  const caixa = document.createElement('div');
  caixa.innerHTML = `<b>${emReais(123456)}</b> e ${emReais(-5000)} · ${emReaisCurto(1250000)} · 25% · R$ (sem valor) · 3 dias<svg><title>Ganhos: ${emReais(990)}</title></svg>`;
  esconderValores(caixa);
  confere('olhinho: valores em reais viram "R$ ••••" e o resto do texto fica', caixa.textContent, 'R$ •••• e R$ •••• · R$ •••• · 25% · R$ (sem valor) · 3 diasGanhos: R$ ••••');

  linhas.push('', falhas ? `${falhas} FALHA(S)` : 'TODOS OS TESTES PASSARAM');
  document.getElementById('out').innerHTML = linhas.map(linha => `<span class="${linha.startsWith('FAIL') ? 'fail' : 'ok'}">${linha}</span>`).join('\n');
  document.title = falhas ? 'FALHOU' : 'PASSOU';
  enviarResultado(linhas.join('\n'));
}

// Envia o resultado ao servidor de testes, se houver (ignorado em servidores comuns)
const enviarResultado = texto => fetch('/__result', { method: 'POST', body: texto }).catch(() => {});
rodar().catch(erro => { document.getElementById('out').textContent = 'ERRO: ' + erro.stack; enviarResultado('ERRO: ' + erro.stack); });
