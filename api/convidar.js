// Etapa 13 | Convite de usuário pelo site (opcional).
// Precisa de SUPABASE_SERVICE_ROLE_KEY (ou SUPABASE_SECRET_KEY) na Vercel.
// Só um ADMINISTRADOR ativo pode convidar; o convidado entra como "consulta".
import { ambiente, responder, tokenDe, usuarioDoToken, restComo, lerCorpo } from './_lib/ambiente.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return responder(res, 405, { erro: 'Use POST.' });
  const cfg = ambiente();
  if (!cfg.supabaseUrl || !cfg.supabaseServico) return responder(res, 503, { erro: 'Convites pelo site não configurados. Use o painel do Supabase.' });
  const token = tokenDe(req);
  const u = await usuarioDoToken(cfg, token);
  if (!u) return responder(res, 401, { erro: 'Entre no sistema.' });
  const perfil = await restComo(cfg, token, `perfis?id=eq.${u.id}&select=papel,ativo`).catch(() => []);
  if (!perfil.length || perfil[0].papel !== 'admin' || !perfil[0].ativo) return responder(res, 403, { erro: 'Somente administrador convida.' });
  const { email, nome } = await lerCorpo(req);
  if (!/^\S+@\S+\.\S+$/.test(String(email || ''))) return responder(res, 400, { erro: 'E-mail inválido.' });
  const origem = `https://${req.headers['x-forwarded-host'] || req.headers.host}`;
  const headers = { apikey: cfg.supabaseServico, 'Content-Type': 'application/json' };
  if (cfg.supabaseServico.startsWith('eyJ')) headers.Authorization = `Bearer ${cfg.supabaseServico}`; // chave antiga (JWT)
  const r = await fetch(`${cfg.supabaseUrl}/auth/v1/invite?redirect_to=${encodeURIComponent(`${origem}/entrar`)}`, {
    method: 'POST', headers, body: JSON.stringify({ email: String(email).trim(), data: { nome: String(nome || '').trim().slice(0, 120) } })
  });
  if (!r.ok) {
    const corpo = await r.json().catch(() => ({}));
    return responder(res, r.status, { erro: corpo.msg || corpo.message || 'O Supabase recusou o convite.' });
  }
  return responder(res, 200, { ok: true });
}
