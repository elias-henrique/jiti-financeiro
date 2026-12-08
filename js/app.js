// Inicialização e navegação do aplicativo. As telas são escolhidas pelo endereço: #/tela/parâmetro.
import { carregar, aoMudar, salvar } from './dados/estado.js';
import { cobrancasAGerar } from './financas/index.js';
import { definirRenderizador, fecharTodasAsFolhas, icone } from './interface/index.js';
import { escaparHtml } from './utilidades.js';
import * as inicio from './telas/inicio.js';
import * as agenda from './telas/agenda.js';
import * as evento from './telas/evento.js';
import * as ganhos from './telas/ganhos.js';
import * as despesas from './telas/despesas.js';
import * as mais from './telas/mais.js';
import * as previsao from './telas/previsao.js';
import * as reserva from './telas/reserva.js';
import * as investimentos from './telas/investimentos.js';
import * as distribuicao from './telas/distribuicao.js';
import * as extrato from './telas/extrato.js';
import * as fontes from './telas/fontes.js';
import * as configuracoes from './telas/configuracoes.js';
import * as registro from './telas/registro.js';
// Movimentações não têm tela própria, mas registram ações usadas em várias telas (depositar, aportar, usar valor separado…)
import './telas/movimentacoes.js';

/** Telas por nome no endereço (#/nome) */
const TELAS = { inicio, agenda, evento, ganhos, despesas, mais, previsao, reserva, investimentos, distribuicao, extrato, fontes, configuracoes, registro };
/** Aba da barra inferior que fica marcada em telas que não são abas */
const ABA_DA_TELA = { evento: 'agenda', previsao: 'mais', reserva: 'mais', investimentos: 'mais', distribuicao: 'mais', extrato: 'mais', fontes: 'mais', configuracoes: 'mais', registro: 'mais' };
/** Abas da barra inferior: [tela, ícone, rótulo] */
const ABAS = [['inicio', 'inicio', 'Início'], ['agenda', 'calendario', 'Agenda'], ['ganhos', 'entrada', 'Ganhos'], ['despesas', 'saida', 'Despesas'], ['mais', 'mais', 'Mais']];

const areaDaTela = document.getElementById('view');
const barraDeAbas = document.getElementById('tabbar');
barraDeAbas.innerHTML = ABAS.map(([tela, nomeDoIcone, rotulo]) => `<a href="#/${tela}" data-aba="${tela}">${icone(nomeDoIcone, 22)}<span>${rotulo}</span></a>`).join('');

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
  areaDaTela.dataset.route = endereco;
  window.scrollTo(0, mesmaTela ? rolagem : 0);
  const abaMarcada = ABA_DA_TELA[nome] || nome;
  barraDeAbas.querySelectorAll('a').forEach(aba => aba.classList.toggle('on', aba.dataset.aba === abaMarcada));
}

definirRenderizador(desenharTela);
aoMudar(desenharTela);
window.addEventListener('hashchange', () => { fecharTodasAsFolhas(); desenharTela(); });

/** Gera as cobranças recorrentes que já venceram ou vão vencer (pode rodar várias vezes sem duplicar) */
async function gerarCobrancas() {
  const operacoes = cobrancasAGerar();
  const novas = operacoes.filter(operacao => operacao.tabela === 'bills').length;
  if (operacoes.length) await salvar(operacoes, novas ? `${novas} cobrança(s) recorrente(s) gerada(s) automaticamente` : null);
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
  // Ao voltar para o app em outro dia, atualiza as datas e gera as cobranças novas
  let ultimoDia = new Date().toDateString();
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState !== 'visible' || new Date().toDateString() === ultimoDia) return;
    ultimoDia = new Date().toDateString();
    await gerarCobrancas();
    desenharTela();
  });
  navigator.storage?.persist?.();
  registrarServiceWorker();
})();
