// Estado em memória: um espelho das tabelas do banco. A leitura é síncrona e rápida;
// toda gravação passa por salvar(), que atualiza a memória e o banco juntos e avisa quem desenha a tela.
import * as banco from './banco.js';
import { gerarId } from '../utilidades.js';
import { COR } from '../cores.js';

export const TABELAS = banco.TABELAS;
/** id do registro único da tabela settings */
const ID_DAS_CONFIGURACOES = 'main';
/** Diária padrão da primeira atividade (R$ 150,00) */
const DIARIA_PADRAO_INICIAL = 15000;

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

/** Configuração da primeira abertura: só parâmetros, nenhum lançamento. */
async function configurarPrimeiroUso() {
  const agora = new Date().toISOString();
  await salvar([
    { tabela: 'settings', gravar: { id: ID_DAS_CONFIGURACOES, saldoInicial: 0, metaReserva: 0, metaInvestMensal: 0, investPadraoId: null, lastBackup: null, createdAt: agora } },
    { tabela: 'sources', gravar: { id: 'garcom', nome: 'Garçom', tipo: 'diaria', diaria: DIARIA_PADRAO_INICIAL, cor: COR.violeta, ativo: true, ordem: 0 } },
    { tabela: 'sources', gravar: { id: 'entregas', nome: 'Entregas', tipo: 'periodico', cor: COR.azul, ativo: true, ordem: 1 } },
    { tabela: 'sources', gravar: { id: 'outros', nome: 'Outras rendas', tipo: 'outro', cor: COR.turquesa, ativo: true, ordem: 2 } },
    { tabela: 'allocations', gravar: { id: 'dizimo', nome: 'Dízimo', pct: 10, destino: 'separado', cor: COR.ambar, ativo: true, ordem: 0 } },
    { tabela: 'allocations', gravar: { id: 'reserva', nome: 'Reserva de emergência', pct: 10, destino: 'reserva', cor: COR.verde, ativo: true, ordem: 1 } },
    { tabela: 'allocations', gravar: { id: 'invest', nome: 'Investimentos', pct: 5, destino: 'invest', cor: COR.azul, ativo: true, ordem: 2 } },
  ], 'Aplicativo configurado (atividade Garçom com diária de R$ 150,00, fontes e distribuição iniciais)');
}

/**
 * Atualiza dados de versões anteriores (também ao restaurar backups antigos):
 * a diária padrão deixou de ser uma configuração geral e passou a ser de cada atividade.
 */
async function atualizarDadosAntigos() {
  const operacoes = [];
  const diariaPadraoAntiga = configuracoes()?.diariaPadrao ?? DIARIA_PADRAO_INICIAL;
  for (const fonte of listar('sources')) {
    if (fonte.tipo === 'garcom') operacoes.push({ tabela: 'sources', gravar: { ...fonte, tipo: 'diaria', diaria: fonte.diaria ?? diariaPadraoAntiga } });
    else if (fonte.tipo === 'entrega') operacoes.push({ tabela: 'sources', gravar: { ...fonte, tipo: 'periodico' } });
    else if (fonte.tipo === 'diaria' && fonte.diaria == null) operacoes.push({ tabela: 'sources', gravar: { ...fonte, diaria: diariaPadraoAntiga } });
  }
  if (operacoes.length) await salvar(operacoes, 'Dados atualizados: diária padrão agora é definida por atividade');
}
