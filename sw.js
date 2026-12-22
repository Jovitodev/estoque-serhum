// Site: rede primeiro (sempre a versão nova), com cópia guardada para abrir sem internet.
// Dados do banco (Supabase) nunca são guardados.
const PREFIXO = 'estoque-serhum-';
const CACHE = PREFIXO + 'v7';
const ARQUIVOS = ['./', './index.html', './css/estilo.css', './js/app.js', './js/versao.js', './js/config.js', './js/dados.js', './js/ui.js', './js/prazos.js', './js/estoque.js', './js/manutencao.js', './js/inicio.js', './js/anexos.js', './js/fornecedores.js',
  './vendor/supabase.js', './vendor/lucide.min.js', './vendor/figtree.woff2', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  // Só limpa os próprios caches: outros aplicativos podem estar no mesmo endereço.
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIXO) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.endsWith('/dados-demo.json')) return;
  const chave = url.origin + url.pathname;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(res => {
    if (res.ok) { const copia = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(chave, copia))); }
    return res;
  }).catch(async () => {
    const c = await caches.open(CACHE);
    return await c.match(chave) || (e.request.mode === 'navigate' && await c.match('./index.html')) || Response.error();
  }));
});
