// Utilitários sem dependências: dinheiro (sempre em centavos), números, datas (texto ISO local 'AAAA-MM-DD'),
// períodos (semana, mês, ano) e HTML.

const FORMATO_REAL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const FORMATO_COMPACTO = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 });

// ---------- Dinheiro ----------
/** Centavos → texto em reais: 123456 → "R$ 1.234,56" */
export const emReais = centavos => FORMATO_REAL.format((centavos || 0) / 100);
/** Formato curto, para eixos de gráfico: 120000 → "R$ 1,2 mil" */
export const emReaisCurto = centavos => 'R$ ' + FORMATO_COMPACTO.format((centavos || 0) / 100);
/** Percentual: 10 → "10%", 12.5 → "12,5%" */
export const emPercentual = p => (Math.round((p || 0) * 100) / 100).toLocaleString('pt-BR') + '%';

/** Converte o texto digitado ("1.234,56", "150", "150.5") em centavos. Retorna NaN se for inválido. */
export function lerDinheiro(texto) {
  if (typeof texto === 'number') return Math.round(texto * 100);
  let s = String(texto ?? '').replace(/R\$|\s/g, '');
  if (!s) return NaN;
  const negativo = s.startsWith('-');
  if (negativo) s = s.slice(1);
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if ((s.match(/\./g) || []).length > 1 || /\.\d{3}$/.test(s)) s = s.replace(/\./g, '');
  if (!/^\d*\.?\d*$/.test(s) || s === '.') return NaN;
  const centavos = Math.round(Number(s) * 100);
  return negativo ? -centavos : centavos;
}
/** Centavos → texto de campo de formulário: 15000 → "150,00" */
export const paraCampoDeDinheiro = centavos => (centavos == null || isNaN(centavos) ? '' : (centavos / 100).toFixed(2).replace('.', ','));

// ---------- Números e listas ----------
/** Soma os itens de uma lista, ou o valor que a função extrai de cada item */
export const somar = (lista, valorDe = item => item) => lista.reduce((total, item) => total + (valorDe(item) || 0), 0);
export const arredondar2 = n => Math.round(n * 100) / 100;
/** Ordena registros pelo campo "ordem" e, no empate, pelo nome */
/** Quantidade com a palavra no singular ou no plural: quantidade(2, 'ganho', 'ganhos') → '2 ganhos' */
export const quantidade = (n, singular, plural) => `${n} ${n === 1 ? singular : plural}`;
export const compararPorOrdemENome = (a, b) => (a.ordem ?? 99) - (b.ordem ?? 99) || a.nome.localeCompare(b.nome);
/**
 * Move um item uma posição para cima (direcao -1) ou para baixo (+1) numa lista já ordenada.
 * Devolve só os registros cuja ordem mudou, já com a nova ordem (0, 1, 2…), prontos para gravar.
 */
export function moverNaOrdem(lista, id, direcao) {
  const nova = [...lista], de = nova.findIndex(item => item.id === id), para = de + direcao;
  if (de < 0 || para < 0 || para >= nova.length) return [];
  [nova[de], nova[para]] = [nova[para], nova[de]];
  const ordemAntiga = new Map(lista.map(item => [item.id, item.ordem]));
  return nova.map((item, ordem) => ({ ...item, ordem })).filter(item => item.ordem !== ordemAntiga.get(item.id));
}

// ---------- Datas ----------
/** Data usada quando não há limite final */
export const DATA_MAXIMA = '9999-12-31';
export const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
export const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const DIAS_DA_SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

export const doisDigitos = n => String(n).padStart(2, '0');
/** Date → 'AAAA-MM-DD' (no horário local) */
export const paraDataIso = d => `${d.getFullYear()}-${doisDigitos(d.getMonth() + 1)}-${doisDigitos(d.getDate())}`;
/** 'AAAA-MM-DD' → Date (meia-noite no horário local) */
export const lerDataIso = texto => { const [ano, mes, dia] = texto.split('-').map(Number); return new Date(ano, mes - 1, dia); };
export const hoje = () => paraDataIso(new Date());
/** 'AAAA-MM-DD' → "DD/MM/AAAA" */
export const formatarData = data => (data ? `${data.slice(8, 10)}/${data.slice(5, 7)}/${data.slice(0, 4)}` : '');
/** 'AAAA-MM-DD' → "DD/MM" */
export const formatarDiaMes = data => (data ? `${data.slice(8, 10)}/${data.slice(5, 7)}` : '');
/** "segunda, 7 de dezembro de 2026" */
export const dataPorExtenso = data => { const d = lerDataIso(data); return `${DIAS_DA_SEMANA[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()].toLowerCase()} de ${d.getFullYear()}`; };

export const somarDias = (data, dias) => { const d = lerDataIso(data); d.setDate(d.getDate() + dias); return paraDataIso(d); };
export const diferencaEmDias = (de, ate) => Math.round((lerDataIso(ate) - lerDataIso(de)) / 86400000);
/** Soma meses mantendo o dia (limitado ao fim do mês): 31/01 + 1 mês → 28/02 */
export function somarMeses(data, meses) {
  const d = lerDataIso(data), dia = d.getDate();
  const alvo = new Date(d.getFullYear(), d.getMonth() + meses, 1);
  const ultimoDiaDoMes = new Date(alvo.getFullYear(), alvo.getMonth() + 1, 0).getDate();
  alvo.setDate(Math.min(dia, ultimoDiaDoMes));
  return paraDataIso(alvo);
}
export const inicioDoMes = data => data.slice(0, 8) + '01';
export const fimDoMes = data => { const d = lerDataIso(data); return paraDataIso(new Date(d.getFullYear(), d.getMonth() + 1, 0)); };
/** A semana vai de segunda a domingo */
export const inicioDaSemana = data => { const d = lerDataIso(data); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return paraDataIso(d); };

/** "hoje", "amanhã", "em 3 dias", "ontem" ou DD/MM/AAAA */
export function diaRelativo(data) {
  const dias = diferencaEmDias(hoje(), data);
  if (dias === 0) return 'hoje';
  if (dias === 1) return 'amanhã';
  if (dias === -1) return 'ontem';
  if (dias > 1 && dias < 7) return `em ${dias} dias`;
  return formatarData(data);
}

// ---------- Períodos (dia | semana | mes | ano) ----------
/** Período que contém a data de referência: { tipo, inicio, fim, rotulo } */
export function periodo(tipo, referencia) {
  if (tipo === 'dia') {
    const nome = DIAS_DA_SEMANA[lerDataIso(referencia).getDay()];
    return { tipo, inicio: referencia, fim: referencia, rotulo: `${nome[0].toUpperCase()}${nome.slice(1)}, ${formatarData(referencia)}` };
  }
  if (tipo === 'semana') {
    const inicio = inicioDaSemana(referencia), fim = somarDias(inicio, 6);
    return { tipo, inicio, fim, rotulo: `${formatarDiaMes(inicio)} – ${formatarData(fim)}` };
  }
  const ano = referencia.slice(0, 4);
  if (tipo === 'ano') return { tipo, inicio: ano + '-01-01', fim: ano + '-12-31', rotulo: ano };
  return { tipo: 'mes', inicio: inicioDoMes(referencia), fim: fimDoMes(referencia), rotulo: `${MESES[+referencia.slice(5, 7) - 1]} ${ano}` };
}
/** Avança (n > 0) ou volta (n < 0) a data de referência em dias, semanas, meses ou anos */
export function deslocarReferencia(tipo, referencia, n) {
  if (tipo === 'dia') return somarDias(referencia, n);
  if (tipo === 'semana') return somarDias(referencia, 7 * n);
  if (tipo === 'ano') return `${+referencia.slice(0, 4) + n}-01-01`;
  return somarMeses(inicioDoMes(referencia), n);
}
export const dentroDoPeriodo = (data, p) => !!data && data >= p.inicio && data <= p.fim;

/**
 * Períodos dos gráficos, do mais antigo ao atual: semana → 8 semanas; mês → 6 meses; ano → os 12 meses do ano.
 * Cada período ganha um rótulo `curto` para o eixo.
 */
export function periodosDoGrafico(tipo, referencia) {
  const lista = [];
  if (tipo === 'semana') {
    for (let i = 7; i >= 0; i--) { const p = periodo('semana', somarDias(referencia, -7 * i)); lista.push({ ...p, curto: formatarDiaMes(p.inicio) }); }
  } else if (tipo === 'mes') {
    for (let i = 5; i >= 0; i--) { const p = periodo('mes', somarMeses(inicioDoMes(referencia), -i)); lista.push({ ...p, curto: MESES_CURTOS[+p.inicio.slice(5, 7) - 1] }); }
  } else {
    for (let m = 0; m < 12; m++) { const p = periodo('mes', `${referencia.slice(0, 4)}-${doisDigitos(m + 1)}-01`); lista.push({ ...p, curto: MESES_CURTOS[m][0].toUpperCase() }); }
  }
  return lista;
}

// ---------- Diversos ----------
/** Identificador único curto (momento atual + parte aleatória) */
export const gerarId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const ENTIDADES_HTML = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Escapa um texto para inseri-lo com segurança no HTML */
export const escaparHtml = texto => String(texto ?? '').replace(/[&<>"']/g, c => ENTIDADES_HTML[c]);
