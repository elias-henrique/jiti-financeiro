// Estado em memória (espelho do IndexedDB). Leitura síncrona e rápida; escrita via commit().
import * as db from './db.js';
import { uid } from './util.js';

export const STORES = db.STORES;
const data = {};
const listeners = [];
let ver = 0;

export const onChange = f => listeners.push(f);
/** Versão dos dados: muda a cada gravação (usada para cache de cálculos) */
export const version = () => ver;

export async function load() {
  await db.open();
  for (const s of STORES) data[s] = new Map((await db.getAll(s)).map(r => [r.id, r]));
  if (!cfg()) await seed();
  await migrate();
}

export const all = s => [...data[s].values()];
export const get = (s, id) => (id == null ? undefined : data[s].get(id));
export const cfg = () => data.settings.get('main');
export const count = s => data[s].size;

/**
 * Aplica operações na memória e no banco numa única transação.
 * msg (opcional) é gravado no registro de alterações.
 */
export async function commit(ops, msg) {
  ops = ops.filter(Boolean);
  if (msg) ops.push({ s: 'audit', put: { id: uid(), ts: new Date().toISOString(), msg } });
  for (const o of ops) {
    if (o.put) data[o.s].set(o.put.id, o.put); else data[o.s].delete(o.del);
  }
  ver++;
  try {
    await db.write(ops);
  } catch (e) {
    console.error(e);
    alert('Não foi possível salvar no armazenamento do aparelho: ' + (e?.message || e));
  }
  listeners.forEach(f => f());
}

export const saveSettings = (patch, msg) => commit([{ s: 'settings', put: { ...cfg(), ...patch } }], msg);

export function exportData() {
  return Object.fromEntries(STORES.map(s => [s, all(s)]));
}

/** Substitui todos os dados (restaurar backup ou apagar tudo) */
export async function replaceAll(payload) {
  await db.replaceAll(payload);
  for (const s of STORES) data[s] = new Map((payload[s] || []).map(r => [r.id, r]));
  ver++;
  if (!cfg()) await seed();
  await migrate();
  listeners.forEach(f => f());
}

/** Configuração inicial (primeira abertura). Não cria lançamentos, apenas parâmetros. */
async function seed() {
  const now = new Date().toISOString();
  const ops = [
    { s: 'settings', put: { id: 'main', saldoInicial: 0, metaReserva: 0, metaInvestMensal: 0, investPadraoId: null, lastBackup: null, createdAt: now } },
    { s: 'sources', put: { id: 'garcom', nome: 'Garçom', tipo: 'diaria', diaria: 15000, cor: '#b18cff', ativo: true, ordem: 0 } },
    { s: 'sources', put: { id: 'entregas', nome: 'Entregas', tipo: 'periodico', cor: '#6aa8ff', ativo: true, ordem: 1 } },
    { s: 'sources', put: { id: 'outros', nome: 'Outras rendas', tipo: 'outro', cor: '#4fd1c5', ativo: true, ordem: 2 } },
    { s: 'allocations', put: { id: 'dizimo', nome: 'Dízimo', pct: 10, destino: 'separado', cor: '#f5c451', ativo: true, ordem: 0 } },
    { s: 'allocations', put: { id: 'reserva', nome: 'Reserva de emergência', pct: 10, destino: 'reserva', cor: '#5ee49a', ativo: true, ordem: 1 } },
    { s: 'allocations', put: { id: 'invest', nome: 'Investimentos', pct: 5, destino: 'invest', cor: '#6aa8ff', ativo: true, ordem: 2 } },
  ];
  await commit(ops, 'Aplicativo configurado (atividade Garçom com diária de R$ 150,00, fontes e distribuição iniciais)');
}

/**
 * Atualiza dados de versões anteriores (também ao restaurar backups antigos):
 * a diária padrão deixou de ser global e passou a pertencer a cada atividade por diária.
 */
async function migrate() {
  const ops = [];
  const padrao = cfg()?.diariaPadrao ?? 15000;
  for (const s of all('sources')) {
    if (s.tipo === 'garcom') ops.push({ s: 'sources', put: { ...s, tipo: 'diaria', diaria: s.diaria ?? padrao } });
    else if (s.tipo === 'entrega') ops.push({ s: 'sources', put: { ...s, tipo: 'periodico' } });
    else if (s.tipo === 'diaria' && s.diaria == null) ops.push({ s: 'sources', put: { ...s, diaria: padrao } });
  }
  if (ops.length) await commit(ops, 'Dados atualizados: diária padrão agora é definida por atividade');
}
