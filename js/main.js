// Ponto de partida: escolhe o motor de dados, controla login e rotas.
import { h, limpar, link, carregando, aviso, botao } from './ui.js';
import { criarSupabase } from './dados/supabase.js';
import { criarDemo } from './dados/demo.js';
import { PAPEIS } from './regras/utilidades.js';

import * as painel from './paginas/painel.js';
import * as entrar from './paginas/entrar.js';
import * as equipamentos from './paginas/equipamentos.js';
import * as ordens from './paginas/ordens.js';
import * as ordem from './paginas/ordem.js';
import * as relatorio from './paginas/relatorio.js';
import * as pecas from './paginas/pecas.js';
import * as estoque from './paginas/estoque.js';
import * as relatorios from './paginas/relatorios.js';
import * as admin from './paginas/admin.js';
import * as ajuda from './paginas/ajuda.js';

const ROTAS = [
  ['/', painel.pagina, 'Painel'],
  ['/entrar', entrar.pagina, 'Entrar', { publica: true }],
  ['/equipamentos', equipamentos.lista, 'Equipamentos'],
  ['/equipamentos/novo', equipamentos.formulario, 'Cadastrar equipamento'],
  ['/equipamentos/:id', equipamentos.ficha, 'Equipamento'],
  ['/equipamentos/:id/editar', equipamentos.formulario, 'Editar equipamento'],
  ['/ordens', ordens.lista, 'Ordens de serviço'],
  ['/ordens/nova', ordens.nova, 'Nova ordem de serviço'],
  ['/ordens/:id', ordem.pagina, 'Ordem de serviço'],
  ['/ordens/:id/relatorio', relatorio.pagina, 'Relatório técnico'],
  ['/pecas', pecas.catalogo, 'Peças'],
  ['/pecas/compatibilidade', pecas.compatibilidade, 'Compatibilidade'],
  ['/estoque', estoque.pagina, 'Estoque'],
  ['/relatorios', relatorios.pagina, 'Relatórios'],
  ['/admin', admin.pagina, 'Administração', { papeis: ['admin', 'professor'] }],
  ['/ajuda', ajuda.pagina, 'Ajuda e segurança', { publica: true }]
].map(([padrao, render, titulo, opc = {}]) => ({
  padrao, render, titulo, ...opc,
  re: new RegExp(`^${padrao.replace(/:[a-z]+/g, '([^/]+)')}$`),
  chaves: (padrao.match(/:[a-z]+/g) || []).map((k) => k.slice(1))
}));

const MENU = [
  ['/', 'Painel'], ['/equipamentos', 'Equipamentos'], ['/ordens', 'Ordens de serviço'], ['/pecas', 'Peças'],
  ['/estoque', 'Estoque'], ['/relatorios', 'Relatórios'], ['/admin', 'Administração', ['admin', 'professor']], ['/ajuda', 'Ajuda']
];

const estado = { api: null, usuario: null, config: {} };
const raiz = document.getElementById('app');

async function carregarConfig() {
  try {
    const r = await fetch('/api/config', { headers: { Accept: 'application/json' } });
    if (!r.ok) return {};
    return await r.json();
  } catch {
    return {};
  }
}

export function navegar(caminho, { substituir = false } = {}) {
  if (substituir) history.replaceState({}, '', caminho); else history.pushState({}, '', caminho);
  renderizar();
}

function montarLayout(rotaAtual) {
  const u = estado.usuario;
  const menuId = 'menu-principal';
  const menu = h('nav', { class: 'menu', id: menuId, 'aria-label': 'Principal' },
    u ? MENU.filter(([, , papeis]) => !papeis || papeis.includes(u.papel)).map(([href, texto]) => {
      const ativo = href === '/' ? location.pathname === '/' : location.pathname.startsWith(href);
      return link(href, texto, { 'aria-current': ativo ? 'page' : undefined });
    }) : link('/ajuda', 'Ajuda'));
  const botaoMenu = h('button', { class: 'menu-botao', type: 'button', 'aria-expanded': 'false', 'aria-controls': menuId,
    onclick: (e) => { const aberto = menu.classList.toggle('aberto'); e.currentTarget.setAttribute('aria-expanded', String(aberto)); } }, 'Menu');
  const usuario = u ? h('div', { class: 'usuario oculto-celular' },
    h('span', {}, u.nome), h('span', { class: 'papel' }, PAPEIS[u.papel] || u.papel),
    botao('Sair', async () => { await estado.api.sair(); estado.usuario = null; navegar('/entrar'); }, { pequeno: true, tipo: '' })) : null;
  if (usuario) usuario.querySelector('button').classList.add('botao-claro');
  const topo = h('header', { class: 'topo' },
    h('div', { class: 'topo-linha' },
      h('a', { class: 'marca', href: '/', 'data-link': true }, h('img', { src: '/assets/icone.svg', alt: '', width: 34, height: 34 }), 'TECHLAB IA'),
      botaoMenu, menu, usuario));
  const faixa = estado.api.modo === 'demo'
    ? h('div', { class: 'faixa', role: 'note' }, 'MODO DEMONSTRAÇÃO: dados fictícios guardados só neste navegador. Nada aqui é seguro nem compartilhado.')
    : null;
  const conteudo = h('main', { id: 'conteudo', tabindex: '-1' }, carregando());
  const rodape = h('footer', { class: 'rodape' }, `TECHLAB IA 3.1 · ${rotaAtual ? rotaAtual.titulo : ''} · Sugestões da IA são apoio e exigem validação do técnico.`);
  limpar(raiz, h('a', { class: 'pular', href: '#conteudo' }, 'Pular para o conteúdo'), topo, faixa, conteudo, rodape);
  return conteudo;
}

async function renderizar() {
  const caminho = location.pathname.replace(/\/+$/, '') || '/';
  let rota = null; let params = {};
  for (const r of ROTAS) {
    const m = caminho.match(r.re);
    if (m) { rota = r; params = Object.fromEntries(r.chaves.map((k, i) => [k, decodeURIComponent(m[i + 1])])); break; }
  }
  if (!rota) {
    const c = montarLayout(null);
    limpar(c, aviso('alerta', 'Página não encontrada. '), link('/', 'Voltar ao painel'));
    return;
  }
  if (!rota.publica && !estado.usuario) {
    navegar(`/entrar?voltar=${encodeURIComponent(location.pathname + location.search)}`, { substituir: true });
    return;
  }
  if (rota.papeis && !rota.papeis.includes(estado.usuario.papel)) {
    const c = montarLayout(rota);
    limpar(c, aviso('erro', 'Seu perfil não tem acesso a esta página.'));
    return;
  }
  document.title = `${rota.titulo} | TECHLAB IA`;
  const conteudo = montarLayout(rota);
  const ctx = {
    api: estado.api, usuario: estado.usuario, config: estado.config, params,
    query: new URLSearchParams(location.search), navegar,
    aoEntrar: (u) => { estado.usuario = u; },
    pode: (acao) => pode(estado.usuario, acao)
  };
  try {
    const no = await rota.render(ctx);
    limpar(conteudo, no);
    const titulo = conteudo.querySelector('h1');
    if (titulo) { titulo.setAttribute('tabindex', '-1'); titulo.focus({ preventScroll: true }); }
    window.scrollTo(0, 0);
  } catch (erro) {
    if (!erro.status || erro.status >= 500) console.error(erro); // recusas esperadas (403/404) não são falhas do app
    if (erro.status === 401 || erro.codigo === 'sessao') { estado.usuario = null; navegar('/entrar', { substituir: true }); return; }
    limpar(conteudo, aviso('erro', `Não foi possível carregar: ${erro.message}`), botao('Tentar de novo', () => renderizar()));
  }
}

/** Permissões exibidas na tela. A garantia real está no RLS do banco. */
export function pode(u, acao) {
  if (!u) return false;
  const p = u.papel;
  const tabela = {
    escrever: ['admin', 'professor', 'tecnico'],
    aprovar: ['admin', 'professor'],
    gerirEstoque: ['admin', 'professor'],
    ajustarEstoque: ['admin', 'professor'],
    administrar: ['admin'],
    atribuir: ['admin', 'professor']
  };
  return (tabela[acao] || []).includes(p);
}

// Links internos sem recarregar a página
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-link]');
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey || a.target === '_blank') return;
  e.preventDefault();
  navegar(a.getAttribute('href'));
});
window.addEventListener('popstate', renderizar);

async function iniciar() {
  limpar(raiz, carregando('Iniciando o TECHLAB IA…'));
  estado.config = await carregarConfig();
  estado.api = estado.config.supabaseUrl && estado.config.supabaseChave
    ? criarSupabase(estado.config.supabaseUrl, estado.config.supabaseChave)
    : criarDemo();
  try {
    const tipo = estado.api.processarRetornoAuth(location.hash);
    if (tipo) {
      history.replaceState({}, '', tipo === 'recovery' || tipo === 'invite' ? '/entrar?definir_senha=1' : '/');
      await estado.api.completarSessao();
    }
  } catch (erro) {
    history.replaceState({}, '', '/entrar');
    sessionStorage.setItem('techlab-erro-link', erro.message);
  }
  try {
    estado.usuario = await estado.api.usuarioAtual();
  } catch (erro) {
    estado.usuario = null;
    sessionStorage.setItem('techlab-erro-link', erro.message);
  }
  renderizar();
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
}

iniciar();
