// Atualizador do APK: procura uma versão nova na última release pública do GitHub. A etiqueta da release
// (v1.3.0) diz a versão, e o arquivo .apk anexado a ela é o que a pessoa baixa para atualizar.
// Só funciona no APK: no navegador, o app se atualiza sozinho pelo service worker (sw.js).
// O resultado fica guardado no aparelho (localStorage), e a procura automática acontece no máximo a cada
// 6 horas para não gastar internet. Sem internet, nada acontece: o app continua funcionando normalmente.
import { VERSAO_DO_APP } from './versao.js';

export const REPOSITORIO = 'elias-henrique/jiti-financeiro';
const ENDERECO_DA_ULTIMA_VERSAO = `https://api.github.com/repos/${REPOSITORIO}/releases/latest`;
export const PAGINA_DAS_VERSOES = `https://github.com/${REPOSITORIO}/releases/latest`;
const CHAVE = 'jiti-atualizacao';
/** Intervalo entre as procuras automáticas que deram certo, e entre tentativas que falharam (sem internet) */
const INTERVALO = 6 * 60 * 60 * 1000, INTERVALO_DEPOIS_DE_FALHAR = 10 * 60 * 1000;

/** Está rodando dentro do APK? */
export const noApk = () => !!window.JitiAndroid;

/** "v1.2.0" → [1, 2, 0] */
export const numerosDaVersao = texto => String(texto || '').trim().replace(/^v/i, '').split(/[.-]/).map(parte => parseInt(parte, 10) || 0);
/** 1 se a for mais nova que b, −1 se for mais velha, 0 se forem iguais */
export function compararVersoes(a, b) {
  const x = numerosDaVersao(a), y = numerosDaVersao(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const diferenca = (x[i] || 0) - (y[i] || 0);
    if (diferenca) return Math.sign(diferenca);
  }
  return 0;
}

/** Lê a resposta do GitHub: versão, link do APK, página da versão, novidades e data */
export function lerVersaoPublicada(release) {
  const apk = (release.assets || []).find(arquivo => /\.apk$/i.test(arquivo.name || ''));
  const link = apk?.browser_download_url || '';
  return {
    versao: String(release.tag_name || '').trim().replace(/^v/i, ''),
    apk: link.startsWith('https://github.com/') ? link : '',
    tamanho: apk?.size || 0,
    pagina: release.html_url || PAGINA_DAS_VERSOES,
    notas: release.body || '',
    publicadaEm: (release.published_at || '').slice(0, 10),
  };
}

const lerGuardado = () => { try { return JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch { return {}; } };
const guardar = dados => { try { localStorage.setItem(CHAVE, JSON.stringify(dados)); } catch { /* sem espaço: tenta de novo depois */ } };

/**
 * O que se sabe agora: versão instalada, última publicada (ou null, se nunca procurou), se há uma mais nova
 * para baixar e quando procurou pela última vez (verificadoEm, em milissegundos).
 */
export function situacaoDaAtualizacao() {
  const { ultima = null, verificadoEm = 0 } = lerGuardado();
  const disponivel = !!ultima?.apk && compararVersoes(ultima.versao, VERSAO_DO_APP) > 0;
  return { versaoInstalada: VERSAO_DO_APP, ultima, disponivel, verificadoEm };
}

/** Há uma versão nova para baixar? (só no APK) */
export const atualizacaoDisponivel = () => noApk() && situacaoDaAtualizacao().disponivel;

let procurando = null;
/**
 * Pergunta ao GitHub qual é a última versão. Sem forcar, só procura se já passou o intervalo.
 * Devolve { ok, mudou }: ok = conseguiu falar com o GitHub; mudou = o que o app mostra mudou.
 */
export function procurarAtualizacao({ forcar = false } = {}) {
  if (procurando) return procurando;
  const guardado = lerGuardado(), agora = Date.now();
  if (!forcar && (agora - (guardado.verificadoEm || 0) < INTERVALO || agora - (guardado.tentouEm || 0) < INTERVALO_DEPOIS_DE_FALHAR)) {
    return Promise.resolve({ ok: true, mudou: false });
  }
  const antes = JSON.stringify(situacaoDaAtualizacao().ultima);
  guardar({ ...guardado, tentouEm: agora });
  procurando = fetch(ENDERECO_DA_ULTIMA_VERSAO, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' })
    .then(resposta => {
      if (!resposta.ok) throw new Error(`GitHub respondeu ${resposta.status}`);
      return resposta.json();
    })
    .then(release => {
      guardar({ ...lerGuardado(), ultima: lerVersaoPublicada(release), verificadoEm: Date.now() });
      return { ok: true, mudou: JSON.stringify(situacaoDaAtualizacao().ultima) !== antes };
    })
    .catch(() => ({ ok: false, mudou: false }))
    .finally(() => { procurando = null; });
  return procurando;
}

/**
 * Novidades da versão (texto da release, em Markdown simples) em HTML seguro: títulos, listas, negrito e itálico.
 * Tudo é escapado antes, então nada do texto vira código na página.
 */
export function novidadesEmHtml(texto) {
  const escapar = linha => linha.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const enfeitar = linha => escapar(linha).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*([^*\s][^*]*?)\*/g, '<i>$1</i>').replace(/`(.+?)`/g, '$1');
  let html = '', naLista = false;
  const fecharLista = () => { if (naLista) { html += '</ul>'; naLista = false; } };
  for (const bruta of String(texto || '').split(/\r?\n/)) {
    const linha = bruta.trim();
    if (!linha) { fecharLista(); continue; }
    const titulo = linha.match(/^#{1,6}\s+(.*)$/), item = linha.match(/^[-*]\s+(.*)$/);
    if (titulo) { fecharLista(); html += `<h4>${enfeitar(titulo[1])}</h4>`; }
    else if (item) { if (!naLista) { html += '<ul>'; naLista = true; } html += `<li>${enfeitar(item[1])}</li>`; }
    else { fecharLista(); html += `<p>${enfeitar(linha)}</p>`; }
  }
  fecharLista();
  return html;
}
