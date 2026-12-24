// Walt Disney World's Skyliner: gondolas between six hotels and parks, on three cables. Nobody publishes where its cabins are, so these go around at the
// speeds people report, a cabin about every ten seconds. The cables, towers and stations are real. The rest is an estimate, and the page says so.
import { dayStart, nyParts, ymd } from './mnr.js';
import { parkHours } from './monorail.js';

export const FAST = 4.9, EVERY = 10; // 11 miles an hour out on the cable, and seconds from one cabin to the next: a guess, since nobody says
const PICK = .8; // how quickly a cabin speeds up as it leaves a station, metres a second every second
// Eight colors, each with a picture of its own (cabinart.js). Which cabin has which is made up
export const COLORS = [['Red', '#d8322f'], ['Yellow', '#f6c21c'], ['Blue', '#2c3fb0'], ['Orange', '#f07f23'], ['Green', '#3f9e4d'], ['Purple', '#7b4bb0'], ['Light blue', '#53b7dc'], ['Pink', '#e0679b']];
const NAMES = { SK_H: 'SKH', SK_P: 'SKP', SK_E: 'SKE' };
// Shut for its yearly checkup, first and last day. From news reports
export const REST = [[20270124, 20270130]];
export const resting = date => REST.find(([a, b]) => +date >= a && +date <= b) || null;
// It opens an hour before the first of its two parks and runs an hour and a half after the last one shuts
export const skyHours = date => { const { E, H } = parkHours(date); return [Math.min(E[0], H[0]) - 1, Math.max(E[1], H[1]) + 1.5]; };

export function skyliner(net) {
  const stations = {}, keys = net.stations.map((s, i) => { stations['y' + i] = { ...s, sys: 'SKY', z: 0 }; return 'y' + i; });
  const shapes = [], paths = net.lines.flatMap(L => [['NY', L.out], ['NJ', L.back]].map(([d, q]) => {
    // seconds from the start to every half metre: slow through a station, faster as the station falls behind
    const len = q.at.at(-1), STEP = .5, n = Math.ceil(len / STEP), clock = [0], speed = s => { let v = FAST; for (const [a, b, slow] of q.slow) { const far = s < a ? a - s : s > b ? s - b : 0; v = Math.min(v, Math.sqrt(slow * slow + 2 * PICK * far)); } return v; };
    for (let i = 1; i <= n; i++) clock[i] = clock[i - 1] + Math.min(STEP, len - (i - 1) * STEP) / speed((i - .5) * STEP);
    const when = s => { const i = Math.min(n - 1, Math.floor(s / STEP)); return clock[i] + (clock[i + 1] - clock[i]) * Math.min(1, (s - i * STEP) / STEP); }, stops = q.slow.filter(x => x[2] < 1); // the platforms
    shapes.push({ p: q.p, e: q.e });
    return { path: `${NAMES[L.l]}:${d}`, line: L.l, shape: shapes.length - 1, seq: q.k.map(k => 'y' + k), at: q.at, secs: clock[n], arr: stops.map((x, i) => (i ? when(x[0]) : 0)), dep: stops.map(x => when(Math.min(len, x[1]))), len,
      where(t) { if (t <= 0) return 0; if (t >= clock[n]) return len; let a = 0, b = n; while (b - a > 1) { const m = (a + b) >> 1; clock[m] <= t ? a = m : b = m; } return Math.min(len, (a + (t - clock[a]) / (clock[b] - clock[a])) * STEP); } };
  }));
  const slows = Object.fromEntries(net.lines.flatMap(L => [[`${NAMES[L.l]}:NY`, L.out.slow], [`${NAMES[L.l]}:NJ`, L.back.slow]]));
  const info = Object.fromEntries(paths.map(p => [p.path, p])), seqs = Object.fromEntries(paths.map(p => [p.path, p.seq])), spots = {}, loops = {};
  for (const { l } of net.lines) {
    const [a, b] = ['NY', 'NJ'].map(d => info[`${NAMES[l]}:${d}`]), secs = a.secs + b.secs, n = Math.round(secs / EVERY);
    spots[l] = Object.fromEntries(a.seq.map((k, i) => [k, a.at[i] / a.len])); loops[l] = { a, b, secs, n, gap: secs / n }; // n cabins, evenly spread around the loop
  }
  const make = (l, date, k, back, v) => { // one cabin's way across. It then turns around and comes straight back
    const { a, b, n } = loops[l], p = back ? b : a, c = COLORS[((k % n) * 3 + (k % n >> 3)) % COLORS.length], id = (k, b) => `${NAMES[l]}-${date}-${k}${b ? 'b' : 'a'}`;
    return { id: id(k, back), sys: 'SKY', path: p.path, line: l, v, arr: p.arr.map(s => v + s), dep: p.dep.map(s => v + s), end: v + p.secs, then: back ? id(k + n) : id(k, 1), live: false, late: 0, cars: 1, no: c[0], tint: c[1], nth: k % n };
  };
  let memo = {};
  return {
    stations, keys, seqs, info, spots, loops, shapes, draw: net.lines.map(L => ({ l: L.l, t: 0, p: L.mid })), hours: skyHours, resting,
    cabins: Object.values(loops).reduce((n, l) => n + l.n, 0),
    slow: (path, s) => slows[path].some(([a, b]) => s > a - 9 && s < b + 9), // in a station
    where: (tr, t) => info[tr.path].where(t - tr.v), // metres along its path at a moment
    // Every cabin out now or in the next few minutes. After that one a minute will do, for planning trips: there are thousands a day
    between(t0, t1) {
      const key = [Math.floor(t0 / 20), Math.floor(t1 / 20)].join(); if (memo.key === key) return memo.out; t0 = Math.floor(t0 / 20) * 20; t1 = Math.floor(t1 / 20) * 20 + 20;
      const out = [], p = nyParts(t0), soon = t0 + 270; for (let u = Date.UTC(p.year, p.month - 1, p.day) - 864e5; u / 1000 < t1 + 864e2; u += 864e5) {
        const date = ymd(new Date(u)); if (resting(date)) continue; const day = dayStart(u), [h0, h1] = skyHours(date);
        for (const l in loops) {
          const { a, b, gap, n } = loops[l], first = day + h0 * 3600 - a.secs - b.secs, last = Math.ceil((day + h1 * 3600 - first) / gap); // the cabins set off early enough to fill the cables by opening time
          for (const [back, q, lag] of [[0, a, 0], [1, b, a.secs]]) {
            const from = Math.max(0, Math.ceil((t0 - q.secs - lag - first) / gap)), to = Math.min(last, Math.ceil((t1 - lag - first) / gap));
            for (let k = from; k < to; k++) { const v = first + lag + k * gap; if (v > soon && k % 6) continue; const tr = make(l, date, k, back, v); if (back ? k + n >= last : false) tr.then = null; out.push(tr); }
          }
        }
      }
      memo = { key, out }; return out;
    },
  };
}
