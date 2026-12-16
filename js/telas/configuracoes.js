// Minhas configurações: tudo o que o usuário personaliza (abas que aparecem, fontes de renda, categorias de despesa, distribuição),
// os lembretes das diárias no celular, o saldo inicial, o backup e a restauração local, e a limpeza dos dados.
import { configuracoes, salvarConfiguracoes, exportarDados, substituirTodosOsDados, contar, TABELAS } from '../dados/estado.js';
import { listarFontes, listarCategoriasDeDespesa, percentualAtivo, configDosLembretes, OPCOES_DE_ANTECEDENCIA, HORA_DA_VESPERA, lembretesDasDiarias } from '../financas/index.js';
import { lembretesDisponiveis, notificacoesLiberadas, abrirAjustesDeNotificacao, enviarLembreteDeTeste } from '../celular.js';
import { emReais, emPercentual, hoje, lerDinheiro } from '../utilidades.js';
import { registrarAcoes, registrarAcoesDeMudanca, avisar, confirmar, barraDoTopo, linhaDeValor, icone, campoDinheiro, campoSelecao, itemDeMenu, interruptor, ABAS, abaVisivel, abasOcultas } from '../interface/index.js';

/** Identifica os arquivos de backup deste app (campo "app" do JSON) */
const IDENTIFICADOR_DO_APP = 'jiti-financeiro';
/**
 * 2: inclui a tabela categories. 3: inclui workers e workdays (Gerenciar Diárias). 4: inclui calculos (Calculadora Financeira).
 * Backups de versões anteriores continuam podendo ser restaurados (são convertidos ao carregar).
 */
const VERSAO_DO_BACKUP = 4;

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
  'lembretes-testar': () => {
    if (!notificacoesLiberadas()) return avisar('Primeiro libere as notificações do app');
    enviarLembreteDeTeste();
    avisar('Pronto! Em alguns segundos chega um lembrete de teste');
  },
  'lembretes-liberar': () => abrirAjustesDeNotificacao(),
  'configuracoes-exportar': () => exportarBackup(false),
  'configuracoes-compartilhar': () => exportarBackup(true),
  'configuracoes-restaurar': () => document.querySelector('#configuracoes-arquivo').click(),
  'configuracoes-apagar-tudo': async () => {
    if (!(await confirmar('Apagar TODOS os dados do aplicativo? Faça um backup antes. Esta ação não pode ser desfeita.', { botao: 'Continuar', perigo: true }))) return;
    if (!(await confirmar('Tem certeza? Todos os ganhos, diárias, despesas, diaristas, fontes de renda, categorias e históricos serão apagados.', { botao: 'Apagar tudo', perigo: true }))) return;
    await substituirTodosOsDados({});
    avisar('Dados apagados');
    location.hash = '#/inicio';
  },
});

/** Grava uma mudança nos lembretes (ativo, antecedência ou véspera); o app reagenda os lembretes sozinho */
const mudarLembretes = (alteracao, mensagem) => salvarConfiguracoes({ lembretes: { ...configDosLembretes(), ...alteracao } }, mensagem);

registrarAcoesDeMudanca({
  'abas-mostrar': async elemento => {
    const aba = ABAS.find(item => item.tela === elemento.dataset.id);
    const ocultas = abasOcultas().filter(tela => tela !== aba.tela);
    if (!elemento.checked) ocultas.push(aba.tela);
    await salvarConfiguracoes({ abasOcultas: ocultas }, `Aba ${aba.rotulo} ${elemento.checked ? 'mostrada' : 'escondida'} na barra de baixo`);
    avisar(elemento.checked ? `A aba ${aba.rotulo} voltou para a barra de baixo` : `Aba ${aba.rotulo} escondida. Ela continua em Mais.`);
  },
  'lembretes-ativo': async elemento => {
    await mudarLembretes({ ativo: elemento.checked }, elemento.checked ? 'Lembretes das diárias ligados' : 'Lembretes das diárias desligados');
    avisar(elemento.checked ? 'Lembretes ligados' : 'Lembretes desligados');
  },
  'lembretes-antes': async elemento => {
    const antes = Number(elemento.value), rotulo = OPCOES_DE_ANTECEDENCIA.find(([minutos]) => minutos === antes)?.[1] || '';
    await mudarLembretes({ antes }, `Lembrete das diárias: ${rotulo}`);
    avisar('Vou avisar ' + rotulo);
  },
  'lembretes-vespera': async elemento => {
    await mudarLembretes({ vespera: elemento.checked }, elemento.checked ? 'Lembrete na véspera ligado' : 'Lembrete na véspera desligado');
    avisar(elemento.checked ? 'Também aviso na véspera' : 'Sem aviso na véspera');
  },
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
    const resumo = `${(dados.incomes || []).length} ganhos, ${(dados.events || []).length} diárias, ${(dados.expenses || []).length} despesas${(dados.workdays || []).length ? `, ${(dados.workdays || []).length} dias de diaristas` : ''}`;
    if (!(await confirmar(`Restaurar o backup de ${new Date(backup.exportedAt).toLocaleString('pt-BR')} (${resumo})? Os dados atuais serão substituídos.`, { botao: 'Restaurar', perigo: true }))) return;
    const restaurados = Object.fromEntries(TABELAS.map(tabela => [tabela, dados[tabela] || []]));
    restaurados.audit.push({ id: 'imp' + Date.now().toString(36), ts: new Date().toISOString(), msg: `Backup restaurado (${resumo})` });
    await substituirTodosOsDados(restaurados);
    avisar('Backup restaurado');
    location.hash = '#/inicio';
  },
});

/** Abas do aplicativo: o usuário escolhe o que aparece na barra de baixo (o Início sempre aparece) */
const secaoDeAbas = () => `<h2>Abas do aplicativo</h2>
  <p class="muted small mb secao-texto">Escolha o que aparece na barra de baixo. Esconder uma aba não apaga nada.</p>
  <div class="list">${ABAS.map(aba => `<div class="row-item static aba-opcao"><span class="menu-ico">${icone(aba.icone)}</span>
    <span class="main"><span class="t">${aba.tela === 'diaristas' ? 'Gerenciar Diárias' : aba.rotulo}</span><span class="s">${aba.tela === 'diaristas' ? 'Quem trabalha para você por dia (aba Diaristas)' : aba.descricao}</span></span>
    ${aba.fixa ? '<span class="dim small">Sempre aparece</span>' : interruptor('abas-mostrar', aba.tela, abaVisivel(aba.tela))}</div>`).join('')}</div>`;

/** Lembretes das diárias: no app instalado, avisos no celular; no navegador, só a explicação */
function secaoDeLembretes() {
  if (!lembretesDisponiveis()) {
    return `<h2>Lembretes das diárias</h2>
    <div class="card"><p class="muted small">As diárias de hoje e de amanhã aparecem em destaque na tela inicial. Os avisos no celular, mesmo com o app fechado, funcionam no app instalado (APK).</p></div>`;
  }
  const config = configDosLembretes(), liberadas = notificacoesLiberadas(), agendados = config.ativo ? lembretesDasDiarias(config).length : 0;
  const marcacao = (acao, rotulo, marcada) => `<label class="check"><input type="checkbox" data-ao-mudar="${acao}" ${marcada ? 'checked' : ''}> <span>${rotulo}</span></label>`;
  return `<h2>Lembretes das diárias</h2>
  <div class="card">
    ${marcacao('lembretes-ativo', '<b>Avisar no celular antes de cada diária</b>', config.ativo)}
    ${config.ativo ? `
      ${campoSelecao('antes', 'Quando avisar no dia', OPCOES_DE_ANTECEDENCIA, config.antes, 'data-ao-mudar="lembretes-antes"')}
      ${marcacao('lembretes-vespera', `Avisar também na véspera, às ${HORA_DA_VESPERA}h`, config.vespera)}
      <p class="dim small mt-xs">Diárias sem horário são lembradas às 7h do dia. ${agendados ? `${agendados === 1 ? '1 lembrete agendado' : `${agendados} lembretes agendados`} para as próximas diárias.` : 'Nenhuma diária confirmada para lembrar agora.'}</p>
      ${liberadas ? '' : `<div class="alert warn mt">${icone('alerta', 17)}<span class="alert-main"><span class="alert-texto">As notificações do app estão desligadas no celular</span><span class="alert-detalhe">Sem elas, os lembretes não aparecem.</span></span></div>
      <button class="btn primary block mt" data-acao="lembretes-liberar">Liberar notificações</button>`}
      <button class="btn block mt" data-acao="lembretes-testar">${icone('sino', 16)} Enviar um lembrete de teste</button>
      <p class="dim small mt-xs">Não chegou? Em alguns celulares (como Xiaomi) é preciso permitir o <b>início automático</b> do app e tirar a economia de bateria dele, nos ajustes do Android.</p>` : ''}
  </div>`;
}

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
  const ajustes = configuracoes(), fontes = listarFontes().length, categorias = listarCategoriasDeDespesa().length;
  const cadastradas = (n, singular, plural) => (n ? `${n} ${n === 1 ? singular : plural}` : 'nenhuma ainda');
  return `${barraDoTopo('Minhas configurações', '#/mais')}
  <p class="muted mb">Deixe o app do seu jeito. Tudo o que você cadastra aqui é seu e fica só neste aparelho.</p>

  ${secaoDeAbas()}

  <h2>Personalizar</h2>
  <div class="list">
    ${itemDeMenu('#/fontes', 'entrada', 'Minhas fontes de renda', `De onde vem o seu dinheiro · ${cadastradas(fontes, 'cadastrada', 'cadastradas')}`)}
    ${itemDeMenu('#/categorias', 'saida', 'Minhas categorias de despesas', `Como você organiza os gastos · ${cadastradas(categorias, 'cadastrada', 'cadastradas')}`)}
    ${itemDeMenu('#/distribuicao', 'pizza', 'Separar parte dos ganhos', 'Guardar uma porcentagem de cada recebimento', emPercentual(percentualAtivo()))}
  </div>

  ${secaoDeLembretes()}

  <h2>Saldo inicial</h2>
  <div class="card"><div class="row-end">${campoDinheiro('saldo', 'Dinheiro que eu já tinha', ajustes.saldoInicial || 0, 'id="configuracoes-saldo"')}<button class="btn" data-acao="configuracoes-saldo">Salvar</button></div>
  <p class="dim small">Quanto você tinha quando começou a usar o app. Esse valor entra no saldo disponível.</p></div>

  <h2>Cópia de segurança (backup)</h2>
  <div class="card">
    ${linhaDeValor('Último backup', ajustes.lastBackup ? new Date(ajustes.lastBackup).toLocaleString('pt-BR') : '<span class="warn">nunca</span>')}
    ${linhaDeValor('Registros', `${contar('incomes')} ganhos · ${contar('events')} diárias · ${contar('bills')} contas${contar('workdays') ? ` · ${contar('workdays')} dias de diaristas` : ''}`)}
    ${linhaDeValor('Dados protegidos no aparelho', window.JitiAndroid ? 'sim (app instalado)' : armazenamentoPersistente == null ? 'verificando' : armazenamentoPersistente ? 'sim' : 'não garantido')}
    <div class="row mt"><button class="btn primary" data-acao="configuracoes-exportar">${icone('banco', 16)} Exportar</button><button class="btn" data-acao="configuracoes-compartilhar">Compartilhar</button></div>
    <button class="btn block mt" data-acao="configuracoes-restaurar">Restaurar de um arquivo</button>
    <input type="file" id="configuracoes-arquivo" accept="application/json,.json" data-ao-mudar="configuracoes-arquivo" hidden>
    <p class="dim small mt-xs">Os dados ficam somente neste aparelho. Exporte um backup de vez em quando e guarde o arquivo em local seguro.</p>
  </div>

  <h2>Zona de perigo</h2>
  <button class="btn danger block" data-acao="configuracoes-apagar-tudo">Apagar todos os dados</button>
  <p class="dim small center mt2">Jiti Financeiro · funciona offline · sem login e sem nuvem</p>`;
}
