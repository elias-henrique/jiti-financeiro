// Pedaços de HTML reaproveitados pelas telas: campos de formulário, blocos visuais e o seletor de período.
// Todos devolvem texto HTML. Textos digitados pelo usuário precisam passar por escaparHtml.
import { escaparHtml, paraCampoDeDinheiro, lerDinheiro, somar, periodo, deslocarReferencia, hoje } from '../utilidades.js';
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
/**
 * Escolha de uma opção entre botões grandes ("chips"), mais fácil de tocar que uma lista suspensa.
 * opcoes: [{ valor, rotulo, cor }]. Fica sem nenhuma marcada se valor não estiver entre as opções.
 * botaoNovo: texto do botão que cria uma opção nova (o formulário trata o clique em [data-nova-opcao]).
 */
export const seletorDeOpcoes = (nome, rotulo, opcoes, valor, botaoNovo = '') =>
  `<div class="field"><span>${rotulo}</span><div class="chips wrap" data-opcoes="${nome}">${opcoes.map(opcao => opcaoDoSeletor(nome, opcao, String(opcao.valor) === String(valor))).join('')}${botaoNovo ? `<button type="button" class="chip add" data-nova-opcao="${nome}">${icone('adicionar', 15)} ${botaoNovo}</button>` : ''}</div></div>`;
/** Uma opção do seletorDeOpcoes (também usada para acrescentar a opção recém-criada) */
export const opcaoDoSeletor = (nome, { valor, rotulo, cor }, marcada) =>
  `<label class="chip-opcao"><input type="radio" name="${nome}" value="${escaparHtml(valor)}" ${marcada ? 'checked' : ''}><span>${cor ? `<i class="dot" style="background:${cor}"></i>` : ''}${escaparHtml(rotulo)}</span></label>`;
/** Acrescenta uma opção nova ao seletorDeOpcoes de um formulário e já a deixa marcada */
export function acrescentarOpcao(formulario, nome, opcao) {
  const grupo = formulario.querySelector(`[data-opcoes="${nome}"]`);
  grupo.querySelector('[data-nova-opcao]').insertAdjacentHTML('beforebegin', opcaoDoSeletor(nome, opcao, true));
  grupo.querySelector(`input[value="${CSS.escape(String(opcao.valor))}"]`).checked = true;
}

/** Escolha de cor da paleta (campo "cor") */
export const seletorDeCor = corAtual => `<div class="field"><span>Cor</span><div class="colors">${PALETA.map(cor => `<label><input type="radio" name="cor" value="${cor}" ${cor === corAtual ? 'checked' : ''}><i style="background:${cor}"></i></label>`).join('')}</div></div>`;

// ---------- Blocos visuais ----------
/** cor: '', 'green', 'red', 'amber' ou 'blue' (classes do CSS) */
export const etiqueta = (texto, cor = '') => `<span class="badge ${cor}">${escaparHtml(texto)}</span>`;
/** Situação de um pagamento, sempre com as mesmas palavras e cores em todo o app */
const SITUACOES = { recebido: ['Recebido', 'green'], parcial: ['Parcial', 'blue'], aReceber: ['A receber', 'amber'], atrasado: ['Atrasado', 'red'], agendada: ['Agendada', ''], agendado: ['Agendado', ''], pago: ['Pago', 'green'], aPagar: ['A pagar', 'amber'] };
/** situacao: 'recebido' | 'parcial' | 'aReceber' | 'atrasado' | 'agendada' (diária que ainda vai acontecer) | 'agendado' (ganho) | 'pago' | 'aPagar' (despesas) */
export const etiquetaDeSituacao = situacao => etiqueta(...SITUACOES[situacao]);
export const vazio = texto => `<div class="empty">${escaparHtml(texto)}</div>`;
/** fracao: de 0 a 1 */
export const barraDeProgresso = (fracao, cor) => `<div class="progress"><i style="width:${(Math.max(0, Math.min(1, fracao || 0)) * 100).toFixed(1)}%${cor ? ';background:' + cor : ''}"></i></div>`;
// ---------- Valores extras (diárias próprias e de diaristas) ----------
/** Uma linha de valor extra: descrição (o motivo), valor e botão de remover */
export const linhaDeExtra = (extra = { desc: '', valor: null }, textoDaDescricao = 'Descrição') => `<div class="extra-row">
  <input name="extraDescricao" placeholder="${escaparHtml(textoDaDescricao)}" value="${escaparHtml(extra.desc)}">
  <div class="money"><em>R$</em><input name="extraValor" inputmode="decimal" placeholder="0,00" value="${extra.valor != null ? paraCampoDeDinheiro(extra.valor) : ''}"></div>
  <button type="button" class="icon-btn" data-extra-remover aria-label="Remover">✕</button></div>`;

/** Campo "Valores extras": as linhas e os atalhos + Hora extra, + Adicional e + Outro valor. id: da caixa das linhas. */
export const campoDeExtras = (extras, id, textoDaDescricao = 'Descrição') => `<div class="field"><span>Valores extras <em class="dim">(opcional)</em></span>
  <div id="${id}" data-extras data-texto="${escaparHtml(textoDaDescricao)}">${(extras || []).map(extra => linhaDeExtra(extra, textoDaDescricao)).join('')}</div>
  <div class="chips wrap"><button type="button" class="chip" data-extra-adicionar="Hora extra">+ Hora extra</button><button type="button" class="chip" data-extra-adicionar="Adicional">+ Adicional</button><button type="button" class="chip" data-extra-adicionar="">+ Outro valor</button></div></div>`;

/** Liga os atalhos de adicionar e os botões de remover. aoMudar: chamado quando o total pode ter mudado. */
export function ligarExtras(form, aoMudar) {
  const caixa = form.querySelector('[data-extras]');
  form.addEventListener('click', ev => {
    const adicionar = ev.target.closest('[data-extra-adicionar]'), remover = ev.target.closest('[data-extra-remover]');
    if (adicionar) {
      caixa.insertAdjacentHTML('beforeend', linhaDeExtra({ desc: adicionar.dataset.extraAdicionar, valor: null }, caixa.dataset.texto));
      caixa.lastElementChild.querySelector('[name=extraValor]').focus();
    }
    if (remover) { remover.closest('.extra-row').remove(); aoMudar?.(); }
  });
}

/** Soma dos valores extras digitados (os inválidos contam como zero), para o total que aparece no formulário */
export const somaDosExtrasDigitados = form => somar([...form.querySelectorAll('[name=extraValor]')], campoDoExtra => lerDinheiro(campoDoExtra.value) || 0);

/** Lê os extras do formulário: { extras: [{ desc, valor }] } ou { erro }. Linhas sem valor são ignoradas. */
export function lerExtras(form, descricaoPadrao = 'Extra') {
  const descricoes = [...form.querySelectorAll('[name=extraDescricao]')], valores = [...form.querySelectorAll('[name=extraValor]')], extras = [];
  for (let i = 0; i < valores.length; i++) {
    const valor = lerDinheiro(valores[i].value);
    if (valores[i].value.trim() && isNaN(valor)) return { erro: 'Valor de extra inválido' };
    if (valor) extras.push({ desc: descricoes[i].value.trim() || descricaoPadrao, valor });
  }
  return { extras };
}

/** Linha "rótulo ........ valor" */
export const linhaDeValor = (rotulo, valor, classe = '') => `<div class="kv ${classe}"><span class="k">${rotulo}</span><span class="num">${valor}</span></div>`;
/** Cartão com um número em destaque; com link, o cartão inteiro é clicável */
export const cartaoResumo = (rotulo, valor, rodape = '', classe = '', link = '') =>
  `<${link ? `a href="${link}"` : 'div'} class="card stat"><div class="label">${rotulo}</div><div class="val num ${classe}">${valor}</div>${rodape ? `<div class="foot">${rodape}</div>` : ''}</${link ? 'a' : 'div'}>`;
export const barraDoTopo = (titulo, voltarPara, direita = '') =>
  `<div class="top">${voltarPara ? `<a class="icon-btn" href="${voltarPara}" aria-label="Voltar">${icone('voltar')}</a>` : ''}<h1 class="grow">${escaparHtml(titulo)}</h1>${direita}</div>`;
export const botaoAdicionar = (acao, rotulo = 'Adicionar') => `<button class="btn primary sm" data-acao="${acao}">${icone('adicionar', 16)} ${rotulo}</button>`;
/** Item de menu: ícone, título, descrição curta e um valor opcional à direita */
export const itemDeMenu = (link, nomeDoIcone, titulo, descricao, valor = '') => `<a class="row-item menu" href="${link}"><span class="menu-ico">${icone(nomeDoIcone)}</span>
  <div class="main"><div class="t">${titulo}</div><div class="s">${descricao}</div></div>${valor !== '' ? `<div class="end"><span class="v num">${valor}</span></div>` : ''}<span class="dim">${icone('direita', 18)}</span></a>`;

/**
 * Linha de um cadastro do usuário (fontes de renda, categorias): toque para editar e setas para mudar a ordem.
 * acoes: { editar, subir, descer } (nomes de ação); primeiro/ultimo escondem a seta que não faz sentido.
 */
export const linhaDeCadastro = ({ id, cor, titulo, detalhe, fim = '', acoes, primeiro, ultimo }) =>
  `<div class="row-item cadastro"><button class="cadastro-main" data-acao="${acoes.editar}" data-id="${id}"><span class="dot" style="background:${cor}"></span>
    <span class="main"><span class="t">${escaparHtml(titulo)}</span><span class="s">${detalhe}</span></span>${fim}</button>
    <span class="ordem"><button class="icon-btn mini" data-acao="${acoes.subir}" data-id="${id}" aria-label="Subir" ${primeiro ? 'disabled' : ''}>${icone('cima', 16)}</button><button class="icon-btn mini" data-acao="${acoes.descer}" data-id="${id}" aria-label="Descer" ${ultimo ? 'disabled' : ''}>${icone('baixo', 16)}</button></span></div>`;

// ---------- Seletor de período (semana / mês / ano) ----------
const TIPOS_DE_PERIODO = [['semana', 'Semana'], ['mes', 'Mês'], ['ano', 'Ano']];

/**
 * filtros: { periodo: 'semana' | 'mes' | 'ano', referencia: 'AAAA-MM-DD' }. As ações levam o prefixo da tela.
 * tipos: os períodos que aparecem, como [tipo, rótulo] (a calculadora também usa 'dia').
 */
export function seletorDePeriodo(filtros, prefixo, tipos = TIPOS_DE_PERIODO) {
  const p = periodo(filtros.periodo, filtros.referencia);
  return `<div class="seg">${tipos.map(([tipo, rotulo]) =>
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
