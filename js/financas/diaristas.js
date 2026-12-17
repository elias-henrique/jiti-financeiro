// Gerenciar Diárias: pessoas que trabalham por dia PARA o usuário (pedreiro, ajudante, diarista…) e os dias
// em que cada uma trabalha. Cada dia guarda o valor a pagar; quando o usuário paga, o valor sai do saldo
// disponível (ver saldos.js) e entra nas despesas do período.
//
// Tabelas:
//   workers  { id, nome, funcao, diaria (centavos), excluido?, createdAt }
//   workdays { id, workerId, data, funcao, valor (centavos), status: 'aPagar' | 'pago', pagoEm?, createdAt,
//              descricao?, hora?, local?, diaria?, extras?: [{ desc, valor }], andamento?, previsto?, obs? }
// valor é sempre o TOTAL do dia (diária + extras): é o que sai do saldo ao pagar e o que entra nas contas.
// diaria e extras guardam como esse total foi formado; dias marcados antes desses campos não os têm (a diária
// é o próprio valor). andamento: 'confirmado' (padrão), 'realizado' ou 'cancelado', como nas diárias próprias.
// Dia cancelado e não pago não conta como dinheiro a pagar. previsto: quando o usuário pretende pagar.
// Uma pessoa excluída que já tem dias pagos não é apagada: recebe excluido = true e o histórico continua.
import { listar, obter } from '../dados/estado.js';
import { hoje, diferencaEmDias, somar, inicioDoMes, fimDoMes } from '../utilidades.js';
import { PALETA } from '../cores.js';

/** Funções mais comuns, oferecidas como atalho no cadastro (a pessoa pode escrever qualquer outra) */
export const FUNCOES_COMUNS = ['Pedreiro', 'Ajudante', 'Pintor', 'Eletricista', 'Encanador', 'Diarista', 'Empregada doméstica'];

const comparar = (a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' });
const chaveDoNome = nome => String(nome || '').trim().toLocaleLowerCase('pt-BR');

/** Pessoas cadastradas (sem as excluídas), em ordem alfabética */
export const listarPessoas = () => listar('workers').filter(pessoa => !pessoa.excluido).sort((a, b) => comparar(a.nome, b.nome));
export const nomeDaPessoa = id => obter('workers', id)?.nome || 'Pessoa excluída';
/** Pessoa ativa com esse nome (sem diferenciar maiúsculas e espaços nas pontas) */
export const pessoaPeloNome = (nome, ignorarId) => listarPessoas().find(pessoa => pessoa.id !== ignorarId && chaveDoNome(pessoa.nome) === chaveDoNome(nome));
/** Cor fixa de cada pessoa (a bolinha com a inicial), escolhida pelo id */
export function corDaPessoa(id) {
  let soma = 0;
  for (const letra of String(id)) soma = (soma * 31 + letra.charCodeAt(0)) % 9973;
  return PALETA[soma % PALETA.length];
}
/** Inicial do nome, para a bolinha da pessoa */
export const inicialDaPessoa = id => (nomeDaPessoa(id).trim()[0] || '?').toLocaleUpperCase('pt-BR');

export const diaPago = dia => dia.status === 'pago';
/** Status do trabalho, como nas diárias próprias */
export const ANDAMENTO_DO_DIA = { confirmado: 'Confirmada', realizado: 'Realizada', cancelado: 'Cancelada' };
export const andamentoDoDia = dia => (ANDAMENTO_DO_DIA[dia.andamento] ? dia.andamento : 'confirmado');
export const diaCancelado = dia => dia.andamento === 'cancelado';
/** Ainda conta como dinheiro a pagar: não foi pago nem cancelado */
export const diaAPagar = dia => !diaPago(dia) && !diaCancelado(dia);
export const extrasDoDia = dia => dia.extras || [];
/** Valor da diária sem os extras (dias antigos não guardam: é o próprio valor) */
export const diariaDoDia = dia => dia.diaria ?? dia.valor - somar(extrasDoDia(dia), extra => extra.valor);
/** O trabalho já foi feito: o dia chegou (ou passou) ou foi marcado como realizado; cancelado nunca */
export const diaJaFeito = (dia, dataHoje = hoje()) => !diaCancelado(dia) && (dia.andamento === 'realizado' || dia.data <= dataHoje);
/** O dia ainda não chegou e não foi cancelado nem marcado como realizado */
export const diaAgendado = (dia, dataHoje = hoje()) => !diaCancelado(dia) && !diaJaFeito(dia, dataHoje);
/** Tem previsão de pagamento, ela já passou e o dia não foi pago */
export const pagamentoDoDiaAtrasado = (dia, dataHoje = hoje()) => diaAPagar(dia) && !!dia.previsto && dia.previsto < dataHoje;
/** Situação para mostrar: 'pago' | 'cancelado' | 'atrasado' | 'agendado' | 'aPagar' */
export function situacaoDoDia(dia, dataHoje = hoje()) {
  if (diaPago(dia)) return 'pago';
  if (diaCancelado(dia)) return 'cancelado';
  if (pagamentoDoDiaAtrasado(dia, dataHoje)) return 'atrasado';
  return diaAgendado(dia, dataHoje) ? 'agendado' : 'aPagar';
}
const porDataENome = (a, b) => a.data.localeCompare(b.data) || comparar(nomeDaPessoa(a.workerId), nomeDaPessoa(b.workerId));
/** Todos os dias de trabalho, por data */
export const diasDeTrabalho = () => listar('workdays').sort(porDataENome);
export const diasDaPessoa = id => diasDeTrabalho().filter(dia => dia.workerId === id);
export const diasNaData = data => diasDeTrabalho().filter(dia => dia.data === data);
/** A pessoa já tem um dia marcado nessa data? */
export const jaMarcado = (workerId, data, ignorarId) => listar('workdays').some(dia => dia.workerId === workerId && dia.data === data && dia.id !== ignorarId);

/** Onde uma data fica em relação a hoje: 'passou' | 'hoje' | 'amanha' | 'semana' (até 7 dias) | 'depois' */
export function grupoDaData(data, dataHoje = hoje()) {
  const dias = diferencaEmDias(dataHoje, data);
  if (dias < 0) return 'passou';
  if (dias === 0) return 'hoje';
  if (dias === 1) return 'amanha';
  return dias <= 7 ? 'semana' : 'depois';
}

/**
 * Tudo o que a tela Gerenciar Diárias mostra (dias cancelados ficam de fora, menos dos pagos):
 * - deHoje: quem trabalha hoje
 * - atrasados: dias que já passaram e ainda não foram pagos (mais antigos primeiro)
 * - proximos: dias depois de hoje
 * - faltaPagar: soma dos dias já trabalhados (até hoje, ou marcados como realizados) que não foram pagos
 * - aPagarDepois: soma dos dias que ainda não aconteceram e não foram pagos
 * - pagoNoMes: soma do que foi pago no mês atual
 * - pagosRecentes: os últimos dias pagos (pelo dia do pagamento)
 */
export function resumoDosDiaristas(dataHoje = hoje()) {
  const dias = diasDeTrabalho(), ativos = dias.filter(dia => !diaCancelado(dia) || diaPago(dia));
  const naoPagos = dias.filter(diaAPagar);
  const jaTrabalhados = naoPagos.filter(dia => diaJaFeito(dia, dataHoje));
  const inicio = inicioDoMes(dataHoje), fim = fimDoMes(dataHoje);
  const pagosNoMes = dias.filter(dia => diaPago(dia) && dia.pagoEm >= inicio && dia.pagoEm <= fim);
  return {
    deHoje: ativos.filter(dia => dia.data === dataHoje),
    atrasados: naoPagos.filter(dia => dia.data < dataHoje),
    proximos: ativos.filter(dia => dia.data > dataHoje),
    faltaPagar: somar(jaTrabalhados, dia => dia.valor),
    diasFaltaPagar: jaTrabalhados.length,
    aPagarDepois: somar(naoPagos.filter(dia => !diaJaFeito(dia, dataHoje)), dia => dia.valor),
    pagoNoMes: somar(pagosNoMes, dia => dia.valor),
    diasPagosNoMes: pagosNoMes.length,
    pagosRecentes: dias.filter(diaPago).sort((a, b) => b.pagoEm.localeCompare(a.pagoEm) || porDataENome(b, a)).slice(0, 8),
  };
}

/** Dias que uma pessoa já trabalhou (até hoje, ou marcados como realizados) e ainda não recebeu */
export const diasAPagarDaPessoa = (id, dataHoje = hoje()) => diasDaPessoa(id).filter(dia => diaAPagar(dia) && diaJaFeito(dia, dataHoje));

/**
 * Dias não pagos (e não cancelados) a pagar até uma data (inclusive): entram na previsão do mês como dinheiro
 * que vai sair. Com previsão de pagamento, vale a data prevista; sem ela, o dia do trabalho.
 */
export const diariasAPagarAte = data => diasDeTrabalho().filter(dia => diaAPagar(dia) && (dia.previsto || dia.data) <= data);
