// Rider reports: what can be reported and the rules for keeping it. The page, the relay on Cloudflare and server.mjs share this file.
// Everything is picked from lists. No free text is taken, so nobody can post abuse, names or adverts.
import { LINES } from './trains.js';
import { TRAINS, serviceDay } from './monorail.js';

// where: s station, t train. mins: how long a report lasts unless others confirm it. urgent: someone may be in danger.
export const KINDS = {
  delay: { name: 'Delay', said: 'a delay', where: 'st', mins: 30 },
  crowd: { name: 'Very crowded', said: 'big crowds', where: 'st', mins: 25 },
  police: { name: 'Police activity', said: 'police activity', where: 'st', mins: 45 },
  medical: { name: 'Someone needs help', said: 'someone who needs help', where: 'st', mins: 30, urgent: true },
  smoke: { name: 'Smoke or fire', said: 'smoke or fire', where: 'st', mins: 40, urgent: true },
  tracks: { name: 'Something on the tracks', said: 'something on the tracks', where: 's', mins: 30, urgent: true },
  unsafe: { name: 'Feels unsafe', said: 'something that feels unsafe', where: 'st', mins: 30, urgent: true },
  lift: { name: 'Elevator or escalator out', said: 'an elevator or escalator that is out', where: 's', mins: 240 },
  closed: { name: 'Entrance closed', said: 'a closed entrance', where: 's', mins: 240 },
  mess: { name: 'Spill, leak or mess', said: 'a spill, leak or mess', where: 'st', mins: 90 },
  temp: { name: 'Too hot or cold', said: 'a car that is too hot or cold', where: 't', mins: 60 },
  music: { name: 'Live music', said: 'live music', where: 'st', mins: 45 },
};
const PATHS = ['NWK', 'HAR', 'JSQ', 'GRV', 'EXP', 'WTC', 'NEW', 'HOB', 'CHR', '09S', '14S', '23S', '33S'];
const station = s => typeof s === 'string' && (PATHS.includes(s) || /^([smwj]\d{1,3}|b\d{1,4})$/.test(s));
export const MOST = 300, SAME = 240; // reports kept at once, and how far apart, in seconds, two sightings of one train can be
export const sameTrain = (a, b) => a.l === b.l && a.d === b.d && Math.abs(a.v - b.v) < SAME;

// Checks what was sent and returns only the parts that are understood, or null
export function clean(x, t) {
  if (!x || typeof x !== 'object' || !Object.hasOwn(KINDS, x.kind)) return null; const { where } = KINDS[x.kind];
  if (x.s !== undefined) return station(x.s) && where.includes('s') ? { kind: x.kind, s: x.s } : null;
  const r = x.t; if (!r || typeof r !== 'object' || !where.includes('t') || !Object.hasOwn(LINES, r.l) || !['NY', 'NJ'].includes(r.d) || !station(r.e) || !station(r.x)) return null;
  if (!Number.isFinite(r.v) || r.v < t - 6 * 3600 || r.v > t + 3600) return null; // when it set off
  return { kind: x.kind, t: { l: r.l, d: r.d, v: Math.round(r.v), e: r.e, x: r.x } }; // line, direction, start, last stop, and the stop it was near
}

// The list of reports. who is { net, dev }: scrambled names for a connection and a device, never the address itself.
export class Board {
  constructor(list = [], log = {}) { this.list = list; this.log = log; // log: the monorails people saw, { date: { color: who } }, kept for eight days
    this.recent = []; this.next = 0; }
  tidy(t) { this.list = this.list.filter(r => r.until > t); this.recent = this.recent.filter(x => x.at > t - 600); }
  busy(who, t, most) { this.recent.push({ net: who.net, dev: who.dev, at: t }); return this.recent.filter(x => x.dev === who.dev).length > most || this.recent.filter(x => x.net === who.net).length > most * 6; } // many people can share one station's Wi-Fi
  see(t) { this.tidy(t); this.sweep(t); return this.list.map(({ by, no, ...r }) => ({ ...r, n: by.length, ok: new Set(by.map(b => b[0])).size > 1 })); }
  add(x, who, t) {
    this.tidy(t); const c = clean(x, t); if (!c) return { status: 400 }; if (this.busy(who, t, 8)) return { status: 429 };
    const old = this.list.find(r => r.kind === c.kind && (c.s ? r.s === c.s : r.t && sameTrain(r.t, c.t))); if (old) { if (c.t) old.t.x = c.t.x; return this.back(old, who, t); }
    if (this.list.length >= MOST) return { status: 503 };
    const r = { id: t.toString(36).replace('.', '') + (this.next++ % 1296).toString(36), ...c, at: Math.round(t), last: Math.round(t), until: Math.round(t) + KINDS[c.kind].mins * 60, by: [[who.net, who.dev]], no: [] }; this.list.push(r); return { status: 200, id: r.id, changed: true };
  }
  back(r, who, t) { // someone else sees it too: it lasts longer, up to four times its usual length
    const len = KINDS[r.kind].mins * 60; r.no = r.no.filter(b => b[1] !== who.dev); if (!r.by.some(b => b[1] === who.dev) && r.by.length < 40) r.by.push([who.net, who.dev]);
    r.last = Math.round(t); r.until = Math.min(r.at + len * 4, Math.max(r.until, Math.round(t) + len)); return { status: 200, id: r.id, changed: true };
  }
  vote(id, yes, who, t) {
    this.tidy(t); if (this.busy(who, t, 30)) return { status: 429 }; const r = this.list.find(r => r.id === id); if (!r) return { status: 404 }; if (yes) return this.back(r, who, t);
    if (r.by.length === 1 && r.by[0][1] === who.dev) { this.list = this.list.filter(o => o !== r); return { status: 200, changed: true }; } // taking back your own
    if (r.no.some(b => b[1] === who.dev)) return { status: 200, id }; r.by = r.by.filter(b => b[1] !== who.dev); r.no.push([who.net, who.dev]);
    if (r.no.length > 1 && r.no.length >= r.by.length && new Set(r.no.map(b => b[0])).size > 1) this.list = this.list.filter(o => o !== r); else r.until = Math.min(r.until, Math.round(t) + 600); // two people from different places, or it fades in ten minutes
    return { status: 200, id, changed: true };
  }
  spot(color, yes, who, t) { // which monorails were out: one tap for each color a day
    if (!TRAINS.some(x => x[0] === color)) return { status: 400 }; if (this.busy(who, t, 30)) return { status: 429 }; this.sweep(t); const date = serviceDay(t);
    const day = (this.log[date] ||= {}), by = (day[color] || []).filter(b => b[1] !== who.dev); if (yes && by.length < 60) by.push([who.net, who.dev]); if (by.length) day[color] = by; else delete day[color]; return { status: 200, changed: true, spotted: true };
  }
  sweep(t) { // once a day is over only its numbers are kept, not who, and after eight days nothing. Says if anything changed
    const date = serviceDay(t), old = serviceDay(t - 8 * 864e2); let did = false;
    for (const d in this.log) if (d < old) { delete this.log[d]; did = true; } else if (d < date) for (const c in this.log[d]) if (this.log[d][c].some(b => b)) { this.log[d][c] = this.log[d][c].map(() => 0); did = true; }
    return did;
  }
  spotted() { return Object.fromEntries(Object.entries(this.log).map(([d, c]) => [d, Object.fromEntries(Object.entries(c).map(([k, by]) => [k, by.length]))])); }
  // one request, wherever it came from: POST { mono, yes } logs a monorail, POST { kind, s | t } adds a report, POST { id, yes } votes
  post(x, who, t) { return typeof x?.mono === 'string' ? this.spot(x.mono, x.yes === true, who, t) : typeof x?.id === 'string' ? this.vote(x.id, x.yes === true, who, t) : this.add(x, who, t); }
}
// A connection's address, shortened to what one home or phone shares
export const network = ip => ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip;
export async function scramble(salt, s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + '|' + s)); return [...new Uint8Array(b)].slice(0, 6).map(v => v.toString(16).padStart(2, '0')).join(''); }
export const device = s => /^[0-9a-f]{16}$/.test(s || '') ? s : '';
