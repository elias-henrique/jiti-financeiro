// Fontes de renda e atividades por diária (nomes e valores definidos pelo usuário).
import { listar, obter, salvar } from '../dados/estado.js';
import { TIPOS_DE_FONTE, listarFontes, atividadeDoEvento } from '../financas/index.js';
import { emReais, gerarId, escaparHtml, lerDinheiro } from '../utilidades.js';
import { registrarAcoes, abrirFolha, confirmar, avisar, barraDoTopo, etiqueta, vazio, icone, campoTexto, campoSelecao, caixaDeMarcacao, campoDinheiro, seletorDeCor } from '../interface/index.js';
import { COR, primeiraCorLivre } from '../cores.js';

registrarAcoes({
  'fonte-nova': elemento => abrirFormularioDeFonte(null, { tipo: elemento.dataset.tipo }),
  'fonte-editar': elemento => abrirFormularioDeFonte(obter('sources', elemento.dataset.id)),
});

const lancamentosDa = fonte => listar('incomes').filter(ganho => ganho.sourceId === fonte.id).length;

/** Linha de uma fonte ou atividade (fontes e configurações) */
export function linhaDaFonte(fonte) {
  const detalhe = fonte.tipo === 'diaria' ? `Diária padrão ${emReais(fonte.diaria)}` : TIPOS_DE_FONTE[fonte.tipo];
  return `<button class="row-item" data-acao="fonte-editar" data-id="${fonte.id}"><span class="dot" style="background:${fonte.cor}"></span>
    <div class="main"><div class="t">${escaparHtml(fonte.nome)}</div><div class="s">${escaparHtml(detalhe)} · ${lancamentosDa(fonte)} lançamento(s)</div></div>
    <div class="end">${fonte.ativo === false ? etiqueta('Inativa') : fonte.tipo === 'diaria' ? `<span class="v num">${emReais(fonte.diaria)}</span>` : ''}</div></button>`;
}

export function renderizar() {
  const fontes = listarFontes();
  const diarias = fontes.filter(fonte => fonte.tipo === 'diaria'), outras = fontes.filter(fonte => fonte.tipo !== 'diaria');
  return `${barraDoTopo('Fontes de renda', '#/mais', `<button class="btn primary sm" data-acao="fonte-nova">${icone('adicionar', 16)} Fonte</button>`)}
  <h2>Atividades por diária <button class="btn sm" data-acao="fonte-nova" data-tipo="diaria">+ Atividade</button></h2>
  <div class="list">${diarias.length ? diarias.map(linhaDaFonte).join('') : vazio('Nenhuma atividade por diária. Adicione uma (ex.: Garçom, Diarista, Fotógrafo) para usar a agenda.')}</div>
  <p class="dim small mt-xs">Cada atividade tem sua própria diária padrão, preenchida automaticamente nas diárias da agenda.</p>
  <h2>Outras fontes</h2>
  <div class="list">${outras.length ? outras.map(linhaDaFonte).join('') : vazio('Nenhuma outra fonte.')}</div>`;
}

/** Cadastro e edição de uma fonte. inicial: { tipo } para uma fonte nova */
export function abrirFormularioDeFonte(fonte, inicial = {}) {
  const nova = !fonte;
  const valores = fonte || { nome: '', tipo: inicial.tipo || 'outro', diaria: 0, cor: primeiraCorLivre(listar('sources').map(outra => outra.cor), COR.turquesa), ativo: true };
  const titulo = valores.tipo === 'diaria' ? (nova ? 'Nova atividade por diária' : 'Editar atividade') : (nova ? 'Nova fonte de renda' : 'Editar fonte');
  abrirFolha({
    titulo,
    conteudo: `<form autocomplete="off">${campoTexto('nome', 'Nome', valores.nome, 'text', 'required data-foco placeholder="Ex.: Garçom, Diarista, Entregas, Freela…"')}
      ${campoSelecao('tipo', 'Como você recebe', Object.entries(TIPOS_DE_FONTE), valores.tipo)}
      <div id="fonte-diaria" ${valores.tipo === 'diaria' ? '' : 'hidden'}>${campoDinheiro('diaria', 'Diária padrão', valores.diaria ?? 0)}
        <p class="dim small mb">Preenchida automaticamente em cada nova diária desta atividade. Pode ser alterada em cada diária sem mudar o padrão.</p></div>
      ${seletorDeCor(valores.cor)}
      ${caixaDeMarcacao('ativo', 'Ativa (aparece ao lançar ganhos e diárias)', valores.ativo !== false)}
      <button class="btn primary block">${nova ? 'Criar' : 'Salvar'}</button>
      ${nova ? '' : '<button type="button" class="btn danger block mt" data-excluir>Excluir</button>'}</form>`,
    aoMontar(corpo, fechar) {
      const form = corpo.querySelector('form'), campos = form.elements;
      campos.tipo.addEventListener('change', () => { corpo.querySelector('#fonte-diaria').hidden = campos.tipo.value !== 'diaria'; });
      form.querySelector('[data-excluir]')?.addEventListener('click', async () => {
        const usos = lancamentosDa(fonte) + listar('events').filter(evento => atividadeDoEvento(evento) === fonte.id).length;
        if (usos) return avisar('Ela já tem lançamentos ou diárias. Desative-a em vez de excluir.');
        if (!(await confirmar(`Excluir "${fonte.nome}"?`, { botao: 'Excluir', perigo: true }))) return;
        await salvar([{ tabela: 'sources', excluir: fonte.id }], `Fonte de renda excluída: ${fonte.nome}`);
        await fechar();
      });
      form.onsubmit = async ev => {
        ev.preventDefault();
        const nome = campos.nome.value.trim(), tipo = campos.tipo.value;
        if (!nome) return avisar('Informe o nome');
        const registro = { ...(fonte || {}), id: fonte?.id || gerarId(), nome, tipo, cor: campos.cor.value, ativo: campos.ativo.checked, ordem: fonte?.ordem ?? listar('sources').length };
        let mensagem = `${nova ? 'Fonte de renda criada' : 'Fonte de renda editada'}: ${nome} (${TIPOS_DE_FONTE[tipo]})`;
        if (tipo === 'diaria') {
          const diaria = lerDinheiro(campos.diaria.value);
          if (isNaN(diaria) || diaria < 0) return avisar('Diária padrão inválida');
          registro.diaria = diaria;
          mensagem += ` — diária padrão ${emReais(diaria)}${fonte?.diaria != null && fonte.diaria !== diaria ? ` (antes ${emReais(fonte.diaria)})` : ''}`;
        }
        await salvar([{ tabela: 'sources', gravar: registro }], mensagem);
        await fechar();
        avisar('Salvo');
      };
    },
  });
}
