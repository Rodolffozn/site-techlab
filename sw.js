// Etapa 14 | Service worker com cuidado (passo 05):
// - guarda SÓ os arquivos do aplicativo (telas, estilos, ícones);
// - NUNCA guarda respostas de /api nem do Supabase (dados privados);
// - sem internet, abre a casca do app, que avisa que precisa de conexão.
const VERSAO = 'techlab-3.1.0';
const ARQUIVOS = [
  "/",
  "/index.html",
  "/css/estilo.css",
  "/manifest.webmanifest",
  "/assets/icone.svg",
  "/assets/icone-192.png",
  "/assets/icone-512.png",
  "/js/main.js",
  "/js/qr.js",
  "/js/ui.js",
  "/js/regras/catalogo-demo.js",
  "/js/regras/catalogo.js",
  "/js/regras/compatibilidade.js",
  "/js/regras/diagnostico.js",
  "/js/regras/estados-os.js",
  "/js/regras/inventario.js",
  "/js/regras/relatorio.js",
  "/js/regras/utilidades.js",
  "/js/dados/demo.js",
  "/js/dados/supabase.js",
  "/js/paginas/admin.js",
  "/js/paginas/ajuda.js",
  "/js/paginas/comum.js",
  "/js/paginas/entrar.js",
  "/js/paginas/equipamentos.js",
  "/js/paginas/estoque.js",
  "/js/paginas/ordem.js",
  "/js/paginas/ordens.js",
  "/js/paginas/painel.js",
  "/js/paginas/pecas.js",
  "/js/paginas/relatorio.js",
  "/js/paginas/relatorios.js",
  "/js/vendor/qrcode.js"
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSAO).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  if (e.request.mode === 'navigate') {
    // rede primeiro; sem rede, a casca do app
    e.respondWith(fetch(e.request).catch(() => caches.match('/index.html')));
    return;
  }
  // arquivos estáticos: rede primeiro para pegar atualizações; cache como reserva
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok && ARQUIVOS.includes(url.pathname)) {
      const copia = r.clone();
      caches.open(VERSAO).then((c) => c.put(e.request, copia));
    }
    return r;
  }).catch(() => caches.match(e.request)));
});
