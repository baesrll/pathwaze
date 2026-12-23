// Walt Disney World's buses, between its hotels, its four parks and Disney Springs. Nobody publishes where they are, or a timetable. The usual
// word is that one comes about every 20 minutes, so that is what these do, on the quickest roads between their two stops. Always an estimate, and the page says so.
import { dayStart, nyParts, ymd } from './mnr.js';
import { parkHours } from './monorail.js';
import { THEMES } from './busart.js';

export const EVERY = 20 * 60;
// Where they wait: a row of bays along the curb at each stop, out of the way of whoever drives by. BAY: metres from one to the next, FIRST: to the first.
export const BAY = 26, FIRST = 8, PULL = 16;
const ease = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
// How far over to the curb a bus is, s metres along a route that waits at at[0] and at[1]: 1 in its bay, 0 on the road
export const aside = (s, at) => 1 - ease(Math.min(Math.abs(s - at[0]), Math.abs(at[1] - s)) / PULL);
const PARK = { d0: 'M', d1: 'E', d2: 'H', d3: 'A', d4: 'S' }, SPRINGS = [10, 23.5]; // Disney Springs: when most of its shops open, and when the last ones shut
// Where a hotel has no bus, because there is a better way that isn't on this map
const SKY = 'the Skyliner, Disney’s gondolas', FOOT = 'a walk or the boat', MONO = 'the monorail';
const ELSE = { 'Pop Century': { d1: SKY, d2: SKY }, 'Art of Animation': { d1: SKY, d2: SKY }, 'Caribbean Beach': { d1: SKY, d2: SKY }, Riviera: { d1: SKY, d2: SKY }, BoardWalk: { d1: FOOT, d2: FOOT }, 'Yacht and Beach Club': { d1: FOOT, d2: FOOT },
  Contemporary: { d0: 'the monorail, or a ten-minute walk', d1: MONO }, 'Polynesian Village': { d0: 'the monorail or the boat', d1: MONO }, 'Grand Floridian': { d0: 'the monorail, the boat or a walk', d1: MONO }, 'Fort Wilderness': { d0: 'the boat, or a bus from the Settlement stop' } };

export function disneyBuses(net) {
  const stations = {}, keys = net.stations.map((s, i) => { stations['d' + i] = { ...s, sys: 'DIB', z: 0, lines: [] }; return 'd' + i; });
  const paths = net.patterns.map((p, i) => { // tools/wdw_bays.mjs gave each route its bays and its minute, so that no two buses meet in one place
    const [a, b] = p.k.map(k => 'd' + k), len = p.m; for (const k of [a, b]) if (!stations[k].lines.includes('DB_' + p.l)) stations[k].lines.push('DB_' + p.l);
    return { path: `K${i}:${p.w}`, line: 'DB_' + p.l, shape: p.s, seq: [a, b], at: [FIRST + p.b[0] * BAY, len - FIRST - p.b[1] * BAY], bays: true, secs: p.t, v: p.v };
  });
  const seqs = Object.fromEntries(paths.map(p => [p.path, p.seq])), info = Object.fromEntries(paths.map(p => [p.path, p]));
  // when a bus route runs, in hours after midnight: to a park from 45 minutes before it opens until it shuts, and back for an hour after that
  function open(p, H) {
    const [a, b] = p.seq.map(k => PARK[k]); if (a && b) return [Math.max(H[a][0], H[b][0]) + .5, Math.min(H[a][1], H[b][1])]; // park to park
    const [from, to] = H[a || b] || SPRINGS; return b ? [from - (b === 'S' ? .5 : .75), b === 'S' ? to - .5 : to] : [from, to + 1];
  }
  const cache = new Map();
  function day(utcDay) {
    const date = ymd(new Date(utcDay)); if (cache.has(date)) return cache.get(date); const t0 = dayStart(utcDay), H = parkHours(date), out = [];
    paths.forEach((p, i) => { const [a, b] = open(p, H), end = t0 + b * 3600; let n = 0; for (let v = t0 + p.v + Math.ceil((a * 3600 - p.v) / EVERY) * EVERY; v <= end; v += EVERY) { const arr = [v, v + p.secs]; out.push({ id: `k${i}-${date}-${n++}`, sys: 'DIB', path: p.path, line: p.line, v, arr, dep: arr, live: false, late: 0, car: 'DBUS' + (i * 5 + n - 1) % THEMES.length, eng: null, cars: 1, no: '' }); } });
    if (cache.size > 3) cache.clear(); cache.set(date, out); return out;
  }
  return {
    stations, keys, seqs, info, spots: {}, parks: keys.slice(0, 5), hotels: keys.slice(5), shapes: net.shapes.map(p => ({ t: 0, p })), draw: net.draw.map(p => ({ l: 'DB_ALL', t: 0, p })),
    solo: line => [...new Set(paths.filter(p => p.line === line).map(p => p.shape))].map(i => ({ l: line, t: 0, p: net.shapes[i] })), // the roads of one destination, to pick them out on the map
    instead: (a, b) => ELSE[stations[a]?.name]?.[b] || ELSE[stations[b]?.name]?.[a], // how people get between these two without a bus
    hours: date => ({ ...parkHours(date), S: SPRINGS }),
    between(t0, t1) { const out = [], p = nyParts(t0); for (let u = Date.UTC(p.year, p.month - 1, p.day) - 864e5; u / 1000 < t1 + 864e2; u += 864e5) for (const tr of day(u)) if (tr.v < t1 && tr.arr[1] + 60 > t0) out.push(tr); return out; },
  };
}
