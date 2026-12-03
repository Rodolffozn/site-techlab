// Servidor de teste no seu computador (opcional): imita a Vercel.
// Uso, na pasta techlab-ia:  npm run dev   e abra http://localhost:3000
// Sem variáveis de ambiente, o site abre em MODO DEMONSTRAÇÃO.
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
// aplica os mesmos cabeçalhos de segurança do vercel.json
const CABECALHOS = JSON.parse(await readFile(join(RAIZ, 'vercel.json'), 'utf8')).headers.find((x) => x.source === '/(.*)').headers;
const PORTA = Number(process.env.PORT || 3000);
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8' };

async function arquivo(res, caminho) {
  const dados = await readFile(caminho);
  res.writeHead(200, { 'Content-Type': TIPOS[extname(caminho)] || 'application/octet-stream' });
  res.end(dados);
}

http.createServer(async (req, res) => {
  for (const { key, value } of CABECALHOS) res.setHeader(key, value);
  const url = new URL(req.url, `http://localhost:${PORTA}`);
  try {
    if (url.pathname.startsWith('/api/')) {
      const nome = url.pathname.slice(5).replace(/[^a-z-]/g, '');
      const mod = await import(pathToFileURL(join(RAIZ, 'api', `${nome}.js`)).href);
      return await mod.default(req, res);
    }
    const alvo = normalize(join(RAIZ, decodeURIComponent(url.pathname)));
    if (alvo.startsWith(RAIZ) && !/[\\/](supabase|testes|ferramentas|api|docs)[\\/]/.test(alvo.slice(RAIZ.length))) {
      const s = await stat(alvo).catch(() => null);
      if (s && s.isFile()) return await arquivo(res, alvo);
    }
    return await arquivo(res, join(RAIZ, 'index.html'));
  } catch (erro) {
    console.error(erro);
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Erro no servidor local');
  }
}).listen(PORTA, () => console.log(`TECHLAB IA em http://localhost:${PORTA}`));
