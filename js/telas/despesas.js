// Despesas: cadastro (fixas e variáveis, com recorrência) e vencimentos (cobranças geradas automaticamente).
import { listar, obter, salvar } from '../dados/estado.js';
import { FREQUENCIAS, equivalenteMensal, despesasEssenciaisPorMes, cobrancasAGerar, idDaCobranca, contasParaPagamento, nomeDaConta, saldos, listarCategoriasDeDespesa, categoriasParaEscolher, nomeDaCategoriaDeDespesa, corDaCategoriaDeDespesa } from '../financas/index.js';
import { emReais, quantidade, formatarData, hoje, periodo, dentroDoPeriodo, diaRelativo, somarDias, gerarId, escaparHtml, lerDinheiro, somar } from '../utilidades.js';
import { registrarAcoes, abrirFolha, confirmar, avisar, atualizarTela, seletorDePeriodo, acoesDoPeriodo, etiqueta, vazio, linhaDeValor, campoDinheiro, campoTexto, campoSelecao, caixaDeMarcacao, botaoAdicionar, seletorDeOpcoes, acrescentarOpcao, botaoDosValores } from '../interface/index.js';
import { abrirFormularioDeCategoriaDeDespesa } from './categorias.js';

const ABAS = [['vencimentos', 'Vencimentos'], ['cadastro', 'Cadastro']];

const filtros = { aba: 'vencimentos', periodo: 'mes', referencia: hoje(), categoria: 'todas' };

registrarAcoes({
  ...acoesDoPeriodo('despesas', filtros),
  'despesas-aba': elemento => { filtros.aba = elemento.dataset.valor; atualizarTela(); },
  'despesas-categoria': elemento => { filtros.categoria = elemento.dataset.valor; atualizarTela(); },
  'despesas-nova': () => abrirFormularioDeDespesa(null),
  'despesas-editar': elemento => abrirFormularioDeDespesa(obter('expenses', elemento.dataset.id)),
  'cobranca-abrir': elemento => abrirCobranca(obter('bills', elemento.dataset.id)),
});

const porVencimento = (a, b) => a.venc.localeCompare(b.venc);
const cobrancasPendentesDa = despesa => listar('bills').filter(cobranca => cobranca.expenseId === despesa.id && cobranca.status === 'pendente');

/** Linha de uma cobrança (despesas, tela inicial e previsão) */
export function linhaDaCobranca(cobranca) {
  const atrasada = cobranca.status === 'pendente' && cobranca.venc < hoje();
  const paga = cobranca.status === 'paga';
  return `<button class="row-item" data-acao="cobranca-abrir" data-id="${cobranca.id}">
    <span class="dot" style="background:${corDaCategoriaDeDespesa(cobranca.categoriaId)}"></span>
    <div class="main"><div class="t">${escaparHtml(cobranca.nome)}</div>
    <div class="s">${escaparHtml(nomeDaCategoriaDeDespesa(cobranca.categoriaId))} · ${paga ? 'paga em ' + formatarData(cobranca.pagoEm) : (atrasada ? 'venceu ' : 'vence ') + diaRelativo(cobranca.venc)}</div></div>
    <div class="end"><div class="v num ${paga ? '' : atrasada ? 'neg' : ''}">${emReais(paga ? cobranca.pagoValor : cobranca.valor)}</div>${atrasada ? etiqueta('Atrasada', 'red') : paga ? etiqueta('Paga', 'green') : etiqueta('A pagar', 'amber')}</div></button>`;
}

function abaDeVencimentos() {
  const dataHoje = hoje(), p = periodo(filtros.periodo, filtros.referencia);
  const daCategoria = cobranca => filtros.categoria === 'todas' || (cobranca.categoriaId || 'sem') === filtros.categoria;
  const cobrancas = listar('bills').filter(daCategoria);
  const atrasadas = cobrancas.filter(cobranca => cobranca.status === 'pendente' && cobranca.venc < dataHoje).sort(porVencimento);
  const doPeriodo = cobrancas.filter(cobranca => dentroDoPeriodo(cobranca.venc, p));
  const aPagar = doPeriodo.filter(cobranca => cobranca.status === 'pendente' && cobranca.venc >= dataHoje).sort(porVencimento);
  const pagas = doPeriodo.filter(cobranca => cobranca.status === 'paga').sort((a, b) => b.pagoEm.localeCompare(a.pagoEm));
  const total = somar(doPeriodo, cobranca => (cobranca.status === 'paga' ? cobranca.pagoValor : cobranca.valor));
  // Filtro: as categorias que aparecem nas contas, na ordem do cadastro (excluídas e "Sem categoria" no fim)
  const usadas = new Set(listar('bills').map(cobranca => cobranca.categoriaId || 'sem'));
  const naOrdem = listarCategoriasDeDespesa().map(categoria => categoria.id).filter(id => usadas.has(id));
  const categorias = [...naOrdem, ...[...usadas].filter(id => id !== 'sem' && !naOrdem.includes(id)), ...(usadas.has('sem') ? ['sem'] : [])]
    .map(id => [id, id === 'sem' ? 'Sem categoria' : nomeDaCategoriaDeDespesa(id)]);
  return `${seletorDePeriodo(filtros, 'despesas')}
  ${categorias.length > 1 ? `<div class="chips mt">${[['todas', 'Todas'], ...categorias].map(([valor, rotulo]) =>
    `<button class="chip ${filtros.categoria === valor ? 'on' : ''}" data-acao="despesas-categoria" data-valor="${escaparHtml(valor)}">${escaparHtml(rotulo)}</button>`).join('')}</div>` : ''}
  <div class="grid3 mt">
    <div class="card stat"><div class="label">Total</div><div class="val num">${emReais(total)}</div></div>
    <div class="card stat"><div class="label">Pago</div><div class="val num pos">${emReais(somar(pagas, cobranca => cobranca.pagoValor))}</div></div>
    <div class="card stat"><div class="label">A pagar</div><div class="val num warn">${emReais(somar(doPeriodo.filter(cobranca => cobranca.status === 'pendente'), cobranca => cobranca.valor))}</div></div>
  </div>
  ${atrasadas.length ? `<h2 class="neg">Atrasadas <span class="num">${emReais(somar(atrasadas, cobranca => cobranca.valor))}</span></h2><div class="list">${atrasadas.map(linhaDaCobranca).join('')}</div>` : ''}
  <h2>A pagar</h2><div class="list">${aPagar.length ? aPagar.map(linhaDaCobranca).join('') : vazio('Nenhuma conta a pagar neste período.')}</div>
  <h2>Pagas</h2><div class="list">${pagas.length ? pagas.map(linhaDaCobranca).join('') : vazio('Nenhuma conta paga neste período.')}</div>`;
}

function abaDeCadastro() {
  const despesas = listar('expenses').sort((a, b) => (b.ativo - a.ativo) || a.nome.localeCompare(b.nome));
  const ativas = despesas.filter(despesa => despesa.ativo);
  return `<div class="grid2 mt">
    <div class="card stat"><div class="label">Fixas por mês</div><div class="val num">${emReais(somar(ativas, equivalenteMensal))}</div><div class="foot">equivalente mensal</div></div>
    <div class="card stat"><div class="label">Essenciais por mês</div><div class="val num">${emReais(despesasEssenciaisPorMes())}</div><div class="foot">base da reserva</div></div></div>
  <h2>Despesas cadastradas</h2>
  <div class="list">${despesas.length ? despesas.map(despesa => {
    const proxima = cobrancasPendentesDa(despesa).sort(porVencimento)[0];
    return `<button class="row-item" data-acao="despesas-editar" data-id="${despesa.id}"><div class="main"><div class="t">${escaparHtml(despesa.nome)}</div>
      <div class="s">${FREQUENCIAS[despesa.freq]} · ${escaparHtml(nomeDaCategoriaDeDespesa(despesa.categoriaId))}${proxima ? ' · próximo ' + formatarData(proxima.venc) : ''}</div></div>
      <div class="end"><div class="v num">${emReais(despesa.valor)}</div>${!despesa.ativo ? etiqueta('Inativa') : despesa.essencial ? etiqueta('Essencial', 'blue') : ''}</div></button>`;
  }).join('') : vazio('Nenhuma despesa cadastrada. Toque em + Despesa para cadastrar a primeira.')}</div>
  <a class="link-discreto mt" href="#/categorias">Minhas categorias de despesas</a>`;
}

export function renderizar() {
  return `<div class="top"><h1 class="grow">Despesas</h1>${botaoDosValores()}${botaoAdicionar('despesas-nova', 'Despesa')}</div>
  <div class="seg">${ABAS.map(([aba, rotulo]) => `<button class="${filtros.aba === aba ? 'on' : ''}" data-acao="despesas-aba" data-valor="${aba}">${rotulo}</button>`).join('')}</div>
  <div class="mt">${filtros.aba === 'vencimentos' ? abaDeVencimentos() : abaDeCadastro()}</div>`;
}

// ---------- Formulário de despesa ----------
/** Como a pergunta "se repete?" aparece no formulário (nas listas continua "Mensal", "Única"…) */
const REPETICOES = [['unica', 'Não, só esta vez'], ['mensal', 'Todo mês'], ['semanal', 'Toda semana'], ['anual', 'Todo ano']];

/**
 * Despesa nova já vem como gasto feito agora: não se repete e "Já paguei" marcado, então o saldo desconta na hora.
 * Conta que volta todo mês (aluguel, luz) é escolhida em "Mais detalhes", junto com o resto do que é opcional.
 */
export function abrirFormularioDeDespesa(despesa) {
  const nova = !despesa;
  const valores = despesa || { nome: '', valor: null, categoriaId: null, inicio: hoje(), freq: 'unica', conta: 'livre', essencial: true, ativo: true };
  const categorias = categoriasParaEscolher(valores.categoriaId);
  const opcoesDeCategoria = [{ valor: '', rotulo: 'Sem categoria' }, ...categorias.map(categoria => ({ valor: categoria.id, rotulo: categoria.nome, cor: categoria.cor }))];
  const conteudo = `<form autocomplete="off">
    ${campoTexto('nome', 'O que é a despesa', valores.nome, 'text', 'required placeholder="Ex.: Gasolina, mercado, conta de luz"')}
    ${campoDinheiro('valor', 'Valor', valores.valor, 'required')}
    ${seletorDeOpcoes('categoriaId', 'Categoria', opcoesDeCategoria, valores.categoriaId || '', 'Nova categoria')}
    ${categorias.length ? '' : '<p class="dim small mb">Você ainda não tem categorias. Toque em <b>+ Nova categoria</b> para criar uma (ex.: Aluguel, Alimentação).</p>'}
    ${campoTexto('inicio', nova ? 'Data' : 'Primeiro vencimento', valores.inicio, 'date', 'required')}
    ${nova ? caixaDeMarcacao('paga', 'Já paguei', true) : ''}
    <details class="mais-detalhes" ${nova ? '' : 'open'}>
      <summary>Mais detalhes <em>(opcional)</em><small>Conta que se repete (aluguel, luz), de onde sai o dinheiro e reserva de emergência</small></summary>
      ${campoSelecao('freq', 'Essa conta se repete?', REPETICOES, valores.freq)}
      ${nova ? '<p class="dim small mb">Conta que volta todo mês? Escolha “Todo mês”, coloque a data do vencimento e desmarque “Já paguei” se ainda não pagou.</p>' : ''}
      ${campoSelecao('conta', 'Pagar com', contasParaPagamento(), valores.conta || 'livre')}
      ${caixaDeMarcacao('essencial', 'Despesa essencial (entra no cálculo da reserva de emergência)', valores.essencial)}
    </details>
    ${nova ? '' : caixaDeMarcacao('ativo', 'Ativa (gerar as próximas cobranças)', valores.ativo)}
    ${nova ? '' : '<p class="hint">Alterar valor atualiza as cobranças pendentes futuras. Alterar vencimento ou frequência recria as cobranças pendentes a partir da nova data. Cobranças pagas não mudam.</p>'}
    <button class="btn primary block">${nova ? 'Cadastrar despesa' : 'Salvar alterações'}</button>
    ${nova ? '' : '<button type="button" class="btn danger block mt" data-excluir>Excluir despesa</button>'}</form>`;

  abrirFolha({
    titulo: nova ? 'Nova despesa' : 'Editar despesa', conteudo,
    aoMontar(corpo, fechar) {
      const form = corpo.querySelector('form'), campos = form.elements;
      // Data no futuro ainda não foi paga: desmarca "Já paguei" (a não ser que a pessoa já tenha mexido nele)
      if (nova) {
        let pagaMexida = false;
        campos.paga.addEventListener('change', () => { pagaMexida = true; });
        campos.inicio.addEventListener('change', () => { if (!pagaMexida && campos.inicio.value) campos.paga.checked = campos.inicio.value <= hoje(); });
      }
      // "+ Nova categoria": cria a categoria sem sair do formulário e já deixa ela escolhida
      form.querySelector('[data-nova-opcao]').addEventListener('click', () => abrirFormularioDeCategoriaDeDespesa(null, {
        aoSalvar: categoria => acrescentarOpcao(form, 'categoriaId', { valor: categoria.id, rotulo: categoria.nome, cor: categoria.cor }),
      }));
      form.querySelector('[data-excluir]')?.addEventListener('click', async () => {
        const pendentes = cobrancasPendentesDa(despesa);
        if (!(await confirmar(`Excluir "${despesa.nome}"? ${pendentes.length === 1 ? 'A cobrança que ainda não foi paga será removida.' : `${quantidade(pendentes.length, 'cobrança', 'cobranças')} que ainda não foram pagas serão removidas.`} As já pagas continuam no histórico.`, { botao: 'Excluir', perigo: true }))) return;
        await salvar([{ tabela: 'expenses', excluir: despesa.id }, ...pendentes.map(cobranca => ({ tabela: 'bills', excluir: cobranca.id }))], `Despesa excluída: ${despesa.nome} (${emReais(despesa.valor)}, ${FREQUENCIAS[despesa.freq]})`);
        await fechar();
        avisar('Despesa excluída');
      });
      form.onsubmit = async ev => {
        ev.preventDefault();
        const nome = campos.nome.value.trim(), valor = lerDinheiro(campos.valor.value);
        if (!nome) return avisar('Informe o nome');
        if (!(valor > 0)) return avisar('Informe um valor maior que zero');
        if (!campos.inicio.value) return avisar('Informe o vencimento');
        const agora = new Date().toISOString(), dataHoje = hoje();
        const registro = {
          ...(despesa || {}), id: despesa?.id || gerarId(), nome, valor, categoriaId: new FormData(form).get('categoriaId') || null, inicio: campos.inicio.value, freq: campos.freq.value, conta: campos.conta.value,
          essencial: campos.essencial.checked, ativo: nova ? true : campos.ativo.checked, createdAt: despesa?.createdAt || agora, updatedAt: agora,
        };
        if (nova) registro.geradoAte = null;
        const operacoes = [{ tabela: 'expenses', gravar: registro }];
        let mensagem = `${nova ? 'Despesa cadastrada' : 'Despesa editada'}: ${nome}, ${emReais(valor)} (${FREQUENCIAS[registro.freq]}, ${nomeDaCategoriaDeDespesa(registro.categoriaId)}, vencimento ${formatarData(registro.inicio)})`;
        if (!nova) {
          if (despesa.valor !== valor) mensagem += `; valor anterior ${emReais(despesa.valor)}`;
          const pendentes = cobrancasPendentesDa(despesa);
          const mudouOCalendario = despesa.inicio !== registro.inicio || despesa.freq !== registro.freq;
          if (mudouOCalendario) {
            // Recria as cobranças pendentes a partir da nova data
            pendentes.forEach(cobranca => operacoes.push({ tabela: 'bills', excluir: cobranca.id }));
            registro.geradoAte = null;
          } else {
            // Reativada: não cria as cobranças do período em que ficou inativa
            const ontem = somarDias(dataHoje, -1);
            if (!despesa.ativo && registro.ativo && (registro.geradoAte || '') < ontem) registro.geradoAte = ontem;
            for (const cobranca of pendentes) {
              if (!registro.ativo && cobranca.venc > dataHoje) { operacoes.push({ tabela: 'bills', excluir: cobranca.id }); continue; }
              const atualizada = { ...cobranca, nome: registro.nome, categoriaId: registro.categoriaId, conta: registro.conta };
              if (cobranca.venc >= dataHoje) atualizada.valor = valor;
              operacoes.push({ tabela: 'bills', gravar: atualizada });
            }
          }
        }
        await salvar(operacoes, mensagem);
        const novasCobrancas = cobrancasAGerar();
        if (novasCobrancas.length) await salvar(novasCobrancas);
        const paga = nova && campos.paga.checked;
        if (paga) {
          // Gasto de um dia que já passou foi pago naquele dia (o saldo daquela data também desconta)
          const pagoEm = registro.inicio < dataHoje ? registro.inicio : dataHoje;
          const primeira = obter('bills', idDaCobranca(registro, registro.inicio));
          if (primeira) await salvar([{ tabela: 'bills', gravar: { ...primeira, status: 'paga', pagoEm, pagoValor: primeira.valor, conta: registro.conta } }], `Despesa paga: ${nome}, ${emReais(primeira.valor)} em ${formatarData(pagoEm)}`);
        }
        await fechar();
        avisar(!nova ? 'Despesa atualizada' : paga ? 'Despesa paga: já saiu do saldo' : 'Despesa cadastrada');
      };
    },
  });
}

// ---------- Cobrança: pagar, desfazer, editar, excluir ----------
export function abrirCobranca(cobranca) {
  if (!cobranca) return;
  const despesa = obter('expenses', cobranca.expenseId), paga = cobranca.status === 'paga', atrasada = !paga && cobranca.venc < hoje();
  const detalhes = `<div class="card mb">${linhaDeValor('Despesa', escaparHtml(cobranca.nome))}${linhaDeValor('Categoria', escaparHtml(nomeDaCategoriaDeDespesa(cobranca.categoriaId)))}${linhaDeValor('Vencimento', formatarData(cobranca.venc) + (atrasada ? ' <span class="neg">(atrasada)</span>' : ''))}
    ${despesa ? linhaDeValor('Frequência', FREQUENCIAS[despesa.freq]) : ''}${linhaDeValor('Valor', emReais(cobranca.valor), 'total')}
    ${paga ? linhaDeValor('Pago em', formatarData(cobranca.pagoEm)) + linhaDeValor('Valor pago', emReais(cobranca.pagoValor)) + linhaDeValor('Pago com', escaparHtml(nomeDaConta(cobranca.conta))) : ''}</div>`;
  const conteudo = paga
    ? `${detalhes}<button class="btn block" data-desfazer>Desfazer pagamento</button><button class="btn danger block mt" data-excluir>Excluir cobrança</button>`
    : `${detalhes}<form data-pagar>
        <div class="row">${campoDinheiro('valor', 'Valor pago', cobranca.valor)}${campoTexto('data', 'Data do pagamento', hoje(), 'date', 'required')}</div>
        ${campoSelecao('conta', 'Pagar com', contasParaPagamento(), cobranca.conta || 'livre')}
        <button class="btn primary block">Confirmar pagamento</button></form>
      <details class="mt"><summary class="muted">Editar ou excluir esta cobrança</summary>
        <form data-editar class="mt"><div class="row">${campoDinheiro('valor', 'Valor', cobranca.valor)}${campoTexto('venc', 'Vencimento', cobranca.venc, 'date', 'required')}</div>
        <button class="btn block">Salvar cobrança</button></form>
        <button class="btn danger block mt" data-excluir>Excluir cobrança</button></details>`;

  abrirFolha({
    titulo: paga ? 'Conta paga' : 'Pagar conta', conteudo,
    aoMontar(corpo, fechar) {
      corpo.querySelector('[data-pagar]')?.addEventListener('submit', async ev => {
        ev.preventDefault();
        const campos = ev.target.elements, valor = lerDinheiro(campos.valor.value), conta = campos.conta.value;
        if (!(valor > 0)) return avisar('Informe o valor pago');
        const saldoDaConta = saldos()[conta] || 0;
        await salvar([{ tabela: 'bills', gravar: { ...cobranca, status: 'paga', pagoEm: campos.data.value, pagoValor: valor, conta } }], `Despesa paga: ${cobranca.nome}, ${emReais(valor)} em ${formatarData(campos.data.value)} (${nomeDaConta(conta)})`);
        await fechar();
        avisar(saldoDaConta < valor ? `Pago. Atenção: ${nomeDaConta(conta)} ficou negativo.` : 'Pagamento registrado');
      });
      corpo.querySelector('[data-editar]')?.addEventListener('submit', async ev => {
        ev.preventDefault();
        const campos = ev.target.elements, valor = lerDinheiro(campos.valor.value);
        if (!(valor > 0)) return avisar('Valor inválido');
        await salvar([{ tabela: 'bills', gravar: { ...cobranca, valor, venc: campos.venc.value } }], `Conta editada: ${cobranca.nome}, ${emReais(valor)}, vencimento ${formatarData(campos.venc.value)} (antes ${emReais(cobranca.valor)}, ${formatarData(cobranca.venc)})`);
        await fechar();
        avisar('Cobrança atualizada');
      });
      corpo.querySelector('[data-desfazer]')?.addEventListener('click', async () => {
        if (!(await confirmar('Desfazer o pagamento? A conta volta a ficar pendente e o saldo é recalculado.', { botao: 'Desfazer' }))) return;
        const pendente = { ...cobranca, status: 'pendente' };
        delete pendente.pagoEm; delete pendente.pagoValor;
        await salvar([{ tabela: 'bills', gravar: pendente }], `Pagamento desfeito: ${cobranca.nome}, ${emReais(cobranca.pagoValor)}`);
        await fechar();
        avisar('Pagamento desfeito');
      });
      corpo.querySelector('[data-excluir]')?.addEventListener('click', async () => {
        if (!(await confirmar(`Excluir esta cobrança de "${cobranca.nome}" (${formatarData(cobranca.venc)})? Ela não será recriada.`, { botao: 'Excluir', perigo: true }))) return;
        await salvar([{ tabela: 'bills', excluir: cobranca.id }], `Conta excluída: ${cobranca.nome}, ${emReais(cobranca.valor)}, vencimento ${formatarData(cobranca.venc)}${paga ? ' (estava paga)' : ''}`);
        await fechar();
        avisar('Cobrança excluída');
      });
    },
  });
}
