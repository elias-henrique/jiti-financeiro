// Gerenciar Diárias: pessoas que trabalham por dia para o usuário (pedreiro, ajudante, diarista…).
// Marcar os dias de trabalho, ver quem vem hoje e nos próximos dias, e registrar o pagamento.
// Pensada para quem não tem costume com aplicativos: botões grandes, palavras do dia a dia,
// um calendário em que se toca nos dias e o botão "Paguei" direto na lista.
import { listar, obter, salvar } from '../dados/estado.js';
import {
  FUNCOES_COMUNS, listarPessoas, nomeDaPessoa, pessoaPeloNome, corDaPessoa, inicialDaPessoa, diaPago, diasDaPessoa, diasAPagarDaPessoa, jaMarcado, grupoDaData, resumoDosDiaristas,
  ANDAMENTO_DO_DIA, andamentoDoDia, diaCancelado, diaAPagar, situacaoDoDia, diariaDoDia, extrasDoDia, resumoDoMesDosDiaristas, planilhaDosDiaristas,
} from '../financas/index.js';
import { emReais, quantidade, hoje, formatarData, formatarDiaMes, dataPorExtenso, diaRelativo, inicioDoMes, somarMeses, fimDoMes, lerDataIso, doisDigitos, MESES, gerarId, escaparHtml, lerDinheiro, paraCampoDeDinheiro, somar } from '../utilidades.js';
import {
  registrarAcoes, abrirFolha, avisar, confirmar, campoTexto, campoDinheiro, campoAreaDeTexto, caixaDeMarcacao, opcoesSegmentadas, etiqueta, vazio, icone, linhaDeValor, botaoDosValores,
  campoDeExtras, ligarExtras, lerExtras, somaDosExtrasDigitados, entregarArquivo,
} from '../interface/index.js';

const INICIAIS_DOS_DIAS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
/** Grupos da lista de próximos dias (hoje tem seção própria) */
const GRUPOS = [['amanha', 'Amanhã'], ['semana', 'Próximos 7 dias'], ['depois', 'Mais adiante']];
/** Quantos dias aparecem na folha de uma pessoa */
const DIAS_NA_FOLHA_DA_PESSOA = 20;

registrarAcoes({
  'trabalho-novo': elemento => abrirFormularioDeTrabalho({ data: elemento.dataset.dia, workerId: elemento.dataset.pessoa }),
  'trabalho-abrir': elemento => abrirDiaDeTrabalho(elemento.dataset.id),
  'trabalho-pagar': elemento => { const dia = obter('workdays', elemento.dataset.id); if (dia && diaAPagar(dia)) pagarDias([dia]); },
  'pessoa-abrir': elemento => abrirPessoa(elemento.dataset.id),
  'pessoa-nova': () => abrirFormularioDePessoa(null),
  'diaristas-planilha': () => abrirPlanilhaDoMes(),
});

// ---------- Pedaços da tela ----------
/** Bolinha colorida com a inicial do nome */
const bolinha = (workerId, classe = '') => `<span class="avatar ${classe}" style="background:${corDaPessoa(workerId)}" aria-hidden="true">${escaparHtml(inicialDaPessoa(workerId))}</span>`;
/**
 * Pago; Cancelada (nada a pagar); Atrasado (a previsão de pagamento passou); Agendado (o dia ainda não chegou);
 * A pagar (já trabalhou e não recebeu)
 */
const ETIQUETAS_DO_DIA = { pago: ['Pago', 'green'], cancelado: ['Cancelada', 'red'], atrasado: ['Atrasado', 'red'], agendado: ['Agendado', ''], aPagar: ['A pagar', 'amber'] };
const etiquetaDoDia = dia => etiqueta(...ETIQUETAS_DO_DIA[situacaoDoDia(dia)]);
/** Valor do dia; riscado quando o dia foi cancelado e não precisa ser pago */
const valorDoDia = dia => `<span class="v num ${diaCancelado(dia) && !diaPago(dia) ? 'strike' : ''}">${emReais(dia.valor)}</span>`;
const funcaoDoDia = dia => dia.funcao || obter('workers', dia.workerId)?.funcao || 'Diarista';
/** "quarta, 9 de dezembro" (o ano só aparece quando não é o ano atual) */
const dataCurta = data => (data.slice(0, 4) === hoje().slice(0, 4) ? dataPorExtenso(data).replace(/ de \d{4}$/, '') : dataPorExtenso(data));

/**
 * Linha de um dia de trabalho: quem, o que faz, quando e quanto. Usada aqui, na agenda e no início.
 * comData: mostra quando é ("hoje", "amanhã", "em 3 dias"…); pagamento: mostra o dia em que foi pago.
 */
export function linhaDoDiaDeTrabalho(dia, { comData = true, pagamento = false } = {}) {
  const quando = comData && (pagamento ? `trabalhou ${formatarDiaMes(dia.data)}` : diaRelativo(dia.data));
  const horario = dia.hora && (quando ? `${quando} às ${dia.hora}` : `às ${dia.hora}`);
  const detalhes = [funcaoDoDia(dia), dia.descricao, horario || quando, pagamento && diaPago(dia) && `pago ${formatarDiaMes(dia.pagoEm)}`];
  return `<button class="row-item trabalho" data-acao="trabalho-abrir" data-id="${dia.id}">${bolinha(dia.workerId)}
    <span class="main"><span class="t">${escaparHtml(nomeDaPessoa(dia.workerId))}</span><span class="s">${escaparHtml(detalhes.filter(Boolean).join(' · '))}</span></span>
    <span class="end">${valorDoDia(dia)}${etiquetaDoDia(dia)}</span></button>`;
}

/** Linha com o botão "Paguei" embaixo, para quem trabalha hoje ou já trabalhou e não recebeu */
function linhaParaPagar(dia) {
  return `<div class="row-item pendente-item trabalho"><button class="pendente-main" data-acao="trabalho-abrir" data-id="${dia.id}">${bolinha(dia.workerId)}
    <span class="main"><span class="t">${escaparHtml(nomeDaPessoa(dia.workerId))}</span><span class="s">${escaparHtml([funcaoDoDia(dia), dia.descricao, diaRelativo(dia.data) + (dia.hora ? ` às ${dia.hora}` : '')].filter(Boolean).join(' · '))}</span></span>
    <span class="end">${valorDoDia(dia)}</span></button>
    <div class="pendente-acoes com-bolinha">${etiquetaDoDia(dia)}${diaAPagar(dia) ? `<button class="btn pagar" data-acao="trabalho-pagar" data-id="${dia.id}">${icone('ok', 17)} Paguei</button>` : ''}</div></div>`;
}

function linhaDaPessoa(pessoa) {
  const devendo = somar(diasAPagarDaPessoa(pessoa.id), dia => dia.valor);
  const marcados = diasDaPessoa(pessoa.id).filter(dia => dia.data > hoje()).length;
  const situacao = devendo ? etiqueta(`${emReais(devendo)} a pagar`, 'amber') : marcados ? etiqueta(quantidade(marcados, 'dia marcado', 'dias marcados')) : '';
  return `<button class="row-item" data-acao="pessoa-abrir" data-id="${pessoa.id}">${bolinha(pessoa.id)}
    <span class="main"><span class="t">${escaparHtml(pessoa.nome)}</span><span class="s">${escaparHtml(pessoa.funcao || 'Diarista')} · ${emReais(pessoa.diaria)} por dia</span></span>
    ${situacao ? `<span class="end">${situacao}</span>` : ''}<span class="dim">${icone('direita', 18)}</span></button>`;
}

/** Próximos dias separados em Amanhã, Próximos 7 dias e Mais adiante */
function listaDosProximos(dias) {
  const porGrupo = new Map(GRUPOS.map(([grupo]) => [grupo, []]));
  for (const dia of dias) porGrupo.get(grupoDaData(dia.data))?.push(dia);
  return GRUPOS.filter(([grupo]) => porGrupo.get(grupo).length)
    .map(([grupo, rotulo]) => `<div class="day-head grupo-${grupo}">${rotulo} <span>${quantidade(porGrupo.get(grupo).length, 'diária', 'diárias')}</span></div>${porGrupo.get(grupo).map(dia => linhaDoDiaDeTrabalho(dia)).join('')}`).join('');
}

/** Primeira vez: explica em uma frase e oferece o botão grande */
const telaDeBoasVindas = () => `<div class="top"><h1 class="grow">Gerenciar Diárias</h1></div>
  <div class="card boas-vindas">
    <span class="boas-vindas-ico">${icone('pessoas', 34)}</span>
    <h3>Quem trabalha para você por dia</h3>
    <p class="muted">Marque os dias do pedreiro, do ajudante, da diarista… O app mostra quem vem em cada dia, quanto pagar e o que ainda falta pagar.</p>
    <button class="btn primary block grande" data-acao="trabalho-novo">${icone('adicionar', 22)} Marcar a primeira diária</button>
  </div>
  <ol class="passos-simples">
    <li><b>1</b><span>Escreva o nome e o que a pessoa faz</span></li>
    <li><b>2</b><span>Diga quanto ela ganha por dia</span></li>
    <li><b>3</b><span>Toque nos dias em que ela vai trabalhar</span></li>
  </ol>`;

export function renderizar() {
  const pessoas = listarPessoas();
  if (!pessoas.length && !listar('workdays').length) return telaDeBoasVindas();
  const resumo = resumoDosDiaristas(), dataHoje = hoje();
  return `<div class="top"><h1 class="grow">Gerenciar Diárias</h1>${botaoDosValores()}</div>
  <p class="muted mb">Quem trabalha para você por dia, quando vem e quanto pagar.</p>
  <button class="btn primary block grande" data-acao="trabalho-novo">${icone('adicionar', 22)} Marcar diária</button>

  <div class="grid2 mt">
    <div class="card stat"><div class="label">Falta pagar</div><div class="val num ${resumo.faltaPagar ? 'warn' : ''}">${emReais(resumo.faltaPagar)}</div>
      <div class="foot">${resumo.diasFaltaPagar ? quantidade(resumo.diasFaltaPagar, 'dia já trabalhado', 'dias já trabalhados') : 'Tudo pago até hoje'}</div></div>
    <div class="card stat"><div class="label">Pago este mês</div><div class="val num">${emReais(resumo.pagoNoMes)}</div>
      <div class="foot">${quantidade(resumo.diasPagosNoMes, 'diária', 'diárias')}</div></div>
  </div>
  <button class="btn block mt" data-acao="diaristas-planilha">${icone('planilha', 18)} Planilha do mês</button>

  <h2>Hoje, ${formatarDiaMes(dataHoje)} <span class="dim">${quantidade(resumo.deHoje.length, 'pessoa', 'pessoas')}</span></h2>
  <div class="list">${resumo.deHoje.length ? resumo.deHoje.map(linhaParaPagar).join('') : vazio('Ninguém marcado para hoje.')}</div>

  ${resumo.atrasados.length ? `<h2>Já trabalharam e falta pagar <span class="num warn">${emReais(somar(resumo.atrasados, dia => dia.valor))}</span></h2>
  <div class="list">${resumo.atrasados.map(linhaParaPagar).join('')}</div>` : ''}

  <h2>Próximos dias ${resumo.aPagarDepois ? `<span class="num dim">${emReais(resumo.aPagarDepois)}</span>` : ''}</h2>
  <div class="list">${resumo.proximos.length ? listaDosProximos(resumo.proximos) : vazio('Nenhum dia marcado depois de hoje.')}</div>

  <h2>Pessoas <button class="btn sm" data-acao="pessoa-nova">${icone('adicionar', 15)} Pessoa</button></h2>
  <div class="list">${pessoas.length ? pessoas.map(linhaDaPessoa).join('') : vazio('Nenhuma pessoa cadastrada.')}</div>

  ${resumo.pagosRecentes.length ? `<h2>Últimos pagamentos</h2>
  <div class="list">${resumo.pagosRecentes.map(dia => linhaDoDiaDeTrabalho(dia, { pagamento: true })).join('')}</div>` : ''}`;
}

// ---------- Pagar ----------
/** Marca os dias como pagos hoje: o valor sai do saldo disponível */
async function pagarDias(dias) {
  const total = somar(dias, dia => dia.valor), agora = new Date().toISOString(), dataHoje = hoje();
  await salvar(dias.map(dia => ({ tabela: 'workdays', gravar: { ...dia, status: 'pago', pagoEm: dataHoje, updatedAt: agora } })),
    `Diária paga a ${nomeDaPessoa(dias[0].workerId)}: ${quantidade(dias.length, 'dia', 'dias')} (${dias.map(dia => formatarDiaMes(dia.data)).join(', ')}), ${emReais(total)}`);
  avisar(`Pagamento de ${emReais(total)} anotado`);
}

// ---------- Campos que se repetem nos formulários ----------
/** Campo "O que faz?" com as funções mais comuns para tocar */
const campoDaFuncao = valor => `<div class="field"><span>O que a pessoa faz?</span>
  <input name="funcao" value="${escaparHtml(valor || '')}" placeholder="Ex.: Pedreiro" autocapitalize="sentences">
  <div class="chips wrap mt-xs" data-funcoes>${FUNCOES_COMUNS.map(funcao => `<button type="button" class="chip ${funcao === valor ? 'on' : ''}" data-funcao="${funcao}">${funcao}</button>`).join('')}</div></div>`;

/** Liga os botões de função ao campo (tocar preenche; digitar marca o botão igual, se houver) */
function ligarFuncoes(corpo) {
  const campoFuncao = corpo.querySelector('[name=funcao]');
  const marcar = () => corpo.querySelectorAll('[data-funcao]').forEach(botao => botao.classList.toggle('on', botao.dataset.funcao.toLowerCase() === campoFuncao.value.trim().toLowerCase()));
  corpo.addEventListener('click', ev => {
    const botao = ev.target.closest('[data-funcao]');
    if (!botao) return;
    campoFuncao.value = botao.dataset.funcao;
    marcar();
  });
  campoFuncao.addEventListener('input', marcar);
  return marcar;
}

// ---------- Campos do trabalho (os mesmos da diária própria) ----------
/** Valor da diária, com a diária padrão da pessoa ao lado e a opção de passar a usar este valor como padrão */
const rotuloDoValor = pessoa => `Quanto ela ganha por dia${pessoa ? ` <em class="dim">(padrão de ${escaparHtml(pessoa.nome)}: ${emReais(pessoa.diaria)})</em>` : ''}`;
const textoDoPadrao = pessoa => `Usar este valor como diária padrão${pessoa ? ` de ${escaparHtml(pessoa.nome)}` : ''}`;
const campoDoValor = (valor, pessoa) => `<div id="trabalho-valor">${campoDinheiro('valor', rotuloDoValor(pessoa), valor)}</div>
  <label class="check" id="trabalho-padrao" ${pessoa ? '' : 'hidden'}><input type="checkbox" name="padrao"> <span>${textoDoPadrao(pessoa)}</span></label>`;

/** Algum detalhe opcional preenchido? Então "Mais detalhes" já vem aberto */
const temDetalhes = valores => !!(valores.descricao || valores.hora || valores.local || extrasDoDia(valores).length || valores.obs || valores.previsto || andamentoDoDia(valores) !== 'confirmado');

/**
 * O que vem depois do valor e dos dias: "Já paguei", os detalhes opcionais guardados em "Mais detalhes" (para o
 * formulário ficar curto para quem só quer marcar o dia) e o total. Os detalhes são os mesmos da diária própria:
 * descrição, horário, local, valores extras com o motivo, status, previsão de pagamento e observações.
 */
const camposDoTrabalho = (valores, textoDoPago) => `
  ${caixaDeMarcacao('pago', textoDoPago, diaPago(valores))}
  <details class="mais-detalhes" ${temDetalhes(valores) ? 'open' : ''}>
    <summary>Mais detalhes <em>(opcional)</em><small>Descrição, horário, local, valores extras, status e previsão de pagamento</small></summary>
    ${campoTexto('descricao', 'Descrição', valores.descricao || '', 'text', 'placeholder="Ex.: Reforma do banheiro, faxina da casa"')}
    <div class="row">${campoTexto('hora', 'Horário', valores.hora || '', 'time')}${campoTexto('local', 'Local', valores.local || '', 'text', 'placeholder="Endereço ou obra"')}</div>
    ${campoDeExtras(extrasDoDia(valores), 'trabalho-extras', 'Motivo (ex.: hora extra)')}
    ${opcoesSegmentadas('andamento', Object.entries(ANDAMENTO_DO_DIA), andamentoDoDia(valores), 'Status')}
    <div id="trabalho-previsto" ${diaPago(valores) ? 'hidden' : ''}>${campoTexto('previsto', 'Previsão de pagamento', valores.previsto || '', 'date')}
      <p class="dim small mb">O dia em que você pretende pagar. Se ele passar e você não pagar, a diária aparece como atrasada.</p></div>
    ${campoAreaDeTexto('obs', 'Observações', valores.obs || '')}
  </details>
  <div class="total-line"><span id="trabalho-resumo"></span><strong id="trabalho-total" class="num"></strong></div>`;

/** Liga extras, total e "já paguei" (que esconde a previsão de pagamento). resumo(valorPorDia): texto ao lado do total. */
function ligarCamposDoTrabalho(form, resumo) {
  const campos = form.elements;
  const atualizarTotal = () => {
    const porDia = (lerDinheiro(campos.valor.value) || 0) + somaDosExtrasDigitados(form);
    const { texto, total } = resumo(porDia);
    form.querySelector('#trabalho-resumo').textContent = texto;
    form.querySelector('#trabalho-total').textContent = emReais(total);
  };
  ligarExtras(form, atualizarTotal);
  form.addEventListener('input', atualizarTotal);
  campos.pago.addEventListener('change', () => { form.querySelector('#trabalho-previsto').hidden = campos.pago.checked; });
  atualizarTotal();
  return atualizarTotal;
}

/** Lê os campos do trabalho: { diaria, extras, valor (total do dia), descricao, hora, local, obs, andamento, pago, previsto } ou { erro } */
function lerCamposDoTrabalho(form) {
  const campos = form.elements;
  const diaria = lerDinheiro(campos.valor.value);
  if (isNaN(diaria) || diaria <= 0) return { erro: 'Diga quanto a pessoa ganha por dia' };
  const { extras, erro } = lerExtras(form);
  if (erro) return { erro };
  const valor = diaria + somar(extras, extra => extra.valor);
  if (valor <= 0) return { erro: 'O total do dia precisa ser maior que zero' };
  const pago = campos.pago.checked;
  return {
    diaria, extras, valor, pago, descricao: campos.descricao.value.trim(), hora: campos.hora.value || '', local: campos.local.value.trim(),
    obs: campos.obs.value.trim(), andamento: campos.andamento.value || 'confirmado', previsto: pago ? '' : campos.previsto.value || '',
  };
}

/** Grava os campos lidos num dia de trabalho (a previsão só fica enquanto o dia não está pago) */
function comCamposDoTrabalho(registro, lidos) {
  const { pago, previsto, ...campos } = lidos;
  const resultado = { ...registro, ...campos };
  if (previsto) resultado.previsto = previsto; else delete resultado.previsto;
  return resultado;
}

/** "R$ 100,00 por dia (diária R$ 80,00 + extras R$ 20,00)" para o registro de alterações */
const valorParaORegistro = lidos => `${emReais(lidos.valor)} por dia${lidos.extras.length ? ` (diária ${emReais(lidos.diaria)} + ${lidos.extras.map(extra => `${extra.desc} ${emReais(extra.valor)}`).join(', ')})` : ''}`;

// ---------- Marcar diária ----------
/**
 * Formulário para marcar os dias de trabalho de uma pessoa: quem, o que faz, quanto ganha por dia e em quais dias
 * (vários de uma vez, tocando no calendário). Descrição, horário, local, extras, status, previsão de pagamento e
 * observações ficam em "Mais detalhes". Quem já trabalhou antes é escolhido com um toque.
 */
export function abrirFormularioDeTrabalho({ data, workerId } = {}) {
  const pessoas = listarPessoas(), escolhida = workerId ? obter('workers', workerId) : null;
  const dataInicial = data || hoje();
  const conteudo = `<form autocomplete="off" class="form-simples">
    ${pessoas.length ? `<div class="field"><span>Quem vai trabalhar?</span><div class="chips wrap" data-pessoas>
      ${pessoas.map(pessoa => `<button type="button" class="chip chip-pessoa ${pessoa.id === escolhida?.id ? 'on' : ''}" data-pessoa="${pessoa.id}"><i class="dot" style="background:${corDaPessoa(pessoa.id)}"></i>${escaparHtml(pessoa.nome)}</button>`).join('')}
      <button type="button" class="chip add" data-pessoa="">${icone('adicionar', 15)} Outra pessoa</button></div></div>` : ''}
    ${campoTexto('nome', 'Nome da pessoa', escolhida?.nome || '', 'text', 'required placeholder="Ex.: João" autocapitalize="words"')}
    ${campoDaFuncao(escolhida?.funcao || '')}
    ${campoDoValor(escolhida?.diaria ?? null, escolhida)}
    <div class="field"><span>Em quais dias ela vai trabalhar? <em class="dim">Toque nos dias</em></span><div class="card cal-card escolher-dias" id="trabalho-dias"></div></div>
    ${camposDoTrabalho({ status: 'aPagar' }, 'Já paguei esses dias')}
    <button class="btn primary block grande">${icone('ok', 20)} Salvar</button></form>`;

  abrirFolha({
    titulo: 'Marcar diária', conteudo,
    aoMontar(corpo, fechar) {
      const form = corpo.querySelector('form'), campos = form.elements;
      const selecionados = new Set([dataInicial]);
      let mes = inicioDoMes(dataInicial);
      const pessoaAtual = () => pessoaPeloNome(campos.nome.value);
      const marcarFuncao = ligarFuncoes(corpo);

      const desenharCalendario = () => {
        const primeiro = lerDataIso(mes), ultimoDia = +fimDoMes(mes).slice(8), dataHoje = hoje(), pessoa = pessoaAtual();
        let celulas = INICIAIS_DOS_DIAS.map(inicial => `<span class="wd">${inicial}</span>`).join('');
        for (let i = 0; i < primeiro.getDay(); i++) celulas += '<span></span>';
        for (let dia = 1; dia <= ultimoDia; dia++) {
          const iso = mes.slice(0, 8) + doisDigitos(dia), escolhido = selecionados.has(iso), ocupado = pessoa && jaMarcado(pessoa.id, iso);
          celulas += `<button type="button" class="${escolhido ? 'sel' : ''} ${iso === dataHoje ? 'today' : ''} ${ocupado ? 'ocupado' : ''}" data-dia="${iso}" aria-pressed="${escolhido}" aria-label="${formatarData(iso)}${ocupado ? ', já marcado' : ''}">${dia}${ocupado ? '<span class="dots"><i></i></span>' : ''}</button>`;
        }
        corpo.querySelector('#trabalho-dias').innerHTML = `<div class="pnav"><button type="button" class="icon-btn" data-mes="-1" aria-label="Mês anterior">${icone('esquerda')}</button>
          <b>${MESES[primeiro.getMonth()]} ${primeiro.getFullYear()}</b><button type="button" class="icon-btn" data-mes="1" aria-label="Próximo mês">${icone('direita')}</button></div>
          <div class="cal">${celulas}</div>${pessoa && diasDaPessoa(pessoa.id).some(dia => dia.data.startsWith(mes.slice(0, 7))) ? '<p class="dim small mt-xs"><i class="ponto-ocupado"></i> dias em que essa pessoa já está marcada</p>' : ''}`;
      };
      const atualizarTotal = ligarCamposDoTrabalho(form, porDia => {
        const n = selecionados.size;
        return { texto: n ? `${quantidade(n, 'dia', 'dias')} × ${emReais(porDia)}` : 'Nenhum dia escolhido', total: porDia * n };
      });
      /** Rótulo do valor e a opção "usar como diária padrão" acompanham a pessoa escolhida */
      const atualizarPadrao = () => {
        const pessoa = pessoaAtual();
        corpo.querySelector('#trabalho-valor .field > span').innerHTML = rotuloDoValor(pessoa);
        const padrao = corpo.querySelector('#trabalho-padrao');
        padrao.hidden = !pessoa;
        padrao.querySelector('span').innerHTML = textoDoPadrao(pessoa);
        if (!pessoa) campos.padrao.checked = false;
      };
      const marcarPessoa = () => {
        const pessoa = pessoaAtual();
        corpo.querySelectorAll('[data-pessoa]').forEach(botao => botao.classList.toggle('on', !!pessoa && botao.dataset.pessoa === pessoa.id));
        atualizarPadrao();
      };
      /** Dias em que a pessoa já está marcada saem da escolha (não dá para marcar duas vezes o mesmo dia) */
      const tirarDiasJaMarcados = () => {
        const pessoa = pessoaAtual();
        if (pessoa) for (const data of [...selecionados]) if (jaMarcado(pessoa.id, data)) selecionados.delete(data);
      };
      const preencherComPessoa = pessoa => {
        campos.nome.value = pessoa?.nome || '';
        campos.funcao.value = pessoa?.funcao || '';
        campos.valor.value = pessoa ? paraCampoDeDinheiro(pessoa.diaria) : '';
        tirarDiasJaMarcados(); marcarFuncao(); marcarPessoa(); atualizarTotal(); desenharCalendario();
        if (!pessoa) campos.nome.focus();
      };

      corpo.addEventListener('click', ev => {
        const pessoa = ev.target.closest('[data-pessoa]'), mudarMes = ev.target.closest('[data-mes]'), dia = ev.target.closest('[data-dia]');
        if (pessoa) preencherComPessoa(pessoa.dataset.pessoa ? obter('workers', pessoa.dataset.pessoa) : null);
        if (mudarMes) { mes = somarMeses(mes, Number(mudarMes.dataset.mes)); desenharCalendario(); }
        if (dia) {
          if (selecionados.has(dia.dataset.dia)) selecionados.delete(dia.dataset.dia); else selecionados.add(dia.dataset.dia);
          desenharCalendario(); atualizarTotal();
        }
      });
      // Digitou o nome de alguém que já trabalhou: completa o que faz e quanto ganha
      campos.nome.addEventListener('input', () => {
        const pessoa = pessoaAtual();
        if (pessoa) {
          if (!campos.funcao.value.trim()) { campos.funcao.value = pessoa.funcao || ''; marcarFuncao(); }
          if (!campos.valor.value.trim()) campos.valor.value = paraCampoDeDinheiro(pessoa.diaria);
        }
        tirarDiasJaMarcados(); marcarPessoa(); atualizarTotal(); desenharCalendario();
      });
      tirarDiasJaMarcados();
      marcarPessoa();
      desenharCalendario();
      atualizarTotal();

      form.onsubmit = async ev => {
        ev.preventDefault();
        const nome = campos.nome.value.trim().replace(/\s+/g, ' '), funcao = campos.funcao.value.trim();
        if (!nome) return avisar('Escreva o nome da pessoa');
        const lidos = lerCamposDoTrabalho(form);
        if (lidos.erro) return avisar(lidos.erro);
        if (!selecionados.size) return avisar('Toque em pelo menos um dia no calendário');
        const agora = new Date().toISOString(), operacoes = [];
        let pessoa = pessoaPeloNome(nome), mudouOPadrao = '';
        if (!pessoa) {
          pessoa = { id: gerarId(), nome, funcao, diaria: lidos.diaria, createdAt: agora };
          operacoes.push({ tabela: 'workers', gravar: pessoa });
        } else {
          // A função usada agora fica na pessoa (para vir preenchida da próxima vez); a diária só muda se o usuário pediu
          const usarComoPadrao = campos.padrao.checked && lidos.diaria !== pessoa.diaria;
          if (usarComoPadrao) mudouOPadrao = `; diária padrão de ${pessoa.nome} alterada de ${emReais(pessoa.diaria)} para ${emReais(lidos.diaria)}`;
          if ((funcao && funcao !== pessoa.funcao) || usarComoPadrao) operacoes.push({ tabela: 'workers', gravar: { ...pessoa, funcao: funcao || pessoa.funcao, diaria: usarComoPadrao ? lidos.diaria : pessoa.diaria } });
        }
        const datas = [...selecionados].sort(), novas = datas.filter(dataDoDia => !jaMarcado(pessoa.id, dataDoDia));
        if (!novas.length) return avisar(`${pessoa.nome} já está marcado nesses dias`);
        const dataHoje = hoje();
        for (const dataDoDia of novas) {
          const dia = { id: gerarId(), workerId: pessoa.id, data: dataDoDia, funcao: funcao || pessoa.funcao || '', status: lidos.pago ? 'pago' : 'aPagar', ...(lidos.pago ? { pagoEm: dataHoje } : {}), createdAt: agora };
          operacoes.push({ tabela: 'workdays', gravar: comCamposDoTrabalho(dia, lidos) });
        }
        await salvar(operacoes, `Diária marcada: ${pessoa.nome}${funcao ? ` (${funcao})` : ''}${lidos.descricao ? `, ${lidos.descricao}` : ''}, ${quantidade(novas.length, 'dia', 'dias')} (${novas.map(formatarDiaMes).join(', ')}), ${valorParaORegistro(lidos)}`
          + `${lidos.andamento !== 'confirmado' ? `, ${ANDAMENTO_DO_DIA[lidos.andamento].toLowerCase()}` : ''}${lidos.pago ? ', já pago' : ''}${lidos.previsto ? `, pagamento previsto para ${formatarData(lidos.previsto)}` : ''}${mudouOPadrao}`);
        await fechar();
        const repetidas = datas.length - novas.length;
        avisar((novas.length === 1 ? `Diária de ${pessoa.nome} marcada` : `${novas.length} diárias de ${pessoa.nome} marcadas`) + (repetidas ? `. ${quantidade(repetidas, 'dia já estava marcado', 'dias já estavam marcados')}` : ''));
      };
    },
  });
}

// ---------- Um dia de trabalho ----------
/** Situação do pagamento, por extenso, para a folha do dia */
function textoDoPagamento(dia) {
  const previsto = dia.previsto ? ` · previsto para ${formatarData(dia.previsto)}` : '';
  switch (situacaoDoDia(dia)) {
    case 'pago': return `<span class="pos">Pago em ${formatarData(dia.pagoEm)}</span>`;
    case 'cancelado': return '<span class="muted">Cancelada: nada a pagar</span>';
    case 'atrasado': return `<span class="neg">Atrasado${previsto}</span>`;
    case 'agendado': return `Agendado${previsto}`;
    default: return `<span class="warn">A pagar${previsto}</span>`;
  }
}

export function abrirDiaDeTrabalho(id) {
  const dia = obter('workdays', id);
  if (!dia) return;
  const pessoa = obter('workers', dia.workerId), nome = nomeDaPessoa(dia.workerId), extras = extrasDoDia(dia);
  const conteudo = `<div class="pessoa-topo">${bolinha(dia.workerId, 'grande')}<div><div class="pessoa-nome">${escaparHtml(nome)}</div><div class="muted">${escaparHtml(funcaoDoDia(dia))}</div></div></div>
    <div class="card mt">
      ${dia.descricao ? linhaDeValor('Descrição', `<span class="texto-longo">${escaparHtml(dia.descricao)}</span>`) : ''}
      ${linhaDeValor('Dia de trabalho', `<span class="dia-extenso">${dataPorExtenso(dia.data)}${dia.hora ? `, às ${dia.hora}` : ''}</span>`)}
      ${dia.local ? linhaDeValor('Local', `<span class="texto-longo">${escaparHtml(dia.local)}</span>`) : ''}
      ${linhaDeValor('Status', ANDAMENTO_DO_DIA[andamentoDoDia(dia)])}
      ${linhaDeValor('Valor da diária', emReais(diariaDoDia(dia)))}
      ${extras.map(extra => linhaDeValor(escaparHtml(extra.desc), '+ ' + emReais(extra.valor))).join('')}
      ${extras.length ? linhaDeValor('<b>Total do dia</b>', `<b class="${diaCancelado(dia) && !diaPago(dia) ? 'strike' : ''}">${emReais(dia.valor)}</b>`) : ''}
      ${linhaDeValor('Pagamento', textoDoPagamento(dia))}
    </div>
    ${dia.obs ? `<div class="card mt"><div class="label">Observações</div><p class="pre mt-xs">${escaparHtml(dia.obs)}</p></div>` : ''}
    ${diaPago(dia) ? '<button class="btn block mt" data-dia-acao="desfazer">Desfazer o pagamento</button>' : diaAPagar(dia) ? `<button class="btn pagar block grande mt" data-dia-acao="pagar">${icone('ok', 20)} Paguei ${emReais(dia.valor)}</button>` : ''}
    <div class="row mt"><button class="btn" data-dia-acao="editar">${icone('editar', 16)} Mudar</button><button class="btn danger" data-dia-acao="excluir">${icone('lixeira', 16)} Apagar dia</button></div>
    ${pessoa && !pessoa.excluido ? `<button class="btn ghost block mt" data-dia-acao="pessoa">Ver todos os dias de ${escaparHtml(nome)}</button>` : ''}`;
  abrirFolha({
    titulo: 'Diária', conteudo,
    aoMontar(corpo, fechar) {
      corpo.addEventListener('click', async ev => {
        const acao = ev.target.closest('[data-dia-acao]')?.dataset.diaAcao;
        if (!acao) return;
        if (acao === 'pagar') { await pagarDias([dia]); await fechar(); }
        if (acao === 'desfazer') {
          const { pagoEm, ...semPagamento } = dia;
          await salvar([{ tabela: 'workdays', gravar: { ...semPagamento, status: 'aPagar', updatedAt: new Date().toISOString() } }], `Pagamento desfeito: diária de ${nome} em ${formatarData(dia.data)} (${emReais(dia.valor)})`);
          await fechar();
          avisar('Pagamento desfeito: a diária voltou para "a pagar"');
        }
        if (acao === 'editar') { await fechar(); abrirEdicaoDoDia(dia); }
        if (acao === 'excluir') {
          if (!(await confirmar(`Apagar a diária de ${nome} em ${formatarData(dia.data)}?${diaPago(dia) ? ' O pagamento dela também sai das suas despesas.' : ''}`, { botao: 'Apagar', perigo: true }))) return;
          await salvar([{ tabela: 'workdays', excluir: dia.id }], `Diária apagada: ${nome} em ${formatarData(dia.data)} (${emReais(dia.valor)}${diaPago(dia) ? ', estava paga' : ''})`);
          await fechar();
          avisar('Diária apagada');
        }
        if (acao === 'pessoa') { await fechar(); abrirPessoa(dia.workerId); }
      });
    },
  });
}

/** Mudar um dia já marcado: tudo o que foi informado ao marcar (função, descrição, dia, horário, local, valores, status, pagamento) */
function abrirEdicaoDoDia(dia) {
  const nome = nomeDaPessoa(dia.workerId), pessoa = obter('workers', dia.workerId), pessoaAtiva = pessoa && !pessoa.excluido ? pessoa : null;
  const comoEstava = { ...dia, extras: extrasDoDia(dia) };
  const conteudo = `<form autocomplete="off" class="form-simples">
    <div class="pessoa-topo mb">${bolinha(dia.workerId)}<div class="pessoa-nome pequeno">${escaparHtml(nome)}</div></div>
    ${campoDaFuncao(dia.funcao)}
    ${campoTexto('data', 'Dia de trabalho', dia.data, 'date', 'required')}
    ${campoDoValor(diariaDoDia(dia), pessoaAtiva)}
    ${camposDoTrabalho(comoEstava, 'Já paguei')}
    <button class="btn primary block grande">${icone('ok', 20)} Salvar</button></form>`;
  abrirFolha({
    titulo: 'Mudar diária', conteudo,
    aoMontar(corpo, fechar) {
      const form = corpo.querySelector('form'), campos = form.elements;
      ligarFuncoes(corpo);
      ligarCamposDoTrabalho(form, porDia => ({ texto: 'Total do dia (diária + extras)', total: porDia }));
      form.onsubmit = async ev => {
        ev.preventDefault();
        const data = campos.data.value;
        if (!data) return avisar('Escolha o dia de trabalho');
        const lidos = lerCamposDoTrabalho(form);
        if (lidos.erro) return avisar(lidos.erro);
        if (jaMarcado(dia.workerId, data, dia.id)) return avisar(`${nome} já está marcado em ${formatarData(data)}`);
        const { pagoEm, ...semPagamento } = dia;
        const registro = comCamposDoTrabalho({ ...semPagamento, funcao: campos.funcao.value.trim(), data, status: lidos.pago ? 'pago' : 'aPagar', ...(lidos.pago ? { pagoEm: pagoEm || hoje() } : {}), updatedAt: new Date().toISOString() }, lidos);
        const mudou = campo => (dia[campo] || '') !== (registro[campo] || '');
        const mudancas = [
          dia.data !== data && `dia de ${formatarData(dia.data)} para ${formatarData(data)}`,
          dia.valor !== registro.valor && `valor de ${emReais(dia.valor)} para ${emReais(registro.valor)}`,
          dia.valor === registro.valor && JSON.stringify(comoEstava.extras) !== JSON.stringify(registro.extras) && `extras: ${registro.extras.map(extra => `${extra.desc} ${emReais(extra.valor)}`).join(', ') || 'sem extras'}`,
          diaPago(dia) !== lidos.pago && (lidos.pago ? 'marcada como paga' : 'voltou para a pagar'),
          mudou('funcao') && `função: ${registro.funcao || 'sem função'}`,
          andamentoDoDia(dia) !== registro.andamento && `status: ${ANDAMENTO_DO_DIA[registro.andamento].toLowerCase()}`,
          mudou('descricao') && `descrição: ${registro.descricao || 'sem descrição'}`,
          mudou('hora') && `horário: ${registro.hora || 'sem horário'}`,
          mudou('local') && `local: ${registro.local || 'sem local'}`,
          mudou('previsto') && (registro.previsto ? `pagamento previsto para ${formatarData(registro.previsto)}` : 'sem previsão de pagamento'),
          mudou('obs') && 'observações',
        ].filter(Boolean);
        const operacoes = [{ tabela: 'workdays', gravar: registro }];
        if (pessoaAtiva && campos.padrao.checked && lidos.diaria !== pessoaAtiva.diaria) {
          operacoes.push({ tabela: 'workers', gravar: { ...pessoaAtiva, diaria: lidos.diaria } });
          mudancas.push(`diária padrão de ${pessoaAtiva.nome} alterada de ${emReais(pessoaAtiva.diaria)} para ${emReais(lidos.diaria)}`);
        }
        await salvar(operacoes, `Diária de ${nome} alterada${mudancas.length ? ': ' + mudancas.join(', ') : ''}`);
        await fechar();
        avisar('Diária atualizada');
      };
    },
  });
}

// ---------- Planilha do mês ----------
/**
 * Planilha do mês: quanto deu, quanto já foi pago e quanto falta, por pessoa, e os botões para baixar o arquivo
 * ou enviar (WhatsApp, e-mail…). Palavras simples: quem usa pode não ter costume com planilhas.
 */
function abrirPlanilhaDoMes(referencia = hoje()) {
  let mes = inicioDoMes(referencia);
  const htmlDoMes = () => {
    const resumo = resumoDoMesDosDiaristas(mes);
    const cartao = (rotulo, valor, rodape, classe = '') => `<div class="card stat"><div class="label">${rotulo}</div><div class="val num ${classe}">${emReais(valor)}</div><div class="foot">${rodape}</div></div>`;
    const linhaDaPessoaNoMes = pessoa => `<div class="row-item static">${bolinha(pessoa.workerId)}
      <span class="main"><span class="t">${escaparHtml(pessoa.nome)}</span><span class="s">${quantidade(pessoa.dias, 'dia', 'dias')} · ${quantidade(pessoa.pagos, 'pago', 'pagos')}</span></span>
      <span class="end"><span class="v num">${emReais(pessoa.total)}</span>${pessoa.faltaPagar ? etiqueta(`Falta ${emReais(pessoa.faltaPagar)}`, 'amber') : pessoa.pagos && pessoa.pago === pessoa.total ? etiqueta('Tudo pago', 'green') : ''}</span></div>`;
    return `<div class="pnav"><button type="button" class="icon-btn" data-planilha-mes="-1" aria-label="Mês anterior">${icone('esquerda')}</button>
        <b>${escaparHtml(resumo.periodo.rotulo)}</b><button type="button" class="icon-btn" data-planilha-mes="1" aria-label="Próximo mês">${icone('direita')}</button></div>
      <p class="muted mb">Um arquivo com todos os dias de trabalho do mês: quem trabalhou, quanto foi, se o trabalho já foi feito e se você já pagou. Abre no Excel e no Google Planilhas.</p>
      <div class="grid2">
        ${cartao('Total do mês', resumo.total, quantidade(resumo.marcados, 'dia de trabalho', 'dias de trabalho'))}
        ${cartao('Já pago', resumo.pago, quantidade(resumo.pagos, 'dia pago', 'dias pagos'), 'pos')}
        ${cartao('Falta pagar', resumo.faltaPagar, 'Trabalho já feito', resumo.faltaPagar ? 'warn' : '')}
        ${cartao('Ainda vai pagar', resumo.aPagarDepois, 'Dias agendados')}
      </div>
      <button class="btn primary block grande mt" data-planilha="baixar">${icone('baixar', 20)} Baixar planilha</button>
      <button class="btn block mt" data-planilha="compartilhar">${icone('planilha', 18)} Enviar pelo WhatsApp, e-mail…</button>
      <p class="dim small center mt-xs">“Baixar” guarda o arquivo na pasta Downloads.</p>
      <h2>Por pessoa</h2>
      <div class="list">${resumo.porPessoa.length ? resumo.porPessoa.map(linhaDaPessoaNoMes).join('') : vazio('Nenhum dia de trabalho neste mês.')}</div>`;
  };
  abrirFolha({
    titulo: 'Planilha do mês', conteudo: `<div data-planilha-corpo>${htmlDoMes()}</div>`,
    aoMontar(corpo) {
      corpo.addEventListener('click', async ev => {
        const mudarMes = ev.target.closest('[data-planilha-mes]'), acao = ev.target.closest('[data-planilha]')?.dataset.planilha;
        if (mudarMes) { mes = somarMeses(mes, Number(mudarMes.dataset.planilhaMes)); corpo.querySelector('[data-planilha-corpo]').innerHTML = htmlDoMes(); }
        if (!acao) return;
        const { nome, conteudo } = planilhaDosDiaristas(mes);
        const resultado = await entregarArquivo({ nome, conteudo, tipo: 'text/csv', compartilhar: acao === 'compartilhar', titulo: 'Planilha dos diaristas' });
        if (resultado.local !== undefined) avisar(resultado.local ? `Planilha salva em ${resultado.local}` : 'Não foi possível salvar a planilha');
      });
    },
  });
}

// ---------- Uma pessoa ----------
function abrirPessoa(id) {
  const pessoa = obter('workers', id);
  if (!pessoa) return;
  const dias = diasDaPessoa(id), devendo = diasAPagarDaPessoa(id), totalDevendo = somar(devendo, dia => dia.valor);
  // Primeiro os próximos (do mais perto ao mais longe), depois os que já passaram (do mais recente)
  const dataHoje = hoje(), ordem = [...dias.filter(dia => dia.data >= dataHoje), ...dias.filter(dia => dia.data < dataHoje).reverse()];
  const conteudo = `<div class="pessoa-topo">${bolinha(id, 'grande')}<div><div class="pessoa-nome">${escaparHtml(pessoa.nome)}</div><div class="muted">${escaparHtml(pessoa.funcao || 'Diarista')} · ${emReais(pessoa.diaria)} por dia</div></div></div>
    ${devendo.length ? `<button class="btn pagar block grande mt" data-pessoa-acao="pagar-tudo">${icone('ok', 20)} Paguei tudo: ${emReais(totalDevendo)}</button>
      <p class="dim small center mt-xs">${quantidade(devendo.length, 'dia já trabalhado', 'dias já trabalhados')} sem pagamento</p>` : ''}
    <button class="btn primary block mt" data-pessoa-acao="marcar">${icone('adicionar', 18)} Marcar dias para ${escaparHtml(pessoa.nome)}</button>
    <h2>Dias de trabalho <span class="dim">${dias.length}</span></h2>
    <div class="list">${ordem.length ? ordem.slice(0, DIAS_NA_FOLHA_DA_PESSOA).map(dia => `<button class="row-item" data-pessoa-acao="dia" data-id="${dia.id}">
      <span class="main"><span class="t">${dataCurta(dia.data)}${dia.hora ? ` às ${dia.hora}` : ''}</span><span class="s">${escaparHtml([funcaoDoDia(dia), dia.descricao].filter(Boolean).join(' · '))}${diaPago(dia) ? ` · pago ${formatarDiaMes(dia.pagoEm)}` : ''}</span></span>
      <span class="end">${valorDoDia(dia)}${etiquetaDoDia(dia)}</span></button>`).join('') : vazio('Nenhum dia marcado.')}</div>
    ${ordem.length > DIAS_NA_FOLHA_DA_PESSOA ? `<p class="dim small center mt-xs">Mostrando ${DIAS_NA_FOLHA_DA_PESSOA} de ${dias.length} dias</p>` : ''}
    <div class="row mt2"><button class="btn" data-pessoa-acao="editar">${icone('editar', 16)} Mudar dados</button><button class="btn danger" data-pessoa-acao="excluir">${icone('lixeira', 16)} Apagar pessoa</button></div>`;
  abrirFolha({
    titulo: pessoa.nome, conteudo,
    aoMontar(corpo, fechar) {
      corpo.addEventListener('click', async ev => {
        const botao = ev.target.closest('[data-pessoa-acao]'), acao = botao?.dataset.pessoaAcao;
        if (!acao) return;
        if (acao === 'pagar-tudo') { await pagarDias(devendo); await fechar(); }
        if (acao === 'marcar') { await fechar(); abrirFormularioDeTrabalho({ workerId: id }); }
        if (acao === 'dia') { await fechar(); abrirDiaDeTrabalho(botao.dataset.id); }
        if (acao === 'editar') { await fechar(); abrirFormularioDePessoa(pessoa); }
        if (acao === 'excluir') {
          const naoPagos = dias.filter(dia => !diaPago(dia)), pagos = dias.length - naoPagos.length;
          const detalhes = [naoPagos.length && `${quantidade(naoPagos.length, 'dia que ainda não foi pago também será apagado', 'dias que ainda não foram pagos também serão apagados')}.`,
            pagos && 'Os pagamentos já feitos continuam nas suas despesas.'].filter(Boolean).join(' ');
          if (!(await confirmar(`Apagar ${pessoa.nome}? ${detalhes}`, { botao: 'Apagar', perigo: true }))) return;
          await salvar([...naoPagos.map(dia => ({ tabela: 'workdays', excluir: dia.id })), pagos ? { tabela: 'workers', gravar: { ...pessoa, excluido: true } } : { tabela: 'workers', excluir: id }],
            `Pessoa apagada: ${pessoa.nome}${naoPagos.length ? ` (com ${quantidade(naoPagos.length, 'dia não pago', 'dias não pagos')})` : ''}`);
          await fechar();
          avisar(`${pessoa.nome} foi apagado`);
        }
      });
    },
  });
}

/** Cadastrar ou mudar os dados de uma pessoa: nome, o que faz e quanto ganha por dia */
function abrirFormularioDePessoa(pessoa) {
  const conteudo = `<form autocomplete="off" class="form-simples">
    ${campoTexto('nome', 'Nome da pessoa', pessoa?.nome || '', 'text', 'required placeholder="Ex.: João" autocapitalize="words" data-foco')}
    ${campoDaFuncao(pessoa?.funcao || '')}
    ${campoDinheiro('diaria', 'Quanto ganha por dia', pessoa?.diaria ?? null)}
    <p class="dim small mb">Esse valor vem preenchido quando você marcar os dias dessa pessoa. Mudar aqui não muda os dias já marcados.</p>
    <button class="btn primary block grande">${icone('ok', 20)} Salvar</button></form>`;
  abrirFolha({
    titulo: pessoa ? 'Mudar dados' : 'Nova pessoa', conteudo,
    aoMontar(corpo, fechar) {
      const form = corpo.querySelector('form'), campos = form.elements;
      ligarFuncoes(corpo);
      form.onsubmit = async ev => {
        ev.preventDefault();
        const nome = campos.nome.value.trim().replace(/\s+/g, ' '), funcao = campos.funcao.value.trim(), diaria = lerDinheiro(campos.diaria.value);
        if (!nome) return avisar('Escreva o nome da pessoa');
        if (pessoaPeloNome(nome, pessoa?.id)) return avisar(`Você já tem uma pessoa chamada ${nome}`);
        if (isNaN(diaria) || diaria <= 0) return avisar('Diga quanto a pessoa ganha por dia');
        const registro = { ...(pessoa || { id: gerarId(), createdAt: new Date().toISOString() }), nome, funcao, diaria };
        await salvar([{ tabela: 'workers', gravar: registro }], pessoa ? `Pessoa alterada: ${pessoa.nome}${pessoa.nome !== nome ? ` agora é ${nome}` : ''} (${funcao || 'sem função'}, ${emReais(diaria)} por dia)` : `Pessoa cadastrada: ${nome} (${funcao || 'sem função'}, ${emReais(diaria)} por dia)`);
        await fechar();
        avisar(pessoa ? 'Dados atualizados' : `${nome} cadastrado`);
      };
    },
  });
}
