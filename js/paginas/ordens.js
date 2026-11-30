// Etapa 06 | Lista de OS e abertura com campos obrigatórios + checklist de recebimento.
import { h, link, botao, campo, cabecalho, cartao, tabela, selo, aviso, lerFormulario, mostrarErros, comBotao, avisar, falha, carregando, limpar } from '../ui.js';
import { formatarData, exigir, hojeISO } from '../regras/utilidades.js';
import { ESTADOS } from '../regras/estados-os.js';
import { novoCliente } from './equipamentos.js';

export async function lista(ctx) {
  const { api } = ctx;
  const POR_PAGINA = 30;
  let pagina = 0; let itens = [];
  const area = h('div', {}, carregando());
  const form = h('form', { role: 'search', class: 'linha' },
    campo({ nome: 'busca', rotulo: 'Buscar', valor: ctx.query.get('busca') || '', ajuda: 'Número, solicitante ou defeito.' }),
    campo({ nome: 'estado', rotulo: 'Situação', tipo: 'select', opcoes: [['', 'Todas'], ['__abertas', 'Somente abertas'], ...ESTADOS.map((e) => e.nome)], valor: ctx.query.get('estado') || '' }),
    botao('Filtrar', null, { submit: true }));
  async function carregar(reiniciar) {
    if (reiniciar) { pagina = 0; itens = []; limpar(area, carregando()); }
    const d = lerFormulario(form);
    const novos = await api.listarOS({ busca: d.busca, estado: d.estado === '__abertas' ? '' : d.estado, abertas: d.estado === '__abertas', limite: POR_PAGINA, offset: pagina * POR_PAGINA });
    itens = itens.concat(novos);
    limpar(area,
      h('p', { class: 'suave pequeno', 'aria-live': 'polite' }, `${itens.length} ordem(ns) exibida(s).`),
      tabela([
        { titulo: 'OS', valor: (o) => link(`/ordens/${o.id}`, o.numero) },
        { titulo: 'Equipamento', valor: (o) => (o.equipamentos ? `${o.equipamentos.codigo} · ${o.equipamentos.fabricante} ${o.equipamentos.modelo}` : '—') },
        { titulo: 'Solicitante', valor: (o) => o.solicitante },
        { titulo: 'Defeito', valor: (o) => o.defeito_relatado },
        { titulo: 'Prioridade', valor: (o) => o.prioridade },
        { titulo: 'Abertura', valor: (o) => formatarData(o.data_abertura) },
        { titulo: 'Situação', valor: (o) => selo(o.estado) }
      ], itens, { vazioTexto: 'Nenhuma OS encontrada com esses filtros.', aoClicar: (o) => ctx.navegar(`/ordens/${o.id}`), legenda: 'Ordens de serviço' }),
      novos.length === POR_PAGINA ? botao('Carregar mais', async (e) => { pagina += 1; await comBotao(e.currentTarget, () => carregar(false)); }) : null);
  }
  form.addEventListener('submit', (e) => { e.preventDefault(); carregar(true).catch((erro) => falha(erro, 'O filtro')); });
  await carregar(true);
  return h('div', {},
    cabecalho('Da bancada ao relatório', 'Ordens de', 'serviço', ctx.pode('escrever') ? link('/ordens/nova', '+ Nova OS', { class: 'botao primario' }) : null),
    cartao(form), h('div', { class: 'espaco' }), area);
}

export async function nova(ctx) {
  const { api } = ctx;
  if (!ctx.pode('escrever')) return aviso('erro', 'Seu perfil não pode abrir ordens de serviço.');
  const [equipamentos, tecnicos, clientes] = await Promise.all([api.listarEquipamentos({ limite: 500 }), api.listarTecnicos(), api.listarClientes()]);
  if (!equipamentos.length) {
    return h('div', {}, cabecalho('Atendimento', 'Nova', 'OS'), aviso('alerta', 'Cadastre o equipamento antes de abrir a OS. '), link('/equipamentos/novo', 'Cadastrar equipamento', { class: 'botao primario' }));
  }
  const eqInicial = ctx.query.get('equipamento') || '';
  const eqSel = equipamentos.find((e) => e.id === eqInicial);
  const form = h('form', { novalidate: true },
    h('fieldset', {}, h('legend', {}, 'Dados obrigatórios'),
      h('div', { class: 'grade grade-2' },
        campo({ nome: 'equipamento_id', rotulo: 'Equipamento', tipo: 'select', obrigatorio: true, valor: eqInicial,
          opcoes: [['', 'Escolha…'], ...equipamentos.map((e) => [e.id, `${e.codigo} · ${e.fabricante} ${e.modelo}${e.patrimonio ? ` · ${e.patrimonio}` : ''}`])] }),
        campo({ nome: 'cliente_id', rotulo: 'Cliente / setor', tipo: 'select', opcoes: [['', 'Nenhum'], ...clientes.map((c) => [c.id, c.nome])] }),
        campo({ nome: 'solicitante', rotulo: 'Solicitante', obrigatorio: true, valor: eqSel ? eqSel.responsavel || '' : '' }),
        campo({ nome: 'prioridade', rotulo: 'Prioridade inicial', tipo: 'select', opcoes: ['Baixa', 'Média', 'Alta', 'Urgente'], valor: 'Média', obrigatorio: true }),
        campo({ nome: 'tecnico_id', rotulo: 'Técnico responsável', tipo: 'select', opcoes: [['', 'Definir depois'], ...tecnicos.map((t) => [t.id, t.nome])], valor: ctx.pode('atribuir') ? '' : ctx.usuario.id }),
        campo({ nome: 'data_abertura', rotulo: 'Data', tipo: 'date', valor: hojeISO(), attrs: { readonly: true }, ajuda: 'Preenchida automaticamente.' })),
      campo({ nome: 'defeito_relatado', rotulo: 'Defeito relatado', tipo: 'textarea', obrigatorio: true, ajuda: 'Use as palavras do solicitante. Mínimo de 10 caracteres.' })),
    h('fieldset', {}, h('legend', {}, 'Checklist de recebimento'),
      h('div', { class: 'grade grade-2' },
        campo({ nome: 'estado_fisico', rotulo: 'Estado físico', tipo: 'textarea', ajuda: 'Riscos, trincas, peças soltas.' }),
        campo({ nome: 'acessorios', rotulo: 'Acessórios entregues', tipo: 'textarea', ajuda: 'Carregador, cabos, mochila…' })),
      campo({ nome: 'tem_senha', rotulo: 'O sistema tem senha (NÃO anote a senha)', tipo: 'checkbox' }),
      campo({ nome: 'observacoes', rotulo: 'Observações', tipo: 'textarea' }),
      aviso('info', 'Fotos de entrada podem ser anexadas logo após salvar, na aba Anexos da OS.')),
    h('div', { class: 'acoes' }, botao('Abrir OS', null, { tipo: 'primario', submit: true }),
      botao('Novo cliente/setor', async () => {
        const c = await novoCliente(ctx);
        if (c) { const s = form.elements.cliente_id; s.appendChild(h('option', { value: c.id }, c.nome)); s.value = c.id; }
      }),
      link('/ordens', 'Cancelar', { class: 'botao' })));
  form.elements.equipamento_id.addEventListener('change', () => {
    const e = equipamentos.find((x) => x.id === form.elements.equipamento_id.value);
    if (e && !form.elements.solicitante.value) form.elements.solicitante.value = e.responsavel || '';
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = lerFormulario(form);
    const erros = exigir(d, { equipamento_id: ['Equipamento'], solicitante: ['Solicitante', 2], defeito_relatado: ['Defeito relatado', 10] });
    if (!mostrarErros(form, erros)) return;
    await comBotao(form.querySelector('button[type=submit]'), async () => {
      try {
        const os = await api.criarOS({
          equipamento_id: d.equipamento_id, cliente_id: d.cliente_id || null, solicitante: d.solicitante.trim(),
          defeito_relatado: d.defeito_relatado.trim(), prioridade: d.prioridade, tecnico_id: d.tecnico_id || null,
          checklist_recebimento: { estado_fisico: d.estado_fisico.trim(), acessorios: d.acessorios.trim(), tem_senha: d.tem_senha, observacoes: d.observacoes.trim() }
        });
        avisar(`${os.numero} aberta.`);
        ctx.navegar(`/ordens/${os.id}`);
      } catch (erro) { falha(erro, 'A abertura da OS'); }
    });
  });
  return h('div', {}, cabecalho('Atendimento', 'Nova', 'OS'), cartao(form));
}
