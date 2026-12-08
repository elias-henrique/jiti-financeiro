// Configurações: atividades por diária, saldo inicial, backup/restauração local e limpeza de dados.
import { cfg, saveSettings, exportData, replaceAll, count, STORES } from '../store.js';
import * as F from '../finance.js';
import { fmt, today, parseMoney } from '../util.js';
import { onAct, onChangeAct, toast, confirmBox, topBar, kv, ico, money } from '../ui.js';
import { sourceRow } from './fontes.js';

const APP = 'jiti-financeiro';
let persisted = null;
navigator.storage?.persisted?.().then(v => { persisted = v; });

onAct({
  'cf-saldo': async () => {
    const v = parseMoney(document.querySelector('#cf-saldo').value);
    if (isNaN(v)) return toast('Valor inválido');
    const antes = cfg().saldoInicial || 0;
    await saveSettings({ saldoInicial: v }, `Saldo inicial alterado de ${fmt(antes)} para ${fmt(v)}`);
    toast('Saldo inicial atualizado');
  },
  'cf-export': () => exportBackup(false),
  'cf-share': () => exportBackup(true),
  'cf-import': () => document.querySelector('#cf-file').click(),
  'cf-wipe': async () => {
    if (!(await confirmBox('Apagar TODOS os dados do aplicativo? Faça um backup antes. Esta ação não pode ser desfeita.', { ok: 'Continuar', danger: true }))) return;
    if (!(await confirmBox('Tem certeza? Todos os ganhos, diárias, despesas e históricos serão apagados.', { ok: 'Apagar tudo', danger: true }))) return;
    await replaceAll({});
    toast('Dados apagados');
    location.hash = '#/inicio';
  },
});

onChangeAct({
  'cf-file': async el => {
    const file = el.files[0];
    el.value = '';
    if (!file) return;
    let payload;
    try { payload = JSON.parse(await file.text()); } catch { return toast('Arquivo inválido: não é um backup JSON'); }
    if (payload?.app !== APP || typeof payload.data !== 'object') return toast('Este arquivo não é um backup do Jiti Financeiro');
    const d = payload.data;
    for (const s of STORES) if (d[s] && (!Array.isArray(d[s]) || d[s].some(r => !r || typeof r !== 'object' || !r.id))) return toast('Backup corrompido: ' + s);
    const resumo = `${(d.incomes || []).length} ganhos, ${(d.events || []).length} diárias, ${(d.expenses || []).length} despesas`;
    if (!(await confirmBox(`Restaurar o backup de ${new Date(payload.exportedAt).toLocaleString('pt-BR')} (${resumo})? Os dados atuais serão substituídos.`, { ok: 'Restaurar', danger: true }))) return;
    const data = Object.fromEntries(STORES.map(s => [s, d[s] || []]));
    data.audit.push({ id: 'imp' + Date.now().toString(36), ts: new Date().toISOString(), msg: `Backup restaurado (${resumo})` });
    await replaceAll(data);
    toast('Backup restaurado');
    location.hash = '#/inicio';
  },
});

async function exportBackup(share) {
  const now = new Date().toISOString();
  await saveSettings({ lastBackup: now }, 'Backup exportado');
  const payload = { app: APP, version: 1, exportedAt: now, data: exportData() };
  const name = `jiti-financeiro-backup-${today()}.json`;
  const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
  if (share) {
    const file = new File([blob], name, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'Backup Jiti Financeiro' }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    toast('Compartilhamento indisponível; baixando o arquivo');
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast('Backup salvo em Downloads');
}

export function render() {
  const c = cfg(), diarias = F.diariaSources(false);
  return `${topBar('Configurações', '#/mais')}
  <h2>Atividades por diária <button class="btn sm" data-act="fo-new" data-tipo="diaria">+ Adicionar</button></h2>
  <div class="list">${diarias.length ? diarias.map(sourceRow).join('') : '<div class="empty">Nenhuma atividade. Adicione o que você faz por diária (ex.: Garçom, Diarista, Fotógrafo).</div>'}</div>
  <p class="dim small mt-xs">Toque numa atividade para mudar o nome ou a diária padrão. Mudar o padrão não altera diárias já cadastradas.</p>

  <h2>Saldo inicial</h2>
  <div class="card"><div class="row-end">${money('saldo', 'Dinheiro que eu já tinha', c.saldoInicial || 0, 'id="cf-saldo"')}<button class="btn" data-act="cf-saldo">Salvar</button></div>
  <p class="dim small">Valor disponível quando você começou a usar o app. Entra no saldo disponível.</p></div>

  <h2>Backup e restauração</h2>
  <div class="card">
    ${kv('Último backup', c.lastBackup ? new Date(c.lastBackup).toLocaleString('pt-BR') : '<span class="warn">nunca</span>')}
    ${kv('Registros', `${count('incomes')} ganhos · ${count('events')} diárias · ${count('bills')} cobranças`)}
    ${kv('Armazenamento persistente', persisted == null ? '—' : persisted ? 'sim' : 'não garantido')}
    <div class="row mt"><button class="btn primary" data-act="cf-export">${ico('db', 16)} Exportar</button><button class="btn" data-act="cf-share">Compartilhar</button></div>
    <button class="btn block mt" data-act="cf-import">Restaurar de um arquivo</button>
    <input type="file" id="cf-file" accept="application/json,.json" data-change="cf-file" hidden>
    <p class="dim small mt-xs">Os dados ficam somente neste aparelho. Exporte um backup regularmente e guarde o arquivo em local seguro.</p>
  </div>

  <h2>Zona de perigo</h2>
  <button class="btn danger block" data-act="cf-wipe">Apagar todos os dados</button>
  <p class="dim small center mt2">Jiti Financeiro · funciona offline · sem login e sem nuvem</p>`;
}
