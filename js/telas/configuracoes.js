// Configurações: atividades por diária, saldo inicial, backup e restauração local, e limpeza dos dados.
import { configuracoes, salvarConfiguracoes, exportarDados, substituirTodosOsDados, contar, TABELAS } from '../dados/estado.js';
import { atividadesPorDiaria } from '../financas/index.js';
import { emReais, hoje, lerDinheiro } from '../utilidades.js';
import { registrarAcoes, registrarAcoesDeMudanca, avisar, confirmar, barraDoTopo, vazio, linhaDeValor, icone, campoDinheiro } from '../interface/index.js';
import { linhaDaFonte } from './fontes.js';

/** Identifica os arquivos de backup deste app (campo "app" do JSON) */
const IDENTIFICADOR_DO_APP = 'jiti-financeiro';
const VERSAO_DO_BACKUP = 1;

let armazenamentoPersistente = null;
navigator.storage?.persisted?.().then(persistente => { armazenamentoPersistente = persistente; });

registrarAcoes({
  'configuracoes-saldo': async () => {
    const saldo = lerDinheiro(document.querySelector('#configuracoes-saldo').value);
    if (isNaN(saldo)) return avisar('Valor inválido');
    const anterior = configuracoes().saldoInicial || 0;
    await salvarConfiguracoes({ saldoInicial: saldo }, `Saldo inicial alterado de ${emReais(anterior)} para ${emReais(saldo)}`);
    avisar('Saldo inicial atualizado');
  },
  'configuracoes-exportar': () => exportarBackup(false),
  'configuracoes-compartilhar': () => exportarBackup(true),
  'configuracoes-restaurar': () => document.querySelector('#configuracoes-arquivo').click(),
  'configuracoes-apagar-tudo': async () => {
    if (!(await confirmar('Apagar TODOS os dados do aplicativo? Faça um backup antes. Esta ação não pode ser desfeita.', { botao: 'Continuar', perigo: true }))) return;
    if (!(await confirmar('Tem certeza? Todos os ganhos, diárias, despesas e históricos serão apagados.', { botao: 'Apagar tudo', perigo: true }))) return;
    await substituirTodosOsDados({});
    avisar('Dados apagados');
    location.hash = '#/inicio';
  },
});

registrarAcoesDeMudanca({
  'configuracoes-arquivo': async elemento => {
    const arquivo = elemento.files[0];
    elemento.value = '';
    if (!arquivo) return;
    let backup;
    try { backup = JSON.parse(await arquivo.text()); } catch { return avisar('Arquivo inválido: não é um backup JSON'); }
    if (backup?.app !== IDENTIFICADOR_DO_APP || !backup.data || typeof backup.data !== 'object') return avisar('Este arquivo não é um backup do Jiti Financeiro');
    const dados = backup.data;
    for (const tabela of TABELAS) {
      if (dados[tabela] && (!Array.isArray(dados[tabela]) || dados[tabela].some(registro => !registro || typeof registro !== 'object' || !registro.id))) return avisar('Backup corrompido: ' + tabela);
    }
    const resumo = `${(dados.incomes || []).length} ganhos, ${(dados.events || []).length} diárias, ${(dados.expenses || []).length} despesas`;
    if (!(await confirmar(`Restaurar o backup de ${new Date(backup.exportedAt).toLocaleString('pt-BR')} (${resumo})? Os dados atuais serão substituídos.`, { botao: 'Restaurar', perigo: true }))) return;
    const restaurados = Object.fromEntries(TABELAS.map(tabela => [tabela, dados[tabela] || []]));
    restaurados.audit.push({ id: 'imp' + Date.now().toString(36), ts: new Date().toISOString(), msg: `Backup restaurado (${resumo})` });
    await substituirTodosOsDados(restaurados);
    avisar('Backup restaurado');
    location.hash = '#/inicio';
  },
});

/** Gera o arquivo de backup. O formato ({ app, version, exportedAt, data }) é mantido para continuar compatível. */
async function exportarBackup(compartilhar) {
  const agora = new Date().toISOString();
  await salvarConfiguracoes({ lastBackup: agora }, 'Backup exportado');
  const backup = { app: IDENTIFICADOR_DO_APP, version: VERSAO_DO_BACKUP, exportedAt: agora, data: exportarDados() };
  const nomeDoArquivo = `jiti-financeiro-backup-${hoje()}.json`;
  // No app Android (APK), salvar e compartilhar são feitos pelo próprio Android
  if (window.JitiAndroid) {
    const json = JSON.stringify(backup);
    if (compartilhar && window.JitiAndroid.compartilharArquivo(nomeDoArquivo, json)) return;
    const local = window.JitiAndroid.salvarArquivo(nomeDoArquivo, json);
    avisar(local ? `Backup salvo em ${local}` : 'Não foi possível salvar o backup');
    return;
  }
  const conteudo = new Blob([JSON.stringify(backup)], { type: 'application/json' });
  if (compartilhar) {
    const arquivo = new File([conteudo], nomeDoArquivo, { type: 'application/json' });
    if (navigator.canShare?.({ files: [arquivo] })) {
      try { await navigator.share({ files: [arquivo], title: 'Backup Jiti Financeiro' }); return; } catch (erro) { if (erro.name === 'AbortError') return; }
    }
    avisar('Compartilhamento indisponível; baixando o arquivo');
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(conteudo);
  link.download = nomeDoArquivo;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  avisar('Backup salvo em Downloads');
}

export function renderizar() {
  const ajustes = configuracoes(), atividades = atividadesPorDiaria(false);
  return `${barraDoTopo('Configurações', '#/mais')}
  <h2>Atividades por diária <button class="btn sm" data-acao="fonte-nova" data-tipo="diaria">+ Adicionar</button></h2>
  <div class="list">${atividades.length ? atividades.map(linhaDaFonte).join('') : vazio('Nenhuma atividade. Adicione o que você faz por diária (ex.: Garçom, Diarista, Fotógrafo).')}</div>
  <p class="dim small mt-xs">Toque numa atividade para mudar o nome ou a diária padrão. Mudar o padrão não altera diárias já cadastradas.</p>

  <h2>Saldo inicial</h2>
  <div class="card"><div class="row-end">${campoDinheiro('saldo', 'Dinheiro que eu já tinha', ajustes.saldoInicial || 0, 'id="configuracoes-saldo"')}<button class="btn" data-acao="configuracoes-saldo">Salvar</button></div>
  <p class="dim small">Valor disponível quando você começou a usar o app. Entra no saldo disponível.</p></div>

  <h2>Backup e restauração</h2>
  <div class="card">
    ${linhaDeValor('Último backup', ajustes.lastBackup ? new Date(ajustes.lastBackup).toLocaleString('pt-BR') : '<span class="warn">nunca</span>')}
    ${linhaDeValor('Registros', `${contar('incomes')} ganhos · ${contar('events')} diárias · ${contar('bills')} cobranças`)}
    ${linhaDeValor('Armazenamento persistente', window.JitiAndroid ? 'sim (app instalado)' : armazenamentoPersistente == null ? '—' : armazenamentoPersistente ? 'sim' : 'não garantido')}
    <div class="row mt"><button class="btn primary" data-acao="configuracoes-exportar">${icone('banco', 16)} Exportar</button><button class="btn" data-acao="configuracoes-compartilhar">Compartilhar</button></div>
    <button class="btn block mt" data-acao="configuracoes-restaurar">Restaurar de um arquivo</button>
    <input type="file" id="configuracoes-arquivo" accept="application/json,.json" data-ao-mudar="configuracoes-arquivo" hidden>
    <p class="dim small mt-xs">Os dados ficam somente neste aparelho. Exporte um backup regularmente e guarde o arquivo em local seguro.</p>
  </div>

  <h2>Zona de perigo</h2>
  <button class="btn danger block" data-acao="configuracoes-apagar-tudo">Apagar todos os dados</button>
  <p class="dim small center mt2">Jiti Financeiro · funciona offline · sem login e sem nuvem</p>`;
}
