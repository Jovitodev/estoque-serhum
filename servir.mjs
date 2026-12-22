// Servidor local para testar: node servir.mjs  ->  http://localhost:5190
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.dirname(fileURLToPath(import.meta.url));
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2' };
http.createServer(async (req, res) => {
  try {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const arq = path.join(raiz, p.endsWith('/') ? p + 'index.html' : p);
    if (!arq.startsWith(raiz + path.sep) || !tipos[path.extname(arq)]) throw 0;
    const corpo = await readFile(arq);
    res.writeHead(200, { 'content-type': tipos[path.extname(arq)], 'cache-control': 'no-cache' }).end(corpo);
  } catch { res.writeHead(404).end('Não encontrado'); }
}).listen(5190, '127.0.0.1', () => console.log('Aberto em http://localhost:5190'));
