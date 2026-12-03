// Motor de dados de DEMONSTRAÇÃO: funciona sem Supabase, guarda tudo
// SÓ neste navegador (localStorage) e usa apenas dados fictícios.
// Repete as regras do banco para o treino ficar fiel, mas NÃO é seguro:
// qualquer pessoa pode alterar o próprio navegador. Use o Supabase para valer.

import { validarTransicao, ESTADOS, TRANSICOES } from '../regras/estados-os.js';
import { filtrarCatalogo } from '../regras/catalogo.js';
import { CATALOGO_DEMO } from '../regras/catalogo-demo.js';
import { roteiroLocal } from '../regras/diagnostico.js';
import { uuid, validarArquivo, hojeISO } from '../regras/utilidades.js';
import { ErroDados } from './supabase.js';

const CHAVE = 'techlab-ia-demo-v3';
const CHAVE_USUARIO = 'techlab-ia-demo-usuario';
export const USUARIOS_DEMO = [
  { id: 'demo-admin', nome: 'Admin Demonstração', email: 'admin@demo.invalid', papel: 'admin', ativo: true },
  { id: 'demo-prof', nome: 'Professor Demonstração', email: 'professor@demo.invalid', papel: 'professor', ativo: true },
  { id: 'demo-aluno1', nome: 'Aluno 1 (técnico)', email: 'aluno1@demo.invalid', papel: 'tecnico', ativo: true },
  { id: 'demo-aluno2', nome: 'Aluno 2 (técnico)', email: 'aluno2@demo.invalid', papel: 'tecnico', ativo: true },
  { id: 'demo-consulta', nome: 'Consulta Demonstração', email: 'consulta@demo.invalid', papel: 'consulta', ativo: true }
];

const agora = () => new Date().toISOString();
const hoje = () => hojeISO();
const nega = (msg = 'Sem permissão para esta ação.') => new ErroDados(msg, '42501', 403);
const regra = (msg) => new ErroDados(msg, 'P0001', 400);

function semente() {
  const d = { seq: { eq: 3, os: 2, cli: 3, mat: 3 }, perfis: USUARIOS_DEMO.map((u) => ({ ...u })), clientes: [], equipamentos: [], componentes: [], ordens: [], etapas: [], testes: [], sugestoes: [], catalogo: [], materiais: [], movimentos: [], anexos: [], auditoria: [] };
  const cli = [['Maria Exemplo', 'Secretaria'], ['João Teste', 'Laboratório 2'], ['Ana Modelo', 'Biblioteca']].map(([nome, setor], i) => ({ id: uuid(), codigo: `CL-000${i + 1}`, nome, setor, contato: 'fictício', criado_por: 'demo-prof', criado_em: agora() }));
  d.clientes = cli;
  const eqs = [
    ['Notebook', 'Dell', 'Inspiron 15 3511', 'PAT-0001', 'SN-FICTICIO-0001', 'Secretaria', 0, [['CPU', 'Intel Core i5-1135G7'], ['RAM', '8 GB'], ['SSD', 'SSD 256 GB']]],
    ['Desktop', 'HP', 'ProDesk 400 G6', 'PAT-0002', null, 'Laboratório 2', 1, [['CPU', 'Intel Core i5-10500'], ['RAM', '16 GB'], ['HD', 'HD 1 TB']]],
    ['Notebook', 'Lenovo', 'IdeaPad 3 15ALC6', 'PAT-0003', 'SN-FICTICIO-0003', 'Biblioteca', 2, [['CPU', 'AMD Ryzen 5 5500U'], ['RAM', '8 GB'], ['SSD', 'SSD 512 GB']]]
  ];
  eqs.forEach(([categoria, fabricante, modelo, patrimonio, numero_serie, localizacao, c, comps], i) => {
    const id = uuid();
    d.equipamentos.push({ id, codigo: `PC-00000${i + 1}`, categoria, fabricante, modelo, patrimonio, numero_serie, localizacao, responsavel: cli[c].nome, cliente_id: cli[c].id, estado: 'Ativo', data_entrada: hoje(), observacoes: 'Dados fictícios.', arquivado: false, criado_por: i === 2 ? 'demo-aluno1' : 'demo-prof', criado_em: agora() });
    comps.forEach(([tipo, descricao]) => d.componentes.push({ id: uuid(), equipamento_id: id, tipo, descricao, especificacoes: {}, origem: 'manual', criado_em: agora() }));
  });
  const os = (n, eqI, defeito, prio, tecnico) => {
    const id = uuid();
    d.ordens.push({ id, numero: `OS-2026-000${n}`, equipamento_id: d.equipamentos[eqI].id, cliente_id: d.equipamentos[eqI].cliente_id, solicitante: d.equipamentos[eqI].responsavel, defeito_relatado: defeito, prioridade: prio, tecnico_id: tecnico, estado: 'Recebido', data_abertura: hoje(), checklist_recebimento: { estado_fisico: 'Sem danos aparentes', acessorios: 'Carregador', tem_senha: true, observacoes: 'Dados fictícios' }, orcamento_status: 'Não necessário', validacao_final: {}, criado_por: 'demo-prof', criado_em: agora() });
    d.etapas.push({ id: d.etapas.length + 1, os_id: id, de: null, para: 'Recebido', motivo: 'OS aberta', responsavel: 'demo-prof', data: agora() });
  };
  os(1, 0, 'O Windows está muito lento e os programas demoram para abrir.', 'Média', 'demo-aluno1');
  os(2, 1, 'Ao ligar, o gabinete acende as luzes e as ventoinhas giram, mas o monitor fica sem imagem.', 'Alta', 'demo-aluno2');
  d.catalogo = CATALOGO_DEMO.map((i) => ({ ...i, id: uuid(), criado_em: agora() }));
  [['SSD SATA 480 GB', 'SSD', 2], ['Pasta térmica 4 g', 'Consumível', 3], ['Pente DDR4 8 GB 3200', 'RAM', 2]].forEach(([descricao, categoria, minimo], i) => {
    const id = uuid();
    d.materiais.push({ id, codigo: `MAT-000${i + 1}`, descricao, categoria, fabricante: 'Genérica', unidade: 'un', quantidade: 4, estoque_minimo: minimo, local: 'Armário A', custo: null, ativo: true, criado_em: agora() });
    d.movimentos.push({ id: uuid(), material_id: id, tipo: 'entrada', quantidade: 4, saldo_apos: 4, documento: 'Carga inicial fictícia', chave_idempotencia: `carga-${i}`, usuario: 'demo-prof', criado_em: agora() });
  });
  return d;
}

export function criarDemo({ armazenamento = globalThis.localStorage } = {}) {
  let db;
  try { db = JSON.parse(armazenamento.getItem(CHAVE) || 'null'); } catch { db = null; }
  if (!db || !db.perfis) db = semente();
  const salvar = () => armazenamento.setItem(CHAVE, JSON.stringify(db));
  salvar();
  let uid = armazenamento.getItem(CHAVE_USUARIO);

  const eu = () => db.perfis.find((p) => p.id === uid && p.ativo) || null;
  const papel = () => (eu() ? eu().papel : null);
  const gestor = () => ['admin', 'professor'].includes(papel());
  const escreve = () => ['admin', 'professor', 'tecnico'].includes(papel());
  const exigirLogin = () => { if (!eu()) throw new ErroDados('Entre no sistema para continuar.', 'sessao', 401); };
  const veOS = (o) => !!o && (['admin', 'professor', 'consulta'].includes(papel()) || (papel() === 'tecnico' && (o.tecnico_id === uid || o.criado_por === uid)));
  const editaOS = (o) => !!o && (gestor() || (papel() === 'tecnico' && (o.tecnico_id === uid || o.criado_por === uid)));
  const veEq = (e) => !!e && (['admin', 'professor', 'consulta'].includes(papel()) || (papel() === 'tecnico' && (e.criado_por === uid || db.ordens.some((o) => o.equipamento_id === e.id && (o.tecnico_id === uid || o.criado_por === uid)))));
  const editaEq = (e) => gestor() || (papel() === 'tecnico' && veEq(e));
  const auditar = (tabela, id, acao, depois) => db.auditoria.unshift({ id: db.auditoria.length + 1, tabela, registro_id: id, acao, usuario: uid, data: agora(), depois });
  const achar = (lista, id) => { const x = lista.find((i) => i.id === id); if (!x) throw new ErroDados('Registro não encontrado ou sem permissão para vê-lo.', 'PGRST116', 404); return x; };
  const copia = (x) => JSON.parse(JSON.stringify(x));
  const nomesDe = (ids) => Object.fromEntries(db.perfis.filter((p) => ids.includes(p.id)).map((p) => [p.id, p.nome]));
  const texto = (alvo, busca) => !busca || String(busca).toLowerCase().split(/\s+/).filter(Boolean).every((t) => alvo.toLowerCase().includes(t));
  const seq = (k, pref, tam) => { db.seq[k] += 1; return `${pref}${String(db.seq[k]).padStart(tam, '0')}`; };

  const api = {
    modo: 'demo',
    usuariosDemo: () => copia(db.perfis),
    async entrar(idDemo) {
      const p = db.perfis.find((x) => x.id === idDemo);
      if (!p || !p.ativo) throw new ErroDados('Usuário de demonstração inativo.', 'inativo', 403);
      uid = p.id;
      armazenamento.setItem(CHAVE_USUARIO, uid);
      return copia(p);
    },
    async usuarioAtual() { return eu() ? copia(eu()) : null; },
    async sair() { uid = null; armazenamento.removeItem(CHAVE_USUARIO); },
    async recuperarSenha() { throw regra('No modo demonstração não há senhas.'); },
    processarRetornoAuth: () => null,
    async completarSessao() {},
    async definirSenha() { throw regra('No modo demonstração não há senhas.'); },
    async reiniciar() { db = semente(); salvar(); },

    async resumo() {
      exigirLogin();
      const os = db.ordens.filter(veOS);
      return { equipamentos: db.equipamentos.filter((e) => !e.arquivado && veEq(e)).length, os_abertas: os.filter((o) => !['Concluído', 'Entregue', 'Cancelado'].includes(o.estado)).length, em_diagnostico: os.filter((o) => o.estado === 'Em diagnóstico').length, concluidas: os.filter((o) => ['Concluído', 'Entregue'].includes(o.estado)).length, estoque_baixo: db.materiais.filter((m) => m.ativo && m.quantidade < m.estoque_minimo).length };
    },
    async listarTecnicos() { exigirLogin(); return db.perfis.filter((p) => p.ativo && p.papel !== 'consulta' && (gestor() || p.id === uid)).map((p) => ({ id: p.id, nome: p.nome, papel: p.papel })); },
    async nomes(ids) { return nomesDe(ids); },

    async listarClientes() { exigirLogin(); return copia(db.clientes); },
    async criarCliente(d) {
      if (!escreve()) throw nega();
      if (String(d.nome || '').trim().length < 2) throw regra('Informe o nome do cliente.');
      const c = { id: uuid(), codigo: seq('cli', 'CL-', 4), nome: d.nome.trim(), setor: d.setor || null, contato: d.contato || null, criado_por: uid, criado_em: agora() };
      db.clientes.push(c); auditar('clientes', c.id, 'INSERT', c); salvar(); return copia(c);
    },

    async listarEquipamentos({ busca = '', arquivados = false, limite = 50, offset = 0 } = {}) {
      exigirLogin();
      return copia(db.equipamentos.filter((e) => veEq(e) && (arquivados || !e.arquivado) && texto(`${e.codigo} ${e.patrimonio || ''} ${e.fabricante} ${e.modelo} ${e.responsavel || ''} ${e.localizacao || ''}`, busca)).slice().reverse().slice(offset, offset + limite));
    },
    async obterEquipamento(id) {
      exigirLogin();
      const eq = achar(db.equipamentos, id);
      if (!veEq(eq)) throw new ErroDados('Registro não encontrado ou sem permissão para vê-lo.', 'PGRST116', 404);
      const ordens = db.ordens.filter((o) => o.equipamento_id === id && veOS(o)).slice().reverse();
      const ids = ordens.map((o) => o.id);
      return copia({ equipamento: { ...eq, clientes: db.clientes.find((c) => c.id === eq.cliente_id) || null }, componentes: db.componentes.filter((c) => c.equipamento_id === id), ordens, anexos: db.anexos.filter((a) => a.entidade === 'equipamento' && a.entidade_id === id), movimentos: db.movimentos.filter((m) => ids.includes(m.os_id)).map((m) => ({ ...m, materiais: db.materiais.find((x) => x.id === m.material_id) })), nomes: nomesDe([eq.criado_por, eq.atualizado_por, ...ordens.map((o) => o.tecnico_id)]) });
    },
    async criarEquipamento(d) {
      if (!escreve()) throw nega();
      if (d.patrimonio && db.equipamentos.some((e) => e.patrimonio === d.patrimonio)) throw new ErroDados('Já existe um registro com esse valor (código, patrimônio ou modelo repetido).', '23505', 409);
      const e = { arquivado: false, estado: 'Ativo', data_entrada: hoje(), ...d, id: uuid(), codigo: seq('eq', 'PC-', 6), criado_por: uid, criado_em: agora() };
      db.equipamentos.push(e); auditar('equipamentos', e.id, 'INSERT', e); salvar(); return copia(e);
    },
    async atualizarEquipamento(id, d) {
      const e = achar(db.equipamentos, id);
      if (!editaEq(e)) throw nega();
      if (d.patrimonio && db.equipamentos.some((x) => x.id !== id && x.patrimonio === d.patrimonio)) throw new ErroDados('Já existe um registro com esse valor (código, patrimônio ou modelo repetido).', '23505', 409);
      Object.assign(e, d, { atualizado_por: uid, atualizado_em: agora() }); auditar('equipamentos', id, 'UPDATE', e); salvar(); return copia(e);
    },
    async adicionarComponente(eqId, c) {
      if (!editaEq(achar(db.equipamentos, eqId))) throw nega();
      const x = { id: uuid(), equipamento_id: eqId, tipo: c.tipo, descricao: c.descricao, especificacoes: c.especificacoes || {}, catalogo_id: c.catalogo_id || null, origem: c.origem || 'manual', criado_por: uid, criado_em: agora() };
      db.componentes.push(x); auditar('componentes_instalados', x.id, 'INSERT', x); salvar(); return copia(x);
    },
    async removerComponente(id) {
      const c = achar(db.componentes, id);
      if (!editaEq(achar(db.equipamentos, c.equipamento_id))) throw nega();
      db.componentes = db.componentes.filter((x) => x.id !== id); auditar('componentes_instalados', id, 'DELETE'); salvar();
    },

    async listarOS({ busca = '', estado = '', abertas = false, limite = 50, offset = 0 } = {}) {
      exigirLogin();
      return copia(db.ordens.filter((o) => veOS(o) && (!estado || o.estado === estado) && (!abertas || !['Concluído', 'Entregue', 'Cancelado'].includes(o.estado)) && texto(`${o.numero} ${o.solicitante} ${o.defeito_relatado}`, busca))
        .slice().reverse().slice(offset, offset + limite).map((o) => ({ ...o, equipamentos: db.equipamentos.find((e) => e.id === o.equipamento_id) })));
    },
    async obterOS(id) {
      exigirLogin();
      const os = achar(db.ordens, id);
      if (!veOS(os)) throw new ErroDados('Registro não encontrado ou sem permissão para vê-lo.', 'PGRST116', 404);
      const etapas = db.etapas.filter((x) => x.os_id === id);
      const testes = db.testes.filter((x) => x.os_id === id);
      const sugestoes = db.sugestoes.filter((x) => x.os_id === id).slice().reverse();
      const movimentos = db.movimentos.filter((x) => x.os_id === id).map((m) => ({ ...m, materiais: db.materiais.find((x) => x.id === m.material_id) }));
      const ids = [os.tecnico_id, os.criado_por, os.concluido_por, os.autorizacao_registrada_por, ...etapas.map((x) => x.responsavel), ...testes.map((x) => x.autor), ...sugestoes.map((x) => x.decidido_por), ...movimentos.map((x) => x.usuario)];
      const equipamento = db.equipamentos.find((e) => e.id === os.equipamento_id);
      return copia({ os, equipamento, cliente: db.clientes.find((c) => c.id === os.cliente_id) || null, etapas, testes, sugestoes, movimentos, anexos: db.anexos.filter((a) => a.entidade === 'os' && a.entidade_id === id), nomes: nomesDe(ids) });
    },
    async criarOS(d) {
      if (!escreve()) throw nega();
      const eq = achar(db.equipamentos, d.equipamento_id);
      if (!veEq(eq)) throw nega();
      if (String(d.solicitante || '').trim().length < 2) throw regra('Informe o solicitante.');
      if (String(d.defeito_relatado || '').trim().length < 10) throw regra('Descreva o defeito com pelo menos 10 caracteres.');
      const o = { prioridade: 'Média', checklist_recebimento: {}, validacao_final: {}, ...d, id: uuid(), numero: `OS-${new Date().getFullYear()}-${String(++db.seq.os).padStart(4, '0')}`, estado: 'Recebido', orcamento_status: d.orcamento_status === 'Pendente' ? 'Pendente' : 'Não necessário', data_abertura: hoje(), criado_por: uid, criado_em: agora() };
      db.ordens.push(o);
      db.etapas.push({ id: db.etapas.length + 1, os_id: o.id, de: null, para: 'Recebido', motivo: 'OS aberta', responsavel: uid, data: agora() });
      auditar('ordens_servico', o.id, 'INSERT', o); salvar(); return copia(o);
    },
    async atualizarOS(id, d) {
      const o = achar(db.ordens, id);
      if (!editaOS(o)) throw nega();
      if (['Entregue', 'Cancelado'].includes(o.estado)) throw regra(`OS em estado final (${o.estado}). Reabra a OS com motivo antes de editar.`);
      for (const k of ['estado', 'orcamento_status', 'autorizado_por', 'concluido_por']) if (k in d && d[k] !== o[k]) throw regra('Use as ações da OS (mudar situação / registrar autorização) para alterar estado ou aprovação.');
      Object.assign(o, d, { atualizado_por: uid, atualizado_em: agora() }); auditar('ordens_servico', id, 'UPDATE', o); salvar(); return copia(o);
    },
    async mudarEstado(id, para, motivo) {
      const o = achar(db.ordens, id);
      if (!editaOS(o)) throw nega('Sem permissão para alterar esta OS.');
      const v = validarTransicao(o, para, motivo, db.testes.filter((t) => t.os_id === id).length);
      if (!v.ok) throw regra(v.erro);
      const de = o.estado;
      o.estado = para;
      if (para === 'Concluído') { o.concluido_por = uid; o.concluido_em = agora(); } else if (para !== 'Entregue') { o.concluido_por = null; o.concluido_em = null; }
      db.etapas.push({ id: db.etapas.length + 1, os_id: id, de, para, motivo: (motivo || '').trim() || null, responsavel: uid, data: agora() });
      const eq = db.equipamentos.find((e) => e.id === o.equipamento_id);
      if (eq && eq.estado !== 'Baixado') eq.estado = para === 'Aguardando autorização ou peça' ? 'Aguardando peça' : ['Concluído', 'Entregue', 'Cancelado'].includes(para) ? 'Ativo' : 'Em manutenção';
      auditar('ordens_servico', id, 'UPDATE', o); salvar(); return copia(o);
    },
    async registrarOrcamento(id, status, descricao, valor, autorizadoPor) {
      const o = achar(db.ordens, id);
      if (!editaOS(o)) throw nega('Sem permissão para alterar esta OS.');
      if (['Aprovado', 'Recusado'].includes(status)) {
        if (!gestor()) throw nega('Somente professor ou administrador registra aprovação ou recusa.');
        if (String(autorizadoPor || '').trim().length < 3) throw regra('Informe quem autorizou ou recusou.');
      }
      if (status === 'Pendente' && String(descricao || '').trim().length < 5) throw regra('Descreva o orçamento proposto.');
      if (['Entregue', 'Cancelado'].includes(o.estado)) throw regra('OS em estado final.');
      o.orcamento_status = status;
      if (descricao) o.orcamento_descricao = descricao.trim();
      if (valor !== '' && valor !== undefined && valor !== null) o.orcamento_valor = Number(valor);
      const aprov = ['Aprovado', 'Recusado'].includes(status);
      o.autorizado_por = aprov ? autorizadoPor.trim() : null; o.autorizado_em = aprov ? agora() : null; o.autorizacao_registrada_por = aprov ? uid : null;
      db.etapas.push({ id: db.etapas.length + 1, os_id: id, de: o.estado, para: o.estado, motivo: `Orçamento: ${status}${aprov ? ` por ${o.autorizado_por}` : ''}`, responsavel: uid, data: agora() });
      salvar(); return copia(o);
    },
    async adicionarTeste(osId, t) {
      if (!editaOS(achar(db.ordens, osId))) throw nega();
      for (const k of ['hipotese', 'teste', 'resultado']) if (!String(t[k] || '').trim()) throw regra('Preencha hipótese, teste e resultado.');
      const x = { id: uuid(), os_id: osId, hipotese: t.hipotese, teste: t.teste, resultado: t.resultado, evidencia: t.evidencia || null, autor: uid, criado_em: agora() };
      db.testes.push(x); auditar('testes_diagnostico', x.id, 'INSERT', x); salvar(); return copia(x);
    },
    async estadosOS() { return { estados: ESTADOS, transicoes: TRANSICOES }; },

    async pedirDiagnosticoIA() { return { indisponivel: true, motivo: 'Modo demonstração: a IA não é chamada. Usando roteiro local.' }; },
    async salvarSugestao(osId, s) {
      if (!editaOS(achar(db.ordens, osId))) throw nega();
      const x = { id: uuid(), os_id: osId, sintoma: s.sintoma, dados_enviados: s.dados_enviados || {}, resposta: s.resposta || roteiroLocal(s.sintoma), origem: s.origem, decisao: 'pendente', criado_por: uid, criado_em: agora() };
      db.sugestoes.push(x); salvar(); return copia(x);
    },
    async decidirSugestao(id, decisao, nota) {
      const s = achar(db.sugestoes, id);
      if (!editaOS(achar(db.ordens, s.os_id))) throw nega();
      if (s.decisao !== 'pendente') throw regra('Esta sugestão já foi decidida.');
      Object.assign(s, { decisao, nota_tecnico: nota || null, decidido_por: uid, decidido_em: agora() }); salvar(); return copia(s);
    },

    async buscarCatalogo(filtro) { exigirLogin(); return copia(filtrarCatalogo(db.catalogo, filtro)); },
    async buscarCatalogoExterno(textoBusca, tipo) {
      exigirLogin();
      return { fonte: 'demonstracao', ficticio: true, itens: filtrarCatalogo(CATALOGO_DEMO, { texto: textoBusca, tipo }).slice(0, 20) };
    },
    async salvarItemCatalogo(item, id) {
      if (!escreve()) throw nega();
      if (!id && db.catalogo.some((c) => c.tipo === item.tipo && c.fabricante.toLowerCase() === item.fabricante.toLowerCase() && c.modelo.toLowerCase() === item.modelo.toLowerCase())) throw new ErroDados('Já existe um registro com esse valor (código, patrimônio ou modelo repetido).', '23505', 409);
      if (id) { const c = achar(db.catalogo, id); Object.assign(c, item); salvar(); return copia(c); }
      const c = { ...item, id: uuid(), criado_por: uid, criado_em: agora() };
      db.catalogo.push(c); auditar('catalogo_componentes', c.id, 'INSERT', c); salvar(); return copia(c);
    },

    async listarMateriais() { exigirLogin(); return copia(db.materiais); },
    async salvarMaterial(d, id) {
      if (!gestor()) throw nega();
      if (id) { const m = achar(db.materiais, id); const { quantidade, ...resto } = d; Object.assign(m, resto); salvar(); return copia(m); }
      const m = { unidade: 'un', estoque_minimo: 0, ativo: true, ...d, id: uuid(), codigo: seq('mat', 'MAT-', 4), quantidade: 0, criado_em: agora() };
      db.materiais.push(m); auditar('materiais', m.id, 'INSERT', m); salvar(); return copia(m);
    },
    async registrarMovimento(p) {
      if (p.tipo === 'ajuste' ? !gestor() : !escreve()) throw nega(p.tipo === 'ajuste' ? 'Ajuste de inventário exige professor ou administrador.' : undefined);
      const existente = db.movimentos.find((m) => m.chave_idempotencia === p.chave);
      if (existente) return copia(existente);
      const mat = achar(db.materiais, p.material_id);
      const q = Number(p.quantidade);
      if (p.tipo !== 'ajuste' && !(q > 0)) throw regra('Quantidade deve ser maior que zero.');
      if (p.tipo === 'ajuste' && !q) throw regra('Ajuste precisa de quantidade diferente de zero.');
      if (p.tipo === 'saida') { if (!p.os_id) throw regra('Saída exige a OS de destino.'); if (!editaOS(achar(db.ordens, p.os_id))) throw nega('Sem permissão nesta OS.'); }
      if (['devolucao', 'ajuste'].includes(p.tipo) && String(p.motivo || '').trim().length < 5) throw regra('Informe o motivo (mínimo 5 caracteres).');
      if (p.tipo === 'devolucao' && p.os_id) {
        const consumido = db.movimentos.filter((m) => m.material_id === mat.id && m.os_id === p.os_id).reduce((s, m) => s + (m.tipo === 'saida' ? m.quantidade : m.tipo === 'devolucao' ? -m.quantidade : 0), 0);
        if (q > consumido) throw regra(`Devolução (${q}) maior que o consumido nesta OS (${consumido}).`);
      }
      const delta = p.tipo === 'saida' ? -q : q;
      if (mat.quantidade + delta < 0) throw regra(`Saldo insuficiente: há ${mat.quantidade} ${mat.unidade}, pedido ${Math.abs(delta)}.`);
      mat.quantidade += delta;
      const m = { id: uuid(), material_id: mat.id, tipo: p.tipo, quantidade: p.tipo === 'ajuste' ? q : Math.abs(q), saldo_apos: mat.quantidade, os_id: p.os_id || null, motivo: p.motivo || null, documento: p.documento || null, lote: p.lote || null, chave_idempotencia: p.chave, usuario: uid, criado_em: agora() };
      db.movimentos.push(m); auditar('movimentos_estoque', m.id, 'INSERT', m); salvar(); return copia(m);
    },
    async listarMovimentos({ materialId, limite = 100 } = {}) {
      exigirLogin();
      const r = db.movimentos.filter((m) => !materialId || m.material_id === materialId).slice().reverse().slice(0, limite)
        .map((m) => ({ ...m, materiais: db.materiais.find((x) => x.id === m.material_id), ordens_servico: m.os_id ? { numero: (db.ordens.find((o) => o.id === m.os_id) || {}).numero } : null }));
      return copia({ movimentos: r, nomes: nomesDe(r.map((m) => m.usuario)) });
    },

    async enviarAnexo(entidade, entidadeId, arquivo, descricao) {
      const alvo = entidade === 'os' ? achar(db.ordens, entidadeId) : achar(db.equipamentos, entidadeId);
      if (!(entidade === 'os' ? editaOS(alvo) : editaEq(alvo))) throw nega();
      const problema = validarArquivo(arquivo);
      if (problema) throw regra(problema);
      if (arquivo.size > 400 * 1024) throw regra('No modo demonstração o limite é 400 KB (o navegador guarda pouco). No Supabase o limite é 5 MB.');
      const dataUrl = await new Promise((ok, erro) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = erro; r.readAsDataURL(arquivo); });
      const a = { id: uuid(), entidade, entidade_id: entidadeId, caminho: `${entidade}/${entidadeId}/${uuid()}`, nome_original: arquivo.name, tipo_mime: arquivo.type, tamanho: arquivo.size, descricao: descricao || null, dados: dataUrl, criado_por: uid, criado_em: agora() };
      db.anexos.push(a); salvar();
      const { dados, ...resto } = a; return resto;
    },
    async linkAnexo(caminho) {
      const a = db.anexos.find((x) => x.caminho === caminho);
      if (!a) throw regra('Anexo não encontrado.');
      // navegadores bloqueiam abrir "data:" em nova aba; converte para endereço "blob:"
      const [cab, base64] = a.dados.split(',');
      const bytes = Uint8Array.from(atob(base64), (ch) => ch.charCodeAt(0));
      return URL.createObjectURL(new Blob([bytes], { type: cab.slice(5, cab.indexOf(';')) }));
    },

    async listarPerfis() { if (!gestor()) return copia(db.perfis.filter((p) => p.id === uid)); return copia(db.perfis); },
    async definirPapel(id, novo, ativo) {
      if (papel() !== 'admin') throw nega('Somente administrador altera papéis.');
      const p = achar(db.perfis, id);
      if ((novo !== 'admin' || !ativo) && p.papel === 'admin' && db.perfis.filter((x) => x.papel === 'admin' && x.ativo).length <= 1) throw regra('Não é possível remover o último administrador ativo.');
      Object.assign(p, { papel: novo, ativo }); auditar('perfis', id, 'UPDATE', p); salvar(); return copia(p);
    },
    async listarAuditoria(limite = 100) { if (papel() !== 'admin') return []; return copia(db.auditoria.slice(0, limite).map(({ depois, ...r }) => r)); },
    async convidar() { throw regra('No modo demonstração não há convites. Use os usuários fictícios da tela de entrada.'); }
  };
  return api;
}
