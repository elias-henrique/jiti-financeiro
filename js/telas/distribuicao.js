// Distribuição automática dos ganhos: categorias com percentuais (a soma nunca passa de 100%).
import { listar, obter, salvar } from '../dados/estado.js';
import { categoriasDeDistribuicao, categoriasAtivas, percentualAtivo, percentualPara, calcularDistribuicao, corDaCategoria, DESTINOS, saldos, situacaoDaReserva } from '../financas/index.js';
import { emReais, emPercentual, gerarId, escaparHtml, lerDinheiro, paraCampoDeDinheiro, hoje, somar, arredondar2 } from '../utilidades.js';
import { registrarAcoes, registrarAcoesDeMudanca, abrirFolha, confirmar, avisar, atualizarTela, barraDoTopo, vazio, linhaDeValor, icone, campoTexto, campoSelecao, caixaDeMarcacao, interruptor, seletorDeCor } from '../interface/index.js';
import { COR, PALETA, primeiraCorLivre } from '../cores.js';

/** Valor usado na simulação (começa em R$ 200,00) */
let valorSimulado = 20000;

registrarAcoes({
  'distribuicao-nova': () => abrirFormularioDeCategoria(null),
  'distribuicao-editar': elemento => abrirFormularioDeCategoria(obter('allocations', elemento.dataset.id)),
});
registrarAcoesDeMudanca({
  'distribuicao-ativar': async elemento => {
    const categoria = obter('allocations', elemento.dataset.id), ligar = elemento.checked;
    const novoTotal = percentualAtivo() + categoria.pct;
    if (ligar && novoTotal > 100) { elemento.checked = false; return avisar(`Não é possível: o total passaria de 100% (${emPercentual(novoTotal)})`); }
    await salvar([{ tabela: 'allocations', gravar: { ...categoria, ativo: ligar } }], `Distribuição: ${categoria.nome} (${emPercentual(categoria.pct)}) ${ligar ? 'ativada' : 'desativada'}`);
  },
  'distribuicao-simular': elemento => { const valor = lerDinheiro(elemento.value); valorSimulado = isNaN(valor) ? 0 : valor; atualizarTela(); },
});

const marcadorDaCategoria = parte => `<i class="dot" style="background:${corDaCategoria(parte.allocId)}"></i>${escaparHtml(parte.nome)} <em class="dim">${emPercentual(parte.pct)}</em>`;

export function renderizar() {
  const categorias = categoriasDeDistribuicao(), total = percentualAtivo(), livre = Math.max(0, 100 - total);
  const saldo = saldos(), reserva = situacaoDaReserva(saldo);
  const simulacao = calcularDistribuicao(valorSimulado), separadoNaSimulacao = somar(simulacao, parte => parte.valor);
  const paraReserva = percentualPara('reserva'), paraInvestimentos = percentualPara('invest');
  const separadas = categorias.filter(categoria => categoria.destino === 'separado');

  return `${barraDoTopo('Separar parte dos ganhos', '#/configuracoes', `<button class="btn primary sm" data-acao="distribuicao-nova">${icone('adicionar', 16)} Categoria</button>`)}
  <p class="muted small mb">Se quiser, o app separa automaticamente uma porcentagem de cada valor <b>que você recebe</b>. Valores a receber não entram, e cada recebimento é separado uma única vez.</p>
  <div class="card">
    <div class="between"><span class="label">Total separado</span><b class="num ${total > 100 ? 'neg' : ''}">${emPercentual(total)}</b></div>
    <div class="stack mt-xs">${categoriasAtivas().map(categoria => `<i style="width:${categoria.pct}%;background:${categoria.cor}"></i>`).join('')}<i style="width:${livre}%;background:${COR.trilho}"></i></div>
    <div class="dim small mt-xs">Livre para uso: ${emPercentual(livre)}</div>
  </div>
  ${!reserva.completa && paraInvestimentos > paraReserva ? `<div class="alert warn mt">${icone('escudo', 17)}<span>Sua reserva ainda não atingiu a meta e você separa mais para investimentos (${emPercentual(paraInvestimentos)}) do que para a reserva (${emPercentual(paraReserva)}). Considere priorizar a reserva.</span></div>` : ''}

  <h2>Categorias</h2>
  <div class="list">${categorias.length ? categorias.map(categoria => `<div class="row-item"><span class="dot" style="background:${categoria.cor}"></span>
    <div class="main" data-acao="distribuicao-editar" data-id="${categoria.id}"><div class="t">${escaparHtml(categoria.nome)} <span class="num muted">${emPercentual(categoria.pct)}</span></div><div class="s">${escaparHtml(DESTINOS[categoria.destino])}</div></div>
    ${interruptor('distribuicao-ativar', categoria.id, categoria.ativo)}</div>`).join('') : vazio('Nada configurado. Toque em + Categoria para separar uma parte de cada ganho (ex.: reserva de emergência 10%).')}</div>

  <h2>Simular recebimento</h2>
  <div class="card">
    <label class="field"><span>Se eu receber</span><div class="money"><em>R$</em><input inputmode="decimal" data-ao-mudar="distribuicao-simular" value="${paraCampoDeDinheiro(valorSimulado)}"></div></label>
    ${simulacao.map(parte => linhaDeValor(marcadorDaCategoria(parte), emReais(parte.valor))).join('')}
    ${linhaDeValor('Separar', emReais(separadoNaSimulacao))}${linhaDeValor('Sobra para usar', emReais(valorSimulado - separadoNaSimulacao), 'total')}
  </div>

  ${separadas.length ? `<h2>Valores separados guardados</h2>
  <div class="list">${separadas.map(categoria => `<div class="row-item"><span class="dot" style="background:${categoria.cor}"></span>
    <div class="main"><div class="t">${escaparHtml(categoria.nome)}</div><div class="s">acumulado dos recebimentos, menos o que já foi usado</div></div>
    <div class="end"><div class="v num">${emReais(saldo['aloc:' + categoria.id] || 0)}</div><button class="btn sm mt-xs" data-acao="movimentacao-nova" data-tipo="liberar" data-conta="aloc:${categoria.id}">Usar</button></div></div>`).join('')}</div>
  <p class="dim small mt-xs">Uma despesa pode ser paga direto de um valor separado: escolha “Pagar com” no cadastro da despesa.</p>` : ''}`;
}

function abrirFormularioDeCategoria(categoria) {
  const nova = !categoria;
  const valores = categoria || { nome: '', pct: 10, destino: 'separado', cor: primeiraCorLivre(listar('allocations').map(c => c.cor), PALETA[0]), ativo: true };
  const conteudo = `<form autocomplete="off">
    ${campoTexto('nome', 'Nome', valores.nome, 'text', 'required placeholder="Ex.: Reserva, Poupança, Doações"')}
    ${campoTexto('pct', 'Percentual de cada recebimento (%)', String(valores.pct).replace('.', ','), 'text', 'inputmode="decimal" required')}
    ${campoSelecao('destino', 'O valor vai para', Object.entries(DESTINOS), valores.destino)}
    ${seletorDeCor(valores.cor)}
    ${caixaDeMarcacao('ativo', 'Ativa', valores.ativo)}
    <p class="hint">Alterações valem para os próximos recebimentos. Os já recebidos mantêm a separação da época (o histórico não muda).</p>
    <button class="btn primary block">${nova ? 'Criar categoria' : 'Salvar'}</button>
    ${nova ? '' : '<button type="button" class="btn danger block mt" data-excluir>Excluir categoria</button>'}</form>`;

  abrirFolha({
    titulo: nova ? 'Nova categoria' : 'Editar categoria', conteudo,
    aoMontar(corpo, fechar) {
      const form = corpo.querySelector('form'), campos = form.elements;
      form.querySelector('[data-excluir]')?.addEventListener('click', async () => {
        const saldoSeparado = categoria.destino === 'separado' ? saldos()['aloc:' + categoria.id] || 0 : 0;
        if (!(await confirmar(`Excluir "${categoria.nome}"? Recebimentos anteriores mantêm o histórico.${saldoSeparado ? ` O saldo separado de ${emReais(saldoSeparado)} volta para o saldo disponível.` : ''}`, { botao: 'Excluir', perigo: true }))) return;
        const operacoes = [{ tabela: 'allocations', excluir: categoria.id }];
        if (saldoSeparado > 0) operacoes.push({ tabela: 'moves', gravar: { id: gerarId(), tipo: 'liberar', valor: saldoSeparado, data: hoje(), de: 'aloc:' + categoria.id, para: 'livre', desc: `Saldo liberado ao excluir ${categoria.nome}`, createdAt: new Date().toISOString() } });
        await salvar(operacoes, `Categoria de distribuição excluída: ${categoria.nome} (${emPercentual(categoria.pct)})`);
        await fechar();
        avisar('Categoria excluída');
      });
      form.onsubmit = async ev => {
        ev.preventDefault();
        const nome = campos.nome.value.trim(), pct = arredondar2(Number(campos.pct.value.replace(',', '.')));
        if (!nome) return avisar('Informe o nome');
        if (!(pct > 0 && pct <= 100)) return avisar('O percentual deve estar entre 0 e 100');
        const ativo = campos.ativo.checked;
        const outrasAtivas = somar(listar('allocations').filter(outra => outra.ativo && outra.id !== categoria?.id), outra => outra.pct);
        if (ativo && outrasAtivas + pct > 100) return avisar(`O total passaria de 100% (${emPercentual(outrasAtivas + pct)}). Máximo para esta categoria: ${emPercentual(100 - outrasAtivas)}`);
        const registro = { ...(categoria || {}), id: categoria?.id || gerarId(), nome, pct, destino: campos.destino.value, cor: campos.cor.value, ativo, ordem: categoria?.ordem ?? listar('allocations').length };
        const antes = categoria ? ` (antes ${emPercentual(categoria.pct)})` : '';
        await salvar([{ tabela: 'allocations', gravar: registro }], `${nova ? 'Categoria de distribuição criada' : 'Categoria de distribuição editada'}: ${nome} ${emPercentual(pct)}${antes} → ${DESTINOS[registro.destino]}`);
        await fechar();
        avisar('Salvo');
      };
    },
  });
}
