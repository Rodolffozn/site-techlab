// Etapa 07 | Adaptador de catálogo no SERVIDOR.
// Hoje só existe o adaptador de DEMONSTRAÇÃO (itens fictícios, marcados).
// Para ligar uma fonte real (ex.: Open Icecat), primeiro leia a licença e os
// limites, peça as credenciais e guarde-as como variáveis de ambiente da
// Vercel; depois crie um novo adaptador que converta a resposta com
// normalizarItem(). Nunca coloque a chave no código do navegador.
import { ambiente, responder, tokenDe, usuarioDoToken } from './_lib/ambiente.js';
import { CATALOGO_DEMO } from '../js/regras/catalogo-demo.js';
import { filtrarCatalogo, TIPOS } from '../js/regras/catalogo.js';

const adaptadorDemonstracao = {
  nome: 'demonstracao',
  ficticio: true,
  async buscar(texto, tipo) { return filtrarCatalogo(CATALOGO_DEMO, { texto, tipo }).slice(0, 20); }
};

export default async function handler(req, res) {
  if (req.method !== 'GET') return responder(res, 405, { erro: 'Use GET.' });
  const cfg = ambiente();
  if (cfg.supabaseUrl && !(await usuarioDoToken(cfg, tokenDe(req)))) return responder(res, 401, { erro: 'Entre no sistema para consultar.' });
  const url = new URL(req.url, 'http://localhost');
  const texto = String(url.searchParams.get('q') || '').trim().slice(0, 80);
  const tipo = TIPOS.includes(url.searchParams.get('tipo')) ? url.searchParams.get('tipo') : '';
  if (texto.length < 2) return responder(res, 400, { erro: 'Digite pelo menos 2 caracteres.' });
  try {
    const itens = await adaptadorDemonstracao.buscar(texto, tipo);
    return responder(res, 200, { fonte: adaptadorDemonstracao.nome, ficticio: adaptadorDemonstracao.ficticio, itens });
  } catch (erro) {
    return responder(res, 502, { erro: 'Fonte externa indisponível.' });
  }
}
