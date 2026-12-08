// Categorias de despesa: cadastradas pelo próprio usuário (nenhuma vem pronta). Despesas e cobranças
// guardam o categoriaId; o nome é sempre lido daqui, então renomear uma categoria atualiza tudo.
//
// Uma categoria excluída que já tem despesas não é apagada: recebe excluido = true. Ela some das listas e
// das opções, mas as despesas antigas continuam mostrando o nome dela.
import { listar, obter } from '../dados/estado.js';
import { compararPorOrdemENome } from '../utilidades.js';
import { COR } from '../cores.js';

export const SEM_CATEGORIA = 'Sem categoria';

/** Categorias cadastradas (sem as excluídas), na ordem escolhida pelo usuário */
export const listarCategoriasDeDespesa = () => listar('categories').filter(categoria => !categoria.excluido).sort(compararPorOrdemENome);
/** Categorias para escolher numa despesa (mais a categoria atual dela, mesmo que excluída) */
export const categoriasParaEscolher = idAtual => listarCategoriasDeDespesa()
  .concat(idAtual && obter('categories', idAtual)?.excluido ? [obter('categories', idAtual)] : []);

export const nomeDaCategoriaDeDespesa = id => obter('categories', id)?.nome || SEM_CATEGORIA;
export const corDaCategoriaDeDespesa = id => obter('categories', id)?.cor || COR.cinza;

/** Quantas despesas e cobranças usam a categoria */
export const usosDaCategoria = id => listar('expenses').filter(despesa => despesa.categoriaId === id).length + listar('bills').filter(cobranca => cobranca.categoriaId === id).length;
