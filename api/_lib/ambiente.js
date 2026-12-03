// Lê as variáveis de ambiente da Vercel. Aceita os nomes do cadastro manual
// e os criados pela integração "Supabase" do Marketplace da Vercel.
// Pastas que começam com "_" dentro de /api não viram endpoints.

const primeiro = (...nomes) => nomes.map((n) => process.env[n]).find((v) => v && String(v).trim()) || '';

export function ambiente() {
  return {
    supabaseUrl: primeiro('SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL').replace(/\/$/, ''),
    // chave PÚBLICA (anon / publishable): pode ir para o navegador; o RLS protege os dados
    supabaseChave: primeiro('SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'NEXT_PUBLIC_SUPABASE_ANON_KEY', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'),
    // chave SECRETA: só no servidor, opcional (convites pelo site)
    supabaseServico: primeiro('SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEY'),
    iaChave: primeiro('ANTHROPIC_API_KEY'),
    iaModelo: primeiro('IA_MODELO') || 'claude-haiku-5-5'
  };
}

export function responder(res, status, corpo) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.statusCode = status;
  res.end(JSON.stringify(corpo));
}

export function tokenDe(req) {
  const h = req.headers.authorization || req.headers.Authorization || '';
  const m = /^Bearer\s+(.+)$/i.exec(h);
  return m ? m[1].trim() : '';
}

/** Confere o token do usuário no Supabase Auth. Devolve {id, email} ou null. */
export async function usuarioDoToken(cfg, token) {
  if (!token || !cfg.supabaseUrl || !cfg.supabaseChave) return null;
  const r = await fetch(`${cfg.supabaseUrl}/auth/v1/user`, { headers: { apikey: cfg.supabaseChave, Authorization: `Bearer ${token}` } });
  if (!r.ok) return null;
  const u = await r.json();
  return u && u.id ? { id: u.id, email: u.email } : null;
}

/** Chamada ao banco COM o token do usuário: o RLS vale aqui também. */
export async function restComo(cfg, token, caminho, { metodo = 'GET', corpo, prefer } = {}) {
  const headers = { apikey: cfg.supabaseChave, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  if (prefer) headers.Prefer = prefer;
  const r = await fetch(`${cfg.supabaseUrl}/rest/v1/${caminho}`, { method: metodo, headers, body: corpo === undefined ? undefined : JSON.stringify(corpo) });
  const txt = await r.text();
  const dados = txt ? JSON.parse(txt) : null;
  if (!r.ok) {
    const erro = new Error((dados && dados.message) || `Erro ${r.status}`);
    erro.status = r.status;
    throw erro;
  }
  return dados;
}

export async function lerCorpo(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch { return {}; } }
  const partes = [];
  for await (const p of req) partes.push(p);
  try { return JSON.parse(Buffer.concat(partes).toString('utf8') || '{}'); } catch { return {}; }
}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
