// Investimentos: meta mensal, percentual automático, carteira cadastrada manualmente, aportes e evolução.
import { all, get, cfg, commit, saveSettings } from '../store.js';
import * as F from '../finance.js';
import { fmt, fmtPct, today, uid, esc, parseMoney, addMonths, startOfMonth, period, MONTHS_SHORT } from '../util.js';
import { onAct, onChangeAct, openSheet, confirmBox, toast, topBar, empty, progress, kv, ico, money, input, select, textarea } from '../ui.js';
import { lineChart } from '../charts.js';
import { histList } from './movs.js';

const TIPOS = ['Renda fixa', 'Tesouro Direto', 'CDB / LCI / LCA', 'Poupança', 'Ações', 'Fundos imobiliários', 'Fundos', 'Criptomoedas', 'Previdência', 'Outro'];

onAct({
  'iv-meta': async () => {
    const v = parseMoney(document.querySelector('#iv-meta').value);
    if (isNaN(v) || v < 0) return toast('Meta inválida');
    await saveSettings({ metaInvestMensal: v }, `Meta mensal de investimentos definida: ${fmt(v)}`);
    toast('Meta atualizada');
  },
  'iv-new': () => openInvestForm(null),
  'iv-edit': el => openInvestForm(get('investments', el.dataset.id)),
});
onChangeAct({
  'iv-padrao': async el => {
    await saveSettings({ investPadraoId: el.value || null }, `Investimento padrão dos aportes automáticos: ${get('investments', el.value)?.nome || 'Geral'}`);
    toast('Investimento padrão atualizado');
  },
});

export function render() {
  const b = F.balances(), inf = F.investInfo(b), res = F.reserveInfo(b), hist = F.accountHistory('invest');
  const invs = all('investments').sort((a, c) => a.nome.localeCompare(c.nome));
  const pts = [];
  for (let i = 11; i >= 0; i--) { const p = period('mes', addMonths(startOfMonth(today()), -i)); pts.push({ short: MONTHS_SHORT[+p.start.slice(5, 7) - 1], v: F.balances(p.end).invest }); }
  const geral = inf.by.geral || 0;

  return `${topBar('Investimentos', '#/mais', `<button class="btn primary sm" data-act="iv-new">${ico('plus', 16)} Investimento</button>`)}
  <div class="card hero">
    <div class="label">Total investido</div><div class="big num">${fmt(inf.total)}</div>
    ${inf.meta ? `${progress(inf.aportesMes / inf.meta, 'var(--blue)')}<div class="between mt-xs small"><span>Aportes no mês: ${fmt(inf.aportesMes)}</span><span>meta ${fmt(inf.meta)}</span></div>` : `<div class="dim small">Aportes no mês: ${fmt(inf.aportesMes)}</div>`}
  </div>
  <div class="row mt"><button class="btn primary" data-act="mv-new" data-k="inv-aporte">Aporte</button><button class="btn" data-act="mv-new" data-k="inv-ret">Resgate</button><button class="btn" data-act="mv-new" data-k="inv-rend">Rendimento</button></div>
  ${!res.completa ? `<div class="alert warn mt">${ico('shield', 17)}<span>Sua reserva de emergência ainda não está completa${res.meta ? ` (faltam ${fmt(res.falta)})` : ''}. Priorize a reserva antes de aumentar os aportes.</span></div>` : ''}

  <h2>Configuração</h2>
  <div class="card">
    <div class="row-end">${money('meta', 'Meta mensal de aportes', inf.meta, 'id="iv-meta"')}<button class="btn" data-act="iv-meta">Salvar</button></div>
    ${kv('Percentual automático dos recebimentos', inf.pct ? fmtPct(inf.pct) : 'nenhum')}
    <p class="dim small">Altere o percentual em <a href="#/distrib">Distribuição dos ganhos</a>.</p>
    <label class="field mt"><span>Aportes automáticos vão para</span><select data-change="iv-padrao"><option value="">Geral / não especificado</option>${invs.map(i => `<option value="${i.id}" ${cfg().investPadraoId === i.id ? 'selected' : ''}>${esc(i.nome)}</option>`).join('')}</select></label>
  </div>

  <h2>Carteira</h2>
  <div class="list">${invs.map(i => `<button class="row-item" data-act="iv-edit" data-id="${i.id}"><span class="dot" style="background:var(--blue)"></span>
      <div class="main"><div class="t">${esc(i.nome)}</div><div class="s">${esc(i.tipo || '')}</div></div><div class="end"><div class="v num">${fmt(inf.by[i.id] || 0)}</div></div></button>`).join('')}
    ${geral || !invs.length ? `<div class="row-item"><span class="dot" style="background:#52525b"></span><div class="main"><div class="t">Geral / não especificado</div><div class="s">aportes sem investimento definido</div></div><div class="end"><div class="v num">${fmt(geral)}</div></div></div>` : ''}</div>

  <h2>Evolução do patrimônio (12 meses)</h2>
  <div class="card chart">${lineChart(pts, '#6aa8ff')}</div>
  <h2>Histórico de aportes e resgates</h2>
  ${histList(hist, 'invest', 'Nenhum aporte registrado.')}`;
}

function openInvestForm(inv) {
  const isNew = !inv, i = inv || { nome: '', tipo: TIPOS[0], obs: '' };
  openSheet({
    title: isNew ? 'Novo investimento' : 'Editar investimento',
    body: `<form autocomplete="off">${input('nome', 'Nome', i.nome, 'text', 'required placeholder="Ex.: Tesouro Selic 2029"')}
      ${select('tipo', 'Tipo', TIPOS.map(t => [t, t]), i.tipo)}${textarea('obs', 'Observações', i.obs)}
      ${isNew ? '' : `<div class="card mb">${kv('Saldo atual', fmt(F.balances().inv[i.id] || 0))}</div>
        <div class="row mb"><button type="button" class="btn sm" data-act="mv-new" data-k="inv-aporte" data-inv="${i.id}">Aporte</button><button type="button" class="btn sm" data-act="mv-new" data-k="inv-ret" data-inv="${i.id}">Resgate</button><button type="button" class="btn sm" data-act="mv-new" data-k="inv-rend" data-inv="${i.id}">Rendimento</button><button type="button" class="btn sm" data-act="mv-new" data-k="inv-perda" data-inv="${i.id}">Perda</button></div>`}
      <button class="btn primary block">${isNew ? 'Cadastrar' : 'Salvar'}</button>
      ${isNew ? '' : '<button type="button" class="btn danger block mt" data-del>Excluir investimento</button>'}</form>`,
    onMount(el, close) {
      const form = el.querySelector('form'), f = form.elements;
      form.querySelector('[data-del]')?.addEventListener('click', async () => {
        const moves = all('moves').filter(m => m.investId === inv.id);
        if (!(await confirmBox(`Excluir "${inv.nome}"? ${moves.length ? 'As movimentações dele passam para "Geral" (o total investido não muda).' : ''}`, { ok: 'Excluir', danger: true }))) return;
        const ops = [{ s: 'investments', del: inv.id }, ...moves.map(m => ({ s: 'moves', put: { ...m, investId: null } }))];
        if (cfg().investPadraoId === inv.id) ops.push({ s: 'settings', put: { ...cfg(), investPadraoId: null } });
        await commit(ops, `Investimento excluído: ${inv.nome}`);
        await close();
        toast('Investimento excluído');
      });
      form.onsubmit = async ev => {
        ev.preventDefault();
        const nome = f.nome.value.trim();
        if (!nome) return toast('Informe o nome');
        const n = { ...(inv || {}), id: inv?.id || uid(), nome, tipo: f.tipo.value, obs: f.obs.value.trim(), createdAt: inv?.createdAt || new Date().toISOString() };
        await commit([{ s: 'investments', put: n }], `${isNew ? 'Investimento cadastrado' : 'Investimento editado'}: ${nome} (${n.tipo})`);
        await close();
        toast('Salvo');
      };
    },
  });
}
