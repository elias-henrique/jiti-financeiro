// Quando cada diária acontece em relação a agora: para destacar o que está perto, pedir confirmação do que
// já passou e montar os lembretes do celular. Tudo recebe "agora" como parâmetro, para poder ser testado.
import { listar, configuracoes } from '../dados/estado.js';
import { compararPorDataEHora, totalDoEvento } from './eventos.js';
import { nomeDaFonte, atividadeDoEvento } from './fontes.js';
import { lerDataIso, paraDataIso, diferencaEmDias, formatarDiaMes, DIAS_DA_SEMANA, emReais } from '../utilidades.js';

/** "Em breve": a diária de hoje começa em até 3 horas */
export const MINUTOS_EM_BREVE = 180;
/** Lembretes: até quantos dias à frente são agendados no celular, e no máximo quantos */
const DIAS_DE_LEMBRETES = 45;
const MAXIMO_DE_LEMBRETES = 60;
/** Horários fixos dos lembretes: véspera à noite e, para diárias sem horário, de manhã no próprio dia */
export const HORA_DA_VESPERA = 19;
export const HORA_SEM_HORARIO = 7;

export const OPCOES_DE_ANTECEDENCIA = [[30, '30 minutos antes'], [60, '1 hora antes'], [120, '2 horas antes'], [180, '3 horas antes'], [300, '5 horas antes']];
const PADRAO_DOS_LEMBRETES = { ativo: true, antes: 120, vespera: true };
/** Configuração dos lembretes (guardada em settings.lembretes), com os valores padrão */
export const configDosLembretes = () => ({ ...PADRAO_DOS_LEMBRETES, ...(configuracoes()?.lembretes || {}) });

/** Início da diária: a data com o horário (sem horário, o começo do dia) */
export function inicioDaDiaria(evento) {
  const inicio = lerDataIso(evento.data);
  if (evento.hora) { const [horas, minutos] = evento.hora.split(':').map(Number); inicio.setHours(horas || 0, minutos || 0); }
  return inicio;
}

/** "40 min", "2 h", "2 h 15 min" */
export function duracao(minutos) {
  const m = Math.max(1, Math.round(minutos));
  if (m < 60) return `${m} min`;
  const horas = Math.floor(m / 60), resto = m % 60;
  return resto ? `${horas} h ${resto} min` : `${horas} h`;
}

const diaDaSemana = data => { const nome = DIAS_DA_SEMANA[lerDataIso(data).getDay()]; return nome[0].toUpperCase() + nome.slice(1); };
const asHoras = evento => (evento.hora ? ` às ${evento.hora}` : '');

/**
 * Quando a diária acontece, em relação a agora:
 * { fase, grupo, dias, minutos, texto, curto }
 * fase: 'passou' | 'comecou' (hoje, o horário já chegou) | 'emBreve' (hoje, em até 3 h) | 'hoje' | 'amanha' | 'semana' (até 7 dias) | 'depois'
 * grupo: 'hoje' | 'amanha' | 'semana' | 'depois' | 'passou' (para separar as listas)
 * texto: frase completa ("Hoje às 19:00 · daqui a 2 h"); curto: para etiquetas ("em 2 h", "amanhã 08:00")
 */
export function quandoAcontece(evento, agora = new Date()) {
  const dias = diferencaEmDias(paraDataIso(agora), evento.data);
  const minutos = (inicioDaDiaria(evento) - agora) / 60000;
  const quando = { dias, minutos };
  if (dias < 0) {
    return { ...quando, fase: 'passou', grupo: 'passou', texto: dias === -1 ? `Foi ontem${asHoras(evento)}` : `Foi em ${formatarDiaMes(evento.data)}`, curto: dias === -1 ? 'ontem' : formatarDiaMes(evento.data) };
  }
  if (dias === 0) {
    if (evento.hora && minutos <= 0) return { ...quando, fase: 'comecou', grupo: 'hoje', texto: `Hoje, começou às ${evento.hora}`, curto: 'agora' };
    if (evento.hora && minutos <= MINUTOS_EM_BREVE) return { ...quando, fase: 'emBreve', grupo: 'hoje', texto: `Hoje às ${evento.hora} · daqui a ${duracao(minutos)}`, curto: `em ${duracao(minutos)}` };
    return { ...quando, fase: 'hoje', grupo: 'hoje', texto: `Hoje${asHoras(evento)}`, curto: evento.hora ? `hoje ${evento.hora}` : 'hoje' };
  }
  if (dias === 1) return { ...quando, fase: 'amanha', grupo: 'amanha', texto: `Amanhã${asHoras(evento)}`, curto: evento.hora ? `amanhã ${evento.hora}` : 'amanhã' };
  if (dias <= 7) return { ...quando, fase: 'semana', grupo: 'semana', texto: `${diaDaSemana(evento.data)}, ${formatarDiaMes(evento.data)}${asHoras(evento)} · em ${dias} dias`, curto: `em ${dias} dias` };
  return { ...quando, fase: 'depois', grupo: 'depois', texto: `${diaDaSemana(evento.data)}, ${formatarDiaMes(evento.data)}${asHoras(evento)}`, curto: formatarDiaMes(evento.data) };
}

/** Próximas diárias (não canceladas), de hoje em diante, em ordem de data e horário */
export const proximasDiarias = (agora = new Date()) => {
  const dataHoje = paraDataIso(agora);
  return listar('events').filter(evento => evento.status !== 'cancelado' && evento.data >= dataHoje).sort(compararPorDataEHora);
};

/** Diárias que já passaram e continuam como "confirmada": falta dizer se aconteceram ou não (mais recentes primeiro) */
export const diariasParaConfirmar = (agora = new Date()) => {
  const dataHoje = paraDataIso(agora);
  return listar('events').filter(evento => evento.status === 'confirmado' && evento.data < dataHoje).sort((a, b) => compararPorDataEHora(b, a));
};

/** Quantas diárias há hoje e amanhã (para o número na aba Agenda) */
export function contagemDaAgenda(agora = new Date()) {
  const contagem = { hoje: 0, amanha: 0 };
  for (const evento of proximasDiarias(agora)) {
    const { grupo } = quandoAcontece(evento, agora);
    if (grupo === 'hoje' || grupo === 'amanha') contagem[grupo]++;
  }
  return contagem;
}

/** Linha de detalhes de uma diária para os lembretes: "às 19:00 · Salão · R$ 200,00" */
const detalhesDoLembrete = evento => [evento.hora ? `às ${evento.hora}` : 'sem horário marcado', evento.local, emReais(totalDoEvento(evento))].filter(Boolean).join(' · ');

/**
 * Lembretes para o celular das diárias confirmadas dos próximos dias. Cada um:
 * { id, quando (milissegundos), titulo, texto, link }. Só horários que ainda não passaram.
 * config: { antes (minutos antes do horário), vespera (lembrar na véspera às 19:00) }
 */
export function lembretesDasDiarias(config = configDosLembretes(), agora = new Date()) {
  const limite = agora.getTime() + DIAS_DE_LEMBRETES * 86400000, lembretes = [];
  const adicionar = (id, momento, titulo, texto, evento) => {
    const quando = momento.getTime();
    if (quando > agora.getTime() && quando <= limite) lembretes.push({ id, quando, titulo, texto, link: '#/evento/' + evento.id });
  };
  for (const evento of proximasDiarias(agora)) {
    if (evento.status !== 'confirmado') continue;
    const fonte = nomeDaFonte(atividadeDoEvento(evento));
    if (config.vespera) {
      const vespera = lerDataIso(evento.data);
      vespera.setDate(vespera.getDate() - 1);
      vespera.setHours(HORA_DA_VESPERA, 0, 0, 0);
      adicionar(`${evento.id}:vespera`, vespera, `Amanhã: ${evento.nome}`, `${fonte} · ${detalhesDoLembrete(evento)}`, evento);
    }
    if (evento.hora) {
      const antes = new Date(inicioDaDiaria(evento).getTime() - config.antes * 60000);
      adicionar(`${evento.id}:antes`, antes, `Daqui a ${duracao(config.antes)}: ${evento.nome}`, `${fonte} · ${detalhesDoLembrete(evento)}`, evento);
    } else {
      const manha = lerDataIso(evento.data);
      manha.setHours(HORA_SEM_HORARIO, 0, 0, 0);
      adicionar(`${evento.id}:dia`, manha, `Hoje: ${evento.nome}`, `${fonte} · ${detalhesDoLembrete(evento)}`, evento);
    }
  }
  return lembretes.sort((a, b) => a.quando - b.quando).slice(0, MAXIMO_DE_LEMBRETES);
}
