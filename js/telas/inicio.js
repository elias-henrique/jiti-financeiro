// Tela inicial: saldo, primeiros passos, sua agenda (próxima diária em destaque), quem trabalha para você hoje,
// avisos, resumo do período, pagamentos a receber, próximas contas e gráficos.
import { listar, configuracoes, salvarConfiguracoes } from '../dados/estado.js';
import { saldos, fluxos, aReceber, avisos, previsaoDoMes, situacaoDaReserva, situacaoDosInvestimentos, atividadesPorDiaria, categoriasDeDistribuicao, proximasDiarias, diariasParaConfirmar, diasNaData, diaCancelado } from '../financas/index.js';
import { emReais, quantidade, hoje, periodo, periodosDoGrafico, dataPorExtenso, escaparHtml, somar, lerDinheiro } from '../utilidades.js';
import { registrarAcoes, atualizarTela, seletorDePeriodo, acoesDoPeriodo, vazio, barraDeProgresso, icone, botaoAdicionar, graficoDeBarras, graficoDeLinha, barraEmpilhada, abaVisivel, botaoDosValores, abrirFolha, avisar, campoDinheiro } from '../interface/index.js';
import { COR } from '../cores.js';
import { linhaDoEvento, cartaoDaProximaDiaria, confirmacoesDeDiarias } from './agenda.js';
import { linhaDaCobranca } from './despesas.js';
import { linhaDoDiaDeTrabalho } from './diaristas.js';
import { avisoDeAtualizacao } from './atualizacao.js';
import { linhaAReceber } from './ganhos.js';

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
  'inicio-saldo-de-hoje': () => abrirSaldoDeHoje(),
});

/**
 * "Quanto dinheiro você tem hoje?": acerta o saldo inicial para o saldo disponível ficar igual ao que a pessoa tem.
 * No primeiro uso (sem nada anotado) o valor digitado vira o próprio saldo inicial.
 */
function abrirSaldoDeHoje() {
  const conteudo = `<form autocomplete="off">
    ${campoDinheiro('saldo', 'Quanto você tem agora', null, 'required')}
    <p class="dim small mb">Some o dinheiro da carteira com o da conta do banco. Dá para mudar depois em Minhas configurações.</p>
    <button class="btn primary block">Salvar</button></form>`;
  abrirFolha({
    titulo: 'Quanto dinheiro você tem hoje?', conteudo,
    aoMontar(corpo, fechar) {
      const form = corpo.querySelector('form');
      form.onsubmit = async ev => {
        ev.preventDefault();
        const valor = lerDinheiro(form.elements.saldo.value);
        if (isNaN(valor)) return avisar('Escreva quanto você tem, por exemplo 150,00');
        const anterior = configuracoes().saldoInicial || 0, saldoInicial = anterior + valor - saldos().livre;
        await salvarConfiguracoes({ saldoInicial, saldoInformado: true }, `Dinheiro de hoje informado: ${emReais(valor)} (saldo inicial de ${emReais(anterior)} para ${emReais(saldoInicial)})`);
        await fechar();
        avisar('Pronto: o saldo agora bate com o seu dinheiro');
      };
    },
  });
}

/** Aviso em forma de cartão: ícone, título pequeno, o que é, quando e o valor à direita */
const htmlDoAviso = aviso => {
  const atributos = aviso.cobrancaId ? `data-acao="cobranca-abrir" data-id="${aviso.cobrancaId}"` : `href="${aviso.link}"`;
  return `<a class="alert ${aviso.tipo}" ${atributos}>${icone(ICONE_DO_AVISO[aviso.tipo], 18)}
    <span class="alert-main"><span class="alert-titulo">${escaparHtml(aviso.titulo)}</span><span class="alert-texto">${escaparHtml(aviso.texto)}</span>${aviso.detalhe ? `<span class="alert-detalhe">${escaparHtml(aviso.detalhe)}</span>` : ''}</span>
    ${aviso.valor != null ? `<span class="alert-valor num">${emReais(aviso.valor)}</span>` : ''}</a>`;
};

/** Cartão de resumo com uma bolinha de cor no título (verde = ganhos, vermelho = despesas, amarelo = a receber) */
const cartao = ({ link, cor, rotulo, valor, classe = '', rodape = '' }) => `<a class="card stat" href="${link}">
  <div class="label">${cor ? `<i class="dot" style="background:${cor}"></i>` : ''}${rotulo}</div><div class="val num ${classe}">${valor}</div>${rodape}</a>`;
const rodape = texto => `<div class="foot">${texto}</div>`;

/**
 * Primeiros passos para quem está começando; somem quando tudo estiver feito. Primeiro o dinheiro que a pessoa já tem
 * (senão o saldo nunca bate com o bolso), depois o primeiro ganho. Fontes e categorias são pedidas na hora em que fazem falta.
 */
function primeirosPassos() {
  const ajustes = configuracoes() || {};
  const passos = [
    { feito: !!(ajustes.saldoInformado || ajustes.saldoInicial), titulo: 'Quanto você tem hoje?', detalhe: 'Para o saldo bater com o seu bolso', atributos: 'href="#/configuracoes" data-acao="inicio-saldo-de-hoje"' },
    { feito: listar('incomes').length > 0 || listar('events').length > 0, titulo: 'Anote seu primeiro ganho', detalhe: 'Recebido ou ainda a receber', atributos: 'href="#/ganhos" data-acao="ganhos-novo"' },
  ];
  const feitos = passos.filter(passo => passo.feito).length;
  if (feitos === passos.length) return '';
  return `<h2>Primeiros passos <span class="dim">${feitos} de ${passos.length}</span></h2>
  <div class="list passos">${passos.map((passo, i) => `<a class="row-item ${passo.feito ? 'feito' : ''}" ${passo.atributos}>
    <span class="passo-num">${passo.feito ? icone('ok', 16) : i + 1}</span>
    <span class="main"><span class="t">${passo.titulo}</span><span class="s">${passo.feito ? 'Feito' : passo.detalhe}</span></span>
    <span class="dim">${icone('direita', 18)}</span></a>`).join('')}</div>`;
}

const porVencimento = (a, b) => a.venc.localeCompare(b.venc);
/** Quantas diárias aparecem abaixo do cartão da próxima */
const DIARIAS_ABAIXO_DO_DESTAQUE = 3;

/** Sua agenda: o que já passou e falta confirmar, a próxima diária em destaque e as seguintes */
function blocoDaAgenda(agora) {
  const [proxima, ...seguintes] = proximasDiarias(agora);
  const paraConfirmar = diariasParaConfirmar(agora);
  return `<h2>Sua agenda <a href="#/agenda">Ver agenda</a></h2>
  ${confirmacoesDeDiarias(paraConfirmar.slice(0, 3), agora)}
  ${paraConfirmar.length > 3 ? `<a class="link-discreto" href="#/agenda">Ver as outras ${paraConfirmar.length - 3} na agenda</a>` : ''}
  ${proxima ? cartaoDaProximaDiaria(proxima, agora) : `<div class="card agenda-vazia"><span class="muted">Nenhuma diária marcada.</span>${botaoAdicionar('agenda-nova-diaria', 'Diária')}</div>`}
  ${seguintes.length ? `<div class="list mt-xs">${seguintes.slice(0, DIARIAS_ABAIXO_DO_DESTAQUE).map(evento => linhaDoEvento(evento, { comQuando: true, agora })).join('')}</div>` : ''}
  ${seguintes.length > DIARIAS_ABAIXO_DO_DESTAQUE ? `<a class="link-discreto" href="#/agenda">E mais ${quantidade(seguintes.length - DIARIAS_ABAIXO_DO_DESTAQUE, 'diária marcada', 'diárias marcadas')}</a>` : ''}`;
}

export function renderizar() {
  const dataHoje = hoje(), p = periodo(filtros.periodo, filtros.referencia), saldo = saldos(), fluxo = fluxos(p);
  // "A receber" só soma o que já foi trabalhado; as diárias dos próximos dias aparecem como agendado
  const todosAReceber = aReceber(), pendentes = todosAReceber.filter(item => !item.agendado);
  const totalAReceber = somar(pendentes, item => item.valor), atrasados = pendentes.filter(item => item.atrasado);
  const totalAgendado = somar(todosAReceber.filter(item => item.agendado), item => item.valor);
  const reserva = situacaoDaReserva(saldo), investimentos = situacaoDosInvestimentos(saldo), previsao = previsaoDoMes();
  // Com a aba Diaristas escondida, o aviso "Diária a pagar" (que leva até ela) também não aparece
  const listaDeAvisos = abaVisivel('diaristas') ? avisos() : avisos().filter(aviso => aviso.link !== '#/diaristas');
  const avisosVisiveis = mostrarTodosOsAvisos ? listaDeAvisos : listaDeAvisos.slice(0, AVISOS_VISIVEIS);
  const proximasCobrancas = listar('bills').filter(cobranca => cobranca.status === 'pendente' && cobranca.venc >= dataHoje).sort(porVencimento).slice(0, ITENS_NAS_LISTAS);
  const usaAgenda = abaVisivel('agenda') && (atividadesPorDiaria().length > 0 || listar('events').length > 0);
  const trabalhamHoje = abaVisivel('diaristas') ? diasNaData(dataHoje).filter(dia => !diaCancelado(dia)) : [];

  const periodosGrafico = periodosDoGrafico(filtros.periodo, filtros.referencia);
  const saldosNoFimDeCada = periodosGrafico.map(pg => saldos(pg.fim));
  const pontosDaConta = conta => periodosGrafico.map((pg, i) => ({ curto: pg.curto, valor: saldosNoFimDeCada[i][conta] }));
  const ganhosEDespesas = periodosGrafico.map(pg => { const f = fluxos(pg); return { curto: pg.curto, valores: { ganhos: f.recebido, despesas: f.pagas } }; });
  const separado = somar([...fluxo.porCategoria.values()], item => item.valor);
  const noPeriodo = NO_PERIODO[filtros.periodo];

  return `<div class="top marca-topo"><img class="marca" src="icons/jiti-financeiro-logo.png" alt="Jiti Financeiro" width="106" height="54"><span class="grow"></span>
    <a class="icon-btn" href="#/configuracoes" aria-label="Minhas configurações">${icone('engrenagem')}</a></div>
  <div class="titulo-inicio"><div class="sub">${dataPorExtenso(dataHoje)}</div><h1>Visão geral</h1></div>
  ${avisoDeAtualizacao()}

  <div class="card hero">
    <div class="hero-topo"><div class="label">Saldo disponível</div>${botaoDosValores()}</div>
    <div class="big num ${saldo.livre < 0 ? 'neg' : ''}">${emReais(saldo.livre)}</div>
    <div class="dim small">Dinheiro que já está com você. Valores a receber só entram quando forem recebidos.</div>
  </div>
  <div class="grid2 atalhos">
    <button class="btn grande receber" data-acao="ganhos-novo">${icone('entrada', 20)} Recebi</button>
    <button class="btn grande gastei" data-acao="despesas-nova">${icone('saida', 20)} Gastei</button>
  </div>

  ${primeirosPassos()}

  ${usaAgenda ? blocoDaAgenda(new Date()) : ''}
  ${trabalhamHoje.length ? `<h2>Trabalham para você hoje <a href="#/diaristas">Ver tudo</a></h2>
  <div class="list">${trabalhamHoje.map(dia => linhaDoDiaDeTrabalho(dia, { comData: false })).join('')}</div>` : ''}

  ${listaDeAvisos.length ? `<h2>Atenção</h2><div class="alerts">${avisosVisiveis.map(htmlDoAviso).join('')}${listaDeAvisos.length > AVISOS_VISIVEIS && !mostrarTodosOsAvisos ? `<button class="alert more" data-acao="inicio-mais-avisos">Ver mais ${quantidade(listaDeAvisos.length - AVISOS_VISIVEIS, 'aviso', 'avisos')}</button>` : ''}</div>` : ''}

  <h2>Resumo</h2>
  ${seletorDePeriodo(filtros, 'inicio')}
  <div class="grid2">
    ${cartao({ link: '#/ganhos', cor: COR.verde, rotulo: `Ganhos ${noPeriodo}`, valor: emReais(fluxo.recebido), classe: 'pos', rodape: rodape(separado ? `${emReais(separado)} separados` : 'Dinheiro recebido') })}
    ${cartao({ link: '#/despesas', cor: COR.vermelho, rotulo: `Despesas ${noPeriodo}`, valor: emReais(fluxo.despesas), classe: fluxo.despesas ? 'neg' : '', rodape: rodape(`Pagas ${emReais(fluxo.pagas)}`) + rodape(`A pagar ${emReais(fluxo.aPagar)}`) })}
    ${cartao({ link: '#/ganhos', cor: COR.ambar, rotulo: 'A receber', valor: emReais(totalAReceber), classe: totalAReceber ? 'warn' : '', rodape: rodape(atrasados.length ? `<span class="neg">${emReais(somar(atrasados, item => item.valor))} atrasado</span>` : quantidade(pendentes.length, 'pagamento', 'pagamentos')) + (totalAgendado ? rodape(`+ ${emReais(totalAgendado)} agendado`) : '') })}
    ${cartao({ link: '#/distribuicao', cor: COR.azul, rotulo: 'Total guardado', valor: emReais(saldo.reservado), rodape: rodape('Reserva, investimentos e separados') })}
  </div>

  <a class="card mt forecast-card" href="#/previsao">
    <div class="between"><div><div class="label">Previsão para o fim do mês</div><div class="mid num ${previsao.estimado < 0 ? 'neg' : ''}">${emReais(previsao.estimado)}</div></div>${icone('direita')}</div>
    <div class="mini-linhas"><span><i class="dot" style="background:${COR.ambar}"></i>Previsto <b class="num">${emReais(previsao.previsto)}</b></span><span><i class="dot" style="background:${COR.vermelho}"></i>Contas <b class="num">${emReais(previsao.despesasDoSaldo)}</b></span>${previsao.totalDiariasAPagar ? `<span><i class="dot" style="background:${COR.violeta}"></i>Diaristas <b class="num">${emReais(previsao.totalDiariasAPagar)}</b></span>` : ''}${previsao.separacao ? `<span><i class="dot" style="background:${COR.azul}"></i>Separar <b class="num">${emReais(previsao.separacao)}</b></span>` : ''}</div></a>

  <h2>A receber <a href="#/ganhos">Ver todos</a></h2>
  <div class="list">${pendentes.length ? pendentes.slice(0, ITENS_NAS_LISTAS).map(linhaAReceber).join('') : vazio('Nenhum pagamento a receber.')}</div>

  <h2>Próximas contas a pagar <a href="#/despesas">Ver todas</a></h2>
  <div class="list">${proximasCobrancas.length ? proximasCobrancas.map(linhaDaCobranca).join('') : vazio('Nenhuma conta a pagar.')}</div>

  <h2>Ganhos e despesas pagas</h2>
  <div class="card chart">${graficoDeBarras(ganhosEDespesas, [{ chave: 'ganhos', rotulo: 'Ganhos', cor: COR.verde }, { chave: 'despesas', rotulo: 'Despesas', cor: COR.vermelho }])}</div>
  <h2>Evolução do saldo disponível</h2>
  <div class="card chart">${graficoDeLinha(pontosDaConta('livre'), COR.branco)}</div>
  ${categoriasDeDistribuicao().length ? `<h2>Para onde foram os ganhos ${noPeriodo}</h2>
  <div class="card">${barraEmpilhada([...fluxo.porCategoria.values(), { rotulo: 'Livre para uso', cor: COR.cinzaEscuro, valor: fluxo.livre }])}</div>` : ''}

  <h2>Reserva e investimentos</h2>
  <div class="grid2">
    <a class="card stat" href="#/reserva"><div class="label"><i class="dot" style="background:${COR.verde}"></i>Reserva de emergência</div><div class="val num">${emReais(saldo.reserva)}</div>
      ${reserva.meta ? `${barraDeProgresso(reserva.progresso)}<div class="foot">${Math.round(reserva.progresso * 100)}% da meta de ${emReais(reserva.meta)}</div>` : '<div class="foot">Toque para definir uma meta</div>'}</a>
    <a class="card stat" href="#/investimentos"><div class="label"><i class="dot" style="background:${COR.azul}"></i>Investimentos</div><div class="val num">${emReais(saldo.invest)}</div>
      ${investimentos.meta ? `${barraDeProgresso(investimentos.aportesNoMes / investimentos.meta, 'var(--blue)')}<div class="foot">${emReais(investimentos.aportesNoMes)} de ${emReais(investimentos.meta)} no mês</div>` : `<div class="foot">Aportes no mês: ${emReais(investimentos.aportesNoMes)}</div>`}</a>
  </div>
  ${saldo.reserva ? `<div class="card chart mt"><div class="label mb">Evolução da reserva</div>${graficoDeLinha(pontosDaConta('reserva'), COR.verde)}</div>` : ''}
  ${saldo.invest ? `<div class="card chart mt"><div class="label mb">Evolução dos investimentos</div>${graficoDeLinha(pontosDaConta('invest'), COR.azul)}</div>` : ''}
  ${!configuracoes().lastBackup && listar('incomes').length > GANHOS_ANTES_DO_AVISO_DE_BACKUP ? `<a class="alert warn mt2" href="#/configuracoes">${icone('banco', 18)}<span class="alert-main"><span class="alert-titulo">Cópia de segurança</span><span class="alert-texto">Você ainda não fez nenhum backup</span><span class="alert-detalhe">Toque para guardar seus dados num arquivo.</span></span></a>` : ''}`;
}
