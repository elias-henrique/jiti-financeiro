// Distribuição automática dos ganhos: categorias com percentuais (nunca acima de 100%).
import { all, get, commit } from '../store.js';
import * as F from '../finance.js';
import { fmt, fmtPct, uid, esc, parseMoney, today } from '../util.js';
import { onAct, onChangeAct, openSheet, confirmBox, toast, rerender, topBar, empty, kv, ico, input, select, checkbox, switchEl } from '../ui.js';

let simValor = 20000;

onAct({
  'ds-new': () => openAllocForm(null),
  'ds-edit': el => openAllocForm(get('allocations', el.dataset.id)),
});
onChangeAct({
  'ds-toggle': async el => {
    const a = get('allocations', el.dataset.id), on = el.checked;
    if (on && F.pctAtivo() + a.pct > 100) { el.checked = false; return toast(`Não é possível: o total passaria de 100% (${fmtPct(F.pctAtivo() + a.pct)})`); }
    await commit([{ s: 'allocations', put: { ...a, ativo: on } }], `Distribuição: ${a.nome} (${fmtPct(a.pct)}) ${on ? 'ativada' : 'desativada'}`);
  },
  'ds-sim': el => { const v = parseMoney(el.value); simValor = isNaN(v) ? 0 : v; rerender(); },
});

export function render() {
  const list = F.allocs(), tot = F.pctAtivo(), b = F.balances(), res = F.reserveInfo(b);
  const dist = F.computeDist(simValor), sep = F.sum(dist, d => d.valor);
  const pctRes = F.sum(F.activeAllocs().filter(a => a.destino === 'reserva'), a => a.pct);
  const pctInv = F.sum(F.activeAllocs().filter(a => a.destino === 'invest'), a => a.pct);
  const separados = list.filter(a => a.destino === 'separado');

  return `${topBar('Distribuição dos ganhos', '#/mais', `<button class="btn primary sm" data-act="ds-new">${ico('plus', 16)} Categoria</button>`)}
  <p class="muted small mb">Aplicada automaticamente a cada valor <b>efetivamente recebido</b> — nunca sobre valores previstos, e só uma vez por recebimento.</p>
  <div class="card">
    <div class="between"><span class="label">Total separado</span><b class="num ${tot > 100 ? 'neg' : ''}">${fmtPct(tot)}</b></div>
    <div class="stack mt-xs">${F.activeAllocs().map(a => `<i style="width:${a.pct}%;background:${a.cor}"></i>`).join('')}<i style="width:${Math.max(0, 100 - tot)}%;background:#27272a"></i></div>
    <div class="dim small mt-xs">Livre para uso: ${fmtPct(Math.max(0, 100 - tot))}</div>
  </div>
  ${!res.completa && pctInv > pctRes ? `<div class="alert warn mt">${ico('shield', 17)}<span>Sua reserva ainda não atingiu a meta e você separa mais para investimentos (${fmtPct(pctInv)}) do que para a reserva (${fmtPct(pctRes)}). Considere priorizar a reserva.</span></div>` : ''}

  <h2>Categorias</h2>
  <div class="list">${list.length ? list.map(a => `<div class="row-item"><span class="dot" style="background:${a.cor}"></span>
    <div class="main" data-act="ds-edit" data-id="${a.id}"><div class="t">${esc(a.nome)} <span class="num muted">${fmtPct(a.pct)}</span></div><div class="s">${esc(F.DESTINO[a.destino])}</div></div>
    ${switchEl('ds-toggle', a.id, a.ativo)}</div>`).join('') : empty('Nenhuma categoria. Crie uma para separar automaticamente parte dos ganhos.')}</div>

  <h2>Simular recebimento</h2>
  <div class="card">
    <label class="field"><span>Se eu receber</span><div class="money"><em>R$</em><input inputmode="decimal" data-change="ds-sim" value="${(simValor / 100).toFixed(2).replace('.', ',')}"></div></label>
    ${dist.map(d => kv(`<i class="dot" style="background:${F.allocColor(d.allocId)}"></i>${esc(d.nome)} <em class="dim">${fmtPct(d.pct)}</em>`, fmt(d.valor))).join('')}
    ${kv('Separar', fmt(sep))}${kv('Sobra para usar', fmt(simValor - sep), 'total')}
  </div>

  ${separados.length ? `<h2>Valores separados guardados</h2>
  <div class="list">${separados.map(a => `<div class="row-item"><span class="dot" style="background:${a.cor}"></span>
    <div class="main"><div class="t">${esc(a.nome)}</div><div class="s">acumulado dos recebimentos, menos o que já foi usado</div></div>
    <div class="end"><div class="v num">${fmt(b['aloc:' + a.id] || 0)}</div><button class="btn sm mt-xs" data-act="mv-new" data-k="liberar" data-acc="aloc:${a.id}">Usar</button></div></div>`).join('')}</div>
  <p class="dim small mt-xs">Uma despesa (ex.: dízimo) pode ser paga direto do valor separado — escolha “Pagar com” no cadastro da despesa.</p>` : ''}`;
}

function openAllocForm(al) {
  const isNew = !al;
  const usedColors = all('allocations').map(a => a.cor);
  const a = al || { nome: '', pct: 10, destino: 'separado', cor: F.COLORS.find(c => !usedColors.includes(c)) || F.COLORS[0], ativo: true };
  const body = `<form autocomplete="off">
    ${input('nome', 'Nome', a.nome, 'text', 'required placeholder="Ex.: Ajuda para minha mãe"')}
    ${input('pct', 'Percentual de cada recebimento (%)', String(a.pct).replace('.', ','), 'text', 'inputmode="decimal" required')}
    ${select('destino', 'O valor vai para', Object.entries(F.DESTINO), a.destino)}
    <div class="field"><span>Cor</span><div class="colors">${F.COLORS.map(c => `<label><input type="radio" name="cor" value="${c}" ${c === a.cor ? 'checked' : ''}><i style="background:${c}"></i></label>`).join('')}</div></div>
    ${checkbox('ativo', 'Ativa', a.ativo)}
    <p class="hint">Alterações valem para os próximos recebimentos. Os já recebidos mantêm a separação da época (o histórico não muda).</p>
    <button class="btn primary block">${isNew ? 'Criar categoria' : 'Salvar'}</button>
    ${isNew ? '' : '<button type="button" class="btn danger block mt" data-del>Excluir categoria</button>'}</form>`;

  openSheet({
    title: isNew ? 'Nova categoria' : 'Editar categoria', body,
    onMount(el, close) {
      const form = el.querySelector('form'), f = form.elements;
      form.querySelector('[data-del]')?.addEventListener('click', async () => {
        const saldo = al.destino === 'separado' ? F.balances()['aloc:' + al.id] || 0 : 0;
        if (!(await confirmBox(`Excluir "${al.nome}"? Recebimentos anteriores mantêm o histórico.${saldo ? ` O saldo separado de ${fmt(saldo)} volta para o saldo disponível.` : ''}`, { ok: 'Excluir', danger: true }))) return;
        const ops = [{ s: 'allocations', del: al.id }];
        if (saldo > 0) ops.push({ s: 'moves', put: { id: uid(), tipo: 'liberar', valor: saldo, data: today(), de: 'aloc:' + al.id, para: 'livre', desc: `Saldo liberado ao excluir ${al.nome}`, createdAt: new Date().toISOString() } });
        await commit(ops, `Categoria de distribuição excluída: ${al.nome} (${fmtPct(al.pct)})`);
        await close();
        toast('Categoria excluída');
      });
      form.onsubmit = async ev => {
        ev.preventDefault();
        const nome = f.nome.value.trim(), pct = Math.round(Number(f.pct.value.replace(',', '.')) * 100) / 100;
        if (!nome) return toast('Informe o nome');
        if (!(pct > 0 && pct <= 100)) return toast('O percentual deve estar entre 0 e 100');
        const ativo = f.ativo.checked;
        const outros = F.sum(all('allocations').filter(x => x.ativo && x.id !== al?.id), x => x.pct);
        if (ativo && outros + pct > 100) return toast(`O total passaria de 100% (${fmtPct(outros + pct)}). Máximo para esta categoria: ${fmtPct(100 - outros)}`);
        const n = { ...(al || {}), id: al?.id || uid(), nome, pct, destino: f.destino.value, cor: f.cor.value, ativo, ordem: al?.ordem ?? all('allocations').length };
        const antes = al ? ` (antes ${fmtPct(al.pct)})` : '';
        await commit([{ s: 'allocations', put: n }], `${isNew ? 'Categoria de distribuição criada' : 'Categoria de distribuição editada'}: ${nome} ${fmtPct(pct)}${antes} → ${F.DESTINO[n.destino]}`);
        await close();
        toast('Salvo');
      };
    },
  });
}
