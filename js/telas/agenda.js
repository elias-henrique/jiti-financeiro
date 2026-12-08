// Agenda de diárias (eventos pagos por dia de trabalho): calendário do mês, próximas diárias, histórico e cadastro.
import { listar, obter, salvar } from '../dados/estado.js';
import { resumoDoPagamento, totalDoEvento, pagamentosDoEvento, compararPorDataEHora, STATUS_DO_EVENTO, atividadesPorDiaria, atividadeDoEvento, nomeDaFonte, prepararGanho } from '../financas/index.js';
import { emReais, formatarData, hoje, somarMeses, inicioDoMes, fimDoMes, lerDataIso, doisDigitos, MESES, MESES_CURTOS, diaRelativo, gerarId, escaparHtml, lerDinheiro, paraCampoDeDinheiro, somar } from '../utilidades.js';
import { registrarAcoes, abrirFolha, avisar, atualizarTela, etiqueta, vazio, campoDinheiro, campoTexto, campoSelecao, campoAreaDeTexto, opcoesSegmentadas, caixaDeMarcacao, botaoAdicionar, icone } from '../interface/index.js';
import { COR } from '../cores.js';
import { abrirFormularioDeFonte } from './fontes.js';
import { mostrarDistribuicao } from './ganhos.js';

const INICIAIS_DOS_DIAS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const ABAS = [['proximas', 'Próximas'], ['receber', 'A receber'], ['historico', 'Histórico']];
const VAZIO_DA_ABA = { proximas: 'Nenhuma diária agendada.', receber: 'Nada pendente. Tudo recebido!', historico: 'Nenhuma diária no histórico.' };

const tela = { mes: inicioDoMes(hoje()), diaSelecionado: null, aba: 'proximas' };

registrarAcoes({
  'agenda-mes-anterior': () => { tela.mes = somarMeses(tela.mes, -1); tela.diaSelecionado = null; atualizarTela(); },
  'agenda-proximo-mes': () => { tela.mes = somarMeses(tela.mes, 1); tela.diaSelecionado = null; atualizarTela(); },
  'agenda-hoje': () => { tela.mes = inicioDoMes(hoje()); tela.diaSelecionado = hoje(); atualizarTela(); },
  'agenda-dia': elemento => { tela.diaSelecionado = tela.diaSelecionado === elemento.dataset.dia ? null : elemento.dataset.dia; atualizarTela(); },
  'agenda-aba': elemento => { tela.aba = elemento.dataset.valor; atualizarTela(); },
  'agenda-nova-diaria': elemento => abrirFormularioDeEvento(null, elemento.dataset.dia),
});

/** Etiqueta com a situação do pagamento de um evento */
export function etiquetaDePagamento(evento, resumo = resumoDoPagamento(evento)) {
  if (evento.status === 'cancelado') return etiqueta('Cancelada');
  if (resumo.situacao === 'pago') return etiqueta('Pago', 'green');
  if (resumo.atrasado) return etiqueta(resumo.situacao === 'parcial' ? 'Parcial · atrasado' : 'Atrasado', 'red');
  if (resumo.situacao === 'parcial') return etiqueta('Parcial', 'amber');
  return etiqueta('A receber', 'blue');
}

const corDoPonto = (evento, resumo) => (evento.status === 'cancelado' ? COR.cinzaApagado
  : resumo.situacao === 'pago' ? 'var(--green)' : resumo.atrasado ? 'var(--red)' : resumo.situacao === 'parcial' ? 'var(--amber)' : 'var(--blue)');
const caixaDeData = data => `<div class="datebox"><b>${data.slice(8, 10)}</b><span>${MESES_CURTOS[+data.slice(5, 7) - 1]}</span></div>`;

/** Linha de um evento nas listas (agenda e tela inicial) */
export function linhaDoEvento(evento) {
  const resumo = resumoDoPagamento(evento);
  const atividade = atividadesPorDiaria(false).length > 1 ? nomeDaFonte(atividadeDoEvento(evento)) : '';
  return `<a class="row-item" href="#/evento/${evento.id}">${caixaDeData(evento.data)}
    <div class="main"><div class="t ${evento.status === 'cancelado' ? 'strike' : ''}">${escaparHtml(evento.nome)}</div>
    <div class="s">${[atividade, diaRelativo(evento.data), evento.hora, evento.local].filter(Boolean).map(escaparHtml).join(' · ')}</div></div>
    <div class="end"><div class="v num">${emReais(resumo.total)}</div>${etiquetaDePagamento(evento, resumo)}</div></a>`;
}

function calendario(eventosDoMes) {
  const dataHoje = hoje(), primeiroDia = lerDataIso(tela.mes), ultimoDia = +fimDoMes(tela.mes).slice(8);
  const porDia = {};
  for (const evento of eventosDoMes) (porDia[evento.data] ||= []).push(evento);
  let celulas = '';
  for (let i = 0; i < primeiroDia.getDay(); i++) celulas += '<span></span>';
  for (let dia = 1; dia <= ultimoDia; dia++) {
    const data = tela.mes.slice(0, 8) + doisDigitos(dia);
    const doDia = porDia[data] || [];
    celulas += `<button class="${data === dataHoje ? 'today' : ''} ${data === tela.diaSelecionado ? 'sel' : ''} ${doDia.length ? 'has' : ''}" data-acao="agenda-dia" data-dia="${data}">${dia}
      <span class="dots">${doDia.slice(0, 3).map(evento => `<i style="background:${corDoPonto(evento, resumoDoPagamento(evento))}"></i>`).join('')}</span></button>`;
  }
  return `<div class="card cal-card">
    <div class="pnav"><button class="icon-btn" data-acao="agenda-mes-anterior" aria-label="Mês anterior">‹</button>
    <button class="plabel" data-acao="agenda-hoje">${MESES[primeiroDia.getMonth()]} ${primeiroDia.getFullYear()}</button>
    <button class="icon-btn" data-acao="agenda-proximo-mes" aria-label="Próximo mês">›</button></div>
    <div class="cal">${INICIAIS_DOS_DIAS.map(inicial => `<span class="wd">${inicial}</span>`).join('')}${celulas}</div>
    <div class="legend"><span><i style="background:var(--green)"></i>Pago</span><span><i style="background:var(--amber)"></i>Parcial</span><span><i style="background:var(--blue)"></i>A receber</span><span><i style="background:var(--red)"></i>Atrasado</span></div></div>`;
}

export function renderizar() {
  const dataHoje = hoje(), eventos = listar('events'), fimDoMesDaTela = fimDoMes(tela.mes);
  const doMes = eventos.filter(evento => evento.data >= tela.mes && evento.data <= fimDoMesDaTela);
  const ativos = doMes.filter(evento => evento.status !== 'cancelado');
  const resumos = ativos.map(evento => resumoDoPagamento(evento));
  const total = somar(resumos, resumo => resumo.total), recebido = somar(resumos, resumo => resumo.pago), falta = somar(resumos, resumo => resumo.restante);
  const naoCancelado = evento => evento.status !== 'cancelado';

  let listaDaAba;
  if (tela.aba === 'proximas') listaDaAba = eventos.filter(evento => naoCancelado(evento) && evento.data >= dataHoje).sort(compararPorDataEHora);
  else if (tela.aba === 'receber') listaDaAba = eventos.filter(evento => naoCancelado(evento) && resumoDoPagamento(evento).restante > 0).sort(compararPorDataEHora);
  else listaDaAba = eventos.filter(evento => evento.data < dataHoje || evento.status === 'realizado').sort((a, b) => compararPorDataEHora(b, a));

  const doDiaSelecionado = tela.diaSelecionado ? eventos.filter(evento => evento.data === tela.diaSelecionado).sort(compararPorDataEHora) : null;
  const passadosAindaConfirmados = eventos.filter(evento => evento.status === 'confirmado' && evento.data < dataHoje).length;
  const semAtividade = !atividadesPorDiaria().length;

  return `<div class="top"><h1 class="grow">Agenda</h1>${botaoAdicionar('agenda-nova-diaria', 'Diária')}</div>
  ${semAtividade ? `<a class="alert warn mb" data-acao="fonte-nova" data-tipo="diaria">${icone('info', 17)}<span>Cadastre o que você faz por diária (ex.: Garçom, Diarista, Fotógrafo) e o valor padrão. Toque aqui.</span></a>` : ''}
  ${calendario(doMes)}
  ${doDiaSelecionado ? `<h2>${formatarData(tela.diaSelecionado)} <button class="btn sm" data-acao="agenda-nova-diaria" data-dia="${tela.diaSelecionado}">+ Diária neste dia</button></h2>
    <div class="list">${doDiaSelecionado.length ? doDiaSelecionado.map(linhaDoEvento).join('') : vazio('Nenhuma diária neste dia.')}</div>` : ''}
  <div class="grid3 mt">
    <div class="card stat"><div class="label">Diárias no mês</div><div class="val num">${ativos.length}</div></div>
    <div class="card stat"><div class="label">Recebido</div><div class="val num pos">${emReais(recebido)}</div></div>
    <div class="card stat"><div class="label">A receber</div><div class="val num warn">${emReais(falta)}</div></div>
  </div>
  <p class="dim small mt-xs">Valor total das diárias do mês: ${emReais(total)}</p>
  ${passadosAindaConfirmados ? `<p class="hint">${passadosAindaConfirmados} diária(s) passada(s) ainda como “confirmada”. Abra e marque como realizada ou cancelada.</p>` : ''}
  <div class="seg mt">${ABAS.map(([aba, rotulo]) =>
    `<button class="${tela.aba === aba ? 'on' : ''}" data-acao="agenda-aba" data-valor="${aba}">${rotulo}</button>`).join('')}</div>
  <div class="list mt">${listaDaAba.length ? listaDaAba.map(linhaDoEvento).join('') : vazio(VAZIO_DA_ABA[tela.aba])}</div>`;
}

// ---------- Formulário do evento (diária) ----------
const linhaDeExtra = (extra = { desc: '', valor: null }) => `<div class="extra-row">
  <input name="extraDescricao" placeholder="Descrição" value="${escaparHtml(extra.desc)}">
  <div class="money"><em>R$</em><input name="extraValor" inputmode="decimal" placeholder="0,00" value="${extra.valor != null ? paraCampoDeDinheiro(extra.valor) : ''}"></div>
  <button type="button" class="icon-btn" data-extra-remover aria-label="Remover">✕</button></div>`;

const rotuloDaDiaria = atividade => `Valor da diária <em class="dim">(padrão de ${escaparHtml(atividade?.nome || '—')}: ${emReais(atividade?.diaria || 0)})</em>`;

/** Cadastro e edição de um evento. dataInicial preenche a data de um evento novo. */
export function abrirFormularioDeEvento(evento, dataInicial) {
  const novo = !evento;
  // Atividades ativas + a atividade do próprio evento, mesmo que tenha sido desativada
  const atividades = atividadesPorDiaria().concat(evento ? atividadesPorDiaria(false).filter(atividade => atividade.id === atividadeDoEvento(evento) && atividade.ativo === false) : []);
  if (!atividades.length) { avisar('Primeiro cadastre uma atividade por diária'); abrirFormularioDeFonte(null, { tipo: 'diaria' }); return; }
  const atividadeId = evento ? atividadeDoEvento(evento) : atividades[0].id;
  const valores = evento || { nome: '', data: dataInicial || hoje(), hora: '', local: '', diaria: obter('sources', atividadeId)?.diaria || 0, extras: [], obs: '', status: 'confirmado' };
  const conteudo = `<form autocomplete="off">
    ${atividades.length > 1 ? campoSelecao('sourceId', 'Atividade', atividades.map(atividade => [atividade.id, `${atividade.nome} — ${emReais(atividade.diaria)}`]), atividadeId) : `<input type="hidden" name="sourceId" value="${atividadeId}"><p class="muted small mb">Atividade: <b>${escaparHtml(atividades[0].nome)}</b></p>`}
    ${campoTexto('nome', 'Descrição', valores.nome, 'text', 'required placeholder="Ex.: Casamento, faxina, evento da empresa"')}
    <div class="row">${campoTexto('data', 'Data', valores.data, 'date', 'required')}${campoTexto('hora', 'Horário', valores.hora, 'time')}</div>
    ${campoTexto('local', 'Local', valores.local, 'text', 'placeholder="Endereço ou nome do local"')}
    <div id="evento-diaria">${campoDinheiro('diaria', rotuloDaDiaria(obter('sources', atividadeId)), valores.diaria)}</div>
    ${caixaDeMarcacao('padrao', 'Salvar este valor como nova diária padrão desta atividade', false)}
    <div class="field"><span>Extras</span><div id="evento-extras">${(valores.extras || []).map(extra => linhaDeExtra(extra)).join('')}</div>
      <div class="chips"><button type="button" class="chip" data-extra-adicionar="Hora extra">+ Hora extra</button><button type="button" class="chip" data-extra-adicionar="Gorjeta">+ Gorjeta</button><button type="button" class="chip" data-extra-adicionar="">+ Outro</button></div></div>
    <div class="total-line"><span>Total (diária + extras)</span><strong id="evento-total" class="num"></strong></div>
    ${opcoesSegmentadas('status', Object.entries(STATUS_DO_EVENTO), valores.status, 'Status')}
    ${campoAreaDeTexto('obs', 'Observações', valores.obs)}
    ${novo ? caixaDeMarcacao('pago', 'Já recebi o valor total', false) : ''}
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
        const total = totalDoEvento(registro);
        if (total < 0) return avisar('O total não pode ser negativo');
        const operacoes = [{ tabela: 'events', gravar: registro }];
        // Os pagamentos já registrados acompanham a atividade do evento
        if (evento && atividadeDoEvento(evento) !== atividade.id) {
          for (const pagamento of pagamentosDoEvento(evento.id)) operacoes.push({ tabela: 'incomes', gravar: { ...pagamento, sourceId: atividade.id } });
        }
        let mensagem = `${novo ? 'Diária cadastrada' : 'Diária editada'} (${atividade.nome}): ${nome} em ${formatarData(registro.data)} — total ${emReais(total)}`;
        if (evento && totalDoEvento(evento) !== total) mensagem += ` (antes ${emReais(totalDoEvento(evento))})`;
        if (dados.get('padrao') && diaria !== atividade.diaria) {
          operacoes.push({ tabela: 'sources', gravar: { ...atividade, diaria } });
          mensagem += `; diária padrão de ${atividade.nome} alterada de ${emReais(atividade.diaria)} para ${emReais(diaria)}`;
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
