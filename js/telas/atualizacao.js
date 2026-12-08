// Tela "Atualização do app": versão instalada, se há uma nova para baixar e como instalar.
// Também desenha o aviso "Nova atualização disponível" que aparece no início.
import { VERSAO_DO_APP } from '../versao.js';
import { situacaoDaAtualizacao, atualizacaoDisponivel, procurarAtualizacao, noApk, novidadesEmHtml, PAGINA_DAS_VERSOES } from '../atualizacao.js';
import { formatarData, escaparHtml, hoje, paraDataIso, doisDigitos } from '../utilidades.js';
import { registrarAcoes, avisar, atualizarTela, barraDoTopo, icone } from '../interface/index.js';

let procurandoAgora = false;

registrarAcoes({
  'atualizacao-procurar': async () => {
    if (procurandoAgora) return;
    procurandoAgora = true;
    atualizarTela();
    const { ok } = await procurarAtualizacao({ forcar: true });
    procurandoAgora = false;
    atualizarTela();
    const situacao = situacaoDaAtualizacao();
    if (!ok) avisar('Não deu para procurar. Confira a internet e tente de novo.');
    else avisar(situacao.disponivel ? `Nova atualização disponível: versão ${situacao.ultima.versao}` : 'Você já está com a versão mais nova');
  },
});

/** "hoje às 14:32" ou "em 05/12/2026 às 09:10" */
function quando(milissegundos) {
  const data = new Date(milissegundos), dia = paraDataIso(data), hora = `${doisDigitos(data.getHours())}:${doisDigitos(data.getMinutes())}`;
  return `${dia === hoje() ? 'hoje' : 'em ' + formatarData(dia)} às ${hora}`;
}
const emMegas = bytes => (bytes ? ` · ${(bytes / 1048576).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB` : '');

/** Aviso do início quando há uma versão nova: o botão já baixa o APK novo */
export function avisoDeAtualizacao() {
  if (!atualizacaoDisponivel()) return '';
  const { ultima } = situacaoDaAtualizacao();
  return `<div class="card atualizacao-nova">
    <div class="atualizacao-topo"><span class="atualizacao-ico">${icone('baixar', 24)}</span>
      <div><b>Nova atualização disponível</b><div class="muted small">Versão ${escaparHtml(ultima.versao)} · seus dados continuam no celular</div></div></div>
    <a class="btn primary block grande mt" href="${escaparHtml(ultima.apk)}">${icone('baixar', 20)} Atualizar agora</a>
    <a class="link-novidades" href="#/atualizacao">Ver o que mudou e como instalar</a>
  </div>`;
}

const botaoProcurar = () => `<button class="btn block mt" data-acao="atualizacao-procurar" ${procurandoAgora ? 'disabled' : ''}>${procurandoAgora ? 'Procurando…' : `${icone('relogio', 18)} Procurar atualização`}</button>`;

export function renderizar() {
  const situacao = situacaoDaAtualizacao(), { ultima } = situacao;
  const instalada = `<div class="card versao-card"><img src="icons/jiti-financeiro-icon-192.png" alt="" width="56" height="56">
    <div><div class="label">Versão instalada</div><div class="mid num">${VERSAO_DO_APP}</div></div></div>`;
  const topo = barraDoTopo('Atualização do app', '#/mais');

  // No navegador o service worker já traz a versão nova sozinho
  if (!noApk()) {
    return `${topo}${instalada}
    <div class="card mt"><p>Neste navegador o app se atualiza sozinho sempre que abre com internet.</p>
      <p class="muted small mt-xs">Para usar como aplicativo no celular Android, baixe o APK na página de versões.</p>
      <a class="btn block mt" href="${PAGINA_DAS_VERSOES}" target="_blank" rel="noopener">${icone('baixar', 18)} Página de versões</a></div>`;
  }

  if (situacao.disponivel) {
    return `${topo}
    <div class="card atualizacao-nova">
      <div class="atualizacao-topo"><span class="atualizacao-ico">${icone('baixar', 24)}</span>
        <div><b>Nova atualização disponível</b><div class="muted small">Versão ${escaparHtml(ultima.versao)}${ultima.publicadaEm ? ` · ${formatarData(ultima.publicadaEm)}` : ''}${emMegas(ultima.tamanho)}</div></div></div>
      <a class="btn primary block grande mt" href="${escaparHtml(ultima.apk)}">${icone('baixar', 22)} Baixar a atualização</a>
    </div>
    <h2>Como atualizar</h2>
    <ol class="passos-simples">
      <li><b>1</b><span>Toque em <strong>Baixar a atualização</strong> e espere o download terminar</span></li>
      <li><b>2</b><span>Abra o arquivo baixado, na notificação ou na pasta Download</span></li>
      <li><b>3</b><span>Toque em <strong>Atualizar</strong>. Seus dados continuam no celular</span></li>
    </ol>
    <p class="hint mt">Se o celular pedir, permita instalar apps dessa origem. Isso só é pedido na primeira vez.</p>
    ${ultima.notas ? `<h2>O que mudou na versão ${escaparHtml(ultima.versao)}</h2><div class="card novidades">${novidadesEmHtml(ultima.notas)}</div>` : ''}
    ${instalada.replace('card versao-card', 'card versao-card mt2')}
    ${botaoProcurar()}`;
  }

  return `${topo}${instalada}
  <div class="card mt atualizado">
    <div class="atualizacao-topo"><span class="atualizacao-ico">${icone('ok', 24)}</span>
      <div><b>${ultima ? 'Você está com a versão mais nova' : 'Procure se há uma versão nova'}</b>
      <div class="muted small">${situacao.verificadoEm ? `Procurado ${quando(situacao.verificadoEm)}` : 'O app procura sozinho quando tem internet'}</div></div></div>
  </div>
  ${botaoProcurar()}
  <p class="hint mt">Quando o celular tem internet, o app procura sozinho (no máximo a cada 6 horas) e avisa no início quando sai uma versão nova. Seus dados nunca saem do celular.</p>`;
}
