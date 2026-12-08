// Folhas que sobem da parte de baixo da tela (bottom sheets), confirmação e mensagens rápidas (toast).
// O botão "voltar" do Android fecha a folha do topo: cada folha aberta cria uma entrada no histórico.
import { escaparHtml } from '../utilidades.js';
import { icone } from './icones.js';

/** Tempo da animação de saída (igual ao do CSS) antes de remover a folha */
const DURACAO_DA_ANIMACAO = 220;
const DURACAO_DO_AVISO = 2800;

const pilha = [];

/**
 * Abre uma folha. aoMontar(corpo, fechar) roda com o conteúdo já na página; aoFechar roda ao fechar.
 * Retorna fechar(), que devolve uma Promise resolvida quando a folha some.
 */
export function abrirFolha({ titulo, conteudo, aoMontar, aoFechar }) {
  const moldura = document.createElement('div');
  moldura.className = 'sheet-wrap';
  moldura.innerHTML = `<div class="sheet-bg"></div><div class="sheet" role="dialog" aria-label="${escaparHtml(titulo)}">
    <div class="sheet-grip"></div>
    <div class="sheet-head"><h3>${escaparHtml(titulo)}</h3><button type="button" class="icon-btn sheet-x" aria-label="Fechar">${icone('fechar', 18)}</button></div>
    <div class="sheet-body">${conteudo}</div></div>`;
  document.getElementById('sheets').appendChild(moldura);
  const folha = { moldura, aoFechar, aguardando: [] };
  pilha.push(folha);
  history.pushState({ folha: pilha.length }, '');
  document.body.classList.add('noscroll');
  // Lê o tamanho para o navegador aplicar o estado inicial e já ligar a animação de entrada.
  // (Não usa requestAnimationFrame: ele pode ficar parado, por exemplo quando o app volta do segundo plano.)
  void moldura.offsetHeight;
  moldura.classList.add('open');
  const fechar = () => pedirFechamento(folha);
  moldura.querySelector('.sheet-bg').addEventListener('click', fechar);
  moldura.querySelector('.sheet-x').addEventListener('click', fechar);
  aoMontar?.(moldura.querySelector('.sheet-body'), fechar);
  const primeiroCampo = moldura.querySelector('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([readonly])');
  if (primeiroCampo && primeiroCampo.dataset.foco !== undefined) primeiroCampo.focus();
  return fechar;
}

/** Fecha a folha. Se ela está no topo, volta o histórico e o evento popstate conclui o fechamento. */
function pedirFechamento(folha) {
  if (folha.fechada) return Promise.resolve();
  return new Promise(resolve => {
    folha.aguardando.push(resolve);
    if (folha.fechamentoPedido) return;
    folha.fechamentoPedido = true;
    if (pilha[pilha.length - 1] === folha && history.state?.folha) history.back();
    else concluirFechamento(folha);
  });
}

function concluirFechamento(folha) {
  if (folha.fechada) return;
  folha.fechada = true;
  pilha.splice(pilha.indexOf(folha), 1);
  folha.moldura.classList.remove('open');
  setTimeout(() => folha.moldura.remove(), DURACAO_DA_ANIMACAO);
  if (!pilha.length) document.body.classList.remove('noscroll');
  folha.aoFechar?.();
  folha.aguardando.forEach(resolve => resolve());
}

export const fecharFolhaDoTopo = () => (pilha.length ? pedirFechamento(pilha[pilha.length - 1]) : Promise.resolve());
export const fecharTodasAsFolhas = () => [...pilha].reverse().forEach(concluirFechamento);
window.addEventListener('popstate', () => { const topo = pilha[pilha.length - 1]; if (topo) concluirFechamento(topo); });

/**
 * Pede confirmação. Sem `marcacao`, devolve true ou false.
 * Com `marcacao` (texto de uma caixa de marcação extra), devolve { confirmado, marcado }.
 */
export function confirmar(mensagem, { botao = 'Confirmar', perigo = false, marcacao = null, titulo = 'Confirmação' } = {}) {
  return new Promise(resolve => {
    let confirmado = false, marcado = false;
    const fechar = abrirFolha({
      titulo,
      conteudo: `<p class="confirm">${escaparHtml(mensagem)}</p>
        ${marcacao ? `<label class="check"><input type="checkbox" id="confirmar-marcacao"> ${escaparHtml(marcacao)}</label>` : ''}
        <div class="row mt"><button type="button" class="btn" data-resposta="nao">Cancelar</button>
        <button type="button" class="btn ${perigo ? 'danger' : 'primary'}" data-resposta="sim">${escaparHtml(botao)}</button></div>`,
      aoMontar(corpo) {
        corpo.addEventListener('click', ev => {
          const resposta = ev.target.closest('[data-resposta]');
          if (!resposta) return;
          confirmado = resposta.dataset.resposta === 'sim';
          marcado = !!corpo.querySelector('#confirmar-marcacao')?.checked;
          fechar();
        });
      },
      aoFechar: () => resolve(marcacao ? { confirmado, marcado } : confirmado),
    });
  });
}

let temporizadorDoAviso;
/** Mostra uma mensagem rápida no rodapé da tela */
export function avisar(mensagem) {
  const elemento = document.getElementById('toast');
  elemento.textContent = mensagem;
  elemento.classList.add('show');
  clearTimeout(temporizadorDoAviso);
  temporizadorDoAviso = setTimeout(() => elemento.classList.remove('show'), DURACAO_DO_AVISO);
}
