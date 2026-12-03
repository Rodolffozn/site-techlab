// Etapa 09 | Diagnóstico assistido.
// A IA (ou o roteiro local, quando não há chave de IA) ORGANIZA hipóteses
// e testes. Nunca declara defeito: toda sugestão exige validação do técnico.

export const SINTOMAS = [
  'Não liga', 'Liga sem vídeo', 'Reinicia sozinho', 'Aquece demais',
  'Disco lento ou com erros', 'Rede indisponível', 'Outro'
];

// Roteiro de coleta (Etapa 09, passo 02)
export const PERGUNTAS_COLETA = [
  ['inicio', 'Quando o problema começou?'],
  ['mensagens', 'Aparece alguma mensagem de erro? Qual?'],
  ['mudancas', 'Houve mudança recente (atualização, peça nova, queda de energia, transporte)?'],
  ['testes_feitos', 'O que já foi testado e qual foi o resultado?']
];

const SEGURO = 'Baixo, com o equipamento desligado da tomada quando for abrir.';
const AVISO_ELETRICO = 'Nunca abrir a fonte. Teste elétrico só com supervisão do professor.';

const ROTEIROS = {
  'Não liga': {
    hipoteses: [['Cabo de energia, tomada ou filtro de linha', 'a verificar'], ['Fonte de alimentação sem saída', 'a verificar'], ['Botão liga/desliga ou conector do painel', 'a verificar'], ['Notebook: carregador ou bateria', 'a verificar']],
    perguntas: ['Algum LED acende?', 'As ventoinhas giram por um instante?', 'Houve queda de energia ou cheiro de queimado?'],
    proximo_teste: 'Testar a tomada com outro aparelho e trocar o cabo de energia por um que funcione.',
    razao: 'É o teste mais simples e seguro: descarta problemas externos antes de abrir o equipamento.',
    risco: `${SEGURO} ${AVISO_ELETRICO}`,
    materiais: ['Cabo de energia reserva', 'Tomada conferida'],
    resultado_esperado: 'Se ligar com outro cabo/tomada, o defeito era externo.'
  },
  'Liga sem vídeo': {
    hipoteses: [['Monitor, cabo ou entrada de vídeo errada', 'a verificar'], ['Memória RAM mal encaixada', 'a verificar'], ['Placa de vídeo ou saída de vídeo errada (dedicada x integrada)', 'a verificar']],
    perguntas: ['O monitor mostra "sem sinal"?', 'Há bipes ao ligar? Quantos?', 'O cabo está na placa de vídeo dedicada ou na placa-mãe?'],
    proximo_teste: 'Confirmar a entrada selecionada no monitor e testar com outro cabo e outro monitor.',
    razao: 'Monitor e cabo são as causas mais comuns e não exigem abrir o gabinete.',
    risco: SEGURO,
    materiais: ['Cabo HDMI/DisplayPort reserva', 'Monitor de teste'],
    resultado_esperado: 'Imagem aparece com outro cabo/monitor, ou o problema continua e o próximo passo é o reencaixe da RAM (desligado, com pulseira antiestática).'
  },
  'Reinicia sozinho': {
    hipoteses: [['Superaquecimento', 'a verificar'], ['Memória RAM com falha', 'a verificar'], ['Fonte instável', 'a verificar'], ['Driver ou atualização com problema', 'a verificar']],
    perguntas: ['Reinicia com tela azul? Qual código?', 'Acontece mais sob carga (jogos, vídeos)?', 'Começou depois de alguma atualização?'],
    proximo_teste: 'Ver o Visualizador de Eventos (Sistema, eventos Kernel-Power 41 e BugCheck) e anotar os códigos.',
    razao: 'Os registros do sistema indicam se é falha de energia, tela azul ou desligamento térmico.',
    risco: 'Baixo: apenas leitura de registros no sistema.',
    materiais: [],
    resultado_esperado: 'Código de erro ou padrão de horário que direcione o próximo teste.'
  },
  'Aquece demais': {
    hipoteses: [['Poeira nas entradas e no dissipador', 'a verificar'], ['Ventoinha parada', 'a verificar'], ['Pasta térmica ressecada', 'a verificar']],
    perguntas: ['Desliga sozinho depois de algum tempo?', 'O ruído da ventoinha mudou?', 'Quando foi a última limpeza?'],
    proximo_teste: 'Medir a temperatura em repouso e sob carga com um programa de monitoramento e observar se as ventoinhas giram.',
    razao: 'Confirmar o aquecimento com números antes de abrir.',
    risco: `${SEGURO} Não usar aspirador comum dentro do gabinete.`,
    materiais: ['Programa de monitoramento de temperatura', 'Pincel antiestático'],
    resultado_esperado: 'Temperaturas anotadas para comparar depois da limpeza.'
  },
  'Disco lento ou com erros': {
    hipoteses: [['Disco com setores defeituosos', 'a verificar'], ['Disco cheio ou muitos programas na inicialização', 'a verificar'], ['HD mecânico no fim da vida útil', 'a verificar']],
    perguntas: ['Há barulho de clique?', 'O Gerenciador de Tarefas mostra disco em 100%?', 'Existe backup dos dados?'],
    proximo_teste: 'Fazer backup primeiro e depois ler o estado SMART do disco.',
    razao: 'Se o disco estiver falhando, testes pesados podem piorar a perda de dados.',
    risco: 'Médio para os dados: backup antes de qualquer teste de gravação.',
    materiais: ['Disco externo para backup', 'Programa de leitura SMART'],
    resultado_esperado: 'Estado SMART (bom, atenção ou ruim) registrado como evidência.'
  },
  'Rede indisponível': {
    hipoteses: [['DNS incorreto', 'a verificar'], ['Endereço IP não obtido (DHCP)', 'a verificar'], ['Cabo, Wi-Fi ou driver de rede', 'a verificar']],
    perguntas: ['Outros aparelhos na mesma rede funcionam?', 'O ícone mostra "sem internet" ou "sem conexão"?'],
    proximo_teste: 'No Prompt de Comando: ipconfig /all, ping ao gateway, ping 8.8.8.8 e ping a um nome de site.',
    razao: 'Separa problema de conexão local, de internet e de DNS.',
    risco: 'Baixo: só comandos de leitura.',
    materiais: [],
    resultado_esperado: 'Saber em qual camada a comunicação para.'
  },
  'Outro': {
    hipoteses: [['Causa ainda não identificada', 'a verificar']],
    perguntas: ['Descreva o que acontece passo a passo.', 'Desde quando?', 'O problema se repete sempre da mesma forma?'],
    proximo_teste: 'Reproduzir o problema na frente do técnico e registrar o que aparece.',
    razao: 'Sem reproduzir, qualquer hipótese é palpite.',
    risco: SEGURO,
    materiais: [],
    resultado_esperado: 'Descrição reproduzível do defeito.'
  }
};

/** Resposta estruturada do roteiro local (sem IA). */
export function roteiroLocal(sintoma) {
  const r = ROTEIROS[sintoma] || ROTEIROS.Outro;
  return {
    sintoma,
    hipoteses: r.hipoteses.map(([causa, confianca]) => ({ causa, confianca })),
    perguntas: r.perguntas,
    proximo_teste: r.proximo_teste,
    razao: r.razao,
    risco: r.risco,
    materiais: r.materiais,
    resultado_esperado: r.resultado_esperado,
    incerteza: 'Roteiro padrão da oficina: não considera os detalhes desta OS.',
    requer_validacao_tecnico: true
  };
}

/** Confere se a resposta (da IA) tem o formato exigido. Devolve objeto limpo ou lança erro. */
export function validarResposta(obj) {
  if (!obj || typeof obj !== 'object') throw new Error('Resposta vazia.');
  const txt = (v, max = 600) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const arr = (v, max = 8) => (Array.isArray(v) ? v.slice(0, max) : []);
  const hipoteses = arr(obj.hipoteses).map((h) => ({ causa: txt(h && h.causa, 200), confianca: txt(h && h.confianca, 40) || 'a verificar' })).filter((h) => h.causa);
  const r = {
    sintoma: txt(obj.sintoma, 200),
    hipoteses,
    perguntas: arr(obj.perguntas).map((p) => txt(p, 300)).filter(Boolean),
    proximo_teste: txt(obj.proximo_teste),
    razao: txt(obj.razao),
    risco: txt(obj.risco),
    materiais: arr(obj.materiais).map((m) => txt(m, 120)).filter(Boolean),
    resultado_esperado: txt(obj.resultado_esperado),
    incerteza: txt(obj.incerteza) || 'Não informada.',
    requer_validacao_tecnico: true // sempre, independente do que a IA disser
  };
  if (!r.hipoteses.length || !r.proximo_teste) throw new Error('Resposta sem hipóteses ou sem próximo teste.');
  return r;
}

/**
 * Monta o pacote MÍNIMO enviado à IA (Etapa 09, passo 04): sem nome de
 * cliente, contato, patrimônio ou número de série.
 */
export function dadosMinimos(os, equipamento, testes, sintoma, respostas) {
  return {
    sintoma,
    defeito_relatado: String(os.defeito_relatado || '').slice(0, 800),
    equipamento: equipamento ? { categoria: equipamento.categoria, fabricante: equipamento.fabricante, modelo: equipamento.modelo } : null,
    coleta: Object.fromEntries(PERGUNTAS_COLETA.map(([k]) => [k, String((respostas || {})[k] || '').slice(0, 400)])),
    testes_ja_feitos: (testes || []).slice(-10).map((t) => ({ teste: t.teste, resultado: t.resultado }))
  };
}
