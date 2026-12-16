// Calculadora Financeira: o motor da calculadora, sem tela (a tela fica em telas/calculadora.js).
//
// A conta é uma lista de pedaços: números como foram digitados, com vírgula decimal ('1500,5'; '10%';
// '-200' quando vem de um resultado ou de um valor do app), e as operações '+', '−', '×' e '÷'.
// Multiplicação e divisão são feitas antes da soma e da subtração (150 + 200 × 3 = 750).
// Porcentagem como nas calculadoras de bolso: "200 + 10%" = 220 (10% do que vem antes) e "200 × 10%" = 20.
// Os resultados são dinheiro: ficam em centavos, arredondados para 2 casas.
import { doisDigitos } from '../utilidades.js';

export const OPERACOES = ['+', '−', '×', '÷'];
const MAX_DIGITOS_INTEIROS = 12, MAX_CASAS = 2, MAX_PEDACOS = 99;
/** Acima disso (em reais) o resultado deixa de ser confiável e a calculadora avisa */
const LIMITE = 1e13;

const ehOperacao = pedaco => OPERACOES.includes(pedaco);
const ultimoDe = lista => lista[lista.length - 1];

/** Conta nova. aposIgual: o número na tela é um resultado (digitar um número começa outra conta). anterior: a conta que deu esse resultado. */
export const contaVazia = () => ({ pedacos: [], aposIgual: false, anterior: '' });

/** Acrescenta dígitos ao número respeitando os limites. Devolve null se nada coube. */
function juntarDigitos(numero, digitos) {
  let resultado = numero;
  for (const digito of digitos) {
    const [inteiro, casas] = resultado.replace('-', '').split(',');
    if (casas !== undefined) {
      if (casas.length >= MAX_CASAS) break;
      resultado += digito;
    } else if (inteiro === '0') {
      resultado = resultado.slice(0, -1) + digito;   // "0" vira o dígito digitado
    } else {
      if (inteiro.length >= MAX_DIGITOS_INTEIROS) break;
      resultado += digito;
    }
  }
  return resultado === numero ? null : resultado;
}

/** "12," vira "12" quando a pessoa passa para a próxima operação */
const semVirgulaNoFim = numero => numero.replace(/,$/, '');

/**
 * Aperta uma tecla: '0'–'9', '00', ',', '+', '−', '×', '÷', '%', '⌫' (apagar) ou 'C' (limpar).
 * Devolve a conta nova (a original não muda). O "=" fica com a tela, que também guarda o cálculo no histórico.
 */
export function teclarNaConta(conta, tecla) {
  if (tecla === 'C') return contaVazia();
  let pedacos = [...conta.pedacos];
  const ultimo = ultimoDe(pedacos);
  const numeroAtual = ultimo !== undefined && !ehOperacao(ultimo) ? ultimo : null;
  const pronta = lista => ({ pedacos: lista, aposIgual: false, anterior: '' });

  if (tecla === '⌫') {
    if (!pedacos.length) return contaVazia();
    const encurtado = ultimo.slice(0, -1);
    if (encurtado === '' || encurtado === '-') pedacos.pop(); else pedacos[pedacos.length - 1] = encurtado;
    return pronta(pedacos);
  }
  if (/^\d$/.test(tecla) || tecla === '00') {
    if (conta.aposIgual) return pronta([tecla === '00' ? '0' : tecla]);
    if (numeroAtual === null) {
      if (pedacos.length >= MAX_PEDACOS) return conta;
      return pronta([...pedacos, tecla === '00' ? '0' : tecla]);
    }
    if (numeroAtual.endsWith('%')) return conta;   // depois da porcentagem vem uma operação
    const novo = juntarDigitos(numeroAtual, tecla);
    if (novo === null) return conta;
    pedacos[pedacos.length - 1] = novo;
    return pronta(pedacos);
  }
  if (tecla === ',') {
    if (conta.aposIgual) return pronta(['0,']);
    if (numeroAtual === null) return pedacos.length >= MAX_PEDACOS ? conta : pronta([...pedacos, '0,']);
    if (numeroAtual.includes(',') || numeroAtual.endsWith('%')) return conta;
    pedacos[pedacos.length - 1] = numeroAtual + ',';
    return pronta(pedacos);
  }
  if (ehOperacao(tecla)) {
    if (!pedacos.length) pedacos = ['0'];   // começa do zero: "− 200" vira "0 − 200"
    else if (ehOperacao(ultimo)) { pedacos[pedacos.length - 1] = tecla; return pronta(pedacos); }   // troca a operação
    if (pedacos.length >= MAX_PEDACOS) return conta;
    pedacos[pedacos.length - 1] = semVirgulaNoFim(ultimoDe(pedacos));
    return pronta([...pedacos, tecla]);
  }
  if (tecla === '%') {
    if (numeroAtual === null || numeroAtual.endsWith('%')) return conta;
    pedacos[pedacos.length - 1] = semVirgulaNoFim(numeroAtual) + '%';
    return pronta(pedacos);
  }
  return conta;
}

/** Pedaços sem operações sobrando no fim ("150 +" conta como "150") */
export function pedacosCompletos(pedacos) {
  const lista = [...pedacos];
  while (lista.length && ehOperacao(ultimoDe(lista))) lista.pop();
  return lista.map(pedaco => (ehOperacao(pedaco) ? pedaco : semVirgulaNoFim(pedaco)));
}

/** A conta tem pelo menos uma operação de verdade (é isso que vai para o histórico) */
export const contaTemOperacao = pedacos => pedacosCompletos(pedacos).length >= 3;

const lerNumero = texto => Number(texto.replace('%', '').replace(',', '.'));

/**
 * Faz a conta. Devolve { valor } (centavos), { erro } (texto para mostrar) ou { vazia: true }.
 * Operações sobrando no fim são ignoradas, como numa calculadora comum.
 */
export function calcularConta(pedacos) {
  const lista = pedacosCompletos(pedacos);
  if (!lista.length) return { vazia: true };
  let total = 0, termo = 0, sinal = 1;
  for (let i = 0; i < lista.length; i += 2) {
    const texto = lista[i], operacao = i ? lista[i - 1] : '+';
    const numero = lerNumero(texto), porcentagem = texto.endsWith('%');
    if (!Number.isFinite(numero)) return { erro: 'Conta inválida' };
    if (operacao === '+' || operacao === '−') {
      // Começa um termo novo: fecha o anterior. "a + b%" é b% de tudo o que vem antes.
      if (i) total += sinal * termo;
      sinal = operacao === '−' ? -1 : 1;
      termo = porcentagem ? (i ? total * numero / 100 : numero / 100) : numero;
    } else {
      const fator = porcentagem ? numero / 100 : numero;
      if (operacao === '×') termo *= fator;
      else if (fator === 0) return { erro: 'Não dá para dividir por zero' };
      else termo /= fator;
    }
  }
  total += sinal * termo;
  if (!Number.isFinite(total) || Math.abs(total) >= LIMITE) return { erro: 'Número grande demais' };
  // toPrecision tira o "lixo" do ponto flutuante (0,1 + 0,2 = 0,30000000000000004) antes de arredondar
  return { valor: Math.round(Number((total * 100).toPrecision(15))) || 0 };
}

/** Centavos → pedaço da conta: 75000 → '750'; 12345 → '123,45'; -2050 → '-20,50' */
export function numeroParaPedaco(centavos) {
  const absoluto = Math.abs(Math.round(centavos)), inteiro = Math.floor(absoluto / 100), casas = absoluto % 100;
  return (centavos < 0 && absoluto ? '-' : '') + inteiro + (casas ? ',' + doisDigitos(casas) : '');
}

/** Pedaço para mostrar: '1500,5' → '1.500,5'; '-200' → '−200' */
function formatarPedaco(pedaco) {
  if (ehOperacao(pedaco)) return pedaco;
  const negativo = pedaco.startsWith('-'), porcentagem = pedaco.endsWith('%');
  const [inteiro, casas] = pedaco.replace('-', '').replace('%', '').split(',');
  return (negativo ? '−' : '') + inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (casas !== undefined ? ',' + casas : '') + (porcentagem ? '%' : '');
}

/** Conta para mostrar: "1.500 + 200 × 3" (negativo depois de uma operação vai entre parênteses) */
export const textoDaConta = pedacos => pedacos.map((pedaco, i) => {
  if (ehOperacao(pedaco)) return ` ${pedaco} `;
  const texto = formatarPedaco(pedaco);
  return i && pedaco.startsWith('-') ? `(${texto})` : texto;
}).join('').trim();

/** Resultado para mostrar: 75000 → '750'; 123456 → '1.234,56' */
export const formatarResultado = centavos => formatarPedaco(numeroParaPedaco(centavos));

/**
 * Põe um valor (centavos) na conta: depois de um resultado ou com a conta vazia, começa com ele;
 * depois de um número, soma (+); depois de uma operação, entra no lugar do próximo número.
 * Um valor negativo depois de + ou − troca o sinal da operação (200 + (−50) vira 200 − 50).
 */
export function inserirValorNaConta(conta, centavos) {
  if (conta.aposIgual || !conta.pedacos.length) return { pedacos: [numeroParaPedaco(centavos)], aposIgual: false, anterior: '' };
  const pedacos = [...conta.pedacos];
  if (!ehOperacao(ultimoDe(pedacos))) {
    pedacos[pedacos.length - 1] = semVirgulaNoFim(ultimoDe(pedacos));
    pedacos.push('+');
  }
  const operacao = ultimoDe(pedacos);
  if (centavos < 0 && (operacao === '+' || operacao === '−')) {
    pedacos[pedacos.length - 1] = operacao === '+' ? '−' : '+';
    centavos = -centavos;
  }
  if (pedacos.length >= MAX_PEDACOS) return conta;
  return { pedacos: [...pedacos, numeroParaPedaco(centavos)], aposIgual: false, anterior: '' };
}

/** Conta que soma uma lista de valores (centavos), com o sinal de cada um: [500, -200, 100] → "500 − 200 + 100" */
export function contaDaSoma(valores) {
  let conta = contaVazia();
  for (const valor of valores) conta = inserirValorNaConta(conta, valor);
  return conta;
}

/** Máximo de valores que cabem numa conta de soma (cada valor ocupa dois pedaços) */
export const MAXIMO_DE_VALORES_NA_SOMA = Math.floor(MAX_PEDACOS / 2);
