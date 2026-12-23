// Walt Disney World's monorail. Nobody publishes where its trains are, so these run to a pattern: Disney's rule for opening hours, applied
// to usual park hours, and typical ride times. Everything here is an estimate and the page always says so.
import { dayStart, nyParts, ymd } from './mnr.js';

// The twelve trains, each named after its stripe. Which nine are out, and where, is a guess for each day that leans on the trains people have spotted.
export const TRAINS = [['Red', '#d8252c'], ['Coral', '#f0736a'], ['Orange', '#f47b20'], ['Gold', '#c9992e'], ['Yellow', '#f7d117'], ['Peach', '#ffb38a'], ['Lime', '#9acd32'], ['Green', '#1f9d4d'], ['Teal', '#12a5a0'], ['Blue', '#1f5fd1'], ['Silver', '#aeb6c0'], ['Black', '#2a2d33']];
// Park hours: the Magic Kingdom's opening and closing, then EPCOT's, Hollywood Studios' and Animal Kingdom's, in hours after midnight. The usual ones, and those reported for the 2026 holidays.
const USUAL = [9, 22, 9, 21, 9, 21, 8, 18], PARKS = { 1223: [8, 23], 1224: [8, 23], 1225: [8, 23], 1226: [8, 23], 1227: [8, 23, , , 8.5], 1228: [8, 23, , , 8.5], 1229: [8, 23, , , 8.5], 1230: [8, 24, , , 8.5], 1231: [8, 25, 9, 25], 101: [9, 23], 102: [9, 23] }, HOLIDAYS = [20261223, 20270102];
export const parkHours = date => { const on = +date >= HOLIDAYS[0] && +date <= HOLIDAYS[1], h = USUAL.map((h, i) => on && (PARKS[+date % 1e4]?.[i] ?? (i === 7 ? 20 : 0)) || h); return { M: h.slice(0, 2), E: h.slice(2, 4), H: h.slice(4, 6), A: h.slice(6) }; };
// Disney's rule: from half an hour before the parks open to an hour after the Magic Kingdom shuts, or two after EPCOT
export const hours = date => { const { M: [a, b], E: [c, d] } = parkHours(date); return { WDW_R: [a - .5, b + 1], WDW_X: [a - .5, b + 1], WDW_E: [c - .5, d + 2] }; };
// The day a train belongs to: those running after midnight are still part of the evening before
const FLORIDA = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' });
export const serviceDay = t => FLORIDA.format((t - 4 * 3600) * 1000).replaceAll('-', '');
export const utcOf = date => Date.UTC(+date.slice(0, 4), +date.slice(4, 6) - 1, +date.slice(6));
const LINE = ['WDW_R', 'WDW_X', 'WDW_E'], OUT = { WDW_R: 3, WDW_X: 3, WDW_E: 3 }, SPEED = { WDW_R: 9.5, WDW_X: 9.5, WDW_E: 11 }, STAY = { WDW_R: 75, WDW_X: 90, WDW_E: 90 }; // trains out, metres a second on average, seconds at a station

// the resort's place on the map. It is drawn well away from New York, not where Florida really is
export const PLACE = { x: -420000, y: -380000, lat: 28.4055, lon: -81.5813 };
export const inResort = p => Math.hypot(p.x - PLACE.x, p.y - PLACE.y) < 40000;
export const fromGPS = c => Math.abs(c.latitude - 28.38) < .07 && Math.abs(c.longitude + 81.56) < .07 ? { x: PLACE.x + (c.longitude - PLACE.lon) * 97928, y: PLACE.y + (c.latitude - PLACE.lat) * 110850 } : null; // for someone who is there

export function monorail(net) {
  const stations = {}, keys = net.stations.map((s, i) => { stations['w' + i] = { ...s, sys: 'WDW', z: 0 }; return 'w' + i; });
  const paths = net.patterns.map(p => ({ path: p.path, line: p.l, shape: p.s, seq: p.k.map(k => 'w' + k), at: p.d })), info = Object.fromEntries(paths.map(p => [p.path, p])), seqs = Object.fromEntries(paths.map(p => [p.path, p.seq]));
  seqs['WR2:NY'] = [...seqs['WR:NY'], ...seqs['WR:NY'].slice(1)]; // twice round, for planning a trip that passes the point where a lap ends
  const spots = {}; for (const l of LINE) { const p = paths.find(p => p.line === l), a = p.at[0], b = p.at.at(-1); spots[l] = Object.fromEntries(p.seq.map((k, i) => [k, (p.at[i] - a) / (b - a)])); }
  const laps = {}; for (const l of LINE) { // one lap: each path in turn, with seconds from its start to every arrival and departure
    let t = 0; laps[l] = { runs: paths.filter(p => p.line === l).map(p => { const v = t, arr = [0], dep = [STAY[l]]; for (let i = 1; i < p.at.length; i++) { arr[i] = dep[i - 1] + 22 + (p.at[i] - p.at[i - 1]) / SPEED[l]; dep[i] = arr[i] + STAY[l]; } t += arr.at(-1); return { p, v, arr, dep }; }) }; laps[l].secs = t;
  }
  /* Which trains run on a day. Real ones tend to stay in service, or in the shop, for days at a time, so most of the score holds for five days.
     A train somebody spotted that day is always in. One spotted in the week before is likelier, the more so the more recent. */
  let log = {}; const roll = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  const saw = (n, i) => log[ymd(new Date(n * 864e5))]?.[TRAINS[i][0]] > 0;
  function picks(date) { // nine trains, as places in TRAINS: three for each line
    const n = Math.round(utcOf(date) / 864e5), score = i => { let v = .75 * roll(i + 1, Math.floor((n + i * 2) / 5)) + .25 * roll(i + 40, n) + (saw(n, i) ? 5 : 0); for (let d = 1; d <= 7; d++) if (saw(n - d, i)) v += .3 * .8 ** (d - 1); return v; };
    return TRAINS.map((_, i) => [score(i), i]).sort((a, b) => b[0] - a[0]).slice(0, 9).map(x => x[1]).sort((a, b) => roll(a + 80, n) - roll(b + 80, n));
  }
  const cache = new Map();
  function day(utcDay) {
    const date = ymd(new Date(utcDay)); if (cache.has(date)) return cache.get(date); const t0 = dayStart(utcDay), out = [], n = Math.round(utcDay / 864e5), HOURS = hours(date), who9 = picks(date); let unit = 0;
    for (const l of LINE) for (let u = 0; u < OUT[l]; u++) {
      const { runs, secs } = laps[l], first = t0 + HOURS[l][0] * 3600 + u * secs / OUT[l], shut = t0 + HOURS[l][1] * 3600, who = TRAINS[who9[unit++]]; let was = null;
      for (let k = 0; first + k * secs < shut; k++) for (const r of runs) {
        const v = first + k * secs + r.v, tr = { id: `w${l.at(-1)}${u}-${date}-${k}${r.p.path.at(-1)}`, sys: 'WDW', path: r.p.path, line: l, v, arr: r.arr.map(s => v + s), dep: r.dep.map(s => v + s), live: false, late: 0, cars: 6, no: who[0], tint: who[1] };
        tr.end = tr.arr.at(-1) + 40; if (was) { was.then = tr.id; was.end = v; } out.push(was = tr);
      }
    }
    if (cache.size > 3) cache.clear(); cache.set(date, out); return out;
  }
  return {
    know(l) { if (JSON.stringify(l) === JSON.stringify(log)) return false; log = l; cache.clear(); return true; }, // what people have spotted: { date: { color: how many } }
    // the trains in the shop at a moment, each with its beam: the three that rest that day, and the others once their day is over. There are eleven beams, one of them for the work tractors,
    // and twelve trains, so two spend the night at a station. Which train stands where is a guess
    asleep(t) {
      const date = serviceDay(t), nine = picks(date), rest = TRAINS.map((_, i) => i).filter(i => !nine.includes(i)), out = new Set(this.between(t, t + 1).map(x => x.no));
      return [...rest, ...nine].map((i, k) => ({ no: TRAINS[i][0], tint: TRAINS[i][1], beam: k, spare: k < 3 })).filter(x => x.beam < 10 && !out.has(x.no));
    },
    picks, parks: parkHours, line: u => LINE[Math.floor(u / 3)],
    stations, keys, seqs, info, spots, shapes: net.shapes, draw: net.draw, spurs: net.spurs, laps,
    between(t0, t1) { const out = [], p = nyParts(t0); for (let u = Date.UTC(p.year, p.month - 1, p.day) - 864e5; u / 1000 < t1 + 864e2; u += 864e5) for (const tr of day(u)) if (tr.v < t1 && tr.end > t0) out.push(tr); return out; },
    // the same trains for the trip planner, with the Resort Line's laps joined in pairs
    trips(list) { const by = new Map(list.map(x => [x.id, x])); return list.map(x => { const n = x.path === 'WR:NY' && by.get(x.then); return n ? { ...x, path: 'WR2:NY', arr: [...x.arr, ...n.arr.slice(1)], dep: [...x.dep.slice(0, -1), n.dep[0], ...n.dep.slice(1)] } : x; }); },
  };
}
