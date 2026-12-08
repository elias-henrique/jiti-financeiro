// Pedaços de HTML reaproveitados pelas telas: campos de formulário, blocos visuais e o seletor de período.
// Todos devolvem texto HTML. Textos digitados pelo usuário precisam passar por escaparHtml.
import { escaparHtml, paraCampoDeDinheiro, periodo, deslocarReferencia, hoje } from '../utilidades.js';
import { PALETA } from '../cores.js';
import { atualizarTela } from './acoes.js';
import { icone } from './icones.js';

// ---------- Campos de formulário ----------
export const campo = (rotulo, conteudo, extra = '') => `<label class="field" ${extra}><span>${rotulo}</span>${conteudo}</label>`;
export const campoTexto = (nome, rotulo, valor = '', tipo = 'text', atributos = '') =>
  campo(rotulo, `<input name="${nome}" type="${tipo}" value="${escaparHtml(valor ?? '')}" ${atributos}>`);
export const campoDinheiro = (nome, rotulo, centavos, atributos = '') =>
  campo(rotulo, `<div class="money"><em>R$</em><input name="${nome}" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${centavos != null ? paraCampoDeDinheiro(centavos) : ''}" ${atributos}></div>`);
/** opcoes: [[valor, rótulo], …] */
export const campoSelecao = (nome, rotulo, opcoes, valor, atributos = '') =>
  campo(rotulo, `<select name="${nome}" ${atributos}>${opcoes.map(([opcao, texto]) => `<option value="${escaparHtml(opcao)}" ${String(opcao) === String(valor) ? 'selected' : ''}>${escaparHtml(texto)}</option>`).join('')}</select>`);
export const campoAreaDeTexto = (nome, rotulo, valor = '') => campo(rotulo, `<textarea name="${nome}" rows="2">${escaparHtml(valor ?? '')}</textarea>`);
export const caixaDeMarcacao = (nome, rotulo, marcada) => `<label class="check"><input type="checkbox" name="${nome}" ${marcada ? 'checked' : ''}> <span>${rotulo}</span></label>`;
/** Botões de opção lado a lado. opcoes: [[valor, rótulo], …] */
export const opcoesSegmentadas = (nome, opcoes, valor, rotulo = '') =>
  `<div class="field">${rotulo ? `<span>${rotulo}</span>` : ''}<div class="seg radio">${opcoes.map(([opcao, texto]) =>
    `<label><input type="radio" name="${nome}" value="${opcao}" ${opcao === valor ? 'checked' : ''}><span>${texto}</span></label>`).join('')}</div></div>`;
/** Interruptor liga/desliga; ao mudar, chama a ação registrada com registrarAcoesDeMudanca */
export const interruptor = (acao, id, ligado) => `<label class="switch"><input type="checkbox" data-ao-mudar="${acao}" data-id="${escaparHtml(id)}" ${ligado ? 'checked' : ''}><i></i></label>`;
/** Escolha de cor da paleta (campo "cor") */
export const seletorDeCor = corAtual => `<div class="field"><span>Cor</span><div class="colors">${PALETA.map(cor => `<label><input type="radio" name="cor" value="${cor}" ${cor === corAtual ? 'checked' : ''}><i style="background:${cor}"></i></label>`).join('')}</div></div>`;

// ---------- Blocos visuais ----------
/** cor: '', 'green', 'red', 'amber' ou 'blue' (classes do CSS) */
export const etiqueta = (texto, cor = '') => `<span class="badge ${cor}">${escaparHtml(texto)}</span>`;
export const vazio = texto => `<div class="empty">${escaparHtml(texto)}</div>`;
/** fracao: de 0 a 1 */
export const barraDeProgresso = (fracao, cor) => `<div class="progress"><i style="width:${(Math.max(0, Math.min(1, fracao || 0)) * 100).toFixed(1)}%${cor ? ';background:' + cor : ''}"></i></div>`;
/** Linha "rótulo ........ valor" */
export const linhaDeValor = (rotulo, valor, classe = '') => `<div class="kv ${classe}"><span class="k">${rotulo}</span><span class="num">${valor}</span></div>`;
/** Cartão com um número em destaque; com link, o cartão inteiro é clicável */
export const cartaoResumo = (rotulo, valor, rodape = '', classe = '', link = '') =>
  `<${link ? `a href="${link}"` : 'div'} class="card stat"><div class="label">${rotulo}</div><div class="val num ${classe}">${valor}</div>${rodape ? `<div class="foot">${rodape}</div>` : ''}</${link ? 'a' : 'div'}>`;
export const barraDoTopo = (titulo, voltarPara, direita = '') =>
  `<div class="top">${voltarPara ? `<a class="icon-btn" href="${voltarPara}" aria-label="Voltar">${icone('voltar')}</a>` : ''}<h1 class="grow">${escaparHtml(titulo)}</h1>${direita}</div>`;
export const botaoAdicionar = (acao, rotulo = 'Adicionar') => `<button class="btn primary sm" data-acao="${acao}">${icone('adicionar', 16)} ${rotulo}</button>`;

// ---------- Seletor de período (semana / mês / ano) ----------
const TIPOS_DE_PERIODO = [['semana', 'Semana'], ['mes', 'Mês'], ['ano', 'Ano']];

/** filtros: { periodo: 'semana' | 'mes' | 'ano', referencia: 'AAAA-MM-DD' }. As ações levam o prefixo da tela. */
export function seletorDePeriodo(filtros, prefixo) {
  const p = periodo(filtros.periodo, filtros.referencia);
  return `<div class="seg">${TIPOS_DE_PERIODO.map(([tipo, rotulo]) =>
    `<button class="${tipo === filtros.periodo ? 'on' : ''}" data-acao="${prefixo}-tipo-de-periodo" data-valor="${tipo}">${rotulo}</button>`).join('')}</div>
    <div class="pnav"><button class="icon-btn" data-acao="${prefixo}-periodo-anterior" aria-label="Anterior">${icone('esquerda')}</button>
    <button class="plabel" data-acao="${prefixo}-periodo-atual">${p.rotulo}</button>
    <button class="icon-btn" data-acao="${prefixo}-proximo-periodo" aria-label="Próximo">${icone('direita')}</button></div>`;
}

/** Ações do seletor de período de uma tela (para registrarAcoes) */
export function acoesDoPeriodo(prefixo, filtros) {
  return {
    [prefixo + '-tipo-de-periodo']: elemento => { filtros.periodo = elemento.dataset.valor; atualizarTela(); },
    [prefixo + '-periodo-anterior']: () => { filtros.referencia = deslocarReferencia(filtros.periodo, filtros.referencia, -1); atualizarTela(); },
    [prefixo + '-proximo-periodo']: () => { filtros.referencia = deslocarReferencia(filtros.periodo, filtros.referencia, 1); atualizarTela(); },
    [prefixo + '-periodo-atual']: () => { filtros.referencia = hoje(); atualizarTela(); },
  };
}
