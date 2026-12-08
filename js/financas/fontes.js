// Fontes de renda: cadastradas pelo próprio usuário (nenhuma vem pronta). As marcadas "por diária"
// são pagas por dia de trabalho: aparecem na agenda e têm um valor de diária padrão.
//
// Uma fonte excluída que já tem ganhos ou diárias não é apagada: recebe excluido = true. Ela some das
// listas e das opções, mas os lançamentos antigos continuam mostrando o nome dela.
import { listar, obter } from '../dados/estado.js';
import { compararPorOrdemENome } from '../utilidades.js';
import { COR } from '../cores.js';

/** Tipos gravados no campo "tipo". "periodico" vem de versões antigas e funciona como uma fonte comum. */
export const TIPOS_DE_FONTE = { diaria: 'Por diária', outro: 'Comum', periodico: 'Comum' };

/** Fontes cadastradas (sem as excluídas), na ordem escolhida pelo usuário */
export const listarFontes = () => listar('sources').filter(fonte => !fonte.excluido).sort(compararPorOrdemENome);
/** Fontes que aparecem para escolher num ganho (mais a fonte atual do ganho, mesmo que oculta) */
export const fontesParaEscolher = idAtual => listarFontes().filter(fonte => fonte.ativo !== false || fonte.id === idAtual)
  .concat(idAtual && obter('sources', idAtual)?.excluido ? [obter('sources', idAtual)] : []);

export const nomeDaFonte = id => obter('sources', id)?.nome || 'Sem fonte';
export const corDaFonte = id => obter('sources', id)?.cor || COR.cinza;

/** Quantos ganhos e diárias usam a fonte */
export const usosDaFonte = id => listar('incomes').filter(ganho => ganho.sourceId === id).length + listar('events').filter(evento => evento.sourceId === id).length;

/** Fontes por diária (as que aparecem na agenda) */
export const atividadesPorDiaria = (somenteAtivas = true) => listarFontes().filter(fonte => fonte.tipo === 'diaria' && (!somenteAtivas || fonte.ativo !== false));

/** Fonte de um evento da agenda (eventos antigos, sem fonte, usam a primeira fonte por diária) */
export const atividadeDoEvento = evento => (evento.sourceId && obter('sources', evento.sourceId) ? evento.sourceId : atividadesPorDiaria(false)[0]?.id || evento.sourceId || null);
