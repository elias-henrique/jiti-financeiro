// Detalhe de um evento da agenda (diária): valores, extras, pagamentos (pendente / parcial / pago) e histórico.
import { obter, salvar } from '../dados/estado.js';
import { resumoDoPagamento, pagamentosDoEvento, STATUS_DO_EVENTO, atividadeDoEvento, nomeDaFonte, prepararGanho, quandoAcontece } from '../financas/index.js';
import { emReais, quantidade, formatarData, hoje, dataPorExtenso, gerarId, escaparHtml, lerDinheiro, somar } from '../utilidades.js';
import { registrarAcoes, abrirFolha, confirmar, avisar, vazio, linhaDeValor, barraDeProgresso, icone, campoDinheiro, campoTexto } from '../interface/index.js';
import { abrirFormularioDeEvento, etiquetaDePagamento } from './agenda.js';
import { mostrarDistribuicao, abrirFormularioDeGanho } from './ganhos.js';

registrarAcoes({
  'evento-editar': elemento => abrirFormularioDeEvento(obter('events', elemento.dataset.id)),
  'evento-pagar': elemento => abrirRegistroDePagamento(obter('events', elemento.dataset.id)),
  'evento-abrir-pagamento': elemento => abrirFormularioDeGanho(obter('incomes', elemento.dataset.id)),
  'evento-status': async elemento => {
    const evento = obter('events', elemento.dataset.id), status = elemento.dataset.valor;
    if (!evento || evento.status === status) return;
    await salvar([{ tabela: 'events', gravar: { ...evento, status, updatedAt: new Date().toISOString() } }], `Diária ${evento.nome}: status alterado de ${STATUS_DO_EVENTO[evento.status]} para ${STATUS_DO_EVENTO[status]}`);
    avisar(status === 'realizado' ? 'Diária marcada como realizada' : status === 'cancelado' ? 'Diária marcada como cancelada' : 'Diária marcada como confirmada');
  },
  'evento-excluir': async elemento => {
    const evento = obter('events', elemento.dataset.id);
    const pagamentos = pagamentosDoEvento(evento.id), totalPago = somar(pagamentos, pagamento => pagamento.valor);
    const resposta = await confirmar(`Excluir a diária "${evento.nome}"?`, pagamentos.length
      ? { botao: 'Excluir', perigo: true, marcacao: `Excluir também ${pagamentos.length === 1 ? 'o pagamento recebido' : `os ${quantidade(pagamentos.length, 'pagamento', 'pagamentos')} recebidos`} (${emReais(totalPago)}). Se não marcar, ${pagamentos.length === 1 ? 'ele continua' : 'eles continuam'} nos ganhos.` }
      : { botao: 'Excluir', perigo: true });
    if (!(resposta === true || resposta?.confirmado)) return;
    const excluirPagamentos = !!resposta.marcado;
    const operacoes = [{ tabela: 'events', excluir: evento.id }];
    // Sem a marcação, os pagamentos continuam como ganhos, só que sem vínculo com a diária
    for (const pagamento of pagamentos) operacoes.push(excluirPagamentos ? { tabela: 'incomes', excluir: pagamento.id } : { tabela: 'incomes', gravar: { ...pagamento, eventId: null } });
    const sobreOsPagamentos = !pagamentos.length ? '' : excluirPagamentos ? `; pagamentos de ${emReais(totalPago)} excluídos` : `; pagamentos de ${emReais(totalPago)} mantidos nos ganhos`;
    await salvar(operacoes, `Diária excluída: ${evento.nome} (${formatarData(evento.data)})${sobreOsPagamentos}`);
    location.hash = '#/agenda';
    avisar('Diária excluída');
  },
});

export function renderizar(id) {
  const evento = obter('events', id);
  if (!evento) return `<div class="top"><a class="icon-btn" href="#/agenda">${icone('voltar')}</a><h1 class="grow">Diária</h1></div>${vazio('Diária não encontrada.')}`;
  const resumo = resumoDoPagamento(evento), pagamentos = pagamentosDoEvento(evento.id);
  const quando = evento.status !== 'cancelado' ? quandoAcontece(evento) : null;
  let acumulado = 0;
  const linhasDosPagamentos = pagamentos.map(pagamento => {
    acumulado += pagamento.valor;
    return `<button class="row-item" data-acao="evento-abrir-pagamento" data-id="${pagamento.id}"><span class="dot" style="background:var(--green)"></span>
      <div class="main"><div class="t num">${emReais(pagamento.valor)}</div><div class="s">Recebido em ${formatarData(pagamento.data)} · restante após: ${emReais(Math.max(0, resumo.total - acumulado))}</div></div>
      <div class="end dim">${icone('direita', 18)}</div></button>`;
  }).join('');

  return `<div class="top"><a class="icon-btn" href="#/agenda" aria-label="Voltar">${icone('voltar')}</a><div class="grow"></div>
    <button class="icon-btn" data-acao="evento-editar" data-id="${id}" aria-label="Editar">${icone('editar')}</button></div>
  <div class="sub">${dataPorExtenso(evento.data)}${evento.hora ? ' · ' + escaparHtml(evento.hora) : ''}</div>
  <h1 class="${evento.status === 'cancelado' ? 'strike' : ''}">${escaparHtml(evento.nome)}</h1>
  ${evento.local ? `<div class="muted iline">${icone('local', 15)} ${escaparHtml(evento.local)}</div>` : ''}
  ${quando && quando.fase !== 'passou' ? `<div class="quando-banner grupo-${quando.grupo} fase-${quando.fase}">${icone('relogio', 17)}<span>${escaparHtml(quando.texto)}</span></div>` : ''}
  ${quando?.fase === 'passou' && evento.status === 'confirmado' ? `<div class="quando-banner passou">${icone('alerta', 17)}<span>Esta diária já passou. Marque abaixo se ela foi <b>realizada</b> ou <b>cancelada</b>.</span></div>` : ''}
  <div class="seg mt">${Object.entries(STATUS_DO_EVENTO).map(([status, rotulo]) => `<button class="${evento.status === status ? 'on' : ''}" data-acao="evento-status" data-id="${id}" data-valor="${status}">${rotulo}</button>`).join('')}</div>

  <div class="card hero mt">
    <div class="between"><div class="label">Total a receber</div>${etiquetaDePagamento(evento, resumo)}</div>
    <div class="big num">${emReais(resumo.total)}</div>
    ${barraDeProgresso(resumo.total ? resumo.pago / resumo.total : 0)}
    <div class="between mt-xs small"><span class="pos">Recebido ${emReais(resumo.pago)}</span><span class="${resumo.restante ? (resumo.atrasado ? 'neg' : 'warn') : 'dim'}">Restante ${emReais(resumo.restante)}</span></div>
    ${resumo.restante && evento.status !== 'cancelado' ? `<div class="dim small mt-xs">${evento.previsto ? `Pagamento previsto para ${formatarData(evento.previsto)}${resumo.atrasado ? ' <span class="neg">(data já passou)</span>' : ''}` : 'Sem data prevista de pagamento'}</div>` : ''}
    ${resumo.excedente ? `<p class="hint">Recebido ${emReais(resumo.excedente)} a mais que o total.</p>` : ''}
  </div>
  <div class="card mt">${linhaDeValor('Valor da diária', emReais(evento.diaria))}${(evento.extras || []).map(extra => linhaDeValor(escaparHtml(extra.desc), emReais(extra.valor))).join('')}${linhaDeValor('Total', emReais(resumo.total), 'total')}</div>
  ${resumo.restante > 0 && evento.status !== 'cancelado' ? `<button class="btn primary block mt" data-acao="evento-pagar" data-id="${id}">Registrar pagamento</button>` : ''}

  <h2>Histórico de pagamentos</h2>
  <div class="list">${linhasDosPagamentos || vazio('Nenhum pagamento registrado.')}</div>
  ${evento.obs ? `<h2>Observações</h2><div class="card pre">${escaparHtml(evento.obs)}</div>` : ''}
  <button class="btn danger block mt2" data-acao="evento-excluir" data-id="${id}">Excluir diária</button>`;
}

/** Registra um pagamento (total ou parcial). Ele vira um ganho ligado ao evento: um lançamento por pagamento. */
function abrirRegistroDePagamento(evento) {
  const resumo = resumoDoPagamento(evento);
  abrirFolha({
    titulo: 'Registrar pagamento',
    conteudo: `<form><div class="card mb">${linhaDeValor('Total', emReais(resumo.total))}${linhaDeValor('Já recebido', emReais(resumo.pago))}${linhaDeValor('Restante', emReais(resumo.restante), 'total')}</div>
      ${campoDinheiro('valor', 'Valor recebido agora', resumo.restante, 'required')}
      ${campoTexto('data', 'Data do recebimento', hoje(), 'date', 'required')}
      <p class="hint">O valor entra automaticamente nos seus ganhos (${escaparHtml(nomeDaFonte(atividadeDoEvento(evento)))}). Se for só uma parte, o restante continua “a receber”.</p>
      <button class="btn primary block">Confirmar pagamento</button></form>`,
    aoMontar(corpo, fechar) {
      const form = corpo.querySelector('form');
      form.onsubmit = async ev => {
        ev.preventDefault();
        const valor = lerDinheiro(form.elements.valor.value);
        if (!(valor > 0)) return avisar('Informe um valor maior que zero');
        const atual = resumoDoPagamento(obter('events', evento.id));
        if (valor > atual.restante) return avisar(`Máximo: ${emReais(atual.restante)}. Se recebeu a mais, adicione um valor extra na diária.`);
        const data = form.elements.data.value, agora = new Date().toISOString();
        const ganho = prepararGanho({ id: gerarId(), sourceId: atividadeDoEvento(evento), eventId: evento.id, valor, data, descricao: evento.nome, status: 'recebido', createdAt: agora });
        const operacoes = [{ tabela: 'incomes', gravar: ganho }];
        if (evento.status === 'confirmado' && evento.data <= hoje()) operacoes.push({ tabela: 'events', gravar: { ...evento, status: 'realizado', updatedAt: agora } });
        const parcial = valor < atual.restante;
        await salvar(operacoes, `Pagamento ${parcial ? 'parcial' : 'final'} da diária ${evento.nome}: ${emReais(valor)} em ${formatarData(data)}${parcial ? `; faltam ${emReais(atual.restante - valor)}` : ''}`);
        await fechar();
        if (ganho.dist.length) mostrarDistribuicao(ganho); else avisar('Pagamento registrado');
      };
    },
  });
}
