// Motor de dados REAL: conversa com o Supabase pela API HTTP oficial
// (Auth em /auth/v1, banco em /rest/v1, arquivos em /storage/v1).
// Só usa a chave PÚBLICA (anon/publishable). Quem protege os dados é o
// RLS do banco (supabase/03_seguranca_rls.sql), não esta tela.

import { uuid, extensao, validarArquivo } from '../regras/utilidades.js';
import { filtrarCatalogo } from '../regras/catalogo.js';

const CHAVE_SESSAO = 'techlab-sessao';

const MENSAGENS = {
  '42501': 'Sem permissão para esta ação.',
  '23505': 'Já existe um registro com esse valor (código, patrimônio ou modelo repetido).',
  '23503': 'Registro ligado a outro que não existe ou não pode ser removido.',
  '23514': 'Algum campo tem valor fora do permitido.',
  'PGRST116': 'Registro não encontrado ou sem permissão para vê-lo.',
  'PGRST301': 'Sessão expirada. Entre novamente.',
  'invalid_credentials': 'E-mail ou senha incorretos.',
  'email_not_confirmed': 'Confirme o e-mail antes de entrar.'
};

export class ErroDados extends Error {
  constructor(mensagem, codigo, status) {
    super(mensagem);
    this.codigo = codigo;
    this.status = status;
  }
}

function limparBusca(t) {
  return String(t || '').replace(/[,()"*\\%]/g, ' ').trim();
}

export function criarSupabase(url, chave, { armazenamento = globalThis.localStorage, buscar = globalThis.fetch.bind(globalThis), origem = globalThis.location ? globalThis.location.origin : '' } = {}) {
  const base = url.replace(/\/$/, '');
  let sessao = null;
  try { sessao = JSON.parse(armazenamento.getItem(CHAVE_SESSAO) || 'null'); } catch { sessao = null; }
  let perfil = null;
  let renovando = null;

  function guardar(s) {
    sessao = s;
    if (s) armazenamento.setItem(CHAVE_SESSAO, JSON.stringify(s)); else armazenamento.removeItem(CHAVE_SESSAO);
  }

  function sessaoDe(r) {
    const agora = Math.floor(Date.now() / 1000);
    return { access_token: r.access_token, refresh_token: r.refresh_token, expires_at: r.expires_at || agora + Number(r.expires_in || 3600), user: r.user ? { id: r.user.id, email: r.user.email } : null };
  }

  async function lerErro(resp) {
    let corpo = {};
    try { corpo = await resp.json(); } catch { /* sem corpo */ }
    const codigo = corpo.code || corpo.error_code || corpo.error || String(resp.status);
    const texto = MENSAGENS[codigo] || corpo.message || corpo.msg || corpo.error_description || `Erro ${resp.status}`;
    return new ErroDados(texto, codigo, resp.status);
  }

  async function auth(caminho, { metodo = 'POST', corpo, token } = {}) {
    const headers = { apikey: chave, 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const resp = await buscar(`${base}/auth/v1/${caminho}`, { method: metodo, headers, body: corpo ? JSON.stringify(corpo) : undefined });
    if (!resp.ok) throw await lerErro(resp);
    const txt = await resp.text();
    return txt ? JSON.parse(txt) : {};
  }

  async function renovar() {
    if (!sessao || !sessao.refresh_token) throw new ErroDados('Sessão expirada. Entre novamente.', 'sessao', 401);
    if (!renovando) {
      renovando = auth('token?grant_type=refresh_token', { corpo: { refresh_token: sessao.refresh_token } })
        .then((r) => { guardar({ ...sessaoDe(r), user: r.user ? { id: r.user.id, email: r.user.email } : sessao.user }); })
        .catch((e) => { guardar(null); throw e; })
        .finally(() => { renovando = null; });
    }
    return renovando;
  }

  async function token() {
    if (!sessao) throw new ErroDados('Entre no sistema para continuar.', 'sessao', 401);
    if (sessao.expires_at - 60 < Math.floor(Date.now() / 1000)) await renovar();
    return sessao.access_token;
  }

  /** Chamada ao banco (PostgREST). */
  async function rest(caminho, { metodo = 'GET', corpo, prefer, umSo = false, tentativa = 0 } = {}) {
    const headers = { apikey: chave, Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' };
    if (prefer) headers.Prefer = prefer;
    if (umSo) headers.Accept = 'application/vnd.pgrst.object+json';
    const resp = await buscar(`${base}/rest/v1/${caminho}`, { method: metodo, headers, body: corpo === undefined ? undefined : JSON.stringify(corpo) });
    if (resp.status === 401 && tentativa === 0) {
      await renovar();
      return rest(caminho, { metodo, corpo, prefer, umSo, tentativa: 1 });
    }
    if (!resp.ok) throw await lerErro(resp);
    const txt = await resp.text();
    return txt ? JSON.parse(txt) : null;
  }

  const rpc = (fn, args) => rest(`rpc/${fn}`, { metodo: 'POST', corpo: args });
  const inserir = async (tabela, dados) => {
    const r = await rest(tabela, { metodo: 'POST', corpo: dados, prefer: 'return=representation' });
    return Array.isArray(r) ? r[0] : r;
  };
  const atualizar = async (tabela, id, dados) => {
    const r = await rest(`${tabela}?id=eq.${encodeURIComponent(id)}`, { metodo: 'PATCH', corpo: dados, prefer: 'return=representation' });
    if (!r || !r.length) throw new ErroDados(MENSAGENS.PGRST116, 'PGRST116', 404);
    return r[0];
  };
  const e = encodeURIComponent;

  async function nomes(ids) {
    const lista = [...new Set(ids.filter(Boolean))];
    if (!lista.length) return {};
    const r = await rpc('nomes_perfis', { p_ids: lista });
    return Object.fromEntries((r || []).map((p) => [p.id, p.nome]));
  }

  const api = {
    modo: 'supabase',

    // ---------------- Sessão ----------------
    async entrar(email, senha) {
      const r = await auth('token?grant_type=password', { corpo: { email, password: senha } });
      guardar(sessaoDe(r));
      return api.usuarioAtual(true);
    },
    async usuarioAtual(forcar = false) {
      if (!sessao) return null;
      if (perfil && !forcar) return perfil;
      try {
        const p = await rest(`perfis?id=eq.${e(sessao.user.id)}&select=*`, { umSo: true });
        if (!p.ativo) { guardar(null); throw new ErroDados('Seu acesso está desativado. Fale com o administrador.', 'inativo', 403); }
        perfil = { id: p.id, nome: p.nome, email: p.email, papel: p.papel };
        return perfil;
      } catch (erro) {
        if (erro.status === 401 || erro.codigo === 'PGRST116' || erro.codigo === 'sessao') { guardar(null); perfil = null; return null; }
        throw erro;
      }
    },
    async sair() {
      try { if (sessao) await auth('logout', { token: sessao.access_token }); } catch { /* sessão já inválida */ }
      guardar(null);
      perfil = null;
    },
    async recuperarSenha(email) {
      await auth(`recover?redirect_to=${e(`${origem}/entrar`)}`, { corpo: { email } });
    },
    /** Trata o retorno de links de convite/recuperação (#access_token=...&type=...). */
    processarRetornoAuth(hash) {
      if (!hash || hash.length < 2) return null;
      const p = new URLSearchParams(hash.replace(/^#/, ''));
      if (p.get('error_description')) throw new ErroDados(p.get('error_description').replace(/\+/g, ' '), 'link', 400);
      if (!p.get('access_token')) return null;
      guardar(sessaoDe({ access_token: p.get('access_token'), refresh_token: p.get('refresh_token'), expires_in: p.get('expires_in'), expires_at: Number(p.get('expires_at')) || undefined, user: null }));
      return p.get('type') || 'login';
    },
    async definirSenha(senha) {
      const u = await auth('user', { metodo: 'PUT', corpo: { password: senha }, token: await token() });
      if (sessao && !sessao.user) guardar({ ...sessao, user: { id: u.id, email: u.email } });
      return true;
    },
    async completarSessao() {
      if (sessao && !sessao.user) {
        const u = await auth('user', { metodo: 'GET', token: await token() });
        guardar({ ...sessao, user: { id: u.id, email: u.email } });
      }
    },
    tokenAtual: () => token(),

    // ---------------- Painel ----------------
    resumo: () => rpc('resumo_painel', {}),
    listarTecnicos: () => rpc('listar_tecnicos', {}),
    nomes,

    // ---------------- Clientes ----------------
    listarClientes: () => rest('clientes?select=id,codigo,nome,setor,contato&order=nome'),
    criarCliente: (d) => inserir('clientes', { nome: d.nome, setor: d.setor || null, contato: d.contato || null }),

    // ---------------- Equipamentos (Etapa 05) ----------------
    async listarEquipamentos({ busca = '', arquivados = false, limite = 50, offset = 0 } = {}) {
      let q = `equipamentos?select=id,codigo,categoria,fabricante,modelo,patrimonio,localizacao,responsavel,estado,arquivado&order=criado_em.desc&limit=${limite}&offset=${offset}`;
      if (!arquivados) q += '&arquivado=eq.false';
      const t = limparBusca(busca);
      if (t) q += `&or=(${['codigo', 'patrimonio', 'fabricante', 'modelo', 'responsavel', 'localizacao'].map((c) => `${c}.ilike.*${e(t)}*`).join(',')})`;
      return rest(q);
    },
    async obterEquipamento(id) {
      const [eq, componentes, ordens, anexos] = await Promise.all([
        rest(`equipamentos?id=eq.${e(id)}&select=*,clientes(id,codigo,nome,setor)`, { umSo: true }),
        rest(`componentes_instalados?equipamento_id=eq.${e(id)}&select=*&order=tipo`),
        rest(`ordens_servico?equipamento_id=eq.${e(id)}&select=id,numero,estado,defeito_relatado,data_abertura,tecnico_id,concluido_em&order=criado_em.desc`),
        rest(`anexos?entidade=eq.equipamento&entidade_id=eq.${e(id)}&select=*&order=criado_em.desc`)
      ]);
      const movs = ordens.length ? await rest(`movimentos_estoque?os_id=in.(${ordens.map((o) => o.id).join(',')})&select=*,materiais(descricao,unidade)&order=criado_em.desc`) : [];
      return { equipamento: eq, componentes, ordens, anexos, movimentos: movs, nomes: await nomes([eq.criado_por, eq.atualizado_por, ...ordens.map((o) => o.tecnico_id)]) };
    },
    criarEquipamento: (d) => inserir('equipamentos', d),
    atualizarEquipamento: (id, d) => atualizar('equipamentos', id, d),
    adicionarComponente: (eqId, c) => inserir('componentes_instalados', { equipamento_id: eqId, tipo: c.tipo, descricao: c.descricao, especificacoes: c.especificacoes || {}, catalogo_id: c.catalogo_id || null, origem: c.origem || 'manual' }),
    removerComponente: (id) => rest(`componentes_instalados?id=eq.${e(id)}`, { metodo: 'DELETE' }),

    // ---------------- Ordens de serviço (Etapa 06) ----------------
    async listarOS({ busca = '', estado = '', abertas = false, limite = 50, offset = 0 } = {}) {
      let q = `ordens_servico?select=id,numero,estado,prioridade,solicitante,defeito_relatado,data_abertura,tecnico_id,orcamento_status,equipamentos(id,codigo,fabricante,modelo)&order=criado_em.desc&limit=${limite}&offset=${offset}`;
      if (estado) q += `&estado=eq.${e(estado)}`;
      if (abertas) q += `&estado=not.in.(${e('"Concluído","Entregue","Cancelado"')})`;
      const t = limparBusca(busca);
      if (t) q += `&or=(numero.ilike.*${e(t)}*,solicitante.ilike.*${e(t)}*,defeito_relatado.ilike.*${e(t)}*)`;
      return rest(q);
    },
    async obterOS(id) {
      const [os, etapas, testes, sugestoes, movimentos, anexos] = await Promise.all([
        rest(`ordens_servico?id=eq.${e(id)}&select=*,equipamentos(*),clientes(id,codigo,nome,setor)`, { umSo: true }),
        rest(`etapas_os?os_id=eq.${e(id)}&select=*&order=data.asc,id.asc`),
        rest(`testes_diagnostico?os_id=eq.${e(id)}&select=*&order=criado_em.asc`),
        rest(`sugestoes_ia?os_id=eq.${e(id)}&select=*&order=criado_em.desc`),
        rest(`movimentos_estoque?os_id=eq.${e(id)}&select=*,materiais(id,codigo,descricao,unidade)&order=criado_em.asc`),
        rest(`anexos?entidade=eq.os&entidade_id=eq.${e(id)}&select=*&order=criado_em.desc`)
      ]);
      const ids = [os.tecnico_id, os.criado_por, os.concluido_por, os.autorizacao_registrada_por,
        ...etapas.map((x) => x.responsavel), ...testes.map((x) => x.autor), ...sugestoes.map((x) => x.decidido_por), ...movimentos.map((x) => x.usuario)];
      return { os, equipamento: os.equipamentos, cliente: os.clientes, etapas, testes, sugestoes, movimentos, anexos, nomes: await nomes(ids) };
    },
    criarOS: (d) => inserir('ordens_servico', d),
    atualizarOS: (id, d) => atualizar('ordens_servico', id, d),
    mudarEstado: (id, para, motivo) => rpc('mudar_estado_os', { p_os: id, p_para: para, p_motivo: motivo || null }),
    registrarOrcamento: (id, status, descricao, valor, autorizadoPor) => rpc('registrar_orcamento', { p_os: id, p_status: status, p_descricao: descricao || null, p_valor: valor === '' || valor === undefined ? null : Number(valor), p_autorizado_por: autorizadoPor || null }),
    adicionarTeste: (osId, t) => inserir('testes_diagnostico', { os_id: osId, hipotese: t.hipotese, teste: t.teste, resultado: t.resultado, evidencia: t.evidencia || null, autor: sessao.user.id }),
    async estadosOS() {
      const [estados, transicoes] = await Promise.all([rest('os_estados?select=*&order=ordem'), rest('os_transicoes?select=*')]);
      return { estados, transicoes };
    },

    // ---------------- Diagnóstico (Etapa 09) ----------------
    async pedirDiagnosticoIA(osId, sintoma, respostas) {
      const resp = await buscar('/api/diagnostico', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await token()}` },
        body: JSON.stringify({ os_id: osId, sintoma, respostas })
      });
      const corpo = await resp.json().catch(() => ({}));
      if (resp.status === 503) return { indisponivel: true, motivo: corpo.erro };
      if (!resp.ok) throw new ErroDados(corpo.erro || `Erro ${resp.status}`, 'ia', resp.status);
      return corpo;
    },
    salvarSugestao: (osId, s) => inserir('sugestoes_ia', { os_id: osId, sintoma: s.sintoma, dados_enviados: s.dados_enviados || {}, resposta: s.resposta, origem: s.origem, criado_por: sessao.user.id }),
    decidirSugestao: (id, decisao, nota) => rpc('decidir_sugestao', { p_id: id, p_decisao: decisao, p_nota: nota || null }),

    // ---------------- Catálogo (Etapas 07 e 08) ----------------
    async buscarCatalogo({ texto = '', tipo = '', filtros = {} } = {}) {
      let q = 'catalogo_componentes?select=*&order=tipo,fabricante,modelo&limit=300';
      if (tipo) q += `&tipo=eq.${e(tipo)}`;
      const t = limparBusca(texto);
      if (t) q += `&or=(${t.split(/\s+/).slice(0, 1).map((p) => ['fabricante', 'modelo', 'codigo_fabricante', 'gtin'].map((c) => `${c}.ilike.*${e(p)}*`).join(',')).join(',')})`;
      return filtrarCatalogo(await rest(q), { texto, tipo, filtros });
    },
    async buscarCatalogoExterno(texto, tipo) {
      const resp = await buscar(`/api/catalogo?q=${e(texto)}&tipo=${e(tipo || '')}`, { headers: { Authorization: `Bearer ${await token()}` } });
      const corpo = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new ErroDados(corpo.erro || 'Fonte externa indisponível.', 'externo', resp.status);
      return corpo;
    },
    salvarItemCatalogo: (item, id) => (id ? atualizar('catalogo_componentes', id, item) : inserir('catalogo_componentes', item)),

    // ---------------- Estoque (Etapa 11) ----------------
    listarMateriais: () => rest('materiais?select=*&order=descricao'),
    salvarMaterial: (d, id) => (id ? atualizar('materiais', id, d) : inserir('materiais', d)),
    registrarMovimento: (m) => rpc('registrar_movimento', { p_material: m.material_id, p_tipo: m.tipo, p_quantidade: Number(m.quantidade), p_chave: m.chave, p_os: m.os_id || null, p_motivo: m.motivo || null, p_documento: m.documento || null, p_lote: m.lote || null }),
    async listarMovimentos({ materialId, limite = 100 } = {}) {
      let q = `movimentos_estoque?select=*,materiais(codigo,descricao,unidade),ordens_servico(numero)&order=criado_em.desc&limit=${limite}`;
      if (materialId) q += `&material_id=eq.${e(materialId)}`;
      const r = await rest(q);
      return { movimentos: r, nomes: await nomes(r.map((m) => m.usuario)) };
    },

    // ---------------- Anexos privados (Etapas 05 e 13) ----------------
    async enviarAnexo(entidade, entidadeId, arquivo, descricao) {
      const problema = validarArquivo(arquivo);
      if (problema) throw new ErroDados(problema, 'arquivo', 400);
      const caminho = `${entidade}/${entidadeId}/${uuid()}.${extensao(arquivo.type)}`;
      const resp = await buscar(`${base}/storage/v1/object/anexos/${caminho.split('/').map(e).join('/')}`, {
        method: 'POST', headers: { apikey: chave, Authorization: `Bearer ${await token()}`, 'Content-Type': arquivo.type, 'x-upsert': 'false' }, body: arquivo
      });
      if (!resp.ok) throw await lerErro(resp);
      return inserir('anexos', { entidade, entidade_id: entidadeId, caminho, nome_original: String(arquivo.name || 'arquivo').slice(0, 200), tipo_mime: arquivo.type, tamanho: arquivo.size, descricao: descricao || null, criado_por: sessao.user.id });
    },
    async linkAnexo(caminho) {
      const resp = await buscar(`${base}/storage/v1/object/sign/anexos/${caminho.split('/').map(e).join('/')}`, {
        method: 'POST', headers: { apikey: chave, Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn: 300 })
      });
      if (!resp.ok) throw await lerErro(resp);
      const r = await resp.json();
      const assinado = r.signedURL || r.signedUrl;
      return assinado.startsWith('http') ? assinado : `${base}/storage/v1${assinado}`;
    },

    // ---------------- Administração (Etapa 13) ----------------
    listarPerfis: () => rest('perfis?select=*&order=nome'),
    definirPapel: (id, papel, ativo) => rpc('definir_papel', { p_usuario: id, p_papel: papel, p_ativo: ativo }),
    listarAuditoria: (limite = 100) => rest(`auditoria?select=id,tabela,registro_id,acao,usuario,data&order=data.desc&limit=${limite}`),
    async convidar(email, nome) {
      const resp = await buscar('/api/convidar', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await token()}` }, body: JSON.stringify({ email, nome }) });
      const corpo = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new ErroDados(corpo.erro || `Erro ${resp.status}`, 'convite', resp.status);
      return corpo;
    }
  };
  return api;
}
