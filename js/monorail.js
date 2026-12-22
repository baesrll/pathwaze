// Walt Disney World's monorail. Nobody publishes where its trains are, so these run to a pattern: Disney's rule for opening hours, applied
// to usual park hours, and typical ride times. Everything here is an estimate and the page always says so.
import { dayStart, nyParts, ymd } from './mnr.js';

// The twelve trains, each named after its stripe. Which one is on which line today is a guess, changed every day.
export const TRAINS = [['Red', '#d8252c'], ['Coral', '#ff7a66'], ['Orange', '#f47b20'], ['Gold', '#c9992e'], ['Yellow', '#f7d117'], ['Peach', '#ffb38a'], ['Lime', '#9acd32'], ['Green', '#1f9d4d'], ['Teal', '#12a5a0'], ['Blue', '#1f5fd1'], ['Silver', '#aeb6c0'], ['Black', '#2a2d33']];
// From half an hour before the parks open to an hour after the Magic Kingdom shuts, or two after EPCOT, in hours. Usual park hours: 9 to 10, and 9 to 9.
export const HOURS = { WDW_R: [8.5, 23], WDW_X: [8.5, 23], WDW_E: [8.5, 23] };
const OUT = { WDW_R: 3, WDW_X: 3, WDW_E: 3 }, SPEED = { WDW_R: 9.5, WDW_X: 9.5, WDW_E: 11 }, STAY = { WDW_R: 75, WDW_X: 90, WDW_E: 90 }; // trains out, metres a second on average, seconds at a station

// the resort's place on the map. It is drawn well away from New York, not where Florida really is
export const PLACE = { x: -420000, y: -380000, lat: 28.4055, lon: -81.5813 };
export const inResort = p => Math.hypot(p.x - PLACE.x, p.y - PLACE.y) < 40000;
export const fromGPS = c => Math.abs(c.latitude - 28.395) < .06 && Math.abs(c.longitude + 81.57) < .06 ? { x: PLACE.x + (c.longitude - PLACE.lon) * 97928, y: PLACE.y + (c.latitude - PLACE.lat) * 110850 } : null; // for someone who is there

export function monorail(net) {
  const stations = {}, keys = net.stations.map((s, i) => { stations['w' + i] = { ...s, sys: 'WDW', z: 0 }; return 'w' + i; });
  const paths = net.patterns.map(p => ({ path: p.path, line: p.l, shape: p.s, seq: p.k.map(k => 'w' + k), at: p.d })), info = Object.fromEntries(paths.map(p => [p.path, p])), seqs = Object.fromEntries(paths.map(p => [p.path, p.seq]));
  seqs['WR2:NY'] = [...seqs['WR:NY'], ...seqs['WR:NY'].slice(1)]; // twice round, for planning a trip that passes the point where a lap ends
  const spots = {}; for (const l in HOURS) { const p = paths.find(p => p.line === l), a = p.at[0], b = p.at.at(-1); spots[l] = Object.fromEntries(p.seq.map((k, i) => [k, (p.at[i] - a) / (b - a)])); }
  const laps = {}; for (const l in HOURS) { // one lap: each path in turn, with seconds from its start to every arrival and departure
    let t = 0; laps[l] = { runs: paths.filter(p => p.line === l).map(p => { const v = t, arr = [0], dep = [STAY[l]]; for (let i = 1; i < p.at.length; i++) { arr[i] = dep[i - 1] + 22 + (p.at[i] - p.at[i - 1]) / SPEED[l]; dep[i] = arr[i] + STAY[l]; } t += arr.at(-1); return { p, v, arr, dep }; }) }; laps[l].secs = t;
  }
  const cache = new Map();
  function day(utcDay) {
    const date = ymd(new Date(utcDay)); if (cache.has(date)) return cache.get(date); const t0 = dayStart(utcDay), out = [], n = Math.round(utcDay / 864e5), mix = TRAINS.map((_, i) => [Math.sin((i + 1) * 127.1 + n * 311.7) * 43758.5453 % 1, i]).sort((a, b) => a[0] - b[0]).map(x => x[1]); let unit = 0;
    for (const l in HOURS) for (let u = 0; u < OUT[l]; u++) {
      const { runs, secs } = laps[l], first = t0 + HOURS[l][0] * 3600 + u * secs / OUT[l], shut = t0 + HOURS[l][1] * 3600, who = TRAINS[mix[unit++]]; let was = null;
      for (let k = 0; first + k * secs < shut; k++) for (const r of runs) {
        const v = first + k * secs + r.v, tr = { id: `w${l.at(-1)}${u}-${date}-${k}${r.p.path.at(-1)}`, sys: 'WDW', path: r.p.path, line: l, v, arr: r.arr.map(s => v + s), dep: r.dep.map(s => v + s), live: false, late: 0, cars: 6, no: who[0], tint: who[1] };
        tr.end = tr.arr.at(-1) + 40; if (was) { was.then = tr.id; was.end = v; } out.push(was = tr);
      }
    }
    if (cache.size > 3) cache.clear(); cache.set(date, out); return out;
  }
  return {
    stations, keys, seqs, info, spots, shapes: net.shapes, draw: net.draw, spurs: net.spurs, laps,
    between(t0, t1) { const out = [], p = nyParts(t0); for (let u = Date.UTC(p.year, p.month - 1, p.day) - 864e5; u / 1000 < t1 + 864e2; u += 864e5) for (const tr of day(u)) if (tr.v < t1 && tr.end > t0) out.push(tr); return out; },
    // the same trains for the trip planner, with the Resort Line's laps joined in pairs
    trips(list) { const by = new Map(list.map(x => [x.id, x])); return list.map(x => { const n = x.path === 'WR:NY' && by.get(x.then); return n ? { ...x, path: 'WR2:NY', arr: [...x.arr, ...n.arr.slice(1)], dep: [...x.dep.slice(0, -1), n.dep[0], ...n.dep.slice(1)] } : x; }); },
  };
}
