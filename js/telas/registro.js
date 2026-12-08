// Registro de alterações (auditoria): tudo que foi criado, editado ou excluído.
import { listar } from '../dados/estado.js';
import { escaparHtml } from '../utilidades.js';
import { registrarAcoes, atualizarTela, barraDoTopo, vazio } from '../interface/index.js';

const ITENS_POR_PAGINA = 100, ITENS_A_MAIS = 200;
let limite = ITENS_POR_PAGINA;

registrarAcoes({ 'registro-mostrar-mais': () => { limite += ITENS_A_MAIS; atualizarTela(); } });

export function renderizar() {
  // Registros de auditoria mantêm os campos originais: ts (data e hora) e msg (descrição)
  const registros = listar('audit').sort((a, b) => b.ts.localeCompare(a.ts));
  return `${barraDoTopo('Registro de alterações', '#/mais')}
  <p class="muted small mb">Histórico de tudo o que foi cadastrado, alterado ou excluído.</p>
  <div class="list">${registros.length ? registros.slice(0, limite).map(registro => `<div class="row-item static"><div class="main">
    <div class="t wrap">${escaparHtml(registro.msg)}</div><div class="s">${new Date(registro.ts).toLocaleString('pt-BR')}</div></div></div>`).join('') : vazio('Nada registrado ainda.')}</div>
  ${registros.length > limite ? `<button class="btn block mt" data-acao="registro-mostrar-mais">Mostrar mais (${registros.length - limite})</button>` : ''}`;
}
