// Agenda de diárias (trabalhos pagos por dia): calendário mensal, próximas diárias, histórico e cadastro.
import { all, get, commit } from '../store.js';
import * as F from '../finance.js';
import { fmt, fmtDate, today, addMonths, startOfMonth, endOfMonth, parse, MONTHS, MONTHS_SHORT, relDay, uid, esc, parseMoney, moneyInput } from '../util.js';
import { onAct, openSheet, toast, rerender, badge, empty, money, input, select, textarea, segRadio, checkbox, addBtn, ico } from '../ui.js';
import { openSourceForm } from './fontes.js';
import { showDistSheet } from './ganhos.js';

const st = { month: startOfMonth(today()), sel: null, tab: 'proximas' };

onAct({
  'ag-prev': () => { st.month = addMonths(st.month, -1); st.sel = null; rerender(); },
  'ag-next': () => { st.month = addMonths(st.month, 1); st.sel = null; rerender(); },
  'ag-today': () => { st.month = startOfMonth(today()); st.sel = today(); rerender(); },
  'ag-day': el => { st.sel = st.sel === el.dataset.d ? null : el.dataset.d; rerender(); },
  'ag-tab': el => { st.tab = el.dataset.v; rerender(); },
  'ag-new': el => openEventForm(null, el.dataset.d),
});

export const EV_STATUS = { confirmado: 'Confirmada', realizado: 'Realizada', cancelado: 'Cancelada' };

export function payBadge(e, inf = F.eventInfo(e)) {
  if (e.status === 'cancelado') return badge('Cancelada');
  if (inf.st === 'pago') return badge('Pago', 'green');
  if (inf.atrasado) return badge(inf.st === 'parcial' ? 'Parcial · atrasado' : 'Atrasado', 'red');
  if (inf.st === 'parcial') return badge('Parcial', 'amber');
  return badge('A receber', 'blue');
}
const dotColor = (e, inf) => (e.status === 'cancelado' ? '#3f3f46' : inf.st === 'pago' ? 'var(--green)' : inf.atrasado ? 'var(--red)' : inf.st === 'parcial' ? 'var(--amber)' : 'var(--blue)');
const dateBox = d => `<div class="datebox"><b>${d.slice(8, 10)}</b><span>${MONTHS_SHORT[+d.slice(5, 7) - 1]}</span></div>`;
const byDate = (a, b) => (a.data + (a.hora || '')).localeCompare(b.data + (b.hora || ''));

export function eventRow(e) {
  const inf = F.eventInfo(e);
  return `<a class="row-item" href="#/festa/${e.id}">${dateBox(e.data)}
    <div class="main"><div class="t ${e.status === 'cancelado' ? 'strike' : ''}">${esc(e.nome)}</div>
    <div class="s">${[F.diariaSources(false).length > 1 ? F.sourceName(F.eventSourceId(e)) : '', relDay(e.data), e.hora, e.local].filter(Boolean).map(esc).join(' · ')}</div></div>
    <div class="end"><div class="v num">${fmt(inf.total)}</div>${payBadge(e, inf)}</div></a>`;
}

function calendar(evs) {
  const t = today(), first = parse(st.month), end = endOfMonth(st.month), lastDay = +end.slice(8);
  const byDay = {};
  for (const e of evs) (byDay[e.data] ||= []).push(e);
  let cells = '';
  for (let i = 0; i < first.getDay(); i++) cells += '<span></span>';
  for (let d = 1; d <= lastDay; d++) {
    const ds = st.month.slice(0, 8) + String(d).padStart(2, '0');
    const list = byDay[ds] || [];
    cells += `<button class="${ds === t ? 'today' : ''} ${ds === st.sel ? 'sel' : ''} ${list.length ? 'has' : ''}" data-act="ag-day" data-d="${ds}">${d}
      <span class="dots">${list.slice(0, 3).map(e => `<i style="background:${dotColor(e, F.eventInfo(e))}"></i>`).join('')}</span></button>`;
  }
  return `<div class="card cal-card">
    <div class="pnav"><button class="icon-btn" data-act="ag-prev" aria-label="Mês anterior">‹</button>
    <button class="plabel" data-act="ag-today">${MONTHS[first.getMonth()]} ${first.getFullYear()}</button>
    <button class="icon-btn" data-act="ag-next" aria-label="Próximo mês">›</button></div>
    <div class="cal">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(w => `<span class="wd">${w}</span>`).join('')}${cells}</div>
    <div class="legend"><span><i style="background:var(--green)"></i>Pago</span><span><i style="background:var(--amber)"></i>Parcial</span><span><i style="background:var(--blue)"></i>A receber</span><span><i style="background:var(--red)"></i>Atrasado</span></div></div>`;
}

export function render() {
  const t = today(), evs = all('events'), end = endOfMonth(st.month);
  const inMonth = evs.filter(e => e.data >= st.month && e.data <= end);
  const ativos = inMonth.filter(e => e.status !== 'cancelado');
  const infos = ativos.map(F.eventInfo);
  const total = F.sum(infos, i => i.total), pago = F.sum(infos, i => i.pago), falta = F.sum(infos, i => i.restante);

  let tabList;
  if (st.tab === 'proximas') tabList = evs.filter(e => e.status !== 'cancelado' && e.data >= t).sort(byDate);
  else if (st.tab === 'receber') tabList = evs.filter(e => e.status !== 'cancelado' && F.eventInfo(e).restante > 0).sort(byDate);
  else tabList = evs.filter(e => e.data < t || e.status === 'realizado').sort((a, b) => byDate(b, a));

  const daySel = st.sel ? evs.filter(e => e.data === st.sel).sort(byDate) : null;
  const pastConfirmed = evs.filter(e => e.status === 'confirmado' && e.data < t).length;
  const semAtividade = !F.diariaSources().length;

  return `<div class="top"><h1 class="grow">Agenda</h1>${addBtn('ag-new', 'Diária')}</div>
  ${semAtividade ? `<a class="alert warn mb" data-act="fo-new" data-tipo="diaria">${ico('info', 17)}<span>Cadastre o que você faz por diária (ex.: Garçom, Diarista, Fotógrafo) e o valor padrão. Toque aqui.</span></a>` : ''}
  ${calendar(inMonth)}
  ${daySel ? `<h2>${fmtDate(st.sel)} <button class="btn sm" data-act="ag-new" data-d="${st.sel}">+ Diária neste dia</button></h2>
    <div class="list">${daySel.length ? daySel.map(eventRow).join('') : empty('Nenhuma diária neste dia.')}</div>` : ''}
  <div class="grid3 mt">
    <div class="card stat"><div class="label">Diárias no mês</div><div class="val num">${ativos.length}</div></div>
    <div class="card stat"><div class="label">Recebido</div><div class="val num pos">${fmt(pago)}</div></div>
    <div class="card stat"><div class="label">A receber</div><div class="val num warn">${fmt(falta)}</div></div>
  </div>
  <p class="dim small mt-xs">Valor total das diárias do mês: ${fmt(total)}</p>
  ${pastConfirmed ? `<p class="hint">${pastConfirmed} diária(s) passada(s) ainda como “confirmada”. Abra e marque como realizada ou cancelada.</p>` : ''}
  <div class="seg mt">${[['proximas', 'Próximas'], ['receber', 'A receber'], ['historico', 'Histórico']].map(([v, l]) =>
    `<button class="${st.tab === v ? 'on' : ''}" data-act="ag-tab" data-v="${v}">${l}</button>`).join('')}</div>
  <div class="list mt">${tabList.length ? tabList.map(eventRow).join('') : empty(st.tab === 'proximas' ? 'Nenhuma diária agendada.' : st.tab === 'receber' ? 'Nada pendente. Tudo recebido!' : 'Nenhuma diária no histórico.')}</div>`;
}

// ---------- Formulário de diária (evento da agenda) ----------
const extraRow = (x = { desc: '', valor: null }) => `<div class="extra-row">
  <input name="xd" placeholder="Descrição" value="${esc(x.desc)}">
  <div class="money"><em>R$</em><input name="xv" inputmode="decimal" placeholder="0,00" value="${x.valor != null ? moneyInput(x.valor) : ''}"></div>
  <button type="button" class="icon-btn" data-x-del aria-label="Remover">✕</button></div>`;

const padraoLabel = src => `Valor da diária <em class="dim">(padrão de ${esc(src?.nome || '—')}: ${fmt(src?.diaria || 0)})</em>`;

export function openEventForm(ev, presetDate) {
  const isNew = !ev;
  const ativs = F.diariaSources().concat(ev ? F.diariaSources(false).filter(s => s.id === F.eventSourceId(ev) && s.ativo === false) : []);
  if (!ativs.length) { toast('Primeiro cadastre uma atividade por diária'); openSourceForm(null, { tipo: 'diaria' }); return; }
  const srcId = ev ? F.eventSourceId(ev) : ativs[0].id;
  const e = ev || { nome: '', data: presetDate || today(), hora: '', local: '', diaria: get('sources', srcId)?.diaria || 0, extras: [], obs: '', status: 'confirmado' };
  const body = `<form autocomplete="off">
    ${ativs.length > 1 ? select('sourceId', 'Atividade', ativs.map(s => [s.id, `${s.nome} — ${fmt(s.diaria)}`]), srcId) : `<input type="hidden" name="sourceId" value="${srcId}"><p class="muted small mb">Atividade: <b>${esc(ativs[0].nome)}</b></p>`}
    ${input('nome', 'Descrição', e.nome, 'text', 'required placeholder="Ex.: Casamento, faxina, evento da empresa"')}
    <div class="row">${input('data', 'Data', e.data, 'date', 'required')}${input('hora', 'Horário', e.hora, 'time')}</div>
    ${input('local', 'Local', e.local, 'text', 'placeholder="Endereço ou nome do local"')}
    <div id="ev-diaria">${money('diaria', padraoLabel(get('sources', srcId)), e.diaria)}</div>
    ${checkbox('padrao', 'Salvar este valor como nova diária padrão desta atividade', false)}
    <div class="field"><span>Extras</span><div id="ev-extras">${(e.extras || []).map(extraRow).join('')}</div>
      <div class="chips"><button type="button" class="chip" data-x-add="Hora extra">+ Hora extra</button><button type="button" class="chip" data-x-add="Gorjeta">+ Gorjeta</button><button type="button" class="chip" data-x-add="">+ Outro</button></div></div>
    <div class="total-line"><span>Total (diária + extras)</span><strong id="ev-total" class="num"></strong></div>
    ${segRadio('status', Object.entries(EV_STATUS), e.status, 'Status')}
    ${textarea('obs', 'Observações', e.obs)}
    ${isNew ? checkbox('pago', 'Já recebi o valor total', false) : ''}
    <button class="btn primary block">${isNew ? 'Cadastrar diária' : 'Salvar alterações'}</button></form>`;

  openSheet({
    title: isNew ? 'Nova diária' : 'Editar diária', body,
    onMount(el, close) {
      const form = el.querySelector('form'), box = el.querySelector('#ev-extras'), f = form.elements;
      let diariaEditada = !isNew;
      const calc = () => {
        const d = parseMoney(f.diaria.value) || 0;
        const x = [...form.querySelectorAll('[name=xv]')].reduce((s, i) => s + (parseMoney(i.value) || 0), 0);
        el.querySelector('#ev-total').textContent = fmt(d + x);
      };
      form.addEventListener('input', e2 => { if (e2.target.name === 'diaria') diariaEditada = true; calc(); });
      // Trocar a atividade preenche a diária padrão dela (se você não digitou outro valor)
      f.sourceId.addEventListener?.('change', () => {
        const src = get('sources', f.sourceId.value);
        el.querySelector('#ev-diaria .field > span').innerHTML = padraoLabel(src);
        if (!diariaEditada) { f.diaria.value = moneyInput(src?.diaria || 0); calc(); }
      });
      form.addEventListener('click', ev2 => {
        const add = ev2.target.closest('[data-x-add]'), del = ev2.target.closest('[data-x-del]');
        if (add) { box.insertAdjacentHTML('beforeend', extraRow({ desc: add.dataset.xAdd, valor: null })); box.lastElementChild.querySelector('[name=xv]').focus(); }
        if (del) { del.closest('.extra-row').remove(); calc(); }
      });
      calc();
      form.onsubmit = async ev2 => {
        ev2.preventDefault();
        const fd = new FormData(form);
        const nome = fd.get('nome').trim();
        if (!nome) return toast('Informe a descrição');
        const diaria = parseMoney(fd.get('diaria'));
        if (isNaN(diaria) || diaria < 0) return toast('Valor da diária inválido');
        const xd = fd.getAll('xd'), xv = fd.getAll('xv'), extras = [];
        for (let i = 0; i < xv.length; i++) {
          const v = parseMoney(xv[i]);
          if (xv[i].trim() && isNaN(v)) return toast('Valor de extra inválido');
          if (v) extras.push({ desc: xd[i].trim() || 'Extra', valor: v });
        }
        const src = get('sources', fd.get('sourceId'));
        const now = new Date().toISOString();
        const ne = { ...(ev || {}), id: ev?.id || uid(), sourceId: src.id, nome, data: fd.get('data'), hora: fd.get('hora') || '', local: fd.get('local').trim(), diaria, extras, obs: fd.get('obs').trim(), status: fd.get('status'), createdAt: ev?.createdAt || now, updatedAt: now };
        const total = F.eventTotal(ne);
        if (total < 0) return toast('O total não pode ser negativo');
        const ops = [{ s: 'events', put: ne }];
        // Pagamentos já registrados acompanham a atividade da diária
        if (ev && F.eventSourceId(ev) !== src.id) for (const p of F.eventPayments(ev.id)) ops.push({ s: 'incomes', put: { ...p, sourceId: src.id } });
        let msg = `${isNew ? 'Diária cadastrada' : 'Diária editada'} (${src.nome}): ${nome} em ${fmtDate(ne.data)} — total ${fmt(total)}`;
        if (ev && F.eventTotal(ev) !== total) msg += ` (antes ${fmt(F.eventTotal(ev))})`;
        if (fd.get('padrao') && diaria !== src.diaria) {
          ops.push({ s: 'sources', put: { ...src, diaria } });
          msg += `; diária padrão de ${src.nome} alterada de ${fmt(src.diaria)} para ${fmt(diaria)}`;
        }
        let inc = null;
        if (isNew && fd.get('pago') && total > 0) {
          inc = F.prepareIncome({ id: uid(), sourceId: src.id, eventId: ne.id, valor: total, data: today(), descricao: nome, status: 'recebido', createdAt: now });
          ops.push({ s: 'incomes', put: inc });
          if (ne.status === 'confirmado' && ne.data <= today()) ne.status = 'realizado';
          msg += `; pagamento de ${fmt(total)} recebido`;
        }
        await commit(ops, msg);
        await close();
        if (!isNew && F.eventInfo(ne).excedente) toast('Atenção: o valor já recebido é maior que o novo total');
        else if (inc?.dist.length) showDistSheet(inc);
        else toast(isNew ? 'Diária cadastrada' : 'Diária atualizada');
      };
    },
  });
}
