// Minhas categorias de despesas: como o usuário organiza os gastos. Ele mesmo cria, edita, exclui e ordena.
import { listar, obter, salvar } from '../dados/estado.js';
import { listarCategoriasDeDespesa, usosDaCategoria } from '../financas/index.js';
import { quantidade, gerarId, moverNaOrdem } from '../utilidades.js';
import { registrarAcoes, abrirFolha, confirmar, avisar, barraDoTopo, vazio, icone, campoTexto, seletorDeCor, linhaDeCadastro } from '../interface/index.js';
import { PALETA, primeiraCorLivre } from '../cores.js';

const mover = async (id, direcao) => { const operacoes = moverNaOrdem(listarCategoriasDeDespesa(), id, direcao); if (operacoes.length) await salvar(operacoes.map(categoria => ({ tabela: 'categories', gravar: categoria }))); };

registrarAcoes({
  'categoria-nova': () => abrirFormularioDeCategoriaDeDespesa(null),
  'categoria-editar': elemento => abrirFormularioDeCategoriaDeDespesa(obter('categories', elemento.dataset.id)),
  'categoria-subir': elemento => mover(elemento.dataset.id, -1),
  'categoria-descer': elemento => mover(elemento.dataset.id, 1),
});

const despesasDa = categoria => listar('expenses').filter(despesa => despesa.categoriaId === categoria.id).length;

export function renderizar() {
  const categorias = listarCategoriasDeDespesa();
  const linhas = categorias.map((categoria, i) => {
    const despesas = despesasDa(categoria);
    return linhaDeCadastro({
      id: categoria.id, cor: categoria.cor, titulo: categoria.nome, detalhe: despesas ? quantidade(despesas, 'despesa', 'despesas') : 'nenhuma despesa ainda',
      acoes: { editar: 'categoria-editar', subir: 'categoria-subir', descer: 'categoria-descer' }, primeiro: i === 0, ultimo: i === categorias.length - 1,
    });
  }).join('');
  return `${barraDoTopo('Minhas categorias de despesas', '#/configuracoes')}
  <p class="muted mb">Grupos para organizar seus gastos. Crie os que fazem sentido para você: aluguel, alimentação, transporte, saúde…</p>
  <button class="btn primary block" data-acao="categoria-nova">${icone('adicionar', 18)} Adicionar categoria</button>
  <div class="list mt">${linhas || vazio('Você ainda não cadastrou nenhuma categoria.')}</div>
  ${categorias.length ? '<p class="dim small mt-xs">Toque numa categoria para mudar o nome ou excluir. Use as setas para mudar a ordem em que elas aparecem.</p>' : ''}`;
}

/** Cadastro e edição de uma categoria de despesa. aoSalvar(categoria): chamado depois de salvar (ex.: para já selecioná-la). */
export function abrirFormularioDeCategoriaDeDespesa(categoria, { aoSalvar } = {}) {
  const nova = !categoria;
  const valores = categoria || { nome: '', cor: primeiraCorLivre(listarCategoriasDeDespesa().map(outra => outra.cor), PALETA[0]) };
  abrirFolha({
    titulo: nova ? 'Nova categoria de despesa' : 'Editar categoria',
    conteudo: `<form autocomplete="off">
      ${campoTexto('nome', 'Nome da categoria', valores.nome, 'text', 'required data-foco maxlength="40" placeholder="Ex.: Aluguel, Alimentação, Transporte"')}
      ${seletorDeCor(valores.cor)}
      <button class="btn primary block">${nova ? 'Salvar categoria' : 'Salvar alterações'}</button>
      ${nova ? '' : '<button type="button" class="btn danger block mt" data-excluir>Excluir categoria</button>'}</form>`,
    aoMontar(corpo, fechar) {
      const form = corpo.querySelector('form'), campos = form.elements;
      form.querySelector('[data-excluir]')?.addEventListener('click', async () => {
        const usos = usosDaCategoria(categoria.id);
        const pergunta = usos
          ? `Excluir "${categoria.nome}"? Ela sai das opções, mas as despesas que já usam essa categoria continuam salvas com esse nome.`
          : `Excluir "${categoria.nome}"?`;
        if (!(await confirmar(pergunta, { botao: 'Excluir', perigo: true }))) return;
        // Com despesas: marca como excluída para não perder o nome no histórico
        await salvar([usos ? { tabela: 'categories', gravar: { ...categoria, excluido: true } } : { tabela: 'categories', excluir: categoria.id }], `Categoria de despesa excluída: ${categoria.nome}`);
        await fechar();
        avisar('Categoria excluída');
      });
      form.onsubmit = async ev => {
        ev.preventDefault();
        const nome = campos.nome.value.trim();
        if (!nome) return avisar('Escreva o nome da categoria');
        const repetida = listarCategoriasDeDespesa().find(outra => outra.id !== categoria?.id && outra.nome.trim().toLowerCase() === nome.toLowerCase());
        if (repetida) return avisar(`Você já tem uma categoria chamada "${repetida.nome}"`);
        const registro = { ...(categoria || {}), id: categoria?.id || gerarId(), nome, cor: campos.cor.value, ordem: categoria?.ordem ?? listarCategoriasDeDespesa().length, createdAt: categoria?.createdAt || new Date().toISOString() };
        await salvar([{ tabela: 'categories', gravar: registro }], `${nova ? 'Categoria de despesa criada' : 'Categoria de despesa editada'}: ${nome}${categoria && categoria.nome !== nome ? ` (antes "${categoria.nome}")` : ''}`);
        await fechar();
        avisar(nova ? 'Categoria salva' : 'Alterações salvas');
        aoSalvar?.(registro);
      };
    },
  });
}
