// Agenda de diárias (eventos pagos por dia de trabalho): calendário do mês, próximas diárias em destaque
// (hoje, amanhã, próximos dias), confirmação das que já passaram, histórico e cadastro.
// Também mostra os dias de quem trabalha para o usuário (Gerenciar Diárias): quem vem, o que faz e quanto pagar.
import { listar, obter, salvar } from '../dados/estado.js';
import { resumoDoPagamento, totalDoEvento, pagamentosDoEvento, compararPorDataEHora, STATUS_DO_EVENTO, atividadesPorDiaria, atividadeDoEvento, nomeDaFonte, corDaFonte, prepararGanho, quandoAcontece, proximasDiarias, diariasParaConfirmar, diasDeTrabalho, grupoDaData } from '../financas/index.js';
import { emReais, quantidade, formatarData, hoje, somarMeses, inicioDoMes, fimDoMes, lerDataIso, doisDigitos, MESES, MESES_CURTOS, diaRelativo, gerarId, escaparHtml, lerDinheiro, paraCampoDeDinheiro, somar } from '../utilidades.js';
import { registrarAcoes, abrirFolha, avisar, atualizarTela, etiqueta, etiquetaDeSituacao, vazio, campoDinheiro, campoTexto, campoSelecao, campoAreaDeTexto, opcoesSegmentadas, caixaDeMarcacao, botaoAdicionar, icone, abaVisivel, botaoDosValores } from '../interface/index.js';
import { COR } from '../cores.js';
import { abrirFormularioDeFonte } from './fontes.js';
import { mostrarDistribuicao } from './ganhos.js';
import { linhaDoDiaDeTrabalho, abrirFormularioDeTrabalho } from './diaristas.js';

const INICIAIS_DOS_DIAS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const ABAS = [['proximas', 'Próximas'], ['receber', 'A receber'], ['historico', 'Histórico']];
const VAZIO_DA_ABA = { proximas: 'Nenhuma diária agendada.', receber: 'Nada pendente. Tudo recebido!', historico: 'Nenhuma diária no histórico.' };

const tela = { mes: inicioDoMes(hoje()), diaSelecionado: null, aba: 'proximas' };
/** Grupos da lista de próximas diárias */
const GRUPOS = [['hoje', 'Hoje'], ['amanha', 'Amanhã'], ['semana', 'Próximos 7 dias'], ['depois', 'Mais adiante']];

registrarAcoes({
  'agenda-mes-anterior': () => { tela.mes = somarMeses(tela.mes, -1); tela.diaSelecionado = null; atualizarTela(); },
  'agenda-proximo-mes': () => { tela.mes = somarMeses(tela.mes, 1); tela.diaSelecionado = null; atualizarTela(); },
  'agenda-hoje': () => { tela.mes = inicioDoMes(hoje()); tela.diaSelecionado = hoje(); atualizarTela(); },
  'agenda-dia': elemento => { tela.diaSelecionado = tela.diaSelecionado === elemento.dataset.dia ? null : elemento.dataset.dia; atualizarTela(); },
  'agenda-aba': elemento => { tela.aba = elemento.dataset.valor; atualizarTela(); },
  'agenda-nova-diaria': elemento => escolherOQueMarcar(elemento.dataset.dia),
});

/**
 * "+ Diária" na agenda: quem também usa Gerenciar Diárias escolhe entre um trabalho seu (recebe) e alguém
 * que vai trabalhar para ele (paga). Sem essa aba, vai direto para a diária própria.
 */
function escolherOQueMarcar(dia) {
  if (!abaVisivel('diaristas')) return abrirFormularioDeEvento(null, dia);
  abrirFolha({
    titulo: 'O que você quer marcar?',
    conteudo: `<div class="escolhas">
      <button type="button" class="escolha" data-escolha="meu">${icone('entrada', 28)}<span><b>Um trabalho meu</b><small>Eu vou trabalhar e receber a diária</small></span></button>
      <button type="button" class="escolha" data-escolha="pessoa">${icone('pessoas', 28)}<span><b>Alguém vai trabalhar para mim</b><small>Pedreiro, ajudante, diarista… eu pago a diária</small></span></button></div>`,
    aoMontar(corpo, fechar) {
      corpo.addEventListener('click', async ev => {
        const escolha = ev.target.closest('[data-escolha]')?.dataset.escolha;
        if (!escolha) return;
        await fechar();
        if (escolha === 'meu') abrirFormularioDeEvento(null, dia); else abrirFormularioDeTrabalho({ data: dia });
      });
    },
  });
}

/**
 * Situação do pagamento de um evento: 'recebido' | 'atrasado' | 'parcial' | 'agendada' (ainda vai trabalhar) |
 * 'aReceber' (já trabalhou e não recebeu; sem previsão vencida, nunca é atrasado)
 */
const situacaoDoEvento = resumo => (resumo.situacao === 'pago' ? 'recebido' : resumo.atrasado ? 'atrasado' : resumo.situacao === 'parcial' ? 'parcial' : resumo.agendada ? 'agendada' : 'aReceber');
const COR_DA_SITUACAO = { recebido: 'var(--green)', atrasado: 'var(--red)', parcial: 'var(--blue)', aReceber: 'var(--amber)', agendada: 'var(--muted)' };

/** Etiqueta com a situação do pagamento de um evento */
export function etiquetaDePagamento(evento, resumo = resumoDoPagamento(evento)) {
  if (evento.status === 'cancelado') return etiqueta('Cancelada');
  return etiquetaDeSituacao(situacaoDoEvento(resumo));
}

const corDoPonto = (evento, resumo) => (evento.status === 'cancelado' ? COR.cinzaApagado : COR_DA_SITUACAO[situacaoDoEvento(resumo)]);
const caixaDeData = data => `<div class="datebox"><b>${data.slice(8, 10)}</b><span>${MESES_CURTOS[+data.slice(5, 7) - 1]}</span></div>`;

/**
 * Etiqueta de quando a diária acontece ("em 2 h", "hoje 19:00", "amanhã", "em 3 dias").
 * Hoje fica em destaque; quando falta pouco ou já começou, tem um ponto piscando.
 */
export function etiquetaDeQuando(quando) {
  const classe = { comecou: 'agora', emBreve: 'agora', hoje: 'hoje', amanha: 'amanha' }[quando.fase] || '';
  return `<span class="quando ${classe}">${classe === 'agora' ? '<i class="pulso"></i>' : ''}${escaparHtml(quando.curto)}</span>`;
}

/**
 * Linha de um evento nas listas (agenda e tela inicial).
 * comQuando: mostra a etiqueta de quando acontece (nas listas de próximas diárias).
 */
export function linhaDoEvento(evento, { comQuando = false, agora = new Date() } = {}) {
  const resumo = resumoDoPagamento(evento);
  const atividade = atividadesPorDiaria(false).length > 1 ? nomeDaFonte(atividadeDoEvento(evento)) : '';
  const quando = comQuando && evento.status !== 'cancelado' ? quandoAcontece(evento, agora) : null;
  const detalhes = quando
    ? [atividade, (quando.grupo === 'semana' || quando.grupo === 'depois') && evento.hora, evento.local]
    : [atividade, diaRelativo(evento.data), evento.hora, evento.local];
  return `<a class="row-item ${quando ? 'grupo-' + quando.grupo : ''}" href="#/evento/${evento.id}">${caixaDeData(evento.data)}
    <div class="main"><div class="t ${evento.status === 'cancelado' ? 'strike' : ''}">${escaparHtml(evento.nome)}</div>
    <div class="s">${quando ? etiquetaDeQuando(quando) + ' ' : ''}${detalhes.filter(Boolean).map(escaparHtml).join(' · ')}</div></div>
    <div class="end"><div class="v num">${emReais(resumo.total)}</div>${etiquetaDePagamento(evento, resumo)}</div></a>`;
}

/** Cartão grande da próxima diária: o que é, quando (com quanto falta), onde, fonte e valor */
export function cartaoDaProximaDiaria(evento, agora = new Date()) {
  const quando = quandoAcontece(evento, agora), fonteId = atividadeDoEvento(evento);
  const rotulo = quando.grupo === 'hoje' ? 'Hoje' : quando.grupo === 'amanha' ? 'Amanhã' : 'Próxima diária';
  return `<a class="card proxima grupo-${quando.grupo} fase-${quando.fase}" href="#/evento/${evento.id}">
    <div class="proxima-topo"><span class="proxima-rotulo">${rotulo}</span>${etiquetaDeQuando(quando)}</div>
    <div class="proxima-nome">${escaparHtml(evento.nome)}</div>
    <div class="proxima-linha">${icone('relogio', 16)}<span>${escaparHtml(quando.texto)}</span></div>
    ${evento.local ? `<div class="proxima-linha">${icone('local', 16)}<span>${escaparHtml(evento.local)}</span></div>` : ''}
    <div class="proxima-rodape"><span><i class="dot" style="background:${corDaFonte(fonteId)}"></i>${escaparHtml(nomeDaFonte(fonteId))}</span><b class="num">${emReais(totalDoEvento(evento))}</b></div></a>`;
}

/** Diárias que já passaram e continuam "confirmadas": pergunta se aconteceram, com um toque para responder */
export function confirmacoesDeDiarias(eventos, agora = new Date()) {
  if (!eventos.length) return '';
  return `<div class="card confirmar">
    <div class="confirmar-titulo">${icone('alerta', 17)}<span>${eventos.length === 1 ? 'Esta diária já passou. Ela aconteceu?' : 'Estas diárias já passaram. Elas aconteceram?'}</span></div>
    ${eventos.map(evento => `<div class="confirmar-item">
      <a class="confirmar-info" href="#/evento/${evento.id}"><b>${escaparHtml(evento.nome)}</b><span>${escaparHtml(quandoAcontece(evento, agora).texto)} · ${escaparHtml(nomeDaFonte(atividadeDoEvento(evento)))}</span></a>
      <div class="confirmar-botoes"><button class="btn sm" data-acao="evento-status" data-id="${evento.id}" data-valor="realizado">${icone('ok', 15)} Aconteceu</button>
      <button class="btn sm ghost" data-acao="evento-status" data-id="${evento.id}" data-valor="cancelado">Não aconteceu</button></div></div>`).join('')}</div>`;
}

/**
 * Próximas diárias separadas em Hoje, Amanhã, Próximos 7 dias e Mais adiante.
 * trabalhos: dias de quem trabalha para o usuário, que entram no mesmo grupo (depois das diárias próprias).
 */
function listaAgrupada(eventos, trabalhos, agora) {
  const porGrupo = new Map(GRUPOS.map(([grupo]) => [grupo, { eventos: [], trabalhos: [] }]));
  for (const evento of eventos) porGrupo.get(quandoAcontece(evento, agora).grupo)?.eventos.push(evento);
  for (const dia of trabalhos) porGrupo.get(grupoDaData(dia.data))?.trabalhos.push(dia);
  return GRUPOS.filter(([grupo]) => porGrupo.get(grupo).eventos.length + porGrupo.get(grupo).trabalhos.length)
    .map(([grupo, rotulo]) => {
      const doGrupo = porGrupo.get(grupo);
      const contagem = [doGrupo.eventos.length && quantidade(doGrupo.eventos.length, 'diária', 'diárias'), doGrupo.trabalhos.length && quantidade(doGrupo.trabalhos.length, 'diarista', 'diaristas')].filter(Boolean).join(' · ');
      return `<div class="day-head grupo-${grupo}">${rotulo} <span>${contagem}</span></div>${doGrupo.eventos.map(evento => linhaDoEvento(evento, { comQuando: true, agora })).join('')}${doGrupo.trabalhos.map(dia => linhaDoDiaDeTrabalho(dia)).join('')}`;
    }).join('');
}

/** Pontos do calendário: um por diária (na cor da situação) e, em roxo, os dias de quem trabalha para o usuário */
const PONTOS_POR_DIA = 3;
function calendario(eventosDoMes, trabalhosDoMes) {
  const dataHoje = hoje(), primeiroDia = lerDataIso(tela.mes), ultimoDia = +fimDoMes(tela.mes).slice(8);
  const porDia = {}, trabalhosPorDia = {};
  for (const evento of eventosDoMes) (porDia[evento.data] ||= []).push(evento);
  for (const dia of trabalhosDoMes) (trabalhosPorDia[dia.data] ||= []).push(dia);
  let celulas = '';
  for (let i = 0; i < primeiroDia.getDay(); i++) celulas += '<span></span>';
  for (let dia = 1; dia <= ultimoDia; dia++) {
    const data = tela.mes.slice(0, 8) + doisDigitos(dia);
    const doDia = porDia[data] || [], trabalhosDoDia = trabalhosPorDia[data] || [];
    const todos = [...doDia.map(evento => corDoPonto(evento, resumoDoPagamento(evento))), ...trabalhosDoDia.map(() => COR.violeta)];
    // No máximo 3 pontos; se houver diaristas, pelo menos um deles fica roxo
    const pontos = trabalhosDoDia.length && doDia.length >= PONTOS_POR_DIA ? [...todos.slice(0, PONTOS_POR_DIA - 1), COR.violeta] : todos.slice(0, PONTOS_POR_DIA);
    celulas += `<button class="${data === dataHoje ? 'today' : ''} ${data === tela.diaSelecionado ? 'sel' : ''} ${doDia.length || trabalhosDoDia.length ? 'has' : ''}" data-acao="agenda-dia" data-dia="${data}">${dia}
      <span class="dots">${pontos.map(cor => `<i style="background:${cor}"></i>`).join('')}</span></button>`;
  }
  return `<div class="card cal-card">
    <div class="pnav"><button class="icon-btn" data-acao="agenda-mes-anterior" aria-label="Mês anterior">‹</button>
    <button class="plabel" data-acao="agenda-hoje">${MESES[primeiroDia.getMonth()]} ${primeiroDia.getFullYear()}</button>
    <button class="icon-btn" data-acao="agenda-proximo-mes" aria-label="Próximo mês">›</button></div>
    <div class="cal">${INICIAIS_DOS_DIAS.map(inicial => `<span class="wd">${inicial}</span>`).join('')}${celulas}</div>
    <div class="legend"><span><i style="background:var(--muted)"></i>Agendada</span><span><i style="background:var(--amber)"></i>A receber</span><span><i style="background:var(--blue)"></i>Parcial</span><span><i style="background:var(--green)"></i>Recebido</span><span><i style="background:var(--red)"></i>Atrasado</span>${trabalhosDoMes.length ? '<span><i style="background:var(--violet)"></i>Diaristas</span>' : ''}</div></div>`;
}

export function renderizar() {
  const agora = new Date(), dataHoje = hoje(), eventos = listar('events'), fimDoMesDaTela = fimDoMes(tela.mes);
  const doMes = eventos.filter(evento => evento.data >= tela.mes && evento.data <= fimDoMesDaTela);
  // Com a aba Diaristas escondida, quem trabalha para o usuário também some da agenda (os dados continuam guardados)
  const trabalhos = abaVisivel('diaristas') ? diasDeTrabalho() : [], trabalhosDoMes = trabalhos.filter(dia => dia.data >= tela.mes && dia.data <= fimDoMesDaTela);
  const ativos = doMes.filter(evento => evento.status !== 'cancelado');
  const resumos = ativos.map(evento => resumoDoPagamento(evento));
  // "A receber" só soma as diárias já trabalhadas; as que ainda vão acontecer aparecem como agendadas
  const total = somar(resumos, resumo => resumo.total), recebido = somar(resumos, resumo => resumo.pago);
  const falta = somar(resumos.filter(resumo => !resumo.agendada), resumo => resumo.restante), agendado = somar(resumos.filter(resumo => resumo.agendada), resumo => resumo.restante);
  const naoCancelado = evento => evento.status !== 'cancelado';

  let listaDaAba;
  if (tela.aba === 'proximas') listaDaAba = proximasDiarias(agora);
  else if (tela.aba === 'receber') listaDaAba = eventos.filter(evento => { const resumo = resumoDoPagamento(evento); return naoCancelado(evento) && resumo.restante > 0 && !resumo.agendada; }).sort(compararPorDataEHora);
  else listaDaAba = eventos.filter(evento => evento.data < dataHoje || evento.status === 'realizado').sort((a, b) => compararPorDataEHora(b, a));

  const doDiaSelecionado = tela.diaSelecionado ? eventos.filter(evento => evento.data === tela.diaSelecionado).sort(compararPorDataEHora) : null;
  const trabalhosDoDiaSelecionado = tela.diaSelecionado ? trabalhos.filter(dia => dia.data === tela.diaSelecionado) : [];
  const proximosTrabalhos = tela.aba === 'proximas' ? trabalhos.filter(dia => dia.data >= dataHoje) : [];
  const paraConfirmar = diariasParaConfirmar(agora);
  const semAtividade = !atividadesPorDiaria().length;

  return `<div class="top"><h1 class="grow">Agenda</h1>${botaoDosValores()}${botaoAdicionar('agenda-nova-diaria', 'Diária')}</div>
  ${semAtividade ? `<a class="alert info mb" data-acao="fonte-nova" data-tipo="diaria">${icone('info', 17)}<span class="alert-main"><span class="alert-texto">Recebe por dia de trabalho?</span><span class="alert-detalhe">Toque aqui para cadastrar uma fonte de renda por diária e o valor que você recebe por dia. Depois é só marcar os dias na agenda.</span></span></a>` : ''}
  ${confirmacoesDeDiarias(paraConfirmar, agora)}
  ${calendario(doMes, trabalhosDoMes)}
  ${doDiaSelecionado ? `<h2>${formatarData(tela.diaSelecionado)} <button class="btn sm" data-acao="agenda-nova-diaria" data-dia="${tela.diaSelecionado}">+ Diária neste dia</button></h2>
    <div class="list">${doDiaSelecionado.length || trabalhosDoDiaSelecionado.length ? doDiaSelecionado.map(evento => linhaDoEvento(evento, { comQuando: evento.data >= dataHoje, agora })).join('') + trabalhosDoDiaSelecionado.map(dia => linhaDoDiaDeTrabalho(dia)).join('') : vazio('Nenhuma diária neste dia.')}</div>` : ''}
  <div class="grid3 mt">
    <div class="card stat"><div class="label">Diárias no mês</div><div class="val num">${ativos.length}</div></div>
    <div class="card stat"><div class="label">Recebido</div><div class="val num pos">${emReais(recebido)}</div></div>
    <div class="card stat"><div class="label">A receber</div><div class="val num warn">${emReais(falta)}</div></div>
  </div>
  <p class="dim small mt-xs">${agendado ? `Agendado (ainda vai trabalhar): ${emReais(agendado)} · ` : ''}Total do mês: ${emReais(total)}</p>
  ${trabalhosDoMes.length ? `<a class="linha-diaristas" href="#/diaristas"><i class="dot" style="background:var(--violet)"></i>Diaristas no mês: ${quantidade(trabalhosDoMes.length, 'dia', 'dias')} · ${emReais(somar(trabalhosDoMes, dia => dia.valor))} ${icone('direita', 16)}</a>` : ''}
  <div class="seg mt">${ABAS.map(([aba, rotulo]) =>
    `<button class="${tela.aba === aba ? 'on' : ''}" data-acao="agenda-aba" data-valor="${aba}">${rotulo}</button>`).join('')}</div>
  <div class="list mt">${!listaDaAba.length && !proximosTrabalhos.length ? vazio(VAZIO_DA_ABA[tela.aba]) : tela.aba === 'proximas' ? listaAgrupada(listaDaAba, proximosTrabalhos, agora) : listaDaAba.map(evento => linhaDoEvento(evento)).join('')}</div>`;
}

// ---------- Formulário do evento (diária) ----------
const linhaDeExtra = (extra = { desc: '', valor: null }) => `<div class="extra-row">
  <input name="extraDescricao" placeholder="Descrição" value="${escaparHtml(extra.desc)}">
  <div class="money"><em>R$</em><input name="extraValor" inputmode="decimal" placeholder="0,00" value="${extra.valor != null ? paraCampoDeDinheiro(extra.valor) : ''}"></div>
  <button type="button" class="icon-btn" data-extra-remover aria-label="Remover">✕</button></div>`;

const rotuloDaDiaria = atividade => `Valor da diária <em class="dim">(padrão de ${escaparHtml(atividade?.nome || 'sua fonte')}: ${emReais(atividade?.diaria || 0)})</em>`;

/** Cadastro e edição de um evento. dataInicial preenche a data de um evento novo. */
export function abrirFormularioDeEvento(evento, dataInicial) {
  const novo = !evento;
  // Atividades ativas + a atividade do próprio evento, mesmo que tenha sido desativada
  const atividades = atividadesPorDiaria().concat(evento ? atividadesPorDiaria(false).filter(atividade => atividade.id === atividadeDoEvento(evento) && atividade.ativo === false) : []);
  if (!atividades.length) {
    // Sem fonte por diária: cadastra uma primeiro e já segue para a diária
    avisar('Primeiro diga de onde vem essa diária');
    abrirFormularioDeFonte(null, { diaria: true, aoSalvar: () => abrirFormularioDeEvento(null, dataInicial) });
    return;
  }
  const atividadeId = evento ? atividadeDoEvento(evento) : atividades[0].id;
  const valores = evento || { nome: '', data: dataInicial || hoje(), hora: '', local: '', diaria: obter('sources', atividadeId)?.diaria || 0, extras: [], obs: '', status: 'confirmado', previsto: '' };
  const conteudo = `<form autocomplete="off">
    ${atividades.length > 1 ? campoSelecao('sourceId', 'Fonte de renda', atividades.map(atividade => [atividade.id, `${atividade.nome} (${emReais(atividade.diaria)})`]), atividadeId) : `<input type="hidden" name="sourceId" value="${atividadeId}"><p class="muted small mb">Fonte de renda: <b>${escaparHtml(atividades[0].nome)}</b></p>`}
    ${campoTexto('nome', 'Descrição', valores.nome, 'text', 'required placeholder="Ex.: Casamento, faxina, evento da empresa"')}
    <div class="row">${campoTexto('data', 'Data', valores.data, 'date', 'required')}${campoTexto('hora', 'Horário', valores.hora, 'time')}</div>
    ${campoTexto('local', 'Local', valores.local, 'text', 'placeholder="Endereço ou nome do local"')}
    <div id="evento-diaria">${campoDinheiro('diaria', rotuloDaDiaria(obter('sources', atividadeId)), valores.diaria)}</div>
    ${caixaDeMarcacao('padrao', 'Usar este valor como diária padrão desta fonte de renda', false)}
    <div class="field"><span>Valores extras <em class="dim">(opcional)</em></span><div id="evento-extras">${(valores.extras || []).map(extra => linhaDeExtra(extra)).join('')}</div>
      <div class="chips"><button type="button" class="chip" data-extra-adicionar="Hora extra">+ Hora extra</button><button type="button" class="chip" data-extra-adicionar="Adicional">+ Adicional</button><button type="button" class="chip" data-extra-adicionar="">+ Outro valor</button></div></div>
    <div class="total-line"><span>Total (diária + extras)</span><strong id="evento-total" class="num"></strong></div>
    ${opcoesSegmentadas('status', Object.entries(STATUS_DO_EVENTO), valores.status, 'Status')}
    ${novo ? caixaDeMarcacao('pago', 'Já recebi o valor total', false) : ''}
    <div id="evento-previsto">${campoTexto('previsto', 'Previsão de pagamento <em class="dim">(opcional)</em>', valores.previsto || '', 'date')}
      <p class="dim small mb">Sem data, o valor fica só como “a receber”. Com data, se ela passar e você não receber, a diária aparece como atrasada.</p></div>
    ${campoAreaDeTexto('obs', 'Observações', valores.obs)}
    <button class="btn primary block">${novo ? 'Cadastrar diária' : 'Salvar alterações'}</button></form>`;

  abrirFolha({
    titulo: novo ? 'Nova diária' : 'Editar diária', conteudo,
    aoMontar(corpo, fechar) {
      const form = corpo.querySelector('form'), caixaDeExtras = corpo.querySelector('#evento-extras'), campos = form.elements;
      let diariaEditada = !novo;
      const atualizarTotal = () => {
        const diaria = lerDinheiro(campos.diaria.value) || 0;
        const extras = somar([...form.querySelectorAll('[name=extraValor]')], campoDoExtra => lerDinheiro(campoDoExtra.value) || 0);
        corpo.querySelector('#evento-total').textContent = emReais(diaria + extras);
      };
      form.addEventListener('input', ev => { if (ev.target.name === 'diaria') diariaEditada = true; atualizarTotal(); });
      // "Já recebi o valor total": não precisa de previsão de pagamento
      campos.pago?.addEventListener('change', () => { corpo.querySelector('#evento-previsto').hidden = campos.pago.checked; });
      // Trocar a atividade preenche a diária padrão dela (se você não digitou outro valor)
      campos.sourceId.addEventListener?.('change', () => {
        const atividade = obter('sources', campos.sourceId.value);
        corpo.querySelector('#evento-diaria .field > span').innerHTML = rotuloDaDiaria(atividade);
        if (!diariaEditada) { campos.diaria.value = paraCampoDeDinheiro(atividade?.diaria || 0); atualizarTotal(); }
      });
      form.addEventListener('click', ev => {
        const adicionar = ev.target.closest('[data-extra-adicionar]'), remover = ev.target.closest('[data-extra-remover]');
        if (adicionar) {
          caixaDeExtras.insertAdjacentHTML('beforeend', linhaDeExtra({ desc: adicionar.dataset.extraAdicionar, valor: null }));
          caixaDeExtras.lastElementChild.querySelector('[name=extraValor]').focus();
        }
        if (remover) { remover.closest('.extra-row').remove(); atualizarTotal(); }
      });
      atualizarTotal();

      form.onsubmit = async ev => {
        ev.preventDefault();
        const dados = new FormData(form);
        const nome = dados.get('nome').trim();
        if (!nome) return avisar('Informe a descrição');
        const diaria = lerDinheiro(dados.get('diaria'));
        if (isNaN(diaria) || diaria < 0) return avisar('Valor da diária inválido');
        const descricoesDosExtras = dados.getAll('extraDescricao'), valoresDosExtras = dados.getAll('extraValor'), extras = [];
        for (let i = 0; i < valoresDosExtras.length; i++) {
          const valor = lerDinheiro(valoresDosExtras[i]);
          if (valoresDosExtras[i].trim() && isNaN(valor)) return avisar('Valor de extra inválido');
          if (valor) extras.push({ desc: descricoesDosExtras[i].trim() || 'Extra', valor });
        }
        const atividade = obter('sources', dados.get('sourceId'));
        const agora = new Date().toISOString();
        const registro = {
          ...(evento || {}), id: evento?.id || gerarId(), sourceId: atividade.id, nome, data: dados.get('data'), hora: dados.get('hora') || '',
          local: dados.get('local').trim(), diaria, extras, obs: dados.get('obs').trim(), status: dados.get('status'), createdAt: evento?.createdAt || agora, updatedAt: agora,
        };
        if (dados.get('previsto') && !dados.get('pago')) registro.previsto = dados.get('previsto'); else delete registro.previsto;
        const total = totalDoEvento(registro);
        if (total < 0) return avisar('O total não pode ser negativo');
        const operacoes = [{ tabela: 'events', gravar: registro }];
        // Os pagamentos já registrados acompanham a atividade do evento
        if (evento && atividadeDoEvento(evento) !== atividade.id) {
          for (const pagamento of pagamentosDoEvento(evento.id)) operacoes.push({ tabela: 'incomes', gravar: { ...pagamento, sourceId: atividade.id } });
        }
        let mensagem = `${novo ? 'Diária cadastrada' : 'Diária editada'} (${atividade.nome}): ${nome} em ${formatarData(registro.data)}, total ${emReais(total)}${registro.previsto ? `, pagamento previsto para ${formatarData(registro.previsto)}` : ''}`;
        if (evento && totalDoEvento(evento) !== total) mensagem += ` (antes ${emReais(totalDoEvento(evento))})`;
        if (dados.get('padrao') && diaria !== atividade.diaria) {
          operacoes.push({ tabela: 'sources', gravar: { ...atividade, diaria } });
          mensagem += `; diária padrão de ${atividade.nome} alterada de ${emReais(atividade.diaria || 0)} para ${emReais(diaria)}`;
        }
        let ganho = null;
        if (novo && dados.get('pago') && total > 0) {
          ganho = prepararGanho({ id: gerarId(), sourceId: atividade.id, eventId: registro.id, valor: total, data: hoje(), descricao: nome, status: 'recebido', createdAt: agora });
          operacoes.push({ tabela: 'incomes', gravar: ganho });
          if (registro.status === 'confirmado' && registro.data <= hoje()) registro.status = 'realizado';
          mensagem += `; pagamento de ${emReais(total)} recebido`;
        }
        await salvar(operacoes, mensagem);
        await fechar();
        if (!novo && resumoDoPagamento(registro).excedente) avisar('Atenção: o valor já recebido é maior que o novo total');
        else if (ganho?.dist.length) mostrarDistribuicao(ganho);
        else avisar(novo ? 'Diária cadastrada' : 'Diária atualizada');
      };
    },
  });
}
