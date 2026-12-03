// Etapa 03 | Componentes reutilizáveis.
// Tudo é montado com createElement/textContent: nenhum texto vindo do banco
// é interpretado como HTML (proteção contra XSS).

import { classeEstado } from './regras/estados-os.js';

/** Cria elemento: h('div', {class: 'x', onclick: fn}, 'texto', outroNo) */
export function h(tag, atributos, ...filhos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(atributos || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'class') el.className = v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'value' && (tag === 'input' || tag === 'textarea' || tag === 'select')) el.value = v;
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, String(v));
  }
  adicionar(el, filhos);
  if (tag === 'select' && atributos && atributos.value !== undefined) el.value = atributos.value;
  return el;
}

function adicionar(el, filhos) {
  for (const f of filhos.flat(Infinity)) {
    if (f === null || f === undefined || f === false) continue;
    el.appendChild(f instanceof Node ? f : document.createTextNode(String(f)));
  }
}

export function limpar(el, ...novos) {
  el.replaceChildren();
  adicionar(el, novos);
  return el;
}

let contador = 0;
const novoId = (p) => `${p}-${++contador}`;

export function link(href, texto, attrs = {}) {
  return h('a', { href, 'data-link': true, ...attrs }, texto);
}

export function botao(texto, aoClicar, { tipo = '', submit = false, pequeno = false, rotulo, desabilitado } = {}) {
  return h('button', {
    type: submit ? 'submit' : 'button', class: `botao ${tipo} ${pequeno ? 'pequeno' : ''}`.trim(),
    onclick: aoClicar, 'aria-label': rotulo, disabled: desabilitado
  }, texto);
}

/** Executa ação assíncrona com o botão travado (evita clique duplo e envio repetido). */
export async function comBotao(btn, acao) {
  if (btn.getAttribute('aria-busy') === 'true') return undefined;
  btn.setAttribute('aria-busy', 'true');
  btn.disabled = true;
  try {
    return await acao();
  } finally {
    btn.removeAttribute('aria-busy');
    btn.disabled = false;
  }
}

/**
 * Campo de formulário com rótulo, ajuda e mensagem de erro ligados por aria.
 * tipo: text, number, date, email, password, textarea, select, checkbox
 */
export function campo({ nome, rotulo, tipo = 'text', valor = '', opcoes = [], obrigatorio = false, ajuda = '', erro = '', attrs = {} }) {
  const id = novoId(nome);
  const idAjuda = ajuda ? `${id}-ajuda` : null;
  const idErro = `${id}-erro`;
  const descr = [idAjuda, erro ? idErro : null].filter(Boolean).join(' ') || undefined;
  if (tipo === 'checkbox') {
    return h('div', { class: 'campo' },
      h('label', { class: 'caixa', for: id },
        h('input', { id, name: nome, type: 'checkbox', checked: !!valor, ...attrs }), ` ${rotulo}`),
      ajuda ? h('span', { class: 'ajuda', id: idAjuda }, ajuda) : null);
  }
  const comum = { id, name: nome, required: obrigatorio, 'aria-invalid': erro ? 'true' : undefined, 'aria-describedby': descr, ...attrs };
  let controle;
  if (tipo === 'textarea') controle = h('textarea', { ...comum, value: valor ?? '' });
  else if (tipo === 'select') {
    controle = h('select', comum,
      opcoes.map((o) => {
        const [v, t] = Array.isArray(o) ? o : [o, o];
        return h('option', { value: v }, t);
      }));
    controle.value = valor ?? '';
  } else controle = h('input', { ...comum, type: tipo, value: valor ?? '' });
  return h('div', { class: 'campo', dataset: { campo: nome } },
    h('label', { for: id }, rotulo, obrigatorio ? h('span', { 'aria-hidden': 'true' }, ' *') : null),
    ajuda ? h('span', { class: 'ajuda', id: idAjuda }, ajuda) : null,
    controle,
    h('span', { class: 'erro', id: idErro, role: erro ? 'alert' : undefined }, erro || ''));
}

/** Lê os campos de um formulário como objeto. */
export function lerFormulario(form) {
  const dados = {};
  for (const el of form.elements) {
    if (!el.name) continue;
    dados[el.name] = el.type === 'checkbox' ? el.checked : el.value;
  }
  return dados;
}

/** Mostra erros nos campos e põe o foco no primeiro. */
export function mostrarErros(form, erros) {
  let primeiro = null;
  for (const bloco of form.querySelectorAll('.campo')) {
    const ctl = bloco.querySelector('input, select, textarea');
    if (!ctl || !ctl.name) continue;
    const msg = erros[ctl.name] || '';
    const span = bloco.querySelector('.erro');
    if (span) {
      span.textContent = msg;
      if (msg) span.setAttribute('role', 'alert'); else span.removeAttribute('role');
      const ids = new Set((ctl.getAttribute('aria-describedby') || '').split(' ').filter(Boolean));
      if (msg) ids.add(span.id); else ids.delete(span.id);
      if (ids.size) ctl.setAttribute('aria-describedby', [...ids].join(' ')); else ctl.removeAttribute('aria-describedby');
    }
    if (msg) { ctl.setAttribute('aria-invalid', 'true'); primeiro = primeiro || ctl; } else ctl.removeAttribute('aria-invalid');
  }
  if (primeiro) primeiro.focus();
  return !primeiro;
}

export function aviso(tipo, ...conteudo) {
  return h('div', { class: `aviso ${tipo}`, role: tipo === 'erro' ? 'alert' : 'status' }, ...conteudo);
}

export function cartao(...conteudo) {
  return h('section', { class: 'cartao' }, ...conteudo);
}

export function cabecalho(sobretitulo, titulo, destaque, ...acoes) {
  return h('div', { class: 'cabecalho' },
    h('div', {}, h('p', { class: 'sobretitulo' }, sobretitulo), h('h1', {}, titulo, destaque ? h('strong', {}, ` ${destaque}`) : null)),
    acoes.length ? h('div', { class: 'acoes nao-imprimir' }, ...acoes) : null);
}

export function carregando(texto = 'Carregando…') {
  return h('div', { class: 'carregando', role: 'status', 'aria-live': 'polite' }, texto);
}

export function vazio(texto, ...acoes) {
  return h('div', { class: 'vazio' }, h('p', {}, texto), acoes.length ? h('div', { class: 'acoes', style: undefined }, ...acoes) : null);
}

export function selo(estado) {
  return h('span', { class: `selo ${classeEstado(estado)}` }, estado);
}

export function seloCompat(estado, rotulo) {
  return h('span', { class: `selo compat-${estado}` }, rotulo);
}

/**
 * Tabela com estado vazio.
 * colunas: [{titulo, valor: (linha)=>Node|string}]
 */
export function tabela(colunas, linhas, { vazioTexto = 'Nenhum registro encontrado.', aoClicar, legenda } = {}) {
  if (!linhas.length) return vazio(vazioTexto);
  return h('div', { class: 'tabela-rolagem' },
    h('table', {},
      legenda ? h('caption', { class: 'sr-only' }, legenda) : null,
      h('thead', {}, h('tr', {}, colunas.map((c) => h('th', { scope: 'col' }, c.titulo)))),
      h('tbody', {}, linhas.map((l) => h('tr', aoClicar ? { class: 'clicavel', onclick: (e) => { if (!e.target.closest('a,button')) aoClicar(l); } } : {},
        colunas.map((c) => h('td', {}, c.valor(l))))))));
}

export function listaDados(pares) {
  return h('dl', { class: 'lista-dados' }, pares.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v === null || v === undefined || v === '' ? '—' : v)]));
}

export function abas(itens, inicial = 0) {
  // itens: [{titulo, conteudo: () => Node}]
  const painel = h('div', { role: 'tabpanel' });
  const botoes = itens.map((it, i) => h('button', {
    role: 'tab', type: 'button', 'aria-selected': i === inicial ? 'true' : 'false',
    onclick: () => abrir(i)
  }, it.titulo));
  function abrir(i) {
    botoes.forEach((b, j) => b.setAttribute('aria-selected', j === i ? 'true' : 'false'));
    limpar(painel, itens[i].conteudo());
  }
  const barra = h('div', { class: 'abas', role: 'tablist' }, botoes);
  barra.addEventListener('keydown', (e) => {
    const atual = botoes.findIndex((b) => b.getAttribute('aria-selected') === 'true');
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const prox = (atual + (e.key === 'ArrowRight' ? 1 : -1) + botoes.length) % botoes.length;
      abrir(prox); botoes[prox].focus();
    }
  });
  abrir(inicial);
  return h('div', {}, barra, painel);
}

// ---------- Mensagens flutuantes (Etapa 03, passo 06) ----------
export function avisar(texto, tipo = 'ok', ms = 5000) {
  let area = document.querySelector('.avisos-flutuantes');
  if (!area) {
    area = h('div', { class: 'avisos-flutuantes', 'aria-live': 'polite' });
    document.body.appendChild(area);
  }
  const el = aviso(tipo, texto);
  area.appendChild(el);
  setTimeout(() => el.remove(), ms);
}

/** Mensagem de erro amigável: o que NÃO foi salvo + repetir com segurança. */
export function falha(erro, oQue = 'A operação') {
  const msg = erro && erro.message ? erro.message : String(erro);
  avisar(`${oQue} não foi concluída: ${msg}`, 'erro', 9000);
}

// ---------- Janela modal acessível ----------
export function modal(titulo, conteudo, { acoes = [] } = {}) {
  return new Promise((resolver) => {
    const anterior = document.activeElement;
    const idTitulo = novoId('modal');
    const fechar = (valor) => { fundo.remove(); document.removeEventListener('keydown', tecla); if (anterior) anterior.focus(); resolver(valor); };
    const caixa = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': idTitulo },
      h('h2', { id: idTitulo, tabindex: '-1' }, titulo),
      conteudo,
      h('div', { class: 'acoes' }, ...acoes.map((a) => botao(a.texto, async (e) => {
        if (a.aoClicar) {
          const r = await comBotao(e.currentTarget, () => a.aoClicar(caixa));
          if (r === false) return;
          fechar(r === undefined ? a.valor : r);
        } else fechar(a.valor);
      }, { tipo: a.tipo || '' })), botao('Cancelar', () => fechar(null))));
    const fundo = h('div', { class: 'modal-fundo', onclick: (e) => { if (e.target === fundo) fechar(null); } }, caixa);
    function tecla(e) {
      if (e.key === 'Escape') fechar(null);
      if (e.key === 'Tab') {
        const foc = [...caixa.querySelectorAll('button, input, select, textarea, a[href]')].filter((x) => !x.disabled);
        if (!foc.length) return;
        if (e.shiftKey && document.activeElement === foc[0]) { e.preventDefault(); foc[foc.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === foc[foc.length - 1]) { e.preventDefault(); foc[0].focus(); }
      }
    }
    document.addEventListener('keydown', tecla);
    document.body.appendChild(fundo);
    const primeiro = caixa.querySelector('input, select, textarea');
    (primeiro || caixa.querySelector('h2')).focus();
  });
}

export async function confirmar(titulo, texto, textoBotao = 'Confirmar', tipo = 'primario') {
  const r = await modal(titulo, h('p', {}, texto), { acoes: [{ texto: textoBotao, valor: true, tipo }] });
  return r === true;
}
