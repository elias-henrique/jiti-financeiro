// Movimentações manuais: depósitos/retiradas da reserva, aportes/resgates/rendimentos e uso de valores separados.
import { all, get, commit } from '../store.js';
import * as F from '../finance.js';
import { fmt, fmtDate, today, uid, esc, parseMoney } from '../util.js';
import { onAct, openSheet, confirmBox, toast, rerender, empty, money, input, select } from '../ui.js';
import { openIncomeForm } from './ganhos.js';
import { openBillSheet } from './despesas.js';

const ORIGEM = [['livre', 'Saldo disponível'], ['ext', 'Dinheiro de fora do app (já guardado)']];
const DESTINO = [['livre', 'Voltar para o saldo disponível'], ['ext', 'Usado diretamente']];

/** Definição de cada tipo: de/para fixos ou escolhidos pelo usuário */
const KINDS = {
  'res-dep': { title: 'Depositar na reserva', para: 'reserva', deOpts: ORIGEM },
  'res-ret': { title: 'Retirar da reserva', de: 'reserva', paraOpts: [['livre', 'Voltar para o saldo disponível'], ['ext', 'Usado diretamente numa emergência']] },
  'inv-aporte': { title: 'Registrar aporte', para: 'invest', deOpts: ORIGEM, invest: true },
  'inv-ret': { title: 'Registrar resgate', de: 'invest', paraOpts: DESTINO, invest: true },
  'inv-rend': { title: 'Registrar rendimento', de: 'ext', para: 'invest', invest: true },
  'inv-perda': { title: 'Registrar desvalorização', de: 'invest', para: 'ext', invest: true },
  'liberar': { title: 'Usar valor separado', paraOpts: [['ext', 'Usado / entregue diretamente'], ['livre', 'Liberar para o saldo disponível']] },
};

onAct({
  'mv-new': el => openMoveForm(el.dataset.k, null, { acc: el.dataset.acc, investId: el.dataset.inv }),
  'mv-hist': el => {
    if (el.dataset.move) openMoveForm(null, get('moves', el.dataset.move));
    else if (el.dataset.income) openIncomeForm(get('incomes', el.dataset.income));
    else if (el.dataset.bill) openBillSheet(get('bills', el.dataset.bill));
  },
});

const limits = {};
onAct({ 'mv-more': el => { limits[el.dataset.k] = (limits[el.dataset.k] || 20) + 50; rerender(); } });

/** Lista paginada do histórico de uma conta */
export function histList(hist, key, vazio) {
  const lim = limits[key] || 20;
  if (!hist.length) return `<div class="list">${empty(vazio)}</div>`;
  return `<div class="list">${hist.slice(0, lim).map(histRow).join('')}</div>
    ${hist.length > lim ? `<button class="btn block mt" data-act="mv-more" data-k="${key}">Mostrar mais (${hist.length - lim})</button>` : ''}`;
}

/** Linha de histórico de uma conta (gerada por F.accountHistory) */
export function histRow(h) {
  const attrs = h.move ? `data-move="${h.move}"` : h.incomeId ? `data-income="${h.incomeId}"` : `data-bill="${h.billId}"`;
  const inv = h.investId !== undefined ? (get('investments', h.investId)?.nome || 'Geral') : '';
  const tag = h.tipo === 'auto' ? 'automático' : h.tipo === 'conta' ? 'despesa' : F.MOVE_LABEL[h.tipo] || '';
  return `<button class="row-item" data-act="mv-hist" ${attrs}><span class="dot" style="background:${h.valor >= 0 ? 'var(--green)' : 'var(--red)'}"></span>
    <div class="main"><div class="t">${esc(h.desc)}</div><div class="s">${fmtDate(h.data)} · ${esc(tag)}${inv ? ' · ' + esc(inv) : ''}</div></div>
    <div class="end"><div class="v num ${h.valor >= 0 ? 'pos' : 'neg'}">${h.valor >= 0 ? '+' : '−'}${fmt(Math.abs(h.valor))}</div></div></button>`;
}

export function openMoveForm(kind, mv, preset = {}) {
  kind = mv?.tipo || kind;
  const K = KINDS[kind];
  const acc = mv?.de?.startsWith('aloc:') ? mv.de : preset.acc;
  const de = K.de || (kind === 'liberar' ? acc : null);
  const invs = all('investments').sort((a, b) => a.nome.localeCompare(b.nome));
  const m = mv || { valor: null, data: today(), de: K.deOpts ? 'livre' : de, para: K.paraOpts ? K.paraOpts[0][0] : K.para, investId: preset.investId || null, desc: '' };
  const body = `<form autocomplete="off">
    ${kind === 'liberar' ? `<p class="muted mb">${esc(F.accLabel(acc))} · saldo ${fmt(F.balances()[acc] || 0)}</p>` : ''}
    ${money('valor', 'Valor', m.valor, 'required data-autofocus')}
    ${input('data', 'Data', m.data, 'date', 'required')}
    ${K.deOpts ? select('de', 'Origem do dinheiro', K.deOpts, m.de) : ''}
    ${K.paraOpts ? select('para', 'Destino', K.paraOpts, m.para) : ''}
    ${K.invest ? select('investId', 'Investimento', [['', 'Geral / não especificado'], ...invs.map(i => [i.id, i.nome])], m.investId || '') : ''}
    ${input('desc', 'Descrição (opcional)', m.desc, 'text', `placeholder="${esc(F.MOVE_LABEL[kind])}"`)}
    <button class="btn primary block">${mv ? 'Salvar alterações' : 'Registrar'}</button>
    ${mv ? '<button type="button" class="btn danger block mt" data-del>Excluir movimentação</button>' : ''}</form>`;

  openSheet({
    title: mv ? 'Editar movimentação' : K.title, body,
    onMount(el, close) {
      const form = el.querySelector('form'), f = form.elements;
      form.querySelector('[data-del]')?.addEventListener('click', async () => {
        if (!(await confirmBox('Excluir esta movimentação? Os saldos serão recalculados.', { ok: 'Excluir', danger: true }))) return;
        await commit([{ s: 'moves', del: mv.id }], `Movimentação excluída: ${mv.desc || F.MOVE_LABEL[kind]} — ${fmt(mv.valor)} (${fmtDate(mv.data)})`);
        await close();
        toast('Movimentação excluída');
      });
      form.onsubmit = async ev => {
        ev.preventDefault();
        const valor = parseMoney(f.valor.value);
        if (!(valor > 0)) return toast('Informe um valor maior que zero');
        const n = {
          ...(mv || {}), id: mv?.id || uid(), tipo: kind, valor, data: f.data.value,
          de: f.de ? f.de.value : de, para: f.para ? f.para.value : K.para,
          investId: K.invest ? (f.investId.value || null) : undefined,
          desc: f.desc.value.trim(), createdAt: mv?.createdAt || new Date().toISOString(),
        };
        // Não permite retirar mais do que existe na reserva, nos investimentos ou no valor separado
        if (n.de !== 'livre' && n.de !== 'ext') {
          const b = F.balances();
          let disp = n.de === 'invest' ? (b.inv[n.investId || 'geral'] || 0) : (b[n.de] || 0);
          if (mv && mv.de === n.de && (mv.investId || null) === (n.investId || null)) disp += mv.valor;
          if (valor > disp) return toast(`Saldo insuficiente: disponível ${fmt(disp)}`);
        }
        await commit([{ s: 'moves', put: n }], `${mv ? 'Movimentação editada' : F.MOVE_LABEL[kind]}: ${fmt(valor)} em ${fmtDate(n.data)} — ${F.accLabel(n.de)} → ${F.accLabel(n.para)}${n.desc ? ' (' + n.desc + ')' : ''}`);
        await close();
        toast('Registrado');
      };
    },
  });
}
