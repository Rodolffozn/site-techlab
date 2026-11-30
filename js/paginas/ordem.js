// Etapas 06, 09 e 11 | Detalhe da OS: fluxo, diagnóstico (com IA), orçamento, peças e validação.
import { h, link, botao, campo, cabecalho, cartao, tabela, selo, aviso, abas, listaDados, lerFormulario, mostrarErros, comBotao, avisar, falha, modal, limpar } from '../ui.js';
import { formatarData, formatarMoeda, formatarNumero, exigir, novaChave } from '../regras/utilidades.js';
import { proximosEstados, estadoEhFinal } from '../regras/estados-os.js';
import { SINTOMAS, PERGUNTAS_COLETA, roteiroLocal, dadosMinimos } from '../regras/diagnostico.js';
import { blocoAnexos } from './comum.js';

export async function pagina(ctx) {
  const { api, params } = ctx;
  const [d, fluxo, tecnicos] = await Promise.all([api.obterOS(params.id), api.estadosOS(), ctx.pode('atribuir') ? api.listarTecnicos() : Promise.resolve([])]);
  const { os, equipamento: eq } = d;
  const nome = (id) => (id ? d.nomes[id] || 'Usuário' : '—');
  const final = estadoEhFinal(os.estado, fluxo.estados);
  const podeEditar = ctx.pode('escrever') && (ctx.pode('atribuir') || os.tecnico_id === ctx.usuario.id || os.criado_por === ctx.usuario.id);
  const editavel = podeEditar && !final;
  const recarregar = (aba) => ctx.navegar(`/ordens/${os.id}${aba !== undefined ? `?aba=${aba}` : ''}`, { substituir: true });
  const ck = os.checklist_recebimento || {};

  // ---------- Mudar situação ----------
  async function mudarSituacao() {
    const opcoes = proximosEstados(os.estado, fluxo.transicoes);
    const form = h('form', {},
      aviso('info', `Situação atual: ${os.estado}.`),
      campo({ nome: 'para', rotulo: 'Nova situação', tipo: 'select', obrigatorio: true, opcoes: [['', 'Escolha…'], ...opcoes.map((t) => [t.para, `${t.para}${t.exige_motivo ? ' (exige motivo)' : ''}`])] }),
      campo({ nome: 'motivo', rotulo: 'Motivo / observação', tipo: 'textarea', ajuda: 'Obrigatório (mín. 10 caracteres) para cancelar, reabrir ou voltar etapa.' }),
      h('div', { class: 'msg', 'aria-live': 'polite' }));
    await modal('Mudar situação da OS', form, { acoes: [{ texto: 'Confirmar mudança', tipo: 'primario', aoClicar: async () => {
      const v = lerFormulario(form);
      if (!mostrarErros(form, exigir(v, { para: ['Nova situação'] }))) return false;
      try {
        await api.mudarEstado(os.id, v.para, v.motivo.trim());
        avisar(`Situação alterada para "${v.para}".`);
        recarregar();
        return true;
      } catch (erro) {
        limpar(form.querySelector('.msg'), aviso('erro', erro.message));
        return false;
      }
    } }] });
  }

  // ---------- Resumo ----------
  const resumo = () => {
    const blocos = [
      listaDados([
        ['Equipamento', eq ? link(`/equipamentos/${eq.id}`, `${eq.codigo} · ${eq.fabricante} ${eq.modelo}`) : '—'],
        ['Patrimônio', eq && eq.patrimonio], ['Solicitante', os.solicitante], ['Cliente / setor', d.cliente ? d.cliente.nome : null],
        ['Defeito relatado', os.defeito_relatado], ['Prioridade', os.prioridade], ['Técnico responsável', nome(os.tecnico_id)],
        ['Abertura', formatarData(os.data_abertura)], ['Aberta por', nome(os.criado_por)]
      ]),
      h('div', { class: 'espaco' }),
      h('h3', {}, 'Checklist de recebimento'),
      listaDados([['Estado físico', ck.estado_fisico], ['Acessórios', ck.acessorios], ['Senha do sistema', ck.tem_senha ? 'Possui (não registrada)' : 'Não informada / não possui'], ['Observações', ck.observacoes]])
    ];
    if (editavel) {
      const form = h('form', { novalidate: true },
        h('h3', {}, 'Atualizar dados'),
        h('div', { class: 'grade grade-2' },
          campo({ nome: 'prioridade', rotulo: 'Prioridade', tipo: 'select', opcoes: ['Baixa', 'Média', 'Alta', 'Urgente'], valor: os.prioridade }),
          ctx.pode('atribuir') ? campo({ nome: 'tecnico_id', rotulo: 'Técnico responsável', tipo: 'select', opcoes: [['', 'Sem técnico'], ...tecnicos.map((t) => [t.id, t.nome])], valor: os.tecnico_id || '' }) : null),
        botao('Salvar', null, { submit: true }));
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const v = lerFormulario(form);
        const dados = { prioridade: v.prioridade };
        if ('tecnico_id' in v) dados.tecnico_id = v.tecnico_id || null;
        await comBotao(form.querySelector('button[type=submit]'), async () => {
          try { await api.atualizarOS(os.id, dados); avisar('Dados salvos.'); recarregar(0); } catch (erro) { falha(erro, 'O salvamento'); }
        });
      });
      blocos.push(h('div', { class: 'espaco' }), form);
    }
    return h('div', {}, blocos);
  };

  // ---------- Diagnóstico + IA (Etapa 09) ----------
  const diagnostico = () => {
    const tabelaTestes = tabela([
      { titulo: 'Hipótese', valor: (t) => t.hipotese }, { titulo: 'Teste', valor: (t) => t.teste },
      { titulo: 'Resultado', valor: (t) => t.resultado }, { titulo: 'Evidência', valor: (t) => t.evidencia || '—' },
      { titulo: 'Autor', valor: (t) => nome(t.autor) }, { titulo: 'Data', valor: (t) => formatarData(t.criado_em, true) }
    ], d.testes, { vazioTexto: 'Nenhum teste registrado. Para concluir a OS é preciso pelo menos um.' });
    const partes = [h('h3', {}, 'Testes e evidências'), tabelaTestes];
    if (editavel) {
      const form = h('form', { novalidate: true },
        h('h3', {}, 'Registrar teste'),
        h('div', { class: 'grade grade-2' },
          campo({ nome: 'hipotese', rotulo: 'Hipótese', obrigatorio: true, ajuda: 'O que você suspeita (ainda não é prova).' }),
          campo({ nome: 'teste', rotulo: 'Teste executado', obrigatorio: true, ajuda: 'Só o que foi feito de verdade.' }),
          campo({ nome: 'resultado', rotulo: 'Resultado obtido', obrigatorio: true }),
          campo({ nome: 'evidencia', rotulo: 'Evidência', ajuda: 'Ex.: código de erro, leitura SMART, foto anexada.' })),
        aviso('alerta', 'Teste registrado não pode ser apagado nem editado (histórico imutável). Confira antes de salvar.'),
        botao('Registrar teste', null, { submit: true, tipo: 'primario' }));
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const v = lerFormulario(form);
        if (!mostrarErros(form, exigir(v, { hipotese: ['Hipótese', 3], teste: ['Teste', 3], resultado: ['Resultado', 2] }))) return;
        await comBotao(form.querySelector('button[type=submit]'), async () => {
          try { await api.adicionarTeste(os.id, v); avisar('Teste registrado.'); recarregar(1); } catch (erro) { falha(erro, 'O registro do teste'); }
        });
      });
      partes.push(h('div', { class: 'espaco' }), form);
    }
    partes.push(h('div', { class: 'espaco' }), assistente());
    return h('div', {}, partes);
  };

  const assistente = () => {
    const sugestoes = d.sugestoes.map((s) => cartaoSugestao(s));
    const bloco = [h('h3', {}, 'Assistente de diagnóstico ', h('span', { class: 'ia-marca' }, 'apoio, não laudo')),
      h('p', { class: 'suave pequeno' }, 'Organiza hipóteses e testes seguros. Nenhuma sugestão entra no laudo sem a sua decisão. Envia só sintoma, defeito, modelo do equipamento e testes; nunca nome do cliente, patrimônio ou número de série.')];
    if (editavel) {
      const form = h('form', { novalidate: true },
        campo({ nome: 'sintoma', rotulo: 'Sintoma principal', tipo: 'select', obrigatorio: true, opcoes: [['', 'Escolha…'], ...SINTOMAS] }),
        h('div', { class: 'grade grade-2' }, PERGUNTAS_COLETA.map(([k, p]) => campo({ nome: k, rotulo: p, tipo: 'textarea' }))),
        botao(ctx.config.iaAtiva ? 'Pedir sugestão à IA' : 'Gerar roteiro de diagnóstico', null, { submit: true, tipo: 'primario' }));
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const v = lerFormulario(form);
        if (!mostrarErros(form, exigir(v, { sintoma: ['Sintoma'] }))) return;
        const respostas = Object.fromEntries(PERGUNTAS_COLETA.map(([k]) => [k, v[k]]));
        await comBotao(form.querySelector('button[type=submit]'), async () => {
          try {
            const r = await api.pedirDiagnosticoIA(os.id, v.sintoma, respostas);
            if (r.indisponivel) {
              await api.salvarSugestao(os.id, { sintoma: v.sintoma, origem: 'roteiro_local', resposta: roteiroLocal(v.sintoma), dados_enviados: dadosMinimos(os, eq, d.testes, v.sintoma, respostas) });
              avisar('IA indisponível: roteiro local da oficina registrado.', 'alerta');
            } else avisar('Sugestão da IA registrada. Revise antes de usar.');
            recarregar(1);
          } catch (erro) { falha(erro, 'O pedido de sugestão'); }
        });
      });
      bloco.push(cartao(form));
    }
    bloco.push(h('div', { class: 'espaco' }), sugestoes.length ? h('div', {}, sugestoes) : h('p', { class: 'suave' }, 'Nenhuma sugestão registrada.'));
    return h('div', {}, bloco);
  };

  function cartaoSugestao(s) {
    const r = s.resposta || {};
    const decisao = { pendente: 'Aguardando decisão do técnico', aceita: `Aceita por ${nome(s.decidido_por)}`, rejeitada: `Rejeitada por ${nome(s.decidido_por)}` }[s.decisao];
    return cartao(
      h('p', {}, h('span', { class: 'ia-marca' }, s.origem === 'ia' ? 'Sugestão da IA' : 'Roteiro local'), ` ${s.sintoma} · ${formatarData(s.criado_em, true)} · `, h('strong', {}, decisao)),
      h('h3', {}, 'Hipóteses'), h('ul', {}, (r.hipoteses || []).map((x) => h('li', {}, `${x.causa} (${x.confianca})`))),
      (r.perguntas || []).length ? h('div', {}, h('h3', {}, 'Perguntas'), h('ul', {}, r.perguntas.map((p) => h('li', {}, p)))) : null,
      listaDados([['Próximo teste', r.proximo_teste], ['Por quê', r.razao], ['Risco e cuidados', r.risco], ['Materiais', (r.materiais || []).join(', ')], ['Resultado esperado', r.resultado_esperado], ['Incerteza', r.incerteza]]),
      s.nota_tecnico ? aviso('info', `Nota do técnico: ${s.nota_tecnico}`) : null,
      editavel && s.decisao === 'pendente' ? h('div', { class: 'acoes' },
        botao('Aceitar como apoio', () => decidir(s, 'aceita'), { tipo: 'primario', pequeno: true }),
        botao('Rejeitar', () => decidir(s, 'rejeitada'), { tipo: 'perigo', pequeno: true })) : null);
  }

  async function decidir(s, decisao) {
    const form = h('form', {}, campo({ nome: 'nota', rotulo: 'Nota (opcional)', tipo: 'textarea', ajuda: decisao === 'aceita' ? 'Ex.: vou executar o teste sugerido.' : 'Ex.: hipótese já descartada pelo teste X.' }));
    await modal(decisao === 'aceita' ? 'Aceitar sugestão' : 'Rejeitar sugestão', form, { acoes: [{ texto: 'Confirmar', tipo: 'primario', aoClicar: async () => {
      try { await api.decidirSugestao(s.id, decisao, form.elements.nota.value.trim()); recarregar(1); return true; } catch (erro) { falha(erro, 'A decisão'); return false; }
    } }] });
  }

  // ---------- Orçamento e autorização ----------
  const orcamento = () => {
    const partes = [listaDados([
      ['Situação', os.orcamento_status], ['Descrição', os.orcamento_descricao], ['Valor', formatarMoeda(os.orcamento_valor)],
      ['Autorizado/recusado por', os.autorizado_por], ['Registrado por', os.autorizacao_registrada_por ? `${nome(os.autorizacao_registrada_por)} em ${formatarData(os.autorizado_em, true)}` : null]
    ]), aviso('info', 'O reparo só pode começar com orçamento "Aprovado" ou "Não necessário". Proposta, autorização e execução ficam separadas.')];
    if (editavel) {
      const opc = ctx.pode('aprovar') ? ['Não necessário', 'Pendente', 'Aprovado', 'Recusado'] : ['Não necessário', 'Pendente'];
      const form = h('form', { novalidate: true },
        h('div', { class: 'grade grade-2' },
          campo({ nome: 'status', rotulo: 'Situação do orçamento', tipo: 'select', opcoes: opc, valor: opc.includes(os.orcamento_status) ? os.orcamento_status : 'Pendente' }),
          campo({ nome: 'valor', rotulo: 'Valor (R$)', tipo: 'number', valor: os.orcamento_valor ?? '', attrs: { min: 0, step: '0.01' } })),
        campo({ nome: 'descricao', rotulo: 'Descrição do orçamento', tipo: 'textarea', valor: os.orcamento_descricao || '' }),
        ctx.pode('aprovar') ? campo({ nome: 'autorizado_por', rotulo: 'Quem autorizou ou recusou', ajuda: 'Obrigatório para Aprovado/Recusado. Ex.: "Maria, por telefone".' }) : aviso('alerta', 'Aprovação e recusa são registradas pelo professor ou administrador.'),
        botao('Registrar', null, { submit: true, tipo: 'primario' }));
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const v = lerFormulario(form);
        await comBotao(form.querySelector('button[type=submit]'), async () => {
          try { await api.registrarOrcamento(os.id, v.status, v.descricao, v.valor, v.autorizado_por); avisar('Orçamento registrado.'); recarregar(2); } catch (erro) { falha(erro, 'O registro do orçamento'); }
        });
      });
      partes.push(form);
    }
    return h('div', {}, partes);
  };

  // ---------- Peças vinculadas (Etapa 11) ----------
  const pecas = () => {
    const partes = [tabela([
      { titulo: 'Data', valor: (m) => formatarData(m.criado_em, true) },
      { titulo: 'Material', valor: (m) => (m.materiais ? `${m.materiais.codigo || ''} ${m.materiais.descricao}` : '—') },
      { titulo: 'Movimento', valor: (m) => (m.tipo === 'saida' ? 'Saída (aplicada)' : m.tipo === 'devolucao' ? 'Devolução' : m.tipo) },
      { titulo: 'Qtd.', valor: (m) => formatarNumero(m.quantidade) },
      { titulo: 'Lote', valor: (m) => m.lote || '—' },
      { titulo: 'Responsável', valor: (m) => nome(m.usuario) }
    ], d.movimentos, { vazioTexto: 'Nenhuma peça vinculada a esta OS.' })];
    if (editavel) {
      const area = h('div', {}, botao('Aplicar ou devolver peça', async (e) => { await comBotao(e.currentTarget, () => formPeca(area)); }));
      partes.push(h('div', { class: 'espaco' }), area);
    }
    return h('div', {}, partes);
  };

  async function formPeca(area) {
    const materiais = (await api.listarMateriais()).filter((m) => m.ativo);
    let chave = novaChave('os');
    const form = h('form', { novalidate: true },
      h('div', { class: 'grade grade-2' },
        campo({ nome: 'tipo', rotulo: 'Movimento', tipo: 'select', opcoes: [['saida', 'Saída: peça aplicada nesta OS'], ['devolucao', 'Devolução: peça não usada']], valor: 'saida' }),
        campo({ nome: 'material_id', rotulo: 'Material', tipo: 'select', obrigatorio: true, opcoes: [['', 'Escolha…'], ...materiais.map((m) => [m.id, `${m.codigo} · ${m.descricao} (saldo ${formatarNumero(m.quantidade)} ${m.unidade})`])] }),
        campo({ nome: 'quantidade', rotulo: 'Quantidade', tipo: 'number', obrigatorio: true, valor: '1', attrs: { min: '0.001', step: 'any' } }),
        campo({ nome: 'lote', rotulo: 'Lote (opcional)' })),
      campo({ nome: 'motivo', rotulo: 'Motivo', ajuda: 'Obrigatório na devolução.' }),
      botao('Registrar movimento', null, { submit: true, tipo: 'primario' }));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const v = lerFormulario(form);
      const erros = exigir(v, { material_id: ['Material'], quantidade: ['Quantidade'] });
      if (!(Number(v.quantidade) > 0)) erros.quantidade = 'Informe quantidade maior que zero.';
      if (v.tipo === 'devolucao' && v.motivo.trim().length < 5) erros.motivo = 'Informe o motivo (mín. 5 caracteres).';
      if (!mostrarErros(form, erros)) return;
      await comBotao(form.querySelector('button[type=submit]'), async () => {
        try {
          // a mesma chave é reenviada se a internet falhar e o usuário repetir: o banco não duplica
          await api.registrarMovimento({ ...v, os_id: os.id, chave });
          chave = novaChave('os');
          avisar('Movimento registrado.');
          recarregar(3);
        } catch (erro) { falha(erro, 'O movimento de estoque'); }
      });
    });
    limpar(area, form);
  }

  // ---------- Validação final ----------
  const validacao = () => {
    const vf = os.validacao_final || {};
    const partes = [listaDados([['Serviço executado', vf.servico_executado], ['Testes realizados após o reparo', vf.testes_realizados], ['Resultado', vf.resultado], ['Recomendações', vf.recomendacoes], ['Concluído por', os.concluido_por ? `${nome(os.concluido_por)} em ${formatarData(os.concluido_em, true)}` : null]])];
    if (editavel) {
      const form = h('form', { novalidate: true },
        h('fieldset', {}, h('legend', {}, 'Checklist após o reparo'),
          [['liga', 'Equipamento liga e inicia o sistema'], ['defeito_resolvido', 'Defeito relatado não se repete'], ['funcoes', 'Teclado, tela, portas e rede testados'], ['limpo', 'Equipamento limpo e montado']].map(([k, t]) => campo({ nome: `ck_${k}`, rotulo: t, tipo: 'checkbox', valor: (vf.checklist || {})[k] }))),
        campo({ nome: 'servico_executado', rotulo: 'Serviço executado', tipo: 'textarea', valor: vf.servico_executado || '' }),
        campo({ nome: 'testes_realizados', rotulo: 'Testes realizados após o reparo', tipo: 'textarea', valor: vf.testes_realizados || '', obrigatorio: true }),
        campo({ nome: 'resultado', rotulo: 'Resultado obtido', tipo: 'textarea', valor: vf.resultado || '', obrigatorio: true }),
        campo({ nome: 'recomendacoes', rotulo: 'Recomendações ao solicitante', tipo: 'textarea', valor: vf.recomendacoes || '' }),
        botao('Salvar validação', null, { submit: true, tipo: 'primario' }));
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const v = lerFormulario(form);
        const dados = { validacao_final: {
          checklist: Object.fromEntries(Object.entries(v).filter(([k]) => k.startsWith('ck_')).map(([k, x]) => [k.slice(3), x])),
          servico_executado: v.servico_executado.trim(), testes_realizados: v.testes_realizados.trim(), resultado: v.resultado.trim(), recomendacoes: v.recomendacoes.trim()
        } };
        await comBotao(form.querySelector('button[type=submit]'), async () => {
          try { await api.atualizarOS(os.id, dados); avisar('Validação salva. Agora a OS pode ser concluída.'); recarregar(4); } catch (erro) { falha(erro, 'O salvamento'); }
        });
      });
      partes.push(h('div', { class: 'espaco' }), form);
    }
    return h('div', {}, partes);
  };

  const historico = () => h('ol', { class: 'historico' }, d.etapas.map((x) => h('li', {},
    h('strong', {}, x.de ? (x.de === x.para ? x.motivo : `${x.de} → ${x.para}`) : `OS aberta (${x.para})`),
    x.motivo && x.de && x.de !== x.para ? h('div', {}, `Motivo: ${x.motivo}`) : null,
    h('small', {}, `${nome(x.responsavel)} · ${formatarData(x.data, true)}`))));

  const abaInicial = Number(ctx.query.get('aba') || 0);
  return h('div', {},
    cabecalho(`Ordem de serviço · prioridade ${os.prioridade}`, os.numero, eq ? `${eq.fabricante} ${eq.modelo}` : '',
      selo(os.estado),
      podeEditar ? botao('Mudar situação', mudarSituacao, { tipo: 'primario' }) : null,
      link(`/ordens/${os.id}/relatorio`, 'Relatório PDF', { class: 'botao' })),
    final ? aviso('info', `OS em estado final (${os.estado}). Para editar, reabra com motivo em "Mudar situação".`) : null,
    cartao(abas([
      { titulo: 'Resumo', conteudo: resumo },
      { titulo: `Diagnóstico (${d.testes.length})`, conteudo: diagnostico },
      { titulo: 'Orçamento', conteudo: orcamento },
      { titulo: `Peças (${d.movimentos.length})`, conteudo: pecas },
      { titulo: 'Validação final', conteudo: validacao },
      { titulo: `Histórico (${d.etapas.length})`, conteudo: historico },
      { titulo: `Anexos (${d.anexos.length})`, conteudo: () => blocoAnexos(ctx, 'os', os.id, d.anexos, editavel, () => recarregar(6)) }
    ], abaInicial >= 0 && abaInicial <= 6 ? abaInicial : 0)));
}
