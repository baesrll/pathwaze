// New York's yellow taxis, between places everyone knows. Nobody shares where taxis are, so these are examples, always estimated: tools/taxis.py worked
// out the quickest way over real one-way streets, and more of them are out at busy hours, as in life.
import { dayStart, nyParts, ymd } from './mnr.js';

const OUT = 170, SLOT = 7.6, FIRST = 7; // how many are out at the busiest hour, and the metres each needs at the curb
const BUSY = [.5, .36, .26, .2, .18, .22, .36, .6, .78, .8, .76, .78, .82, .84, .86, .86, .84, .92, 1, 1, .96, .92, .84, .68], SLOW = [1, .95, .9, .9, .9, .95, 1.1, 1.35, 1.5, 1.5, 1.5, 1.55, 1.6, 1.6, 1.6, 1.65, 1.65, 1.65, 1.55, 1.4, 1.25, 1.2, 1.15, 1.05]; // by the hour: how many are out, and how much longer a ride takes than on empty streets
const mix = (a, b) => { let h = (a * 374761393 + b * 668265263) >>> 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const ease = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
// how far right of the middle of the street a taxi drives, in metres: in one of two lanes, and at the curb where a ride starts and ends
export const across = (id, s, at) => { let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; const curb = 1 - ease(Math.min(Math.abs(s - at[0]), Math.abs(at[1] - s)) / 26); return (h % 3 ? 1.5 : 4) * (1 - curb) + 5.6 * curb; };

export function taxis(net) {
  const stations = {}, keys = net.stations.map((s, i) => { stations['c' + i] = { ...s, sys: 'TAXI', z: 0, n: s.w, lines: [] }; return 'c' + i; });
  const paths = net.patterns.map((p, i) => {
    const seq = p.k.map(k => 'c' + k); for (const k of seq) if (!stations[k].lines.includes('TX_' + p.l)) stations[k].lines.push('TX_' + p.l);
    return { path: `C${i}:${p.w}`, line: 'TX_' + p.l, shape: p.s, seq, at: [FIRST + p.b[0] * SLOT, p.m - FIRST - p.b[1] * SLOT], secs: p.t, miles: p.m / 1609, w: p.n };
  });
  const seqs = Object.fromEntries(paths.map(p => [p.path, p.seq])), info = Object.fromEntries(paths.map(p => [p.path, p])), all = paths.reduce((n, p) => n + p.w * p.secs * 1.6, 0);
  const cache = new Map();
  function day(utcDay) { // every ride of one day
    const date = ymd(new Date(utcDay)); if (cache.has(date)) return cache.get(date); const t0 = dayStart(utcDay), out = [], n0 = +date;
    paths.forEach((p, i) => { const gap = all / (OUT * p.w); for (let k = 0, v = mix(i, n0) * gap; v < 86400; k++, v += gap) {
      const h = Math.floor(v / 3600); if (mix(i * 977 + k, n0) > BUSY[h]) continue; const s = Math.round(v + (mix(k, i) - .5) * gap * .5) + t0, arr = [s, s + Math.round(p.secs * SLOW[h] + 15)];
      out.push({ id: `c${i}-${date}-${k}`, sys: 'TAXI', path: p.path, line: p.line, v: s, arr, dep: arr, live: false, late: 0, car: 'TAXI', eng: null, cars: 1, no: '' });
    } }); out.sort((a, b) => a.v - b.v); if (cache.size > 3) cache.clear(); cache.set(date, out); return out;
  }
  // What the meter would show at about the end of a ride that starts at v: the city's published rates, before bridge tolls and a tip. start: as it sets off
  function quote(p, v, secs) {
    const [a, b] = p.seq.map(k => stations[k]), ny = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', weekday: 'short', hour: 'numeric' }).formatToParts(v * 1000), h = +ny.find(x => x.type === 'hour').value, rush = ny.find(x => x.type === 'weekday').value[0] !== 'S' && h >= 16 && h < 20; secs ??= p.secs * SLOW[h];
    const has = r => r.test(a.name) || r.test(b.name), flat = has(/JFK/), south = [a, b].some(s => s.area === 'M' || s.area === 'D'), fees = 1.5 + 2.5 + (south ? .75 : 0) + (a.area === 'A' ? 1.75 : 0) + (has(/LaGuardia/) ? 5 : 0), start = 3 + fees + (rush ? 2.5 : h >= 20 || h < 6 ? 1 : 0);
    return { flat, miles: p.miles, mins: Math.max(1, Math.round(secs / 60)), start, sum: flat ? 70 + (rush ? 5 : 0) + fees : start + .7 * Math.round(Math.max(p.miles * 5, secs / 60)) };
  }
  return {
    stations, keys, seqs, info, spots: {}, shapes: net.shapes.map(p => ({ t: 0, p })), draw: net.draw.map(p => ({ l: 'TX_ALL', t: 0, p })),
    solo: line => [...new Set(paths.filter(p => p.line === line).map(p => p.shape))].map(i => ({ l: line, t: 0, p: net.shapes[i] })),
    between(t0, t1) { const out = [], p = nyParts(t0); for (let u = Date.UTC(p.year, p.month - 1, p.day) - 864e5; u / 1000 < t1 + 864e2; u += 864e5) for (const tr of day(u)) if (tr.v < t1 && tr.arr[1] + 60 > t0) out.push(tr); return out; },
    quote, fare: tr => quote(info[tr.path], tr.v, tr.arr[1] - tr.v),
  };
}
