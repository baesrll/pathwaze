// Hudson on X (Twitter). Every few minutes this looks at the railroads' official service alerts and posts the new ones that matter.
// It stays off until four secrets are set in the Cloudflare dashboard: X_API_KEY, X_API_SECRET, X_ACCESS_TOKEN, X_ACCESS_SECRET. They never belong in this repository.
// Only official alerts are posted. Riders' reports, which nobody checks, the made-up monorail breakdowns and the sheriff's calls never are.
import { FEEDS } from './js/feeds.js';
import { pathAlerts, metroAlerts, subwayAlerts, reading, nameOf } from './js/alerts.js';
import { details } from './js/why.js';

// X charges for each post: about 1.5 cents, or 20 cents with a link in it (December 2026). So posts carry no links, and there is a limit a day.
export const ACCOUNT = 'Themikemichael1'; // the only account it posts to. With keys from another one it stays quiet
export const MOST = 10, SMALL = 5; // posts a day, and how many of them may be ordinary delays on the subway and Metro-North
const GAP = 2700, SAME = 2700, FRESH = 1800, KEEP = 3 * 86400; // seconds between ordinary delays, before the same trouble is posted again, how old an alert can be, and how long one is remembered
export const KEYS = ['X_API_KEY', 'X_API_SECRET', 'X_ACCESS_TOKEN', 'X_ACCESS_SECRET'];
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

/* ---------- talking to X, signed the OAuth 1.0a way ---------- */
const enc = s => encodeURIComponent(s).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());
export async function sign(method, url, k, nonce = crypto.randomUUID().replaceAll('-', ''), time = Math.floor(Date.now() / 1000)) {
  const p = { oauth_consumer_key: k[0], oauth_nonce: nonce, oauth_signature_method: 'HMAC-SHA1', oauth_timestamp: String(time), oauth_token: k[2], oauth_version: '1.0' }, u = new URL(url), all = [...Object.entries(p), ...u.searchParams].map(([a, b]) => [enc(a), enc(b)]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : 1));
  const base = [method, enc(u.origin + u.pathname), enc(all.map(x => x.join('=')).join('&'))].join('&'), code = new TextEncoder(), key = await crypto.subtle.importKey('raw', code.encode(`${enc(k[1])}&${enc(k[3])}`), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  p.oauth_signature = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC', key, code.encode(base))))); return 'OAuth ' + Object.entries(p).map(([a, b]) => `${enc(a)}="${enc(b)}"`).join(', ');
}

/* ---------- the poster ---------- */
export class XPoster {
  // store: get and put. feed(path) -> the feed's JSON. ask: fetch, or a stand-in for tests
  constructor(env, store, feed, ask = (...a) => fetch(...a), now = () => Date.now() / 1000) { Object.assign(this, { env, store, feed, ask, now }); this.keys = KEYS.map(k => (env[k] || '').trim()); this.busy = null; }
  get missing() { return KEYS.filter((_, i) => !this.keys[i]); }
  async load() { return this.d ||= await this.store.get('x') || {}; }
  save() { return this.store.put('x', this.d); }
  async call(method, path, body) {
    const url = 'https://api.x.com/2/' + path, r = await this.ask(url, { method, headers: { authorization: await sign(method, url, this.keys, undefined, Math.floor(this.now())), 'user-agent': 'alerts-poster/1.0', ...(body ? { 'content-type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(15000) });
    let j = {}; try { j = await r.json(); } catch {} return { status: r.status, j, access: r.headers.get('x-access-level') || '', reset: +r.headers.get('x-rate-limit-reset') || 0 };
  }
  // X said no: remember why, in one word, and when to try again. What it answered goes to the log, never the keys
  no({ status, j, reset }) {
    const s = JSON.stringify(j).slice(0, 300), t = this.now(), d = this.d; if (status === 403 && /duplicate/i.test(s)) return;
    [d.state, d.wait] = status === 401 ? ['keys', t + 3600] : status === 402 || /credits?-?_?depleted/i.test(s) ? ['credits', t + 600] : status === 403 && /oauth1-permissions|permission/i.test(s) ? ['readonly', t + 3600] : status === 429 ? ['limit', Math.min(Math.max(reset, t + 900), t + 86400)] : status >= 500 ? ['down', t + 600] : ['refused', t + 3600];
    console.warn(`X answered ${status}: ${s}`);
  }
  run() { return this.busy ||= this.go().finally(() => (this.busy = null)); }
  async go() {
    if (this.missing.length) return; const d = await this.load(), t = this.now();
    const own = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(this.keys.join(' '))))].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('');
    if (d.own !== own) { for (const k in d) if (k !== 'posts') delete d[k]; Object.assign(d, { own, seen: {}, topics: {}, base: {} }); } // new keys: start again
    if (t < (d.wait || 0)) return;
    if (!d.me) {
      let r; try { r = await this.call('GET', 'users/me'); } catch (e) { console.warn('X: ' + e.message); d.state = 'down'; d.wait = t + 600; return this.save(); }
      if (r.status !== 200 || !r.j.data?.username) { this.no(r); return this.save(); } if (d.posts?.length && d.posts[0].by !== r.j.data.id) d.posts = [];
      if (r.j.data.username.toLowerCase() !== ACCOUNT.toLowerCase()) { d.state = 'other'; d.wait = t + 3600; return this.save(); }
      d.me = { id: r.j.data.id, handle: r.j.data.username }; d.state = 'ok'; if (r.access && !/write/.test(r.access)) { d.state = 'readonly'; d.wait = t + 3600; delete d.me; return this.save(); }
    }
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
      let r; try { r = await this.call('POST', 'tweets', { text }); } catch (e) { console.warn('X: ' + e.message); d.state = 'down'; d.wait = t + 600; break; }
      if (r.status === 201 || r.status === 200) { sent++; d.state = 'ok'; d.wait = 0; d.posts = [{ id: r.j.data?.id, by: d.me.id, at: Math.round(t), sys, text }, ...(d.posts || [])].slice(0, 6); } else { d.n--; this.no(r); if (d.wait > t) break; }
    }
    d.at = Math.round(t); return this.save();
  }
  // What the site shows. missing: the names of the secrets that aren't there yet, never what is in the others
  async see() {
    if (this.missing.length) return { on: false, state: this.missing.length === KEYS.length ? 'off' : 'missing', missing: this.missing }; const d = await this.load();
    return { on: !!d.me, state: d.state || 'starting', handle: d.me?.handle, checked: d.at, today: d.day === day(this.now()) ? d.n : 0, most: MOST, posts: (d.posts || []).map(({ id, at, sys, text }) => ({ id, at, sys, text })) };
  }
}
