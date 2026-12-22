// NJ Transit's live train feed needs a login and allows only 10 sign-ins a day, so one copy of this
// signs in, keeps the token, and shares each answer with everyone watching. The login never leaves the server.
// Used by worker.js (inside a Durable Object) and server.mjs.
const API = 'https://raildata.njtransit.com/api/TrainData/';
const ASK = { trains: { call: 'getVehicleData', every: 12e3 }, alerts: { call: 'getStationMSG', every: 60e3, form: { station: '', line: '' } } };
const MINTS = 8; // sign-ins a day, kept under NJ Transit's limit

const nyFmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
const nyParts = ms => Object.fromEntries(nyFmt.formatToParts(ms).map(p => [p.type, +p.value]));
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
// "22-Dec-2026 03:04:05 PM", New Jersey time -> epoch seconds
export function stamp(s) {
  const m = /^\s*(\d{1,2})-([a-z]{3})-(\d{4})\s+(\d{1,2}):(\d\d):(\d\d)\s*([ap])m/i.exec(s || ''); if (!m) return null;
  const want = Date.UTC(+m[3], MONTHS.indexOf(m[2].toLowerCase()), +m[1], +m[4] % 12 + (/p/i.test(m[7]) ? 12 : 0), +m[5], +m[6]);
  let t = want; for (let i = 0; i < 2; i++) { const p = nyParts(t); t += want - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second); }
  return Number.isFinite(t) ? t / 1000 : null;
}
const num = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
const shape = {
  trains: rows => rows.map(r => ({ no: String(r.ID ?? '').trim(), lat: num(r.LATITUDE), lon: num(r.LONGITUDE), late: num(r.SEC_LATE), next: String(r.NEXT_STOP ?? '').trim(), at: stamp(r.LAST_MODIFIED), out: stamp(r.SCHED_DEP_TIME) })).filter(r => r.no),
  alerts: rows => rows.map(r => ({ text: String(r.MSG_TEXT ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(), lines: String(r.MSG_LINE_SCOPE ?? '').replace(/^\W+/, ''), stations: String(r.MSG_STATION_SCOPE ?? '').replace(/^\W+/, ''), at: stamp(r.MSG_PUBDATE) })).filter(r => r.text),
};

export class NjtRelay {
  // store: { get(key), put(key, value) }, both async, so a token survives a restart
  constructor(env, store, http = (...a) => fetch(...a), now = Date.now) { Object.assign(this, { env, store, http, now, kept: {}, busy: {} }); }
  async post(call, form) {
    const body = new FormData(); for (const k in form) body.append(k, form[k]);
    const r = await this.http(API + call, { method: 'POST', body, headers: { accept: 'application/json, text/plain' }, signal: AbortSignal.timeout(9000) });
    const text = await r.text(); let j; try { j = JSON.parse(text); } catch { throw new Error(`${call} answered ${r.status}`); }
    if (typeof j === 'string') try { j = JSON.parse(j); } catch {}
    return j;
  }
  token(stale) { return this.minting ||= this.mint(stale).finally(() => (this.minting = null)); }
  async mint(stale) {
    const { NJT_USERNAME: username, NJT_PASSWORD: password } = this.env, s = (await this.store.get('login')) || {}, t = this.now();
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(username + '\n' + password)), who = [...new Uint8Array(hash)].slice(0, 6).join('.');
    const same = s.who === who, p = nyParts(t), day = `${p.year}-${p.month}-${p.day}`;
    if (same && s.token && s.token !== stale) return s.token;
    if (same && s.wait > t) throw new Error('waiting before signing in again');
    const used = same && s.day === day ? s.used : 0; if (used >= MINTS) throw new Error('sign-in limit reached for today');
    const next = { who, day, used: used + 1, wait: t + 10 * 60e3 }; await this.store.put('login', next); // counted before asking, so a crash can't overspend
    const j = await this.post('getToken', { username, password });
    if (!j?.UserToken || !/true/i.test(j.Authenticated)) throw new Error('NJ Transit did not accept the login');
    await this.store.put('login', { ...next, token: j.UserToken }); return j.UserToken;
  }
  async ask(kind) {
    const { call, form } = ASK[kind]; let tok = await this.token();
    for (let go = 0; ; go++) {
      const j = await this.post(call, { token: tok, ...form });
      if (Array.isArray(j)) return shape[kind](j);
      if (go || (j && !/token/i.test(j.errorMessage || ''))) throw new Error(`${call}: ${j?.errorMessage || 'unexpected answer'}`);
      tok = await this.token(tok); // refused: sign in again, once
    }
  }
  // -> { status, body }
  async get(kind) {
    if (!Object.hasOwn(ASK, kind)) return { status: 404, body: { error: 'Not found' } };
    if (!this.env.NJT_USERNAME || !this.env.NJT_PASSWORD) return { status: 200, body: { login: false } };
    const k = this.kept[kind] ||= { at: 0, tried: 0 }, t = this.now();
    if (t - k.tried >= ASK[kind].every && !this.busy[kind]) {
      k.tried = t;
      this.busy[kind] = this.ask(kind).then(rows => { k.rows = rows; k.at = this.now(); }, e => console.log('NJ Transit feed:', e.message)).finally(() => (this.busy[kind] = null));
    }
    if (this.busy[kind]) await this.busy[kind];
    return k.rows && this.now() - k.at < 90e3 + ASK[kind].every ? { status: 200, body: { login: true, at: Math.round(k.at / 1000), rows: k.rows } } : { status: 502, body: { login: true, error: 'Feed unavailable' } };
  }
}
