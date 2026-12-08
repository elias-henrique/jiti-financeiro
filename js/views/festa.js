// Detalhe da diária (evento da agenda): valores, extras, controle de pagamentos (pendente / parcial / pago) e histórico.
import { get, commit } from '../store.js';
import * as F from '../finance.js';
import { fmt, fmtDate, today, longDate, uid, esc, parseMoney } from '../util.js';
import { onAct, openSheet, confirmBox, toast, empty, kv, progress, ico, money, input } from '../ui.js';
import { openEventForm, payBadge, EV_STATUS } from './agenda.js';
import { showDistSheet, openIncomeForm } from './ganhos.js';

onAct({
  'fe-edit': el => openEventForm(get('events', el.dataset.id)),
  'fe-pay': el => openPaySheet(get('events', el.dataset.id)),
  'fe-paid': el => openIncomeForm(get('incomes', el.dataset.id)),
  'fe-status': async el => {
    const e = get('events', el.dataset.id), s = el.dataset.v;
    if (!e || e.status === s) return;
    await commit([{ s: 'events', put: { ...e, status: s, updatedAt: new Date().toISOString() } }], `Diária ${e.nome}: status alterado de ${EV_STATUS[e.status]} para ${EV_STATUS[s]}`);
    toast('Status: ' + EV_STATUS[s]);
  },
  'fe-del': async el => {
    const e = get('events', el.dataset.id);
    const pays = F.eventPayments(e.id), tot = F.sum(pays, i => i.valor);
    const r = await confirmBox(`Excluir a diária "${e.nome}"?`, pays.length
      ? { ok: 'Excluir', danger: true, check: `Excluir também os ${pays.length} pagamento(s) recebido(s) (${fmt(tot)}). Se não marcar, eles continuam nos ganhos.` }
      : { ok: 'Excluir', danger: true });
    if (!(r === true || r?.ok)) return;
    const ops = [{ s: 'events', del: e.id }];
    for (const p of pays) ops.push(r.checked ? { s: 'incomes', del: p.id } : { s: 'incomes', put: { ...p, eventId: null } });
    await commit(ops, `Diária excluída: ${e.nome} (${fmtDate(e.data)})${pays.length ? r.checked ? `; pagamentos de ${fmt(tot)} excluídos` : `; pagamentos de ${fmt(tot)} mantidos nos ganhos` : ''}`);
    location.hash = '#/agenda';
    toast('Diária excluída');
  },
});

export function render(id) {
  const e = get('events', id);
  if (!e) return `<div class="top"><a class="icon-btn" href="#/agenda">${ico('back')}</a><h1 class="grow">Diária</h1></div>${empty('Diária não encontrada.')}`;
  const inf = F.eventInfo(e), pays = F.eventPayments(e.id);
  let acc = 0;
  const payRows = pays.map(i => {
    acc += i.valor;
    return `<button class="row-item" data-act="fe-paid" data-id="${i.id}"><span class="dot" style="background:var(--green)"></span>
      <div class="main"><div class="t num">${fmt(i.valor)}</div><div class="s">Recebido em ${fmtDate(i.data)} · restante após: ${fmt(Math.max(0, inf.total - acc))}</div></div>
      <div class="end dim">${ico('chev', 18)}</div></button>`;
  }).join('');

  return `<div class="top"><a class="icon-btn" href="#/agenda" aria-label="Voltar">${ico('back')}</a><div class="grow"></div>
    <button class="icon-btn" data-act="fe-edit" data-id="${id}" aria-label="Editar">${ico('edit')}</button></div>
  <div class="sub">${longDate(e.data)}${e.hora ? ' · ' + esc(e.hora) : ''}</div>
  <h1 class="${e.status === 'cancelado' ? 'strike' : ''}">${esc(e.nome)}</h1>
  ${e.local ? `<div class="muted iline">${ico('pin', 15)} ${esc(e.local)}</div>` : ''}
  <div class="seg mt">${Object.entries(EV_STATUS).map(([v, l]) => `<button class="${e.status === v ? 'on' : ''}" data-act="fe-status" data-id="${id}" data-v="${v}">${l}</button>`).join('')}</div>

  <div class="card hero mt">
    <div class="between"><div class="label">Total a receber</div>${payBadge(e, inf)}</div>
    <div class="big num">${fmt(inf.total)}</div>
    ${progress(inf.total ? inf.pago / inf.total : 0)}
    <div class="between mt-xs small"><span class="pos">Recebido ${fmt(inf.pago)}</span><span class="${inf.restante ? 'warn' : 'dim'}">Restante ${fmt(inf.restante)}</span></div>
    ${inf.excedente ? `<p class="hint">Recebido ${fmt(inf.excedente)} a mais que o total.</p>` : ''}
  </div>
  <div class="card mt">${kv('Valor da diária', fmt(e.diaria))}${(e.extras || []).map(x => kv(esc(x.desc), fmt(x.valor))).join('')}${kv('Total', fmt(inf.total), 'total')}</div>
  ${inf.restante > 0 && e.status !== 'cancelado' ? `<button class="btn primary block mt" data-act="fe-pay" data-id="${id}">Registrar pagamento</button>` : ''}

  <h2>Histórico de pagamentos</h2>
  <div class="list">${payRows || empty('Nenhum pagamento registrado.')}</div>
  ${e.obs ? `<h2>Observações</h2><div class="card pre">${esc(e.obs)}</div>` : ''}
  <button class="btn danger block mt2" data-act="fe-del" data-id="${id}">Excluir diária</button>`;
}

/** Registra um pagamento (total ou parcial). Lança automaticamente nos ganhos — um único lançamento por pagamento. */
function openPaySheet(e) {
  const inf = F.eventInfo(e);
  openSheet({
    title: 'Registrar pagamento',
    body: `<form><div class="card mb">${kv('Total', fmt(inf.total))}${kv('Já recebido', fmt(inf.pago))}${kv('Restante', fmt(inf.restante), 'total')}</div>
      ${money('valor', 'Valor recebido agora', inf.restante, 'required')}
      ${input('data', 'Data do recebimento', today(), 'date', 'required')}
      <p class="hint">O valor entra automaticamente nos ganhos (${esc(F.sourceName(F.eventSourceId(e)))}). Se for parcial, o restante continua pendente.</p>
      <button class="btn primary block">Confirmar pagamento</button></form>`,
    onMount(el, close) {
      const form = el.querySelector('form');
      form.onsubmit = async ev => {
        ev.preventDefault();
        const valor = parseMoney(form.elements.valor.value);
        if (!(valor > 0)) return toast('Informe um valor maior que zero');
        const cur = F.eventInfo(get('events', e.id));
        if (valor > cur.restante) return toast(`Máximo: ${fmt(cur.restante)}. Para gorjetas, adicione um extra na diária.`);
        const data = form.elements.data.value, now = new Date().toISOString();
        const inc = F.prepareIncome({ id: uid(), sourceId: F.eventSourceId(e), eventId: e.id, valor, data, descricao: e.nome, status: 'recebido', createdAt: now });
        const ops = [{ s: 'incomes', put: inc }];
        if (e.status === 'confirmado' && e.data <= today()) ops.push({ s: 'events', put: { ...e, status: 'realizado', updatedAt: now } });
        const parcial = valor < cur.restante;
        await commit(ops, `Pagamento ${parcial ? 'parcial' : 'final'} da diária ${e.nome}: ${fmt(valor)} em ${fmtDate(data)}${parcial ? ` — restam ${fmt(cur.restante - valor)}` : ''}`);
        await close();
        if (inc.dist.length) showDistSheet(inc); else toast('Pagamento registrado');
      };
    },
  });
}
