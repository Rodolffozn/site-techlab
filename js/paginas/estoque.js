// Etapa 11 | Estoque: materiais, movimentos rastreáveis, alertas e inventário físico.
import { h, link, botao, campo, cabecalho, cartao, tabela, aviso, abas, lerFormulario, mostrarErros, comBotao, avisar, falha, modal } from '../ui.js';
import { formatarData, formatarNumero, formatarMoeda, exigir, novaChave } from '../regras/utilidades.js';

const ROTULO = { entrada: 'Entrada', saida: 'Saída', devolucao: 'Devolução', ajuste: 'Ajuste' };

export async function pagina(ctx) {
  const { api } = ctx;
  const [materiais, hist] = await Promise.all([api.listarMateriais(), api.listarMovimentos({ limite: 100 })]);
  const recarregar = (aba = 0) => ctx.navegar(`/estoque?aba=${aba}`, { substituir: true });
  const baixos = materiais.filter((m) => m.ativo && Number(m.quantidade) < Number(m.estoque_minimo));

  const listaMateriais = () => h('div', {},
    baixos.length ? aviso('alerta', `Abaixo do mínimo: ${baixos.map((m) => `${m.descricao} (${formatarNumero(m.quantidade)}/${formatarNumero(m.estoque_minimo)})`).join('; ')}. Providencie reposição (sem estimar preço de mercado).`) : aviso('ok', 'Nenhum material abaixo do mínimo.'),
    tabela([
      { titulo: 'Código', valor: (m) => m.codigo },
      { titulo: 'Descrição', valor: (m) => m.descricao },
      { titulo: 'Categoria', valor: (m) => m.categoria },
      { titulo: 'Saldo', valor: (m) => h('strong', { class: Number(m.quantidade) < Number(m.estoque_minimo) ? 'selo compat-incompativel' : '' }, `${formatarNumero(m.quantidade)} ${m.unidade}`) },
      { titulo: 'Mínimo', valor: (m) => formatarNumero(m.estoque_minimo) },
      { titulo: 'Local', valor: (m) => m.local || '—' },
      { titulo: 'Custo', valor: (m) => formatarMoeda(m.custo) },
      { titulo: 'Ações', valor: (m) => h('div', { class: 'acoes' },
        ctx.pode('escrever') ? botao('Movimentar', () => movimentar(ctx, m, materiais).then((ok) => ok && recarregar(0)), { pequeno: true }) : null,
        ctx.pode('gerirEstoque') ? botao('Editar', () => editarMaterial(ctx, m).then((ok) => ok && recarregar(0)), { pequeno: true }) : null) }
    ], materiais.filter((m) => m.ativo), { vazioTexto: 'Nenhum material cadastrado.' }));

  const movimentos = () => tabela([
    { titulo: 'Data', valor: (m) => formatarData(m.criado_em, true) },
    { titulo: 'Material', valor: (m) => (m.materiais ? `${m.materiais.codigo} ${m.materiais.descricao}` : '—') },
    { titulo: 'Tipo', valor: (m) => ROTULO[m.tipo] },
    { titulo: 'Qtd.', valor: (m) => formatarNumero(m.quantidade) },
    { titulo: 'Saldo após', valor: (m) => formatarNumero(m.saldo_apos) },
    { titulo: 'OS', valor: (m) => (m.os_id ? link(`/ordens/${m.os_id}`, (m.ordens_servico && m.ordens_servico.numero) || 'abrir') : '—') },
    { titulo: 'Origem / motivo', valor: (m) => [m.documento, m.motivo, m.lote ? `lote ${m.lote}` : ''].filter(Boolean).join(' · ') || '—' },
    { titulo: 'Responsável', valor: (m) => hist.nomes[m.usuario] || '—' }
  ], hist.movimentos, { vazioTexto: 'Nenhuma movimentação.' });

  const inventario = () => {
    if (!ctx.pode('ajustarEstoque')) return aviso('info', 'A conferência física com ajuste é feita pelo professor ou administrador.');
    const ativos = materiais.filter((m) => m.ativo);
    const form = h('form', { novalidate: true },
      aviso('info', 'Conte fisicamente cada item e digite a quantidade encontrada. Só os itens com diferença geram ajuste, e todos usam a justificativa abaixo.'),
      tabela([
        { titulo: 'Material', valor: (m) => `${m.codigo} ${m.descricao}` },
        { titulo: 'No sistema', valor: (m) => `${formatarNumero(m.quantidade)} ${m.unidade}` },
        { titulo: 'Contado', valor: (m) => h('input', { type: 'number', min: '0', step: 'any', name: `cont_${m.id}`, 'aria-label': `Quantidade contada de ${m.descricao}`, class: 'campo-tabela' }) }
      ], ativos),
      campo({ nome: 'justificativa', rotulo: 'Justificativa das divergências', tipo: 'textarea', obrigatorio: true }),
      botao('Registrar ajustes', null, { submit: true, tipo: 'primario' }));
    const chaves = {};
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const v = lerFormulario(form);
      const difs = ativos.map((m) => ({ m, contado: v[`cont_${m.id}`] })).filter((x) => x.contado !== '' && Number(x.contado) !== Number(x.m.quantidade));
      if (!difs.length) { avisar('Nenhuma divergência informada.', 'alerta'); return; }
      if (!mostrarErros(form, exigir(v, { justificativa: ['Justificativa', 5] }))) return;
      await comBotao(form.querySelector('button[type=submit]'), async () => {
        let ok = 0;
        for (const { m, contado } of difs) {
          chaves[m.id] = chaves[m.id] || novaChave('inv');
          try {
            await api.registrarMovimento({ material_id: m.id, tipo: 'ajuste', quantidade: Number(contado) - Number(m.quantidade), motivo: `Inventário físico: ${v.justificativa.trim()}`, chave: chaves[m.id] });
            ok += 1;
          } catch (erro) { falha(erro, `O ajuste de ${m.descricao}`); }
        }
        avisar(`${ok} ajuste(s) registrado(s).`);
        if (ok === difs.length) recarregar(2);
      });
    });
    return form;
  };

  return h('div', {},
    cabecalho('Entrada, saída e vínculo à OS', 'Controle de', 'estoque',
      ctx.pode('gerirEstoque') ? botao('+ Cadastrar material', () => editarMaterial(ctx).then((ok) => ok && recarregar(0)), { tipo: 'primario' }) : null),
    cartao(abas([
      { titulo: `Materiais (${materiais.filter((m) => m.ativo).length})`, conteudo: listaMateriais },
      { titulo: 'Movimentações', conteudo: movimentos },
      { titulo: 'Inventário físico', conteudo: inventario }
    ], Number(ctx.query.get('aba') || 0))));
}

async function editarMaterial(ctx, m) {
  const form = h('form', { novalidate: true },
    h('div', { class: 'grade grade-2' },
      campo({ nome: 'descricao', rotulo: 'Descrição', obrigatorio: true, valor: m ? m.descricao : '' }),
      campo({ nome: 'categoria', rotulo: 'Categoria', obrigatorio: true, valor: m ? m.categoria : '' }),
      campo({ nome: 'fabricante', rotulo: 'Fabricante', valor: m ? m.fabricante : '' }),
      campo({ nome: 'unidade', rotulo: 'Unidade', valor: m ? m.unidade : 'un', ajuda: 'un, m, g, caixa…' }),
      campo({ nome: 'estoque_minimo', rotulo: 'Estoque mínimo', tipo: 'number', valor: m ? m.estoque_minimo : '0', attrs: { min: 0, step: 'any' } }),
      campo({ nome: 'local', rotulo: 'Local de guarda', valor: m ? m.local : '' }),
      campo({ nome: 'custo', rotulo: 'Custo unitário (opcional, R$)', tipo: 'number', valor: m ? m.custo ?? '' : '', attrs: { min: 0, step: '0.01' } })),
    m ? campo({ nome: 'ativo', rotulo: 'Material ativo', tipo: 'checkbox', valor: m.ativo }) : null,
    aviso('info', m ? 'O saldo não é editado aqui: use "Movimentar" (entrada, devolução ou ajuste).' : 'O material nasce com saldo zero. Registre a quantidade inicial como "Entrada", com nota ou documento.'));
  const r = await modal(m ? `Editar ${m.codigo}` : 'Cadastrar material', form, { acoes: [{ texto: 'Salvar', tipo: 'primario', aoClicar: async () => {
    const v = lerFormulario(form);
    if (!mostrarErros(form, exigir(v, { descricao: ['Descrição', 3], categoria: ['Categoria'] }))) return false;
    const dados = { descricao: v.descricao.trim(), categoria: v.categoria.trim(), fabricante: v.fabricante.trim() || null, unidade: v.unidade.trim() || 'un', estoque_minimo: Number(v.estoque_minimo || 0), local: v.local.trim() || null, custo: v.custo === '' ? null : Number(v.custo) };
    if (m) dados.ativo = v.ativo;
    try { await ctx.api.salvarMaterial(dados, m && m.id); avisar('Material salvo.'); return true; } catch (erro) { falha(erro, 'O cadastro do material'); return false; }
  } }] });
  return r === true;
}

async function movimentar(ctx, m) {
  const tipos = [['entrada', 'Entrada (compra, doação)'], ['saida', 'Saída para uma OS'], ['devolucao', 'Devolução']];
  if (ctx.pode('ajustarEstoque')) tipos.push(['ajuste', 'Ajuste de inventário (+ ou -)']);
  const ordens = await ctx.api.listarOS({ abertas: true, limite: 200 });
  let chave = novaChave('est');
  const form = h('form', { novalidate: true },
    aviso('info', `${m.codigo} ${m.descricao}: saldo atual ${formatarNumero(m.quantidade)} ${m.unidade}.`),
    h('div', { class: 'grade grade-2' },
      campo({ nome: 'tipo', rotulo: 'Tipo', tipo: 'select', opcoes: tipos, valor: 'entrada' }),
      campo({ nome: 'quantidade', rotulo: 'Quantidade', tipo: 'number', obrigatorio: true, attrs: { step: 'any' }, ajuda: 'No ajuste, use negativo para diminuir.' }),
      campo({ nome: 'os_id', rotulo: 'OS (obrigatória na saída)', tipo: 'select', opcoes: [['', 'Nenhuma'], ...ordens.map((o) => [o.id, `${o.numero} · ${o.solicitante}`])] }),
      campo({ nome: 'documento', rotulo: 'Documento / nota', ajuda: 'Na entrada: número da nota ou termo de doação.' }),
      campo({ nome: 'lote', rotulo: 'Lote (opcional)' }),
      campo({ nome: 'motivo', rotulo: 'Motivo', ajuda: 'Obrigatório em devolução e ajuste.' })));
  const r = await modal('Movimentar estoque', form, { acoes: [{ texto: 'Registrar', tipo: 'primario', aoClicar: async () => {
    const v = lerFormulario(form);
    const erros = {};
    const q = Number(v.quantidade);
    if (!v.quantidade || !q) erros.quantidade = 'Informe a quantidade.';
    else if (v.tipo !== 'ajuste' && q < 0) erros.quantidade = 'Use valor positivo.';
    if (v.tipo === 'saida' && !v.os_id) erros.os_id = 'Saída exige a OS.';
    if (['devolucao', 'ajuste'].includes(v.tipo) && v.motivo.trim().length < 5) erros.motivo = 'Informe o motivo (mín. 5 caracteres).';
    if (!mostrarErros(form, erros)) return false;
    try {
      await ctx.api.registrarMovimento({ ...v, material_id: m.id, quantidade: q, chave });
      chave = novaChave('est');
      avisar('Movimento registrado.');
      return true;
    } catch (erro) { falha(erro, 'O movimento'); return false; }
  } }] });
  return r === true;
}
