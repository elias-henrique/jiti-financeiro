// Regras e cálculos financeiros. Funções puras sobre os dados do store.
//
// Modelo de "contas" (para onde o dinheiro vai):
//   livre      → saldo disponível para uso
//   reserva    → reserva de emergência
//   invest     → investimentos
//   aloc:<id>  → valor separado de uma categoria de distribuição (ex.: dízimo)
//   ext        → fora do app (entradas externas / gastos diretos)
//
// Saldos são sempre DERIVADOS de: recebimentos efetivados (com o snapshot da distribuição),
// cobranças pagas e movimentações manuais. Valores previstos/pendentes nunca entram no saldo.
import { all, get, cfg, version } from './store.js';
import { today, addDays, addMonths, startOfMonth, endOfMonth, period, inRange, MONTHS_SHORT, fmt, fmtDM, relDay } from './util.js';

export const sum = (arr, f = x => x) => arr.reduce((s, x) => s + (f(x) || 0), 0);
export const round2 = n => Math.round(n * 100) / 100;

export const FREQ = { mensal: 'Mensal', semanal: 'Semanal', anual: 'Anual', unica: 'Única' };
export const DESTINO = { separado: 'Separar (ex.: dízimo, ajuda)', reserva: 'Reserva de emergência', invest: 'Investimentos' };
export const MOVE_LABEL = {
  'res-dep': 'Depósito na reserva', 'res-ret': 'Retirada da reserva',
  'inv-aporte': 'Aporte', 'inv-ret': 'Resgate', 'inv-rend': 'Rendimento', 'inv-perda': 'Desvalorização',
  'liberar': 'Uso de valor separado', 'ajuste': 'Ajuste',
};
export const COLORS = ['#b18cff', '#6aa8ff', '#5ee49a', '#f5c451', '#4fd1c5', '#ff9f6b', '#ff7ab6', '#a1a1aa'];

// Cache simples de cálculos, invalidado a cada gravação
let memoV = -1, memo = {};
function cached(key, fn) {
  if (memoV !== version()) { memo = {}; memoV = version(); }
  return key in memo ? memo[key] : (memo[key] = fn());
}

export const sourceName = id => get('sources', id)?.nome || 'Outras rendas';
export const sourceColor = id => get('sources', id)?.cor || '#a1a1aa';
export const sources = () => all('sources').sort((a, b) => (a.ordem ?? 99) - (b.ordem ?? 99) || a.nome.localeCompare(b.nome));

// Tipos de fonte de renda. "diaria": atividades pagas por trabalho/dia — aparecem na agenda e têm diária padrão.
export const SRC_TIPO = { diaria: 'Por diária (aparece na agenda)', periodico: 'Periódico (ex.: semanal, quinzenal)', outro: 'Outra renda' };
/** Atividades por diária (ex.: Garçom, Diarista, Freelancer) */
export const diariaSources = (soAtivas = true) => sources().filter(s => s.tipo === 'diaria' && (!soAtivas || s.ativo !== false));
/** Atividade de um trabalho (trabalhos antigos, sem atividade, usam a primeira cadastrada) */
export const eventSourceId = e => (e.sourceId && get('sources', e.sourceId) ? e.sourceId : diariaSources(false)[0]?.id || e.sourceId || null);

// ================= Distribuição automática =================
export const allocs =() => all('allocations').sort((a, b) => (a.ordem ?? 99) - (b.ordem ?? 99) || a.nome.localeCompare(b.nome));
export const activeAllocs = () => allocs().filter(a => a.ativo && a.pct > 0);
export const pctAtivo = () => round2(sum(allocs().filter(a => a.ativo), a => a.pct));
export const allocColor = id => get('allocations', id)?.cor || '#a1a1aa';

/**
 * Calcula quanto separar de um valor. Usa floor por categoria: a soma nunca ultrapassa o valor,
 * e os centavos de arredondamento ficam no saldo disponível.
 * base: snapshot anterior (para recalcular um recebimento editado com os MESMOS percentuais da época).
 */
export function computeDist(valor, base) {
  const list = base || activeAllocs().map(a => ({ allocId: a.id, nome: a.nome, destino: a.destino, pct: a.pct }));
  const inv = cfg().investPadraoId || null;
  return list.map(a => {
    const d = { allocId: a.allocId, nome: a.nome, destino: a.destino, pct: a.pct, valor: Math.floor(valor * a.pct / 100) };
    if (a.destino === 'invest') d.investId = base ? (a.investId ?? null) : inv;
    return d;
  });
}

/**
 * Garante a distribuição correta de um recebimento — calculada UMA vez, no momento em que é recebido.
 * - pendente: sem distribuição
 * - recebido agora (novo ou pendente→recebido): calcula com os percentuais atuais
 * - recebido editado: mantém os percentuais da época, recalculando só os valores
 */
export function prepareIncome(inc, prev) {
  if (inc.status !== 'recebido') { delete inc.dist; return inc; }
  if (inc.semDist) { inc.dist = []; return inc; }
  if (prev && prev.status === 'recebido' && !prev.semDist && prev.dist) {
    inc.dist = prev.valor === inc.valor ? prev.dist : computeDist(inc.valor, prev.dist);
  } else inc.dist = computeDist(inc.valor);
  return inc;
}

export const distAcc = d => (d.destino === 'reserva' ? 'reserva' : d.destino === 'invest' ? 'invest' : 'aloc:' + d.allocId);

export function accLabel(acc) {
  if (!acc || acc === 'livre') return 'Saldo disponível';
  if (acc === 'reserva') return 'Reserva de emergência';
  if (acc === 'invest') return 'Investimentos';
  if (acc === 'ext') return 'Externo';
  if (acc.startsWith('aloc:')) return 'Separado: ' + (get('allocations', acc.slice(5))?.nome || 'categoria excluída');
  return acc;
}
/** Contas que podem pagar uma despesa */
export function payAccounts() {
  return [['livre', 'Saldo disponível'],
    ...allocs().filter(a => a.destino === 'separado').map(a => ['aloc:' + a.id, 'Valor separado: ' + a.nome]),
    ['reserva', 'Reserva de emergência']];
}

// ================= Saldos =================
function calcBalances(until) {
  const b = { livre: cfg().saldoInicial || 0, reserva: 0, invest: 0 };
  const inv = {};
  const add = (acc, v, investId) => {
    b[acc] = (b[acc] || 0) + v;
    if (acc === 'invest') {
      const k = investId && get('investments', investId) ? investId : 'geral';
      inv[k] = (inv[k] || 0) + v;
    }
  };
  for (const i of all('incomes')) {
    if (i.status !== 'recebido' || i.data > until) continue;
    let rest = i.valor;
    for (const d of i.dist || []) { add(distAcc(d), d.valor, d.investId); rest -= d.valor; }
    add('livre', rest);
  }
  for (const x of all('bills')) if (x.status === 'paga' && x.pagoEm <= until) add(x.conta || 'livre', -x.pagoValor);
  for (const m of all('moves')) {
    if (m.data > until) continue;
    if (m.de !== 'ext') add(m.de, -m.valor, m.investId);
    if (m.para !== 'ext') add(m.para, m.valor, m.investId);
  }
  b.inv = inv;
  b.separado = sum(Object.keys(b).filter(k => k.startsWith('aloc:')), k => b[k]);
  b.reservado = b.reserva + b.invest + b.separado;
  return b;
}
/** Saldos de todas as contas até a data (inclusive). Sem data = tudo que foi registrado. */
export const balances = (until = '9999-12-31') => cached('bal' + until, () => calcBalances(until));

/** Entradas e saídas efetivas dentro de um período */
export function flows(p) {
  const r = { recebido: 0, pagas: 0, despesas: 0, aPagar: 0, livre: 0, dist: new Map() };
  for (const i of all('incomes')) {
    if (i.status !== 'recebido' || !inRange(i.data, p)) continue;
    r.recebido += i.valor;
    let rest = i.valor;
    for (const d of i.dist || []) {
      rest -= d.valor;
      const cur = r.dist.get(d.allocId) || { label: get('allocations', d.allocId)?.nome || d.nome, color: allocColor(d.allocId), v: 0 };
      cur.v += d.valor;
      r.dist.set(d.allocId, cur);
    }
    r.livre += rest;
  }
  for (const x of all('bills')) {
    if (x.status === 'paga' && inRange(x.pagoEm, p)) r.pagas += x.pagoValor;
    if (inRange(x.venc, p)) {
      r.despesas += x.status === 'paga' ? x.pagoValor : x.valor;
      if (x.status !== 'paga') r.aPagar += x.valor;
    }
  }
  return r;
}

/** Períodos para os gráficos: semana → 8 semanas; mês → 6 meses; ano → 12 meses do ano */
export function chartBuckets(type, ref) {
  const out = [];
  if (type === 'semana') {
    for (let i = 7; i >= 0; i--) { const p = period('semana', addDays(ref, -7 * i)); out.push({ ...p, short: fmtDM(p.start) }); }
  } else if (type === 'mes') {
    for (let i = 5; i >= 0; i--) { const p = period('mes', addMonths(startOfMonth(ref), -i)); out.push({ ...p, short: MONTHS_SHORT[+p.start.slice(5, 7) - 1] }); }
  } else {
    for (let m = 0; m < 12; m++) { const p = period('mes', `${ref.slice(0, 4)}-${String(m + 1).padStart(2, '0')}-01`); out.push({ ...p, short: MONTHS_SHORT[m][0].toUpperCase() }); }
  }
  return out;
}

// ================= Festas =================
export const eventTotal = e => (e.diaria || 0) + sum(e.extras || [], x => x.valor);
const paidByEvent = () => cached('paidByEvent', () => {
  const m = new Map();
  for (const i of all('incomes')) if (i.eventId && i.status === 'recebido') m.set(i.eventId, (m.get(i.eventId) || 0) + i.valor);
  return m;
});
export const eventPayments = id => all('incomes').filter(i => i.eventId === id).sort((a, b) => a.data.localeCompare(b.data) || (a.createdAt || '').localeCompare(b.createdAt || ''));

/** Situação de pagamento de uma festa (derivada dos pagamentos — nunca duplicada) */
export function eventInfo(e) {
  const total = eventTotal(e), pago = paidByEvent().get(e.id) || 0, restante = Math.max(0, total - pago);
  const st = total > 0 && pago >= total ? 'pago' : pago > 0 ? 'parcial' : 'pendente';
  const atrasado = e.status !== 'cancelado' && restante > 0 && e.data < today();
  return { total, pago, restante, st, atrasado, excedente: Math.max(0, pago - total) };
}

// ================= A receber (previsto) =================
/** Tudo que ainda não foi recebido: saldo restante de festas não canceladas + ganhos pendentes */
export function receivables(until = '9999-12-31') {
  const items = [];
  for (const e of all('events')) {
    if (e.status === 'cancelado' || e.data > until) continue;
    const inf = eventInfo(e);
    if (inf.restante > 0) items.push({ kind: 'festa', id: e.id, titulo: e.nome, data: e.data, valor: inf.restante, src: eventSourceId(e), semDist: false });
  }
  for (const i of all('incomes')) {
    if (i.status === 'pendente' && i.data <= until) items.push({ kind: 'ganho', id: i.id, titulo: i.descricao || sourceName(i.sourceId), data: i.data, valor: i.valor, src: i.sourceId, semDist: !!i.semDist });
  }
  return items.sort((a, b) => a.data.localeCompare(b.data));
}

// ================= Avisos =================
export function alerts() {
  const t = today(), soon = addDays(t, 7), out = [];
  for (const e of all('events')) {
    if (e.status === 'cancelado') continue;
    const inf = eventInfo(e);
    if (inf.atrasado) out.push({ kind: 'danger', ord: 0, href: '#/festa/' + e.id, text: `Pagamento atrasado: ${e.nome} — falta ${fmt(inf.restante)}` });
    if (e.status === 'confirmado' && e.data >= t && e.data <= soon) out.push({ kind: 'info', ord: 2, href: '#/festa/' + e.id, text: `${sourceName(eventSourceId(e))} ${relDay(e.data)}${e.hora ? ' às ' + e.hora : ''}: ${e.nome}` });
  }
  for (const i of all('incomes')) {
    if (i.status === 'pendente' && i.data < t) out.push({ kind: 'warn', ord: 1, href: '#/ganhos', text: `Recebimento atrasado: ${i.descricao || sourceName(i.sourceId)} — ${fmt(i.valor)}` });
  }
  for (const x of all('bills')) {
    if (x.status !== 'pendente') continue;
    if (x.venc < t) out.push({ kind: 'danger', ord: 0, bill: x.id, late: true, text: `Conta atrasada: ${x.nome} — ${fmt(x.valor)}` });
    else if (x.venc <= addDays(t, 3)) out.push({ kind: 'warn', ord: 1, bill: x.id, text: `${x.nome} vence ${relDay(x.venc)} — ${fmt(x.valor)}` });
  }
  return out.sort((a, b) => a.ord - b.ord);
}

// ================= Previsão do mês =================
export function forecast() {
  const t = today(), end = endOfMonth(t), b = balances();
  const rec = receivables(end);
  const grupos = new Map(); // previsto por fonte de renda
  const pcts = activeAllocs();
  const porCategoria = new Map(pcts.map(a => [a.id, { label: a.nome, color: a.cor, v: 0 }]));
  let reservas = 0;
  for (const r of rec) {
    const g = grupos.get(r.src) || { label: sourceName(r.src), color: sourceColor(r.src), v: 0 };
    g.v += r.valor;
    grupos.set(r.src, g);
    if (r.semDist) continue;
    for (const a of pcts) { const v = Math.floor(r.valor * a.pct / 100); reservas += v; porCategoria.get(a.id).v += v; }
  }
  const bills = all('bills').filter(x => x.status === 'pendente' && x.venc <= end).sort((a, c) => a.venc.localeCompare(c.venc));
  const despLivre = sum(bills.filter(x => (x.conta || 'livre') === 'livre'), x => x.valor);
  const despOutras = sum(bills.filter(x => (x.conta || 'livre') !== 'livre'), x => x.valor);
  const previsto = sum(rec, r => r.valor);
  return {
    end, saldo: b.livre, previsto, grupos: [...grupos.values()].sort((a, c) => c.v - a.v), rec, reservas, porCategoria: [...porCategoria.values()],
    bills, despLivre, despOutras,
    estimado: b.livre + previsto - reservas - despLivre,
    semReceber: b.livre - despLivre,
  };
}

// ================= Reserva de emergência =================
export const monthlyEquiv = e => (e.freq === 'mensal' ? e.valor : e.freq === 'semanal' ? Math.round(e.valor * 52 / 12) : e.freq === 'anual' ? Math.round(e.valor / 12) : 0);
export const essentialMonthly = () => sum(all('expenses').filter(e => e.ativo && e.essencial), monthlyEquiv);
const receivedIn = p => sum(all('incomes').filter(x => x.status === 'recebido' && inRange(x.data, p)), x => x.valor);

/** Média mensal recebida nos últimos 3 meses completos com ganhos (ou mês atual, se não houver histórico) */
export function avgMonthlyIncome() {
  const t = today();
  let tot = 0, n = 0;
  for (let i = 1; i <= 3; i++) { const v = receivedIn(period('mes', addMonths(startOfMonth(t), -i))); if (v > 0) { tot += v; n++; } }
  if (!n) return receivedIn(period('mes', t));
  return Math.round(tot / n);
}

export function reserveInfo(b = balances()) {
  const meta = cfg().metaReserva || 0, guardado = b.reserva, essencial = essentialMonthly();
  const falta = Math.max(0, meta - guardado);
  const pct = round2(sum(activeAllocs().filter(a => a.destino === 'reserva'), a => a.pct));
  const media = avgMonthlyIncome();
  const porMes = falta ? Math.ceil(falta / 12) : 0;
  const pctSug = media && falta ? Math.min(50, Math.ceil(porMes / media * 100)) : 0;
  return {
    meta, guardado, falta, essencial, pct, media, porMes, pctSug,
    prog: meta ? Math.min(1, guardado / meta) : 0,
    sug3: essencial * 3, sug6: essencial * 6,
    completa: meta > 0 && guardado >= meta,
  };
}

// ================= Histórico de uma conta (reserva, investimentos, separados) =================
export function accountHistory(acc) {
  const out = [];
  for (const i of all('incomes')) {
    if (i.status !== 'recebido') continue;
    for (const d of i.dist || []) {
      if (distAcc(d) === acc) out.push({ data: i.data, valor: d.valor, tipo: 'auto', investId: d.investId, incomeId: i.id, desc: `${String(d.pct).replace('.', ',')}% de ${i.descricao || sourceName(i.sourceId)}` });
    }
  }
  for (const x of all('bills')) if (x.status === 'paga' && (x.conta || 'livre') === acc) out.push({ data: x.pagoEm, valor: -x.pagoValor, tipo: 'conta', billId: x.id, desc: 'Pagamento: ' + x.nome });
  for (const m of all('moves')) {
    const desc = m.desc || MOVE_LABEL[m.tipo] || 'Movimentação';
    if (m.para === acc) out.push({ data: m.data, valor: m.valor, tipo: m.tipo, investId: m.investId, move: m.id, desc });
    if (m.de === acc) out.push({ data: m.data, valor: -m.valor, tipo: m.tipo, investId: m.investId, move: m.id, desc });
  }
  return out.sort((a, b) => b.data.localeCompare(a.data));
}

export function investInfo(b = balances()) {
  const mes = period('mes', today());
  const aportesMes = sum(accountHistory('invest').filter(h => inRange(h.data, mes) && h.valor > 0 && h.tipo !== 'inv-rend'), h => h.valor);
  const pct = round2(sum(activeAllocs().filter(a => a.destino === 'invest'), a => a.pct));
  return { total: b.invest, by: b.inv, aportesMes, meta: cfg().metaInvestMensal || 0, pct };
}

// ================= Extrato (todas as movimentações) =================
export function ledger(p) {
  const out = [];
  for (const i of all('incomes')) {
    if (i.status === 'recebido' && inRange(i.data, p)) out.push({ data: i.data, kind: 'entrada', valor: i.valor, titulo: i.descricao || sourceName(i.sourceId), sub: sourceName(i.sourceId), cat: 'src:' + i.sourceId, color: sourceColor(i.sourceId), income: i.id });
  }
  for (const x of all('bills')) {
    if (x.status === 'paga' && inRange(x.pagoEm, p)) out.push({ data: x.pagoEm, kind: 'saida', valor: -x.pagoValor, titulo: x.nome, sub: (x.categoria || 'Sem categoria') + ((x.conta || 'livre') !== 'livre' ? ' · ' + accLabel(x.conta) : ''), cat: 'cat:' + (x.categoria || ''), color: '#ff7a7a', bill: x.id });
  }
  for (const m of all('moves')) {
    if (inRange(m.data, p)) out.push({ data: m.data, kind: 'transf', valor: m.valor, titulo: m.desc || MOVE_LABEL[m.tipo], sub: `${accLabel(m.de)} → ${accLabel(m.para)}`, cat: 'mov', color: '#a1a1aa', move: m.id });
  }
  return out.sort((a, b) => b.data.localeCompare(a.data));
}

// ================= Despesas recorrentes =================
/** n-ésima ocorrência de uma despesa a partir do primeiro vencimento (sem deriva de dia) */
export function occurrence(e, n) {
  if (e.freq === 'semanal') return addDays(e.inicio, 7 * n);
  if (e.freq === 'anual') return addMonths(e.inicio, 12 * n);
  return addMonths(e.inicio, n);
}
const makeBill = (e, venc) => ({
  id: e.id + '_' + venc, expenseId: e.id, nome: e.nome, categoria: e.categoria, valor: e.valor,
  venc, status: 'pendente', conta: e.conta || 'livre', createdAt: new Date().toISOString(),
});

/**
 * Gera as próximas cobranças das despesas ativas até o fim do mês seguinte.
 * Idempotente: usa "geradoAte" por despesa e id determinístico (despesa_data) — nunca duplica,
 * e uma cobrança excluída manualmente não volta a ser criada.
 */
export function billsToGenerate(horizon = endOfMonth(addMonths(startOfMonth(today()), 1))) {
  const ops = [];
  for (const e of all('expenses')) {
    if (!e.ativo) continue;
    if (e.freq === 'unica') {
      if (!e.geradoAte) {
        if (!get('bills', e.id + '_' + e.inicio)) ops.push({ s: 'bills', put: makeBill(e, e.inicio) });
        ops.push({ s: 'expenses', put: { ...e, geradoAte: e.inicio } });
      }
      continue;
    }
    const last = e.geradoAte || '';
    let newLast = last;
    for (let n = 0; n < 2000; n++) {
      const v = occurrence(e, n);
      if (v > horizon) break;
      if (v <= last) continue;
      if (!get('bills', e.id + '_' + v)) ops.push({ s: 'bills', put: makeBill(e, v) });
      newLast = v;
    }
    if (newLast !== last) ops.push({ s: 'expenses', put: { ...e, geradoAte: newLast } });
  }
  return ops;
}
