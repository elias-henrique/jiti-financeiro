// Banco de dados local (IndexedDB). Cada "store" funciona como uma tabela com chave primária "id".
//
// Tabelas:
//  settings     configurações (registro único id='main')
//  sources      fontes de renda (Garçom, Entregas, Outros, personalizadas)
//  events       festas/trabalhos da agenda
//  incomes      recebimentos (recebidos ou previstos); pagamentos de festas têm eventId
//  allocations  categorias de distribuição automática (percentuais)
//  expenses     cadastro de despesas (recorrência)
//  bills        cobranças/vencimentos gerados a partir das despesas
//  moves        movimentações manuais (reserva, investimentos, valores separados)
//  investments  investimentos cadastrados manualmente
//  audit        registro de alterações

const DB_NAME = 'jiti-financeiro';
const VERSION = 1;
export const STORES = ['settings', 'sources', 'events', 'incomes', 'allocations', 'expenses', 'bills', 'moves', 'investments', 'audit'];

let db;

export function open() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = () => {
      const d = req.result;
      for (const s of STORES) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: 'id' });
    };
    req.onsuccess = () => { db = req.result; resolve(db); };
    req.onerror = () => reject(req.error);
  });
}

export function getAll(store) {
  return new Promise((resolve, reject) => {
    const r = db.transaction(store).objectStore(store).getAll();
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

/** Grava várias operações numa única transação (tudo ou nada). ops: [{s, put}] | [{s, del}] */
export function write(ops) {
  if (!ops.length) return Promise.resolve();
  const stores = [...new Set(ops.map(o => o.s))];
  return new Promise((resolve, reject) => {
    const t = db.transaction(stores, 'readwrite');
    for (const o of ops) {
      const st = t.objectStore(o.s);
      if (o.put) st.put(o.put); else st.delete(o.del);
    }
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

/** Substitui todo o conteúdo do banco (restauração de backup / apagar tudo) */
export function replaceAll(data) {
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORES, 'readwrite');
    for (const s of STORES) {
      const st = t.objectStore(s);
      st.clear();
      for (const row of data[s] || []) st.put(row);
    }
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}
