// Movimentações manuais: depósitos e retiradas da reserva; aportes, resgates e rendimentos dos investimentos;
// uso de valores separados. Também monta o histórico de uma conta (telas de reserva e investimentos).
import { listar, obter, salvar } from '../dados/estado.js';
import { saldos, nomeDaConta, ROTULOS_DE_MOVIMENTACAO } from '../financas/index.js';
import { emReais, formatarData, hoje, gerarId, escaparHtml, lerDinheiro } from '../utilidades.js';
import { registrarAcoes, abrirFolha, confirmar, avisar, atualizarTela, vazio, campoDinheiro, campoTexto, campoSelecao } from '../interface/index.js';
import { abrirFormularioDeGanho } from './ganhos.js';
import { abrirCobranca } from './despesas.js';

const ORIGENS = [['livre', 'Saldo disponível'], ['ext', 'Dinheiro de fora do app (já guardado)']];
const DESTINOS_DO_RESGATE = [['livre', 'Voltar para o saldo disponível'], ['ext', 'Usado diretamente']];

/** Tipos de movimentação: contas de origem (de) e destino (para) fixas, ou opções para o usuário escolher */
const TIPOS = {
  'res-dep': { titulo: 'Depositar na reserva', para: 'reserva', opcoesDeOrigem: ORIGENS },
  'res-ret': { titulo: 'Retirar da reserva', de: 'reserva', opcoesDeDestino: [['livre', 'Voltar para o saldo disponível'], ['ext', 'Usado diretamente numa emergência']] },
  'inv-aporte': { titulo: 'Registrar aporte', para: 'invest', opcoesDeOrigem: ORIGENS, escolheInvestimento: true },
  'inv-ret': { titulo: 'Registrar resgate', de: 'invest', opcoesDeDestino: DESTINOS_DO_RESGATE, escolheInvestimento: true },
  'inv-rend': { titulo: 'Registrar rendimento', de: 'ext', para: 'invest', escolheInvestimento: true },
  'inv-perda': { titulo: 'Registrar desvalorização', de: 'invest', para: 'ext', escolheInvestimento: true },
  'liberar': { titulo: 'Usar valor separado', opcoesDeDestino: [['ext', 'Usado / entregue diretamente'], ['livre', 'Liberar para o saldo disponível']] },
};

const ITENS_POR_PAGINA = 20, ITENS_A_MAIS = 50;
const itensVisiveis = {};   // chave da lista → quantos itens mostrar

registrarAcoes({
  'movimentacao-nova': elemento => abrirFormularioDeMovimentacao(elemento.dataset.tipo, null, { conta: elemento.dataset.conta, investId: elemento.dataset.investimento }),
  'movimentacao-abrir': elemento => {
    const { movimentacao, ganho, cobranca } = elemento.dataset;
    if (movimentacao) abrirFormularioDeMovimentacao(null, obter('moves', movimentacao));
    else if (ganho) abrirFormularioDeGanho(obter('incomes', ganho));
    else if (cobranca) abrirCobranca(obter('bills', cobranca));
  },
  'movimentacao-mostrar-mais': elemento => {
    const chave = elemento.dataset.lista;
    itensVisiveis[chave] = (itensVisiveis[chave] || ITENS_POR_PAGINA) + ITENS_A_MAIS;
    atualizarTela();
  },
});

/** Histórico de uma conta, paginado. chave identifica a lista (para lembrar quantos itens mostrar). */
export function listaDoHistorico(historico, chave, textoSeVazio) {
  const limite = itensVisiveis[chave] || ITENS_POR_PAGINA;
  if (!historico.length) return `<div class="list">${vazio(textoSeVazio)}</div>`;
  return `<div class="list">${historico.slice(0, limite).map(linhaDoHistorico).join('')}</div>
    ${historico.length > limite ? `<button class="btn block mt" data-acao="movimentacao-mostrar-mais" data-lista="${chave}">Mostrar mais (${historico.length - limite})</button>` : ''}`;
}

/** Linha do histórico de uma conta (itens de historicoDaConta) */
function linhaDoHistorico(item) {
  const origem = item.movimentacaoId ? `data-movimentacao="${item.movimentacaoId}"` : item.ganhoId ? `data-ganho="${item.ganhoId}"` : `data-cobranca="${item.cobrancaId}"`;
  const investimento = item.investId !== undefined ? (obter('investments', item.investId)?.nome || 'Geral') : '';
  const tipo = item.tipo === 'auto' ? 'automático' : item.tipo === 'conta' ? 'despesa' : ROTULOS_DE_MOVIMENTACAO[item.tipo] || '';
  const entrada = item.valor >= 0;
  return `<button class="row-item" data-acao="movimentacao-abrir" ${origem}><span class="dot" style="background:${entrada ? 'var(--green)' : 'var(--red)'}"></span>
    <div class="main"><div class="t">${escaparHtml(item.descricao)}</div><div class="s">${formatarData(item.data)} · ${escaparHtml(tipo)}${investimento ? ' · ' + escaparHtml(investimento) : ''}</div></div>
    <div class="end"><div class="v num ${entrada ? 'pos' : 'neg'}">${entrada ? '+' : '−'}${emReais(Math.abs(item.valor))}</div></div></button>`;
}

/** Cadastro e edição de uma movimentação. inicial: { conta (valor separado, no tipo "liberar"), investId } */
export function abrirFormularioDeMovimentacao(tipo, movimentacao, inicial = {}) {
  tipo = movimentacao?.tipo || tipo;
  const definicao = TIPOS[tipo];
  const contaSeparada = movimentacao?.de?.startsWith('aloc:') ? movimentacao.de : inicial.conta;
  const origemFixa = definicao.de || (tipo === 'liberar' ? contaSeparada : null);
  const investimentos = listar('investments').sort((a, b) => a.nome.localeCompare(b.nome));
  const valores = movimentacao || {
    valor: null, data: hoje(), de: definicao.opcoesDeOrigem ? 'livre' : origemFixa,
    para: definicao.opcoesDeDestino ? definicao.opcoesDeDestino[0][0] : definicao.para, investId: inicial.investId || null, desc: '',
  };
  const conteudo = `<form autocomplete="off">
    ${tipo === 'liberar' ? `<p class="muted mb">${escaparHtml(nomeDaConta(contaSeparada))} · saldo ${emReais(saldos()[contaSeparada] || 0)}</p>` : ''}
    ${campoDinheiro('valor', 'Valor', valores.valor, 'required data-foco')}
    ${campoTexto('data', 'Data', valores.data, 'date', 'required')}
    ${definicao.opcoesDeOrigem ? campoSelecao('de', 'Origem do dinheiro', definicao.opcoesDeOrigem, valores.de) : ''}
    ${definicao.opcoesDeDestino ? campoSelecao('para', 'Destino', definicao.opcoesDeDestino, valores.para) : ''}
    ${definicao.escolheInvestimento ? campoSelecao('investId', 'Investimento', [['', 'Geral / não especificado'], ...investimentos.map(investimento => [investimento.id, investimento.nome])], valores.investId || '') : ''}
    ${campoTexto('desc', 'Descrição (opcional)', valores.desc, 'text', `placeholder="${escaparHtml(ROTULOS_DE_MOVIMENTACAO[tipo])}"`)}
    <button class="btn primary block">${movimentacao ? 'Salvar alterações' : 'Registrar'}</button>
    ${movimentacao ? '<button type="button" class="btn danger block mt" data-excluir>Excluir movimentação</button>' : ''}</form>`;

  abrirFolha({
    titulo: movimentacao ? 'Editar movimentação' : definicao.titulo, conteudo,
    aoMontar(corpo, fechar) {
      const form = corpo.querySelector('form'), campos = form.elements;
      form.querySelector('[data-excluir]')?.addEventListener('click', async () => {
        if (!(await confirmar('Excluir esta movimentação? Os saldos serão recalculados.', { botao: 'Excluir', perigo: true }))) return;
        await salvar([{ tabela: 'moves', excluir: movimentacao.id }], `Movimentação excluída: ${movimentacao.desc || ROTULOS_DE_MOVIMENTACAO[tipo]}, ${emReais(movimentacao.valor)} (${formatarData(movimentacao.data)})`);
        await fechar();
        avisar('Movimentação excluída');
      });
      form.onsubmit = async ev => {
        ev.preventDefault();
        const valor = lerDinheiro(campos.valor.value);
        if (!(valor > 0)) return avisar('Informe um valor maior que zero');
        const registro = {
          ...(movimentacao || {}), id: movimentacao?.id || gerarId(), tipo, valor, data: campos.data.value,
          de: campos.de ? campos.de.value : origemFixa, para: campos.para ? campos.para.value : definicao.para,
          investId: definicao.escolheInvestimento ? (campos.investId.value || null) : undefined,
          desc: campos.desc.value.trim(), createdAt: movimentacao?.createdAt || new Date().toISOString(),
        };
        // Não deixa retirar mais do que existe na reserva, nos investimentos ou no valor separado
        if (registro.de !== 'livre' && registro.de !== 'ext') {
          const saldo = saldos();
          let disponivel = registro.de === 'invest' ? (saldo.porInvestimento[registro.investId || 'geral'] || 0) : (saldo[registro.de] || 0);
          const mesmaOrigem = movimentacao && movimentacao.de === registro.de && (movimentacao.investId || null) === (registro.investId || null);
          if (mesmaOrigem) disponivel += movimentacao.valor; // ao editar, o valor antigo volta a estar disponível
          if (valor > disponivel) return avisar(`Saldo insuficiente: disponível ${emReais(disponivel)}`);
        }
        await salvar([{ tabela: 'moves', gravar: registro }], `${movimentacao ? 'Movimentação editada' : ROTULOS_DE_MOVIMENTACAO[tipo]}: ${emReais(valor)} em ${formatarData(registro.data)}, de ${nomeDaConta(registro.de)} para ${nomeDaConta(registro.para)}${registro.desc ? ' (' + registro.desc + ')' : ''}`);
        await fechar();
        avisar('Registrado');
      };
    },
  });
}
