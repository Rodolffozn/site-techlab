// Etapa 06 | Fluxo da OS. Espelha supabase/02_funcoes.sql.
// No modo Supabase quem decide é o banco; aqui servem para mostrar
// as opções na tela e para o modo demonstração.

export const ESTADOS = [
  { nome: 'Recebido', ordem: 1, final: false, descricao: 'Equipamento recebido e OS registrada com checklist de entrada.' },
  { nome: 'Triagem', ordem: 2, final: false, descricao: 'Conferência inicial, prioridade e definição do técnico.' },
  { nome: 'Em diagnóstico', ordem: 3, final: false, descricao: 'Técnico investigando, com testes e evidências registrados.' },
  { nome: 'Aguardando autorização ou peça', ordem: 4, final: false, descricao: 'Parado esperando aprovação do orçamento ou chegada de peça.' },
  { nome: 'Em reparo', ordem: 5, final: false, descricao: 'Serviço autorizado em execução.' },
  { nome: 'Em teste', ordem: 6, final: false, descricao: 'Reparo feito; validando o resultado.' },
  { nome: 'Concluído', ordem: 7, final: false, descricao: 'Serviço validado, com testes, resultado e responsável registrados.' },
  { nome: 'Entregue', ordem: 8, final: true, descricao: 'Equipamento devolvido ao solicitante.' },
  { nome: 'Cancelado', ordem: 9, final: true, descricao: 'OS cancelada com motivo registrado.' }
];

export const TRANSICOES = [
  ['Recebido', 'Triagem', false], ['Recebido', 'Cancelado', true],
  ['Triagem', 'Em diagnóstico', false], ['Triagem', 'Cancelado', true],
  ['Em diagnóstico', 'Aguardando autorização ou peça', false], ['Em diagnóstico', 'Em reparo', false], ['Em diagnóstico', 'Cancelado', true],
  ['Aguardando autorização ou peça', 'Em reparo', false], ['Aguardando autorização ou peça', 'Em diagnóstico', false], ['Aguardando autorização ou peça', 'Cancelado', true],
  ['Em reparo', 'Em teste', false], ['Em reparo', 'Aguardando autorização ou peça', false], ['Em reparo', 'Em diagnóstico', true],
  ['Em teste', 'Concluído', false], ['Em teste', 'Em reparo', true],
  ['Concluído', 'Entregue', false], ['Concluído', 'Em diagnóstico', true],
  ['Entregue', 'Triagem', true],
  ['Cancelado', 'Triagem', true]
].map(([de, para, exige_motivo]) => ({ de, para, exige_motivo }));

export const ESTADOS_ABERTOS = ESTADOS.filter((e) => !e.final && e.nome !== 'Concluído').map((e) => e.nome);

export function proximosEstados(estadoAtual, transicoes = TRANSICOES) {
  return transicoes.filter((t) => t.de === estadoAtual);
}

/**
 * Confere se a mudança pode acontecer. Mesmas regras do banco.
 * @param {object} os  ordem atual (estado, orcamento_status, tecnico_id, validacao_final)
 * @param {string} para estado de destino
 * @param {string} motivo
 * @param {number} qtdTestes testes de diagnóstico registrados
 * @returns {{ok: boolean, erro?: string}}
 */
export function validarTransicao(os, para, motivo, qtdTestes, transicoes = TRANSICOES) {
  const tr = transicoes.find((t) => t.de === os.estado && t.para === para);
  if (!tr) return { ok: false, erro: `Mudança de "${os.estado}" para "${para}" não é permitida.` };
  if (tr.exige_motivo && (motivo || '').trim().length < 10) {
    return { ok: false, erro: 'Esta mudança exige motivo com pelo menos 10 caracteres.' };
  }
  if (para === 'Em reparo' && !['Não necessário', 'Aprovado'].includes(os.orcamento_status)) {
    return { ok: false, erro: `O reparo só começa com orçamento aprovado ou marcado como não necessário (situação atual: ${os.orcamento_status}).` };
  }
  if (para === 'Concluído') {
    if (!os.tecnico_id) return { ok: false, erro: 'Para concluir, defina o técnico responsável.' };
    if (!qtdTestes) return { ok: false, erro: 'Para concluir, registre pelo menos um teste de diagnóstico com resultado.' };
    const v = os.validacao_final || {};
    if ((v.testes_realizados || '').trim().length < 5 || (v.resultado || '').trim().length < 5) {
      return { ok: false, erro: 'Para concluir, preencha a validação final (testes realizados e resultado).' };
    }
  }
  return { ok: true, exigeMotivo: tr.exige_motivo };
}

export function estadoEhFinal(nome, estados = ESTADOS) {
  const e = estados.find((x) => x.nome === nome);
  return !!(e && e.final);
}

/** Classe CSS do selo de estado */
export function classeEstado(nome) {
  return {
    'Recebido': 'st-recebido', 'Triagem': 'st-triagem', 'Em diagnóstico': 'st-diag',
    'Aguardando autorização ou peça': 'st-aguard', 'Em reparo': 'st-reparo', 'Em teste': 'st-teste',
    'Concluído': 'st-concl', 'Entregue': 'st-entregue', 'Cancelado': 'st-cancel'
  }[nome] || 'st-recebido';
}
