// Hudson on X (Twitter). Every few minutes this looks at the railroads' official service alerts and posts the new ones that matter.
// It stays off until two secrets are set in the Cloudflare dashboard, X_CLIENT_ID and X_CLIENT_SECRET, and the account's owner has opened /api/x/connect
// once and said yes at X. The secrets never belong in this repository. What X hands out for the account is kept in the poster's own storage, never shown.
// Only official alerts are posted. Riders' reports, which nobody checks, the made-up monorail breakdowns and the sheriff's calls never are.
import { FEEDS } from './js/feeds.js';
import { pathAlerts, metroAlerts, subwayAlerts, reading, nameOf } from './js/alerts.js';
import { details } from './js/why.js';

// X charges for each post: about 1.5 cents, or 20 cents with a link in it (December 2026). So posts carry no links, and there is a limit a day.
export const ACCOUNT = 'Themikemichael1'; // the only account it posts to. With keys from another one it stays quiet
export const MOST = 10, SMALL = 5; // posts a day, and how many of them may be ordinary delays on the subway and Metro-North
const GAP = 2700, SAME = 2700, FRESH = 1800, KEEP = 3 * 86400; // seconds between ordinary delays, before the same trouble is posted again, how old an alert can be, and how long one is remembered
export const KEYS = ['X_CLIENT_ID', 'X_CLIENT_SECRET'];
const SCOPES = 'tweet.read tweet.write users.read offline.access', TRIES = 20; // offline.access: stay signed in. How many times a day somebody may try to connect
const FROM = { PATH: ['/api/alerts', pathAlerts, 'PATH'], MN: ['/api/mnr-alerts', metroAlerts, 'The MTA'], SUB: ['/api/subway-alerts', subwayAlerts, 'The MTA'] };
const day = t => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(t * 1000), clock = t => new Date(t * 1000).toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });

/* ---------- which alerts, and the words ---------- */
// 2: big trouble. 1: an ordinary delay. 0: not posted (planned work, elevators, notices, one late train)
export function weight(sys, a) {
  const s = `${a.title} ${a.text}`; if (/^planned|station notice|boarding|elevator|escalator/i.test(a.kind || '')) return 0;
  if (sys !== 'PATH') return /suspend|severe|no (trains|service|scheduled)/i.test(a.kind) ? 2 : a.kind === 'Delays' ? 1 : 0;
  return /\b(elevator|escalator|planned|scheduled (work|maintenance)|track ?work|maintenance|construction|holiday schedule|survey|fare)\b/i.test(s) ? 0 : 2;
}
const SHUTTLE = { SI: 'Staten Island Railway', GS: '42 St Shuttle', FS: 'Franklin Av Shuttle', H: 'Rockaway Park Shuttle' };
const about = (sys, a) => { if (sys === 'PATH') return 'PATH'; if (sys === 'MN') return 'Metro-North'; const l = (a.lines || []).map(x => x.slice(2)); return l.length === 1 && SHUTTLE[l[0]] ? SHUTTLE[l[0]] : l.length && l.length < 6 ? `Subway ${l.map(x => SHUTTLE[x] || x).join(', ')}` : 'Subway'; };
// Nothing X would turn into a link, a mention or a hashtag: a link costs more, and a mention would bother somebody
export const calm = s => s.replace(/\bhttps?:\S+/gi, '').replace(/\b([\w-]+(?:\.[\w-]+)*)\.(com|info|org|net|gov|nyc|edu|us|io|dev|app|co)\b(\/[^\s.,;)]*)?/gi, (_, a, b) => `${a.replaceAll('.', ' dot ')} dot ${b}`).replace(/([a-z\d])\.(?=[a-z]{2,})/gi, '$1. ').replace(/@(?=\w)/g, 'at ').replace(/[#$](?=[a-z])/gi, '').replace(/\s+/g, ' ').trim();
// X counts most letters as one and emoji as two
export const long = s => [...s].reduce((n, c) => { const p = c.codePointAt(0); return n + (p <= 0x10ff || p >= 0x2000 && p <= 0x200d || p >= 0x2010 && p <= 0x201f || p >= 0x2032 && p <= 0x2037 ? 1 : 2); }, 0);
// What the alert says, without "see our website", which can't be a link here
const said = (a, most) => { const s = calm(reading(a, most)), l = s.split(/(?<=[.!?])\s+(?=[A-Z])/).filter(x => !/ dot (com|info|org|net|gov|nyc)\b/i.test(x)); return l.join(' ') || s; };
export function wording(sys, a, t) {
  const d = details(a), head = `${weight(sys, a) > 1 ? '🚨' : '⚠️'} ${about(sys, a)}, ${clock(t)}`, end = '– Hudson, Pathwaze’s robot';
  const hurt = /\b(struck|injur|person|police|medical|passed away|death)/i.test(a.title + ' ' + a.text), more = [d.says && !hurt && `Why: ${d.says}${d.done ? ', now taken care of' : ''}`, d.mins && `Delay: ${d.mins[0] === d.mins[1] ? 'about ' + d.mins[0] : d.mins.join(' to ')} min`].filter(Boolean).join('\n');
  for (const m of more ? [more, ''] : ['']) for (let most = 210; most > 60; most -= 10) { const s = [head, `${FROM[sys][2]} says: “${said(a, most)}”`, m, end].filter(Boolean).join('\n\n'); if (long(s) <= 280 && (!m || most > 130 || said(a, most) === said(a))) return s; }
  return null;
}
// The same trouble, however the railroad rewords it
const topic = (sys, a) => { const d = details(a); return [sys, (a.lines instanceof Array ? a.lines.slice().sort() : [a.lines || '']).join(), d.why || '', sys === 'MN' ? nameOf(reading(a).split(' ').slice(0, 3).join(' ')) : '', d.done ? 'done' : '', weight(sys, a)].join('|'); };

/* ---------- signing in at X, the OAuth 2.0 way with PKCE ---------- */
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', ''), chance = n => b64(crypto.getRandomValues(new Uint8Array(n)));
export const challenge = async v => b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)));
const page = (title, text, status = 200, more = {}) => new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title><style>body{font:18px/1.5 system-ui,sans-serif;max-width:34rem;margin:12vh auto;padding:0 20px;color:#14204f;background:#eef2ff}h1{font-size:30px;line-height:1.15;margin:0 0 12px}a{color:#2440cf;font-weight:600}</style><h1>${title}</h1><p>${text}</p><p><a href="/">Back to Pathwaze</a></p></html>`, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-frame-options': 'DENY', ...more } });
const AGAIN = '<a href="/api/x/connect">Try again</a>', SAYS = {
  ok: ['Hudson is connected', `He posts to @${ACCOUNT} from now on. What was already going on isn’t news, so his first post is the next big alert.`], other: ['That is another account', `Hudson only posts to @${ACCOUNT}. Switch to it at x.com, then come back. ${AGAIN}`],
  keys: ['X didn’t accept the keys', `Check X_CLIENT_ID and X_CLIENT_SECRET in Cloudflare. They are the OAuth 2.0 ones. ${AGAIN}`], credits: ['No credits left at X', `X charges for each post. Add credits in its developer console first. ${AGAIN}`], readonly: ['Hudson may not post', `The app at X needs permission to read and write. Change that there first. ${AGAIN}`],
  limit: ['Too many tries', 'Please try again later.'], back: ['X didn’t finish', `The address X sends you back to has to be exactly the one on this site, and it has to be done within ten minutes. ${AGAIN}`], down: ['X isn’t answering', AGAIN],
};
// The two pages for connecting. see: how things stand. link: hands the code from X to the poster
export async function connect(request, id, see, link) {
  const url = new URL(request.url), back = url.origin + '/api/x/back', wipe = { 'set-cookie': 'xc=; Path=/api/x; Max-Age=0; HttpOnly; Secure; SameSite=Lax' }; if (request.method !== 'GET') return new Response('Not found', { status: 404 });
  if (url.pathname === '/api/x/connect') {
    const now = await see(); if (now.missing?.length) return page('Almost there', `First add these secrets in Cloudflare: ${now.missing.join(' and ')}.`); if (now.linked) return page('Hudson is already connected', `He posts to @${ACCOUNT}.`);
    const state = chance(24), code = chance(48), to = new URL('https://x.com/i/oauth2/authorize'); for (const [k, v] of Object.entries({ response_type: 'code', client_id: id.trim(), redirect_uri: back, scope: SCOPES, state, code_challenge: await challenge(code), code_challenge_method: 'S256' })) to.searchParams.set(k, v);
    return new Response(null, { status: 302, headers: { location: to.href.replaceAll('+', '%20'), 'cache-control': 'no-store', 'set-cookie': `xc=${state}.${code}; Path=/api/x; Max-Age=600; HttpOnly; Secure; SameSite=Lax` } });
  }
  const [state, verifier] = (/(?:^|;\s*)xc=([\w-]+\.[\w-]+)/.exec(request.headers.get('cookie') || '')?.[1] || '').split('.'), code = url.searchParams.get('code');
  if (url.searchParams.get('error')) return page('Not connected', `Nothing was changed. ${AGAIN}`, 200, wipe); if (!code || !state || url.searchParams.get('state') !== state) return page(...SAYS.back, 400, wipe);
  const said = (await link({ code, verifier, back })).state; return page(...(SAYS[said] || SAYS.back), 200, wipe);
}

/* ---------- the poster ---------- */
export class XPoster {
  // store: get and put. feed(path) -> the feed's JSON. ask: fetch, or a stand-in for tests
  constructor(env, store, feed, ask = (...a) => fetch(...a), now = () => Date.now() / 1000) { Object.assign(this, { env, store, feed, ask, now }); this.keys = KEYS.map(k => (env[k] || '').trim()); this.busy = null; }
  get missing() { return KEYS.filter((_, i) => !this.keys[i]); }
  async load() { return this.d ||= await this.store.get('x') || {}; }
  save() { return this.store.put('x', this.d); }
  async call(method, path, body) {
    if (this.d.tok.till - 120 < this.now()) await this.renew(); const r = await this.ask('https://api.x.com/2/' + path, { method, headers: { authorization: 'Bearer ' + this.d.tok.a, 'user-agent': 'alerts-poster/1.0', ...(body ? { 'content-type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(15000) });
    let j = {}; try { j = await r.json(); } catch {} return { status: r.status, j, reset: +r.headers.get('x-rate-limit-reset') || 0 };
  }
  // Trading a code, or the last renewal, for a new pass. A renewal works only once, so the new one is written down before anything else happens
  async trade(what) {
    const r = await this.ask('https://api.x.com/2/oauth2/token', { method: 'POST', headers: { authorization: 'Basic ' + btoa(this.keys.map(encodeURIComponent).join(':')), 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'alerts-poster/1.0' }, body: new URLSearchParams(what).toString(), signal: AbortSignal.timeout(15000) });
    let j = {}; try { j = await r.json(); } catch {} if (r.ok && j.access_token && j.refresh_token) return { tok: { a: j.access_token, r: j.refresh_token, till: Math.round(this.now()) + (+j.expires_in || 7200) }, scope: j.scope || '' };
    console.warn(`X sign-in answered ${r.status}: ${String(j.error || '').slice(0, 60)}`); return { state: r.status === 429 ? 'limit' : r.status >= 500 ? 'down' : r.status === 401 || /client/i.test(j.error || '') ? 'keys' : r.ok ? 'down' : 'again' };
  }
  async renew() {
    const d = this.d, x = await this.trade({ grant_type: 'refresh_token', refresh_token: d.tok.r }); if (x.tok) { d.tok = x.tok; return this.save(); }
    if (x.state === 'again') delete d.tok; d.state = x.state; d.wait = x.state === 'again' ? 0 : this.now() + (x.state === 'keys' ? 3600 : 600); await this.save(); throw Object.assign(new Error('no new pass: ' + x.state), { told: true });
  }
  // The owner said yes at X. Only the one account is kept; anybody else's pass is handed back at once
  async link({ code, verifier, back }) {
    while (this.busy) await this.busy.catch(() => {}); return this.busy = (async () => {
      if (this.missing.length) return 'keys'; const d = await this.start(), t = this.now(); if (d.tok) return 'ok'; if (d.tryDay !== day(t)) Object.assign(d, { tryDay: day(t), tries: 0 }); if (d.tries >= TRIES) return 'limit'; d.tries++; await this.save();
      const x = await this.trade({ grant_type: 'authorization_code', code, code_verifier: verifier, redirect_uri: back }); if (!x.tok) return x.state === 'again' ? 'back' : x.state; const drop = () => this.ask('https://api.x.com/2/oauth2/revoke', { method: 'POST', headers: { authorization: 'Basic ' + btoa(this.keys.map(encodeURIComponent).join(':')), 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token: x.tok.r, token_type_hint: 'refresh_token' }).toString(), signal: AbortSignal.timeout(15000) }).catch(() => {});
      if (x.scope && !/tweet\.write/.test(x.scope)) { await drop(); return 'readonly'; }
      d.tok = x.tok; let r; try { r = await this.call('GET', 'users/me'); } catch { r = { status: 599, j: {} }; } const who = r.j.data;
      if (r.status !== 200 || who?.username?.toLowerCase() !== ACCOUNT.toLowerCase()) { delete d.tok; await drop(); if (r.status === 200) return 'other'; this.no(r); const s = d.state; delete d.state; d.wait = 0; await this.save(); return s === 'refused' ? 'down' : s; }
      if (d.posts?.length && d.posts[0].by !== who.id) d.posts = []; Object.assign(d, { me: { id: who.id, handle: who.username }, state: 'ok', wait: 0, seen: {}, topics: {}, base: {} }); await this.save(); return 'ok';
    })().catch(e => (console.warn('X: ' + e.message), 'down')).then(state => ({ state })).finally(() => (this.busy = null));
  }
  // X said no: remember why, in one word, and when to try again. What it answered goes to the log, never the keys
  no({ status, j, reset }) {
    const s = JSON.stringify(j).slice(0, 300), t = this.now(), d = this.d; if (status === 403 && /duplicate/i.test(s)) return;
    [d.state, d.wait] = status === 401 ? ['down', t + 600] : status === 402 || /credits?-?_?depleted/i.test(s) ? ['credits', t + 600] : status === 403 && /permission|scope/i.test(s) ? ['readonly', t + 3600] : status === 429 ? ['limit', Math.min(Math.max(reset, t + 900), t + 86400)] : status >= 500 ? ['down', t + 600] : ['refused', t + 3600];
    if (status === 401 && d.tok) d.tok.till = 0; /* ask for a new pass first: if that fails too, the owner has to connect again */ console.warn(`X answered ${status}: ${s}`);
  }
  // What is known so far. With new keys it all starts again
  async start() {
    const d = await this.load(), own = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(this.keys.join(' '))))].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('');
    if (d.own !== own) { for (const k in d) if (k !== 'posts') delete d[k]; Object.assign(d, { own, seen: {}, topics: {}, base: {} }); await this.save(); } return d;
  }
  run() { return this.busy ||= this.go().finally(() => (this.busy = null)); }
  async go() {
    if (this.missing.length) return; const d = await this.start(), t = this.now(); if (!d.tok || t < (d.wait || 0)) return;
    if (d.day !== day(t)) Object.assign(d, { day: day(t), n: 0, small: 0 });
    const found = []; await Promise.all(Object.entries(FROM).map(async ([sys, [path, read]]) => {
      let l; try { l = read(await this.feed(path), t * 1000); } catch (e) { console.warn(`alerts, ${sys}: ${e.message}`); } if (!l) return;
      for (const a of l) { const k = sys + nameOf(reading(a)), old = d.seen[k]; d.seen[k] = t; if (!old && d.base[sys] && (!a.at || t - a.at / 1000 < FRESH)) found.push({ sys, a, w: weight(sys, a) }); }
      d.base[sys] = true; // what was there before the keys were isn't news
    }));
    for (const o of [d.seen, d.topics]) for (const k in o) if (t - o[k] > KEEP) delete o[k];
    await this.save(); // first, so that nothing is ever posted twice
    let sent = 0; for (const { sys, a, w } of found.filter(x => x.w).sort((x, y) => y.w - x.w || (y.a.at || 0) - (x.a.at || 0))) {
      if (sent >= 3 || d.n >= MOST) break; if (w < 2 && (d.small >= SMALL || t - (d.lastSmall || 0) < GAP)) continue; const k = topic(sys, a); if (t - (d.topics[k] || 0) < SAME) continue; const text = wording(sys, a, t); if (!text) continue;
      d.topics[k] = t; d.n++; if (w < 2) { d.small++; d.lastSmall = t; } await this.save(); // counted before it is sent, for the same reason
      let r; try { r = await this.call('POST', 'tweets', { text }); } catch (e) { console.warn('X: ' + e.message); if (e.told) { d.n--; delete d.topics[k]; } else { d.state = 'down'; d.wait = t + 600; } break; }
      if (r.status === 201 || r.status === 200) { sent++; d.state = 'ok'; d.wait = 0; d.posts = [{ id: r.j.data?.id, by: d.me.id, at: Math.round(t), sys, text }, ...(d.posts || [])].slice(0, 6); } else { d.n--; this.no(r); if (d.wait > t) break; }
    }
    d.at = Math.round(t); return this.save();
  }
  // What the site shows. missing: the names of the secrets that aren't there yet, never what is in the others
  async see() {
    if (this.missing.length) return { on: false, state: this.missing.length === KEYS.length ? 'off' : 'missing', missing: this.missing }; const d = await this.start(), linked = !!(d.tok && d.me);
    return { on: linked, linked, state: linked ? d.state || 'ok' : d.state === 'again' ? 'again' : 'connect', handle: linked ? d.me.handle : undefined, checked: d.at, today: d.day === day(this.now()) ? d.n : 0, most: MOST, posts: (d.posts || []).map(({ id, at, sys, text }) => ({ id, at, sys, text })) };
  }
}
