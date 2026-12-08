// Minhas fontes de renda: de onde vem o dinheiro. O próprio usuário cria, edita, exclui e ordena.
import { listar, obter, salvar } from '../dados/estado.js';
import { listarFontes, usosDaFonte, atividadeDoEvento } from '../financas/index.js';
import { emReais, quantidade, gerarId, lerDinheiro, moverNaOrdem } from '../utilidades.js';
import { registrarAcoes, abrirFolha, confirmar, avisar, barraDoTopo, etiqueta, vazio, icone, campoTexto, caixaDeMarcacao, campoDinheiro, seletorDeCor, linhaDeCadastro } from '../interface/index.js';
import { COR, primeiraCorLivre } from '../cores.js';

const mover = async (id, direcao) => { const operacoes = moverNaOrdem(listarFontes(), id, direcao); if (operacoes.length) await salvar(operacoes.map(fonte => ({ tabela: 'sources', gravar: fonte }))); };

registrarAcoes({
  'fonte-nova': elemento => abrirFormularioDeFonte(null, { diaria: elemento.dataset.tipo === 'diaria' }),
  'fonte-editar': elemento => abrirFormularioDeFonte(obter('sources', elemento.dataset.id)),
  'fonte-subir': elemento => mover(elemento.dataset.id, -1),
  'fonte-descer': elemento => mover(elemento.dataset.id, 1),
});

/** Resumo de uso de uma fonte: diárias (fonte por diária) ou ganhos; sem nada, "nenhum registro ainda" */
function usoDaFonte(fonte) {
  if (fonte.tipo === 'diaria') {
    const diarias = listar('events').filter(evento => atividadeDoEvento(evento) === fonte.id).length;
    return diarias ? quantidade(diarias, 'diária', 'diárias') : 'nenhuma diária ainda';
  }
  const ganhos = listar('incomes').filter(ganho => ganho.sourceId === fonte.id).length;
  return ganhos ? quantidade(ganhos, 'ganho', 'ganhos') : 'nenhum ganho ainda';
}

export function renderizar() {
  const fontes = listarFontes();
  const linhas = fontes.map((fonte, i) => linhaDeCadastro({
    id: fonte.id, cor: fonte.cor, titulo: fonte.nome,
    detalhe: [fonte.tipo === 'diaria' ? `Diária de ${emReais(fonte.diaria || 0)}` : '', usoDaFonte(fonte)].filter(Boolean).join(' · '),
    fim: fonte.ativo === false ? etiqueta('Oculta') : '',
    acoes: { editar: 'fonte-editar', subir: 'fonte-subir', descer: 'fonte-descer' }, primeiro: i === 0, ultimo: i === fontes.length - 1,
  })).join('');
  return `${barraDoTopo('Minhas fontes de renda', '#/configuracoes')}
  <p class="muted mb">De onde vem o seu dinheiro. Cadastre do seu jeito: diárias, salário, entregas, obras, faxinas, vendas…</p>
  <button class="btn primary block" data-acao="fonte-nova">${icone('adicionar', 18)} Adicionar fonte de renda</button>
  <div class="list mt">${linhas || vazio('Você ainda não cadastrou nenhuma fonte de renda.')}</div>
  ${fontes.length ? '<p class="dim small mt-xs">Toque numa fonte para mudar o nome ou excluir. Use as setas para mudar a ordem em que elas aparecem.</p>' : ''}`;
}

/**
 * Cadastro e edição de uma fonte de renda.
 * inicial.diaria: já marca "recebo por diária". aoSalvar(fonte): chamado depois de criar (ex.: para já selecionar a fonte num formulário).
 */
export function abrirFormularioDeFonte(fonte, { diaria = false, aoSalvar } = {}) {
  const nova = !fonte;
  const valores = fonte || { nome: '', tipo: diaria ? 'diaria' : 'outro', diaria: null, cor: primeiraCorLivre(listarFontes().map(outra => outra.cor), COR.turquesa), ativo: true };
  const porDiaria = valores.tipo === 'diaria';
  abrirFolha({
    titulo: nova ? 'Nova fonte de renda' : 'Editar fonte de renda',
    conteudo: `<form autocomplete="off">
      ${campoTexto('nome', 'Nome da fonte de renda', valores.nome, 'text', 'required data-foco maxlength="40" placeholder="Ex.: Diárias, Salário, Entregas"')}
      ${caixaDeMarcacao('porDiaria', 'Recebo por dia de trabalho (diária)', porDiaria)}
      <div id="fonte-diaria" ${porDiaria ? '' : 'hidden'}>
        ${campoDinheiro('diaria', 'Valor da diária <em class="dim">(opcional)</em>', valores.diaria)}
        <p class="hint">Essa fonte aparece na <b>Agenda</b> para você marcar os dias de trabalho. O valor é preenchido sozinho em cada dia, e você pode mudar quando precisar.</p></div>
      ${seletorDeCor(valores.cor)}
      ${valores.ativo === false ? caixaDeMarcacao('ativo', 'Mostrar esta fonte ao registrar ganhos', false) : ''}
      <button class="btn primary block">${nova ? 'Salvar fonte de renda' : 'Salvar alterações'}</button>
      ${nova ? '' : '<button type="button" class="btn danger block mt" data-excluir>Excluir fonte de renda</button>'}</form>`,
    aoMontar(corpo, fechar) {
      const form = corpo.querySelector('form'), campos = form.elements;
      campos.porDiaria.addEventListener('change', () => { corpo.querySelector('#fonte-diaria').hidden = !campos.porDiaria.checked; });
      form.querySelector('[data-excluir]')?.addEventListener('click', async () => {
        const usos = usosDaFonte(fonte.id);
        const pergunta = usos
          ? `Excluir "${fonte.nome}"? Ela sai das opções, mas ${usos === 1 ? 'o registro que já usa essa fonte continua salvo' : `os ${usos} registros que já usam essa fonte continuam salvos`} com esse nome.`
          : `Excluir "${fonte.nome}"?`;
        if (!(await confirmar(pergunta, { botao: 'Excluir', perigo: true }))) return;
        // Com registros: marca como excluída para não perder o nome nos lançamentos antigos
        await salvar([usos ? { tabela: 'sources', gravar: { ...fonte, excluido: true } } : { tabela: 'sources', excluir: fonte.id }], `Fonte de renda excluída: ${fonte.nome}`);
        await fechar();
        avisar('Fonte de renda excluída');
      });
      form.onsubmit = async ev => {
        ev.preventDefault();
        const nome = campos.nome.value.trim();
        if (!nome) return avisar('Escreva o nome da fonte de renda');
        const repetida = listarFontes().find(outra => outra.id !== fonte?.id && outra.nome.trim().toLowerCase() === nome.toLowerCase());
        if (repetida) return avisar(`Você já tem uma fonte chamada "${repetida.nome}"`);
        const marcadaPorDiaria = campos.porDiaria.checked;
        const valorDaDiaria = campos.diaria.value.trim() ? lerDinheiro(campos.diaria.value) : 0;
        if (marcadaPorDiaria && (isNaN(valorDaDiaria) || valorDaDiaria < 0)) return avisar('Valor da diária inválido');
        // Fontes antigas do tipo "periodico" continuam com o tipo delas se não forem marcadas por diária
        const tipo = marcadaPorDiaria ? 'diaria' : (fonte && fonte.tipo !== 'diaria' ? fonte.tipo : 'outro');
        const registro = {
          ...(fonte || {}), id: fonte?.id || gerarId(), nome, tipo, cor: campos.cor.value,
          ativo: campos.ativo ? campos.ativo.checked : true, ordem: fonte?.ordem ?? listarFontes().length,
        };
        if (marcadaPorDiaria) registro.diaria = valorDaDiaria;
        let mensagem = `${nova ? 'Fonte de renda criada' : 'Fonte de renda editada'}: ${nome}`;
        if (fonte && fonte.nome !== nome) mensagem += ` (antes "${fonte.nome}")`;
        if (marcadaPorDiaria) mensagem += `, diária ${emReais(valorDaDiaria)}${fonte?.diaria != null && fonte.diaria !== valorDaDiaria ? ` (antes ${emReais(fonte.diaria)})` : ''}`;
        await salvar([{ tabela: 'sources', gravar: registro }], mensagem);
        await fechar();
        avisar(nova ? 'Fonte de renda salva' : 'Alterações salvas');
        aoSalvar?.(registro);
      };
    },
  });
}

