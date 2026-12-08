// Gráficos leves em SVG (sem bibliotecas).
import { fmt, fmtShort, esc } from './util.js';

const W = 320;
let gid = 0;

const legend = items => `<div class="legend">${items.map(s => `<span><i style="background:${s.color}"></i>${esc(s.label)}</span>`).join('')}</div>`;

/** Barras agrupadas. groups: [{short, v:{key:valor}}], series: [{key, label, color}] */
export function barChart(groups, series, H = 150) {
  const n = groups.length, top = 16, bottom = 20, h = H - top - bottom;
  const max = Math.max(1, ...groups.flatMap(g => series.map(s => g.v[s.key] || 0)));
  const gw = W / n, bw = Math.min(12, (gw - 8) / series.length);
  let o = '';
  for (const f of [0, 0.5, 1]) { const y = top + h - h * f; o += `<line x1="0" x2="${W}" y1="${y}" y2="${y}" class="grid"/>`; }
  o += `<text x="0" y="10" class="ax">${fmtShort(max)}</text>`;
  groups.forEach((g, i) => {
    const cx = gw * i + gw / 2, x0 = cx - (bw * series.length) / 2;
    series.forEach((s, j) => {
      const v = g.v[s.key] || 0, bh = v > 0 ? Math.max(2, (h * v) / max) : 0;
      if (bh) o += `<rect x="${(x0 + j * bw + 0.75).toFixed(1)}" y="${(top + h - bh).toFixed(1)}" width="${(bw - 1.5).toFixed(1)}" height="${bh.toFixed(1)}" rx="2.5" fill="${s.color}"><title>${esc(s.label)}: ${fmt(v)}</title></rect>`;
    });
    o += `<text x="${cx.toFixed(1)}" y="${H - 5}" text-anchor="middle" class="ax">${esc(g.short)}</text>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img">${o}</svg>${legend(series)}`;
}

/** Linha com área. points: [{short, v}] */
export function lineChart(points, color, H = 130) {
  const n = points.length, top = 18, bottom = 20, h = H - top - bottom, px = 8;
  const vals = points.map(p => p.v);
  let max = Math.max(0, ...vals), min = Math.min(0, ...vals);
  if (max === min) max = min + 100;
  const x = i => px + (n === 1 ? (W - 2 * px) / 2 : (i * (W - 2 * px)) / (n - 1));
  const y = v => top + h - ((v - min) / (max - min)) * h;
  const id = 'lg' + ++gid;
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join('');
  const base = y(0).toFixed(1);
  let o = `<defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".22"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>`;
  o += `<line x1="0" x2="${W}" y1="${base}" y2="${base}" class="grid"/>`;
  o += `<path d="${d}L${x(n - 1).toFixed(1)},${base}L${x(0).toFixed(1)},${base}Z" fill="url(#${id})"/>`;
  o += `<path d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
  const last = points[n - 1];
  o += `<circle cx="${x(n - 1).toFixed(1)}" cy="${y(last.v).toFixed(1)}" r="3.5" fill="${color}"/>`;
  o += `<text x="${W}" y="11" text-anchor="end" class="ax strong">${esc(fmt(last.v))}</text>`;
  points.forEach((p, i) => {
    if (n > 8 && i % 2) return;
    o += `<text x="${x(i).toFixed(1)}" y="${H - 5}" text-anchor="${i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}" class="ax">${esc(p.short)}</text>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img">${o}</svg>`;
}

/** Barra empilhada horizontal com legenda e valores. parts: [{label, v, color}] */
export function stackBar(parts) {
  parts = parts.filter(p => p.v > 0);
  const total = parts.reduce((s, p) => s + p.v, 0);
  if (!total) return '<div class="empty">Nenhum recebimento no período.</div>';
  return `<div class="stack">${parts.map(p => `<i style="width:${((p.v / total) * 100).toFixed(2)}%;background:${p.color}"></i>`).join('')}</div>
    <div class="stack-legend">${parts.map(p => `<div><span><i style="background:${p.color}"></i>${esc(p.label)}</span><span class="num">${fmt(p.v)} <em>${Math.round((p.v / total) * 100)}%</em></span></div>`).join('')}</div>`;
}
