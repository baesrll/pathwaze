// Cloudflare runs this for any address that isn't one of the site's files.
// It relays the railroads' live feeds, which browsers can't read directly, reads service alerts aloud, and keeps riders' reports.
import { BINARY, FEEDS, YOUTUBE, gather } from './js/feeds.js';
import { Board, device, network, scramble } from './js/reports.js';
import { NjtRelay, ASK as NJT } from './relay.js';
import { XPoster, connect } from './xposter.js';
import { gatherWaits } from './js/waits.js';
import { RideDay, florida } from './js/rides.js';
import { CallLog, LIST, parseCalls } from './js/deputies.js';
import { channel } from './js/tube.js';
import { find, meant, head } from './js/pages.js';
import { weatherman } from './js/weather.js';
import { DayLog } from './js/recap.js';
import { pathAlerts, metroAlerts, subwayAlerts, reading, spoken, nameOf } from './js/alerts.js';

const get = async url => { const r = await fetch(url, { cf: { cacheTtl: 10, cacheEverything: true } }); if (!r.ok) throw new Error('feed answered ' + r.status); return r; };
const relay = async path => Array.isArray(FEEDS[path]) ? new Response(await gather(FEEDS[path], async u => (await get(u)).arrayBuffer())) : get(FEEDS[path]);

// The alert with this name, if a railroad is showing it right now. Nothing else can be read aloud.
async function current(name) {
  const [path, metro, sub] = await Promise.all([relay('/api/alerts').then(r => r.json()).then(j => pathAlerts(j)).catch(() => null), relay('/api/mnr-alerts').then(r => r.json()).then(j => metroAlerts(j)).catch(() => null), relay('/api/subway-alerts').then(r => r.json()).then(j => subwayAlerts(j)).catch(() => null)]);
  for (const [list, isMetro] of [[path, false], [metro, true], [sub, true]]) for (const a of list || []) { const s = reading(a); if (nameOf(s) === name) return { name, text: spoken(s), metro: isMetro }; }
}

// Riders' reports. Reading them is shared for a few seconds between everyone this copy of the relay serves.
let seen = null;
const json = (x, status = 200) => new Response(JSON.stringify(x), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
async function reports(request, env) {
  const board = env.REPORTS.get(env.REPORTS.idFromName('board')), ask = body => board.fetch('https://reports/', { method: 'POST', body: JSON.stringify(body) }).then(r => r.json());
  try {
    if (request.method === 'GET') { if (!seen || Date.now() - seen.at > 5000) { const list = ask({}); seen = { at: Date.now(), list }; list.catch(() => (seen = null)); } return json(await seen.list); }
    if (request.method !== 'POST') return new Response('Not allowed', { status: 405 });
    if (!/^application\/json/.test(request.headers.get('content-type') || '') || +request.headers.get('content-length') > 1000) return json({}, 400); // other sites can't send this from a visitor's browser
    const text = await request.text(); let x; try { x = text.length < 1000 && JSON.parse(text); } catch {} if (!x) return json({}, 400);
    const a = await ask({ x, ip: network(request.headers.get('cf-connecting-ip') || ''), dev: device(request.headers.get('x-device')) }); seen = null; return json(a, a.status);
  } catch (e) { console.warn(e.message); seen = null; return json({}, 502); }
}

// NJ Transit, through the one copy that holds the sign-in. Each answer is shared for a few seconds between everyone this copy of the worker serves.
const njtKept = {};
async function njt(kind, env) {
  // the bytes are what is shared: Cloudflare won't let one visitor's request read a Response that belongs to another's
  if (!njtKept[kind] || Date.now() - njtKept[kind].at > 8000) { const w = njtKept[kind] = { at: Date.now() }; w.got = env.NJT.get(env.NJT.idFromName('feed')).fetch('https://njt/' + kind).then(async r => ({ status: r.status, type: r.headers.get('content-type'), body: await r.arrayBuffer() })); w.got.catch(() => { if (njtKept[kind] === w) delete njtKept[kind]; }); }
  const { status, type, body } = await njtKept[kind].got; return new Response(body, { status, headers: { 'content-type': type, 'cache-control': 'no-store' } });
}

// Ride wait times at Walt Disney World. The source changes every five minutes, so one answer is shared for that long. Rides (below) keeps
// the day's diary of what stopped when; without it the plain waits are still passed on.
const lines = () => gatherWaits(async u => { const r = await fetch(u, { headers: { accept: 'application/json', 'user-agent': 'wait-times-relay/1.0' }, cf: { cacheTtl: 240, cacheEverything: true } }); if (!r.ok) throw new Error('answered ' + r.status); return r.json(); });
let waited = null;
async function waits(env) {
  if (!waited || Date.now() - waited.at > (waited.diary ? 60000 : 240000)) {
    const w = { at: Date.now(), diary: !!env.RIDES }; w.list = env.RIDES ? env.RIDES.get(env.RIDES.idFromName('day')).fetch('https://rides/').then(r => { if (!r.ok) throw new Error('the diary answered ' + r.status); return r.json(); }).catch(e => { console.warn(e.message); w.diary = false; return lines(); }) : lines();
    waited = w; w.list.catch(() => { if (waited === w) w.at -= w.diary ? 20000 : 200000; }); // after a failure, ask again in 40 seconds
  }
  return new Response(JSON.stringify(await waited.list), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=60' } });
}

// The sheriff's calls around Walt Disney World. Without the diary only what is open now is passed on
const sheriff = async () => { const r = await fetch(LIST, { headers: { accept: 'text/xml', 'user-agent': 'calls-relay/1.0' }, cf: { cacheTtl: 90, cacheEverything: true }, signal: AbortSignal.timeout(10000) }); if (!r.ok) throw new Error('the sheriff answered ' + r.status); return parseCalls(await r.text()); };
let called = null;
async function calls(env) {
  if (!called || Date.now() - called.at > 45000) { const c = called = { at: Date.now(), list: env.RIDES ? env.RIDES.get(env.RIDES.idFromName('calls')).fetch('https://calls/').then(r => { if (!r.ok) throw new Error('no calls: ' + r.status); return r.json(); }) : sheriff().then(l => { const g = new CallLog(); g.note(l, Date.now() / 1000); return g.see(); }) }; c.list.catch(() => { if (called === c) c.at -= 25000; }); }
  return json(await called.list);
}

// Whether the YouTube channel is live, and its next scheduled stream. Asked once a minute at most
const onAir = channel(YOUTUBE, async (u, more) => { const r = await fetch(u, { headers: { 'accept-language': 'en', 'user-agent': 'Mozilla/5.0 (compatible; live-check/1.0)', ...more }, cf: { cacheTtl: 60, cacheEverything: true } }); if (!r.ok) throw new Error('answered ' + r.status); return r.text(); });
const live = async () => new Response(JSON.stringify(await onAir()), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=30' } });

// The weather at both places on the map, from the National Weather Service, asked for every ten minutes at most
const weather = weatherman(async u => { const r = await fetch(u, { headers: { accept: 'application/geo+json', 'user-agent': 'train-map-weather/1.0' }, cf: { cacheTtl: 300, cacheEverything: true }, signal: AbortSignal.timeout(10000) }); if (!r.ok) throw new Error('the weather service answered ' + r.status); return r.json(); });

// The day's diary for Hudson's recap, with what the diary of the rides adds. Shared for a minute
let told = null;
async function recap(env) {
  if (!told || Date.now() - told.at > 60000) { const w = told = { at: Date.now(), got: Promise.all([env.DIARY.get(env.DIARY.idFromName('days')).fetch('https://day/').then(r => r.json()), env.RIDES ? env.RIDES.get(env.RIDES.idFromName('day')).fetch('https://worst/').then(r => r.json()).catch(() => null) : null]).then(([d, rides]) => ({ ...d, rides })) }; w.got.catch(() => { if (told === w) told = null; }); }
  return json(await told.got);
}

// The day at the four parks, and the day before, for the Disney recap page. Shared for a minute. It keeps the diary of the rides going, like /api/waits does
let parked = null;
async function disney(env) {
  if (!parked || Date.now() - parked.at > 60000) { const day = env.RIDES.get(env.RIDES.idFromName('day')), w = parked = { at: Date.now(), got: day.fetch('https://rides/').catch(() => null).then(() => day.fetch('https://days/')).then(r => r.json()) }; w.got.catch(() => { if (parked === w) parked = null; }); }
  return json(await parked.got);
}

// Hudson's posts on X: the account's name and the last few, shared for half a minute between everyone
let xs = null;
async function onX(env) {
  if (!env.POSTER) return json({ on: false, state: 'off' }); if (!xs || Date.now() - xs.at > 30000) { const got = env.POSTER.get(env.POSTER.idFromName('hudson')).fetch('https://x/').then(r => r.json()); xs = { at: Date.now(), got }; got.catch(() => (xs = null)); }
  try { return json(await xs.got); } catch (e) { console.warn(e.message); return json({}, 502); }
}

export default {
  // every three minutes, set in wrangler.jsonc: a line in the day's diary, and Hudson's posts on X once its keys are there
  async scheduled(event, env, ctx) { if (env.DIARY) ctx.waitUntil(env.DIARY.get(env.DIARY.idFromName('days')).fetch('https://day/', { method: 'POST' })); if (env.POSTER && env.X_CLIENT_ID) ctx.waitUntil(env.POSTER.get(env.POSTER.idFromName('hudson')).fetch('https://x/', { method: 'POST' })); },
  async fetch(request, env) {
    const { pathname, searchParams } = new URL(request.url);
    if (pathname === '/api/voice') {
      const name = searchParams.get('k') || '', second = searchParams.get('v') === '2'; /* Brooks reads them on weekends */ if (!env.AI || !env.VOICE || !/^[0-9a-f]{16}$/.test(name)) return new Response('Not found', { status: 404 });
      try { const a = await current(name); if (!a) return new Response('No such alert', { status: 404 }); return await env.VOICE.get(env.VOICE.idFromName('hudson')).fetch('https://voice/', { method: 'POST', body: JSON.stringify({ ...a, second }) }); }
      catch (e) { console.warn(e.message); return new Response('Voice unavailable', { status: 502 }); }
    }
    if (pathname === '/api/live') return live();
    if (pathname === '/api/x') return onX(env);
    if (pathname === '/api/x/connect' || pathname === '/api/x/back') { // the owner connects the account, once
      if (!env.POSTER) return new Response('Not found', { status: 404 }); const x = env.POSTER.get(env.POSTER.idFromName('hudson')); xs = null;
      try { return await connect(request, env.X_CLIENT_ID || '', () => x.fetch('https://x/').then(r => r.json()), c => x.fetch('https://x/link', { method: 'POST', body: JSON.stringify(c) }).then(r => r.json())); } catch (e) { console.warn(e.message); return new Response('Please try again', { status: 502 }); }
    }
    if (pathname === '/api/waits') try { return await waits(env); } catch (e) { console.warn(e.message); return new Response('Wait times unavailable', { status: 502 }); }
    if (pathname === '/api/weather') try { return new Response(JSON.stringify(await weather()), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=120' } }); } catch (e) { console.warn(e.message); return new Response('Weather unavailable', { status: 502 }); }
    if (pathname === '/api/recap') { if (!env.DIARY) return new Response('Not found', { status: 404 }); try { return await recap(env); } catch (e) { console.warn(e.message); return new Response('Recap unavailable', { status: 502 }); } }
    if (pathname === '/api/disney-recap') { if (!env.RIDES) return new Response('Not found', { status: 404 }); try { return await disney(env); } catch (e) { console.warn(e.message); return new Response('Recap unavailable', { status: 502 }); } }
    if (pathname === '/api/calls') try { return await calls(env); } catch (e) { console.warn(e.message); return new Response('Calls unavailable', { status: 502 }); }
    if (pathname === '/api/reports') return env.REPORTS ? reports(request, env) : new Response('Not found', { status: 404 });
    const nj = /^\/api\/njt-([a-z-]+)$/.exec(pathname)?.[1];
    if (nj) { if (!env.NJT || !Object.hasOwn(NJT, nj)) return new Response('Not found', { status: 404 }); try { return await njt(nj, env); } catch (e) { console.warn(e.message); return new Response('Feed unavailable', { status: 502 }); } }
    if (env.ASSETS && !pathname.startsWith('/api/') && (request.method === 'GET' || request.method === 'HEAD')) { // the pages: one app, each address with its own title
      const url = new URL(request.url), p = find(pathname), to = !p && meant(pathname);
      if (p) { const r = await env.ASSETS.fetch(new URL('/', url)); if (!r.ok) return r; return new Response(head(await r.text(), p), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=0, must-revalidate' } }); }
      if (to) return Response.redirect(url.origin + to + url.search, 302);
    }
    if (!Object.hasOwn(FEEDS, pathname)) return new Response('Not found', { status: 404 });
    try {
      const r = await relay(pathname);
      return new Response(r.body, { headers: { 'content-type': BINARY.has(pathname) ? 'application/x-protobuf' : 'application/json', 'cache-control': 'public, max-age=10' } });
    } catch { return new Response('Feed unavailable', { status: 502 }); }
  },
};

// Each alert is read once and the recording is kept for the day, however many people listen.
// Cloudflare's free allowance is about 7,300 characters a day at this voice's price. DAILY stays under it, so this never costs anything
// as long as nothing else on the account uses Workers AI. Metro-North posts far more alerts, so PATH keeps a share to itself.
const DAILY = 6800, METRO = 4800;
export class Voice {
  constructor(ctx, env) { this.store = ctx.storage; this.env = env; this.making = new Map(); }
  async fetch(request) {
    const a = await request.json(), day = new Date().toISOString().slice(0, 10); // the allowance starts again at midnight UTC
    if (await this.store.get('day') !== day) { await this.store.deleteAll(); await this.store.put('day', day); }
    a.key = a.name + (a.second ? ':2' : ''); let clip = await this.store.get('clip:' + a.key);
    if (!clip) { if (!this.making.has(a.key)) this.making.set(a.key, this.make(a).finally(() => this.making.delete(a.key))); clip = await this.making.get(a.key); }
    return clip ? new Response(clip, { headers: { 'content-type': 'audio/mpeg', 'cache-control': 'public, max-age=3600' } }) : new Response('That is all for today', { status: 429 });
  }
  async make({ key, text, metro, second }) {
    const used = await this.store.get('used') || 0; if (used + text.length > (metro ? METRO : DAILY)) return null;
    await this.store.put('used', used + text.length);
    const r = await this.env.AI.run('@cf/deepgram/aura-1', { text, speaker: second ? 'helios' : 'arcas' }, { returnRawResponse: true });
    if (r instanceof Response && !r.ok) throw new Error('voice answered ' + r.status);
    const clip = await (r instanceof Response ? r : new Response(r)).arrayBuffer(); if (clip.byteLength < 1000 || clip.byteLength > 19e5) throw new Error('voice sent ' + clip.byteLength + ' bytes');
    await this.store.put('clip:' + key, clip); return clip;
  }
}

// The reports themselves, in one place so that everybody sees the same list. An address is never stored: it is scrambled with a
// secret made up fresh each day, only to count people once and to stop floods.
export class Reports {
  constructor(ctx) {
    this.store = ctx.storage; ctx.blockConcurrencyWhile(async () => { this.board = new Board(await this.store.get('list') || [], await this.store.get('mono') || {}); this.salt = await this.store.get('salt'); this.writes = await this.store.get('writes') || { day: '', n: 0 }; this.kept = this.board.list.length; });
  }
  async fetch(request) {
    const { x, ip, dev } = await request.json(), t = Date.now() / 1000, day = new Date().toISOString().slice(0, 10); let a = { status: 200 };
    if (x) {
      if (this.salt?.day !== day) { this.salt = { day, key: crypto.randomUUID() }; await this.store.put('salt', this.salt); }
      if (this.writes.day !== day) this.writes = { day, n: 0 }; if (this.writes.n > 15000) a = { status: 503 }; // Cloudflare's free allowance is 100,000 a day
      else {
        const net = await scramble(this.salt.key, ip); a = this.board.post(x, { net, dev: await scramble(this.salt.key, dev || ip) }, t);
        if (a.changed) { this.writes.n++; await this.store.put(a.spotted ? { mono: this.board.log, writes: this.writes } : { list: this.board.list, writes: this.writes }); }
      }
    }
    if (this.board.sweep(t)) await this.store.put('mono', this.board.log);
    const list = this.board.see(t); if (a.changed) this.kept = list.length; else if (list.length !== this.kept) { this.kept = list.length; await this.store.put('list', this.board.list); } // reports that have run out are erased here too
    return Response.json({ status: a.status, id: a.id, now: Math.round(t), list, mono: this.board.spotted() });
  }
}

// One shared copy, so NJ Transit sees one sign-in and one request at a time however many people are watching.
export class NjTransit {
  constructor(ctx, env) { this.relay = new NjtRelay(env, ctx.storage); }
  async fetch(request) {
    const { status, body } = await this.relay.get(new URL(request.url).pathname.slice(1)), raw = body instanceof Uint8Array;
    return new Response(raw ? body : JSON.stringify(body), { status, headers: { 'content-type': raw ? 'application/x-protobuf' : 'application/json', 'cache-control': 'no-store' } });
  }
}

// One copy that posts alerts on X, so that no alert is ever posted twice.
export class Poster {
  constructor(ctx, env) { this.x = new XPoster(env, ctx.storage, path => relay(path).then(r => r.json())); }
  async fetch(request) { if (new URL(request.url).pathname === '/link') return Response.json(await this.x.link(await request.json())); if (request.method === 'POST') await this.x.run(); return Response.json(await this.x.see()); }
}

// The diary of the rides: it looks at the waits every five minutes while the parks are open, so it knows when a ride stopped even if nobody
// was watching the page. It rests at night, and when nobody has opened a Disney page for a day and a half. A second copy, called 'calls', keeps
// the day's list of the sheriff's calls the same way.
export class Rides {
  constructor(ctx) {
    this.store = ctx.storage; this.last = null; this.busy = null;
    ctx.blockConcurrencyWhile(async () => { this.day = new RideDay(await this.store.get('day')); this.last = await this.store.get('last') || null; this.asked = await this.store.get('asked') || 0; this.log = new CallLog(await this.store.get('log')); });
  }
  hear() { return this.busy ||= (async () => { const l = await sheriff(), t = Date.now() / 1000; if (this.log.note(l, t) || t - (this.wrote || 0) > 1500) { this.wrote = t; await this.store.put('log', this.log.d); } })().finally(() => (this.busy = null)); }
  look() { return this.busy ||= (async () => { const { parks } = await lines(), t = Date.now() / 1000; this.last = { t, parks: { ...this.last?.parks, ...parks } }; this.day.note(parks, t); await this.store.put({ day: this.day.d, last: this.last }); })().finally(() => (this.busy = null)); }
  async fetch(request) {
    if (new URL(request.url).hostname === 'worst') { const d = this.day.d; return Response.json({ day: d.date ? { date: d.date, list: this.day.worst() } : null, last: d.last ? { date: d.last.date, list: d.last.list } : null }); } // only reads: it doesn't start the looking
    if (new URL(request.url).hostname === 'days') return Response.json(this.day.days()); const t = Date.now() / 1000; if (t - this.asked > 3600) { this.asked = t; await this.store.put('asked', t); }
    if (new URL(request.url).hostname === 'calls') {
      if (!await this.store.getAlarm()) { await this.store.put('job', 'calls'); await this.store.setAlarm(Date.now() + 3e5); }
      if (t - this.log.d.seen > 100) try { await this.hear(); } catch (e) { if (!this.log.d.seen) return new Response(e.message, { status: 502 }); console.warn(e.message); } return Response.json(this.log.see());
    }
    if (!await this.store.getAlarm()) await this.store.setAlarm(Date.now() + 3e5);
    if (!this.last || t - this.last.t > 290) try { await this.look(); } catch (e) { if (!this.last) return new Response('no waits', { status: 502 }); console.warn(e.message); }
    return Response.json({ parks: this.day.add(this.last.parks) });
  }
  async alarm() {
    const t = Date.now() / 1000, { hour } = florida(t); if (t - this.asked > 129600) return; if (await this.store.get('job') === 'calls') { await this.store.setAlarm(Date.now() + 3e5); try { await this.hear(); } catch (e) { console.warn(e.message); } return; } const open = hour > 6.8 && hour < 26;
    await this.store.setAlarm(Date.now() + (open ? 3e5 : 18e5)); if (open) try { await this.look(); } catch (e) { console.warn(e.message); }
  }
}

// The day's diary for the recap (js/recap.js): what the railroads' alerts said and for how long, and NJ Transit's latest train. A line every three minutes
export class Diary {
  constructor(ctx, env) { this.store = ctx.storage; this.env = env; ctx.blockConcurrencyWhile(async () => { this.log = new DayLog(await this.store.get('days')); }); }
  async look() {
    const read = (path, f) => relay(path).then(r => r.json()).then(j => f(j)).catch(() => null), [PATH, MN, SUB, NJT] = await Promise.all([read('/api/alerts', pathAlerts), read('/api/mnr-alerts', metroAlerts), read('/api/subway-alerts', subwayAlerts), this.env.NJT ? this.env.NJT.get(this.env.NJT.idFromName('feed')).fetch('https://njt/trains').then(r => (r.ok ? r.json() : null)).then(j => j?.rows || null).catch(() => null) : null]);
    if (!PATH && !MN && !SUB && !NJT) return; this.log.note({ PATH, MN, SUB, NJT }, Date.now() / 1000); await this.store.put('days', this.log.d);
  }
  async fetch(request) {
    if (request.method === 'POST') { try { await this.look(); } catch (e) { console.warn('diary: ' + e.message); } return new Response(null, { status: 204 }); }
    return Response.json(this.log.see(Date.now() / 1000));
  }
}
