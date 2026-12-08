// Registro de alterações (auditoria): tudo que foi criado, editado ou excluído.
import { all } from '../store.js';
import { esc } from '../util.js';
import { onAct, rerender, topBar, empty } from '../ui.js';

let limit = 100;
onAct({ 'lg-more': () => { limit += 200; rerender(); } });

export function render() {
  const list = all('audit').sort((a, b) => b.ts.localeCompare(a.ts));
  return `${topBar('Registro de alterações', '#/mais')}
  <p class="muted small mb">Histórico de tudo o que foi cadastrado, alterado ou excluído.</p>
  <div class="list">${list.length ? list.slice(0, limit).map(a => `<div class="row-item static"><div class="main">
    <div class="t wrap">${esc(a.msg)}</div><div class="s">${new Date(a.ts).toLocaleString('pt-BR')}</div></div></div>`).join('') : empty('Nada registrado ainda.')}</div>
  ${list.length > limit ? `<button class="btn block mt" data-act="lg-more">Mostrar mais (${list.length - limit})</button>` : ''}`;
}
