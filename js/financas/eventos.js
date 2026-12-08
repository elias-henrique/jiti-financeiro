// Eventos da agenda (as "diárias"): o valor é a diária + os extras. A situação do pagamento é sempre
// CALCULADA a partir dos ganhos ligados ao evento (campo eventId), então nada é contado duas vezes.
import { listar, memorizar } from '../dados/estado.js';
import { somar, hoje } from '../utilidades.js';

export const STATUS_DO_EVENTO = { confirmado: 'Confirmada', realizado: 'Realizada', cancelado: 'Cancelada' };

/** Ordena eventos por data e horário */
export const compararPorDataEHora = (a, b) => (a.data + (a.hora || '')).localeCompare(b.data + (b.hora || ''));

export const totalDoEvento = evento => (evento.diaria || 0) + somar(evento.extras || [], extra => extra.valor);

/** Índice em memória: id do evento → pagamentos ligados a ele, em ordem de data (refeito a cada gravação) */
const pagamentosPorEvento = () => memorizar('pagamentosPorEvento', () => {
  const indice = new Map();
  for (const ganho of listar('incomes')) {
    if (!ganho.eventId) continue;
    if (!indice.has(ganho.eventId)) indice.set(ganho.eventId, []);
    indice.get(ganho.eventId).push(ganho);
  }
  for (const pagamentos of indice.values()) pagamentos.sort((a, b) => a.data.localeCompare(b.data) || (a.createdAt || '').localeCompare(b.createdAt || ''));
  return indice;
});

/** Pagamentos (ganhos) de um evento, em ordem de data */
export const pagamentosDoEvento = id => [...(pagamentosPorEvento().get(id) || [])];

/**
 * Resumo do pagamento de um evento:
 * { total, pago, restante, situacao: 'pendente' | 'parcial' | 'pago', atrasado, excedente }
 */
export function resumoDoPagamento(evento) {
  const total = totalDoEvento(evento);
  const pago = somar(pagamentosDoEvento(evento.id).filter(ganho => ganho.status === 'recebido'), ganho => ganho.valor);
  const restante = Math.max(0, total - pago);
  const situacao = total > 0 && pago >= total ? 'pago' : pago > 0 ? 'parcial' : 'pendente';
  const atrasado = evento.status !== 'cancelado' && restante > 0 && evento.data < hoje();
  return { total, pago, restante, situacao, atrasado, excedente: Math.max(0, pago - total) };
}
