// Despesas: cadastro (fixas/variáveis, recorrência) e vencimentos (cobranças geradas automaticamente).
import { all, get, commit } from '../store.js';
import * as F from '../finance.js';
import { fmt, fmtDate, today, period, inRange, relDay, addDays, uid, esc, parseMoney } from '../util.js';
import { onAct, openSheet, confirmBox, toast, rerender, periodBar, periodActs, badge, empty, kv, money, input, select, checkbox, addBtn } from '../ui.js';

const st = { tab: 'venc', type: 'mes', ref: today(), cat: 'all' };
const CATS = ['Moradia', 'Saúde', 'Família', 'Igreja', 'Alimentação', 'Transporte', 'Contas', 'Educação', 'Lazer', 'Outros'];
const QUICK = [['Academia', 'Saúde'], ['Casa', 'Moradia'], ['Mãe', 'Família'], ['Dízimo', 'Igreja']];

onAct({
  ...periodActs('dp', st),
  'dp-tab': el => { st.tab = el.dataset.v; rerender(); },
  'dp-cat': el => { st.cat = el.dataset.v; rerender(); },
  'dp-new': () => openExpenseForm(null),
  'dp-edit': el => openExpenseForm(get('expenses', el.dataset.id)),
  'bill-open': el => openBillSheet(get('bills', el.dataset.id)),
});

const categories = () => [...new Set([...CATS, ...all('expenses').map(e => e.categoria), ...all('bills').map(b => b.categoria)].filter(Boolean))];

export function billRow(b) {
  const late = b.status === 'pendente' && b.venc < today();
  const paid = b.status === 'paga';
  return `<button class="row-item" data-act="bill-open" data-id="${b.id}">
    <span class="dot" style="background:${late ? 'var(--red)' : paid ? 'var(--green)' : 'var(--amber)'}"></span>
    <div class="main"><div class="t">${esc(b.nome)}</div>
    <div class="s">${esc(b.categoria || 'Sem categoria')} · ${paid ? 'paga em ' + fmtDate(b.pagoEm) : (late ? 'venceu ' : 'vence ') + relDay(b.venc)}</div></div>
    <div class="end"><div class="v num">${fmt(paid ? b.pagoValor : b.valor)}</div>${late ? badge('Atrasada', 'red') : paid ? badge('Paga', 'green') : badge('Pendente', 'amber')}</div></button>`;
}

function nextBill(e) {
  return all('bills').filter(b => b.expenseId === e.id && b.status === 'pendente').sort((a, b) => a.venc.localeCompare(b.venc))[0];
}

function renderVenc() {
  const t = today(), p = period(st.type, st.ref);
  const catOk = b => st.cat === 'all' || b.categoria === st.cat;
  const bills = all('bills').filter(catOk);
  const late = bills.filter(b => b.status === 'pendente' && b.venc < t).sort((a, b) => a.venc.localeCompare(b.venc));
  const inP = bills.filter(b => inRange(b.venc, p));
  const pend = inP.filter(b => b.status === 'pendente' && b.venc >= t).sort((a, b) => a.venc.localeCompare(b.venc));
  const paid = inP.filter(b => b.status === 'paga').sort((a, b) => b.pagoEm.localeCompare(a.pagoEm));
  const tot = F.sum(inP, b => (b.status === 'paga' ? b.pagoValor : b.valor));
  const cats = [...new Set(all('bills').map(b => b.categoria).filter(Boolean))].sort();
  return `${periodBar(st, 'dp')}
  ${cats.length > 1 ? `<div class="chips mt">${[['all', 'Todas'], ...cats.map(c => [c, c])].map(([v, l]) =>
    `<button class="chip ${st.cat === v ? 'on' : ''}" data-act="dp-cat" data-v="${esc(v)}">${esc(l)}</button>`).join('')}</div>` : ''}
  <div class="grid3 mt">
    <div class="card stat"><div class="label">Total</div><div class="val num">${fmt(tot)}</div></div>
    <div class="card stat"><div class="label">Pago</div><div class="val num pos">${fmt(F.sum(paid, b => b.pagoValor))}</div></div>
    <div class="card stat"><div class="label">A pagar</div><div class="val num warn">${fmt(F.sum(inP.filter(b => b.status === 'pendente'), b => b.valor))}</div></div>
  </div>
  ${late.length ? `<h2 class="neg">Atrasadas · ${fmt(F.sum(late, b => b.valor))}</h2><div class="list">${late.map(billRow).join('')}</div>` : ''}
  <h2>A pagar</h2><div class="list">${pend.length ? pend.map(billRow).join('') : empty('Nenhuma conta a pagar neste período.')}</div>
  <h2>Pagas</h2><div class="list">${paid.length ? paid.map(billRow).join('') : empty('Nenhuma conta paga neste período.')}</div>`;
}

function renderCad() {
  const exps = all('expenses').sort((a, b) => (b.ativo - a.ativo) || a.nome.localeCompare(b.nome));
  const ativos = exps.filter(e => e.ativo);
  return `<div class="grid2 mt">
    <div class="card stat"><div class="label">Fixas por mês</div><div class="val num">${fmt(F.sum(ativos, F.monthlyEquiv))}</div><div class="foot">equivalente mensal</div></div>
    <div class="card stat"><div class="label">Essenciais por mês</div><div class="val num">${fmt(F.essentialMonthly())}</div><div class="foot">base da reserva</div></div></div>
  <h2>Despesas cadastradas</h2>
  <div class="list">${exps.length ? exps.map(e => {
    const nb = nextBill(e);
    return `<button class="row-item" data-act="dp-edit" data-id="${e.id}"><div class="main"><div class="t">${esc(e.nome)}</div>
      <div class="s">${F.FREQ[e.freq]} · ${esc(e.categoria || 'Sem categoria')}${nb ? ' · próximo ' + fmtDate(nb.venc) : ''}</div></div>
      <div class="end"><div class="v num">${fmt(e.valor)}</div>${!e.ativo ? badge('Inativa') : e.essencial ? badge('Essencial', 'blue') : ''}</div></button>`;
  }).join('') : empty('Cadastre suas despesas: academia, casa, mãe, dízimo…')}</div>`;
}

export function render() {
  return `<div class="top"><h1 class="grow">Despesas</h1>${addBtn('dp-new', 'Despesa')}</div>
  <div class="seg">${[['venc', 'Vencimentos'], ['cad', 'Cadastro']].map(([v, l]) => `<button class="${st.tab === v ? 'on' : ''}" data-act="dp-tab" data-v="${v}">${l}</button>`).join('')}</div>
  <div class="mt">${st.tab === 'venc' ? renderVenc() : renderCad()}</div>`;
}

// ---------- Formulário de despesa ----------
export function openExpenseForm(exp) {
  const isNew = !exp;
  const e = exp || { nome: '', valor: null, categoria: '', inicio: today(), freq: 'mensal', conta: 'livre', essencial: true, ativo: true };
  const body = `<form autocomplete="off">
    ${isNew ? `<div class="chips mb">${QUICK.map(([n, c]) => `<button type="button" class="chip" data-q="${n}" data-c="${c}">${n}</button>`).join('')}</div>` : ''}
    ${input('nome', 'Nome', e.nome, 'text', 'required placeholder="Ex.: Academia"')}
    ${money('valor', 'Valor', e.valor, 'required')}
    ${input('categoria', 'Categoria', e.categoria, 'text', 'list="dp-cats" placeholder="Ex.: Moradia"')}
    <datalist id="dp-cats">${categories().map(c => `<option value="${esc(c)}">`).join('')}</datalist>
    <div class="row">${input('inicio', isNew ? 'Vencimento' : 'Primeiro vencimento', e.inicio, 'date', 'required')}
    ${select('freq', 'Frequência', Object.entries(F.FREQ), e.freq)}</div>
    ${select('conta', 'Pagar com', F.payAccounts(), e.conta || 'livre')}
    ${checkbox('essencial', 'Despesa essencial (entra no cálculo da reserva de emergência)', e.essencial)}
    ${isNew ? checkbox('paga', 'A primeira cobrança já está paga', false) : checkbox('ativo', 'Ativa (gerar as próximas cobranças)', e.ativo)}
    ${isNew ? '' : '<p class="hint">Alterar valor atualiza as cobranças pendentes futuras. Alterar vencimento ou frequência recria as cobranças pendentes a partir da nova data. Cobranças pagas não mudam.</p>'}
    <button class="btn primary block">${isNew ? 'Cadastrar despesa' : 'Salvar alterações'}</button>
    ${isNew ? '' : '<button type="button" class="btn danger block mt" data-del>Excluir despesa</button>'}</form>`;

  openSheet({
    title: isNew ? 'Nova despesa' : 'Editar despesa', body,
    onMount(el, close) {
      const form = el.querySelector('form'), f = form.elements;
      form.addEventListener('click', ev => {
        const q = ev.target.closest('[data-q]');
        if (!q) return;
        f.nome.value = q.dataset.q; f.categoria.value = q.dataset.c;
        const alloc = F.allocs().find(a => a.destino === 'separado' && a.nome.toLowerCase() === q.dataset.q.toLowerCase());
        if (alloc) f.conta.value = 'aloc:' + alloc.id;
        f.valor.focus();
      });
      form.querySelector('[data-del]')?.addEventListener('click', async () => {
        const pend = all('bills').filter(b => b.expenseId === exp.id && b.status === 'pendente');
        if (!(await confirmBox(`Excluir "${exp.nome}"? ${pend.length} cobrança(s) pendente(s) serão removidas. As já pagas continuam no histórico.`, { ok: 'Excluir', danger: true }))) return;
        await commit([{ s: 'expenses', del: exp.id }, ...pend.map(b => ({ s: 'bills', del: b.id }))], `Despesa excluída: ${exp.nome} (${fmt(exp.valor)}, ${F.FREQ[exp.freq]})`);
        await close();
        toast('Despesa excluída');
      });
      form.onsubmit = async ev => {
        ev.preventDefault();
        const nome = f.nome.value.trim(), valor = parseMoney(f.valor.value);
        if (!nome) return toast('Informe o nome');
        if (!(valor > 0)) return toast('Informe um valor maior que zero');
        if (!f.inicio.value) return toast('Informe o vencimento');
        const now = new Date().toISOString(), t = today();
        const ne = { ...(exp || {}), id: exp?.id || uid(), nome, valor, categoria: f.categoria.value.trim(), inicio: f.inicio.value, freq: f.freq.value, conta: f.conta.value,
          essencial: f.essencial.checked, ativo: isNew ? true : f.ativo.checked, createdAt: exp?.createdAt || now, updatedAt: now };
        if (isNew) ne.geradoAte = null;
        const ops = [{ s: 'expenses', put: ne }];
        let msg = `${isNew ? 'Despesa cadastrada' : 'Despesa editada'}: ${nome} — ${fmt(valor)} (${F.FREQ[ne.freq]}, vencimento ${fmtDate(ne.inicio)})`;
        if (!isNew) {
          if (exp.valor !== valor) msg += ` — valor anterior ${fmt(exp.valor)}`;
          const pend = all('bills').filter(b => b.expenseId === exp.id && b.status === 'pendente');
          const sched = exp.inicio !== ne.inicio || exp.freq !== ne.freq;
          if (sched) { pend.forEach(b => ops.push({ s: 'bills', del: b.id })); ne.geradoAte = null; }
          else {
            if (!exp.ativo && ne.ativo && (ne.geradoAte || '') < addDays(t, -1)) ne.geradoAte = addDays(t, -1); // reativada: não cria cobranças do período inativo
            for (const b of pend) {
              if (!ne.ativo && b.venc > t) { ops.push({ s: 'bills', del: b.id }); continue; }
              const nb = { ...b, nome: ne.nome, categoria: ne.categoria, conta: ne.conta };
              if (b.venc >= t) nb.valor = valor;
              ops.push({ s: 'bills', put: nb });
            }
          }
        }
        await commit(ops, msg);
        const gen = F.billsToGenerate();
        if (gen.length) await commit(gen);
        if (isNew && f.paga.checked) {
          const first = get('bills', ne.id + '_' + ne.inicio);
          if (first) await commit([{ s: 'bills', put: { ...first, status: 'paga', pagoEm: t, pagoValor: first.valor, conta: ne.conta } }], `Despesa paga: ${nome} — ${fmt(first.valor)}`);
        }
        await close();
        toast(isNew ? 'Despesa cadastrada' : 'Despesa atualizada');
      };
    },
  });
}

// ---------- Cobrança: pagar, desfazer, editar, excluir ----------
export function openBillSheet(b) {
  if (!b) return;
  const exp = get('expenses', b.expenseId), paid = b.status === 'paga', late = !paid && b.venc < today();
  const info = `<div class="card mb">${kv('Despesa', esc(b.nome))}${kv('Categoria', esc(b.categoria || '—'))}${kv('Vencimento', fmtDate(b.venc) + (late ? ' <span class="neg">(atrasada)</span>' : ''))}
    ${exp ? kv('Frequência', F.FREQ[exp.freq]) : ''}${kv('Valor', fmt(b.valor), 'total')}
    ${paid ? kv('Pago em', fmtDate(b.pagoEm)) + kv('Valor pago', fmt(b.pagoValor)) + kv('Pago com', esc(F.accLabel(b.conta))) : ''}</div>`;
  const body = paid
    ? `${info}<button class="btn block" data-undo>Desfazer pagamento</button><button class="btn danger block mt" data-del>Excluir cobrança</button>`
    : `${info}<form data-pay>
        <div class="row">${money('valor', 'Valor pago', b.valor)}${input('data', 'Data do pagamento', today(), 'date', 'required')}</div>
        ${select('conta', 'Pagar com', F.payAccounts(), b.conta || 'livre')}
        <button class="btn primary block">Confirmar pagamento</button></form>
      <details class="mt"><summary class="muted">Editar ou excluir esta cobrança</summary>
        <form data-edit class="mt"><div class="row">${money('valor', 'Valor', b.valor)}${input('venc', 'Vencimento', b.venc, 'date', 'required')}</div>
        <button class="btn block">Salvar cobrança</button></form>
        <button class="btn danger block mt" data-del>Excluir cobrança</button></details>`;

  openSheet({
    title: paid ? 'Conta paga' : 'Pagar conta', body,
    onMount(el, close) {
      el.querySelector('[data-pay]')?.addEventListener('submit', async ev => {
        ev.preventDefault();
        const f = ev.target.elements, v = parseMoney(f.valor.value), conta = f.conta.value;
        if (!(v > 0)) return toast('Informe o valor pago');
        const saldo = F.balances()[conta] || 0;
        await commit([{ s: 'bills', put: { ...b, status: 'paga', pagoEm: f.data.value, pagoValor: v, conta } }], `Despesa paga: ${b.nome} — ${fmt(v)} em ${fmtDate(f.data.value)} (${F.accLabel(conta)})`);
        await close();
        toast(saldo < v ? `Pago. Atenção: ${F.accLabel(conta)} ficou negativo.` : 'Pagamento registrado');
      });
      el.querySelector('[data-edit]')?.addEventListener('submit', async ev => {
        ev.preventDefault();
        const f = ev.target.elements, v = parseMoney(f.valor.value);
        if (!(v > 0)) return toast('Valor inválido');
        await commit([{ s: 'bills', put: { ...b, valor: v, venc: f.venc.value } }], `Cobrança editada: ${b.nome} — ${fmt(v)}, vencimento ${fmtDate(f.venc.value)} (antes ${fmt(b.valor)}, ${fmtDate(b.venc)})`);
        await close();
        toast('Cobrança atualizada');
      });
      el.querySelector('[data-undo]')?.addEventListener('click', async () => {
        if (!(await confirmBox('Desfazer o pagamento? A conta volta a ficar pendente e o saldo é recalculado.', { ok: 'Desfazer' }))) return;
        const nb = { ...b, status: 'pendente' };
        delete nb.pagoEm; delete nb.pagoValor;
        await commit([{ s: 'bills', put: nb }], `Pagamento desfeito: ${b.nome} — ${fmt(b.pagoValor)}`);
        await close();
        toast('Pagamento desfeito');
      });
      el.querySelector('[data-del]')?.addEventListener('click', async () => {
        if (!(await confirmBox(`Excluir esta cobrança de "${b.nome}" (${fmtDate(b.venc)})? Ela não será recriada.`, { ok: 'Excluir', danger: true }))) return;
        await commit([{ s: 'bills', del: b.id }], `Cobrança excluída: ${b.nome} — ${fmt(b.valor)}, vencimento ${fmtDate(b.venc)}${paid ? ' (estava paga)' : ''}`);
        await close();
        toast('Cobrança excluída');
      });
    },
  });
}
