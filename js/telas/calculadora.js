// Calculadora Financeira: calculadora com teclado, os números do app para usar nas contas (saldo, a receber,
// futuro, recebido, gasto), o histórico dos cálculos e a consulta dos ganhos e gastos, com filtros.
//
// Onde fica cada coisa:
//  • histórico dos cálculos: no banco (tabela "calculos"), entra no backup; cada "=" com uma operação é guardado;
//  • conta em andamento e filtros: só no aparelho (localStorage), é o "cache da calculadora". Limpar o cache
//    zera isso e não apaga o histórico nem nenhum dado financeiro.
// O teclado atualiza só o visor (sem redesenhar a tela), para responder rápido.
import { listar, obter, salvar } from '../dados/estado.js';
import {
  contaVazia, teclarNaConta, calcularConta, contaTemOperacao, pedacosCompletos, textoDaConta, formatarResultado,
  numeroParaPedaco, inserirValorNaConta, contaDaSoma, MAXIMO_DE_VALORES_NA_SOMA,
  indicadoresDaCalculadora, lancamentosDoPeriodo, SITUACOES_DO_LANCAMENTO,
} from '../financas/index.js';
import { emReais, hoje, periodo, somarDias, inicioDaSemana, dataPorExtenso, paraDataIso, gerarId, escaparHtml, somar, quantidade } from '../utilidades.js';
import {
  registrarAcoes, registrarAcoesDeMudanca, atualizarTela, abrirFolha, confirmar, avisar, icone, vazio, etiquetaDeSituacao,
  seletorDePeriodo, acoesDoPeriodo, botaoDosValores, valoresOcultos, esconderValores, abaVisivel,
} from '../interface/index.js';

const CHAVE_DO_CACHE = 'jiti-calculadora';

/** Teclado: [tecla, classe, nome para leitores de tela] */
const TECLAS = [
  ['C', 'limpar', 'Limpar tudo'], ['⌫', 'apagar', 'Apagar o último'], ['%', 'op', 'Porcentagem'], ['÷', 'op', 'Dividir'],
  ['7'], ['8'], ['9'], ['×', 'op', 'Multiplicar'],
  ['4'], ['5'], ['6'], ['−', 'op', 'Menos'],
  ['1'], ['2'], ['3'], ['+', 'op', 'Mais'],
  ['00'], ['0'], [',', '', 'Vírgula'], ['=', 'igual', 'Igual'],
];
/** Teclado do computador → tecla da calculadora */
const TECLAS_DO_TECLADO = { '+': '+', '-': '−', '*': '×', x: '×', X: '×', '/': '÷', '%': '%', ',': ',', '.': ',', Enter: '=', '=': '=', Backspace: '⌫', Escape: 'C', Delete: 'C' };

const TIPOS_DE_PERIODO = [['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês'], ['ano', 'Ano']];
const QUANDO = [['tudo', 'Tudo'], ['hoje', 'Hoje'], ['7', '7 dias'], ['30', '30 dias']];
const AGRUPAMENTOS = [['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês']];
const LISTAS = [['historico', 'Histórico'], ['lancamentos', 'Movimentações']];
const ITENS_POR_PAGINA = 40, ITENS_A_MAIS = 60;

const filtrosIniciais = () => ({ periodo: 'mes', referencia: hoje(), lista: 'historico', busca: '', quando: 'tudo', agrupar: 'dia', categoria: 'todas', situacao: 'todas' });
let conta = contaVazia();
const filtros = filtrosIniciais();
const itensVisiveis = { historico: ITENS_POR_PAGINA, lancamentos: ITENS_POR_PAGINA };

// ---------- Cache da calculadora (conta em andamento e filtros, só neste aparelho) ----------
const valido = (lista, valor) => lista.some(([chave]) => chave === valor);
function lerCache() {
  let salvo = null;
  try { salvo = JSON.parse(localStorage.getItem(CHAVE_DO_CACHE) || 'null'); } catch { return; }
  if (!salvo || typeof salvo !== 'object') return;
  const pedacos = salvo.conta?.pedacos;
  if (Array.isArray(pedacos) && pedacos.every(pedaco => typeof pedaco === 'string')) {
    conta = { pedacos, aposIgual: !!salvo.conta.aposIgual, anterior: typeof salvo.conta.anterior === 'string' ? salvo.conta.anterior : '' };
  }
  const f = salvo.filtros || {};
  if (valido(TIPOS_DE_PERIODO, f.periodo)) filtros.periodo = f.periodo;
  if (valido(LISTAS, f.lista)) filtros.lista = f.lista;
  if (valido(QUANDO, f.quando)) filtros.quando = f.quando;
  if (valido(AGRUPAMENTOS, f.agrupar)) filtros.agrupar = f.agrupar;
  if (typeof f.busca === 'string') filtros.busca = f.busca.slice(0, 80);
  if (typeof f.categoria === 'string') filtros.categoria = f.categoria;
  if (f.situacao === 'todas' || SITUACOES_DO_LANCAMENTO[f.situacao]) filtros.situacao = f.situacao;
}
function gravarCache() {
  // A data de referência não é guardada: ao abrir de novo, o período volta para hoje
  const { referencia, ...semReferencia } = filtros;
  try { localStorage.setItem(CHAVE_DO_CACHE, JSON.stringify({ conta, filtros: semReferencia })); } catch { /* sem armazenamento: a conta fica só na memória */ }
}
function limparCache() {
  try { localStorage.removeItem(CHAVE_DO_CACHE); } catch { /* nada guardado */ }
  conta = contaVazia();
  Object.assign(filtros, filtrosIniciais());
  itensVisiveis.historico = itensVisiveis.lancamentos = ITENS_POR_PAGINA;
}
lerCache();

// ---------- Teclas ----------
/** Aperta uma tecla (do teclado na tela ou do computador) */
function apertar(tecla) {
  if (tecla === '=') return igual();
  conta = teclarNaConta(conta, tecla);
  gravarCache();
  atualizarVisor();
}

/** "=": mostra o resultado e guarda o cálculo no histórico (se a conta tem alguma operação) */
async function igual() {
  if (conta.aposIgual) return;
  const resultado = calcularConta(conta.pedacos);
  if (resultado.vazia || !contaTemOperacao(conta.pedacos)) return;
  if (resultado.erro) { atualizarVisor(); avisar(resultado.erro); return; }
  const pedacos = pedacosCompletos(conta.pedacos), expressao = textoDaConta(pedacos);
  conta = { pedacos: [numeroParaPedaco(resultado.valor)], aposIgual: true, anterior: expressao };
  gravarCache();
  atualizarVisor();
  await salvar([{ tabela: 'calculos', gravar: { id: gerarId(), pedacos, expressao, resultado: resultado.valor, nota: '', criadoEm: new Date().toISOString() } }], null);
}

/** Põe um valor (centavos) na conta. Se o visor não está à vista, avisa como ficou a conta. */
function colocarNaConta(centavos) {
  conta = inserirValorNaConta(conta, centavos);
  gravarCache();
  atualizarVisor();
  if (!visorAVista()) {
    const resultado = calcularConta(conta.pedacos);
    avisar(resultado.valor !== undefined ? `Na calculadora: ${textoDaConta(conta.pedacos)}${contaTemOperacao(conta.pedacos) ? ' = ' + formatarResultado(resultado.valor) : ''}` : 'Valor colocado na calculadora');
  }
}

function visorAVista() {
  const visor = document.getElementById('calc-visor');
  if (!visor) return false;
  const { top, bottom } = visor.getBoundingClientRect();
  return bottom > 0 && top < window.innerHeight;
}
const mostrarCalculadora = () => document.getElementById('calc-visor')?.scrollIntoView({ behavior: 'smooth', block: 'center' });

/** Copia um texto (área de transferência; em navegadores antigos, pelo comando de copiar) */
async function copiar(texto) {
  try { await navigator.clipboard.writeText(texto); return true; } catch { /* tenta do outro jeito */ }
  try {
    const area = document.createElement('textarea');
    area.value = texto;
    area.setAttribute('readonly', '');
    area.style.cssText = 'position:fixed;opacity:0;top:0';
    document.body.appendChild(area);
    area.select();
    const copiou = document.execCommand('copy');
    area.remove();
    return copiou;
  } catch { return false; }
}
async function copiarResultado(centavos) {
  const texto = formatarResultado(centavos);
  avisar(await copiar(texto) ? `Copiado: ${texto}` : 'Não foi possível copiar');
}

// Teclado do computador (fora de campos de texto e sem folha aberta)
document.addEventListener('keydown', ev => {
  if (!location.hash.startsWith('#/calculadora') || ev.ctrlKey || ev.metaKey || ev.altKey || document.querySelector('.sheet-wrap')) return;
  if (ev.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
  if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.closest?.('button, a')) return;   // Enter num botão aperta o botão
  const tecla = /^\d$/.test(ev.key) ? ev.key : TECLAS_DO_TECLADO[ev.key];
  if (!tecla) return;
  ev.preventDefault();
  apertar(tecla);
  const botao = document.querySelector(`.calc-tecla[data-tecla="${tecla}"]`);
  if (botao) { botao.classList.add('apertada'); setTimeout(() => botao.classList.remove('apertada'), 120); }
});

// Busca: filtra enquanto a pessoa digita, redesenhando só a lista (o campo não perde o foco)
document.addEventListener('input', ev => {
  if (ev.target.id !== 'calc-busca') return;
  filtros.busca = ev.target.value.slice(0, 80);
  itensVisiveis[filtros.lista] = ITENS_POR_PAGINA;
  gravarCache();
  atualizarLista();
});

const mudarFiltro = (nome, valor) => { filtros[nome] = valor; itensVisiveis[filtros.lista] = ITENS_POR_PAGINA; gravarCache(); atualizarTela(); };

registrarAcoes({
  'calc-tecla': elemento => apertar(elemento.dataset.tecla),
  'calc-inserir': elemento => colocarNaConta(Number(elemento.dataset.valor)),
  'calc-copiar': () => {
    const resultado = calcularConta(conta.pedacos);
    if (resultado.valor === undefined) return avisar(resultado.erro || 'Faça uma conta para copiar o resultado');
    copiarResultado(resultado.valor);
  },
  'calc-opcoes': abrirOpcoes,
  'calc-historico-abrir': elemento => abrirCalculo(elemento.dataset.id),
  'calc-lista': elemento => mudarFiltro('lista', elemento.dataset.valor),
  'calc-quando': elemento => mudarFiltro('quando', elemento.dataset.valor),
  'calc-agrupar': elemento => mudarFiltro('agrupar', elemento.dataset.valor),
  'calc-situacao': elemento => mudarFiltro('situacao', elemento.dataset.valor),
  'calc-mais': () => { itensVisiveis[filtros.lista] += ITENS_A_MAIS; atualizarLista(); },
  'calc-somar': () => {
    const { itens } = lancamentosFiltrados();
    if (!itens.length) return;
    if (itens.length <= MAXIMO_DE_VALORES_NA_SOMA) {
      conta = contaDaSoma(itens.map(item => item.valor));
      avisar(`Conta montada com ${quantidade(itens.length, 'valor', 'valores')}`);
    } else {
      conta = inserirValorNaConta(contaVazia(), somar(itens, item => item.valor));
      avisar(`Total de ${itens.length} valores colocado na calculadora`);
    }
    gravarCache();
    atualizarVisor();
    mostrarCalculadora();
  },
  ...acoesDoPeriodo('calc', filtros),
});
registrarAcoesDeMudanca({ 'calc-categoria': elemento => mudarFiltro('categoria', elemento.value) });

// ---------- Visor ----------
function htmlDoVisor() {
  const texto = textoDaConta(conta.pedacos);
  const resultado = calcularConta(conta.pedacos);
  let previa = '';
  if (!conta.aposIgual && contaTemOperacao(conta.pedacos)) {
    previa = resultado.erro ? `<span class="neg">${escaparHtml(resultado.erro)}</span>` : '= ' + formatarResultado(resultado.valor);
  }
  const tamanho = texto.length <= 10 ? 1 : texto.length <= 15 ? 2 : texto.length <= 22 ? 3 : 4;
  return `<div class="calc-anterior num">${conta.aposIgual && conta.anterior ? escaparHtml(conta.anterior) + ' =' : ''}</div>
    <div class="calc-conta num tam-${tamanho} ${conta.aposIgual ? 'resultado' : ''}" id="calc-conta" data-testid="conta">${escaparHtml(texto) || '0'}</div>
    <div class="calc-previa num" id="calc-previa">${previa}</div>`;
}
function atualizarVisor() {
  const visor = document.getElementById('calc-visor');
  if (!visor) return;
  visor.innerHTML = htmlDoVisor();
  const linha = visor.querySelector('.calc-conta');
  linha.scrollLeft = linha.scrollWidth;
}

const calculadora = () => `<section class="calc" aria-label="Calculadora">
    <div class="calc-visor-moldura">
      <button class="icon-btn calc-copiar" data-acao="calc-copiar" aria-label="Copiar o resultado" title="Copiar o resultado">${icone('copiar', 18)}</button>
      <div class="calc-visor" id="calc-visor" aria-live="polite">${htmlDoVisor()}</div>
    </div>
    <div class="calc-teclas">${TECLAS.map(([tecla, classe = 'num', nome]) =>
      `<button class="calc-tecla ${classe}" data-acao="calc-tecla" data-tecla="${tecla}" ${nome ? `aria-label="${nome}"` : ''}>${tecla === '⌫' ? icone('apagarTecla', 24) : tecla}</button>`).join('')}</div>
  </section>`;

// ---------- Seus números ----------
const indicador = (rotulo, valor, rodape, classe = '') =>
  `<button class="card stat calc-ind" data-acao="calc-inserir" data-valor="${valor}" title="Usar na conta">
    <div class="label">${rotulo}</div><div class="val num ${classe}">${emReais(valor)}</div><div class="foot">${rodape}</div></button>`;

function seusNumeros() {
  const p = periodo(filtros.periodo, filtros.referencia), numeros = indicadoresDaCalculadora(p);
  return `<h2>Seus números <span class="dim">toque para usar na conta</span></h2>
  <div class="calc-indicadores">
    ${indicador('Saldo disponível', numeros.saldo, 'Hoje', numeros.saldo < 0 ? 'neg' : '')}
    ${indicador('A receber', numeros.aReceber, 'Trabalho já feito', numeros.aReceber ? 'warn' : '')}
    ${indicador('Futuro', numeros.futuro, 'Ainda vai trabalhar')}
  </div>
  <div class="mt">${seletorDePeriodo(filtros, 'calc', TIPOS_DE_PERIODO)}</div>
  <div class="calc-indicadores">
    ${indicador('Recebido', numeros.recebido, 'No período', 'pos')}
    ${indicador('Gasto', numeros.gasto, 'No período', 'neg')}
    ${indicador('Sobrou', numeros.sobrou, 'Recebido − gasto', numeros.sobrou < 0 ? 'neg' : '')}
  </div>`;
}

// ---------- Agrupar por dia, semana ou mês ----------
function grupoDaData(data, tipo, dataHoje) {
  if (tipo === 'semana') {
    const p = periodo('semana', data);
    return { chave: p.inicio, rotulo: p.inicio === inicioDaSemana(dataHoje) ? 'Esta semana' : 'Semana ' + p.rotulo };
  }
  if (tipo === 'mes') return { chave: data.slice(0, 7), rotulo: data.slice(0, 7) === dataHoje.slice(0, 7) ? 'Este mês' : periodo('mes', data).rotulo };
  const rotulo = data === dataHoje ? 'Hoje' : data === somarDias(dataHoje, -1) ? 'Ontem' : data === somarDias(dataHoje, 1) ? 'Amanhã' : dataPorExtenso(data);
  return { chave: data, rotulo };
}
/** Linhas com um cabeçalho a cada grupo. fimDoGrupo(itens do grupo) é o texto à direita do cabeçalho. */
function linhasAgrupadas(itens, dataDe, linha, fimDoGrupo) {
  const dataHoje = hoje(), grupos = [];
  for (const item of itens) {
    const grupo = grupoDaData(dataDe(item), filtros.agrupar, dataHoje);
    if (grupos.at(-1)?.chave !== grupo.chave) grupos.push({ ...grupo, itens: [] });
    grupos.at(-1).itens.push(item);
  }
  return grupos.map(grupo => `<div class="day-head">${escaparHtml(grupo.rotulo)}<span>${fimDoGrupo(grupo.itens)}</span></div>${grupo.itens.map(linha).join('')}`).join('');
}
const botaoMostrarMais = resto => (resto > 0 ? `<button class="btn block mt" data-acao="calc-mais">Mostrar mais (${resto})</button>` : '');

// ---------- Histórico ----------
const dataDoCalculo = calculo => paraDataIso(new Date(calculo.criadoEm));
const horaDoCalculo = calculo => new Date(calculo.criadoEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
/** Texto para a busca: sem acentos, sem pontos de milhar e com os sinais do teclado (* / -) trocados pelos da calculadora */
const paraBusca = texto => String(texto).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\./g, '').replace(/\*/g, '×').replace(/\//g, '÷').replace(/-/g, '−');

function calculosFiltrados() {
  const dataHoje = hoje();
  const desde = { hoje: dataHoje, 7: somarDias(dataHoje, -6), 30: somarDias(dataHoje, -29) }[filtros.quando];
  const busca = paraBusca(filtros.busca.trim());
  return listar('calculos')
    .filter(calculo => !desde || dataDoCalculo(calculo) >= desde)
    .filter(calculo => !busca || paraBusca(`${calculo.expressao} = ${formatarResultado(calculo.resultado)} ${calculo.nota || ''}`).includes(busca))
    .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
}

const linhaDoCalculo = calculo => `<div class="row-item calc-item">
    <button class="calc-item-main" data-acao="calc-historico-abrir" data-id="${calculo.id}">
      <span class="calc-item-conta num">${escaparHtml(calculo.expressao)}</span>
      <span class="calc-item-resultado num">= ${formatarResultado(calculo.resultado)}</span>
      <span class="s">${horaDoCalculo(calculo)}${calculo.nota ? ' · ' + escaparHtml(calculo.nota) : ''}</span>
    </button>
    <button class="btn sm" data-acao="calc-inserir" data-valor="${calculo.resultado}" aria-label="Usar ${formatarResultado(calculo.resultado)} na conta">Usar</button>
  </div>`;

function listaDoHistorico() {
  const calculos = calculosFiltrados(), limite = itensVisiveis.historico;
  if (!calculos.length) {
    const nenhum = listar('calculos').length === 0;
    return `<div class="list">${vazio(nenhum ? 'Nenhum cálculo ainda. Faça uma conta e aperte "=": ela fica guardada aqui.' : 'Nenhum cálculo encontrado com esses filtros.')}</div>`;
  }
  return `<div class="list">${linhasAgrupadas(calculos.slice(0, limite), dataDoCalculo, linhaDoCalculo, grupo => quantidade(grupo.length, 'cálculo', 'cálculos'))}</div>
    ${botaoMostrarMais(calculos.length - limite)}`;
}

/** Detalhes de um cálculo guardado: usar o resultado, refazer a conta, copiar, anotar ou apagar */
function abrirCalculo(id) {
  const calculo = obter('calculos', id);
  if (!calculo) return;
  const resultado = formatarResultado(calculo.resultado);
  abrirFolha({
    titulo: 'Cálculo',
    conteudo: `<div class="calc-detalhe">
        <div class="calc-detalhe-conta num">${escaparHtml(calculo.expressao)} =</div>
        <div class="calc-detalhe-resultado num">${resultado}</div>
        <div class="muted small">${dataPorExtenso(dataDoCalculo(calculo))}, às ${horaDoCalculo(calculo)}</div>
      </div>
      <button class="btn primary block grande mt" data-calc-acao="usar">Usar ${resultado} na calculadora</button>
      <div class="row mt">
        <button class="btn" data-calc-acao="refazer">${icone('editar', 16)} Refazer a conta</button>
        <button class="btn" data-calc-acao="copiar">${icone('copiar', 16)} Copiar</button>
      </div>
      <form class="mt2" data-calc-form>
        <label class="field"><span>Anotação <em class="dim">(opcional)</em></span><input name="nota" maxlength="120" value="${escaparHtml(calculo.nota || '')}" placeholder="Ex.: material da obra"></label>
        <button class="btn block" type="submit">Salvar anotação</button>
      </form>
      <button class="btn danger block mt2" data-calc-acao="apagar">${icone('lixeira', 16)} Apagar do histórico</button>`,
    aoMontar(corpo, fechar) {
      corpo.querySelector('[data-calc-form]').addEventListener('submit', async ev => {
        ev.preventDefault();
        const nota = ev.target.nota.value.trim().slice(0, 120);
        await salvar([{ tabela: 'calculos', gravar: { ...obter('calculos', id), nota } }], null);
        await fechar();
        avisar(nota ? 'Anotação salva' : 'Anotação apagada');
      });
      corpo.addEventListener('click', async ev => {
        const acao = ev.target.closest('[data-calc-acao]')?.dataset.calcAcao;
        if (!acao) return;
        if (acao === 'usar' || acao === 'refazer') {
          conta = acao === 'usar' ? inserirValorNaConta(conta, calculo.resultado) : { pedacos: [...calculo.pedacos], aposIgual: false, anterior: '' };
          gravarCache();
          await fechar();
          atualizarVisor();
          mostrarCalculadora();
        }
        if (acao === 'copiar') copiarResultado(calculo.resultado);
        if (acao === 'apagar') {
          if (!(await confirmar(`Apagar este cálculo do histórico? (${calculo.expressao} = ${resultado})`, { botao: 'Apagar', perigo: true }))) return;
          await salvar([{ tabela: 'calculos', excluir: id }], `Cálculo apagado do histórico da calculadora: ${calculo.expressao} = ${resultado}`);
          await fechar();
          avisar('Cálculo apagado');
        }
      });
    },
  });
}

// ---------- Movimentações (ganhos e gastos do período) ----------
function lancamentosFiltrados() {
  const p = periodo(filtros.periodo, filtros.referencia);
  const todos = lancamentosDoPeriodo(p, { comDiaristas: abaVisivel('diaristas') });
  const categorias = [...new Map(todos.map(item => [item.categoria, item.rotuloDaCategoria])).entries()].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));
  const busca = paraBusca(filtros.busca.trim());
  const itens = todos
    .filter(item => filtros.categoria === 'todas' || item.categoria === filtros.categoria)
    .filter(item => filtros.situacao === 'todas' || item.situacao === filtros.situacao)
    .filter(item => !busca || paraBusca(`${item.titulo} ${item.detalhe} ${item.rotuloDaCategoria} ${formatarResultado(Math.abs(item.valor))}`).includes(busca));
  return { p, itens, categorias };
}

const sinalDoValor = valor => `${valor < 0 ? '−' : '+'}${emReais(Math.abs(valor))}`;
const linhaDoLancamento = item => `<button class="row-item" data-acao="calc-inserir" data-valor="${item.valor}" title="Usar na conta">
    <span class="dot" style="background:${item.cor}"></span>
    <div class="main"><div class="t">${escaparHtml(item.titulo)}</div><div class="s">${escaparHtml(item.detalhe)}</div></div>
    <div class="end"><div class="v num ${item.valor < 0 ? 'neg' : 'pos'}">${sinalDoValor(item.valor)}</div>${etiquetaDeSituacao(item.situacao)}</div></button>`;

function listaDosLancamentos() {
  const { p, itens } = lancamentosFiltrados(), limite = itensVisiveis.lancamentos;
  const entradas = somar(itens.filter(item => item.valor > 0), item => item.valor), saidas = somar(itens.filter(item => item.valor < 0), item => -item.valor);
  if (!itens.length) return `<div class="list">${vazio(`Nada encontrado em ${p.rotulo}${filtros.categoria !== 'todas' || filtros.situacao !== 'todas' || filtros.busca ? ' com esses filtros' : ''}.`)}</div>`;
  return `<div class="card calc-total">
      <div class="calc-total-linha"><span class="muted">${quantidade(itens.length, 'lançamento', 'lançamentos')} · ${escaparHtml(p.rotulo)}</span></div>
      <div class="grid3">
        <div><div class="label">Entradas</div><div class="num pos">${emReais(entradas)}</div></div>
        <div><div class="label">Saídas</div><div class="num neg">${emReais(saidas)}</div></div>
        <div><div class="label">Resultado</div><div class="num ${entradas - saidas < 0 ? 'neg' : ''}">${emReais(entradas - saidas)}</div></div>
      </div>
      <button class="btn block mt" data-acao="calc-somar">${icone('calculadora', 18)} Somar na calculadora</button>
    </div>
    <div class="list mt">${linhasAgrupadas(itens.slice(0, limite), item => item.data, linhaDoLancamento, grupo => sinalDoValor(somar(grupo, item => item.valor)))}</div>
    ${botaoMostrarMais(itens.length - limite)}`;
}

// ---------- Lista (histórico ou movimentações) ----------
const htmlDaLista = () => (filtros.lista === 'historico' ? listaDoHistorico() : listaDosLancamentos());
function atualizarLista() {
  const lista = document.getElementById('calc-lista');
  if (!lista) return;
  lista.innerHTML = htmlDaLista();
  if (valoresOcultos()) esconderValores(lista);
}

const chips = (opcoes, atual, acao) => `<div class="chips">${opcoes.map(([valor, rotulo]) =>
  `<button class="chip ${valor === atual ? 'on' : ''}" data-acao="${acao}" data-valor="${escaparHtml(valor)}">${escaparHtml(rotulo)}</button>`).join('')}</div>`;

function filtrosDaLista() {
  const historico = filtros.lista === 'historico';
  let especificos;
  if (historico) {
    especificos = chips(QUANDO, filtros.quando, 'calc-quando');
  } else {
    const { categorias } = lancamentosFiltrados();
    if (filtros.categoria !== 'todas' && !categorias.some(([chave]) => chave === filtros.categoria)) categorias.push([filtros.categoria, 'Categoria escolhida']);
    especificos = `${chips([['todas', 'Todas'], ...Object.entries(SITUACOES_DO_LANCAMENTO)], filtros.situacao, 'calc-situacao')}
      <label class="field calc-categoria"><span>Categoria</span><select data-ao-mudar="calc-categoria"><option value="todas">Todas</option>${categorias.map(([valor, rotulo]) =>
        `<option value="${escaparHtml(valor)}" ${filtros.categoria === valor ? 'selected' : ''}>${escaparHtml(rotulo)}</option>`).join('')}</select></label>`;
  }
  return `<div class="calc-filtros">
    <label class="calc-busca">${icone('busca', 18)}<input id="calc-busca" type="search" enterkeyhint="search" autocomplete="off" placeholder="${historico ? 'Procurar valor, conta ou anotação' : 'Procurar nome, categoria ou valor'}" value="${escaparHtml(filtros.busca)}" aria-label="Procurar"></label>
    ${especificos}
    <div class="calc-agrupar"><span class="muted small">Organizar por</span>
      <div class="seg">${AGRUPAMENTOS.map(([valor, rotulo]) => `<button class="${filtros.agrupar === valor ? 'on' : ''}" data-acao="calc-agrupar" data-valor="${valor}">${rotulo}</button>`).join('')}</div>
    </div>
  </div>`;
}

// ---------- Opções: limpar o cache e apagar o histórico ----------
function abrirOpcoes() {
  const total = listar('calculos').length;
  abrirFolha({
    titulo: 'Opções da calculadora',
    conteudo: `<div class="escolhas">
      <button type="button" class="escolha" data-calc-opcao="cache">${icone('calculadora', 26)}<span><b>Limpar cache da calculadora</b>
        <small>Zera a conta em andamento, a busca e os filtros. O histórico e os seus dados financeiros continuam.</small></span></button>
      <button type="button" class="escolha perigo" data-calc-opcao="historico" ${total ? '' : 'disabled'}>${icone('lixeira', 26)}<span><b>Apagar todo o histórico</b>
        <small>${total ? `Apaga ${quantidade(total, 'cálculo guardado', 'cálculos guardados')}. Ganhos, despesas e diárias não mudam.` : 'O histórico está vazio.'}</small></span></button></div>`,
    aoMontar(corpo, fechar) {
      corpo.addEventListener('click', async ev => {
        const opcao = ev.target.closest('[data-calc-opcao]')?.dataset.calcOpcao;
        if (opcao === 'cache') {
          if (!(await confirmar('Limpar o cache da calculadora? A conta que está na tela e os filtros voltam ao começo. O histórico e os seus dados não são apagados.', { botao: 'Limpar cache' }))) return;
          limparCache();
          await fechar();
          atualizarTela();
          avisar('Cache da calculadora limpo');
        }
        if (opcao === 'historico') {
          const calculos = listar('calculos');
          if (!calculos.length) return;
          if (!(await confirmar(`Apagar todo o histórico da calculadora (${quantidade(calculos.length, 'cálculo', 'cálculos')})? Esta ação não pode ser desfeita. Ganhos, despesas e diárias não são apagados.`, { botao: 'Apagar histórico', perigo: true, titulo: 'Apagar todo o histórico' }))) return;
          await salvar(calculos.map(calculo => ({ tabela: 'calculos', excluir: calculo.id })), `Histórico da calculadora apagado (${quantidade(calculos.length, 'cálculo', 'cálculos')})`);
          await fechar();
          avisar('Histórico apagado');
        }
      });
    },
  });
}

// ---------- Tela ----------
export function renderizar() {
  const totalDoHistorico = listar('calculos').length;
  return `<div class="top"><h1 class="grow calc-titulo">Calculadora Financeira</h1>${botaoDosValores()}
    <button class="icon-btn" data-acao="calc-opcoes" aria-label="Opções da calculadora" title="Limpar cache e histórico">${icone('opcoes', 20)}</button></div>
  <div class="calc-tela">
    <div class="calc-coluna">${calculadora()}</div>
    <div class="calc-dados">
      ${seusNumeros()}
      <div class="seg mt2 calc-abas">${LISTAS.map(([valor, rotulo]) =>
        `<button class="${filtros.lista === valor ? 'on' : ''}" data-acao="calc-lista" data-valor="${valor}">${rotulo}${valor === 'historico' && totalDoHistorico ? ` <span class="dim">${totalDoHistorico}</span>` : ''}</button>`).join('')}</div>
      ${filtrosDaLista()}
      <div id="calc-lista">${htmlDaLista()}</div>
    </div>
  </div>`;
}
