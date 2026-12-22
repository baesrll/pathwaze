// Serves the site and relays the railroads' live feeds, which browsers can't read directly.
// Run: node server.mjs  (Node 18 or later, nothing to install)
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BINARY, FEEDS, gather } from './js/feeds.js';

const ROOT = fileURLToPath(new URL('.', import.meta.url)), PORT = process.env.PORT || 8000;
const PUBLIC = /^\/(index\.html|privacy\.html|style\.css|manifest\.json|icon\.png|logo\.svg|(js|data|vendor)\/[\w.-]+)$/;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.txt': 'text/plain', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const cache = {};

// One upstream request at most every 10 seconds, however many people are watching.
function relay(path) {
  const c = cache[path];
  if (c && Date.now() - c.at < 10000) return c.body;
  const body = gather(FEEDS[path], async url => { const r = await fetch(url, { signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error('feed answered ' + r.status); return r.arrayBuffer(); }).then(Buffer.from);
  cache[path] = { at: Date.now(), body }; body.catch(() => delete cache[path]);
  return body;
}
http.createServer(async (req, res) => {
  const send = (code, type, body) => { res.writeHead(code, { 'content-type': type, 'cache-control': 'no-cache' }); res.end(body); };
  try {
    const path = new URL(req.url, 'http://x').pathname;
    if (FEEDS[path]) return send(200, BINARY.has(path) ? 'application/x-protobuf' : 'application/json', await relay(path));
    const file = path === '/' ? '/index.html' : path;
    if (!PUBLIC.test(file)) return send(404, 'text/plain', 'Not found');
    send(200, TYPES[extname(file)] || 'application/octet-stream', await readFile(join(ROOT, normalize(file))));
  } catch (e) { send(req.url.startsWith('/api/') ? 502 : 404, 'text/plain', req.url.startsWith('/api/') ? 'Feed unavailable' : 'Not found'); }
}).listen(PORT, () => console.log(`Pathwaze is running at http://localhost:${PORT}`));
