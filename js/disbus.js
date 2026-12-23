// Walt Disney World's buses, between its hotels, its four parks and Disney Springs. Nobody publishes where they are, or a timetable. The usual
// word is that one comes about every 20 minutes, so that is what these do, on the quickest roads between their two stops. Always an estimate, and the page says so.
import { dayStart, nyParts, ymd } from './mnr.js';
import { parkHours } from './monorail.js';

export const EVERY = 20 * 60;
const PARK = { d0: 'M', d1: 'E', d2: 'H', d3: 'A', d4: 'S' }, SPRINGS = [10, 23.5]; // Disney Springs: when most of its shops open, and when the last ones shut
// Where a hotel has no bus, because there is a better way that isn't on this map
const SKY = 'the Skyliner, Disney’s gondolas', FOOT = 'a walk or the boat', MONO = 'the monorail';
const ELSE = { 'Pop Century': { d1: SKY, d2: SKY }, 'Art of Animation': { d1: SKY, d2: SKY }, 'Caribbean Beach': { d1: SKY, d2: SKY }, Riviera: { d1: SKY, d2: SKY }, BoardWalk: { d1: FOOT, d2: FOOT }, 'Yacht and Beach Club': { d1: FOOT, d2: FOOT },
  Contemporary: { d0: 'the monorail, or a ten-minute walk', d1: MONO }, 'Polynesian Village': { d0: 'the monorail or the boat', d1: MONO }, 'Grand Floridian': { d0: 'the monorail, the boat or a walk', d1: MONO }, 'Fort Wilderness': { d0: 'the boat, or a bus from the Settlement stop' } };

export function disneyBuses(net) {
  const stations = {}, keys = net.stations.map((s, i) => { stations['d' + i] = { ...s, sys: 'DIB', z: 0, lines: [] }; return 'd' + i; }), gates = {};
  const paths = net.patterns.map((p, i) => { // several buses share a stop, so each route stands a little further along the curb
    const gate = k => (PARK[k] ? (gates[k] = ((gates[k] ?? -1) + 1) % 7) * 17 : 0), [a, b] = p.k.map(k => 'd' + k), len = p.m; for (const k of [a, b]) if (!stations[k].lines.includes('DB_' + p.l)) stations[k].lines.push('DB_' + p.l);
    return { path: `K${i}:${p.w}`, line: 'DB_' + p.l, shape: p.s, seq: [a, b], at: [6 + gate(a), len - 6 - gate(b)], secs: p.t };
  });
  const seqs = Object.fromEntries(paths.map(p => [p.path, p.seq])), info = Object.fromEntries(paths.map(p => [p.path, p]));
  const roll = i => { const v = Math.sin(i * 78.233 + 4.1) * 43758.5453; return v - Math.floor(v); };
  // when a bus route runs, in hours after midnight: to a park from 45 minutes before it opens until it shuts, and back for an hour after that
  function open(p, H) {
    const [a, b] = p.seq.map(k => PARK[k]); if (a && b) return [Math.max(H[a][0], H[b][0]) + .5, Math.min(H[a][1], H[b][1])]; // park to park
    const [from, to] = H[a || b] || SPRINGS; return b ? [from - (b === 'S' ? .5 : .75), b === 'S' ? to - .5 : to] : [from, to + 1];
  }
  const cache = new Map();
  function day(utcDay) {
    const date = ymd(new Date(utcDay)); if (cache.has(date)) return cache.get(date); const t0 = dayStart(utcDay), H = parkHours(date), out = [];
    paths.forEach((p, i) => { const [a, b] = open(p, H), end = t0 + b * 3600; let n = 0; for (let v = Math.round(t0 + a * 3600 + roll(i) * EVERY); v <= end; v += EVERY) { const arr = [v, v + p.secs]; out.push({ id: `k${i}-${date}-${n++}`, sys: 'DIB', path: p.path, line: p.line, v, arr, dep: arr, live: false, late: 0, car: 'DBUS', eng: null, cars: 1, no: '' }); } });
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
