// NJ Transit's live feeds need a login and allow only a handful of sign-ins a day. So one copy of this signs in, keeps the
// token, and shares each answer with everyone watching. The login never leaves the server. Used by worker.js and server.mjs.
const RAIL = 'https://raildata.njtransit.com/api/', BUS = 'https://pcsdata.njtransit.com/api/';
// Each account door has its own token. mints: sign-ins a day, kept under NJ Transit's limits
// trial: NJ Transit's test server, asked once after a refusal, because new accounts are often opened there first
const DOORS = { rail: { sign: RAIL + 'TrainData/getToken', mints: 8, trial: 'https://testraildata.njtransit.com/api/TrainData/getToken' }, bus2: { sign: BUS + 'GTFSG2/authenticateUser', mints: 4 } };
export const ASK = {
  trains: { door: 'rail', url: RAIL + 'TrainData/getVehicleData', every: 12e3 },
  alerts: { door: 'rail', url: RAIL + 'TrainData/getStationMSG', every: 60e3, form: { station: '', line: '' } },
  buses: { door: 'bus2', url: BUS + 'GTFSG2/getVehiclePositions', every: 20e3, raw: true }, // GTFS-realtime
  'bus-times': { door: 'bus2', url: BUS + 'GTFSG2/getTripUpdates', every: 40e3, raw: true },
};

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
// NJ Transit's own words about what went wrong, kept short and without anything that looks like a token
const words = j => String(j?.errorMessage ?? (typeof j === 'string' ? j : '')).replace(/\b\w{20,}\b/g, '…').replace(/[^\w .,'…-]/g, ' ').trim().slice(0, 120);
const num = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
const shape = {
  trains: rows => rows.map(r => ({ no: String(r.ID ?? '').trim(), lat: num(r.LATITUDE), lon: num(r.LONGITUDE), late: num(r.SEC_LATE), next: String(r.NEXT_STOP ?? '').trim(), at: stamp(r.LAST_MODIFIED), out: stamp(r.SCHED_DEP_TIME) })).filter(r => r.no),
  alerts: rows => rows.map(r => ({ text: String(r.MSG_TEXT ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(), lines: String(r.MSG_LINE_SCOPE ?? '').replace(/^\W+/, ''), stations: String(r.MSG_STATION_SCOPE ?? '').replace(/^\W+/, ''), at: stamp(r.MSG_PUBDATE) })).filter(r => r.text),
};
class Fault extends Error { constructor(why, message, note) { super(message); this.why = why; this.note = note; } } // why: what visitors may be told

export class NjtRelay {
  // store: { get(key), put(key, value) }, both async, so a token survives a restart
  constructor(env, store, http = (...a) => fetch(...a), now = Date.now) { Object.assign(this, { env, store, http, now, kept: {}, busy: {}, minting: {} }); }
  async post(url, form, raw) {
    const body = new FormData(); for (const k in form) body.append(k, form[k]);
    const r = await this.http(url, { method: 'POST', body, headers: { accept: raw ? '*/*' : 'application/json, text/plain' }, signal: AbortSignal.timeout(12000) });
    const bytes = new Uint8Array(await r.arrayBuffer()); if (raw && r.ok && bytes.length > 2 && bytes[0] === 10) return bytes; // a protocol buffer
    let j; try { j = JSON.parse(new TextDecoder().decode(bytes)); } catch { throw new Fault('down', `answered ${r.status}, ${bytes.length} bytes`, `status ${r.status}, ${bytes.length} bytes`); }
    if (typeof j === 'string') try { j = JSON.parse(j); } catch {}
    return j;
  }
  token(door, stale) { return this.minting[door] ||= this.mint(door, stale).finally(() => (this.minting[door] = null)); }
  async mint(door, stale) {
    const [username, password] = [this.env.NJT_USERNAME, this.env.NJT_PASSWORD].map(v => v.trim()), key = 'sign:' + door, s = (await this.store.get(key)) || {}, t = this.now();
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(username + '\n' + password)), who = [...new Uint8Array(hash)].slice(0, 6).join('.');
    const same = s.who === who, p = nyParts(t), day = `${p.year}-${p.month}-${p.day}`;
    if (same && s.token && s.token !== stale) return s.token;
    if (same && s.wait > t) throw new Fault(s.why || 'wait', 'waiting before signing in again');
    const used = same && s.day === day ? s.used : 0; if (used >= DOORS[door].mints) throw new Fault('limit', 'sign-in limit reached for today');
    const next = { who, day, used: used + 1, wait: t + 10 * 60e3 }; await this.store.put(key, next); // counted before asking, so a crash can't overspend
    const j = await this.post(DOORS[door].sign, { username, password });
    const yes = j => !!j?.UserToken && /true/i.test(j.Authenticated);
    if (!yes(j)) {
      let why = /missing user/i.test(j?.errorMessage) ? 'no-account' : /password/i.test(j?.errorMessage) ? 'password' : 'refused';
      if (DOORS[door].trial) try { if (yes(await this.post(DOORS[door].trial, { username, password }))) why = 'test-only'; } catch {}
      await this.store.put(key, { ...next, wait: t + 60 * 60e3, why }); throw new Fault(why, 'the login was not accepted: ' + why, words(j));
    }
    await this.store.put(key, { ...next, token: j.UserToken }); return j.UserToken;
  }
  async ask(kind) {
    const { door, url, form, raw } = ASK[kind]; let tok = await this.token(door);
    for (let go = 0; ; go++) {
      const j = await this.post(url, { token: tok, ...form }, raw);
      if (raw ? j instanceof Uint8Array : Array.isArray(j)) return raw ? j : shape[kind](j);
      if (go || (j && !/token/i.test(j.errorMessage || ''))) throw new Fault('down', 'unexpected answer', words(j));
      tok = await this.token(door, tok); // refused: sign in again, once
    }
  }
  // -> { status, body }. body is bytes for the feeds passed on as they are
  async get(kind) {
    if (!Object.hasOwn(ASK, kind)) return { status: 404, body: { error: 'Not found' } };
    if (!this.env.NJT_USERNAME || !this.env.NJT_PASSWORD) return { status: 200, body: { login: false } };
    const k = this.kept[kind] ||= { at: 0, tried: 0 }, t = this.now(), { every, raw } = ASK[kind];
    if (t - k.tried >= every && !this.busy[kind]) {
      k.tried = t;
      this.busy[kind] = this.ask(kind).then(rows => { k.rows = rows; k.at = this.now(); k.why = k.note = null; }, e => { k.why = e.why || 'down'; k.note = e.note; console.log(`NJ Transit ${kind}: ${e.message}`); }).finally(() => (this.busy[kind] = null));
    }
    if (this.busy[kind]) await this.busy[kind];
    if (!k.rows || this.now() - k.at > 90e3 + every) return { status: 502, body: { login: true, error: k.why || 'down', ...(k.note ? { note: k.note } : {}) } };
    return { status: 200, body: raw ? k.rows : { login: true, at: Math.round(k.at / 1000), rows: k.rows } };
  }
}
