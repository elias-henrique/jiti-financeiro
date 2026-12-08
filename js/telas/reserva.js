// Reserva de emergência: meta, sugestão baseada nas despesas essenciais, progresso e histórico.
import { salvarConfiguracoes } from '../dados/estado.js';
import { situacaoDaReserva, historicoDaConta, saldos } from '../financas/index.js';
import { emReais, emPercentual, hoje, lerDinheiro, periodosDoGrafico } from '../utilidades.js';
import { registrarAcoes, avisar, barraDoTopo, barraDeProgresso, linhaDeValor, icone, campoDinheiro, graficoDeLinha } from '../interface/index.js';
import { COR } from '../cores.js';
import { listaDoHistorico } from './movimentacoes.js';

/** Recebimento de exemplo (R$ 200,00) para mostrar quanto vai para a reserva */
const RECEBIMENTO_DE_EXEMPLO = 20000;

registrarAcoes({
  // Os botões de sugestão trazem a meta em data-valor; o botão "Salvar" usa o campo digitado
  'reserva-meta': async elemento => {
    const meta = elemento.dataset.valor != null ? +elemento.dataset.valor : lerDinheiro(document.querySelector('#reserva-meta').value);
    if (isNaN(meta) || meta < 0) return avisar('Meta inválida');
    await salvarConfiguracoes({ metaReserva: meta }, `Meta da reserva de emergência definida: ${emReais(meta)}`);
    avisar('Meta atualizada');
  },
});

export function renderizar() {
  const reserva = situacaoDaReserva(), historico = historicoDaConta('reserva');
  const pontos = periodosDoGrafico('mes', hoje()).map(p => ({ curto: p.curto, valor: saldos(p.fim).reserva }));

  return `${barraDoTopo('Reserva de emergência', '#/mais')}
  <div class="card hero">
    <div class="label">Guardado</div><div class="big num">${emReais(reserva.guardado)}</div>
    ${reserva.meta ? `${barraDeProgresso(reserva.progresso)}<div class="between mt-xs small"><span>${Math.round(reserva.progresso * 100)}% da meta</span><span class="${reserva.falta ? 'warn' : 'pos'}">${reserva.falta ? 'faltam ' + emReais(reserva.falta) : 'meta atingida'}</span></div>` : '<div class="dim small">Defina uma meta abaixo para acompanhar o progresso.</div>'}
  </div>
  <div class="row mt"><button class="btn primary" data-acao="movimentacao-nova" data-tipo="res-dep">Depositar</button><button class="btn" data-acao="movimentacao-nova" data-tipo="res-ret">Retirar</button></div>

  ${reserva.completa
    ? `<div class="alert info mt">${icone('escudo', 17)}<span>Reserva completa! Agora você pode direcionar mais dos seus ganhos para investimentos.</span></div>`
    : `<div class="alert warn mt">${icone('escudo', 17)}<span>Prioridade: complete a reserva de emergência antes de aumentar os aportes em investimentos.</span></div>`}

  <h2>Meta</h2>
  <div class="card">
    <div class="row-end">${campoDinheiro('meta', 'Meta da reserva', reserva.meta, 'id="reserva-meta"')}<button class="btn" data-acao="reserva-meta">Salvar</button></div>
    ${reserva.essencialPorMes ? `<p class="muted small">Suas despesas essenciais somam <b>${emReais(reserva.essencialPorMes)}/mês</b>. O recomendado é guardar de 3 a 6 meses:</p>
      <div class="row mt-xs"><button class="btn sm" data-acao="reserva-meta" data-valor="${reserva.sugestao3Meses}">3 meses · ${emReais(reserva.sugestao3Meses)}</button><button class="btn sm" data-acao="reserva-meta" data-valor="${reserva.sugestao6Meses}">6 meses · ${emReais(reserva.sugestao6Meses)}</button></div>`
    : '<p class="muted small">Cadastre suas despesas essenciais (aluguel, alimentação, contas da casa…) para receber uma sugestão de meta de 3 a 6 meses.</p>'}
  </div>

  <h2>Quanto guardar</h2>
  <div class="card">
    ${linhaDeValor('Percentual automático atual', reserva.percentual ? emPercentual(reserva.percentual) + ' de cada recebimento' : '<span class="warn">nenhum</span>')}
    ${linhaDeValor('Média de ganhos (últimos meses)', emReais(reserva.mediaDeGanhos))}
    ${reserva.falta ? linhaDeValor('Para completar em 12 meses', emReais(reserva.porMes) + '/mês') : ''}
    ${reserva.falta && reserva.percentualSugerido ? linhaDeValor('Percentual sugerido', '≈ ' + emPercentual(reserva.percentualSugerido)) : ''}
    ${reserva.falta && reserva.percentualSugerido > reserva.percentual ? `<p class="hint">Aumente a reserva para cerca de ${emPercentual(reserva.percentualSugerido)} em <a href="#/distribuicao">Distribuição</a> para atingir a meta em um ano.</p>` : ''}
    ${reserva.mediaDeGanhos ? `<p class="dim small mt-xs">Em um recebimento de ${emReais(RECEBIMENTO_DE_EXEMPLO)}, a reserva fica com ${emReais(Math.floor(RECEBIMENTO_DE_EXEMPLO * reserva.percentual / 100))}.</p>` : ''}
  </div>

  <h2>Evolução (6 meses)</h2>
  <div class="card chart">${graficoDeLinha(pontos, COR.verde)}</div>
  <h2>Histórico de movimentações</h2>
  ${listaDoHistorico(historico, 'reserva', 'Nenhuma movimentação ainda.')}`;
}
