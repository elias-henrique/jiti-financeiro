// Gerenciar Diárias: pessoas que trabalham por dia PARA o usuário (pedreiro, ajudante, diarista…) e os dias
// em que cada uma trabalha. Cada dia guarda o valor a pagar; quando o usuário paga, o valor sai do saldo
// disponível (ver saldos.js) e entra nas despesas do período.
//
// Tabelas:
//   workers  { id, nome, funcao, diaria (centavos), excluido?, createdAt }
//   workdays { id, workerId, data, funcao, valor (centavos), status: 'aPagar' | 'pago', pagoEm?, createdAt }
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
 * Tudo o que a tela Gerenciar Diárias mostra:
 * - deHoje: quem trabalha hoje
 * - atrasados: dias que já passaram e ainda não foram pagos (mais antigos primeiro)
 * - proximos: dias depois de hoje
 * - faltaPagar: soma dos dias já trabalhados (até hoje) que não foram pagos
 * - aPagarDepois: soma dos dias futuros ainda não pagos
 * - pagoNoMes: soma do que foi pago no mês atual
 * - pagosRecentes: os últimos dias pagos (pelo dia do pagamento)
 */
export function resumoDosDiaristas(dataHoje = hoje()) {
  const dias = diasDeTrabalho();
  const naoPagos = dias.filter(dia => !diaPago(dia));
  const jaTrabalhados = naoPagos.filter(dia => dia.data <= dataHoje);
  const inicio = inicioDoMes(dataHoje), fim = fimDoMes(dataHoje);
  const pagosNoMes = dias.filter(dia => diaPago(dia) && dia.pagoEm >= inicio && dia.pagoEm <= fim);
  return {
    deHoje: dias.filter(dia => dia.data === dataHoje),
    atrasados: naoPagos.filter(dia => dia.data < dataHoje),
    proximos: dias.filter(dia => dia.data > dataHoje),
    faltaPagar: somar(jaTrabalhados, dia => dia.valor),
    diasFaltaPagar: jaTrabalhados.length,
    aPagarDepois: somar(naoPagos.filter(dia => dia.data > dataHoje), dia => dia.valor),
    pagoNoMes: somar(pagosNoMes, dia => dia.valor),
    diasPagosNoMes: pagosNoMes.length,
    pagosRecentes: dias.filter(diaPago).sort((a, b) => b.pagoEm.localeCompare(a.pagoEm) || porDataENome(b, a)).slice(0, 8),
  };
}

/** Dias que uma pessoa já trabalhou (até hoje) e ainda não recebeu */
export const diasAPagarDaPessoa = (id, dataHoje = hoje()) => diasDaPessoa(id).filter(dia => !diaPago(dia) && dia.data <= dataHoje);

/** Dias não pagos até uma data (inclusive): entram na previsão do mês como dinheiro que vai sair */
export const diariasAPagarAte = data => diasDeTrabalho().filter(dia => !diaPago(dia) && dia.data <= data);
