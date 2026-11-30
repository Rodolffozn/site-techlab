// Configuração PÚBLICA para o navegador. Nunca devolve chaves secretas.
import { ambiente, responder } from './_lib/ambiente.js';

export default function handler(req, res) {
  const cfg = ambiente();
  responder(res, 200, {
    supabaseUrl: cfg.supabaseUrl || null,
    supabaseChave: cfg.supabaseChave || null,
    iaAtiva: Boolean(cfg.iaChave),
    convitesAtivos: Boolean(cfg.supabaseServico)
  });
}
