// Metro-North: the MTA's timetable, turned into the same kind of trains trains.js makes for PATH, plus its live feed.
// A stopping pattern p becomes the path "M<p>:NY" (toward Grand Central) or "M<p>:NJ" (away from it).
// Trains also carry their number, the timetable's own times (sa, sd) and what they are made of (kind, cars).
import { LINES, locate } from './trains.js';

const nyFmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
export const nyParts = t => Object.fromEntries(nyFmt.formatToParts(t * 1000).map(p => [p.type, +p.value]));
export const ymd = d => d.toISOString().slice(0, 10).replaceAll('-', '');
// Timetable times count from noon minus 12 hours, which keeps them right when the clocks change.
export function dayStart(utcDay) {
  const noon = utcDay / 1000 + 43200; let t = noon;
  for (let i = 0; i < 2; i++) { const p = nyParts(t); t += noon - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) / 1000; }
  return t - 43200;
}
// Past these stations there is no third rail or overhead wire in use, so a locomotive pulls the train.
const DIESEL = /^(Cortlandt|Peekskill|Manitou|Garrison|Cold Spring|Beacon|New Hamburg|Poughkeepsie|Patterson|Pawling|Appalachian Trail|Harlem Valley-Wingdale|Dover Plains|Tenmile River|Wassaic)$/;

export const metroNorth = (net, times) => timetable(net, times, {
  sys: 'MN', key: 'm', letter: 'M', deep: s => (s.y < 6600 && s.x < 9500 ? -14 : 0), pattern: p => ({ loco: p.l === 'MN_DAN' || p.k.some(k => DIESEL.test(net.stations[k].name)) }),
  train: (w, L) => ({ loco: w.loco, cars: w.loco ? (w.line === 'MN_DAN' || w.seq.length < 8 ? 5 : 7) : L.cars }),
});
// Any railroad's timetable, from the files tools/metro_north.py and tools/nj_transit.py make.
// o: sys; key, letter: how its stations and paths are named; deep(station): metres below ground; pattern(p), train(pattern, line, number): what is special about them
export function timetable(net, { days, runs, sets, trips }, o) {
  const stations = {}, keys = net.stations.map((s, i) => { const k = o.key + i; stations[k] = { ...s, sys: o.sys, z: o.deep(s) }; return k; });
  const byStop = Object.fromEntries(net.stations.map((s, i) => [s.id, o.key + i]));
  const paths = net.patterns.map((p, i) => ({ path: `${o.letter}${i}:${p.in ? 'NY' : 'NJ'}`, line: p.l, shape: p.s, seq: p.k.map(k => o.key + k), at: p.d, ...o.pattern?.(p) }));
  const seqs = Object.fromEntries(paths.map(p => [p.path, p.seq])), info = Object.fromEntries(paths.map(p => [p.path, p]));

  // where each station falls along its line, 0 at the outer end and 1 at the Manhattan end
  const spots = {};
  for (const line of new Set(paths.map(p => p.line))) {
    const own = paths.filter(p => p.line === line && p.path.endsWith('NY')).sort((a, b) => b.at.at(-1) - a.at.at(-1) || b.seq.length - a.seq.length), pos = {};
    own[0].seq.forEach((k, i) => (pos[k] = own[0].at[i]));
    for (let round = 0; round < 3; round++) for (const p of own) { const i = p.seq.findIndex(k => k in pos); if (i >= 0) p.seq.forEach((k, j) => (pos[k] ??= pos[p.seq[i]] + p.at[j] - p.at[i])); }
    const lo = Math.min(...Object.values(pos)), hi = Math.max(...Object.values(pos)); for (const k in pos) pos[k] = (pos[k] - lo) / (hi - lo); spots[line] = pos;
  }

  const dates = Object.keys(days).sort(), cache = new Map(), weekday = s => new Date(Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6))).getUTCDay();
  // past the end of the published timetable, use its last matching weekday
  const services = (date, wd) => days[date] || (date > dates.at(-1) ? days[dates.findLast(d => weekday(d) === wd)] : null) || [];
  function day(utcDay) {
    const d = new Date(utcDay), date = ymd(d); if (cache.has(date)) return cache.get(date);
    const on = new Set(services(date, d.getUTCDay())), t0 = dayStart(utcDay), out = [];
    trips.forEach(([p, no, start, r, set], i) => {
      if (!sets[set].some(s => on.has(s))) return; const v = t0 + start, run = runs[r], sa = [], sd = [], w = paths[p], L = LINES[w.line];
      for (let j = 0; j < run.length; j += 2) { sa.push(v + run[j]); sd.push(v + run[j] + Math.max(run[j + 1], j ? 30 : 0)); }
      out.push({ id: `${o.sys === 'MN' ? '' : o.letter}${date}-${i}`, no, sys: o.sys, path: w.path, line: w.line, v, sa, sd, arr: sa, dep: sd, live: false, late: 0, ...o.train(w, L, no) });
    });
    if (cache.size > 4) cache.clear(); cache.set(date, out); return out;
  }
  return {
    stations, keys, seqs, info, spots, byStop, shapes: net.shapes, draw: net.draw, last: dates.at(-1),
    // how many trains the timetable has for the day t falls in; a railroad's day runs until about 3 am
    daily(t) { const p = nyParts(t - 10800); return day(Date.UTC(p.year, p.month - 1, p.day)).length; },
    // every train running, or due out, between t0 and t1
    between(t0, t1) {
      const out = [], p = nyParts(t0);
      for (let u = Date.UTC(p.year, p.month - 1, p.day) - 864e5; u / 1000 < t1 + 864e2; u += 864e5) for (const tr of day(u)) if (tr.v < t1 && tr.sa.at(-1) + 5400 > t0) out.push(tr);
      return out;
    },
  };
}

/* ---------- live feed (GTFS-realtime, a protocol buffer) ---------- */

const text = new TextDecoder();
export function* fields(b) { // -> [field number, value]: numbers for plain fields, bytes for nested ones
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength); let i = 0;
  const varint = () => { let r = 0, m = 1, c; do { c = b[i++]; r += (c & 127) * m; m *= 128; } while (c > 127); return r; };
  while (i < b.length) {
    const tag = varint(), n = Math.floor(tag / 8), w = tag & 7;
    if (w === 0) yield [n, varint()]; else if (w === 1) { yield [n, v.getFloat64(i, true)]; i += 8; } else if (w === 5) { yield [n, v.getFloat32(i, true)]; i += 4; }
    else if (w === 2) { const len = varint(); yield [n, b.subarray(i, i + len)]; i += len; } else throw new Error('not a feed');
  }
}
export const one = (b, n) => { for (const [k, v] of fields(b)) if (k === n) return v; };
export const str = (b, n) => { const v = b && one(b, n); return v ? text.decode(v) : ''; };

// -> { at, trains: [{ no, trip, start, stops: { stopId: { arr, dep } }, lat, lon, seen, gone }] }
export function parseLive(bytes) {
  const out = { at: 0, trains: [] };
  for (const [n, v] of fields(bytes)) {
    if (n === 1) out.at = one(v, 3) || 0;
    if (n !== 2) continue;
    const r = { id: '', no: '', trip: '', start: '', stops: {} };
    for (const [k, e] of fields(v)) {
      if (k === 1) r.id = text.decode(e);
      if (k === 3) for (const [f, x] of fields(e)) {
        if (f === 1) { r.trip = str(x, 1); r.start = str(x, 3); r.gone = one(x, 4) === 3; } if (f === 3) r.no = str(x, 2) || str(x, 1);
        if (f === 2) { const id = str(x, 4), a = one(x, 2), d = one(x, 3); if (one(x, 5) === 1) (r.skip ||= []).push(id); else r.stops[id] = { arr: a && one(a, 2), dep: d && one(d, 2) }; }
      }
      if (k === 4) for (const [f, x] of fields(e)) { if (f === 1 && !r.trip) { r.trip = str(x, 1); r.start = str(x, 3); r.route = str(x, 5); r.begin = str(x, 2); } if (f === 8) r.no ||= str(x, 2) || str(x, 1); if (f === 2) { r.lat = one(x, 1); r.lon = one(x, 2); } if (f === 5) r.seen = x; }
    }
    if (Object.keys(r.stops).length || r.lat) out.trains.push(r);
  }
  return out;
}

// The same train with its times moved to the feed's predictions. Stops the feed no longer lists have been passed.
export function applyLive(tr, r, seq, byStop, now, left = now) { // left: when it was first seen to have left the stop behind it
  const n = seq.length, { sa, sd } = tr, at = {}; for (const id in r.stops) { const i = seq.indexOf(byStop[id]); if (i >= 0) at[i] = r.stops[id]; }
  const known = Object.keys(at).map(Number).filter(i => at[i].arr || at[i].dep).sort((a, b) => a - b); if (!known.length) return tr;
  const arr = [], dep = [], j = known[0], time = i => at[i] && (at[i].arr || at[i].dep);
  for (let i = j; i < n; i++) {
    arr[i] = time(i) || dep[i - 1] + Math.max(30, sa[i] - sd[i - 1]); if (i > j) arr[i] = Math.max(arr[i], dep[i - 1] + 20);
    dep[i] = Math.max((at[i] && at[i].dep) || arr[i] + (i ? sd[i] - sa[i] : 0), arr[i]);
  }
  for (let i = j - 1; i >= 0; i--) { // already behind it
    dep[i] = Math.min(sd[i] + Math.max(0, arr[j] - sa[j]), arr[i + 1] - 20, i === j - 1 ? Math.min(left, now) : Infinity); arr[i] = Math.min(dep[i], i ? dep[i] - (sd[i] - sa[i]) : dep[i]);
  }
  const k = arr.findIndex(a => a > now), q = k < 0 ? n - 1 : k;
  return { ...tr, arr, dep, live: true, late: Math.round((q ? arr[q] - sa[q] : dep[0] - sd[0])) };
}

// Move a train to where its GPS says it is, keeping the feed's arrival times. track: { x, y, s, at } along its path.
export function applyGps(tr, r, track, X, Y, now) {
  const { x, y, s, at } = track, n = at.length; let best = [400, -1]; // further than this from the track is not believable
  for (let i = 1; i < x.length; i++) {
    const dx = x[i] - x[i - 1], dy = y[i] - y[i - 1], f = Math.min(1, Math.max(0, ((X - x[i - 1]) * dx + (Y - y[i - 1]) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(x[i - 1] + dx * f - X, y[i - 1] + dy * f - Y);
    if (d < best[0]) best = [d, s[i - 1] + (s[i] - s[i - 1]) * f];
  }
  const p = best[1]; if (p < 0 || p <= at[0] + 150 || p >= at[n - 1] - 150) return tr; // unknown, or still at either end
  let i = 0; while (i < n - 2 && at[i + 1] <= p) i++;
  const f = (p - at[i]) / (at[i + 1] - at[i]), due = tr.dep[i] + (tr.arr[i + 1] - tr.dep[i]) * f; if (due - now > 600 || now - due > 1200) return tr; // a wrong position, or an old one: trains run late, but hardly ever early
  const l = locate(tr, now), stop = at[l.next]; if (l.stopped && Math.abs(stop - p) < 250) return tr; // standing in the station
  const arr = [...tr.arr], dep = [...tr.dep], left = at[i + 1] - p;
  arr[i + 1] = Math.max(arr[i + 1], now + 5 + left / 40); // no faster than 90 mph
  // choose the departure that puts it exactly here now: locate() run backwards
  let T = Math.max(60, arr[i + 1] - dep[i]);
  for (let k = 0; k < 4; k++) { const a = Math.min(.45, 22 / T), q = 1 / (1 - a), e = q * a / 2, u = f < e ? Math.sqrt(2 * a * f / q) : f > 1 - e ? 1 - Math.sqrt(2 * a * (1 - f) / q) : f / q + a / 2; T = Math.max(1, (arr[i + 1] - now) / Math.max(.004, 1 - u)); }
  dep[i] = arr[i + 1] - T; arr[i] = Math.min(arr[i], dep[i]); for (let j = i - 1; j >= 0; j--) { dep[j] = Math.min(dep[j], arr[j + 1] - 20); arr[j] = Math.min(arr[j], dep[j]); }
  for (let j = i + 1; j < n; j++) { if (j > i + 1) arr[j] = Math.max(arr[j], dep[j - 1] + 20); dep[j] = Math.max(dep[j], arr[j] + (j < n - 1 ? 20 : 0)); }
  return { ...tr, arr, dep, gps: true, late: Math.round(arr[i + 1] - tr.sa[i + 1]) };
}

// spot: { track(path), xy(lat, lon) }, needed to use GPS positions
export function mergeLive(trains, feed, mn, now, spot) {
  const by = new Map(); for (const tr of trains) by.has(tr.no) ? by.get(tr.no).push(tr) : by.set(tr.no, [tr]);
  const got = new Map(), gone = new Set();
  for (const r of feed.trains) {
    const want = [r.no, r.id, r.trip].flatMap(s => [s, s.replace(/^0+/, '')]).find(s => by.has(s)); if (!want) continue;
    const first = Math.min(...Object.values(r.stops).map(s => s.arr || s.dep || Infinity)), when = Number.isFinite(first) ? first : now;
    const tr = by.get(want).map(x => [Math.max(0, x.v - 3600 - when, when - x.sa.at(-1) - 14400), Math.abs(x.v - when), x]).filter(x => x[0] === 0).sort((a, b) => a[1] - b[1])[0]?.[2]; if (!tr) continue;
    if (r.gone) gone.add(tr.id); else {
      let x = applyLive(tr, r, mn.seqs[tr.path], mn.byStop, now);
      if (spot && r.lat && x.live && now > x.dep[0] && now < x.arr.at(-1)) x = applyGps(x, r, spot.track(tr.path), ...spot.xy(r.lat, r.lon), now);
      got.set(tr.id, x);
    }
  }
  return { trains: trains.filter(tr => !gone.has(tr.id)).map(tr => got.get(tr.id) || tr), matched: got.size };
}
