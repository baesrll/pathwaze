// Hudson's nightly recap: the day's longest trouble, NJ Transit's latest train, the busiest lines, and at Disney the ride that was down longest and the made-up
// monorail breakdowns. The relay keeps a diary of the day (DayLog): every three minutes it looks at the railroads' official alerts and at NJ Transit's own lateness.
// A day runs from 4 am to 4 am. Riders' reports aren't in it, because nobody checks them.
import { details } from './why.js';
import { reading } from './alerts.js';

const ny = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }), partsOf = t => Object.fromEntries(ny.formatToParts(t * 1000).map(p => [p.type, p.value]));
export const dateOf = t => { const p = partsOf(t - 4 * 3600); return p.year + p.month + p.day; }; // which day a moment belongs to
export const hourOf = t => { const p = partsOf(t - 4 * 3600); return +p.hour + 4 + p.minute / 60; }; // 4 to 28
const GAP = 700, MOST = 40, SOON = 20; // seconds that may lie between two looks at a feed, how much trouble is remembered a day, and the hour the recap comes out

// 2: suspended or severe, 1: delays, 0: not trouble (planned work, elevators, one late train, a line that doesn't run today)
export function trouble(sys, a) {
  const s = `${a.title} ${a.text}`; if (sys === 'SUB' || sys === 'MN') { if (/^planned|station notice|boarding/i.test(a.kind || '') || sys === 'MN' && /\d ?[ap]\.?m\.? train\b/i.test(s)) return 0; if (/schedule|no scheduled|extra service/i.test(a.kind || '') || /\bha(ve|s) resumed\b/i.test(a.title)) return 0; return /severe|suspended/i.test(a.kind) ? 2 : /^delays?$/i.test((a.kind || '').trim()) || sys === 'SUB' && /\bwith (severe |major |minor )?delays\b/i.test(a.title) ? 1 : 0; } // the subway files delays under what it does about them, too
  if (sys !== 'PATH' || /\b(elevator|escalator|planned|scheduled (work|maintenance)|track ?work|maintenance|construction|schedule|survey|fare|lost|parking|weekend)\b/i.test(s)) return 0;
  return /\bsuspen(d|sion)|no (train|path)? ?service\b/i.test(s) ? 2 : /\b(delay|late|single.?track|disabled|signal|switch|police|medical|bypass|skipp|problem|power)/i.test(s) ? 1 : 0;
}
const PATHS = { NWK_WTC: /NWK\W{0,5}WTC|WTC\W{0,5}NWK/i, JSQ_33: /JSQ\W{0,5}33|33\w*\W{0,5}JSQ/i, HOB_33: /HOB\W{0,5}33|33\w*\W{0,5}HOB/i, HOB_WTC: /HOB\W{0,5}WTC|WTC\W{0,5}HOB/i }, METRO = { MN_HUD: /hudson line\b/i, MN_HAR: /harlem line\b/i, MN_NH: /new haven line\b/i };
const linesIn = (sys, a) => (sys === 'SUB' ? [...(a.lines || [])].sort() : Object.entries(sys === 'MN' ? METRO : PATHS).filter(([, r]) => r.test(`${a.title} ${a.text} ${typeof a.lines === 'string' ? a.lines : ''}`)).map(([k]) => k));

export class DayLog {
  constructor(o) { this.d = o?.day ? o : { day: null, last: null }; } // d is all it knows: the server may forget everything else between two looks
  // feeds: { PATH, SUB, MN: alerts, or null when that feed didn't answer; NJT: its trains' rows, or null }
  note(feeds, t) {
    const date = dateOf(t); if (this.d.day?.date !== date) { if (this.d.day?.seen > 0) this.d.last = this.close(this.d.day); this.d.day = { date, from: t, to: t, seen: 0, at: {}, l: {}, late: null }; this.d.was = {}; }
    const D = this.d.day; D.to = t; D.seen++;
    for (const sys of ['PATH', 'SUB', 'MN']) {
      if (!feeds[sys]) continue; const since = t - (D.at[sys] ?? t), step = since > 0 && since < GAP ? since : 0; D.at[sys] = t; const done = new Set();
      for (const a of feeds[sys]) {
        const w = trouble(sys, a); if (!w) continue; const lines = linesIn(sys, a), d = details(a), k = [sys, lines.join(), d.why || ''].join('|'); if (done.has(k)) continue; done.add(k);
        const x = D.l[k] ||= { sys, lines, w, a: t, b: 0, secs: 0, times: 0, text: '' }; if (x.b && t - x.b <= since + 1) x.secs += step; else x.times++; x.b = t; x.w = Math.max(x.w, w); x.text = reading(a, 160); if (d.why) { x.why = d.why; x.says = d.says; } if (d.mins) x.mins = Math.max(x.mins || 0, d.mins[1]); // the railroads reword the same trouble, so it goes by lines and reason
      }
    }
    const keys = Object.keys(D.l); if (keys.length > MOST) for (const k of keys.sort((p, q) => score(D.l[q]) - score(D.l[p])).slice(MOST)) if (D.l[k].b < t) delete D.l[k];
    if (feeds.NJT) { // a train counts once two looks in a row agree about how late it is
      const now = {}, was = this.d.was || {}; for (const r of feeds.NJT) { if (!(r.late > 0) || r.late > 14400 || r.at && t - r.at > 900) continue; now[r.no] = r.late; const b = was[r.no]; if (b !== undefined && Math.abs(b - r.late) < 900 && Math.min(b, r.late) > (D.late?.secs || 599)) D.late = { no: r.no, secs: Math.min(b, r.late), at: t, next: r.next || '' }; }
      this.d.was = now;
    }
    return this;
  }
  close(D) { return { date: D.date, from: Math.round(D.from), to: Math.round(D.to), list: Object.values(D.l).filter(x => x.secs > 400).sort((p, q) => score(q) - score(p)).filter((x, i, l) => l.slice(0, i).filter(o => o.sys === x.sys).length < 3).map(({ sys, lines, w, a, b, secs, text, why, says, mins }) => ({ sys, lines, w, a: Math.round(a), b: Math.round(b), secs: Math.round(secs), text, ...(why && { why, says }), ...(mins && { mins }) })), late: D.late }; }
  see(t) { const D = this.d.day, day = D && D.seen > 1 ? this.close(D) : null, now = dateOf(t); return { day: day?.date === now ? day : null, last: day && day.date !== now ? day : this.d.last }; }
}
const score = x => x.secs * (x.w > 1 ? 1.7 : 1); // a line that is shut counts for more than one that is slow

// Checks what the relay sent
export function readRecap(j) {
  const ok = d => (d && /^\d{8}$/.test(d.date) && Array.isArray(d.list) ? { ...d, list: d.list.filter(x => x && ['PATH', 'SUB', 'MN'].includes(x.sys) && Array.isArray(x.lines) && x.secs > 0) } : null), rides = r => (r && /^\d{8}$/.test(r.date) && Array.isArray(r.list) ? { date: r.date, list: r.list.filter(x => /^[\w-]+$/.test(x.s) && x.secs > 0) } : null);
  return j && typeof j === 'object' ? { day: ok(j.day), last: ok(j.last), rides: rides(j.rides?.day), was: rides(j.rides?.last) } : null;
}
// Which recap there is now: tonight's from 8 pm, else the last whole day's, else today so far
export function pick(r, t) {
  if (!r) return null; const late = hourOf(t) >= SOON, near = x => (x && [dateOf(t), dateOf(t - 86400)].includes(x.date) ? x : null), d = late && near(r.day) || near(r.last) || near(r.day); if (!d) return null; const today = d.date === dateOf(t);
  return { ...d, today, late8: late, name: today ? (late ? 'Tonight’s recap' : 'Today so far') : 'Yesterday’s recap', when: today ? 'today' : 'yesterday', part: hourOf(d.from) > 6.5, rides: [r.rides, r.was].find(x => x?.date === d.date)?.list || [] };
}
export const lasted = s => { const m = Math.round(s / 60); return m < 60 ? `${Math.max(5, Math.round(m / 5) * 5)} min` : `${Math.floor(Math.round(m / 15) / 4)} hr${Math.round(m / 15) % 4 ? ` ${Math.round(m / 15) % 4 * 15} min` : ''}`; };

/* ---------- what Hudson says ---------- */
const near = (l, m) => l.reduce((a, b) => (Math.abs(b - m) < Math.abs(a - m) ? b : a)), FOR = [15, 30, 45, 60, 90, 120, 180, 240, 300, 360, 480, 600], LATE = [10, 15, 20, 25, 30, 40, 45, 50, 60, 75, 90, 120, 150, 180], MANY = [50, 100, 150, 200, 250, 300, 350, 400, 450, 500, 550, 600, 700];
const pieces = (...l) => { const text = l.map(x => x[1]).join(' '); return l.map(([k], i) => [k, null, { gap: i === l.length - 1 ? .5 : 0, text }]); };
// o: { recap: from pick(), busy: [[line, trains], …] with the busiest first, mono: breakdowns, tomorrow: clips about the weather }. Gives scenes: { kind, words, … }
export function scenes(o, said) {
  const r = o.recap, S = k => said[k] && [k, said[k][0]], out = [{ kind: 'open', words: [[!r.today ? 'rc-hi2' : r.late8 ? 'rc-hi' : 'rc-hi3'], ...(r.part ? [['rc-part']] : [])] }], x = r.list[0];
  if (x) {
    const l = x.lines.length === 1 && S('rcl-' + x.lines[0]), words = l ? pieces(S(x.w > 1 ? 'rc-shut' : 'rc-slow'), l) : [[x.sys === 'PATH' ? 'rc-on-path' : x.sys === 'MN' ? 'rc-on-mn' : 'rc-on-sub']]; if (x.why && said['rc-why-' + x.why]) words.push(['rc-why-' + x.why]); words.push(['rc-for-' + near(FOR, x.secs / 60)]); out.push({ kind: 'delay', x, words });
  } else if (r.to - r.from > 3600) out.push({ kind: 'calm', words: [['rc-calm']] });
  if (r.late) out.push({ kind: 'late', words: [['rc-late'], ['rc-min-' + near(LATE, r.late.secs / 60)]] });
  const b = o.busy[0]; if (b && S('rcl-' + b[0])) { const n = MANY.filter(m => m < b[1]).at(-1); out.push({ kind: 'busy', words: [...pieces(S('rc-busy'), S('rcl-' + b[0])), ...(n ? [['rc-more-' + n]] : [])] }); }
  const q = r.rides.find(q => S('rcr-' + q.s)); if (q) out.push({ kind: 'ride', q, words: [...pieces(S('rc-ride'), S('rcr-' + q.s)), ['rc-for-' + near(FOR, q.secs / 60)]] });
  if (o.mono?.length) out.push({ kind: 'mono', words: [['rc-mono-' + Math.min(6, o.mono.length)]] }); if (o.tomorrow?.length) out.push({ kind: 'weather', words: [['rc-tomorrow'], ...o.tomorrow] });
  out.push({ kind: 'end', words: [[r.late8 ? 'rc-bye' : 'rc-bye2']] }); for (const s of out) s.words = s.words.filter(w => said[w[0]]); return out.filter(s => s.words.length);
}

/* ---------- the Disney recap: the four parks' day ---------- */
const KEYS = ['M', 'E', 'H', 'A'], num = v => Number.isFinite(v), ride = x => x && /^[\w-]+$/.test(x.s) && typeof x.name === 'string';
export function readParks(j) { // checks what the relay sent: { day, last }, each { date, parks }
  const one = d => { if (!d || !/^\d{8}$/.test(d.date) || typeof d.parks !== 'object' || !d.parks) return null; const parks = {}; for (const k of KEYS) { const p = d.parks[k]; if (p && num(p.at) && num(p.from)) parks[k] = { from: p.from, at: p.at, topped: +p.topped || p.from, n: +p.n || 0, crowd: (p.crowd || []).filter(c => Array.isArray(c) && num(c[0]) && num(c[1])), tops: (p.tops || []).filter(x => ride(x) && x.wait > 0), stops: (p.stops || []).filter(x => ride(x) && x.secs > 0) }; } return Object.keys(parks).length ? { date: d.date, parks } : null; };
  return j && typeof j === 'object' ? { day: one(j.day), last: one(j.last) } : null;
}
export const typical = p => (p.crowd.length > 2 ? p.crowd.reduce((n, c) => n + c[1], 0) / p.crowd.length / 100 : null); // how crowded a park was all day, next to its average: 1 is a usual day
// The day in short: the most crowded park, the longest line, how many rides stopped and the one that was down longest
export function sumUp(d) {
  const l = Object.entries(d.parks), full = l.map(([k, p]) => ({ k, r: typical(p) })).filter(x => x.r !== null).sort((a, b) => b.r - a.r)[0] || null, all = f => l.flatMap(([k, p]) => p[f].map(x => ({ ...x, k })));
  return { full, line: all('tops').sort((a, b) => b.wait - a.wait)[0] || null, stops: l.reduce((n, [, p]) => n + p.n, 0), down: all('stops').sort((a, b) => b.secs - a.secs)[0] || null };
}
const GOT = [15, 20, 30, 40, 45, 50, 60, 70, 75, 80, 90, 100, 105, 120, 135, 150, 165, 180, 210, 240];
// o: { day: { date, parks }, when: 'now', 'day' (it is over) or 'was' (yesterday), late, mono, tomorrow }. Gives scenes like the ones above
export function parkScenes(o, said) {
  const s = sumUp(o.day), S = k => said[k] && [k, said[k][0]], out = [{ kind: 'open', words: [['rc-dis'], ['rc-dis-' + o.when]] }];
  if (s.full) out.push({ kind: 'crowd', q: { k: s.full.k }, r: s.full.r, words: [['rc-full-' + s.full.k]] });
  if (s.line) { const l = S('rcr-' + s.line.s), n = GOT.filter(m => m <= s.line.wait).at(-1); if (l && n) out.push({ kind: 'line', q: s.line, words: [...pieces(S('rc-line'), l), ['rc-got-' + n]] }); }
  const q = s.down && said['rcr-' + s.down.s] ? s.down : null; if (q || o.when !== 'now') { const n = s.stops, c = n > 10 ? 'rc-stop-m' + [10, 15, 20, 25, 30].filter(m => m < n).at(-1) : 'rc-stop-' + n; if (n || o.when !== 'now') out.push({ kind: 'ride', q, n, words: [[c], ...(q && q.secs > 900 ? [...pieces(S('rc-ride'), S('rcr-' + q.s)), ['rc-for-' + near(FOR, q.secs / 60)]] : [])] }); }
  if (o.mono?.length) out.push({ kind: 'mono', words: [['rc-mono-' + Math.min(6, o.mono.length)]] }); if (o.tomorrow?.length) out.push({ kind: 'weather', words: [['rc-tomorrow'], ...o.tomorrow] });
  out.push({ kind: 'end', words: [[o.late ? 'rc-bye' : 'rc-bye2']] }); for (const x of out) x.words = x.words.filter(w => said[w[0]]); return out.filter(x => x.words.length);
}
// Which day to tell about: today once the parks have been open a while, else yesterday
export function pickParks(r, t) {
  if (!r) return null; const near = x => (x && [dateOf(t), dateOf(t - 86400)].includes(x.date) ? x : null), has = x => near(x) && Object.values(x.parks).some(p => p.tops.length); const d = has(r.day) ? r.day : has(r.last) ? r.last : null; if (!d) return null;
  const today = d.date === dateOf(t), late = hourOf(t) >= SOON; return { d, today, late, when: !today ? 'was' : late ? 'day' : 'now' };
}
