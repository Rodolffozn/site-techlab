// Etapas 07 e 08 | Catálogo de componentes e análise de compatibilidade.
import { h, link, botao, campo, cabecalho, cartao, tabela, aviso, lerFormulario, mostrarErros, comBotao, avisar, falha, modal, limpar, carregando, seloCompat, listaDados } from '../ui.js';
import { TIPOS, CAMPOS_POR_TIPO, normalizarItem, validarItem, semDuplicatas } from '../regras/catalogo.js';
import { verificarMontagem } from '../regras/compatibilidade.js';
import { formatarData } from '../regras/utilidades.js';

const resumoCaract = (c) => Object.entries(c || {}).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v === true ? 'sim' : v === false ? 'não' : v}`).join(' · ');
const fonteRotulo = (i) => `${i.fonte}${i.fonte_ficticia ? ' (fictício/exemplo)' : ''} · ${formatarData(i.atualizado_em)}`;

export async function catalogo(ctx) {
  const { api } = ctx;
  const resultados = h('div', {});
  const externos = h('div', {});
  const filtrosArea = h('div', { class: 'grade grade-3' });
  const form = h('form', { role: 'search' },
    h('div', { class: 'linha' },
      campo({ nome: 'texto', rotulo: 'Buscar peça', ajuda: 'Fabricante, modelo, código do fabricante ou GTIN.' }),
      campo({ nome: 'tipo', rotulo: 'Categoria', tipo: 'select', opcoes: [['', 'Todas'], ...TIPOS] })),
    filtrosArea,
    h('div', { class: 'acoes' }, botao('Buscar', null, { submit: true, tipo: 'primario' }),
      botao('Buscar também na fonte externa', (e) => comBotao(e.currentTarget, buscarExterno))));

  form.elements.tipo.addEventListener('change', () => {
    const t = form.elements.tipo.value;
    limpar(filtrosArea, (CAMPOS_POR_TIPO[t] || []).filter(([, , tp]) => tp !== 'booleano').slice(0, 6)
      .map(([k, rot]) => campo({ nome: `f_${k}`, rotulo: rot })));
  });

  async function buscar() {
    const v = lerFormulario(form);
    const filtros = Object.fromEntries(Object.entries(v).filter(([k, x]) => k.startsWith('f_') && x.trim()).map(([k, x]) => [k.slice(2), x.trim()]));
    limpar(resultados, carregando());
    try {
      const itens = await api.buscarCatalogo({ texto: v.texto, tipo: v.tipo, filtros });
      limpar(resultados, h('h2', {}, `Catálogo local (${itens.length})`), tabelaItens(ctx, itens,
        v.texto || v.tipo ? 'Nada encontrado no catálogo local. Tente a fonte externa ou cadastre a peça manualmente.' : 'Catálogo vazio.'));
    } catch (erro) { limpar(resultados, aviso('erro', `Busca local falhou: ${erro.message}`)); }
  }
  async function buscarExterno() {
    const v = lerFormulario(form);
    if (v.texto.trim().length < 2) { avisar('Digite pelo menos 2 letras para buscar na fonte externa.', 'alerta'); return; }
    limpar(externos, carregando('Consultando fonte externa…'));
    try {
      const r = await api.buscarCatalogoExterno(v.texto.trim(), v.tipo);
      const itens = semDuplicatas((r.itens || []).map((i) => normalizarItem(i, r.fonte)));
      limpar(externos, h('h2', {}, `Fonte externa: ${r.fonte} (${itens.length})`),
        r.ficticio ? aviso('alerta', 'Adaptador de DEMONSTRAÇÃO: itens fictícios para treino. Nenhuma API real está configurada.') : null,
        tabela([
          { titulo: 'Tipo', valor: (i) => i.tipo }, { titulo: 'Fabricante / modelo', valor: (i) => `${i.fabricante} ${i.modelo}` },
          { titulo: 'Características', valor: (i) => resumoCaract(i.caracteristicas) || '—' },
          { titulo: 'Ação', valor: (i) => (ctx.pode('escrever') ? botao('Guardar no catálogo local', async (e) => {
            await comBotao(e.currentTarget, async () => {
              try { await api.salvarItemCatalogo(i); avisar('Item guardado com origem e data.'); buscar(); } catch (erro) { falha(erro, 'A importação'); }
            });
          }, { pequeno: true }) : '—') }
        ], itens, { vazioTexto: 'A fonte externa não encontrou nada. Cadastre a peça manualmente.' }));
    } catch (erro) {
      limpar(externos, aviso('alerta', `Fonte externa indisponível (${erro.message}). O catálogo local continua funcionando.`));
    }
  }
  form.addEventListener('submit', (e) => { e.preventDefault(); limpar(externos); buscar(); });
  await buscar();
  return h('div', {},
    cabecalho('Pesquisa de peças', 'Catálogo de', 'componentes',
      link('/pecas/compatibilidade', 'Verificar compatibilidade', { class: 'botao' }),
      ctx.pode('escrever') ? botao('+ Cadastrar peça', () => cadastrar(ctx).then((ok) => ok && buscar()), { tipo: 'primario' }) : null),
    cartao(form), h('div', { class: 'espaco' }), resultados, h('div', { class: 'espaco' }), externos);
}

function tabelaItens(ctx, itens, vazioTexto) {
  return tabela([
    { titulo: 'Tipo', valor: (i) => i.tipo },
    { titulo: 'Fabricante / modelo', valor: (i) => `${i.fabricante} ${i.modelo}` },
    { titulo: 'Código', valor: (i) => i.codigo_fabricante || i.gtin || '—' },
    { titulo: 'Características', valor: (i) => resumoCaract(i.caracteristicas) || '—' },
    { titulo: 'Origem', valor: (i) => fonteRotulo(i) },
    { titulo: 'Ações', valor: (i) => (ctx.pode('escrever') ? h('div', { class: 'acoes' },
      botao('Editar', () => cadastrar(ctx, i).then((ok) => ok && ctx.navegar('/pecas', { substituir: true })), { pequeno: true }),
      botao('Vincular a equipamento', () => vincular(ctx, i), { pequeno: true })) : '—') }
  ], itens, { vazioTexto });
}

/** Cadastro manual quando a peça não é encontrada (Etapa 07, passos 02 e 07). */
async function cadastrar(ctx, existente) {
  const area = h('div', {});
  const form = h('form', { novalidate: true },
    campo({ nome: 'tipo', rotulo: 'Tipo', tipo: 'select', obrigatorio: true, opcoes: [['', 'Escolha…'], ...TIPOS], valor: existente ? existente.tipo : '' }),
    h('div', { class: 'grade grade-2' },
      campo({ nome: 'fabricante', rotulo: 'Fabricante', obrigatorio: true, valor: existente ? existente.fabricante : '' }),
      campo({ nome: 'modelo', rotulo: 'Modelo', obrigatorio: true, valor: existente ? existente.modelo : '' }),
      campo({ nome: 'codigo_fabricante', rotulo: 'Código do fabricante', valor: existente ? existente.codigo_fabricante : '' }),
      campo({ nome: 'gtin', rotulo: 'GTIN / código de barras (opcional)', valor: existente ? existente.gtin : '' })),
    campo({ nome: 'fonte', rotulo: 'Fonte da informação', obrigatorio: true, valor: existente ? existente.fonte : 'cadastro_local', ajuda: 'Ex.: site do fabricante (cole o endereço), manual, etiqueta da peça.' }),
    area);
  const desenharCampos = () => {
    const t = form.elements.tipo.value;
    limpar(area, t ? h('fieldset', {}, h('legend', {}, `Dados técnicos de ${t} (unidades: GB, W, mm, MT/s)`),
      h('div', { class: 'grade grade-2' }, (CAMPOS_POR_TIPO[t] || []).map(([k, rot, tp]) => {
        const atual = existente && existente.caracteristicas ? existente.caracteristicas[k] : '';
        return campo({ nome: `c_${k}`, rotulo: rot, tipo: tp === 'booleano' ? 'select' : 'text', opcoes: tp === 'booleano' ? [['', 'Não informado'], ['sim', 'Sim'], ['nao', 'Não']] : [],
          valor: tp === 'booleano' ? (atual === true ? 'sim' : atual === false ? 'nao' : '') : Array.isArray(atual) ? atual.join(', ') : atual ?? '',
          ajuda: tp === 'lista' ? 'Separe por vírgula.' : '' });
      }))) : null);
  };
  form.elements.tipo.addEventListener('change', desenharCampos);
  desenharCampos();
  const r = await modal(existente ? 'Editar peça' : 'Cadastrar peça', form, { acoes: [{ texto: 'Salvar', tipo: 'primario', aoClicar: async () => {
    const v = lerFormulario(form);
    const caracteristicas = {};
    for (const [k, x] of Object.entries(v)) if (k.startsWith('c_') && x !== '') caracteristicas[k.slice(2)] = x === 'nao' ? false : x === 'sim' ? true : x;
    const item = normalizarItem({ ...v, caracteristicas }, v.fonte.trim() || 'cadastro_local');
    const erros = validarItem(item);
    if (!mostrarErros(form, erros)) return false;
    try { await ctx.api.salvarItemCatalogo(item, existente && existente.id); avisar('Peça salva.'); return true; } catch (erro) { falha(erro, 'O cadastro da peça'); return false; }
  } }] });
  return r === true;
}

async function vincular(ctx, item) {
  const eqs = await ctx.api.listarEquipamentos({ limite: 500 });
  const form = h('form', {}, campo({ nome: 'eq', rotulo: 'Equipamento', tipo: 'select', obrigatorio: true, opcoes: [['', 'Escolha…'], ...eqs.map((e) => [e.id, `${e.codigo} · ${e.fabricante} ${e.modelo}`])] }),
    campo({ nome: 'complemento', rotulo: 'Complemento', ajuda: 'Dados que não vieram do catálogo (ex.: número do slot, capacidade instalada).' }));
  await modal(`Vincular ${item.fabricante} ${item.modelo}`, form, { acoes: [{ texto: 'Vincular', tipo: 'primario', aoClicar: async () => {
    const v = lerFormulario(form);
    if (!mostrarErros(form, v.eq ? {} : { eq: 'Escolha o equipamento.' })) return false;
    try {
      await ctx.api.adicionarComponente(v.eq, { tipo: item.tipo, descricao: `${item.fabricante} ${item.modelo}${v.complemento ? ` (${v.complemento})` : ''}`, especificacoes: item.caracteristicas, catalogo_id: item.id, origem: 'catalogo' });
      avisar('Componente adicionado à ficha do equipamento.');
      return true;
    } catch (erro) { falha(erro, 'O vínculo'); return false; }
  } }] });
}

// ---------------- Compatibilidade (Etapa 08) ----------------
export async function compatibilidade(ctx) {
  const itens = await ctx.api.buscarCatalogo({});
  const porTipo = (...tipos) => itens.filter((i) => tipos.includes(i.tipo));
  const sel = (nome, rotulo, lista) => campo({ nome, rotulo, tipo: 'select', opcoes: [['', 'Não incluir'], ...lista.map((i) => [i.id, `${i.fabricante} ${i.modelo}${i.fonte_ficticia ? ' *' : ''}`])] });
  const resultado = h('div', { 'aria-live': 'polite' });
  const form = h('form', {},
    h('div', { class: 'grade grade-3' },
      sel('cpu', 'Processador', porTipo('CPU')), sel('placa', 'Placa-mãe', porTipo('Placa-mãe')), sel('ram', 'Memória', porTipo('RAM')),
      sel('gpu', 'Placa de vídeo', porTipo('GPU')), sel('disco', 'Armazenamento', porTipo('SSD', 'HD')), sel('fonte', 'Fonte', porTipo('Fonte')),
      sel('gabinete', 'Gabinete', porTipo('Gabinete'))),
    h('p', { class: 'pequeno suave' }, '* Item com dados de exemplo/fictícios: confirme no site do fabricante.'),
    botao('Verificar', null, { submit: true, tipo: 'primario' }));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = lerFormulario(form);
    const pega = (id) => itens.find((i) => i.id === id) || null;
    const r = verificarMontagem(Object.fromEntries(Object.entries(v).map(([k, id]) => [k, pega(id)])));
    limpar(resultado,
      h('h2', {}, 'Resultado geral: ', seloCompat(r.geral, r.rotulo)),
      r.verificacoes.length ? null : aviso('info', 'Escolha pelo menos duas peças relacionadas.'),
      r.verificacoes.map((x) => cartao(
        h('h3', {}, x.verificacao, ' ', seloCompat(x.estado, x.rotulo)),
        h('p', { class: 'suave pequeno' }, x.pergunta),
        h('p', {}, x.explicacao),
        Object.keys(x.comparados).length ? listaDados(Object.entries(x.comparados).map(([k, val]) => [k, String(val)])) : null,
        x.faltando.length ? aviso('alerta', `Dados que faltam: ${x.faltando.join('; ')}`) : null)),
      aviso('info', 'O sistema só afirma compatibilidade com evidências. Versão de BIOS, revisões da placa e limites físicos devem ser confirmados na documentação do fabricante.'));
  });
  return h('div', {},
    cabecalho('Regras técnicas explicáveis', 'Análise de', 'compatibilidade', link('/pecas', 'Voltar ao catálogo', { class: 'botao' })),
    aviso('info', 'Três resultados possíveis: Compatível (há evidência), Incompatível (regra objetiva não atendida) e Não foi possível verificar (faltam dados ou depende de BIOS/firmware).'),
    cartao(form), h('div', { class: 'espaco' }), resultado);
}

export { listaDados };
