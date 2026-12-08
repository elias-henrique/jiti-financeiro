// Testes das regras financeiras. Rodar em perfil de navegador LIMPO (usa o mesmo banco do app).
import { load, all, get, cfg, commit, replaceAll } from '../js/store.js';
import * as F from '../js/finance.js';
import { parseMoney, addMonths, today, addDays, uid, endOfMonth } from '../js/util.js';

const out = [];
let fails = 0;
const eq = (name, got, exp) => {
  const ok = JSON.stringify(got) === JSON.stringify(exp);
  if (!ok) fails++;
  out.push(`${ok ? 'OK  ' : 'FAIL'} ${name}${ok ? '' : `  → obtido ${JSON.stringify(got)}, esperado ${JSON.stringify(exp)}`}`);
};

async function run() {
  await load();
  await replaceAll({}); // começa do zero (com configuração inicial)
  const t = today();

  // ---- util ----
  eq('parseMoney 1.234,56', parseMoney('1.234,56'), 123456);
  eq('parseMoney 150', parseMoney('150'), 15000);
  eq('parseMoney 150.5', parseMoney('150.5'), 15050);
  eq('parseMoney R$ 1.500', parseMoney('R$ 1.500'), 150000);
  eq('parseMoney inválido', isNaN(parseMoney('abc')), true);
  eq('addMonths 31/01 → 28/02', addMonths('2026-01-31', 1), '2026-02-28');
  eq('addMonths 31/01 +2 → 31/03', addMonths('2026-01-31', 2), '2026-03-31');

  // ---- migração de dados antigos (diária global → por atividade) ----
  await replaceAll({ settings: [{ id: 'main', diariaPadrao: 18000 }], sources: [{ id: 'garcom', nome: 'Garçom', tipo: 'garcom' }, { id: 'entregas', nome: 'Entregas', tipo: 'entrega' }] });
  eq('migração: diária vai para a atividade', [get('sources', 'garcom').tipo, get('sources', 'garcom').diaria, get('sources', 'entregas').tipo], ['diaria', 18000, 'periodico']);
  await replaceAll({});

  // ---- configuração inicial ----
  eq('atividade Garçom com diária R$150', [get('sources', 'garcom').tipo, get('sources', 'garcom').diaria], ['diaria', 15000]);
  eq('distribuição inicial 25%', F.pctAtivo(), 25);

  // ---- festa: diária + extras ----
  const ev = { id: 'ev1', sourceId: 'garcom', nome: 'Casamento', data: addDays(t, -2), hora: '19:00', local: 'Salão', diaria: get('sources', 'garcom').diaria, extras: [{ desc: 'Hora extra', valor: 3000 }, { desc: 'Gorjeta', valor: 2000 }], obs: '', status: 'realizado' };
  await commit([{ s: 'events', put: ev }]);
  eq('total festa = 200', F.eventInfo(ev).total, 20000);
  eq('festa pendente e atrasada', [F.eventInfo(ev).st, F.eventInfo(ev).atrasado], ['pendente', true]);
  eq('festa conta como a receber', F.receivables().map(r => r.valor), [20000]);
  eq('saldo não inclui previsto', F.balances().livre, 0);

  // ---- pagamento parcial ----
  const p1 = F.prepareIncome({ id: 'p1', sourceId: 'garcom', eventId: 'ev1', valor: 5000, data: t, status: 'recebido' });
  await commit([{ s: 'incomes', put: p1 }]);
  eq('parcial: status', F.eventInfo(ev).st, 'parcial');
  eq('parcial: restante', F.eventInfo(ev).restante, 15000);
  eq('parcial: distribuição 10/10/5%', p1.dist.map(d => d.valor), [500, 500, 250]);
  let b = F.balances();
  eq('parcial: saldos', [b.livre, b.reserva, b.invest, b['aloc:dizimo']], [3750, 500, 250, 500]);
  eq('parcial: a receber só o restante', F.receivables().map(r => r.valor), [15000]);

  // ---- pagamento final: sem duplicar ----
  const p2 = F.prepareIncome({ id: 'p2', sourceId: 'garcom', eventId: 'ev1', valor: 15000, data: t, status: 'recebido' });
  await commit([{ s: 'incomes', put: p2 }]);
  eq('pago: status', F.eventInfo(ev).st, 'pago');
  eq('ganhos da festa = total (sem duplicar)', F.sum(all('incomes').filter(i => i.eventId === 'ev1'), i => i.valor), 20000);
  eq('nada a receber', F.receivables().length, 0);
  eq('recebido no mês', F.flows({ start: t, end: t }).recebido, 20000);

  // ---- edição mantém percentuais da época ----
  await commit([{ s: 'allocations', put: { ...get('allocations', 'dizimo'), pct: 20 } }]);
  const p2e = F.prepareIncome({ ...p2, valor: 10000 }, p2);
  eq('edição usa % da época (10%)', p2e.dist[0].pct, 10);
  eq('edição recalcula valores', p2e.dist.map(d => d.valor), [1000, 1000, 500]);
  const novo = F.prepareIncome({ id: 'x', sourceId: 'outros', valor: 10000, data: t, status: 'recebido' });
  eq('novo recebimento usa % atual (20%)', novo.dist[0].valor, 2000);
  await commit([{ s: 'allocations', put: { ...get('allocations', 'dizimo'), pct: 10 } }]);

  // ---- pendente não distribui; receber distribui uma vez ----
  const pen = F.prepareIncome({ id: 'pen', sourceId: 'entregas', valor: 40000, data: addDays(t, 3), status: 'pendente' });
  await commit([{ s: 'incomes', put: pen }]);
  eq('pendente sem distribuição', pen.dist, undefined);
  const livreAntes = F.balances().livre;
  const rec = F.prepareIncome({ ...pen, status: 'recebido', data: t }, pen);
  await commit([{ s: 'incomes', put: rec }]);
  eq('recebido: +75% no saldo', F.balances().livre - livreAntes, 30000);
  const again = F.prepareIncome({ ...rec }, rec);
  eq('re-salvar não recalcula distribuição', again.dist === rec.dist, true);

  // ---- arredondamento: nunca passa do valor ----
  await commit([{ s: 'allocations', put: { id: 'a33', nome: 'Teste', pct: 33.33, destino: 'separado', cor: '#fff', ativo: true } }]);
  const odd = F.computeDist(10001);
  eq('soma da distribuição ≤ valor', F.sum(odd, d => d.valor) <= 10001, true);
  await commit([{ s: 'allocations', del: 'a33' }]);

  // ---- despesas recorrentes ----
  const exp = { id: 'acad', nome: 'Academia', valor: 9000, categoria: 'Saúde', inicio: '2026-01-31', freq: 'mensal', conta: 'livre', essencial: true, ativo: true, geradoAte: null };
  await commit([{ s: 'expenses', put: exp }]);
  const g1 = F.billsToGenerate('2026-04-30');
  await commit(g1);
  eq('mensal: vencimentos com fim de mês', all('bills').filter(x => x.expenseId === 'acad').map(x => x.venc).sort(), ['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30']);
  eq('gerar de novo não duplica', F.billsToGenerate('2026-04-30').length, 0);
  await commit([{ s: 'bills', del: 'acad_2026-02-28' }]);
  eq('cobrança excluída não volta', F.billsToGenerate('2026-04-30').length, 0);
  const g2 = F.billsToGenerate('2026-05-31');
  eq('próximo mês gera só 1', g2.filter(o => o.s === 'bills').map(o => o.put.venc), ['2026-05-31']);
  const sem = { id: 'sem', nome: 'Lanche', valor: 1000, categoria: 'Alimentação', inicio: '2026-03-02', freq: 'semanal', conta: 'livre', essencial: false, ativo: true, geradoAte: null };
  await commit([{ s: 'expenses', put: sem }]);
  eq('semanal', F.billsToGenerate('2026-03-20').filter(o => o.s === 'bills' && o.put.expenseId === 'sem').map(o => o.put.venc), ['2026-03-02', '2026-03-09', '2026-03-16']);
  await commit([{ s: 'expenses', del: 'sem' }]);
  eq('essenciais por mês', F.essentialMonthly(), 9000);

  // ---- pagar despesa com valor separado (dízimo) ----
  const diz = F.balances()['aloc:dizimo'];
  const bill = { id: 'bd', expenseId: 'x', nome: 'Dízimo', valor: 1000, venc: t, status: 'paga', pagoEm: t, pagoValor: 1000, conta: 'aloc:dizimo' };
  const livre0 = F.balances().livre;
  await commit([{ s: 'bills', put: bill }]);
  eq('pagar com separado não mexe no disponível', F.balances().livre, livre0);
  eq('pagar com separado desconta do separado', F.balances()['aloc:dizimo'], diz - 1000);
  await commit([{ s: 'bills', del: 'bd' }]);

  // ---- movimentações ----
  const l1 = F.balances().livre;
  await commit([{ s: 'moves', put: { id: 'm1', tipo: 'res-dep', valor: 1000, data: t, de: 'livre', para: 'reserva' } }]);
  eq('depósito na reserva sai do disponível', [F.balances().livre, F.balances().reserva - 1000 >= 0], [l1 - 1000, true]);
  await commit([{ s: 'moves', put: { id: 'm2', tipo: 'inv-rend', valor: 500, data: t, de: 'ext', para: 'invest' } }]);
  eq('rendimento não mexe no disponível', F.balances().livre, l1 - 1000);

  // ---- exclusão de recebimento atualiza tudo ----
  const before = F.balances();
  await commit([{ s: 'incomes', del: 'p1' }]);
  eq('excluir pagamento volta a pendente', F.eventInfo(ev).st, 'parcial');
  eq('excluir pagamento desconta 75% do disponível', before.livre - F.balances().livre, 3750);

  // ---- atividades dinâmicas ----
  await commit([{ s: 'sources', put: { id: 'diarista', nome: 'Diarista', tipo: 'diaria', diaria: 12000, cor: '#fff', ativo: true } }]);
  eq('várias atividades por diária', F.diariaSources().map(s => s.nome), ['Garçom', 'Diarista']);
  eq('trabalho antigo sem atividade usa a primeira', F.eventSourceId({ id: 'z' }), 'garcom');
  await commit([{ s: 'events', put: { id: 'ev3', sourceId: 'diarista', nome: 'Faxina', data: t, diaria: 12000, extras: [], status: 'confirmado' } }]);
  eq('a receber pela atividade certa', F.receivables().find(r => r.id === 'ev3').src, 'diarista');
  await commit([{ s: 'events', del: 'ev3' }]);

  // ---- previsão ----
  await commit([{ s: 'events', put: { id: 'ev2', nome: 'Aniversário', data: t, diaria: 15000, extras: [], status: 'confirmado' } }]);
  const fc = F.forecast();
  eq('previsão: agrupada por atividade', fc.grupos.find(g => g.label === 'Garçom').v, 5000 + 15000);
  eq('previsão: estimado = saldo + previsto − separação − despesas', fc.estimado, fc.saldo + fc.previsto - fc.reservas - fc.despLivre);
  eq('previsão não altera saldo', F.balances().livre, fc.saldo);

  out.push('', fails ? `${fails} FALHA(S)` : 'TODOS OS TESTES PASSARAM');
  document.getElementById('out').innerHTML = out.map(l => `<span class="${l.startsWith('FAIL') ? 'fail' : 'ok'}">${l}</span>`).join('\n');
  document.title = fails ? 'FALHOU' : 'PASSOU';
  report(out.join('\n'));
}

// Envia o resultado ao servidor de testes, se houver (ignorado em servidores comuns)
const report = txt => fetch('/__result', { method: 'POST', body: txt }).catch(() => {});
run().catch(e => { document.getElementById('out').textContent = 'ERRO: ' + e.stack; report('ERRO: ' + e.stack); });
