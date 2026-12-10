// Eventos da agenda (as "diárias"): o valor é a diária + os extras. A situação do pagamento é sempre
// CALCULADA a partir dos ganhos ligados ao evento (campo eventId), então nada é contado duas vezes.
//
// Atraso: muita gente trabalha e recebe dias depois, sem data certa. Por isso um valor não recebido é só
// "a receber". Ele só fica "atrasado" quando o usuário informou uma previsão de recebimento (campo previsto)
// e essa data já passou.
//
// Agendada: diária marcada para depois de hoje que ainda não aconteceu. O dinheiro dela ainda não é
// "a receber" (o trabalho não foi feito): entra só na previsão do mês. No dia do trabalho, passa a "a receber".
import { listar, memorizar } from '../dados/estado.js';
import { somar, hoje } from '../utilidades.js';

export const STATUS_DO_EVENTO = { confirmado: 'Confirmada', realizado: 'Realizada', cancelado: 'Cancelada' };

/** Ordena eventos por data e horário */
export const compararPorDataEHora = (a, b) => (a.data + (a.hora || '')).localeCompare(b.data + (b.hora || ''));

export const totalDoEvento = evento => (evento.diaria || 0) + somar(evento.extras || [], extra => extra.valor);

/** A previsão de recebimento informada já passou? (sem previsão, nunca está atrasado) */
export const previsaoVencida = previsto => !!previsto && previsto < hoje();

/** Ganho registrado como "a receber" cuja previsão de recebimento já passou */
export const ganhoAtrasado = ganho => ganho.status === 'pendente' && previsaoVencida(ganho.previsto);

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
 * atrasado: falta receber e a previsão de recebimento informada já passou.
 */
export function resumoDoPagamento(evento) {
  const total = totalDoEvento(evento);
  const pago = somar(pagamentosDoEvento(evento.id).filter(ganho => ganho.status === 'recebido'), ganho => ganho.valor);
  const restante = Math.max(0, total - pago);
  const situacao = total > 0 && pago >= total ? 'pago' : pago > 0 ? 'parcial' : 'pendente';
  const atrasado = evento.status !== 'cancelado' && restante > 0 && previsaoVencida(evento.previsto);
  const agendada = evento.status !== 'cancelado' && evento.status !== 'realizado' && evento.data > hoje();
  return { total, pago, restante, situacao, atrasado, agendada, excedente: Math.max(0, pago - total) };
}
