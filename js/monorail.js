// Walt Disney World's monorail. Nobody publishes where its trains are, so these run to a pattern: Disney's rule for opening hours, applied
// to usual park hours, and typical ride times. Everything here is an estimate and the page always says so.
import { dayStart, nyParts, ymd } from './mnr.js';
import { shopWays, run, troublesOn, holdsOn, SLOW, LOOK, FIXED } from './breakdown.js';
import { shopPaths, shopRuns, OUTSIDE } from './shopruns.js';

// The twelve real trains, each named after its stripe. Which nine are out, and where, is a guess for each day that leans on the trains people have spotted.
export const TRAINS = [['Red', '#d8252c'], ['Coral', '#f0736a'], ['Orange', '#f47b20'], ['Gold', '#c9992e'], ['Yellow', '#f7d117'], ['Peach', '#ffb38a'], ['Lime', '#9acd32'], ['Green', '#1f9d4d'], ['Teal', '#12a5a0'], ['Blue', '#1f5fd1'], ['Silver', '#aeb6c0'], ['Black', '#2a2d33']];
// Six more in colors Disney has never had, as far as we could find (it once had a Pink and a Purple too). They are made up. They only come out every other weekend, when three of them run, one on each line, in place of three real ones.
export const NEW = [['Magenta', '#d81b8c'], ['Lavender', '#b9a0f2'], ['Mint', '#8ff0c4'], ['Sky', '#6cc9f7'], ['Navy', '#22357f'], ['Copper', '#a9552a']], ALL = [...TRAINS, ...NEW];
// Nova, the design we made up (js/nova.js), comes out on the same weekends: four of the twelve colors have it each day, so at least one of them is always among the nine that run
export const novaDay = (no, date) => { const i = ALL.findIndex(x => x[0] === no); return i >= 0 && (i + Math.round(utcOf(date) / 864e5)) % 3 === 0; };
// Christmas clothes (js/merry.js) for another four of the twelve, one of each design
export const merryOn = (no, date) => { const i = ALL.findIndex(x => x[0] === no), n = i + Math.round(utcOf(date) / 864e5); return i >= 0 && n % 3 === 1 ? 1 + Math.floor(n / 3) % 4 : 0; };
const FIRST = Date.UTC(2027, 0, 2) / 864e5; // a Saturday when they are out. Every second weekend from there, both ways
export const newOut = date => { const n = Math.round(utcOf(date) / 864e5) - FIRST; return (n % 14 + 14) % 14 < 2; }; // date: a service day, so Sunday's trains still run after midnight
export const newNext = date => { const n = Math.round(utcOf(date) / 864e5) - FIRST; return (Math.ceil(n / 14) * 14 + FIRST) * 864e5; }; // the next Saturday they come out, as a UTC day
// Park hours: the Magic Kingdom's opening and closing, then EPCOT's, Hollywood Studios' and Animal Kingdom's, in hours after midnight. The usual ones, and those reported for the 2026 holidays.
const USUAL = [9, 22, 9, 21, 9, 21, 8, 18], PARKS = { 1223: [8, 23], 1224: [8, 23], 1225: [8, 23], 1226: [8, 23], 1227: [8, 23, , , 8.5], 1228: [8, 23, , , 8.5], 1229: [8, 23, , , 8.5], 1230: [8, 24, , , 8.5], 1231: [8, 25, 9, 25], 101: [9, 23], 102: [9, 23], 103: [9, 23, , , 8.5, , , 18], 104: [9, 23, , , , , , 19], 105: [9, 22, , , , , , 18], 106: [9, 21, , , , , , 18], 107: [9, 22, 10, , , , , 18], 108: [9, 22, , , , , , 19], 109: [9, 22, 10] }, HOLIDAYS = [20261223, 20270109];
export const parkHours = date => { const on = +date >= HOLIDAYS[0] && +date <= HOLIDAYS[1], h = USUAL.map((h, i) => on && (PARKS[+date % 1e4]?.[i] ?? (i === 7 ? 20 : 0)) || h); return { M: h.slice(0, 2), E: h.slice(2, 4), H: h.slice(4, 6), A: h.slice(6) }; };
export const posted = date => +date >= HOLIDAYS[0] && +date <= HOLIDAYS[1]; // whether a day's hours are the ones Disney posted, or only the usual ones
// Each park right now: is it open, until when, and otherwise when it opens next. Times are in seconds, h is the hour on the clock
export function parksAt(t) {
  const today = serviceDay(t), next = serviceDay(t + 86400), at = (date, h) => dayStart(utcOf(date)) + h * 3600, H = parkHours(today), N = parkHours(next);
  return ['M', 'E', 'H', 'A'].map(k => { const [a, b] = H[k], open = t >= at(today, a) && t < at(today, b), early = t < at(today, a), h = open ? b : early ? a : N[k][0]; return { k, open, h, at: at(open || early ? today : next, h), later: !open && !early }; });
}
// When the monorail to the Magic Kingdom stops tonight, or starts again, by Disney's rule below. The EPCOT Line keeps its own hours
export function monoHours(t) {
  const one = (date, l) => hours(date)[l].map(h => ({ h, at: dayStart(utcOf(date)) + h * 3600 })), of = l => { const [a, b] = one(serviceDay(t), l); return t < a.at ? { ...a, open: false } : t < b.at ? { ...b, open: true } : { ...one(serviceDay(t + 86400), l)[0], open: false }; };
  return { main: of('WDW_R'), epcot: of('WDW_E') };
}
// What Hudson says about it, as clips: which parks are open, and when the others open
export function hoursWords(t, said) {
  const l = parksAt(t), m = monoHours(t).main, on = l.filter(p => p.open), say = p => [`hrs-${p.k}-${p.open ? 'c' : 'o'}${Math.floor(p.h * 10)}`]; return [[on.length === 4 ? 'hrs-open' : on.length ? 'hrs-some' : 'hrs-all'], ...(on.length ? on : l).map(say), [`hrs-mono-${m.open ? 'c' : 'o'}${Math.floor(m.h * 10)}`]].filter(([k]) => said[k]);
}
// Disney's rule: from half an hour before the parks open to an hour after the Magic Kingdom shuts, or two after EPCOT
export const hours = date => { const { M: [a, b], E: [c, d] } = parkHours(date); return { WDW_R: [a - .5, b + 1], WDW_X: [a - .5, b + 1], WDW_E: [c - .5, d + 2] }; };
// The day a train belongs to: those running after midnight are still part of the evening before
const FLORIDA = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' });
export const serviceDay = t => FLORIDA.format((t - 4 * 3600) * 1000).replaceAll('-', '');
export const utcOf = date => Date.UTC(+date.slice(0, 4), +date.slice(4, 6) - 1, +date.slice(6));
const BERTH = [8, 0, 1, 2, 3, 4, 5, 6, 7, 9]; // the beam each one gets in the shop
const LINE = ['WDW_R', 'WDW_X', 'WDW_E'], OUT = { WDW_R: 3, WDW_X: 3, WDW_E: 3 }, SPEED = { WDW_R: 9.5, WDW_X: 9.5, WDW_E: 11 }, STAY = { WDW_R: 75, WDW_X: 90, WDW_E: 90 }; // trains out, metres a second on average, seconds at a station

// the resort's place on the map. It is drawn well away from New York, not where Florida really is
export const PLACE = { x: -420000, y: -380000, lat: 28.4055, lon: -81.5813 };
export const inResort = p => Math.hypot(p.x - PLACE.x, p.y - PLACE.y) < 40000;
export const fromGPS = c => Math.abs(c.latitude - 28.38) < .07 && Math.abs(c.longitude + 81.56) < .07 ? { x: PLACE.x + (c.longitude - PLACE.lon) * 97928, y: PLACE.y + (c.latitude - PLACE.lat) * 110850 } : null; // for someone who is there

export function monorail(net) {
  const stations = {}, keys = net.stations.map((s, i) => { stations['w' + i] = { ...s, sys: 'WDW', z: 0 }; return 'w' + i; });
  const paths = net.patterns.map(p => ({ path: p.path, line: p.l, shape: p.s, seq: p.k.map(k => 'w' + k), at: p.d })), info = Object.fromEntries(paths.map(p => [p.path, p])), seqs = Object.fromEntries(paths.map(p => [p.path, p.seq]));
  /* the shop: its own beam, and the laps that begin or end at the Magic Kingdom when one train takes over from another */
  const { ways, cross } = shopWays(net), shapes = net.shapes.slice(), extra = (path, line, shape, seq, at) => { const p = { path, line, shape, seq, at, extra: true }; info[path] = p; seqs[path] = seq; }, SHOP = 'wS'; stations[SHOP] = { name: 'Monorail shop', sys: 'WDW', x: PLACE.x + 273, y: PLACE.y + 2245, z: 0, shop: true };
  for (const l of ['WDW_X', 'WDW_R']) { const w = ways[l], c = 'W' + l.at(-1), n = shapes.length; shapes.push(w.out, w.back); extra(c + 'S:NY', l, n, ['w3', SHOP], w.at); const L = w.at[1] + 34; extra(c + 'F:NY', l, n + 1, [SHOP, 'w3'], [L - w.at[1], L - w.at[0]]); }
  stations.wJ = { name: 'Track switch', sys: 'WDW', x: PLACE.x + 520, y: PLACE.y + 20, z: 0, shop: true }; const night = shopPaths(net, ways); for (const [path, line, shape, seq, at] of night.out) { shapes.push(shape); extra(path, line, shapes.length - 1, seq, at); }
  { const p = info['WR:NY']; extra('WRB:NY', 'WDW_R', p.shape, p.seq.slice(0, 4), p.at.slice(0, 4)); extra('WRM:NY', 'WDW_R', p.shape, p.seq.slice(3), p.at.slice(3)); }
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
  function crew(date) { // who really gets drawn: a new color takes one place on each line, but never the place of a train someone saw that day
    const n = Math.round(utcOf(date) / 864e5), l = picks(date); if (newOut(date)) for (let k = 0; k < 3; k++) { const can = [0, 1, 2].map(i => k * 3 + i).filter(i => !saw(n, l[i])); if (can.length) l[can[Math.floor(roll(k + 350, n) * can.length)]] = 12 + (n + k * 2) % 6; } return l;
  }
  const KEEP = BERTH.filter(b => b !== 10), cache = new Map(), asked = {}, waits = {}; // asked: the breakdowns someone here asked for. waits: the delays
  function whole(utcDay) {
    const date = ymd(new Date(utcDay)); if (cache.has(date)) return cache.get(date); const t0 = dayStart(utcDay), out = [], news = [], n = Math.round(utcDay / 864e5), HOURS = hours(date), nine = crew(date), idle = ALL.map((_, i) => i).filter(i => !nine.includes(i) && (i < 12 || newOut(date))), fresh = idle.filter(i => i >= 12), rest = idle.filter(i => i < 12).flatMap((i, k) => [fresh[k], i].filter(x => x !== undefined)); // the ones that can take over, new colors first
    const add = (l, u, k, r, v, arr, dep, who, o = {}) => { const tr = { id: `w${l.at(-1)}${u}-${date}-${k}${r.path.at(-1)}${o.tail || ''}`, sys: 'WDW', path: r.path, line: l, v, arr, dep, live: false, late: 0, cars: 6, no: ALL[who][0], tint: ALL[who][1], fresh: who > 11, end: arr.at(-1) + 40 }; if (o.halts) tr.halts = o.halts; if (o.empty) tr.empty = true; out.push(tr); return tr; };
    const troubles = troublesOn(n, t0 + HOURS.WDW_R[0] * 3600, t0 + HOURS.WDW_R[1] * 3600, roll, asked[date] || []), days = {}, span = [t0 + HOURS.WDW_R[0] * 3600, t0 + HOURS.WDW_R[1] * 3600], holds = holdsOn(n, ...span, roll, troublesOn(n, ...span, roll, []), waits[date] || []), slow = []; let busy = []; // busy: when the Express Line passes the place where the shop's beam leaves
    for (const l of ['WDW_X', 'WDW_R']) {
      const i = LINE.indexOf(l), o = days[l] = run({ line: l, ...laps[l], units: OUT[l], first: t0 + HOURS[l][0] * 3600, shut: t0 + HOURS[l][1] * 3600, stay: STAY[l], who: nine.slice(i * 3, i * 3 + 3), troubles: troubles.filter(x => x.line === l), holds: holds.filter(x => x.line === l), way: ways[l], busy }); news.push(...o.told); slow.push(...o.slow);
      if (l === 'WDW_X') for (const x of o.units) x.arr.forEach((a, p) => { if (p % 2) busy.push(a - 62); });
    }
    news.sort((a, b) => a.t1 - b.t1); const queue = rest.slice(); const sick = new Set(), rested = news.filter(x => x.back), next = () => queue.splice(Math.max(0, queue.findIndex(i => !sick.has(i))), 1)[0]; // sick: those that stay in the shop for the day
    for (const x of news) if (x.back) queue.push(x.own.i); else { x.spare.i = next(); x.ret = rested.find(r => r.of === x.T); if (!x.ret) queue.push(x.own.i); if (x.T.fate === 'night') sick.add(x.own.i); } // the shop fixes one. It goes back out, or waits there for its next turn
    for (const l in days) for (const x of days[l].units) { // from stops to trips
      let was = null; const N = l === 'WDW_X' ? 2 : 5, link = tr => { if (was) { was.then = tr.id; was.end = tr.v; } was = tr; };
      for (const c of x.list) {
        if (c.spare) { was = null; link(add(l, x.u, 's' + c.no, info[(l === 'WDW_X' ? 'WXF' : 'WRF') + ':NY'], c.v, [c.v, c.inArr], [c.send, c.inArr], c.who.i, { empty: true })); c.id = was.id; continue; }
        const p0 = c.from, part = c.part !== undefined, r = part ? info['WRM:NY'] : c.r.p, m = c.stops, b = c.broke, halts = {}; let arr = x.arr.slice(p0, p0 + m), dep = x.dep.slice(p0, p0 + m); for (let i = 0; i < m - 1; i++) if (x.halt[p0 + i]) halts[i] = x.halt[p0 + i];
        if (b) { const i = b.p - p0; arr = [...x.arr.slice(p0, b.p + 1), ...b.late.arr]; dep = [...x.dep.slice(p0, b.p + 1), ...b.late.dep, b.bDep]; for (const k in halts) if (k > i) delete halts[k]; const tr = add(l, x.u, c.k, b.whole ? info['WRB:NY'] : r, x.arr[p0], arr, dep, c.who.i, { halts }); link(tr); c.id = tr.id; link(add(l, x.u, c.k, info[(l === 'WDW_X' ? 'WXS' : 'WRS') + ':NY'], b.bArr, [b.bArr, b.bEnd], [b.bDep, b.bEnd], c.who.i, { empty: true, tail: 'z' })); was.end = b.bEnd + 20; was = null; continue; }
        if (arr.length < m) continue; if (dep[m - 1] === undefined) dep[m - 1] = arr[m - 1] + STAY[l]; link(add(l, x.u, c.k, r, arr[0], arr, dep, c.who.i, { halts: Object.keys(halts).length ? halts : null, tail: part ? 'm' : '' })); c.id = was.id;
      }
    }
    { // the EPCOT Line. When one of its three trains is held, the other two wait for as long where they are, so they stay as far apart as they were
      const l = 'WDW_E', { runs, secs } = laps[l], rows = []; for (let u = 0; u < OUT[l]; u++) { const first = t0 + HOURS[l][0] * 3600 + u * secs / OUT[l], shut = t0 + HOURS[l][1] * 3600; for (let k = 0; first + k * secs < shut; k++) for (const r of runs) { const v = first + k * secs + r.v; rows.push({ u, k, r, arr: r.arr.map(s => v + s), dep: r.dep.map(s => v + s) }); } }
      for (const h of holds) if (h.line === l) {
        const c = rows.filter(x => h.unit === undefined || h.unit === x.u).flatMap(x => x.dep.slice(0, -1).map((d, i) => [d, x, i])).filter(([d]) => d >= h.t).sort((a, b) => a[0] - b[0])[0]; if (!c || c[0] > t0 + HOURS[l][1] * 3600 - 900) continue; const [T, x, i] = c, keep = new Set();
        for (const y of rows) for (let j = 0; j < y.arr.length - 1; j++) { const d = y.dep[j], e = y.arr[j + 1]; if (d >= T || e <= T) continue; if (e - T < 60) keep.add(e); /* about to arrive: it waits at the station */ else { const a = Math.max(T + 30, d + 60); (y.halts ||= {})[j] = { f: (a - d - 22) / (e - d - 22), a, b: a + h.secs - 22, wait: true, new: true }; } } // out on the beam: it stops there, without a jump
        const move = (v, on) => (keep.has(v) ? v : v > T || on && v === T ? v + h.secs : v); for (const y of rows) { y.arr = y.arr.map(v => move(v)); y.dep = y.dep.map(v => move(v, true)); for (const o of Object.values(y.halts || {})) if (o.new) delete o.new; else { o.a = move(o.a); o.b = move(o.b); } } slow.push({ ...h, a: T, b: T + h.secs, who: { i: nine[6 + x.u] }, stop: x.r.p.seq[i] });
      }
      let was = null; for (const x of rows) { const tr = add(l, x.u, x.k, x.r.p, x.arr[0], x.arr, x.dep, nine[6 + x.u], { halts: x.halts }); if (was && was.u === x.u) { was.tr.then = tr.id; was.tr.end = tr.v; } was = { u: x.u, tr }; }
    }
    /* the last drive to the shop, and the first one out of it */
    const units = [], first = {}, lastly = {}; for (const l in days) for (const x of days[l].units) units.push({ u: x.u, line: l, first: x.arr[0], last: x.arr[x.p], own: nine[LINE.indexOf(l) * 3 + x.u] }); for (let u = 0; u < 3; u++) units.push({ u, line: 'WDW_E', own: nine[6 + u] });
    for (const tr of out) if (!tr.empty) { const k = tr.id.slice(0, 3); if (!first[k] || tr.v < first[k].v) first[k] = tr; if (!lastly[k] || tr.v > lastly[k].v) lastly[k] = tr; } const moves = { out: [], home: [] };
    for (const x of units) { x.id = 'w' + x.line.at(-1) + x.u; x.was = lastly[x.id]; x.next = first[x.id]; x.end = ALL.findIndex(a => a[0] === x.was.no); if (x.line === 'WDW_E') { x.first = x.next.v; x.last = x.was.arr.at(-1); } }
    const shop = shopRuns({ units, laps, info, turn: night.turn, link: night.link, rests: rest.length, busy, berths: KEEP });
    for (const x of units) { const go = (legs, who, tag) => legs.map((g, i) => add(x.line, x.u, tag + i, info[g.path], g.arr[0], g.arr, g.dep, who, { empty: true, halts: g.halts })), a = shop.starts.get(x), b = shop.ends.get(x), A = go(a.legs, x.own, 'a'), B = go(b.legs, x.end, 'z'); [...A, x.next].reduce((p, n) => { p.then = n.id; p.end = n.v; return n; }); [x.was, ...B].reduce((p, n) => { p.then = n.id; p.end = n.v; return n; }); for (const tr of B) tr.home = true; for (const tr of A) tr.fresher = true; B.at(-1).end = b.at + 1; moves.out.push({ i: x.own, line: x.line, spot: a.spot, at: a.at }); moves.home.push({ i: x.end, spot: b.spot, at: b.at, from: B[0].v, ids: B.map(t => t.id) }); }
    const name = w => ALL[w.i][0], shopOf = x => { const r = x.ret, call = x.bEnd + FIXED; return { look: x.bEnd + LOOK, call, fate: r ? 'back' : x.T.fate === 'night' ? 'night' : 'ready', ret: r ? { rest: name(r.own), line: r.line, send: r.send, inArr: r.inArr, inDep: r.inDep, bArr: r.bArr, bDep: r.bDep, bEnd: r.bEnd, id: r.stock.id, restId: r.cur.id } : null, over: r ? r.bEnd : call }; };
    const held = slow.map(h => { const no = ALL[h.who.i][0], tr = out.find(x => x.no === no && x.line === h.line && !x.empty && x.dep.some((d, i) => i < x.arr.length - 1 && x.arr[i] <= h.a + 1 && d >= h.b - 1 && seqs[x.path][i] === h.stop)); return { id: tr?.id, no, tint: ALL[h.who.i][1], line: h.line, stop: h.stop, a: h.a, b: h.b, secs: h.secs, why: h.why, asked: !!h.asked, key: `${date}-${h.line}-${Math.round(h.a)}` }; }).filter(h => h.id).sort((a, b) => a.a - b.a);
    const day = { held, moves, out, turns: news.map(x => ({ t1: x.t1, own: x.own.i, spare: x.spare.i, back: !!x.back })), news: news.filter(x => !x.back).map(x => ({ shop: shopOf(x), line: x.line, why: x.why, own: ALL[x.own.i][0], spare: ALL[x.spare.i][0], from: seqs[x.path][x.stop], to: seqs[x.path][x.stop + 1], t1: x.t1, send: x.send, inArr: x.inArr, inDep: x.inDep, t2: x.t2, bArr: x.bArr, bDep: x.bDep, bEnd: x.bEnd, path: x.path, tow: x.tow, id: x.cur.id, stock: x.stock.id, asked: !!x.asked, key: `${date}-${Math.round(x.t1)}` })), nine, rest };
    if (cache.size > 3) cache.clear(); cache.set(date, day); return day;
  }
  const day = u => whole(u).out, today = t => whole(utcOf(serviceDay(t)));
  return {
    know(l) { if (JSON.stringify(l) === JSON.stringify(log)) return false; log = l; cache.clear(); return true; }, // what people have spotted: { date: { color: how many } }
    // the trains in the shop at a moment, each with its beam: those that rest that day, and the others once their day is over. There are eleven beams, one of them for the work tractors,
    // so at night the rest stay at the stations. Which train stands where is a guess
    asleep(t) {
      const { nine, rest, turns, moves } = today(t), out = new Set(this.between(t, t + 1).map(x => x.no)), here = rest.slice(), work = nine.slice();
      const first = x => { while (x && here[0] !== x.spare && here.includes(x.spare)) here.push(here.shift()); }; first(turns[0]); turns.forEach((x, i) => { if (t > x.t1) { const k = work.indexOf(x.own); here[0] = x.own; work[k] = x.spare; if (t > (turns[i + 1]?.t1 ?? 1e12) - 1800) first(turns[i + 1]); } }); // the next one to go out stands on the beam that leads outside
      const one = (i, spot, spare) => { const j = OUTSIDE.indexOf(spot); return { no: ALL[i][0], tint: ALL[i][1], spare: !!spare, ...(typeof spot === 'number' ? { beam: spot } : { path: `WXS${spot}:NY`, s: info[`WXS${spot}:NY`].at[1], outside: j + 1 }) }; }, l = here.map((i, k) => one(i, KEEP[k], k < 3));
      for (const m of moves.out) if (t < m.at) l.push(one(m.i, m.spot)); for (const m of moves.home) if (t >= m.at) l.push(one(m.i, m.spot)); return l.filter(x => !out.has(x.no));
    },
    /* The work tractor, from when it leaves the shop until it is back. On its way: { path, s }, metres along a path. Once it is on the train (hooked),
       which end of it it is on, as that train's path counts: 1 in front, -1 behind */
    tractor(t) {
      const x = today(t).news.find(x => t >= x.tow.ts - 25 && t < x.tow.end); if (!x) return null; const w = x.tow, X = x.line === 'WDW_X', o = { x, no: x.own, hooked: t >= w.hook, end: path => (/S:NY/.test(path) ? (X && !w.late ? -1 : 1) : X && w.late ? -1 : 1) };
      const g = w.segs.findLast(g => t >= g.t0) || w.segs[0], T = g.t1 - g.t0, u = Math.min(1, Math.max(0, (t - g.t0) / T)), a = Math.min(.45, 22 / T), k = 1 / (1 - a), v = g.a + (g.b - g.a) * (u < a ? k * u * u / (2 * a) : u > 1 - a ? 1 - k * (1 - u) ** 2 / (2 * a) : k * (u - a / 2)); // the same way trains speed up and slow down
      return Object.assign(o, g.main ? { path: x.path, s: v } : g.over !== undefined && v > g.over ? { path: x.path, s: g.from - (v - g.over) } : { path: X ? 'WXF:NY' : 'WRF:NY', s: v });
    },
    // the drive home at night: { no, tint, from, at, ids }, from when each is on its way until it is in the shop
    homing: t => today(t).moves.home.map(m => ({ no: ALL[m.i][0], tint: ALL[m.i][1], from: m.from, at: m.at, spot: m.spot, ids: m.ids })).sort((a, b) => a.at - b.at),
    // which trains will come out in the morning, and in what order: today's, until the first has left the shop, and then tomorrow's
    dawn(t) {
      const now = Math.min(...today(t).moves.out.map(m => m.at)) > t, at = now ? t : t + 86400, l = today(at).moves.out.slice().sort((a, b) => a.at - b.at).map(m => ({ no: ALL[m.i][0], tint: ALL[m.i][1], fresh: m.i > 11, line: m.line, at: m.at })), date = serviceDay(at); return { today: now, date, first: l[0], list: l, lines: LINE.map(k => [k, l.filter(x => x.line === k)]), opens: dayStart(utcOf(date)) + hours(date).WDW_R[0] * 3600 };
    },
    leaving: t => today(t).moves.out.map(m => ({ no: ALL[m.i][0], tint: ALL[m.i][1], at: m.at })).sort((a, b) => a.at - b.at),
    // pretend breakdowns: the whole day's, the one going on now, and asking for one
    troubles: t => today(t).news, trouble: t => today(t).news.find(x => t >= x.t1 && t < x.bEnd + 90) || null,
    story: t => today(t).news.find(x => t >= x.t1 && t < x.shop.over + 60) || null, // the same, until the shop is done with it: it is back in service, or it stays
    may(t) { const h = hours(serviceDay(t)).WDW_R, t0 = dayStart(utcOf(serviceDay(t))); return t > t0 + h[0] * 3600 + 1500 && t < t0 + h[1] * 3600 - 3600 && !today(t).news.some(x => t > x.t1 - 60 && t < Math.max(x.bEnd + 420, x.shop.over + 90)); },
    // id: the train someone tapped, which stops wherever it is. Without one, whichever can stop first
    ask(t, id) { if (!this.may(t)) return null; const [, on, unit] = /^w([XR])(\d)/.exec(id || '') || []; if (id && !on) return null; const date = serviceDay(t), was = asked[date] || [], n = was.length, best = (on ? ['WDW_' + on] : ['WDW_X', 'WDW_R']).map(line => { asked[date] = [...was, { t: t + 26, line, r: 0, why: Math.floor(roll(n + 320, t) * 6), asked: true, ...(on ? { unit: +unit } : {}) }]; cache.delete(date); return [today(t).news.find(x => x.asked && x.t1 >= t + 5)?.t1 ?? 1e12, asked[date]]; }).sort((a, b) => a[0] - b[0])[0]; asked[date] = best[1]; cache.delete(date); return today(t).news.find(x => x.asked && x.t1 >= t + 5) || null; },
    // small delays: all of the day's, the ones going on now, and asking for one. It starts when that train is about to leave its next station
    delays: t => today(t).held, late: t => today(t).held.filter(h => t >= h.a && t < h.b),
    mayHold(t) { const h = hours(serviceDay(t)).WDW_R, t0 = dayStart(utcOf(serviceDay(t))); return t > t0 + h[0] * 3600 + 900 && t < t0 + h[1] * 3600 - 2700 && !today(t).held.some(x => x.asked && t < x.b) && !this.trouble(t); },
    hold(t, id) {
      if (!this.mayHold(t)) return null; const [, on, unit] = /^w([XRE])(\d)/.exec(id || '') || [], date = serviceDay(t), was = waits[date] || [], n = was.length; if (id && !on) return null;
      const best = (on ? ['WDW_' + on] : LINE).map(line => { waits[date] = [...was, { t: t + 4, line, secs: 150 + 30 * Math.floor(roll(n + 520, t) * 4), why: Math.floor(roll(n + 530, t) * SLOW.length), asked: true, ...(on ? { unit: +unit } : {}) }]; cache.delete(date); return [today(t).held.find(x => x.asked && x.a >= t)?.a ?? 1e12, waits[date]]; }).sort((a, b) => a[0] - b[0])[0];
      waits[date] = best[0] < 1e12 ? best[1] : was; cache.delete(date); return today(t).held.find(x => x.asked && x.a >= t) || null;
    },
    picks, parks: parkHours, line: u => LINE[Math.floor(u / 3)],
    stations, keys, seqs, info, spots, shapes, draw: net.draw, spurs: [...net.spurs, cross], laps,
    between(t0, t1) { const out = [], p = nyParts(t0); for (let u = Date.UTC(p.year, p.month - 1, p.day) - 864e5; u / 1000 < t1 + 864e2; u += 864e5) for (const tr of day(u)) if (tr.v < t1 && tr.end > t0) out.push(tr); return out; },
    // the same trains for the trip planner, with the Resort Line's laps joined in pairs
    trips(all) { const list = all.filter(x => !x.empty), by = new Map(list.map(x => [x.id, x])); return list.map(x => { const n = x.path === 'WR:NY' && by.get(x.then); return n ? { ...x, path: 'WR2:NY', arr: [...x.arr, ...n.arr.slice(1)], dep: [...x.dep.slice(0, -1), n.dep[0], ...n.dep.slice(1)] } : x; }); },
  };
}
