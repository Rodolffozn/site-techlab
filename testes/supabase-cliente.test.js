// Cliente Supabase com servidor simulado: login, renovação de sessão, erros e RPC.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarSupabase } from '../js/dados/supabase.js';

function memoria() { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; }
const resposta = (status, corpo) => ({ ok: status < 400, status, json: async () => corpo, text: async () => (corpo === undefined ? '' : JSON.stringify(corpo)) });

function servidor() {
  const chamadas = [];
  let tokenValido = 'tok1';
  const buscar = async (url, op = {}) => {
    chamadas.push({ url, op });
    const h = op.headers || {};
    assert.equal(h.apikey, 'chave-publica', 'toda chamada leva a apikey pública');
    if (url.includes('/auth/v1/token?grant_type=password')) {
      const c = JSON.parse(op.body);
      if (c.password !== 'certa') return resposta(400, { error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
      return resposta(200, { access_token: 'tok1', refresh_token: 'ref1', expires_in: 3600, user: { id: 'u1', email: 'a@b.c' } });
    }
    if (url.includes('grant_type=refresh_token')) { tokenValido = 'tok2'; return resposta(200, { access_token: 'tok2', refresh_token: 'ref2', expires_in: 3600, user: { id: 'u1', email: 'a@b.c' } }); }
    if (url.includes('/rest/v1/')) {
      if (h.Authorization !== `Bearer ${tokenValido}`) return resposta(401, { code: 'PGRST301', message: 'JWT expired' });
      if (url.includes('perfis?id=eq.u1')) return resposta(200, { id: 'u1', nome: 'Ana', email: 'a@b.c', papel: 'tecnico', ativo: true });
      if (url.includes('rpc/registrar_movimento')) return resposta(400, { code: 'P0001', message: 'Saldo insuficiente: há 0 un, pedido 1.' });
      if (url.includes('rpc/mudar_estado_os')) return resposta(403, { code: '42501', message: 'permission denied' });
      if (url.includes('equipamentos?')) return resposta(200, []);
    }
    return resposta(404, { message: 'rota não simulada ' + url });
  };
  return { buscar, chamadas, expirar: () => { tokenValido = 'tok-novo-exigido'; } };
}

test('Senha errada mostra mensagem em português', async () => {
  const s = servidor();
  const api = criarSupabase('https://x.supabase.co', 'chave-publica', { armazenamento: memoria(), buscar: s.buscar, origem: 'https://site' });
  await assert.rejects(api.entrar('a@b.c', 'errada'), /E-mail ou senha incorretos/);
});

test('Login carrega o perfil e o papel', async () => {
  const s = servidor();
  const api = criarSupabase('https://x.supabase.co', 'chave-publica', { armazenamento: memoria(), buscar: s.buscar });
  const u = await api.entrar('a@b.c', 'certa');
  assert.deepEqual(u, { id: 'u1', nome: 'Ana', email: 'a@b.c', papel: 'tecnico' });
});

test('Token expirado é renovado sozinho e a chamada é repetida', async () => {
  const s = servidor();
  const api = criarSupabase('https://x.supabase.co', 'chave-publica', { armazenamento: memoria(), buscar: s.buscar });
  await api.entrar('a@b.c', 'certa');
  s.expirar();
  const r = await api.listarEquipamentos({ busca: 'Dell (teste), x*' });
  assert.deepEqual(r, []);
  assert.ok(s.chamadas.some((c) => c.url.includes('grant_type=refresh_token')));
  const busca = s.chamadas.filter((c) => c.url.includes('equipamentos?')).pop().url;
  assert.ok(!/[()*,]\s*teste/.test(decodeURIComponent(busca.split('or=')[1] || '').replace(/^\(|\)$/g, '').replace(/\*/g, '')), 'caracteres especiais da busca são removidos');
});

test('Erros do banco viram mensagens claras', async () => {
  const s = servidor();
  const api = criarSupabase('https://x.supabase.co', 'chave-publica', { armazenamento: memoria(), buscar: s.buscar });
  await api.entrar('a@b.c', 'certa');
  await assert.rejects(api.registrarMovimento({ material_id: 'm', tipo: 'saida', quantidade: 1, chave: 'chave-123456' }), /Saldo insuficiente/);
  await assert.rejects(api.mudarEstado('os', 'Triagem'), /Sem permissão/);
});

test('Retorno de link de recuperação guarda a sessão e limpa erro', () => {
  const api = criarSupabase('https://x.supabase.co', 'chave-publica', { armazenamento: memoria(), buscar: async () => resposta(200, {}) });
  assert.equal(api.processarRetornoAuth('#access_token=t&refresh_token=r&expires_in=3600&type=recovery'), 'recovery');
  assert.throws(() => api.processarRetornoAuth('#error=access_denied&error_description=Email+link+is+invalid+or+has+expired'), /Email link is invalid/);
  assert.equal(api.processarRetornoAuth(''), null);
});
