// Componentes de interface: ações delegadas, bottom sheets, confirmação, toast, campos de formulário.
import { esc, fmt, moneyInput, parseMoney, period, shiftRef, today } from './util.js';

// ---------- Ações delegadas (data-act / data-change) ----------
const actions = {}, changes = {};
export const onAct = map => Object.assign(actions, map);
export const onChangeAct = map => Object.assign(changes, map);

let renderer = null;
export const setRenderer = f => { renderer = f; };
export const rerender = () => renderer?.();

document.addEventListener('click', e => {
  if (e.target.closest('[data-close-sheet]')) { closeTop(); return; }
  const el = e.target.closest('[data-act]');
  if (!el || !actions[el.dataset.act]) return;
  e.preventDefault();
  actions[el.dataset.act](el, e);
});
document.addEventListener('change', e => {
  const el = e.target.closest('[data-change]');
  if (el && changes[el.dataset.change]) changes[el.dataset.change](el, e);
});
// Formata campos de dinheiro ao sair do campo
document.addEventListener('focusout', e => {
  if (!e.target.matches('.money input')) return;
  const c = parseMoney(e.target.value);
  if (!isNaN(c)) e.target.value = moneyInput(c);
});
document.addEventListener('focusin', e => { if (e.target.matches('.money input')) setTimeout(() => e.target.select(), 0); });

// ---------- Bottom sheets (com suporte ao botão "voltar" do Android) ----------
const stack = [];
export function openSheet({ title, body, onMount, onClose }) {
  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap';
  wrap.innerHTML = `<div class="sheet-bg"></div><div class="sheet" role="dialog" aria-label="${esc(title)}">
    <div class="sheet-grip"></div>
    <div class="sheet-head"><h3>${esc(title)}</h3><button type="button" class="icon-btn sheet-x" aria-label="Fechar">${ico('x', 18)}</button></div>
    <div class="sheet-body">${body}</div></div>`;
  document.getElementById('sheets').appendChild(wrap);
  const entry = { wrap, onClose, waiters: [] };
  stack.push(entry);
  history.pushState({ sheet: stack.length }, '');
  document.body.classList.add('noscroll');
  requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.add('open')));
  const close = () => closeEntry(entry);
  wrap.querySelector('.sheet-bg').addEventListener('click', close);
  wrap.querySelector('.sheet-x').addEventListener('click', close);
  onMount?.(wrap.querySelector('.sheet-body'), close);
  const first = wrap.querySelector('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([readonly])');
  if (first && first.dataset.autofocus !== undefined) first.focus();
  return close;
}
function closeEntry(entry) {
  if (entry.closed) return Promise.resolve();
  return new Promise(res => {
    entry.waiters.push(res);
    if (entry.requested) return;
    entry.requested = true;
    if (stack[stack.length - 1] === entry && history.state?.sheet) history.back();
    else finalize(entry);
  });
}
function finalize(entry) {
  if (entry.closed) return;
  entry.closed = true;
  stack.splice(stack.indexOf(entry), 1);
  entry.wrap.classList.remove('open');
  setTimeout(() => entry.wrap.remove(), 220);
  if (!stack.length) document.body.classList.remove('noscroll');
  entry.onClose?.();
  entry.waiters.forEach(f => f());
}
export const closeTop = () => (stack.length ? closeEntry(stack[stack.length - 1]) : Promise.resolve());
export const closeAllSheets = () => [...stack].reverse().forEach(finalize);
window.addEventListener('popstate', () => { const top = stack[stack.length - 1]; if (top) finalize(top); });

/** Confirmação. Com `check`, retorna {ok, checked}; senão, boolean. */
export function confirmBox(msg, { ok = 'Confirmar', danger = false, check = null, title = 'Confirmação' } = {}) {
  return new Promise(resolve => {
    let res = false, checked = false;
    const close = openSheet({
      title,
      body: `<p class="confirm">${esc(msg)}</p>
        ${check ? `<label class="check"><input type="checkbox" id="cf-chk"> ${esc(check)}</label>` : ''}
        <div class="row mt"><button type="button" class="btn" data-r="0">Cancelar</button>
        <button type="button" class="btn ${danger ? 'danger' : 'primary'}" data-r="1">${esc(ok)}</button></div>`,
      onMount(el) {
        el.addEventListener('click', e => {
          const b = e.target.closest('[data-r]');
          if (!b) return;
          res = b.dataset.r === '1';
          checked = !!el.querySelector('#cf-chk')?.checked;
          close();
        });
      },
      onClose: () => resolve(check ? { ok: res, checked } : res),
    });
  });
}

let toastTimer;
export function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
}

// ---------- Campos de formulário ----------
export const field = (label, inner, extra = '') => `<label class="field" ${extra}><span>${label}</span>${inner}</label>`;
export const input = (name, label, value = '', type = 'text', attrs = '') =>
  field(label, `<input name="${name}" type="${type}" value="${esc(value ?? '')}" ${attrs}>`);
export const money = (name, label, cents, attrs = '') =>
  field(label, `<div class="money"><em>R$</em><input name="${name}" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${cents != null ? moneyInput(cents) : ''}" ${attrs}></div>`);
export const select = (name, label, opts, value, attrs = '') =>
  field(label, `<select name="${name}" ${attrs}>${opts.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(value) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`);
export const textarea = (name, label, value = '') => field(label, `<textarea name="${name}" rows="2">${esc(value ?? '')}</textarea>`);
export const checkbox = (name, label, checked) => `<label class="check"><input type="checkbox" name="${name}" ${checked ? 'checked' : ''}> <span>${label}</span></label>`;
export const segRadio = (name, opts, value, label = '') =>
  `<div class="field">${label ? `<span>${label}</span>` : ''}<div class="seg radio">${opts.map(([v, l]) =>
    `<label><input type="radio" name="${name}" value="${v}" ${v === value ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div></div>`;
export const switchEl = (change, id, on) => `<label class="switch"><input type="checkbox" data-change="${change}" data-id="${esc(id)}" ${on ? 'checked' : ''}><i></i></label>`;

// ---------- Blocos visuais ----------
export const badge = (t, k = '') => `<span class="badge ${k}">${esc(t)}</span>`;
export const empty = t => `<div class="empty">${esc(t)}</div>`;
export const progress = (f, color) => `<div class="progress"><i style="width:${(Math.max(0, Math.min(1, f || 0)) * 100).toFixed(1)}%${color ? ';background:' + color : ''}"></i></div>`;
export const kv = (k, v, cls = '') => `<div class="kv ${cls}"><span class="k">${k}</span><span class="num">${v}</span></div>`;
export const stat = (label, val, foot = '', cls = '', href = '') =>
  `<${href ? `a href="${href}"` : 'div'} class="card stat"><div class="label">${label}</div><div class="val num ${cls}">${val}</div>${foot ? `<div class="foot">${foot}</div>` : ''}</${href ? 'a' : 'div'}>`;
export const topBar = (title, back, right = '') =>
  `<div class="top">${back ? `<a class="icon-btn" href="${back}" aria-label="Voltar">${ico('back')}</a>` : ''}<h1 class="grow">${esc(title)}</h1>${right}</div>`;
export const addBtn = (act, label = 'Adicionar') => `<button class="btn primary sm" data-act="${act}">${ico('plus', 16)} ${label}</button>`;
export const money$ = (c, cls = '') => `<span class="num ${cls}">${fmt(c)}</span>`;

/** Seletor de período (semana / mês / ano) com navegação */
export function periodBar(st, prefix) {
  const p = period(st.type, st.ref);
  return `<div class="seg">${[['semana', 'Semana'], ['mes', 'Mês'], ['ano', 'Ano']].map(([t, l]) =>
    `<button class="${t === st.type ? 'on' : ''}" data-act="${prefix}-ptype" data-v="${t}">${l}</button>`).join('')}</div>
    <div class="pnav"><button class="icon-btn" data-act="${prefix}-prev" aria-label="Anterior">${ico('left')}</button>
    <button class="plabel" data-act="${prefix}-now">${p.label}</button>
    <button class="icon-btn" data-act="${prefix}-next" aria-label="Próximo">${ico('chev')}</button></div>`;
}
export function periodActs(prefix, st) {
  return {
    [prefix + '-ptype']: el => { st.type = el.dataset.v; rerender(); },
    [prefix + '-prev']: () => { st.ref = shiftRef(st.type, st.ref, -1); rerender(); },
    [prefix + '-next']: () => { st.ref = shiftRef(st.type, st.ref, 1); rerender(); },
    [prefix + '-now']: () => { st.ref = today(); rerender(); },
  };
}

// ---------- Ícones (traço) ----------
const P = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  in: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v9m-3.5-3.5 3.5 3.5 3.5-3.5"/>',
  out: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  more: '<rect x="4" y="4" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  left: '<path d="M15 6l-6 6 6 6"/>',
  chev: '<path d="m9 6 6 6-6 6"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  pin: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/>',
  trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  pie: '<path d="M21 12A9 9 0 1 1 12 3v9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  tag: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  forecast: '<path d="M3 3v18h18"/><path d="M7 14l4-4 3 3 5-6" stroke-dasharray="2 2.5"/>',
  alert: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>',
  bell: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  db: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
};
export const ico = (n, s = 20) => `<svg class="ico" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`;
