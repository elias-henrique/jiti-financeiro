// "Olhinho" para esconder e mostrar os valores, como nos apps de banco. Com os valores escondidos, todo
// valor em reais das telas vira "R$ ••••" (saldos, ganhos, despesas, diárias, gráficos…). As folhas que a
// pessoa abre (formulários, detalhes, pagamentos) continuam mostrando os valores, para ela poder conferir e
// editar, e o registro de alterações guarda os valores reais.
// A escolha fica guardada no aparelho (localStorage), e não no banco: não entra no backup nem no registro.
import { icone } from './icones.js';
import { registrarAcoes, atualizarTela } from './acoes.js';
import { avisar } from './folhas.js';

const CHAVE = 'jiti-valores-ocultos';
export const MASCARA_DE_VALOR = 'R$ ••••';
/** Valores como "R$ 1.234,56", "-R$ 50,00" e "R$ 1,2 mil" (com espaço comum ou não separável) */
const VALOR_EM_REAIS = /-?R\$[\s ]*-?\d[\d.]*(?:,\d+)?(?:[\s ](?:mil|mi|bi|tri)(?![\p{L}]))?/gu;

export const valoresOcultos = () => { try { return localStorage.getItem(CHAVE) === '1'; } catch { return false; } };
function alternarValores() {
  try { if (valoresOcultos()) localStorage.removeItem(CHAVE); else localStorage.setItem(CHAVE, '1'); } catch { /* sem armazenamento: não guarda a escolha */ }
}

registrarAcoes({
  'valores-alternar': () => {
    alternarValores();
    atualizarTela();
    avisar(valoresOcultos() ? 'Valores escondidos' : 'Valores à mostra');
  },
});

/** Botão do olhinho: olho aberto com os valores à mostra, olho riscado com eles escondidos */
export const botaoDosValores = () => {
  const ocultos = valoresOcultos();
  return `<button class="icon-btn olho" data-acao="valores-alternar" aria-pressed="${ocultos}" aria-label="${ocultos ? 'Mostrar valores' : 'Esconder valores'}" title="${ocultos ? 'Mostrar valores' : 'Esconder valores'}">${icone(ocultos ? 'olhoFechado' : 'olho', 21)}</button>`;
};

/** Troca os valores em reais dos textos dentro de raiz por "R$ ••••" */
export function esconderValores(raiz) {
  const textos = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
  for (let no = textos.nextNode(); no; no = textos.nextNode()) {
    if (no.nodeValue.includes('R$')) no.nodeValue = no.nodeValue.replace(VALOR_EM_REAIS, MASCARA_DE_VALOR);
  }
}
