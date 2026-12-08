// Utilitários: dinheiro (em centavos), datas (ISO local 'AAAA-MM-DD'), texto.

const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const COMPACT = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 });

/** Formata centavos como R$ 1.234,56 */
export const fmt = c => BRL.format((c || 0) / 100);
/** Formato curto para eixos de gráfico: 1,2 mil */
export const fmtShort = c => 'R$ ' + COMPACT.format((c || 0) / 100);
/** Percentual: 10 → "10%", 12.5 → "12,5%" */
export const fmtPct = p => (Math.round((p || 0) * 100) / 100).toLocaleString('pt-BR') + '%';

/** Converte texto digitado ("1.234,56", "150", "150.5") em centavos. Retorna NaN se inválido. */
export function parseMoney(v) {
  if (typeof v === 'number') return Math.round(v * 100);
  let s = String(v ?? '').replace(/R\$|\s/g, '');
  if (!s) return NaN;
  const neg = s.startsWith('-');
  if (neg) s = s.slice(1);
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if ((s.match(/\./g) || []).length > 1 || /\.\d{3}$/.test(s)) s = s.replace(/\./g, '');
  if (!/^\d*\.?\d*$/.test(s) || s === '.') return NaN;
  const n = Math.round(Number(s) * 100);
  return neg ? -n : n;
}
/** Centavos → texto para campo de formulário: 15000 → "150,00" */
export const moneyInput = c => (c == null || isNaN(c) ? '' : (c / 100).toFixed(2).replace('.', ','));

// ---------- Datas ----------
export const pad = n => String(n).padStart(2, '0');
export const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const today = () => iso(new Date());
export const fmtDate = s => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '');
export const fmtDM = s => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : '');
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
export const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);

/** Soma meses mantendo o dia (limitado ao fim do mês): 31/01 + 1 → 28/02 */
export function addMonths(s, n) {
  const d = parse(s), day = d.getDate();
  const t = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
  t.setDate(Math.min(day, last));
  return iso(t);
}
export const startOfMonth = s => s.slice(0, 8) + '01';
export const endOfMonth = s => { const d = parse(s); return iso(new Date(d.getFullYear(), d.getMonth() + 1, 0)); };
/** Semana de segunda a domingo */
export const startOfWeek = s => { const d = parse(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); };
export const endOfWeek = s => addDays(startOfWeek(s), 6);

export const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
export const MONTHS_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

export const longDate = s => { const d = parse(s); return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} de ${MONTHS[d.getMonth()].toLowerCase()} de ${d.getFullYear()}`; };

/** "hoje", "amanhã", "em 3 dias", "ontem", ou DD/MM/AAAA */
export function relDay(s) {
  const n = diffDays(today(), s);
  if (n === 0) return 'hoje';
  if (n === 1) return 'amanhã';
  if (n === -1) return 'ontem';
  if (n > 1 && n < 7) return `em ${n} dias`;
  return fmtDate(s);
}

/** Período (semana | mes | ano) que contém a data de referência */
export function period(type, ref) {
  if (type === 'semana') {
    const s = startOfWeek(ref), e = addDays(s, 6);
    return { type, start: s, end: e, label: `${fmtDM(s)} – ${fmtDate(e)}` };
  }
  if (type === 'ano') return { type, start: ref.slice(0, 4) + '-01-01', end: ref.slice(0, 4) + '-12-31', label: ref.slice(0, 4) };
  return { type: 'mes', start: startOfMonth(ref), end: endOfMonth(ref), label: `${MONTHS[+ref.slice(5, 7) - 1]} ${ref.slice(0, 4)}` };
}
export function shiftRef(type, ref, n) {
  if (type === 'semana') return addDays(ref, 7 * n);
  if (type === 'ano') return `${+ref.slice(0, 4) + n}-01-01`;
  return addMonths(startOfMonth(ref), n);
}
export const inRange = (d, p) => !!d && d >= p.start && d <= p.end;

// ---------- Diversos ----------
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ESC[c]);
