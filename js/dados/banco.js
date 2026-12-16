// Banco de dados local (IndexedDB). Cada tabela ("object store") guarda registros com a chave primária "id".
//
// Os nomes das tabelas e dos campos continuam os mesmos das versões anteriores: são os nomes gravados
// no aparelho e nos arquivos de backup. Mudá-los exigiria converter os dados de quem já usa o app.
//
// Tabelas:
//  settings     configurações (registro único, id = 'main')
//  sources      fontes de renda cadastradas pelo usuário (as "por diária" aparecem na agenda e têm diária padrão)
//  events       eventos da agenda (as "diárias"): atividade, data, horário, local, diária, extras, status
//  incomes      ganhos recebidos ou previstos; os pagamentos de um evento guardam o eventId
//  allocations  categorias da distribuição automática (percentuais)
//  categories   categorias de despesa cadastradas pelo usuário (versão 2 do banco)
//  expenses     cadastro das despesas e da recorrência (categoriaId aponta para categories)
//  bills        cobranças (vencimentos) geradas a partir das despesas
//  moves        movimentações manuais (reserva, investimentos, valores separados)
//  investments  investimentos cadastrados
//  workers      pessoas que trabalham por diária para o usuário: nome, função, diária (versão 3 do banco)
//  workdays     dias de trabalho dessas pessoas: data, função, valor, pago ou a pagar (versão 3 do banco)
//  calculos     histórico da Calculadora Financeira: a conta, o resultado e uma anotação (versão 4 do banco)
//  audit        registro de alterações
//
// Não há índices no IndexedDB: ao abrir, o app carrega tudo para a memória (ver estado.js) e as buscas
// acontecem lá, o que é instantâneo para o volume de dados de uma pessoa.

const NOME_DO_BANCO = 'jiti-financeiro';
// Versão 2: nova tabela "categories". Versão 3: "workers" e "workdays" (Gerenciar Diárias).
// Versão 4: "calculos" (histórico da Calculadora Financeira).
// Ao abrir, o navegador cria só as tabelas que faltam; nada é apagado.
const VERSAO_DO_BANCO = 4;
export const TABELAS = ['settings', 'sources', 'categories', 'events', 'incomes', 'allocations', 'expenses', 'bills', 'moves', 'investments', 'workers', 'workdays', 'calculos', 'audit'];

let conexao;

export function abrirBanco() {
  return new Promise((resolve, reject) => {
    const pedido = indexedDB.open(NOME_DO_BANCO, VERSAO_DO_BANCO);
    pedido.onupgradeneeded = () => {
      const banco = pedido.result;
      for (const tabela of TABELAS) if (!banco.objectStoreNames.contains(tabela)) banco.createObjectStore(tabela, { keyPath: 'id' });
    };
    pedido.onsuccess = () => {
      conexao = pedido.result;
      // Outra aba abriu uma versão mais nova do app: libera o banco para ela atualizar e recarrega esta aba
      conexao.onversionchange = () => { conexao.close(); location.reload(); };
      resolve(conexao);
    };
    pedido.onerror = () => reject(pedido.error);
  });
}

export function lerTabela(tabela) {
  return new Promise((resolve, reject) => {
    const pedido = conexao.transaction(tabela).objectStore(tabela).getAll();
    pedido.onsuccess = () => resolve(pedido.result);
    pedido.onerror = () => reject(pedido.error);
  });
}

/** Espera a transação terminar: resolve quando grava; rejeita se der erro ou for cancelada */
const concluir = transacao => new Promise((resolve, reject) => {
  transacao.oncomplete = () => resolve();
  transacao.onerror = () => reject(transacao.error);
  transacao.onabort = () => reject(transacao.error);
});

/**
 * Grava várias operações numa única transação (tudo ou nada).
 * Cada operação é { tabela, gravar: registro } ou { tabela, excluir: id }.
 */
export function gravarOperacoes(operacoes) {
  if (!operacoes.length) return Promise.resolve();
  const tabelas = [...new Set(operacoes.map(op => op.tabela))];
  const transacao = conexao.transaction(tabelas, 'readwrite');
  for (const op of operacoes) {
    const tabela = transacao.objectStore(op.tabela);
    if (op.gravar) tabela.put(op.gravar); else tabela.delete(op.excluir);
  }
  return concluir(transacao);
}

/** Substitui todo o conteúdo do banco (restaurar backup ou apagar tudo) */
export function substituirTudo(dados) {
  const transacao = conexao.transaction(TABELAS, 'readwrite');
  for (const nome of TABELAS) {
    const tabela = transacao.objectStore(nome);
    tabela.clear();
    for (const registro of dados[nome] || []) tabela.put(registro);
  }
  return concluir(transacao);
}
