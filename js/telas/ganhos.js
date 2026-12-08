// Ganhos: recebimentos de todas as fontes de renda, recebidos ou previstos.
import { listar, obter, salvar } from '../dados/estado.js';
import { listarFontes, nomeDaFonte, corDaFonte, aReceber, resumoDoPagamento, prepararGanho, situacaoDaReserva, corDaCategoria } from '../financas/index.js';
import { emReais, emPercentual, formatarData, formatarDiaMes, hoje, periodo, dentroDoPeriodo, somarDias, inicioDaSemana, doisDigitos, MESES, gerarId, escaparHtml, lerDinheiro, somar } from '../utilidades.js';
import { registrarAcoes, abrirFolha, confirmar, avisar, atualizarTela, seletorDePeriodo, acoesDoPeriodo, etiqueta, vazio, linhaDeValor, icone, campoDinheiro, campoTexto, campoSelecao, opcoesSegmentadas, caixaDeMarcacao, botaoAdicionar } from '../interface/index.js';

const SITUACOES = [['todos', 'Todos'], ['recebido', 'Recebidos'], ['pendente', 'Pendentes']];

const filtros = { periodo: 'mes', referencia: hoje(), fonte: 'todas', status: 'todos' };

registrarAcoes({
  ...acoesDoPeriodo('ganhos', filtros),
  'ganhos-fonte': elemento => { filtros.fonte = elemento.dataset.valor; atualizarTela(); },
  'ganhos-status': elemento => { filtros.status = elemento.dataset.valor; atualizarTela(); },
  'ganhos-novo': () => abrirFormularioDeGanho(null, { sourceId: filtros.fonte !== 'todas' ? filtros.fonte : undefined }),
  'ganhos-editar': elemento => abrirFormularioDeGanho(obter('incomes', elemento.dataset.id)),
  'ganhos-receber': elemento => abrirConfirmacaoDeRecebimento(obter('incomes', elemento.dataset.id)),
});

function linhaDoGanho(ganho) {
  const atrasado = ganho.status === 'pendente' && ganho.data < hoje();
  const periodoTrabalhado = ganho.perIni ? ` · ${formatarDiaMes(ganho.perIni)}–${formatarDiaMes(ganho.perFim || ganho.perIni)}` : '';
  const quando = ganho.status === 'recebido' ? formatarData(ganho.data) : `${atrasado ? 'atrasado desde' : 'previsto'} ${formatarData(ganho.data)}`;
  return `<div class="row-item" data-acao="ganhos-editar" data-id="${ganho.id}">
    <span class="dot" style="background:${corDaFonte(ganho.sourceId)}"></span>
    <div class="main"><div class="t">${escaparHtml(ganho.descricao || nomeDaFonte(ganho.sourceId))}</div>
    <div class="s">${escaparHtml(nomeDaFonte(ganho.sourceId))} · ${quando}${periodoTrabalhado}</div></div>
    <div class="end"><div class="v num ${ganho.status === 'recebido' ? 'pos' : atrasado ? 'neg' : 'muted'}">${emReais(ganho.valor)}</div>
    ${ganho.status === 'pendente' ? `<button class="btn sm mt-xs" data-acao="ganhos-receber" data-id="${ganho.id}">Receber</button>` : ''}</div></div>`;
}

/** Tabela de resumo: no mês, por semana; no ano, por mês (na visão de semana não aparece) */
function resumoAgrupado(p, ganhos, eventosAReceber) {
  const grupos = [];
  if (p.tipo === 'mes') {
    for (let semana = inicioDaSemana(p.inicio); semana <= p.fim; semana = somarDias(semana, 7)) {
      const domingo = somarDias(semana, 6);
      const de = semana < p.inicio ? p.inicio : semana, ate = domingo > p.fim ? p.fim : domingo;
      grupos.push({ rotulo: `${formatarDiaMes(de)} – ${formatarDiaMes(ate)}`, inicio: de, fim: ate });
    }
  } else if (p.tipo === 'ano') {
    for (let m = 0; m < 12; m++) { const mes = periodo('mes', `${p.inicio.slice(0, 4)}-${doisDigitos(m + 1)}-01`); grupos.push({ rotulo: MESES[m], inicio: mes.inicio, fim: mes.fim }); }
  } else return '';
  const linhas = grupos.map(grupo => {
    const recebido = somar(ganhos.filter(ganho => ganho.status === 'recebido' && dentroDoPeriodo(ganho.data, grupo)), ganho => ganho.valor);
    const pendente = somar(ganhos.filter(ganho => ganho.status === 'pendente' && dentroDoPeriodo(ganho.data, grupo)), ganho => ganho.valor)
      + somar(eventosAReceber.filter(item => dentroDoPeriodo(item.data, grupo)), item => item.valor);
    return `<div class="trow ${recebido || pendente ? '' : 'dim'}"><span>${grupo.rotulo}</span><span class="num pos">${recebido ? emReais(recebido) : '—'}</span><span class="num muted">${pendente ? emReais(pendente) : '—'}</span></div>`;
  }).join('');
  return `<h2>Resumo ${p.tipo === 'mes' ? 'semanal' : 'mensal'}</h2>
    <div class="card table"><div class="trow head"><span>${p.tipo === 'mes' ? 'Semana' : 'Mês'}</span><span>Recebido</span><span>A receber</span></div>${linhas}</div>`;
}

export function renderizar() {
  const dataHoje = hoje(), p = periodo(filtros.periodo, filtros.referencia);
  let ganhos = listar('incomes').filter(ganho => dentroDoPeriodo(ganho.data, p));
  if (filtros.fonte !== 'todas') ganhos = ganhos.filter(ganho => ganho.sourceId === filtros.fonte);
  // Diárias da agenda com valor a receber no período (o restante não é um lançamento: vem do evento)
  const eventosAReceber = filtros.status !== 'recebido'
    ? aReceber().filter(item => item.origem === 'evento' && dentroDoPeriodo(item.data, p) && (filtros.fonte === 'todas' || item.fonteId === filtros.fonte))
    : [];
  const recebido = somar(ganhos.filter(ganho => ganho.status === 'recebido'), ganho => ganho.valor);
  const pendente = somar(ganhos.filter(ganho => ganho.status === 'pendente'), ganho => ganho.valor) + somar(eventosAReceber, item => item.valor);
  const pendentesPrimeiro = (a, b) => (a.status === b.status ? 0 : a.status === 'pendente' ? -1 : 1);
  const visiveis = ganhos.filter(ganho => filtros.status === 'todos' || ganho.status === filtros.status)
    .sort((a, b) => pendentesPrimeiro(a, b) || b.data.localeCompare(a.data));

  return `<div class="top"><h1 class="grow">Ganhos</h1>${botaoAdicionar('ganhos-novo', 'Ganho')}</div>
  ${seletorDePeriodo(filtros, 'ganhos')}
  <div class="chips mt">${[['todas', 'Todas'], ...listarFontes().map(fonte => [fonte.id, fonte.nome])].map(([valor, rotulo]) =>
    `<button class="chip ${filtros.fonte === valor ? 'on' : ''}" data-acao="ganhos-fonte" data-valor="${valor}">${escaparHtml(rotulo)}</button>`).join('')}</div>
  <div class="grid2">
    <div class="card stat"><div class="label">Recebido</div><div class="val num pos">${emReais(recebido)}</div><div class="foot">dinheiro efetivo</div></div>
    <div class="card stat"><div class="label">A receber</div><div class="val num warn">${emReais(pendente)}</div><div class="foot">previsto, não entra no saldo</div></div>
  </div>
  <div class="seg mt">${SITUACOES.map(([valor, rotulo]) =>
    `<button class="${filtros.status === valor ? 'on' : ''}" data-acao="ganhos-status" data-valor="${valor}">${rotulo}</button>`).join('')}</div>
  ${eventosAReceber.length ? `<h2>Diárias a receber <a href="#/agenda">Agenda</a></h2><div class="list">${eventosAReceber.map(item =>
    `<a class="row-item" href="#/evento/${item.id}"><span class="dot" style="background:${corDaFonte(item.fonteId)}"></span><div class="main"><div class="t">${escaparHtml(item.titulo)}</div><div class="s">${escaparHtml(nomeDaFonte(item.fonteId))} · ${formatarData(item.data)}</div></div><div class="end"><div class="v num ${item.data < dataHoje ? 'neg' : 'muted'}">${emReais(item.valor)}</div>${etiqueta(item.data < dataHoje ? 'Atrasado' : 'A receber', item.data < dataHoje ? 'red' : '')}</div></a>`).join('')}</div>` : ''}
  <h2>Lançamentos</h2>
  <div class="list">${visiveis.length ? visiveis.map(linhaDoGanho).join('') : vazio('Nenhum lançamento neste período.')}</div>
  ${resumoAgrupado(p, ganhos, eventosAReceber)}`;
}

// ---------- Formulário de ganho ----------
const ROTULO_DA_DATA = { recebido: 'Data do recebimento', pendente: 'Previsão de pagamento' };

/** Cadastro e edição de um ganho. inicial.sourceId pré-seleciona a fonte de um ganho novo. */
export function abrirFormularioDeGanho(ganho, inicial = {}) {
  const novo = !ganho, evento = ganho?.eventId ? obter('events', ganho.eventId) : null;
  const pagamentoDeEvento = !!ganho?.eventId;
  const fontes = listarFontes().filter(fonte => fonte.ativo !== false || fonte.id === ganho?.sourceId);
  const valores = ganho || { sourceId: inicial.sourceId || fontes[0]?.id, valor: null, status: 'recebido', data: hoje(), descricao: '', perIni: '', perFim: '', semDist: false };
  const fontePeriodica = fonteId => obter('sources', fonteId)?.tipo === 'periodico';
  const conteudo = `<form autocomplete="off">
    ${evento ? `<div class="note">${icone('calendario', 16)} Pagamento da diária <a href="#/evento/${evento.id}">${escaparHtml(evento.nome)}</a> (${escaparHtml(nomeDaFonte(ganho.sourceId))}). Fonte e status seguem a diária.</div>`
      : pagamentoDeEvento ? `<div class="note">Pagamento de uma diária excluída.</div>` : campoSelecao('sourceId', 'Fonte de renda', fontes.map(fonte => [fonte.id, fonte.nome]), valores.sourceId)}
    ${campoDinheiro('valor', 'Valor', valores.valor, 'required data-foco')}
    ${pagamentoDeEvento ? '' : opcoesSegmentadas('status', [['recebido', 'Recebido'], ['pendente', 'Pendente / previsto']], valores.status, 'Status')}
    ${campoTexto('data', valores.status === 'recebido' ? ROTULO_DA_DATA.recebido : ROTULO_DA_DATA.pendente, valores.data, 'date', 'required id="ganho-data"')}
    ${campoTexto('descricao', 'Descrição', valores.descricao, 'text', 'placeholder="Ex.: Pagamento da semana"')}
    <details class="field" id="ganho-periodo" ${valores.perIni || fontePeriodica(valores.sourceId) ? 'open' : ''}><summary>Período trabalhado</summary>
      <div class="row mt-xs">${campoTexto('perIni', 'Início', valores.perIni, 'date')}${campoTexto('perFim', 'Fim', valores.perFim, 'date')}</div></details>
    ${caixaDeMarcacao('semDist', 'Não aplicar a distribuição automática neste valor (ex.: reembolso)', valores.semDist)}
    ${ganho?.status === 'recebido' && ganho.dist?.length ? `<p class="hint">Separação deste recebimento: ${ganho.dist.map(parte => `${escaparHtml(parte.nome)} ${emPercentual(parte.pct)}`).join(', ')}. Ao editar o valor, os mesmos percentuais são mantidos.</p>` : ''}
    <button class="btn primary block">${novo ? 'Salvar ganho' : 'Salvar alterações'}</button>
    ${novo ? '' : '<button type="button" class="btn danger block mt" data-excluir>Excluir lançamento</button>'}
  </form>`;

  abrirFolha({
    titulo: novo ? 'Novo ganho' : 'Editar ganho', conteudo,
    aoMontar(corpo, fechar) {
      const form = corpo.querySelector('form');
      const atualizarRotuloDaData = () => {
        const status = form.querySelector('[name=status]:checked')?.value || valores.status;
        form.querySelector('#ganho-data').closest('.field').querySelector('span').textContent = status === 'recebido' ? ROTULO_DA_DATA.recebido : ROTULO_DA_DATA.pendente;
      };
      form.addEventListener('change', ev => {
        if (ev.target.name === 'status') atualizarRotuloDaData();
        // Fonte periódica (ex.: entregas): sugere a semana passada como período trabalhado
        if (ev.target.name === 'sourceId' && fontePeriodica(ev.target.value)) {
          form.querySelector('#ganho-periodo').open = true;
          if (!form.perIni.value) { const segunda = inicioDaSemana(somarDias(hoje(), -7)); form.perIni.value = segunda; form.perFim.value = somarDias(segunda, 6); }
        }
      });
      form.querySelector('[data-excluir]')?.addEventListener('click', async () => {
        const pergunta = ganho.eventId ? 'Excluir este pagamento? O valor volta a ficar pendente na diária.' : 'Excluir este lançamento? Os cálculos e o saldo serão atualizados.';
        if (!(await confirmar(pergunta, { botao: 'Excluir', perigo: true }))) return;
        await salvar([{ tabela: 'incomes', excluir: ganho.id }], `Ganho excluído: ${ganho.descricao || nomeDaFonte(ganho.sourceId)} — ${emReais(ganho.valor)} (${formatarData(ganho.data)})`);
        await fechar();
        avisar('Lançamento excluído');
      });
      form.onsubmit = async ev => {
        ev.preventDefault();
        const dados = new FormData(form);
        const valor = lerDinheiro(dados.get('valor'));
        if (!(valor > 0)) return avisar('Informe um valor maior que zero');
        if (!dados.get('data')) return avisar('Informe a data');
        const perIni = dados.get('perIni') || '', perFim = dados.get('perFim') || '';
        if (perIni && perFim && perFim < perIni) return avisar('O fim do período deve ser depois do início');
        const agora = new Date().toISOString();
        const registro = {
          ...(ganho || {}), id: ganho?.id || gerarId(),
          sourceId: pagamentoDeEvento ? ganho.sourceId : dados.get('sourceId'),
          status: pagamentoDeEvento ? 'recebido' : dados.get('status'),
          valor, data: dados.get('data'), descricao: dados.get('descricao').trim(), perIni, perFim,
          semDist: !!dados.get('semDist'), createdAt: ganho?.createdAt || agora, updatedAt: agora,
        };
        if (evento) {
          const maximo = resumoDoPagamento(evento).restante + ganho.valor;
          if (valor > maximo) return avisar(`O valor ultrapassa o total da diária. Máximo: ${emReais(maximo)}`);
        }
        prepararGanho(registro, ganho);
        const valorAnterior = ganho && ganho.valor !== valor ? ` (antes ${emReais(ganho.valor)})` : '';
        await salvar([{ tabela: 'incomes', gravar: registro }], `${novo ? 'Ganho registrado' : 'Ganho editado'}: ${registro.descricao || nomeDaFonte(registro.sourceId)} — ${emReais(valor)}${valorAnterior}, ${registro.status}, ${formatarData(registro.data)}`);
        await fechar();
        const acabouDeReceber = registro.status === 'recebido' && (!ganho || ganho.status !== 'recebido' || ganho.valor !== valor);
        if (acabouDeReceber && registro.dist.length) mostrarDistribuicao(registro); else avisar('Salvo');
      };
    },
  });
}

/** Marca um ganho pendente como recebido, com a data e o valor efetivos */
function abrirConfirmacaoDeRecebimento(ganho) {
  if (!ganho) return;
  abrirFolha({
    titulo: 'Confirmar recebimento',
    conteudo: `<form>
      <p class="muted mb">${escaparHtml(ganho.descricao || nomeDaFonte(ganho.sourceId))} · previsto ${formatarData(ganho.data)}</p>
      ${campoDinheiro('valor', 'Valor recebido', ganho.valor)}
      ${campoTexto('data', 'Data do recebimento', hoje(), 'date', 'required')}
      <button class="btn primary block">Confirmar recebimento</button></form>`,
    aoMontar(corpo, fechar) {
      const form = corpo.querySelector('form');
      form.onsubmit = async ev => {
        ev.preventDefault();
        const valor = lerDinheiro(form.valor.value);
        if (!(valor > 0)) return avisar('Informe um valor maior que zero');
        const recebido = prepararGanho({ ...ganho, valor, data: form.data.value, status: 'recebido', updatedAt: new Date().toISOString() }, ganho);
        await salvar([{ tabela: 'incomes', gravar: recebido }], `Recebimento confirmado: ${recebido.descricao || nomeDaFonte(recebido.sourceId)} — ${emReais(valor)} em ${formatarData(recebido.data)}`);
        await fechar();
        if (recebido.dist.length) mostrarDistribuicao(recebido); else avisar('Recebimento confirmado');
      };
    },
  });
}

/** Mostra quanto separar de um recebimento e quanto sobra para usar */
export function mostrarDistribuicao(ganho) {
  const partes = ganho.dist || [], separado = somar(partes, parte => parte.valor), reserva = situacaoDaReserva();
  abrirFolha({
    titulo: 'Distribuição do recebimento',
    conteudo: `<div class="center mb"><div class="muted">Recebido</div><div class="big num pos">${emReais(ganho.valor)}</div></div>
      <div class="card">${partes.map(parte => linhaDeValor(`<i class="dot" style="background:${corDaCategoria(parte.allocId)}"></i>${escaparHtml(parte.nome)} <em class="dim">${emPercentual(parte.pct)}</em>`, emReais(parte.valor))).join('')}
      ${linhaDeValor('Total a separar', emReais(separado), 'total')}</div>
      <div class="card mt"><div class="muted">Sobra para usar</div><div class="mid num">${emReais(ganho.valor - separado)}</div></div>
      ${!reserva.completa ? `<p class="hint">${icone('escudo', 15)} Sua reserva de emergência ainda não atingiu a meta${reserva.meta ? ` (faltam ${emReais(reserva.falta)})` : ''}. Priorize a reserva antes de aumentar os investimentos.</p>` : ''}
      <button class="btn primary block mt" data-fechar-folha>Entendi</button>`,
  });
}
