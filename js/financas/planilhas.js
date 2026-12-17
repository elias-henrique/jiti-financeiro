// Planilhas para abrir no Excel, no Google Planilhas ou no LibreOffice: arquivo CSV no formato brasileiro
// (colunas separadas por ";", vírgula decimal, datas dd/mm/aaaa), em UTF-8 com BOM (para o Excel reconhecer
// os acentos) e linhas terminadas em CRLF.
import { hoje, inicioDoMes, fimDoMes, formatarData, periodo, somar } from '../utilidades.js';
import { diasDeTrabalho, nomeDaPessoa, diaPago, diaCancelado, diaAPagar, diaJaFeito, situacaoDoDia, diariaDoDia, extrasDoDia } from './diaristas.js';

const SEPARADOR = ';';
/** Texto digitado pelo usuário que começa com = + - @ ganha um apóstrofo: a planilha não o trata como fórmula */
const textoSeguro = texto => (/^[=+\-@\t\r]/.test(String(texto ?? '')) ? "'" + texto : String(texto ?? ''));
/** Valor em reais como número da planilha: 15050 → "150,50" */
const dinheiroNaPlanilha = centavos => ((centavos || 0) / 100).toFixed(2).replace('.', ',');
/** Célula com aspas quando tem separador, aspas ou quebra de linha */
const celula = valor => {
  const texto = String(valor ?? '');
  return /[;"\r\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
};
/** Monta o arquivo CSV a partir das linhas (cada linha: lista de células já em texto) */
export const montarCsv = linhas => '﻿' + linhas.map(linha => linha.map(celula).join(SEPARADOR)).join('\r\n') + '\r\n';

// Respostas curtas, para quem abre a planilha entender sem explicação
/** "Trabalho feito?": Sim | Ainda não | Cancelado */
const trabalhoFeito = (dia, dataHoje) => (diaCancelado(dia) ? 'Cancelado' : diaJaFeito(dia, dataHoje) ? 'Sim' : 'Ainda não');
/** "Pago?": Sim, em 03/03/2026 | Não | Não (atrasado) | Não precisa (cancelado) */
function foiPago(dia, dataHoje) {
  const situacao = situacaoDoDia(dia, dataHoje);
  if (situacao === 'pago') return `Sim, em ${formatarData(dia.pagoEm)}`;
  if (situacao === 'cancelado') return 'Não precisa (cancelado)';
  return situacao === 'atrasado' ? 'Não (atrasado)' : 'Não';
}
/** Dia que conta no total do mês: todos, menos os cancelados que não foram pagos */
const contaNoTotal = dia => !diaCancelado(dia) || diaPago(dia);

/**
 * Resumo do mês dos diaristas (mês da data de referência), pelo dia do trabalho:
 * { periodo, dias (a lista, com os cancelados), marcados (quantos dias de trabalho, sem os cancelados que não foram pagos),
 *   feitos, pagos, agendados, cancelados, total, pago, faltaPagar (dias já feitos),
 *   aPagarDepois (dias que ainda não aconteceram), porPessoa: [{ workerId, nome, dias, feitos, pagos, total, pago, faltaPagar }] }
 */
export function resumoDoMesDosDiaristas(referencia, dataHoje = hoje()) {
  const p = periodo('mes', referencia), inicio = inicioDoMes(referencia), fim = fimDoMes(referencia);
  const dias = diasDeTrabalho().filter(dia => dia.data >= inicio && dia.data <= fim);
  const resumir = lista => ({
    dias: lista.filter(contaNoTotal).length,
    feitos: lista.filter(dia => diaJaFeito(dia, dataHoje)).length,
    pagos: lista.filter(diaPago).length,
    total: somar(lista.filter(contaNoTotal), dia => dia.valor),
    pago: somar(lista.filter(diaPago), dia => dia.valor),
    faltaPagar: somar(lista.filter(dia => diaAPagar(dia) && diaJaFeito(dia, dataHoje)), dia => dia.valor),
  });
  const pessoas = [...new Set(dias.map(dia => dia.workerId))];
  const { dias: marcados, ...doMes } = resumir(dias);
  return {
    periodo: p, dias, marcados, ...doMes,
    agendados: dias.filter(dia => situacaoDoDia(dia, dataHoje) === 'agendado').length,
    cancelados: dias.filter(diaCancelado).length,
    aPagarDepois: somar(dias.filter(dia => diaAPagar(dia) && !diaJaFeito(dia, dataHoje)), dia => dia.valor),
    porPessoa: pessoas.map(workerId => ({ workerId, nome: nomeDaPessoa(workerId), ...resumir(dias.filter(dia => dia.workerId === workerId)) }))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
  };
}

/**
 * Planilha do mês dos diaristas, feita para ser lida por qualquer pessoa: primeiro o resumo do mês (quanto deu,
 * quanto já foi pago e quanto falta), depois um dia de trabalho por linha (com "Trabalho feito?" e "Pago?") e,
 * no fim, o resumo de cada pessoa. Devolve { nome (do arquivo), conteudo (CSV), resumo }.
 */
export function planilhaDosDiaristas(referencia, dataHoje = hoje(), agora = new Date()) {
  const resumo = resumoDoMesDosDiaristas(referencia, dataHoje);
  const contados = resumo.dias.filter(contaNoTotal);
  const linhas = [
    [`Diaristas: ${resumo.periodo.rotulo}`],
    [`Gerada em ${formatarData(dataHoje)} às ${agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} pelo Jiti Financeiro`],
    [],
    ['Resumo do mês'],
    ['Total do mês (R$)', dinheiroNaPlanilha(resumo.total)],
    ['Já pago (R$)', dinheiroNaPlanilha(resumo.pago)],
    ['Falta pagar do trabalho já feito (R$)', dinheiroNaPlanilha(resumo.faltaPagar)],
    ['Ainda vai pagar dos dias agendados (R$)', dinheiroNaPlanilha(resumo.aPagarDepois)],
    ['Dias de trabalho', String(resumo.marcados)], ['Dias já feitos', String(resumo.feitos)], ['Dias agendados', String(resumo.agendados)], ['Dias cancelados', String(resumo.cancelados)],
    [],
    ['Todos os dias do mês'],
    ['Data', 'Pessoa', 'O que faz', 'Descrição', 'Horário', 'Local', 'Diária (R$)', 'Extras (R$)', 'Motivo dos extras', 'Total (R$)', 'Trabalho feito?', 'Pago?', 'Previsão de pagamento', 'Observações'],
  ];
  for (const dia of resumo.dias) {
    const extras = extrasDoDia(dia);
    linhas.push([
      formatarData(dia.data), textoSeguro(nomeDaPessoa(dia.workerId)), textoSeguro(dia.funcao || ''), textoSeguro(dia.descricao || ''), dia.hora || '', textoSeguro(dia.local || ''),
      dinheiroNaPlanilha(diariaDoDia(dia)), dinheiroNaPlanilha(somar(extras, extra => extra.valor)), textoSeguro(extras.map(extra => `${extra.desc} (${dinheiroNaPlanilha(extra.valor)})`).join(', ')),
      dinheiroNaPlanilha(dia.valor), trabalhoFeito(dia, dataHoje), foiPago(dia, dataHoje), diaAPagar(dia) && dia.previsto ? formatarData(dia.previsto) : '', textoSeguro(dia.obs || ''),
    ]);
  }
  if (!resumo.dias.length) linhas.push(['Nenhum dia de trabalho neste mês']);
  else {
    linhas.push(['Total (sem os cancelados)', '', '', '', '', '', dinheiroNaPlanilha(somar(contados, diariaDoDia)),
      dinheiroNaPlanilha(somar(contados, dia => somar(extrasDoDia(dia), extra => extra.valor))), '', dinheiroNaPlanilha(resumo.total)]);
  }
  if (resumo.porPessoa.length) {
    linhas.push([], ['Por pessoa'], ['Pessoa', 'Dias', 'Já feitos', 'Pagos', 'Total (R$)', 'Já pago (R$)', 'Falta pagar (R$)']);
    for (const pessoa of resumo.porPessoa) {
      linhas.push([textoSeguro(pessoa.nome), String(pessoa.dias), String(pessoa.feitos), String(pessoa.pagos), dinheiroNaPlanilha(pessoa.total), dinheiroNaPlanilha(pessoa.pago), dinheiroNaPlanilha(pessoa.faltaPagar)]);
    }
  }
  return { nome: `diaristas-${inicioDoMes(referencia).slice(0, 7)}.csv`, conteudo: montarCsv(linhas), resumo };
}
