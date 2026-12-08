// Ações delegadas: os elementos dizem o que fazem com data-acao (clique) ou data-ao-mudar (mudança de valor),
// e cada tela registra as funções correspondentes. Aqui também fica quem redesenha a tela atual.
import { lerDinheiro, paraCampoDeDinheiro } from '../utilidades.js';
import { fecharFolhaDoTopo } from './folhas.js';

const acoesDeClique = {}, acoesDeMudanca = {};
/** Registra ações de clique: { 'nome-da-acao': (elemento, evento) => … } */
export const registrarAcoes = mapa => Object.assign(acoesDeClique, mapa);
/** Registra ações de mudança de valor (campos, seletores, interruptores) */
export const registrarAcoesDeMudanca = mapa => Object.assign(acoesDeMudanca, mapa);

let renderizador = null;
export const definirRenderizador = funcao => { renderizador = funcao; };
/** Redesenha a tela atual (por exemplo, depois de mudar um filtro) */
export const atualizarTela = () => renderizador?.();

document.addEventListener('click', ev => {
  if (ev.target.closest('[data-fechar-folha]')) { fecharFolhaDoTopo(); return; }
  const elemento = ev.target.closest('[data-acao]');
  if (!elemento || !acoesDeClique[elemento.dataset.acao]) return;
  ev.preventDefault();
  acoesDeClique[elemento.dataset.acao](elemento, ev);
});
document.addEventListener('change', ev => {
  const elemento = ev.target.closest('[data-ao-mudar]');
  if (elemento && acoesDeMudanca[elemento.dataset.aoMudar]) acoesDeMudanca[elemento.dataset.aoMudar](elemento, ev);
});

// Campos de dinheiro: seleciona tudo ao entrar e formata ao sair
document.addEventListener('focusin', ev => { if (ev.target.matches('.money input')) setTimeout(() => ev.target.select(), 0); });
document.addEventListener('focusout', ev => {
  if (!ev.target.matches('.money input')) return;
  const centavos = lerDinheiro(ev.target.value);
  if (!isNaN(centavos)) ev.target.value = paraCampoDeDinheiro(centavos);
});
