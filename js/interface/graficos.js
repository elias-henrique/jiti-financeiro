// Gráficos leves em SVG, sem bibliotecas. Valores em centavos.
import { emReais, emReaisCurto, escaparHtml } from '../utilidades.js';

const LARGURA = 320;
let contadorDeGradientes = 0;

const legenda = itens => `<div class="legend">${itens.map(item => `<span><i style="background:${item.cor}"></i>${escaparHtml(item.rotulo)}</span>`).join('')}</div>`;

/** Barras agrupadas. grupos: [{ curto, valores: { chave: centavos } }]; series: [{ chave, rotulo, cor }] */
export function graficoDeBarras(grupos, series, altura = 150) {
  const topo = 16, rodape = 20, alturaUtil = altura - topo - rodape;
  const maximo = Math.max(1, ...grupos.flatMap(grupo => series.map(serie => grupo.valores[serie.chave] || 0)));
  const larguraDoGrupo = LARGURA / grupos.length, larguraDaBarra = Math.min(12, (larguraDoGrupo - 8) / series.length);
  let svg = '';
  for (const fracao of [0, 0.5, 1]) { const y = topo + alturaUtil - alturaUtil * fracao; svg += `<line x1="0" x2="${LARGURA}" y1="${y}" y2="${y}" class="grid"/>`; }
  svg += `<text x="0" y="10" class="ax">${emReaisCurto(maximo)}</text>`;
  grupos.forEach((grupo, i) => {
    const centro = larguraDoGrupo * i + larguraDoGrupo / 2, inicio = centro - (larguraDaBarra * series.length) / 2;
    series.forEach((serie, j) => {
      const valor = grupo.valores[serie.chave] || 0, alturaDaBarra = valor > 0 ? Math.max(2, (alturaUtil * valor) / maximo) : 0;
      if (alturaDaBarra) svg += `<rect x="${(inicio + j * larguraDaBarra + 0.75).toFixed(1)}" y="${(topo + alturaUtil - alturaDaBarra).toFixed(1)}" width="${(larguraDaBarra - 1.5).toFixed(1)}" height="${alturaDaBarra.toFixed(1)}" rx="2.5" fill="${serie.cor}"><title>${escaparHtml(serie.rotulo)}: ${emReais(valor)}</title></rect>`;
    });
    svg += `<text x="${centro.toFixed(1)}" y="${altura - 5}" text-anchor="middle" class="ax">${escaparHtml(grupo.curto)}</text>`;
  });
  return `<svg viewBox="0 0 ${LARGURA} ${altura}" class="chart-svg" role="img">${svg}</svg>${legenda(series)}`;
}

/** Linha com área preenchida. pontos: [{ curto, valor }] */
export function graficoDeLinha(pontos, cor, altura = 130) {
  const n = pontos.length, topo = 18, rodape = 20, alturaUtil = altura - topo - rodape, margem = 8;
  const valores = pontos.map(ponto => ponto.valor);
  let maximo = Math.max(0, ...valores), minimo = Math.min(0, ...valores);
  if (maximo === minimo) maximo = minimo + 100;
  const x = i => margem + (n === 1 ? (LARGURA - 2 * margem) / 2 : (i * (LARGURA - 2 * margem)) / (n - 1));
  const y = valor => topo + alturaUtil - ((valor - minimo) / (maximo - minimo)) * alturaUtil;
  const idDoGradiente = 'lg' + ++contadorDeGradientes;
  const linha = pontos.map((ponto, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(ponto.valor).toFixed(1)}`).join('');
  const zero = y(0).toFixed(1);
  let svg = `<defs><linearGradient id="${idDoGradiente}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${cor}" stop-opacity=".22"/><stop offset="1" stop-color="${cor}" stop-opacity="0"/></linearGradient></defs>`;
  svg += `<line x1="0" x2="${LARGURA}" y1="${zero}" y2="${zero}" class="grid"/>`;
  svg += `<path d="${linha}L${x(n - 1).toFixed(1)},${zero}L${x(0).toFixed(1)},${zero}Z" fill="url(#${idDoGradiente})"/>`;
  svg += `<path d="${linha}" fill="none" stroke="${cor}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
  const ultimo = pontos[n - 1];
  svg += `<circle cx="${x(n - 1).toFixed(1)}" cy="${y(ultimo.valor).toFixed(1)}" r="3.5" fill="${cor}"/>`;
  svg += `<text x="${LARGURA}" y="11" text-anchor="end" class="ax strong">${escaparHtml(emReais(ultimo.valor))}</text>`;
  pontos.forEach((ponto, i) => {
    if (n > 8 && i % 2) return; // com muitos pontos, mostra um rótulo sim, um não
    svg += `<text x="${x(i).toFixed(1)}" y="${altura - 5}" text-anchor="${i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}" class="ax">${escaparHtml(ponto.curto)}</text>`;
  });
  return `<svg viewBox="0 0 ${LARGURA} ${altura}" class="chart-svg" role="img">${svg}</svg>`;
}

/** Barra horizontal empilhada, com legenda, valores e percentuais. partes: [{ rotulo, valor, cor }] */
export function barraEmpilhada(partes) {
  partes = partes.filter(parte => parte.valor > 0);
  const total = partes.reduce((soma, parte) => soma + parte.valor, 0);
  if (!total) return '<div class="empty">Nenhum recebimento no período.</div>';
  return `<div class="stack">${partes.map(parte => `<i style="width:${((parte.valor / total) * 100).toFixed(2)}%;background:${parte.cor}"></i>`).join('')}</div>
    <div class="stack-legend">${partes.map(parte => `<div><span><i style="background:${parte.cor}"></i>${escaparHtml(parte.rotulo)}</span><span class="num">${emReais(parte.valor)} <em>${Math.round((parte.valor / total) * 100)}%</em></span></div>`).join('')}</div>`;
}
