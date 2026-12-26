// Serves the site and relays the railroads' live feeds, which browsers can't read directly.
// Run: node server.mjs  (Node 18 or later, nothing to install)
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BINARY, FEEDS, YOUTUBE, gather } from './js/feeds.js';
import { NjtRelay, ASK } from './relay.js';
import { gatherWaits } from './js/waits.js';
import { RideDay } from './js/rides.js';
import { CallLog, LIST, parseCalls } from './js/deputies.js';
import { channel } from './js/tube.js';
import { find, meant, head } from './js/pages.js';
import { weatherman } from './js/weather.js';
import { DayLog } from './js/recap.js';
import { pathAlerts, metroAlerts, subwayAlerts } from './js/alerts.js';
import { Board, device, network, scramble } from './js/reports.js';

const ROOT = fileURLToPath(new URL('.', import.meta.url)), PORT = process.env.PORT || 8000;
const PUBLIC = /^\/(index\.html|privacy\.html|live\.html|disney-recap\.html|disney-rides\.html|live\.jpg|style\.css|manifest\.json|icon\.png|logo\.svg|(js|data|vendor|voice)\/[\w.-]+)$/;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.txt': 'text/plain', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
const cache = {};

// One upstream request at most every 10 seconds, however many people are watching.
function relay(path) {
  const c = cache[path];
  if (c && Date.now() - c.at < 10000) return c.body;
  const body = gather(FEEDS[path], async url => { const r = await fetch(url, { signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error('feed answered ' + r.status); return r.arrayBuffer(); }).then(Buffer.from);
  cache[path] = { at: Date.now(), body }; body.catch(() => delete cache[path]);
  return body;
}
// Ride wait times at Walt Disney World, asked for every four minutes at most
let waited = null; const diary = new RideDay(); // when each ride stopped today, kept in memory until the server stops
function waits() {
  if (!waited || Date.now() - waited.at > 240000) { const list = gatherWaits(async u => { const r = await fetch(u, { headers: { accept: 'application/json', 'user-agent': 'wait-times-relay/1.0' }, signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error('answered ' + r.status); return r.json(); }); waited = { at: Date.now(), list: list.then(({ parks }) => ({ parks: diary.note(parks, Date.now() / 1000).add(parks) })) }; waited.list.catch(() => {}); list.catch(() => { if (waited) waited.at -= 200000; }); }
  return waited.list;
}
// The sheriff's calls around Walt Disney World, asked for every minute and a half at most
const callLog = new CallLog(); let called = 0, calling = null;
async function calls() {
  if (Date.now() - called > 90000) { called = Date.now(); calling = fetch(LIST, { headers: { accept: 'text/xml', 'user-agent': 'calls-relay/1.0' }, signal: AbortSignal.timeout(10000) }).then(async r => { if (!r.ok) throw new Error('answered ' + r.status); callLog.note(parseCalls(await r.text()), Date.now() / 1000); }); calling.catch(() => (called -= 60000)); }
  try { await calling; } catch (e) { if (!callLog.d.seen) throw e; } return callLog.see();
}
// Riders' reports, kept in memory until the server stops
const board = new Board(), salt = crypto.randomUUID();
async function reports(req) {
  let a = { status: 200 };
  if (req.method === 'POST') {
    let text = ''; for await (const c of req) { text += c; if (text.length > 1000) return { status: 400 }; } let x; try { x = /^application\/json/.test(req.headers['content-type']) && JSON.parse(text); } catch {} if (!x) return { status: 400 };
    const ip = network(req.socket.remoteAddress || ''); a = board.post(x, { net: await scramble(salt, req.headers['x-test-net'] && process.env.TEST ? req.headers['x-test-net'] : ip), dev: await scramble(salt, device(req.headers['x-device']) || ip) }, Date.now() / 1000);
  }
  return { status: a.status, id: a.id, now: Math.round(Date.now() / 1000), list: board.see(Date.now() / 1000), mono: board.spotted() };
}
const onAir = channel(YOUTUBE, async (u, more) => (await fetch(u, { headers: { 'accept-language': 'en', ...more } })).text());
// NJ Transit's feeds, with the login from the environment: NJT_USERNAME=... NJT_PASSWORD=... node server.mjs
const kept = new Map(), njt = new NjtRelay(process.env, { get: async k => kept.get(k), put: async (k, v) => void kept.set(k, v) });
// The weather, asked for every ten minutes at most, and the day's diary for Hudson's recap, kept in memory until the server stops
const weather = weatherman(async u => { const r = await fetch(u, { headers: { accept: 'application/geo+json', 'user-agent': 'train-map-weather/1.0' }, signal: AbortSignal.timeout(10000) }); if (!r.ok) throw new Error('the weather service answered ' + r.status); return r.json(); });
const days = new DayLog(); async function look() { const read = (p, f) => relay(p).then(b => f(JSON.parse(b))).catch(() => null); const [PATH, MN, SUB, j] = await Promise.all([read('/api/alerts', pathAlerts), read('/api/mnr-alerts', metroAlerts), read('/api/subway-alerts', subwayAlerts), njt.get('trains').catch(() => null)]); if (PATH || MN || SUB) days.note({ PATH, MN, SUB, NJT: j?.body?.rows || null }, Date.now() / 1000); }
if (!process.env.TEST) { look(); setInterval(look, 180000); }
http.createServer(async (req, res) => {
  const send = (code, type, body) => { res.writeHead(code, { 'content-type': type, 'cache-control': 'no-cache' }); res.end(body); };
  try {
    const path = new URL(req.url, 'http://x').pathname;
    if (path === '/api/x') return send(200, 'application/json', '{"on":false,"state":"off"}');
    if (path === '/api/live') return send(200, 'application/json', JSON.stringify(await onAir()));
    if (path === '/api/weather') return send(200, 'application/json', JSON.stringify(await weather()));
    if (path === '/api/recap') return send(200, 'application/json', JSON.stringify({ ...days.see(Date.now() / 1000), rides: { day: diary.d.date ? { date: diary.d.date, list: diary.worst() } : null, last: diary.d.last ? { date: diary.d.last.date, list: diary.d.last.list } : null } }));
    if (path === '/api/disney-recap') { await waits().catch(() => {}); return send(200, 'application/json', JSON.stringify(diary.days())); }
    if (path === '/api/waits') return send(200, 'application/json', JSON.stringify(await waits()));
    if (path === '/api/calls') return send(200, 'application/json', JSON.stringify(await calls()));
    if (path === '/api/reports') { const a = await reports(req); return send(a.status, 'application/json', JSON.stringify(a)); }
    const nj = /^\/api\/njt-([a-z-]+)$/.exec(path)?.[1]; if (nj && Object.hasOwn(ASK, nj)) { const { status, body } = await njt.get(nj), raw = body instanceof Uint8Array; return send(status, raw ? 'application/x-protobuf' : 'application/json', raw ? body : JSON.stringify(body)); }
    if (FEEDS[path]) return send(200, BINARY.has(path) ? 'application/x-protobuf' : 'application/json', await relay(path));
    const p = find(path), to = !p && meant(path); if (p) return send(200, TYPES['.html'], head(await readFile(join(ROOT, 'index.html'), 'utf8'), p)); if (to) { res.writeHead(302, { location: to + new URL(req.url, 'http://x').search }); return res.end(); }
    const file = ['/live', '/disney-recap', '/disney-rides'].includes(path) ? path + '.html' : path;
    if (!PUBLIC.test(file)) return send(404, 'text/plain', 'Not found');
    send(200, TYPES[extname(file)] || 'application/octet-stream', await readFile(join(ROOT, normalize(file))));
  } catch (e) { send(req.url.startsWith('/api/') ? 502 : 404, 'text/plain', req.url.startsWith('/api/') ? 'Feed unavailable' : 'Not found'); }
}).listen(PORT, () => console.log(`Pathwaze is running at http://localhost:${PORT}`));
