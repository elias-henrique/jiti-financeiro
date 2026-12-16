// Inicialização e navegação do aplicativo. As telas são escolhidas pelo endereço: #/tela/parâmetro.
import { carregar, aoMudar, salvar } from './dados/estado.js';
import { cobrancasAGerar, contagemDaAgenda } from './financas/index.js';
import { definirRenderizador, fecharTodasAsFolhas, icone, abasVisiveis, valoresOcultos, esconderValores } from './interface/index.js';
import { escaparHtml } from './utilidades.js';
import { sincronizarLembretes } from './celular.js';
import { noApk, procurarAtualizacao, atualizacaoDisponivel } from './atualizacao.js';
import * as inicio from './telas/inicio.js';
import * as agenda from './telas/agenda.js';
import * as evento from './telas/evento.js';
import * as ganhos from './telas/ganhos.js';
import * as despesas from './telas/despesas.js';
import * as diaristas from './telas/diaristas.js';
import * as mais from './telas/mais.js';
import * as previsao from './telas/previsao.js';
import * as reserva from './telas/reserva.js';
import * as investimentos from './telas/investimentos.js';
import * as distribuicao from './telas/distribuicao.js';
import * as extrato from './telas/extrato.js';
import * as fontes from './telas/fontes.js';
import * as categorias from './telas/categorias.js';
import * as configuracoes from './telas/configuracoes.js';
import * as registro from './telas/registro.js';
import * as atualizacao from './telas/atualizacao.js';
import * as calculadora from './telas/calculadora.js';
// Movimentações não têm tela própria, mas registram ações usadas em várias telas (depositar, aportar, usar valor separado…)
import './telas/movimentacoes.js';

/** Telas por nome no endereço (#/nome) */
const TELAS = { inicio, agenda, evento, ganhos, despesas, diaristas, mais, previsao, reserva, investimentos, distribuicao, extrato, fontes, categorias, configuracoes, registro, atualizacao, calculadora };
/** Aba da barra inferior que fica marcada em telas que não são abas */
const ABA_DA_TELA = { evento: 'agenda', previsao: 'mais', reserva: 'mais', investimentos: 'mais', distribuicao: 'mais', extrato: 'mais', fontes: 'mais', categorias: 'mais', configuracoes: 'mais', registro: 'mais', atualizacao: 'mais' };
/** Telas que mostram "daqui a 2 h", "hoje"…: são redesenhadas a cada minuto para não ficarem desatualizadas */
const TELAS_COM_HORARIO = ['inicio', 'agenda', 'evento'];
const UM_MINUTO = 60000;

const areaDaTela = document.getElementById('view');
const barraDeAbas = document.getElementById('tabbar');

/** Desenha a barra de abas com as abas que o usuário escolheu mostrar (só refaz quando a escolha muda) */
function desenharAbas() {
  const abas = abasVisiveis(), chave = abas.map(aba => aba.tela).join();
  if (barraDeAbas.dataset.abas === chave) return;
  barraDeAbas.dataset.abas = chave;
  barraDeAbas.dataset.quantas = abas.length;   // com muitas abas, o CSS diminui os nomes no celular
  barraDeAbas.innerHTML = abas.map(aba => `<a href="#/${aba.tela}" data-aba="${aba.tela}">${icone(aba.icone, 24)}<span>${aba.rotulo}</span></a>`).join('');
}

const cartaoDeErro = (titulo, erro) => `<div class="card"><b>${titulo}</b><p class="muted small">${escaparHtml(String(erro?.message || erro))}</p></div>`;

/** Lê o endereço atual: nome da tela (ou início, se não existir) e parâmetros */
function telaAtual() {
  const [nome, ...parametros] = location.hash.replace(/^#\/?/, '').split('/');
  return { nome: TELAS[nome] ? nome : 'inicio', parametros };
}

/** Desenha a tela atual. Mantém a rolagem quando a mesma tela é redesenhada (ex.: depois de salvar). */
function desenharTela() {
  const { nome, parametros } = telaAtual();
  const endereco = location.hash;
  const mesmaTela = areaDaTela.dataset.route === endereco;
  const rolagem = window.scrollY;
  try {
    areaDaTela.innerHTML = TELAS[nome].renderizar(...parametros);
  } catch (erro) {
    console.error(erro);
    areaDaTela.innerHTML = cartaoDeErro('Erro ao exibir esta tela.', erro);
  }
  if (valoresOcultos()) esconderValores(areaDaTela);
  areaDaTela.dataset.route = endereco;
  window.scrollTo(0, mesmaTela ? rolagem : 0);
  desenharAbas();
  const abaMarcada = ABA_DA_TELA[nome] || nome;
  barraDeAbas.querySelectorAll('a').forEach(aba => aba.classList.toggle('on', aba.dataset.aba === abaMarcada));
  marcarAbaDaAgenda();
  marcarAbaMais();
}

/** Número de diárias de hoje na aba Agenda (sem diárias hoje, um ponto se houver amanhã) */
function marcarAbaDaAgenda() {
  const { hoje, amanha } = contagemDaAgenda();
  const aba = barraDeAbas.querySelector('[data-aba="agenda"]');
  if (!aba) return;
  aba.querySelector('.tab-badge')?.remove();
  if (hoje) aba.insertAdjacentHTML('beforeend', `<b class="tab-badge" aria-label="${hoje} hoje">${hoje}</b>`);
  else if (amanha) aba.insertAdjacentHTML('beforeend', '<b class="tab-badge leve" aria-label="diária amanhã"></b>');
}

/** Ponto na aba Mais quando há uma versão nova do app para baixar */
function marcarAbaMais() {
  const aba = barraDeAbas.querySelector('[data-aba="mais"]');
  if (!aba) return;
  aba.querySelector('.tab-badge')?.remove();
  if (atualizacaoDisponivel()) aba.insertAdjacentHTML('beforeend', '<b class="tab-badge leve verde" aria-label="atualização disponível"></b>');
}

/** No APK, procura uma versão nova no GitHub (no máximo a cada 6 horas) e redesenha se o resultado mudou */
function procurarNovaVersao() {
  if (noApk()) procurarAtualizacao().then(({ mudou }) => { if (mudou) redesenharSeLivre(); });
}

/** Redesenha a tela se a pessoa não estiver no meio de algo (folha aberta ou digitando num campo) */
function redesenharSeLivre() {
  if (document.querySelector('.sheet-wrap') || areaDaTela.contains(document.activeElement) && document.activeElement.matches('input, select, textarea')) return;
  desenharTela();
}

definirRenderizador(desenharTela);
aoMudar(desenharTela);
aoMudar(sincronizarLembretes);
window.addEventListener('hashchange', () => { fecharTodasAsFolhas(); desenharTela(); });

/** Gera as cobranças recorrentes que já venceram ou vão vencer (pode rodar várias vezes sem duplicar) */
async function gerarCobrancas() {
  const operacoes = cobrancasAGerar();
  const novas = operacoes.filter(operacao => operacao.tabela === 'bills').length;
  if (operacoes.length) await salvar(operacoes, novas ? (novas === 1 ? '1 cobrança recorrente gerada automaticamente' : `${novas} cobranças recorrentes geradas automaticamente`) : null);
}

/** Instala o service worker (funcionamento offline). Quando uma versão nova é instalada, recarrega uma vez para mostrá-la. */
function registrarServiceWorker() {
  // No APK (window.JitiAndroid) os arquivos já vêm dentro do app: não precisa de service worker
  if (!('serviceWorker' in navigator) || location.protocol === 'file:' || window.JitiAndroid) return;
  const tinhaVersao = !!navigator.serviceWorker.controller;
  let recarregou = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!tinhaVersao || recarregou || document.querySelector('.sheet-wrap.open, .sheet.open')) return;
    recarregou = true;
    location.reload();
  });
  navigator.serviceWorker.register('sw.js').then(registro => registro.update()).catch(() => {});
}

(async () => {
  try {
    await carregar();
    await gerarCobrancas();
  } catch (erro) {
    areaDaTela.innerHTML = cartaoDeErro('Não foi possível abrir o banco de dados local.', erro);
    return;
  }
  desenharTela();
  sincronizarLembretes();
  procurarNovaVersao();
  // Ao voltar para o app: em outro dia, gera as cobranças novas; sempre atualiza os horários e os lembretes
  let ultimoDia = new Date().toDateString();
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState !== 'visible') return;
    if (new Date().toDateString() !== ultimoDia) {
      ultimoDia = new Date().toDateString();
      await gerarCobrancas();
    }
    sincronizarLembretes();
    procurarNovaVersao();
    redesenharSeLivre();
  });
  setInterval(() => {
    if (document.visibilityState === 'visible' && TELAS_COM_HORARIO.includes(telaAtual().nome)) redesenharSeLivre();
  }, UM_MINUTO);
  navigator.storage?.persist?.();
  registrarServiceWorker();
})();
