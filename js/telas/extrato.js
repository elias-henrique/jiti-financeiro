// Extrato: histórico completo de movimentações efetivas, com filtros por período, tipo e categoria.
import { obter } from '../dados/estado.js';
import { extrato } from '../financas/index.js';
import { emReais, dataPorExtenso, hoje, periodo, escaparHtml, somar } from '../utilidades.js';
import { registrarAcoes, registrarAcoesDeMudanca, atualizarTela, barraDoTopo, seletorDePeriodo, acoesDoPeriodo, vazio } from '../interface/index.js';
import { abrirFormularioDeGanho } from './ganhos.js';
import { abrirCobranca } from './despesas.js';
import { abrirFormularioDeMovimentacao } from './movimentacoes.js';
import { abrirDiaDeTrabalho } from './diaristas.js';

const TIPOS = [['todos', 'Tudo'], ['entrada', 'Entradas'], ['saida', 'Saídas'], ['transferencia', 'Transferências']];
const SINAL = { entrada: '+', saida: '−', transferencia: '' };
const COR_DO_VALOR = { entrada: 'pos', saida: 'neg', transferencia: 'muted' };

const filtros = { periodo: 'mes', referencia: hoje(), tipo: 'todos', categoria: 'todas' };

registrarAcoes({
  ...acoesDoPeriodo('extrato', filtros),
  'extrato-tipo': elemento => { filtros.tipo = elemento.dataset.valor; filtros.categoria = 'todas'; atualizarTela(); },
  'extrato-abrir': elemento => {
    const { ganho, cobranca, movimentacao, diaDeTrabalho } = elemento.dataset;
    if (ganho) abrirFormularioDeGanho(obter('incomes', ganho));
    else if (cobranca) abrirCobranca(obter('bills', cobranca));
    else if (diaDeTrabalho) abrirDiaDeTrabalho(diaDeTrabalho);
    else if (movimentacao) abrirFormularioDeMovimentacao(null, obter('moves', movimentacao));
  },
});
registrarAcoesDeMudanca({ 'extrato-categoria': elemento => { filtros.categoria = elemento.value; atualizarTela(); } });

export function renderizar() {
  let itens = extrato(periodo(filtros.periodo, filtros.referencia));
  if (filtros.tipo !== 'todos') itens = itens.filter(item => item.tipo === filtros.tipo);
  const categorias = [...new Map(itens.map(item => [item.filtro, item.rotuloDoFiltro])).entries()];
  if (filtros.categoria !== 'todas') itens = itens.filter(item => item.filtro === filtros.categoria);
  const entradas = somar(itens.filter(item => item.tipo === 'entrada'), item => item.valor);
  const saidas = somar(itens.filter(item => item.tipo === 'saida'), item => -item.valor);

  let ultimoDia = '', linhas = '';
  for (const item of itens) {
    if (item.data !== ultimoDia) { linhas += `<div class="day-head">${dataPorExtenso(item.data)}</div>`; ultimoDia = item.data; }
    const origem = item.ganhoId ? `data-ganho="${item.ganhoId}"` : item.cobrancaId ? `data-cobranca="${item.cobrancaId}"` : item.diaDeTrabalhoId ? `data-dia-de-trabalho="${item.diaDeTrabalhoId}"` : `data-movimentacao="${item.movimentacaoId}"`;
    linhas += `<button class="row-item" data-acao="extrato-abrir" ${origem}><span class="dot" style="background:${item.cor}"></span>
      <div class="main"><div class="t">${escaparHtml(item.titulo)}</div><div class="s">${escaparHtml(item.detalhe)}</div></div>
      <div class="end"><div class="v num ${COR_DO_VALOR[item.tipo]}">${SINAL[item.tipo]}${emReais(Math.abs(item.valor))}</div></div></button>`;
  }

  return `${barraDoTopo('Extrato', '#/mais')}
  ${seletorDePeriodo(filtros, 'extrato')}
  <div class="seg mt">${TIPOS.map(([valor, rotulo]) =>
    `<button class="${filtros.tipo === valor ? 'on' : ''}" data-acao="extrato-tipo" data-valor="${valor}">${rotulo}</button>`).join('')}</div>
  ${categorias.length > 1 ? `<label class="field mt"><span>Categoria</span><select data-ao-mudar="extrato-categoria"><option value="todas">Todas</option>${categorias.map(([valor, rotulo]) => `<option value="${escaparHtml(valor)}" ${filtros.categoria === valor ? 'selected' : ''}>${escaparHtml(rotulo)}</option>`).join('')}</select></label>` : ''}
  <div class="grid3 mt">
    <div class="card stat"><div class="label">Entradas</div><div class="val num pos">${emReais(entradas)}</div></div>
    <div class="card stat"><div class="label">Saídas</div><div class="val num neg">${emReais(saidas)}</div></div>
    <div class="card stat"><div class="label">Resultado</div><div class="val num ${entradas - saidas < 0 ? 'neg' : ''}">${emReais(entradas - saidas)}</div></div>
  </div>
  <div class="list mt">${linhas || vazio('Nenhuma movimentação neste período.')}</div>`;
}
