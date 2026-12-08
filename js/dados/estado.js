// Estado em memória: um espelho das tabelas do banco. A leitura é síncrona e rápida;
// toda gravação passa por salvar(), que atualiza a memória e o banco juntos e avisa quem desenha a tela.
import * as banco from './banco.js';
import { gerarId, compararPorOrdemENome } from '../utilidades.js';
import { PALETA } from '../cores.js';

export const TABELAS = banco.TABELAS;
/** id do registro único da tabela settings */
const ID_DAS_CONFIGURACOES = 'main';
/** Diária padrão usada só ao converter dados de versões antigas, que tinham uma diária geral de R$ 150,00 */
const DIARIA_PADRAO_ANTIGA = 15000;

const tabelas = {};   // nome da tabela → Map(id → registro)
const ouvintes = [];
let versao = 0;       // muda a cada gravação

/** Registra uma função que é chamada depois de cada gravação */
export const aoMudar = funcao => ouvintes.push(funcao);
const avisarOuvintes = () => ouvintes.forEach(funcao => funcao());

// Memória de cálculos: guarda resultados até a próxima gravação
let versaoDaMemoria = -1, memoria = {};
/** Calcula uma vez e reaproveita o resultado até os dados mudarem */
export function memorizar(chave, calcular) {
  if (versaoDaMemoria !== versao) { memoria = {}; versaoDaMemoria = versao; }
  return chave in memoria ? memoria[chave] : (memoria[chave] = calcular());
}

export async function carregar() {
  await banco.abrirBanco();
  for (const nome of TABELAS) tabelas[nome] = new Map((await banco.lerTabela(nome)).map(registro => [registro.id, registro]));
  if (!configuracoes()) await configurarPrimeiroUso();
  await atualizarDadosAntigos();
}

export const listar = tabela => [...tabelas[tabela].values()];
export const obter = (tabela, id) => (id == null ? undefined : tabelas[tabela].get(id));
export const contar = tabela => tabelas[tabela].size;
export const configuracoes = () => tabelas.settings.get(ID_DAS_CONFIGURACOES);

/**
 * Aplica operações na memória e no banco numa única transação.
 * Operação: { tabela, gravar: registro } ou { tabela, excluir: id }. Itens vazios (null, false) são ignorados.
 * mensagem (opcional) vai para o registro de alterações.
 */
export async function salvar(operacoes, mensagem) {
  operacoes = operacoes.filter(Boolean);
  if (mensagem) operacoes.push({ tabela: 'audit', gravar: { id: gerarId(), ts: new Date().toISOString(), msg: mensagem } });
  for (const op of operacoes) {
    if (op.gravar) tabelas[op.tabela].set(op.gravar.id, op.gravar); else tabelas[op.tabela].delete(op.excluir);
  }
  versao++;
  try {
    await banco.gravarOperacoes(operacoes);
  } catch (erro) {
    console.error(erro);
    alert('Não foi possível salvar no armazenamento do aparelho: ' + (erro?.message || erro));
  }
  avisarOuvintes();
}

export const salvarConfiguracoes = (alteracoes, mensagem) => salvar([{ tabela: 'settings', gravar: { ...configuracoes(), ...alteracoes } }], mensagem);

/** Todos os dados, por tabela (conteúdo do backup) */
export const exportarDados = () => Object.fromEntries(TABELAS.map(tabela => [tabela, listar(tabela)]));

/** Substitui todos os dados (restaurar backup ou apagar tudo) */
export async function substituirTodosOsDados(dados) {
  await banco.substituirTudo(dados);
  for (const nome of TABELAS) tabelas[nome] = new Map((dados[nome] || []).map(registro => [registro.id, registro]));
  versao++;
  if (!configuracoes()) await configurarPrimeiroUso();
  await atualizarDadosAntigos();
  avisarOuvintes();
}

/**
 * Configuração da primeira abertura: só os parâmetros zerados. Nenhuma fonte de renda, categoria ou
 * distribuição vem pronta: cada pessoa cadastra as suas, de acordo com a própria realidade.
 */
async function configurarPrimeiroUso() {
  const agora = new Date().toISOString();
  await salvar([
    { tabela: 'settings', gravar: { id: ID_DAS_CONFIGURACOES, saldoInicial: 0, metaReserva: 0, metaInvestMensal: 0, investPadraoId: null, lastBackup: null, createdAt: agora } },
  ], 'Aplicativo configurado');
}

/**
 * Atualiza dados de versões anteriores (também ao restaurar backups antigos). Pode rodar várias vezes:
 * só mexe no que ainda está no formato antigo, e nunca apaga informação.
 * - A diária padrão deixou de ser uma configuração geral e passou a ser de cada fonte "por diária".
 * - Diárias antigas sem fonte de renda (sourceId) eram mostradas na primeira fonte por diária; agora
 *   essa fonte fica gravada nelas, para que excluir ou reordenar fontes nunca mude a fonte de uma diária.
 * - As categorias de despesa eram texto livre em cada despesa (campo categoria); agora são um cadastro
 *   próprio (tabela categories) e as despesas e cobranças guardam o categoriaId.
 */
async function atualizarDadosAntigos() {
  const operacoes = [], mudancas = [];
  const diariaPadraoAntiga = configuracoes()?.diariaPadrao ?? DIARIA_PADRAO_ANTIGA;
  const fontes = listar('sources').map(fonte => {
    let atualizada = fonte;
    if (fonte.tipo === 'garcom') atualizada = { ...fonte, tipo: 'diaria', diaria: fonte.diaria ?? diariaPadraoAntiga };
    else if (fonte.tipo === 'entrega') atualizada = { ...fonte, tipo: 'periodico' };
    else if (fonte.tipo === 'diaria' && fonte.diaria == null) atualizada = { ...fonte, diaria: diariaPadraoAntiga };
    if (atualizada !== fonte) operacoes.push({ tabela: 'sources', gravar: atualizada });
    return atualizada;
  });
  if (operacoes.length) mudancas.push('a diária padrão agora é definida em cada fonte de renda');

  // Diárias sem fonte: grava a fonte em que elas já apareciam (a primeira fonte por diária)
  const primeiraFontePorDiaria = fontes.filter(fonte => fonte.tipo === 'diaria' && !fonte.excluido).sort(compararPorOrdemENome)[0];
  const diariasSemFonte = primeiraFontePorDiaria ? listar('events').filter(evento => !evento.sourceId) : [];
  for (const evento of diariasSemFonte) operacoes.push({ tabela: 'events', gravar: { ...evento, sourceId: primeiraFontePorDiaria.id } });
  if (diariasSemFonte.length) mudancas.push(`${diariasSemFonte.length === 1 ? '1 diária antiga ligada' : `${diariasSemFonte.length} diárias antigas ligadas`} a ${primeiraFontePorDiaria.nome}`);

  // Categorias de despesa: o mesmo nome (sem diferenciar maiúsculas) vira uma única categoria
  const categoriasPorNome = new Map(listar('categories').map(categoria => [categoria.nome.trim().toLowerCase(), categoria]));
  let criadas = 0;
  const idDaCategoria = nome => {
    const chave = nome.trim().toLowerCase();
    if (!categoriasPorNome.has(chave)) {
      const categoria = { id: gerarId(), nome: nome.trim(), cor: PALETA[categoriasPorNome.size % PALETA.length], ordem: categoriasPorNome.size, createdAt: new Date().toISOString() };
      categoriasPorNome.set(chave, categoria);
      operacoes.push({ tabela: 'categories', gravar: categoria });
      criadas++;
    }
    return categoriasPorNome.get(chave).id;
  };
  for (const tabela of ['expenses', 'bills']) {
    for (const registro of listar(tabela)) {
      if (!('categoria' in registro)) continue;
      const { categoria, ...semTexto } = registro;
      const categoriaId = semTexto.categoriaId ?? (typeof categoria === 'string' && categoria.trim() ? idDaCategoria(categoria) : null);
      operacoes.push({ tabela, gravar: { ...semTexto, categoriaId } });
    }
  }
  if (criadas) mudancas.push(`${criadas === 1 ? '1 categoria de despesa agora faz' : `${criadas} categorias de despesa agora fazem`} parte de "Minhas categorias de despesas"`);
  if (operacoes.length) await salvar(operacoes, 'Dados atualizados: ' + (mudancas.join('; ') || 'formato das despesas'));
}
