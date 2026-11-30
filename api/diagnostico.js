// Etapa 09 | Diagnóstico assistido por IA, executado no SERVIDOR.
// - A chave da IA fica só na Vercel (ANTHROPIC_API_KEY).
// - Lê a OS com o token do usuário: o RLS impede acessar OS de outra pessoa.
// - Envia à IA só dados mínimos (sem cliente, patrimônio ou número de série).
// - Valida o formato da resposta e grava como sugestão PENDENTE.
// - Sem chave ou com falha da IA, responde 503 e a tela usa o roteiro local.
import { ambiente, responder, tokenDe, usuarioDoToken, restComo, lerCorpo, UUID } from './_lib/ambiente.js';
import { SINTOMAS, dadosMinimos, validarResposta } from '../js/regras/diagnostico.js';

const INSTRUCOES = `Você apoia técnicos e alunos de uma oficina-escola de manutenção de computadores.
Regras obrigatórias:
- Responda SOMENTE com um objeto JSON válido, sem texto fora dele, em português do Brasil.
- Formato: {"sintoma": string, "hipoteses": [{"causa": string, "confianca": "baixa"|"média"|"alta"|"a verificar"}], "perguntas": [string], "proximo_teste": string, "razao": string, "risco": string, "materiais": [string], "resultado_esperado": string, "incerteza": string, "requer_validacao_tecnico": true}
- Nunca declare defeito definitivo: são hipóteses para o técnico verificar.
- Comece pelos testes mais simples, seguros e que não abrem o equipamento.
- Nunca sugira abrir a fonte de alimentação, mexer em rede elétrica, em bateria estufada ou testes de alto risco; nesses casos indique "somente com supervisão do professor".
- Disco com suspeita de falha: backup antes de qualquer teste de gravação.
- Considere os testes já feitos para não repetir.
- No máximo 4 hipóteses e 4 perguntas.`;

function extrairJson(texto) {
  const limpo = String(texto || '').replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  const ini = limpo.indexOf('{');
  const fim = limpo.lastIndexOf('}');
  if (ini < 0 || fim <= ini) throw new Error('Resposta sem JSON.');
  return JSON.parse(limpo.slice(ini, fim + 1));
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return responder(res, 405, { erro: 'Use POST.' });
  const cfg = ambiente();
  if (!cfg.supabaseUrl || !cfg.supabaseChave) return responder(res, 503, { erro: 'Banco não configurado.' });
  const token = tokenDe(req);
  const usuario = await usuarioDoToken(cfg, token);
  if (!usuario) return responder(res, 401, { erro: 'Entre no sistema.' });
  if (!cfg.iaChave) return responder(res, 503, { erro: 'IA não configurada. Usando roteiro local.' });

  const corpo = await lerCorpo(req);
  const osId = String(corpo.os_id || '');
  const sintoma = String(corpo.sintoma || '');
  if (!UUID.test(osId)) return responder(res, 400, { erro: 'OS inválida.' });
  if (!SINTOMAS.includes(sintoma)) return responder(res, 400, { erro: 'Sintoma inválido.' });
  const respostas = corpo.respostas && typeof corpo.respostas === 'object' ? corpo.respostas : {};

  let os; let testes;
  try {
    const r = await restComo(cfg, token, `ordens_servico?id=eq.${osId}&select=id,defeito_relatado,equipamentos(categoria,fabricante,modelo)`);
    if (!r.length) return responder(res, 404, { erro: 'OS não encontrada ou sem permissão.' });
    os = r[0];
    testes = await restComo(cfg, token, `testes_diagnostico?os_id=eq.${osId}&select=teste,resultado&order=criado_em.asc`);
  } catch (erro) {
    return responder(res, erro.status === 401 ? 401 : 502, { erro: 'Não foi possível ler a OS.' });
  }

  const dados = dadosMinimos(os, os.equipamentos, testes, sintoma, respostas);
  let resposta;
  try {
    const controle = new AbortController();
    const prazo = setTimeout(() => controle.abort(), 25000);
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', signal: controle.signal,
      headers: { 'x-api-key': cfg.iaChave, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: cfg.iaModelo, max_tokens: 1200, system: INSTRUCOES, messages: [{ role: 'user', content: `Dados da ordem de serviço (já anonimizados):\n${JSON.stringify(dados)}` }] })
    });
    clearTimeout(prazo);
    if (!r.ok) throw new Error(`IA respondeu ${r.status}`);
    const j = await r.json();
    const texto = (j.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('');
    resposta = validarResposta(extrairJson(texto));
  } catch (erro) {
    console.error('diagnostico IA:', erro.message);
    return responder(res, 503, { erro: 'A IA não respondeu em formato válido. Usando roteiro local.' });
  }

  try {
    const salvo = await restComo(cfg, token, 'sugestoes_ia', {
      metodo: 'POST', prefer: 'return=representation',
      corpo: { os_id: osId, sintoma, dados_enviados: dados, resposta, origem: 'ia', criado_por: usuario.id }
    });
    return responder(res, 200, { sugestao: salvo[0] });
  } catch (erro) {
    return responder(res, erro.status === 403 ? 403 : 502, { erro: erro.status === 403 ? 'Sem permissão para registrar sugestão nesta OS.' : 'Falha ao gravar a sugestão.' });
  }
}
