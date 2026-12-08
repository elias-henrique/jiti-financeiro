// Ganhos: recebimentos de todas as fontes de renda, recebidos ou previstos.
import { all, get, commit } from '../store.js';
import * as F from '../finance.js';
import { fmt, fmtDate, fmtDM, fmtPct, today, period, inRange, addDays, startOfWeek, uid, esc, parseMoney, MONTHS, pad } from '../util.js';
import { onAct, openSheet, confirmBox, toast, rerender, periodBar, periodActs, badge, empty, kv, ico, money, input, select, segRadio, checkbox, addBtn } from '../ui.js';

const st = { type: 'mes', ref: today(), src: 'all', status: 'all' };

onAct({
  ...periodActs('gn', st),
  'gn-src': el => { st.src = el.dataset.v; rerender(); },
  'gn-st': el => { st.status = el.dataset.v; rerender(); },
  'gn-new': () => openIncomeForm(null, { sourceId: st.src !== 'all' ? st.src : undefined }),
  'gn-edit': el => openIncomeForm(get('incomes', el.dataset.id)),
  'gn-receive': el => openReceiveSheet(get('incomes', el.dataset.id)),
});

export function incomeRow(i) {
  const late = i.status === 'pendente' && i.data < today();
  const per = i.perIni ? ` · ${fmtDM(i.perIni)}–${fmtDM(i.perFim || i.perIni)}` : '';
  const when = i.status === 'recebido' ? fmtDate(i.data) : `${late ? 'atrasado desde' : 'previsto'} ${fmtDate(i.data)}`;
  return `<div class="row-item" data-act="gn-edit" data-id="${i.id}">
    <span class="dot" style="background:${F.sourceColor(i.sourceId)}"></span>
    <div class="main"><div class="t">${esc(i.descricao || F.sourceName(i.sourceId))}</div>
    <div class="s">${esc(F.sourceName(i.sourceId))} · ${when}${per}</div></div>
    <div class="end"><div class="v num ${i.status === 'recebido' ? 'pos' : late ? 'neg' : 'muted'}">${fmt(i.valor)}</div>
    ${i.status === 'pendente' ? `<button class="btn sm mt-xs" data-act="gn-receive" data-id="${i.id}">Receber</button>` : ''}</div></div>`;
}

/** Resumo agrupado: mês → por semana; ano → por mês */
function grouped(p, list, festas) {
  const groups = [];
  if (p.type === 'mes') {
    for (let s = startOfWeek(p.start); s <= p.end; s = addDays(s, 7)) {
      const a = s < p.start ? p.start : s, z = addDays(s, 6) > p.end ? p.end : addDays(s, 6);
      groups.push({ label: `${fmtDM(a)} – ${fmtDM(z)}`, start: a, end: z });
    }
  } else if (p.type === 'ano') {
    for (let m = 0; m < 12; m++) { const pm = period('mes', `${p.start.slice(0, 4)}-${pad(m + 1)}-01`); groups.push({ label: MONTHS[m], start: pm.start, end: pm.end }); }
  } else return '';
  const rows = groups.map(g => {
    const rec = F.sum(list.filter(i => i.status === 'recebido' && inRange(i.data, g)), i => i.valor);
    const pen = F.sum(list.filter(i => i.status === 'pendente' && inRange(i.data, g)), i => i.valor) + F.sum(festas.filter(f => inRange(f.data, g)), f => f.valor);
    return `<div class="trow ${rec || pen ? '' : 'dim'}"><span>${g.label}</span><span class="num pos">${rec ? fmt(rec) : '—'}</span><span class="num muted">${pen ? fmt(pen) : '—'}</span></div>`;
  }).join('');
  return `<h2>Resumo ${p.type === 'mes' ? 'semanal' : 'mensal'}</h2>
    <div class="card table"><div class="trow head"><span>${p.type === 'mes' ? 'Semana' : 'Mês'}</span><span>Recebido</span><span>A receber</span></div>${rows}</div>`;
}

export function render() {
  const p = period(st.type, st.ref);
  const srcs = F.sources();
  let list = all('incomes').filter(i => inRange(i.data, p));
  if (st.src !== 'all') list = list.filter(i => i.sourceId === st.src);
  // Diárias da agenda com saldo a receber no período (o restante não é um lançamento; é derivado da diária)
  const festas = st.status !== 'recebido' ? F.receivables().filter(r => r.kind === 'festa' && inRange(r.data, p) && (st.src === 'all' || r.src === st.src)) : [];
  const rec = F.sum(list.filter(i => i.status === 'recebido'), i => i.valor);
  const pen = F.sum(list.filter(i => i.status === 'pendente'), i => i.valor) + F.sum(festas, f => f.valor);
  const shown = list.filter(i => st.status === 'all' || i.status === st.status)
    .sort((a, b) => (a.status === b.status ? 0 : a.status === 'pendente' ? -1 : 1) || b.data.localeCompare(a.data));

  return `<div class="top"><h1 class="grow">Ganhos</h1>${addBtn('gn-new', 'Ganho')}</div>
  ${periodBar(st, 'gn')}
  <div class="chips mt">${[['all', 'Todas'], ...srcs.map(s => [s.id, s.nome])].map(([v, l]) =>
    `<button class="chip ${st.src === v ? 'on' : ''}" data-act="gn-src" data-v="${v}">${esc(l)}</button>`).join('')}</div>
  <div class="grid2">
    <div class="card stat"><div class="label">Recebido</div><div class="val num pos">${fmt(rec)}</div><div class="foot">dinheiro efetivo</div></div>
    <div class="card stat"><div class="label">A receber</div><div class="val num warn">${fmt(pen)}</div><div class="foot">previsto, não entra no saldo</div></div>
  </div>
  <div class="seg mt">${[['all', 'Todos'], ['recebido', 'Recebidos'], ['pendente', 'Pendentes']].map(([v, l]) =>
    `<button class="${st.status === v ? 'on' : ''}" data-act="gn-st" data-v="${v}">${l}</button>`).join('')}</div>
  ${festas.length ? `<h2>Diárias a receber <a href="#/agenda">Agenda</a></h2><div class="list">${festas.map(f =>
    `<a class="row-item" href="#/festa/${f.id}"><span class="dot" style="background:${F.sourceColor(f.src)}"></span><div class="main"><div class="t">${esc(f.titulo)}</div><div class="s">${esc(F.sourceName(f.src))} · ${fmtDate(f.data)}</div></div><div class="end"><div class="v num ${f.data < today() ? 'neg' : 'muted'}">${fmt(f.valor)}</div>${badge(f.data < today() ? 'Atrasado' : 'A receber', f.data < today() ? 'red' : '')}</div></a>`).join('')}</div>` : ''}
  <h2>Lançamentos</h2>
  <div class="list">${shown.length ? shown.map(incomeRow).join('') : empty('Nenhum lançamento neste período.')}</div>
  ${grouped(p, list, festas)}`;
}

// ---------- Formulário de recebimento ----------
export function openIncomeForm(inc, preset = {}) {
  const isNew = !inc, ev = inc?.eventId ? get('events', inc.eventId) : null;
  const srcs = F.sources().filter(s => s.ativo !== false || s.id === inc?.sourceId);
  const i = inc || { sourceId: preset.sourceId || srcs[0]?.id, valor: null, status: 'recebido', data: today(), descricao: '', perIni: '', perFim: '', semDist: false };
  const isEntrega = s => get('sources', s)?.tipo === 'periodico';
  const body = `<form autocomplete="off">
    ${ev ? `<div class="note">${ico('cal', 16)} Pagamento da diária <a href="#/festa/${ev.id}">${esc(ev.nome)}</a> (${esc(F.sourceName(inc.sourceId))}). Fonte e status seguem a diária.</div>`
      : inc?.eventId ? `<div class="note">Pagamento de uma diária excluída.</div>` : select('sourceId', 'Fonte de renda', srcs.map(s => [s.id, s.nome]), i.sourceId)}
    ${money('valor', 'Valor', i.valor, 'required data-autofocus')}
    ${ev || inc?.eventId ? '' : segRadio('status', [['recebido', 'Recebido'], ['pendente', 'Pendente / previsto']], i.status, 'Status')}
    ${input('data', i.status === 'recebido' ? 'Data do recebimento' : 'Previsão de pagamento', i.data, 'date', 'required id="inc-data"')}
    ${input('descricao', 'Descrição', i.descricao, 'text', 'placeholder="Ex.: Pagamento da semana"')}
    <details class="field" id="inc-per" ${i.perIni || isEntrega(i.sourceId) ? 'open' : ''}><summary>Período trabalhado</summary>
      <div class="row mt-xs">${input('perIni', 'Início', i.perIni, 'date')}${input('perFim', 'Fim', i.perFim, 'date')}</div></details>
    ${checkbox('semDist', 'Não aplicar a distribuição automática neste valor (ex.: reembolso)', i.semDist)}
    ${inc?.status === 'recebido' && inc.dist?.length ? `<p class="hint">Separação deste recebimento: ${inc.dist.map(d => `${esc(d.nome)} ${fmtPct(d.pct)}`).join(', ')}. Ao editar o valor, os mesmos percentuais são mantidos.</p>` : ''}
    <button class="btn primary block">${isNew ? 'Salvar ganho' : 'Salvar alterações'}</button>
    ${isNew ? '' : '<button type="button" class="btn danger block mt" data-del>Excluir lançamento</button>'}
  </form>`;

  openSheet({
    title: isNew ? 'Novo ganho' : 'Editar ganho', body,
    onMount(el, close) {
      const form = el.querySelector('form');
      const lbl = () => { const s = form.querySelector('[name=status]:checked')?.value || i.status; form.querySelector('#inc-data').closest('.field').querySelector('span').textContent = s === 'recebido' ? 'Data do recebimento' : 'Previsão de pagamento'; };
      form.addEventListener('change', e => {
        if (e.target.name === 'status') lbl();
        if (e.target.name === 'sourceId' && isEntrega(e.target.value)) {
          form.querySelector('#inc-per').open = true;
          if (!form.perIni.value) { const s = startOfWeek(addDays(today(), -7)); form.perIni.value = s; form.perFim.value = addDays(s, 6); }
        }
      });
      form.querySelector('[data-del]')?.addEventListener('click', async () => {
        const msg = inc.eventId ? 'Excluir este pagamento? O valor volta a ficar pendente na diária.' : 'Excluir este lançamento? Os cálculos e o saldo serão atualizados.';
        if (!(await confirmBox(msg, { ok: 'Excluir', danger: true }))) return;
        await commit([{ s: 'incomes', del: inc.id }], `Ganho excluído: ${inc.descricao || F.sourceName(inc.sourceId)} — ${fmt(inc.valor)} (${fmtDate(inc.data)})`);
        await close();
        toast('Lançamento excluído');
      });
      form.onsubmit = async e => {
        e.preventDefault();
        const fd = new FormData(form);
        const valor = parseMoney(fd.get('valor'));
        if (!(valor > 0)) return toast('Informe um valor maior que zero');
        if (!fd.get('data')) return toast('Informe a data');
        const perIni = fd.get('perIni') || '', perFim = fd.get('perFim') || '';
        if (perIni && perFim && perFim < perIni) return toast('O fim do período deve ser depois do início');
        const now = new Date().toISOString();
        const n = {
          ...(inc || {}), id: inc?.id || uid(),
          sourceId: inc?.eventId ? inc.sourceId : fd.get('sourceId'),
          status: inc?.eventId ? 'recebido' : fd.get('status'),
          valor, data: fd.get('data'), descricao: fd.get('descricao').trim(), perIni, perFim,
          semDist: !!fd.get('semDist'), createdAt: inc?.createdAt || now, updatedAt: now,
        };
        if (ev) {
          const inf = F.eventInfo(ev);
          if (valor > inf.restante + inc.valor) return toast(`O valor ultrapassa o total da diária. Máximo: ${fmt(inf.restante + inc.valor)}`);
        }
        F.prepareIncome(n, inc);
        const verbo = isNew ? 'Ganho registrado' : 'Ganho editado';
        const de = inc && inc.valor !== valor ? ` (antes ${fmt(inc.valor)})` : '';
        await commit([{ s: 'incomes', put: n }], `${verbo}: ${n.descricao || F.sourceName(n.sourceId)} — ${fmt(valor)}${de}, ${n.status}, ${fmtDate(n.data)}`);
        await close();
        const newlyReceived = n.status === 'recebido' && (!inc || inc.status !== 'recebido' || inc.valor !== valor);
        if (newlyReceived && n.dist.length) showDistSheet(n); else toast('Salvo');
      };
    },
  });
}

/** Marca um ganho pendente como recebido (data e valor efetivos) */
export function openReceiveSheet(inc) {
  if (!inc) return;
  openSheet({
    title: 'Confirmar recebimento',
    body: `<form>
      <p class="muted mb">${esc(inc.descricao || F.sourceName(inc.sourceId))} · previsto ${fmtDate(inc.data)}</p>
      ${money('valor', 'Valor recebido', inc.valor)}
      ${input('data', 'Data do recebimento', today(), 'date', 'required')}
      <button class="btn primary block">Confirmar recebimento</button></form>`,
    onMount(el, close) {
      const form = el.querySelector('form');
      form.onsubmit = async e => {
        e.preventDefault();
        const valor = parseMoney(form.valor.value);
        if (!(valor > 0)) return toast('Informe um valor maior que zero');
        const n = F.prepareIncome({ ...inc, valor, data: form.data.value, status: 'recebido', updatedAt: new Date().toISOString() }, inc);
        await commit([{ s: 'incomes', put: n }], `Recebimento confirmado: ${n.descricao || F.sourceName(n.sourceId)} — ${fmt(valor)} em ${fmtDate(n.data)}`);
        await close();
        if (n.dist.length) showDistSheet(n); else toast('Recebimento confirmado');
      };
    },
  });
}

/** Mostra quanto separar de um recebimento e quanto sobra para uso */
export function showDistSheet(inc) {
  const d = inc.dist || [], sep = F.sum(d, x => x.valor), res = F.reserveInfo();
  openSheet({
    title: 'Distribuição do recebimento',
    body: `<div class="center mb"><div class="muted">Recebido</div><div class="big num pos">${fmt(inc.valor)}</div></div>
      <div class="card">${d.map(x => kv(`<i class="dot" style="background:${F.allocColor(x.allocId)}"></i>${esc(x.nome)} <em class="dim">${fmtPct(x.pct)}</em>`, fmt(x.valor))).join('')}
      ${kv('Total a separar', fmt(sep), 'total')}</div>
      <div class="card mt"><div class="muted">Sobra para usar</div><div class="mid num">${fmt(inc.valor - sep)}</div></div>
      ${!res.completa ? `<p class="hint">${ico('shield', 15)} Sua reserva de emergência ainda não atingiu a meta${res.meta ? ` (faltam ${fmt(res.falta)})` : ''}. Priorize a reserva antes de aumentar os investimentos.</p>` : ''}
      <button class="btn primary block mt" data-close-sheet>Entendi</button>`,
  });
}
