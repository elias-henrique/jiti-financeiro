// Fontes de renda. As do tipo "diaria" são atividades pagas por dia de trabalho (ex.: Garçom, Diarista):
// aparecem na agenda e têm uma diária padrão.
import { listar, obter } from '../dados/estado.js';
import { compararPorOrdemENome } from '../utilidades.js';
import { COR } from '../cores.js';

export const TIPOS_DE_FONTE = { diaria: 'Por diária (aparece na agenda)', periodico: 'Periódico (ex.: semanal, quinzenal)', outro: 'Outra renda' };

export const listarFontes = () => listar('sources').sort(compararPorOrdemENome);
export const nomeDaFonte = id => obter('sources', id)?.nome || 'Outras rendas';
export const corDaFonte = id => obter('sources', id)?.cor || COR.cinza;

/** Atividades por diária (ex.: Garçom, Diarista, Freelancer) */
export const atividadesPorDiaria = (somenteAtivas = true) => listarFontes().filter(fonte => fonte.tipo === 'diaria' && (!somenteAtivas || fonte.ativo !== false));

/** Atividade de um evento da agenda (eventos antigos, sem atividade, usam a primeira cadastrada) */
export const atividadeDoEvento = evento => (evento.sourceId && obter('sources', evento.sourceId) ? evento.sourceId : atividadesPorDiaria(false)[0]?.id || evento.sourceId || null);
