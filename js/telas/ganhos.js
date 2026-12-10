// Ganhos: o que falta receber (todas as diárias e ganhos pendentes, de qualquer data) e o que já foi recebido no período.
import { listar, obter, salvar } from '../dados/estado.js';
import { listarFontes, fontesParaEscolher, nomeDaFonte, corDaFonte, aReceber, resumoDoPagamento, prepararGanho, situacaoDaReserva, corDaCategoria, categoriasAtivas } from '../financas/index.js';
import { emReais, emPercentual, quantidade, formatarData, formatarDiaMes, hoje, periodo, dentroDoPeriodo, somarDias, inicioDaSemana, doisDigitos, MESES, gerarId, escaparHtml, lerDinheiro, somar } from '../utilidades.js';
import { registrarAcoes, abrirFolha, confirmar, avisar, atualizarTela, seletorDePeriodo, acoesDoPeriodo, vazio, linhaDeValor, icone, campoDinheiro, campoTexto, opcoesSegmentadas, caixaDeMarcacao, botaoAdicionar, seletorDeOpcoes, acrescentarOpcao, etiquetaDeSituacao, botaoDosValores } from '../interface/index.js';
import { abrirFormularioDeFonte } from './fontes.js';

const filtros = { periodo: 'mes', referencia: hoje(), fonte: 'todas' };

registrarAcoes({
  ...acoesDoPeriodo('ganhos', filtros),
  'ganhos-fonte': elemento => { filtros.fonte = elemento.dataset.valor; atualizarTela(); },
  'ganhos-novo': () => abrirFormularioDeGanho(null, { sourceId: filtros.fonte !== 'todas' ? filtros.fonte : undefined }),
  'ganhos-editar': elemento => abrirFormularioDeGanho(obter('incomes', elemento.dataset.id)),
  'ganhos-receber': elemento => abrirConfirmacaoDeRecebimento(obter('incomes', elemento.dataset.id)),
});

/** Situação de um valor a receber para a etiqueta: atrasado, parcial (diária com parte paga) ou a receber */
function situacaoDoItem(item) {
  if (item.atrasado) return 'atrasado';
  if (item.origem === 'evento' && resumoDoPagamento(obter('events', item.id)).situacao === 'parcial') return 'parcial';
  if (item.agendado) return item.origem === 'evento' ? 'agendada' : 'agendado';
  return 'aReceber';
}

/** Linha de um valor a receber. Diárias abrem a própria diária; ganhos abrem o formulário. O botão confirma o recebimento. */
export function linhaAReceber(item) {
  const evento = item.origem === 'evento';
  const quando = [evento ? `Trabalho em ${formatarDiaMes(item.data)}` : `Lançado em ${formatarDiaMes(item.data)}`, item.previsto ? `previsto para ${formatarDiaMes(item.previsto)}` : 'sem data prevista'];
  const abrir = evento ? `href="#/evento/${item.id}"` : `data-acao="ganhos-editar" data-id="${item.id}"`;
  const receber = evento ? `data-acao="evento-pagar" data-id="${item.id}"` : `data-acao="ganhos-receber" data-id="${item.id}"`;
  return `<div class="row-item pendente-item"><a class="pendente-main" ${abrir}><span class="dot" style="background:${corDaFonte(item.fonteId)}"></span>
    <span class="main"><span class="t">${escaparHtml(item.titulo)}</span><span class="s">${escaparHtml(nomeDaFonte(item.fonteId))}</span><span class="s">${quando.join(' · ')}</span></span>
    <span class="end"><span class="v num ${item.atrasado ? 'neg' : 'warn'}">${emReais(item.valor)}</span></span></a>
    <div class="pendente-acoes">${etiquetaDeSituacao(situacaoDoItem(item))}<button class="btn sm receber" ${receber}>${icone('ok', 15)} Recebi</button></div></div>`;
}

function linhaRecebida(ganho) {
  const periodoTrabalhado = ganho.perIni ? ` · trabalho de ${formatarDiaMes(ganho.perIni)} a ${formatarDiaMes(ganho.perFim || ganho.perIni)}` : '';
  return `<button class="row-item" data-acao="ganhos-editar" data-id="${ganho.id}">
    <span class="dot" style="background:${corDaFonte(ganho.sourceId)}"></span>
    <div class="main"><div class="t">${escaparHtml(ganho.descricao || nomeDaFonte(ganho.sourceId))}</div>
    <div class="s">${escaparHtml(nomeDaFonte(ganho.sourceId))} · ${formatarData(ganho.data)}${periodoTrabalhado}</div></div>
    <div class="end"><div class="v num pos">${emReais(ganho.valor)}</div></div></button>`;
}

/** Tabela de resumo: no mês, por semana; no ano, por mês (na visão de semana não aparece) */
function resumoAgrupado(p, ganhos, pendentes) {
  const grupos = [];
  if (p.tipo === 'mes') {
    for (let semana = inicioDaSemana(p.inicio); semana <= p.fim; semana = somarDias(semana, 7)) {
      const domingo = somarDias(semana, 6);
      const de = semana < p.inicio ? p.inicio : semana, ate = domingo > p.fim ? p.fim : domingo;
      grupos.push({ rotulo: `${formatarDiaMes(de)} a ${formatarDiaMes(ate)}`, inicio: de, fim: ate });
    }
  } else if (p.tipo === 'ano') {
    for (let m = 0; m < 12; m++) { const mes = periodo('mes', `${p.inicio.slice(0, 4)}-${doisDigitos(m + 1)}-01`); grupos.push({ rotulo: MESES[m], inicio: mes.inicio, fim: mes.fim }); }
  } else return '';
  const linhas = grupos.map(grupo => {
    const recebido = somar(ganhos.filter(ganho => ganho.status === 'recebido' && dentroDoPeriodo(ganho.data, grupo)), ganho => ganho.valor);
    const pendente = somar(pendentes.filter(item => dentroDoPeriodo(item.data, grupo)), item => item.valor);
    return `<div class="trow ${recebido || pendente ? '' : 'dim'}"><span>${grupo.rotulo}</span><span class="num ${recebido ? 'pos' : ''}">${emReais(recebido)}</span><span class="num ${pendente ? 'warn' : ''}">${emReais(pendente)}</span></div>`;
  }).join('');
  return `<h2>Resumo ${p.tipo === 'mes' ? 'por semana' : 'por mês'}</h2>
    <div class="card table"><div class="trow head"><span>${p.tipo === 'mes' ? 'Semana' : 'Mês'}</span><span>Recebido</span><span>A receber</span></div>${linhas}</div>`;
}

export function renderizar() {
  const p = periodo(filtros.periodo, filtros.referencia), fontes = listarFontes();
  if (filtros.fonte !== 'todas' && !obter('sources', filtros.fonte)) filtros.fonte = 'todas';
  const daFonte = id => filtros.fonte === 'todas' || id === filtros.fonte;
  // "A receber" só tem o que já foi trabalhado; o que ainda vai acontecer fica em "Agendado"
  const todosAReceber = aReceber().filter(item => daFonte(item.fonteId));
  const pendentes = todosAReceber.filter(item => !item.agendado), agendados = todosAReceber.filter(item => item.agendado);
  const ganhosDoPeriodo = listar('incomes').filter(ganho => dentroDoPeriodo(ganho.data, p) && daFonte(ganho.sourceId));
  const recebidos = ganhosDoPeriodo.filter(ganho => ganho.status === 'recebido').sort((a, b) => b.data.localeCompare(a.data));
  const totalRecebido = somar(recebidos, ganho => ganho.valor), totalAReceber = somar(pendentes, item => item.valor);
  const atrasados = pendentes.filter(item => item.atrasado);

  return `<div class="top"><h1 class="grow">Ganhos</h1>${botaoDosValores()}${botaoAdicionar('ganhos-novo', 'Ganho')}</div>
  ${fontes.length > 1 ? `<div class="chips mb">${[['todas', 'Todas as fontes'], ...fontes.map(fonte => [fonte.id, fonte.nome])].map(([valor, rotulo]) =>
    `<button class="chip ${filtros.fonte === valor ? 'on' : ''}" data-acao="ganhos-fonte" data-valor="${valor}">${escaparHtml(rotulo)}</button>`).join('')}</div>` : ''}
  ${!fontes.length ? `<a class="alert info mb" href="#/fontes">${icone('info', 17)}<span class="alert-main"><span class="alert-texto">Cadastre suas fontes de renda</span><span class="alert-detalhe">Ex.: diárias, salário, entregas. Assim você sabe de onde vem cada ganho.</span></span></a>` : ''}

  <h2>A receber <span class="num warn">${emReais(totalAReceber)}</span></h2>
  ${atrasados.length ? `<p class="small neg mb">${atrasados.length === 1 ? '1 pagamento passou da data prevista' : `${atrasados.length} pagamentos passaram da data prevista`}: ${emReais(somar(atrasados, item => item.valor))}</p>` : ''}
  <div class="list">${pendentes.length ? pendentes.map(linhaAReceber).join('') : vazio('Nenhum pagamento a receber.')}</div>
  ${agendados.length ? `<h2>Agendado <span class="num dim">${emReais(somar(agendados, item => item.valor))}</span></h2>
  <p class="muted small mb">Trabalhos marcados para os próximos dias. No dia do trabalho, entram em "A receber".</p>
  <div class="list">${agendados.map(linhaAReceber).join('')}</div>` : ''}

  <h2>Recebidos</h2>
  ${seletorDePeriodo(filtros, 'ganhos')}
  <div class="card stat mt destaque-ganho"><div class="label">Recebido ${p.tipo === 'semana' ? 'na semana' : p.tipo === 'ano' ? 'no ano' : 'no mês'}</div><div class="val num pos">${emReais(totalRecebido)}</div>
    <div class="foot">${quantidade(recebidos.length, 'recebimento', 'recebimentos')}. Só entra aqui o dinheiro que já está com você.</div></div>
  <div class="list mt">${recebidos.length ? recebidos.map(linhaRecebida).join('') : vazio('Nenhum recebimento neste período.')}</div>
  ${resumoAgrupado(p, ganhosDoPeriodo, pendentes.filter(item => dentroDoPeriodo(item.data, p)))}`;
}

// ---------- Formulário de ganho ----------
const ROTULO_DA_DATA = { recebido: 'Data do recebimento', pendente: 'Data do trabalho ou serviço' };

/** Cadastro e edição de um ganho. inicial.sourceId pré-seleciona a fonte de um ganho novo. */
export function abrirFormularioDeGanho(ganho, inicial = {}) {
  const novo = !ganho, evento = ganho?.eventId ? obter('events', ganho.eventId) : null;
  const pagamentoDeEvento = !!ganho?.eventId;
  const fontes = fontesParaEscolher(ganho?.sourceId);
  const valores = ganho || { sourceId: inicial.sourceId || fontes[0]?.id || '', valor: null, status: 'recebido', data: hoje(), previsto: '', descricao: '', perIni: '', perFim: '', semDist: false };
  const fontePeriodica = fonteId => obter('sources', fonteId)?.tipo === 'periodico';
  const mostrarSemDistribuicao = categoriasAtivas().length > 0 || valores.semDist;
  const pendente = valores.status === 'pendente';
  const conteudo = `<form autocomplete="off">
    ${evento ? `<div class="note">${icone('calendario', 16)} Pagamento da diária <a href="#/evento/${evento.id}">${escaparHtml(evento.nome)}</a> (${escaparHtml(nomeDaFonte(ganho.sourceId))}).</div>`
      : pagamentoDeEvento ? '<div class="note">Pagamento de uma diária que foi excluída.</div>'
      : seletorDeOpcoes('sourceId', 'Fonte de renda', fontes.map(fonte => ({ valor: fonte.id, rotulo: fonte.nome, cor: fonte.cor })), valores.sourceId, 'Nova fonte')}
    ${campoDinheiro('valor', 'Valor', valores.valor, 'required data-foco')}
    ${pagamentoDeEvento ? '' : opcoesSegmentadas('status', [['recebido', 'Já recebi'], ['pendente', 'Ainda vou receber']], valores.status, 'Situação')}
    ${campoTexto('data', ROTULO_DA_DATA[valores.status], valores.data, 'date', 'required id="ganho-data"')}
    <div id="ganho-previsto" ${pendente ? '' : 'hidden'}>
      ${campoTexto('previsto', 'Previsão de recebimento <em class="dim">(opcional)</em>', valores.previsto || '', 'date')}
      <p class="dim small mb">Sem data, o valor fica só como “a receber”. Com data, se ela passar e você não receber, o app avisa que está atrasado.</p></div>
    ${campoTexto('descricao', 'Descrição <em class="dim">(opcional)</em>', valores.descricao, 'text', 'placeholder="Ex.: Pagamento da semana"')}
    <details class="field" id="ganho-periodo" ${valores.perIni || fontePeriodica(valores.sourceId) ? 'open' : ''}><summary>Período trabalhado (opcional)</summary>
      <div class="row mt-xs">${campoTexto('perIni', 'Início', valores.perIni, 'date')}${campoTexto('perFim', 'Fim', valores.perFim, 'date')}</div></details>
    ${mostrarSemDistribuicao ? caixaDeMarcacao('semDist', 'Não separar parte deste valor (ex.: reembolso)', valores.semDist) : ''}
    ${ganho?.status === 'recebido' && ganho.dist?.length ? `<p class="hint">Separação deste recebimento: ${ganho.dist.map(parte => `${escaparHtml(parte.nome)} ${emPercentual(parte.pct)}`).join(', ')}. Ao editar o valor, os mesmos percentuais são mantidos.</p>` : ''}
    <button class="btn primary block">${novo ? 'Salvar ganho' : 'Salvar alterações'}</button>
    ${novo ? '' : '<button type="button" class="btn danger block mt" data-excluir>Excluir ganho</button>'}
  </form>`;

  abrirFolha({
    titulo: novo ? 'Novo ganho' : 'Editar ganho', conteudo,
    aoMontar(corpo, fechar) {
      const form = corpo.querySelector('form');
      const atualizarSituacao = () => {
        const status = form.querySelector('[name=status]:checked')?.value || valores.status;
        form.querySelector('#ganho-data').closest('.field').querySelector('span').textContent = ROTULO_DA_DATA[status];
        corpo.querySelector('#ganho-previsto').hidden = status !== 'pendente';
      };
      form.addEventListener('change', ev => {
        if (ev.target.name === 'status') atualizarSituacao();
        // Fonte antiga do tipo periódico: sugere a semana passada como período trabalhado
        if (ev.target.name === 'sourceId' && fontePeriodica(ev.target.value)) {
          form.querySelector('#ganho-periodo').open = true;
          if (!form.perIni.value) { const segunda = inicioDaSemana(somarDias(hoje(), -7)); form.perIni.value = segunda; form.perFim.value = somarDias(segunda, 6); }
        }
      });
      // "+ Nova fonte": cria a fonte sem sair do formulário e já deixa ela escolhida
      form.querySelector('[data-nova-opcao]')?.addEventListener('click', () => abrirFormularioDeFonte(null, {
        aoSalvar: fonte => acrescentarOpcao(form, 'sourceId', { valor: fonte.id, rotulo: fonte.nome, cor: fonte.cor }),
      }));
      form.querySelector('[data-excluir]')?.addEventListener('click', async () => {
        const pergunta = ganho.eventId ? 'Excluir este pagamento? O valor volta a ficar a receber na diária.' : 'Excluir este ganho? Os cálculos e o saldo serão atualizados.';
        if (!(await confirmar(pergunta, { botao: 'Excluir', perigo: true }))) return;
        await salvar([{ tabela: 'incomes', excluir: ganho.id }], `Ganho excluído: ${ganho.descricao || nomeDaFonte(ganho.sourceId)}, ${emReais(ganho.valor)} (${formatarData(ganho.data)})`);
        await fechar();
        avisar('Ganho excluído');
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
        const status = pagamentoDeEvento ? 'recebido' : dados.get('status');
        const registro = {
          ...(ganho || {}), id: ganho?.id || gerarId(),
          sourceId: pagamentoDeEvento ? ganho.sourceId : (dados.get('sourceId') || null),
          status, valor, data: dados.get('data'), descricao: dados.get('descricao').trim(), perIni, perFim,
          semDist: !!dados.get('semDist'), createdAt: ganho?.createdAt || agora, updatedAt: agora,
        };
        // A previsão só faz sentido enquanto o valor não foi recebido
        if (status === 'pendente' && dados.get('previsto')) registro.previsto = dados.get('previsto'); else delete registro.previsto;
        if (evento) {
          const maximo = resumoDoPagamento(evento).restante + ganho.valor;
          if (valor > maximo) return avisar(`O valor passa do total da diária. Máximo: ${emReais(maximo)}`);
        }
        prepararGanho(registro, ganho);
        const valorAnterior = ganho && ganho.valor !== valor ? ` (antes ${emReais(ganho.valor)})` : '';
        const situacao = status === 'recebido' ? `recebido em ${formatarData(registro.data)}` : `a receber${registro.previsto ? `, previsto para ${formatarData(registro.previsto)}` : ''}`;
        await salvar([{ tabela: 'incomes', gravar: registro }], `${novo ? 'Ganho registrado' : 'Ganho editado'}: ${registro.descricao || nomeDaFonte(registro.sourceId)}, ${emReais(valor)}${valorAnterior}, ${situacao}`);
        await fechar();
        const acabouDeReceber = status === 'recebido' && (!ganho || ganho.status !== 'recebido' || ganho.valor !== valor);
        if (acabouDeReceber && registro.dist.length) mostrarDistribuicao(registro); else avisar(status === 'pendente' ? 'Salvo em "A receber"' : 'Ganho salvo');
      };
    },
  });
}

/**
 * Confirma o recebimento de um ganho "a receber": ele passa a "Recebido", com a data e o valor efetivos.
 * Se chegou menos que o combinado, o restante pode continuar como "a receber".
 */
function abrirConfirmacaoDeRecebimento(ganho) {
  if (!ganho) return;
  abrirFolha({
    titulo: 'Confirmar recebimento',
    conteudo: `<form>
      <div class="card mb">${linhaDeValor('Ganho', escaparHtml(ganho.descricao || nomeDaFonte(ganho.sourceId)))}${linhaDeValor('Fonte de renda', escaparHtml(nomeDaFonte(ganho.sourceId)))}
        ${ganho.previsto ? linhaDeValor('Previsto para', formatarData(ganho.previsto)) : ''}${linhaDeValor('Valor a receber', emReais(ganho.valor), 'total')}</div>
      ${campoDinheiro('valor', 'Quanto você recebeu', ganho.valor)}
      ${campoTexto('data', 'Data do recebimento', hoje(), 'date', 'required')}
      ${caixaDeMarcacao('manterRestante', 'Se eu recebi menos, o que faltou continua “a receber”', true)}
      <button class="btn primary block">${icone('ok', 18)} Confirmar recebimento</button></form>`,
    aoMontar(corpo, fechar) {
      const form = corpo.querySelector('form');
      form.onsubmit = async ev => {
        ev.preventDefault();
        const valor = lerDinheiro(form.valor.value);
        if (!(valor > 0)) return avisar('Informe um valor maior que zero');
        const agora = new Date().toISOString();
        const recebido = prepararGanho({ ...ganho, valor, data: form.data.value, status: 'recebido', updatedAt: agora }, ganho);
        delete recebido.previsto;
        const operacoes = [{ tabela: 'incomes', gravar: recebido }];
        const faltou = ganho.valor - valor;
        let mensagem = `Recebimento confirmado: ${recebido.descricao || nomeDaFonte(recebido.sourceId)}, ${emReais(valor)} em ${formatarData(recebido.data)}`;
        if (faltou > 0 && form.manterRestante.checked) {
          const restante = { ...ganho, id: gerarId(), valor: faltou, createdAt: agora, updatedAt: agora };
          delete restante.dist;
          operacoes.push({ tabela: 'incomes', gravar: restante });
          mensagem += `; ${emReais(faltou)} continuam a receber`;
        }
        await salvar(operacoes, mensagem);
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
    titulo: 'Recebimento registrado',
    conteudo: `<div class="center mb"><div class="muted">Recebido</div><div class="big num pos">${emReais(ganho.valor)}</div></div>
      <div class="card">${partes.map(parte => linhaDeValor(`<i class="dot" style="background:${corDaCategoria(parte.allocId)}"></i>${escaparHtml(parte.nome)} <em class="dim">${emPercentual(parte.pct)}</em>`, emReais(parte.valor))).join('')}
      ${linhaDeValor('Total para separar', emReais(separado), 'total')}</div>
      <div class="card mt"><div class="muted">Sobra para usar</div><div class="mid num">${emReais(ganho.valor - separado)}</div></div>
      ${!reserva.completa && reserva.meta ? `<p class="hint">${icone('escudo', 15)} Sua reserva de emergência ainda não atingiu a meta (faltam ${emReais(reserva.falta)}). Priorize a reserva antes de aumentar os investimentos.</p>` : ''}
      <button class="btn primary block mt" data-fechar-folha>Entendi</button>`,
  });
}
