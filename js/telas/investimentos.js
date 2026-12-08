// Investimentos: meta mensal, percentual automático, carteira cadastrada à mão, aportes e evolução.
import { listar, obter, configuracoes, salvar, salvarConfiguracoes } from '../dados/estado.js';
import { saldos, situacaoDosInvestimentos, situacaoDaReserva, historicoDaConta } from '../financas/index.js';
import { emReais, emPercentual, hoje, gerarId, escaparHtml, lerDinheiro, somarMeses, inicioDoMes, periodo, MESES_CURTOS } from '../utilidades.js';
import { registrarAcoes, registrarAcoesDeMudanca, abrirFolha, confirmar, avisar, barraDoTopo, barraDeProgresso, linhaDeValor, icone, campoDinheiro, campoTexto, campoSelecao, campoAreaDeTexto, graficoDeLinha } from '../interface/index.js';
import { COR } from '../cores.js';
import { listaDoHistorico } from './movimentacoes.js';

const TIPOS_DE_INVESTIMENTO = ['Renda fixa', 'Tesouro Direto', 'CDB / LCI / LCA', 'Poupança', 'Ações', 'Fundos imobiliários', 'Fundos', 'Criptomoedas', 'Previdência', 'Outro'];
const MESES_NO_GRAFICO = 12;

registrarAcoes({
  'investimentos-meta': async () => {
    const meta = lerDinheiro(document.querySelector('#investimentos-meta').value);
    if (isNaN(meta) || meta < 0) return avisar('Meta inválida');
    await salvarConfiguracoes({ metaInvestMensal: meta }, `Meta mensal de investimentos definida: ${emReais(meta)}`);
    avisar('Meta atualizada');
  },
  'investimentos-novo': () => abrirFormularioDeInvestimento(null),
  'investimentos-editar': elemento => abrirFormularioDeInvestimento(obter('investments', elemento.dataset.id)),
});
registrarAcoesDeMudanca({
  'investimentos-padrao': async elemento => {
    await salvarConfiguracoes({ investPadraoId: elemento.value || null }, `Investimento padrão dos aportes automáticos: ${obter('investments', elemento.value)?.nome || 'Geral'}`);
    avisar('Investimento padrão atualizado');
  },
});

export function renderizar() {
  const saldo = saldos(), investimentos = situacaoDosInvestimentos(saldo), reserva = situacaoDaReserva(saldo), historico = historicoDaConta('invest');
  const carteira = listar('investments').sort((a, b) => a.nome.localeCompare(b.nome));
  const pontos = [];
  for (let i = MESES_NO_GRAFICO - 1; i >= 0; i--) {
    const mes = periodo('mes', somarMeses(inicioDoMes(hoje()), -i));
    pontos.push({ curto: MESES_CURTOS[+mes.inicio.slice(5, 7) - 1], valor: saldos(mes.fim).invest });
  }
  const semInvestimentoDefinido = investimentos.porInvestimento.geral || 0;

  return `${barraDoTopo('Investimentos', '#/mais', `<button class="btn primary sm" data-acao="investimentos-novo">${icone('adicionar', 16)} Investimento</button>`)}
  <div class="card hero">
    <div class="label">Total investido</div><div class="big num">${emReais(investimentos.total)}</div>
    ${investimentos.meta ? `${barraDeProgresso(investimentos.aportesNoMes / investimentos.meta, 'var(--blue)')}<div class="between mt-xs small"><span>Aportes no mês: ${emReais(investimentos.aportesNoMes)}</span><span>meta ${emReais(investimentos.meta)}</span></div>` : `<div class="dim small">Aportes no mês: ${emReais(investimentos.aportesNoMes)}</div>`}
  </div>
  <div class="row mt"><button class="btn primary" data-acao="movimentacao-nova" data-tipo="inv-aporte">Aporte</button><button class="btn" data-acao="movimentacao-nova" data-tipo="inv-ret">Resgate</button><button class="btn" data-acao="movimentacao-nova" data-tipo="inv-rend">Rendimento</button></div>
  ${!reserva.completa ? `<div class="alert warn mt">${icone('escudo', 17)}<span>Sua reserva de emergência ainda não está completa${reserva.meta ? ` (faltam ${emReais(reserva.falta)})` : ''}. Priorize a reserva antes de aumentar os aportes.</span></div>` : ''}

  <h2>Configuração</h2>
  <div class="card">
    <div class="row-end">${campoDinheiro('meta', 'Meta mensal de aportes', investimentos.meta, 'id="investimentos-meta"')}<button class="btn" data-acao="investimentos-meta">Salvar</button></div>
    ${linhaDeValor('Percentual automático dos recebimentos', investimentos.percentual ? emPercentual(investimentos.percentual) : 'nenhum')}
    <p class="dim small">Altere o percentual em <a href="#/distribuicao">Distribuição dos ganhos</a>.</p>
    <label class="field mt"><span>Aportes automáticos vão para</span><select data-ao-mudar="investimentos-padrao"><option value="">Geral / não especificado</option>${carteira.map(investimento => `<option value="${investimento.id}" ${configuracoes().investPadraoId === investimento.id ? 'selected' : ''}>${escaparHtml(investimento.nome)}</option>`).join('')}</select></label>
  </div>

  <h2>Carteira</h2>
  <div class="list">${carteira.map(investimento => `<button class="row-item" data-acao="investimentos-editar" data-id="${investimento.id}"><span class="dot" style="background:var(--blue)"></span>
      <div class="main"><div class="t">${escaparHtml(investimento.nome)}</div><div class="s">${escaparHtml(investimento.tipo || '')}</div></div><div class="end"><div class="v num">${emReais(investimentos.porInvestimento[investimento.id] || 0)}</div></div></button>`).join('')}
    ${semInvestimentoDefinido || !carteira.length ? `<div class="row-item"><span class="dot" style="background:${COR.cinzaEscuro}"></span><div class="main"><div class="t">Geral / não especificado</div><div class="s">aportes sem investimento definido</div></div><div class="end"><div class="v num">${emReais(semInvestimentoDefinido)}</div></div></div>` : ''}</div>

  <h2>Evolução do patrimônio (12 meses)</h2>
  <div class="card chart">${graficoDeLinha(pontos, COR.azul)}</div>
  <h2>Histórico de aportes e resgates</h2>
  ${listaDoHistorico(historico, 'invest', 'Nenhum aporte registrado.')}`;
}

function abrirFormularioDeInvestimento(investimento) {
  const novo = !investimento, valores = investimento || { nome: '', tipo: TIPOS_DE_INVESTIMENTO[0], obs: '' };
  const botaoDeMovimentacao = (tipo, rotulo) => `<button type="button" class="btn sm" data-acao="movimentacao-nova" data-tipo="${tipo}" data-investimento="${valores.id}">${rotulo}</button>`;
  abrirFolha({
    titulo: novo ? 'Novo investimento' : 'Editar investimento',
    conteudo: `<form autocomplete="off">${campoTexto('nome', 'Nome', valores.nome, 'text', 'required placeholder="Ex.: Tesouro Selic 2029"')}
      ${campoSelecao('tipo', 'Tipo', TIPOS_DE_INVESTIMENTO.map(tipo => [tipo, tipo]), valores.tipo)}${campoAreaDeTexto('obs', 'Observações', valores.obs)}
      ${novo ? '' : `<div class="card mb">${linhaDeValor('Saldo atual', emReais(saldos().porInvestimento[valores.id] || 0))}</div>
        <div class="row mb">${botaoDeMovimentacao('inv-aporte', 'Aporte')}${botaoDeMovimentacao('inv-ret', 'Resgate')}${botaoDeMovimentacao('inv-rend', 'Rendimento')}${botaoDeMovimentacao('inv-perda', 'Perda')}</div>`}
      <button class="btn primary block">${novo ? 'Cadastrar' : 'Salvar'}</button>
      ${novo ? '' : '<button type="button" class="btn danger block mt" data-excluir>Excluir investimento</button>'}</form>`,
    aoMontar(corpo, fechar) {
      const form = corpo.querySelector('form'), campos = form.elements;
      form.querySelector('[data-excluir]')?.addEventListener('click', async () => {
        const movimentacoes = listar('moves').filter(movimentacao => movimentacao.investId === investimento.id);
        if (!(await confirmar(`Excluir "${investimento.nome}"? ${movimentacoes.length ? 'As movimentações dele passam para "Geral" (o total investido não muda).' : ''}`, { botao: 'Excluir', perigo: true }))) return;
        const operacoes = [{ tabela: 'investments', excluir: investimento.id }, ...movimentacoes.map(movimentacao => ({ tabela: 'moves', gravar: { ...movimentacao, investId: null } }))];
        if (configuracoes().investPadraoId === investimento.id) operacoes.push({ tabela: 'settings', gravar: { ...configuracoes(), investPadraoId: null } });
        await salvar(operacoes, `Investimento excluído: ${investimento.nome}`);
        await fechar();
        avisar('Investimento excluído');
      });
      form.onsubmit = async ev => {
        ev.preventDefault();
        const nome = campos.nome.value.trim();
        if (!nome) return avisar('Informe o nome');
        const registro = { ...(investimento || {}), id: investimento?.id || gerarId(), nome, tipo: campos.tipo.value, obs: campos.obs.value.trim(), createdAt: investimento?.createdAt || new Date().toISOString() };
        await salvar([{ tabela: 'investments', gravar: registro }], `${novo ? 'Investimento cadastrado' : 'Investimento editado'}: ${nome} (${registro.tipo})`);
        await fechar();
        avisar('Salvo');
      };
    },
  });
}
