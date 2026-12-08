// Tela inicial: saldo, avisos, resumo do período, próximos compromissos e gráficos.
import { listar, configuracoes } from '../dados/estado.js';
import { saldos, fluxos, aReceber, avisos, previsaoDoMes, situacaoDaReserva, situacaoDosInvestimentos, compararPorDataEHora } from '../financas/index.js';
import { emReais, hoje, periodo, periodosDoGrafico, dataPorExtenso, escaparHtml, somar } from '../utilidades.js';
import { registrarAcoes, atualizarTela, seletorDePeriodo, acoesDoPeriodo, vazio, barraDeProgresso, icone, cartaoResumo, graficoDeBarras, graficoDeLinha, barraEmpilhada } from '../interface/index.js';
import { COR } from '../cores.js';
import { linhaDoEvento } from './agenda.js';
import { linhaDaCobranca } from './despesas.js';

const AVISOS_VISIVEIS = 4;
const ITENS_NAS_LISTAS = 5;
/** O aviso de backup aparece depois de alguns lançamentos */
const GANHOS_ANTES_DO_AVISO_DE_BACKUP = 5;
const NO_PERIODO = { semana: 'na semana', mes: 'no mês', ano: 'no ano' };
const ICONE_DO_AVISO = { danger: 'alerta', warn: 'sino', info: 'calendario' };

const filtros = { periodo: 'mes', referencia: hoje() };
let mostrarTodosOsAvisos = false;

registrarAcoes({
  ...acoesDoPeriodo('inicio', filtros),
  'inicio-mais-avisos': () => { mostrarTodosOsAvisos = true; atualizarTela(); },
});

const htmlDoAviso = aviso => {
  const atributos = aviso.cobrancaId ? `data-acao="cobranca-abrir" data-id="${aviso.cobrancaId}"` : `href="${aviso.link}"`;
  return `<a class="alert ${aviso.tipo}" ${atributos}>${icone(ICONE_DO_AVISO[aviso.tipo], 17)}<span>${escaparHtml(aviso.texto)}</span></a>`;
};

const porVencimento = (a, b) => a.venc.localeCompare(b.venc);

export function renderizar() {
  const dataHoje = hoje(), p = periodo(filtros.periodo, filtros.referencia), saldo = saldos(), fluxo = fluxos(p);
  const pendentes = aReceber(), totalAReceber = somar(pendentes, item => item.valor), aReceberAtrasado = somar(pendentes.filter(item => item.data < dataHoje), item => item.valor);
  const reserva = situacaoDaReserva(saldo), investimentos = situacaoDosInvestimentos(saldo), previsao = previsaoDoMes();
  const listaDeAvisos = avisos().filter(aviso => !aviso.contaAtrasada); // as contas atrasadas têm lista própria
  const avisosVisiveis = mostrarTodosOsAvisos ? listaDeAvisos : listaDeAvisos.slice(0, AVISOS_VISIVEIS);
  const cobrancasPendentes = listar('bills').filter(cobranca => cobranca.status === 'pendente').sort(porVencimento);
  const contasAtrasadas = cobrancasPendentes.filter(cobranca => cobranca.venc < dataHoje);
  const proximasCobrancas = cobrancasPendentes.filter(cobranca => cobranca.venc >= dataHoje).slice(0, ITENS_NAS_LISTAS);
  const proximosEventos = listar('events').filter(evento => evento.status !== 'cancelado' && evento.data >= dataHoje).sort(compararPorDataEHora).slice(0, ITENS_NAS_LISTAS);

  const periodosGrafico = periodosDoGrafico(filtros.periodo, filtros.referencia);
  const saldosNoFimDeCada = periodosGrafico.map(pg => saldos(pg.fim));
  const pontosDaConta = conta => periodosGrafico.map((pg, i) => ({ curto: pg.curto, valor: saldosNoFimDeCada[i][conta] }));
  const ganhosEDespesas = periodosGrafico.map(pg => { const f = fluxos(pg); return { curto: pg.curto, valores: { ganhos: f.recebido, despesas: f.pagas } }; });
  const separado = somar([...fluxo.porCategoria.values()], item => item.valor);
  const noPeriodo = NO_PERIODO[filtros.periodo];

  return `<div class="top"><div class="grow"><div class="sub">${dataPorExtenso(dataHoje)}</div><h1>Visão geral</h1></div>
    <a class="icon-btn" href="#/configuracoes" aria-label="Configurações">${icone('engrenagem')}</a></div>

  <div class="card hero">
    <div class="label">Saldo disponível</div>
    <div class="big num ${saldo.livre < 0 ? 'neg' : ''}">${emReais(saldo.livre)}</div>
    <div class="dim small">Dinheiro já recebido, menos despesas pagas e valores separados. Não inclui previsões.</div>
  </div>

  ${listaDeAvisos.length ? `<div class="alerts mt">${avisosVisiveis.map(htmlDoAviso).join('')}${listaDeAvisos.length > AVISOS_VISIVEIS && !mostrarTodosOsAvisos ? `<button class="alert more" data-acao="inicio-mais-avisos">Ver mais ${listaDeAvisos.length - AVISOS_VISIVEIS} aviso(s)</button>` : ''}</div>` : ''}

  <div class="mt">${seletorDePeriodo(filtros, 'inicio')}</div>
  <div class="grid2">
    ${cartaoResumo(`Recebido ${noPeriodo}`, emReais(fluxo.recebido), separado ? `${emReais(separado)} separados` : 'somente valores efetivados', 'pos', '#/ganhos')}
    ${cartaoResumo(`Despesas ${noPeriodo}`, emReais(fluxo.despesas), `pagas ${emReais(fluxo.pagas)} · a pagar ${emReais(fluxo.aPagar)}`, '', '#/despesas')}
    ${cartaoResumo('A receber', emReais(totalAReceber), aReceberAtrasado ? `<span class="neg">${emReais(aReceberAtrasado)} atrasado</span>` : 'diárias e ganhos pendentes', 'warn', '#/agenda')}
    ${cartaoResumo('Total reservado', emReais(saldo.reservado), 'reserva, investimentos e separados', '', '#/distribuicao')}
    <a class="card stat" href="#/reserva"><div class="label">Reserva de emergência</div><div class="val num">${emReais(saldo.reserva)}</div>
      ${reserva.meta ? `${barraDeProgresso(reserva.progresso)}<div class="foot">${Math.round(reserva.progresso * 100)}% da meta de ${emReais(reserva.meta)}</div>` : '<div class="foot">defina uma meta</div>'}</a>
    <a class="card stat" href="#/investimentos"><div class="label">Investimentos</div><div class="val num">${emReais(saldo.invest)}</div>
      ${investimentos.meta ? `${barraDeProgresso(investimentos.aportesNoMes / investimentos.meta, 'var(--blue)')}<div class="foot">${emReais(investimentos.aportesNoMes)} de ${emReais(investimentos.meta)} no mês</div>` : `<div class="foot">aportes no mês: ${emReais(investimentos.aportesNoMes)}</div>`}</a>
  </div>

  <a class="card mt forecast-card" href="#/previsao">
    <div class="between"><div><div class="label">Previsão para o fim do mês</div><div class="mid num ${previsao.estimado < 0 ? 'neg' : ''}">${emReais(previsao.estimado)}</div></div>${icone('direita')}</div>
    <div class="dim small">Considera ${emReais(previsao.previsto)} a receber, ${emReais(previsao.despesasDoSaldo)} em despesas e ${emReais(previsao.separacao)} de separação.</div></a>

  ${contasAtrasadas.length ? `<h2 class="neg">Contas atrasadas</h2><div class="list">${contasAtrasadas.map(linhaDaCobranca).join('')}</div>` : ''}
  <h2>Próximas diárias <a href="#/agenda">Agenda</a></h2>
  <div class="list">${proximosEventos.length ? proximosEventos.map(linhaDoEvento).join('') : vazio('Nenhuma diária agendada.')}</div>
  <h2>Próximas despesas <a href="#/despesas">Ver todas</a></h2>
  <div class="list">${proximasCobrancas.length ? proximasCobrancas.map(linhaDaCobranca).join('') : vazio('Nenhuma despesa pendente.')}</div>

  <h2>Ganhos × despesas pagas</h2>
  <div class="card chart">${graficoDeBarras(ganhosEDespesas, [{ chave: 'ganhos', rotulo: 'Ganhos', cor: COR.verde }, { chave: 'despesas', rotulo: 'Despesas', cor: COR.vermelho }])}</div>
  <h2>Evolução do saldo disponível</h2>
  <div class="card chart">${graficoDeLinha(pontosDaConta('livre'), COR.branco)}</div>
  <h2>Distribuição dos recebimentos ${noPeriodo}</h2>
  <div class="card">${barraEmpilhada([...fluxo.porCategoria.values(), { rotulo: 'Livre para uso', cor: COR.cinzaEscuro, valor: fluxo.livre }])}</div>
  <h2>Reserva de emergência</h2>
  <div class="card chart">${graficoDeLinha(pontosDaConta('reserva'), COR.verde)}</div>
  <h2>Investimentos</h2>
  <div class="card chart">${graficoDeLinha(pontosDaConta('invest'), COR.azul)}</div>
  ${!configuracoes().lastBackup && listar('incomes').length > GANHOS_ANTES_DO_AVISO_DE_BACKUP ? `<a class="alert warn mt2" href="#/configuracoes">${icone('banco', 17)}<span>Você ainda não fez nenhum backup. Toque para exportar seus dados.</span></a>` : ''}`;
}
