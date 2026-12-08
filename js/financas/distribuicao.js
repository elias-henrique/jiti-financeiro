// Distribuição automática: cada valor recebido é dividido entre categorias criadas pelo usuário (reserva, investimentos, doações…)
// por percentual. A divisão é calculada UMA vez, quando o dinheiro é recebido, e fica gravada no próprio ganho
// (campo dist), com os percentuais da época.
import { listar, obter, configuracoes } from '../dados/estado.js';
import { somar, arredondar2, compararPorOrdemENome } from '../utilidades.js';
import { COR } from '../cores.js';

export const DESTINOS = { separado: 'Guardar separado (ex.: doações, ajuda à família)', reserva: 'Reserva de emergência', invest: 'Investimentos' };

export const categoriasDeDistribuicao = () => listar('allocations').sort(compararPorOrdemENome);
export const categoriasAtivas = () => categoriasDeDistribuicao().filter(categoria => categoria.ativo && categoria.pct > 0);
export const corDaCategoria = id => obter('allocations', id)?.cor || COR.cinza;

/** Soma dos percentuais das categorias ligadas (nunca passa de 100%) */
export const percentualAtivo = () => arredondar2(somar(categoriasDeDistribuicao().filter(categoria => categoria.ativo), categoria => categoria.pct));
/** Soma dos percentuais ativos que vão para um destino: 'separado', 'reserva' ou 'invest' */
export const percentualPara = destino => arredondar2(somar(categoriasAtivas().filter(categoria => categoria.destino === destino), categoria => categoria.pct));

/**
 * Calcula quanto separar de um valor. Arredonda para baixo em cada categoria: a soma nunca passa do valor,
 * e os centavos que sobram ficam no saldo disponível.
 * base: distribuição gravada antes (para recalcular um ganho editado com os MESMOS percentuais da época).
 */
export function calcularDistribuicao(valor, base) {
  const partes = base || categoriasAtivas().map(categoria => ({ allocId: categoria.id, nome: categoria.nome, destino: categoria.destino, pct: categoria.pct }));
  const investimentoPadrao = configuracoes().investPadraoId || null;
  return partes.map(parte => {
    const calculada = { allocId: parte.allocId, nome: parte.nome, destino: parte.destino, pct: parte.pct, valor: Math.floor(valor * parte.pct / 100) };
    if (parte.destino === 'invest') calculada.investId = base ? (parte.investId ?? null) : investimentoPadrao;
    return calculada;
  });
}

/**
 * Garante a distribuição certa de um ganho (altera e devolve o próprio objeto):
 * - pendente: sem distribuição
 * - marcado "sem distribuição": lista vazia
 * - recebido agora (novo, ou pendente → recebido): calcula com os percentuais atuais
 * - recebido e editado: mantém os percentuais da época e recalcula só os valores
 */
export function prepararGanho(ganho, anterior) {
  if (ganho.status !== 'recebido') { delete ganho.dist; return ganho; }
  if (ganho.semDist) { ganho.dist = []; return ganho; }
  if (anterior && anterior.status === 'recebido' && !anterior.semDist && anterior.dist) {
    ganho.dist = anterior.valor === ganho.valor ? anterior.dist : calcularDistribuicao(ganho.valor, anterior.dist);
  } else ganho.dist = calcularDistribuicao(ganho.valor);
  return ganho;
}

/** Conta que recebe uma parte da distribuição: 'reserva', 'invest' ou 'aloc:<id da categoria>' */
export const contaDaParte = parte => (parte.destino === 'reserva' ? 'reserva' : parte.destino === 'invest' ? 'invest' : 'aloc:' + parte.allocId);
