// Etapa 05 | Cadastro inteligente de computadores + Etapa 10 (inventário).
import { h, link, botao, campo, cabecalho, cartao, tabela, selo, aviso, abas, listaDados, lerFormulario, mostrarErros, comBotao, avisar, falha, modal, confirmar, carregando, limpar, vazio } from '../ui.js';
import { formatarData, exigir, hojeISO } from '../regras/utilidades.js';
import { TIPOS } from '../regras/catalogo.js';
import { interpretarInventario, compararComponentes } from '../regras/inventario.js';
import { qrSvg } from '../qr.js';
import { blocoAnexos } from './comum.js';

export const CATEGORIAS = ['Notebook', 'Desktop', 'All-in-one', 'Monitor', 'Servidor', 'Outro'];
export const ESTADOS_EQUIP = ['Ativo', 'Em manutenção', 'Aguardando peça', 'Baixado'];

// ---------------- Lista com busca e paginação ----------------
export async function lista(ctx) {
  const { api } = ctx;
  const POR_PAGINA = 30;
  let pagina = 0;
  let itens = [];
  const area = h('div', {}, carregando());
  const form = h('form', { role: 'search', class: 'linha nao-imprimir' },
    campo({ nome: 'busca', rotulo: 'Buscar', valor: ctx.query.get('busca') || '', ajuda: 'Patrimônio, código, fabricante, modelo, responsável ou local.' }),
    campo({ nome: 'arquivados', rotulo: 'Incluir arquivados', tipo: 'checkbox' }),
    botao('Buscar', null, { submit: true }));

  async function carregar(reiniciar) {
    if (reiniciar) { pagina = 0; itens = []; limpar(area, carregando()); }
    const d = lerFormulario(form);
    const novos = await api.listarEquipamentos({ busca: d.busca, arquivados: d.arquivados, limite: POR_PAGINA, offset: pagina * POR_PAGINA });
    itens = itens.concat(novos);
    limpar(area,
      h('p', { class: 'suave pequeno', 'aria-live': 'polite' }, `${itens.length} equipamento(s) exibido(s).`),
      tabela([
        { titulo: 'Código', valor: (e) => link(`/equipamentos/${e.id}`, e.codigo) },
        { titulo: 'Categoria', valor: (e) => e.categoria },
        { titulo: 'Fabricante / modelo', valor: (e) => `${e.fabricante} ${e.modelo}` },
        { titulo: 'Patrimônio', valor: (e) => e.patrimonio || '—' },
        { titulo: 'Local', valor: (e) => e.localizacao || '—' },
        { titulo: 'Estado', valor: (e) => (e.arquivado ? 'Arquivado' : e.estado) }
      ], itens, { vazioTexto: d.busca ? `Nada encontrado para "${d.busca}". Confira a grafia ou cadastre o equipamento.` : 'Nenhum equipamento cadastrado ainda.', aoClicar: (e) => ctx.navegar(`/equipamentos/${e.id}`), legenda: 'Equipamentos' }),
      novos.length === POR_PAGINA ? botao('Carregar mais', async (e) => { pagina += 1; await comBotao(e.currentTarget, () => carregar(false)); }) : null);
  }
  form.addEventListener('submit', (e) => { e.preventDefault(); carregar(true).catch((erro) => falha(erro, 'A busca')); });
  await carregar(true);
  return h('div', {},
    cabecalho('Patrimônio e histórico', 'Equipamentos', 'na bancada', ctx.pode('escrever') ? link('/equipamentos/novo', '+ Cadastrar equipamento', { class: 'botao primario' }) : null),
    cartao(form), h('div', { class: 'espaco' }), area);
}

// ---------------- Formulário (novo e editar) ----------------
export async function formulario(ctx) {
  const { api, params } = ctx;
  if (!ctx.pode('escrever')) return aviso('erro', 'Seu perfil não pode cadastrar ou editar equipamentos.');
  const editando = !!params.id;
  const [atual, clientes] = await Promise.all([editando ? api.obterEquipamento(params.id).then((r) => r.equipamento) : null, api.listarClientes()]);
  const v = atual || { categoria: '', estado: 'Ativo', data_entrada: hojeISO() };

  const form = h('form', { novalidate: true },
    h('fieldset', {}, h('legend', {}, 'Identificação'),
      h('div', { class: 'grade grade-3' },
        campo({ nome: 'categoria', rotulo: 'Categoria', tipo: 'select', opcoes: [['', 'Escolha…'], ...CATEGORIAS], valor: v.categoria, obrigatorio: true }),
        campo({ nome: 'fabricante', rotulo: 'Fabricante', valor: v.fabricante, obrigatorio: true }),
        campo({ nome: 'modelo', rotulo: 'Modelo', valor: v.modelo, obrigatorio: true, ajuda: 'Se não souber, escreva "a confirmar".' }),
        campo({ nome: 'patrimonio', rotulo: 'Patrimônio', valor: v.patrimonio, ajuda: 'Número da etiqueta da instituição, se houver.' }),
        campo({ nome: 'numero_serie', rotulo: 'Número de série (opcional)', valor: v.numero_serie }),
        campo({ nome: 'data_entrada', rotulo: 'Data de entrada', tipo: 'date', valor: v.data_entrada, obrigatorio: true }))),
    h('fieldset', {}, h('legend', {}, 'Responsável e local'),
      h('div', { class: 'grade grade-3' },
        campo({ nome: 'cliente_id', rotulo: 'Dono ou setor (cliente)', tipo: 'select', opcoes: [['', 'Nenhum'], ...clientes.map((c) => [c.id, `${c.nome}${c.setor ? ` (${c.setor})` : ''}`])], valor: v.cliente_id || '' }),
        campo({ nome: 'responsavel', rotulo: 'Responsável', valor: v.responsavel }),
        campo({ nome: 'localizacao', rotulo: 'Localização', valor: v.localizacao }),
        campo({ nome: 'estado', rotulo: 'Estado', tipo: 'select', opcoes: ESTADOS_EQUIP, valor: v.estado, obrigatorio: true }))),
    campo({ nome: 'observacoes', rotulo: 'Observações', tipo: 'textarea', valor: v.observacoes, ajuda: 'Não registre senhas nem dados pessoais.' }),
    h('div', { class: 'acoes' },
      botao(editando ? 'Salvar alterações' : 'Cadastrar equipamento', null, { tipo: 'primario', submit: true }),
      botao('Novo cliente/setor', async () => {
        const c = await novoCliente(ctx);
        if (c) {
          const sel = form.elements.cliente_id;
          sel.appendChild(h('option', { value: c.id }, c.nome));
          sel.value = c.id;
        }
      }),
      link(editando ? `/equipamentos/${params.id}` : '/equipamentos', 'Cancelar', { class: 'botao' })));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = lerFormulario(form);
    const erros = exigir(d, { categoria: ['Categoria'], fabricante: ['Fabricante', 2], modelo: ['Modelo'], data_entrada: ['Data de entrada'] });
    if (!mostrarErros(form, erros)) return;
    const dados = {
      categoria: d.categoria, fabricante: d.fabricante.trim(), modelo: d.modelo.trim(),
      patrimonio: d.patrimonio.trim() || null, numero_serie: d.numero_serie.trim() || null, data_entrada: d.data_entrada,
      cliente_id: d.cliente_id || null, responsavel: d.responsavel.trim() || null, localizacao: d.localizacao.trim() || null,
      estado: d.estado, observacoes: d.observacoes.trim() || null
    };
    await comBotao(form.querySelector('button[type=submit]'), async () => {
      try {
        const r = editando ? await api.atualizarEquipamento(params.id, dados) : await api.criarEquipamento(dados);
        avisar(editando ? 'Alterações salvas.' : `Equipamento ${r.codigo} cadastrado.`);
        ctx.navegar(`/equipamentos/${r.id}`);
      } catch (erro) {
        if (erro.codigo === '23505') mostrarErros(form, { patrimonio: 'Já existe equipamento com este patrimônio.' });
        else falha(erro, 'O cadastro');
      }
    });
  });
  return h('div', {}, cabecalho('Ficha técnica', editando ? 'Editar' : 'Cadastrar', editando ? atual.codigo : 'equipamento'), cartao(form));
}

export async function novoCliente(ctx) {
  const form = h('form', {},
    campo({ nome: 'nome', rotulo: 'Nome da pessoa ou do setor', obrigatorio: true }),
    campo({ nome: 'setor', rotulo: 'Setor' }),
    campo({ nome: 'contato', rotulo: 'Contato (ramal ou e-mail institucional)', ajuda: 'Só o necessário para o atendimento.' }));
  return modal('Novo cliente ou setor', form, { acoes: [{ texto: 'Salvar', tipo: 'primario', aoClicar: async () => {
    const d = lerFormulario(form);
    if (!mostrarErros(form, exigir(d, { nome: ['Nome', 2] }))) return false;
    try { return await ctx.api.criarCliente(d); } catch (erro) { falha(erro, 'O cadastro do cliente'); return false; }
  } }] });
}

// ---------------- Ficha com histórico, componentes, anexos e QR ----------------
export async function ficha(ctx) {
  const { api, params } = ctx;
  const d = await api.obterEquipamento(params.id);
  const eq = d.equipamento;
  const podeEditar = ctx.pode('escrever');
  const recarregar = () => ctx.navegar(`/equipamentos/${eq.id}`, { substituir: true });
  const url = `${location.origin}/equipamentos/${eq.id}`;

  const dados = () => listaDados([
    ['Código interno', eq.codigo], ['Categoria', eq.categoria], ['Fabricante / modelo', `${eq.fabricante} ${eq.modelo}`],
    ['Patrimônio', eq.patrimonio], ['Número de série', eq.numero_serie], ['Dono ou setor', eq.clientes ? eq.clientes.nome : null],
    ['Responsável', eq.responsavel], ['Localização', eq.localizacao], ['Estado', eq.arquivado ? 'Arquivado' : eq.estado],
    ['Data de entrada', formatarData(eq.data_entrada)], ['Observações', eq.observacoes],
    ['Cadastrado por', `${d.nomes[eq.criado_por] || '—'} em ${formatarData(eq.criado_em, true)}`],
    ['Última alteração', eq.atualizado_em ? `${d.nomes[eq.atualizado_por] || '—'} em ${formatarData(eq.atualizado_em, true)}` : null]
  ]);

  const componentes = () => h('div', {},
    tabela([
      { titulo: 'Tipo', valor: (c) => c.tipo },
      { titulo: 'Descrição', valor: (c) => c.descricao },
      { titulo: 'Especificações', valor: (c) => Object.entries(c.especificacoes || {}).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`).join(' · ') || '—' },
      { titulo: 'Origem', valor: (c) => ({ manual: 'Manual', inventario_windows: 'Inventário Windows', catalogo: 'Catálogo' }[c.origem] || c.origem) },
      ...(podeEditar ? [{ titulo: 'Ação', valor: (c) => botao('Remover', async (e) => {
        if (!await confirmar('Remover componente', `Remover "${c.descricao}" da ficha?`, 'Remover', 'perigo')) return;
        await comBotao(e.currentTarget, async () => { try { await api.removerComponente(c.id); recarregar(); } catch (erro) { falha(erro, 'A remoção'); } });
      }, { pequeno: true, tipo: 'perigo', rotulo: `Remover ${c.descricao}` }) }] : [])
    ], d.componentes, { vazioTexto: 'Nenhum componente registrado. Adicione manualmente ou importe o inventário do Windows.' }),
    podeEditar ? h('div', { class: 'acoes', style: undefined },
      botao('+ Adicionar componente', () => adicionarComponente(ctx, eq.id).then((ok) => ok && recarregar())),
      botao('Importar inventário do Windows', () => importarInventario(ctx, eq, d.componentes).then((ok) => ok && recarregar()))) : null);

  const historico = () => h('div', {},
    h('h3', {}, 'Ordens de serviço'),
    tabela([
      { titulo: 'OS', valor: (o) => link(`/ordens/${o.id}`, o.numero) },
      { titulo: 'Abertura', valor: (o) => formatarData(o.data_abertura) },
      { titulo: 'Defeito', valor: (o) => o.defeito_relatado },
      { titulo: 'Técnico', valor: (o) => d.nomes[o.tecnico_id] || '—' },
      { titulo: 'Situação', valor: (o) => selo(o.estado) }
    ], d.ordens, { vazioTexto: 'Este equipamento ainda não teve atendimentos.' }),
    h('div', { class: 'espaco' }),
    h('h3', {}, 'Peças aplicadas e substituições'),
    tabela([
      { titulo: 'Data', valor: (m) => formatarData(m.criado_em, true) },
      { titulo: 'Material', valor: (m) => (m.materiais ? m.materiais.descricao : '—') },
      { titulo: 'Movimento', valor: (m) => (m.tipo === 'saida' ? 'Aplicada' : m.tipo === 'devolucao' ? 'Devolvida' : m.tipo) },
      { titulo: 'Qtd.', valor: (m) => String(Number(m.quantidade)) }
    ], d.movimentos, { vazioTexto: 'Nenhuma peça registrada.' }));

  const etiqueta = () => h('div', { class: 'etiqueta etiqueta-alvo' },
    h('div', { class: 'qr' }, qrSvg(url, `QR da ficha ${eq.codigo}`)),
    h('div', {}, h('p', { class: 'codigo' }, eq.codigo), h('p', { class: 'suave pequeno' }, 'TECHLAB IA · Identificador interno, sem dados pessoais.'),
      botao('Imprimir etiqueta', () => { document.body.classList.add('modo-etiqueta'); window.print(); document.body.classList.remove('modo-etiqueta'); }, { tipo: 'nao-imprimir' })));

  return h('div', {},
    cabecalho(`${eq.categoria} · ${eq.estado}${eq.arquivado ? ' · Arquivado' : ''}`, eq.codigo, `${eq.fabricante} ${eq.modelo}`,
      podeEditar && !eq.arquivado ? link(`/ordens/nova?equipamento=${eq.id}`, 'Abrir OS', { class: 'botao primario' }) : null,
      podeEditar ? link(`/equipamentos/${eq.id}/editar`, 'Editar', { class: 'botao' }) : null,
      podeEditar ? botao(eq.arquivado ? 'Reativar' : 'Arquivar', async (e) => {
        const ok = await confirmar(eq.arquivado ? 'Reativar equipamento' : 'Arquivar equipamento', eq.arquivado ? 'O equipamento volta às buscas.' : 'O equipamento sai das buscas, mas o histórico é mantido.');
        if (!ok) return;
        await comBotao(e.currentTarget, async () => { try { await api.atualizarEquipamento(eq.id, { arquivado: !eq.arquivado }); recarregar(); } catch (erro) { falha(erro, 'A alteração'); } });
      }) : null),
    cartao(abas([
      { titulo: 'Dados', conteudo: dados },
      { titulo: `Componentes (${d.componentes.length})`, conteudo: componentes },
      { titulo: `Histórico (${d.ordens.length})`, conteudo: historico },
      { titulo: `Anexos (${d.anexos.length})`, conteudo: () => blocoAnexos(ctx, 'equipamento', eq.id, d.anexos, podeEditar, recarregar) },
      { titulo: 'Etiqueta QR', conteudo: etiqueta }
    ], ctx.query.get('aba') === 'componentes' ? 1 : 0)));
}

async function adicionarComponente(ctx, eqId) {
  const form = h('form', {},
    campo({ nome: 'tipo', rotulo: 'Tipo', tipo: 'select', opcoes: [['', 'Escolha…'], ...TIPOS], obrigatorio: true }),
    campo({ nome: 'descricao', rotulo: 'Descrição', obrigatorio: true, ajuda: 'Ex.: Intel Core i5-10500, 16 GB DDR4 (2 x 8), SSD 480 GB.' }));
  const r = await modal('Adicionar componente', form, { acoes: [{ texto: 'Adicionar', tipo: 'primario', aoClicar: async () => {
    const d = lerFormulario(form);
    if (!mostrarErros(form, exigir(d, { tipo: ['Tipo'], descricao: ['Descrição', 2] }))) return false;
    try { await ctx.api.adicionarComponente(eqId, { tipo: d.tipo, descricao: d.descricao.trim() }); return true; } catch (erro) { falha(erro, 'A inclusão'); return false; }
  } }] });
  return r === true;
}

// Etapa 10: importar JSON do script, mostrar diferenças e só gravar o que o técnico aprovar
async function importarInventario(ctx, eq, atuais) {
  const area = h('div', {});
  const entrada = h('input', { type: 'file', accept: '.json,application/json', id: 'inv-arquivo' });
  let analise = null;
  entrada.addEventListener('change', async () => {
    const arq = entrada.files[0];
    if (!arq) return;
    try {
      const inv = interpretarInventario(await arq.text());
      analise = compararComponentes(atuais, inv.componentes);
      limpar(area,
        aviso('info', `Inventário de "${inv.computador || 'computador'}" gerado em ${formatarData(inv.gerado_em, true)}. Confirme visualmente que é o equipamento ${eq.codigo} antes de salvar.`),
        h('h3', {}, `Novos (${analise.adicionar.length}) — marque o que deve entrar na ficha`),
        analise.adicionar.length ? h('div', {}, analise.adicionar.map((c, i) => h('label', { class: 'caixa' }, h('input', { type: 'checkbox', name: `novo-${i}`, checked: true }), ` ${c.tipo}: ${c.descricao}`))) : h('p', {}, 'Nada novo.'),
        h('h3', {}, `Já cadastrados (${analise.iguais.length})`), h('p', { class: 'pequeno' }, analise.iguais.map((c) => `${c.tipo}: ${c.descricao}`).join(' · ') || '—'),
        h('h3', {}, `Na ficha, mas não no inventário (${analise.ausentes_no_inventario.length})`),
        h('p', { class: 'pequeno' }, analise.ausentes_no_inventario.map((c) => `${c.tipo}: ${c.descricao}`).join(' · ') || '—'),
        analise.ausentes_no_inventario.length ? aviso('alerta', 'Itens ausentes NÃO são removidos automaticamente. Confira fisicamente e remova na aba Componentes se for o caso.') : null);
    } catch (erro) {
      analise = null;
      limpar(area, aviso('erro', erro.message));
    }
  });
  const conteudo = h('div', {},
    h('p', {}, 'No computador, rode o script ', h('code', {}, 'ferramentas/inventario-windows.ps1'), '. Ele mostra os dados coletados e gera um arquivo JSON. Escolha esse arquivo aqui:'),
    h('div', { class: 'campo' }, h('label', { for: 'inv-arquivo' }, 'Arquivo do inventário (.json)'), entrada), area);
  const r = await modal(`Importar inventário para ${eq.codigo}`, conteudo, { acoes: [{ texto: 'Salvar selecionados', tipo: 'primario', aoClicar: async (caixa) => {
    if (!analise) { avisar('Escolha um arquivo válido primeiro.', 'erro'); return false; }
    const escolhidos = analise.adicionar.filter((_, i) => { const c = caixa.querySelector(`input[name="novo-${i}"]`); return c && c.checked; });
    if (!escolhidos.length) { avisar('Nenhum item selecionado.', 'alerta'); return false; }
    try {
      for (const c of escolhidos) await ctx.api.adicionarComponente(eq.id, { ...c, origem: 'inventario_windows' });
      avisar(`${escolhidos.length} componente(s) adicionados.`);
      return true;
    } catch (erro) { falha(erro, 'A importação'); return false; }
  } }] });
  return r === true;
}

export { vazio };
