// Etapa 12 | Modelo único de laudo, gerado SÓ a partir dos registros da OS.
// Campo sem registro aparece como "Não registrado" (nunca inventado).

const NR = 'Não registrado';
const t = (v) => (v === null || v === undefined || String(v).trim() === '' ? NR : String(v));

/**
 * @param {object} d { os, equipamento, cliente, etapas, testes, sugestoes, movimentos, materiais, nomes, emitidoPor, agora }
 * @returns {{versao, emitido_em, titulo, secoes: Array<{titulo, itens?: Array<[string,string]>, texto?: string, lista?: string[], tabela?: {colunas, linhas}}>}}
 */
export function montarRelatorio(d) {
  const { os, equipamento: eq, etapas = [], testes = [], sugestoes = [], movimentos = [], materiais = {}, nomes = {} } = d;
  const nome = (id) => (id ? nomes[id] || 'Usuário' : NR);
  const ck = os.checklist_recebimento || {};
  const vf = os.validacao_final || {};
  const data = (v) => (v ? new Date(v).toLocaleString('pt-BR') : NR);

  const pecas = movimentos.filter((m) => m.tipo === 'saida' || m.tipo === 'devolucao').map((m) => [
    materiais[m.material_id] ? materiais[m.material_id].descricao : 'Material',
    m.tipo === 'saida' ? 'Aplicada' : 'Devolvida',
    String(Number(m.quantidade)),
    m.lote || '—'
  ]);

  const aceitas = sugestoes.filter((s) => s.decisao === 'aceita');

  return {
    versao: `${os.numero}-v${etapas.length}`,
    emitido_em: (d.agora || new Date()).toISOString(),
    emitido_por: d.emitidoPor || NR,
    titulo: `Relatório técnico | ${os.numero}`,
    secoes: [
      { titulo: '1. Identificação', itens: [
        ['OS', os.numero], ['Situação', os.estado], ['Abertura', os.data_abertura ? new Date(`${os.data_abertura}T12:00:00`).toLocaleDateString('pt-BR') : NR],
        ['Equipamento', eq ? `${eq.codigo} | ${eq.fabricante} ${eq.modelo}` : NR],
        ['Patrimônio', t(eq && eq.patrimonio)], ['Solicitante', t(os.solicitante)],
        ['Técnico responsável', nome(os.tecnico_id)], ['Prioridade', t(os.prioridade)]
      ] },
      { titulo: '2. Relato', itens: [
        ['Defeito informado', t(os.defeito_relatado)],
        ['Estado físico na entrada', t(ck.estado_fisico)], ['Acessórios entregues', t(ck.acessorios)],
        ['Possui senha do sistema', ck.tem_senha === true ? 'Sim (não registrada)' : ck.tem_senha === false ? 'Não' : NR],
        ['Observações da entrada', t(ck.observacoes)]
      ] },
      { titulo: '3. Diagnóstico', tabela: {
        colunas: ['Hipótese', 'Teste', 'Resultado', 'Evidência', 'Autor', 'Data'],
        linhas: testes.map((x) => [x.hipotese, x.teste, x.resultado, x.evidencia || '—', nome(x.autor), data(x.criado_em)])
      }, vazio: 'Nenhum teste registrado.',
      nota: aceitas.length ? `Sugestões da IA aceitas pelo técnico como apoio (não são laudo): ${aceitas.map((s) => s.resposta && s.resposta.proximo_teste).filter(Boolean).join(' | ')}` : '' },
      { titulo: '4. Serviço realizado', itens: [
        ['Orçamento', `${os.orcamento_status}${os.orcamento_descricao ? ` | ${os.orcamento_descricao}` : ''}`],
        ['Autorização', os.autorizado_por ? `${os.autorizado_por} em ${data(os.autorizado_em)}` : NR],
        ['Ações executadas', t(vf.servico_executado)]
      ], tabela: { colunas: ['Peça', 'Movimento', 'Qtd.', 'Lote'], linhas: pecas }, vazio: 'Nenhuma peça aplicada.' },
      { titulo: '5. Conclusão', itens: [
        ['Testes realizados após o reparo', t(vf.testes_realizados)], ['Resultado', t(vf.resultado)],
        ['Recomendações', t(vf.recomendacoes)], ['Estado final', os.estado]
      ] },
      { titulo: '6. Validação', itens: [
        ['Concluído por', nome(os.concluido_por)], ['Concluído em', data(os.concluido_em)],
        ['Histórico', `${etapas.length} registro(s); último em ${etapas.length ? data(etapas[etapas.length - 1].data) : NR}`]
      ], assinaturas: ['Técnico responsável', 'Professor / responsável', 'Solicitante'] }
    ]
  };
}

/** Versão em texto simples (copiar e colar). */
export function relatorioEmTexto(r) {
  const linhas = [r.titulo, `Versão ${r.versao} | Emitido em ${new Date(r.emitido_em).toLocaleString('pt-BR')}`, ''];
  for (const s of r.secoes) {
    linhas.push(s.titulo.toUpperCase());
    for (const [k, v] of s.itens || []) linhas.push(`${k}: ${v}`);
    if (s.tabela) {
      if (s.tabela.linhas.length) for (const l of s.tabela.linhas) linhas.push(`- ${l.join(' | ')}`);
      else linhas.push(s.vazio);
    }
    if (s.nota) linhas.push(s.nota);
    linhas.push('');
  }
  return linhas.join('\n');
}
