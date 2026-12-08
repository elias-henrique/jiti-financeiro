// Fontes de renda e atividades por diária (nomes e valores definidos pelo usuário).
import { all, get, commit } from '../store.js';
import * as F from '../finance.js';
import { fmt, uid, esc, parseMoney } from '../util.js';
import { onAct, openSheet, confirmBox, toast, topBar, badge, ico, input, select, checkbox, money } from '../ui.js';

onAct({
  'fo-new': el => openSourceForm(null, { tipo: el.dataset.tipo }),
  'fo-edit': el => openSourceForm(get('sources', el.dataset.id)),
});

/** Linha de uma fonte/atividade */
export function sourceRow(s) {
  const n = all('incomes').filter(i => i.sourceId === s.id).length;
  const sub = s.tipo === 'diaria' ? `Diária padrão ${fmt(s.diaria)}` : F.SRC_TIPO[s.tipo];
  return `<button class="row-item" data-act="fo-edit" data-id="${s.id}"><span class="dot" style="background:${s.cor}"></span>
    <div class="main"><div class="t">${esc(s.nome)}</div><div class="s">${esc(sub)} · ${n} lançamento(s)</div></div>
    <div class="end">${s.ativo === false ? badge('Inativa') : s.tipo === 'diaria' ? `<span class="v num">${fmt(s.diaria)}</span>` : ''}</div></button>`;
}

export function render() {
  const list = F.sources();
  const diarias = list.filter(s => s.tipo === 'diaria'), outras = list.filter(s => s.tipo !== 'diaria');
  return `${topBar('Fontes de renda', '#/mais', `<button class="btn primary sm" data-act="fo-new">${ico('plus', 16)} Fonte</button>`)}
  <h2>Atividades por diária <button class="btn sm" data-act="fo-new" data-tipo="diaria">+ Atividade</button></h2>
  <div class="list">${diarias.length ? diarias.map(sourceRow).join('') : '<div class="empty">Nenhuma atividade por diária. Adicione uma (ex.: Garçom, Diarista, Fotógrafo) para usar a agenda.</div>'}</div>
  <p class="dim small mt-xs">Cada atividade tem sua própria diária padrão, preenchida automaticamente nas diárias da agenda.</p>
  <h2>Outras fontes</h2>
  <div class="list">${outras.length ? outras.map(sourceRow).join('') : '<div class="empty">Nenhuma outra fonte.</div>'}</div>`;
}

export function openSourceForm(src, preset = {}) {
  const isNew = !src;
  const usadas = all('sources').map(s => s.cor);
  const s = src || { nome: '', tipo: preset.tipo || 'outro', diaria: 0, cor: F.COLORS.find(c => !usadas.includes(c)) || F.COLORS[4], ativo: true };
  const titulo = s.tipo === 'diaria' ? (isNew ? 'Nova atividade por diária' : 'Editar atividade') : (isNew ? 'Nova fonte de renda' : 'Editar fonte');
  openSheet({
    title: titulo,
    body: `<form autocomplete="off">${input('nome', 'Nome', s.nome, 'text', 'required data-autofocus placeholder="Ex.: Garçom, Diarista, Entregas, Freela…"')}
      ${select('tipo', 'Como você recebe', Object.entries(F.SRC_TIPO), s.tipo)}
      <div id="fo-diaria" ${s.tipo === 'diaria' ? '' : 'hidden'}>${money('diaria', 'Diária padrão', s.diaria ?? 0)}
        <p class="dim small mb">Preenchida automaticamente em cada nova diária desta atividade. Pode ser alterada em cada diária sem mudar o padrão.</p></div>
      <div class="field"><span>Cor</span><div class="colors">${F.COLORS.map(c => `<label><input type="radio" name="cor" value="${c}" ${c === s.cor ? 'checked' : ''}><i style="background:${c}"></i></label>`).join('')}</div></div>
      ${checkbox('ativo', 'Ativa (aparece ao lançar ganhos e diárias)', s.ativo !== false)}
      <button class="btn primary block">${isNew ? 'Criar' : 'Salvar'}</button>
      ${isNew ? '' : '<button type="button" class="btn danger block mt" data-del>Excluir</button>'}</form>`,
    onMount(el, close) {
      const form = el.querySelector('form'), f = form.elements;
      f.tipo.addEventListener('change', () => { el.querySelector('#fo-diaria').hidden = f.tipo.value !== 'diaria'; });
      form.querySelector('[data-del]')?.addEventListener('click', async () => {
        const usos = all('incomes').filter(i => i.sourceId === src.id).length + all('events').filter(e => F.eventSourceId(e) === src.id).length;
        if (usos) return toast('Ela já tem lançamentos ou diárias. Desative-a em vez de excluir.');
        if (!(await confirmBox(`Excluir "${src.nome}"?`, { ok: 'Excluir', danger: true }))) return;
        await commit([{ s: 'sources', del: src.id }], `Fonte de renda excluída: ${src.nome}`);
        await close();
      });
      form.onsubmit = async ev => {
        ev.preventDefault();
        const nome = f.nome.value.trim(), tipo = f.tipo.value;
        if (!nome) return toast('Informe o nome');
        const n = { ...(src || {}), id: src?.id || uid(), nome, tipo, cor: f.cor.value, ativo: f.ativo.checked, ordem: src?.ordem ?? all('sources').length };
        let msg = `${isNew ? 'Fonte de renda criada' : 'Fonte de renda editada'}: ${nome} (${F.SRC_TIPO[tipo]})`;
        if (tipo === 'diaria') {
          const d = parseMoney(f.diaria.value);
          if (isNaN(d) || d < 0) return toast('Diária padrão inválida');
          n.diaria = d;
          msg += ` — diária padrão ${fmt(d)}${src?.diaria != null && src.diaria !== d ? ` (antes ${fmt(src.diaria)})` : ''}`;
        }
        await commit([{ s: 'sources', put: n }], msg);
        await close();
        toast('Salvo');
      };
    },
  });
}
