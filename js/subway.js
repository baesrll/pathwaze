// The subway: the MTA's timetable turned into the same kind of trains trains.js makes for PATH, plus the live feeds.
// A stopping pattern p becomes the path "S<p>:NY" (the direction the MTA calls north) or "S<p>:NJ" (south).
// A train on a detour, which no pattern covers, gets a path of its own, joined up from the track others use.
import { LINES } from './trains.js';
import { applyLive, dayStart, fields, nyParts, one, str, ymd } from './mnr.js';

// which lines each part of the live feed covers: if a part is missing, its lines follow the timetable
const PARTS = ['1 2 3 4 5 6 GS', 'A C E H FS', 'B D F M', 'G', 'J Z', 'N Q R W', 'L', '7', 'SI'].map(s => s.split(' ').map(r => 'S_' + r));
const HORIZON = 1500; // the live feeds list trains due to set off within about half an hour

export function subway(net, { from, to, special, runs, trips }) {
  const stations = {}, keys = net.stations.map((s, i) => { const k = 's' + i; stations[k] = { ...s, sys: 'SUB', z: s.z ? -12 : 0 }; return k; }), byStop = {};
  net.stations.forEach((s, i) => s.id.forEach(id => { byStop[id] = byStop[id + 'N'] = byStop[id + 'S'] = 's' + i; }));
  const paths = net.patterns.map((p, i) => ({ path: `S${i}:${p.n ? 'NY' : 'NJ'}`, line: p.l, shape: p.s, seq: p.k.map(k => 's' + k), at: p.d }));
  const seqs = Object.fromEntries(paths.map(p => [p.path, p.seq])), info = Object.fromEntries(paths.map(p => [p.path, p])), usual = {}, byLine = {};
  for (const [p, r] of trips) usual[paths[p].path] ??= r; for (const p of paths) (byLine[p.line + p.path.split(':')[1]] ||= []).push(p);

  // track between neighboring stops, for detours: from -> [{ to, shape, a, b }]
  const track = {};
  for (const p of paths) for (let i = 1; i < p.seq.length; i++) { const l = (track[p.seq[i - 1]] ||= []), a = p.at[i - 1], b = p.at[i]; if (!l.some(e => e.to === p.seq[i] && e.shape === p.shape)) l.push({ to: p.seq[i], shape: p.shape, a, b, line: p.line }); }
  function route(a, b, line) { // the shortest way from one stop to another, preferring the line's own track
    const best = { [a]: 0 }, via = {}, todo = [a], used = new Set();
    while (todo.length) {
      let m = 0; for (let i = 1; i < todo.length; i++) if (best[todo[i]] < best[todo[m]]) m = i;
      const k = todo.splice(m, 1)[0]; if (k === b) break; if (used.has(k)) continue; used.add(k);
      for (const e of track[k] || []) { const d = best[k] + (e.b - e.a) * (e.line === line ? 1 : 1.05); if (d < (best[e.to] ?? 30000)) { best[e.to] = d; via[e.to] = { ...e, from: k }; todo.push(e.to); } }
    }
    if (!via[b]) return null; const out = []; for (let k = b; k !== a; k = via[k].from) out.unshift(via[k]); return out;
  }
  const detours = new Map();
  function detour(line, dir, seq) {
    const id = line + dir + seq.join(); if (detours.has(id)) return detours.get(id);
    const legs = []; for (let i = 1; i < seq.length; i++) { const r = route(seq[i - 1], seq[i], line); if (!r) { detours.set(id, null); return null; } legs.push(r); }
    const p = { path: `D${detours.size}${line}:${dir}`, line, seq, legs }; detours.set(id, p); seqs[p.path] = seq; info[p.path] = p; return p;
  }

  // where each station falls along its line, 0 at the south end and 1 at the north
  const spots = {};
  for (const line of new Set(paths.map(p => p.line))) {
    const own = paths.filter(p => p.line === line && p.path.endsWith('NY')).sort((a, b) => b.at.at(-1) - a.at.at(-1) || b.seq.length - a.seq.length), pos = {}; if (!own.length) continue;
    own[0].seq.forEach((k, i) => (pos[k] = own[0].at[i]));
    for (let round = 0; round < 3; round++) for (const p of own) { const i = p.seq.findIndex(k => k in pos); if (i >= 0) p.seq.forEach((k, j) => (pos[k] ??= pos[p.seq[i]] + p.at[j] - p.at[i])); }
    const lo = Math.min(...Object.values(pos)), hi = Math.max(...Object.values(pos)); for (const k in pos) pos[k] = (pos[k] - lo) / (hi - lo); spots[line] = pos;
  }

  const starts = trips.map(t => { let v = 0; return t[3].map(d => (v += d) * 30); }), made = new Map(), days = new Map();
  const service = date => special[date] ?? [2, 0, 0, 0, 0, 0, 1][new Date(Date.UTC(+date.slice(0, 4), +date.slice(4, 6) - 1, +date.slice(6))).getUTCDay()]; // past the last published day, the usual week
  const timing = (r, n) => { const sa = [0], sd = [0], run = runs[r]; for (let i = 1; i < n; i++) { sd[i] = sd[i - 1] + run[i - 1] * 30; const stay = i < n - 1 ? Math.min(20, run[i - 1] * 9) : 0; sa[i] = sd[i] - stay; } return { sa, sd }; };
  const shift = (a, v) => a.map(x => x + v);
  const train = (w, v, r) => { const { sa, sd } = timing(r, w.seq.length), a = shift(sa, v), d = shift(sd, v); return { id: `${w.path.split(':')[1]}${w.line}-${Math.round(v / 30)}-${w.path.split(':')[0]}`, sys: 'SUB', path: w.path, line: w.line, v, sa: a, sd: d, arr: a, dep: d, live: false, cars: LINES[w.line].cars }; };
  const gone = new Map(); // when each live train was first seen heading for its next stop. Without this, every update would put a late train back at the stop behind it
  const self = {
    stations, keys, seqs, info, spots, byStop, shapes: net.shapes, draw: net.draw, walks: net.walks.map(([a, b, t]) => ['s' + a, 's' + b, t]), from, to,
    // every train running, or due out, between t0 and t1
    between(t0, t1) {
      const out = [], p = nyParts(t0), keep = new Map();
      for (let u = Date.UTC(p.year, p.month - 1, p.day) - 864e5; u / 1000 < t1 + 864e2; u += 864e5) {
        const date = ymd(new Date(u)), on = service(date); if (!days.has(date)) days.set(date, dayStart(u)); const t = days.get(date);
        trips.forEach(([p, r, day], i) => {
          if (day !== on) return; const list = starts[i], long = 9000; let a = 0, b = list.length; while (a < b) { const m = (a + b) >> 1; t + list[m] < t0 - long ? a = m + 1 : b = m; }
          for (; a < list.length && t + list[a] < t1; a++) { const id = date + i + '.' + a, x = made.get(id) || train(paths[p], t + list[a], r); if (x.sa.at(-1) + 600 > t0) { keep.set(id, x); out.push(x); } }
        });
      }
      made.clear(); for (const [k, x] of keep) made.set(k, x); return out;
    },
    // the timetable with the live trains put in. Returns the trains and how many are live.
    merge(sched, feed, now) {
      const live = new Set(PARTS.filter(ls => ls.some(l => feed.lines.has(l))).flat()), by = {}, taken = new Set(), out = [];
      for (const x of sched) (by[x.line + x.path.split(':')[1]] ||= []).push(x);
      for (const [k, x] of gone) if (now - x.seen > 1800) gone.delete(k);
      for (const r of feed.trains) {
        const h = gone.get(r.id); if (h?.id === r.stops[0].id && h.t <= now) h.seen = now; else gone.set(r.id, { id: r.stops[0].id, t: now, seen: now });
        const first = r.stops[0], dir = r.north ? 'NY' : 'NJ', key = r.line + dir, stops = r.stops.map(s => byStop[s.id]).filter((k, i, a) => k && k !== a[i - 1]); if (stops.length < 1 || !LINES[r.line]) continue;
        const day = Date.UTC(+r.start.slice(0, 4), +r.start.slice(4, 6) - 1, +r.start.slice(6)), when = first.arr || first.dep;
        const v = [-1, 0, 1].map(d => dayStart(day + d * 864e5) + r.origin * .6).filter(x => x < when + 900).at(-1) ?? when; // the feeds don't agree on which day a train after midnight belongs to
        const mate = (by[key] || []).filter(x => !taken.has(x.id) && Math.abs(x.v - v) < 200).sort((a, b) => Math.abs(a.v - v) - Math.abs(b.v - v) || (seqs[b.path].at(-1) === stops.at(-1)) - (seqs[a.path].at(-1) === stops.at(-1)))[0];
        if (mate) taken.add(mate.id);
        // the stops ahead, plus the ones already behind it
        const ends = (seq, i) => i >= 0 && seq.length - i === stops.length && stops.every((k, j) => seq[i + j] === k);
        let w = mate && ends(seqs[mate.path], seqs[mate.path].indexOf(stops[0])) ? info[mate.path] : null;
        if (!w) {
          const own = byLine[key] || []; w = own.filter(p => ends(p.seq, p.seq.indexOf(stops[0]))).sort((a, b) => b.seq.length - a.seq.length)[0];
          if (!w) {
            const past = [mate && info[mate.path], ...own].filter(Boolean).map(p => [p, p.seq.indexOf(stops[0])]).find(([, i]) => i > 0), before = past ? past[0].seq.slice(0, past[1]).filter(k => !stops.includes(k)) : [];
            if (before.length + stops.length < 2) continue; w = detour(r.line, dir, [...before, ...stops]); if (!w) continue;
          }
        }
        const n = w.seq.length, j = w.seq.indexOf(stops[0]); let base;
        if (mate && w.path === mate.path) base = mate; else {
          let run = usual[w.path] !== undefined && timing(usual[w.path], n);
          if (!run) { const sa = [0], sd = [0]; for (let i = 1; i < n; i++) { sa[i] = sd[i - 1] + 25 + w.legs[i - 1].reduce((t, e) => t + e.b - e.a, 0) / 11; sd[i] = sa[i] + (i < n - 1 ? 20 : 0); } run = { sa, sd }; }
          const start = j ? when - run.sa[j] : v; base = { sys: 'SUB', path: w.path, line: r.line, v: start, sa: shift(run.sa, start), sd: shift(run.sd, start), cars: LINES[r.line].cars };
        }
        const x = applyLive(base, { stops: Object.fromEntries(r.stops.map(s => [s.id, s])) }, w.seq, byStop, now, gone.get(r.id).t); if (!x.live) continue;
        x.id = mate ? mate.id : `${key}-${Math.round(v / 30)}`; if (taken.has(x.id) && !mate) x.id += 'b'; taken.add(x.id); x.v = base.v; x.cars = LINES[r.line].cars;
        const wait = r.at && byStop[r.at] === w.seq[j] ? now + 8 : j === 0 && !r.set ? now + 60 : 0; // standing in a station, or no train has been put on this trip yet
        if (wait > x.dep[j]) { x.dep = [...x.dep]; x.arr = [...x.arr]; x.dep[j] = wait; for (let i = j + 1; i < n; i++) { if (x.arr[i] >= x.dep[i - 1] + 20) break; x.arr[i] = x.dep[i - 1] + 20; x.dep[i] = Math.max(x.dep[i], x.arr[i]); } }
        out.push(x);
      }
      const count = out.length;
      for (const x of sched) if (!taken.has(x.id) && (!live.has(x.line) || x.v > feed.at + HORIZON)) out.push(x);
      return { trains: out, live: count };
    },
  };
  return self;
}

// The eight feeds, one after another in one piece of data -> { at, lines, trains: [{ line, north, origin, start, set, at, stops: [{ id, arr, dep }] }] }
export function parseSubway(bytes) {
  const out = { at: 0, lines: new Set(), trains: [] }, at = {};
  for (const [n, v] of fields(bytes)) {
    if (n === 1) out.at = Math.max(out.at, one(v, 3) || 0); if (n !== 2) continue;
    for (const [k, e] of fields(v)) {
      if (k === 4 && one(e, 4) === 1) at[str(one(e, 1), 1) + str(one(e, 1), 3)] = str(e, 7); // standing at this stop
      if (k !== 3) continue; const t = one(e, 1), id = str(t, 1), own = one(t, 1001), line = 'S_' + str(t, 5).replace(/X$/, ''), m = /^(-?\d+)_.*?\.\.?([NS])/.exec(id); if (!LINES[line] || !m) continue;
      const stops = []; for (const [q, y] of fields(e)) if (q === 2) { const a = one(y, 2), d = one(y, 3), arr = a && one(a, 2), dep = d && one(d, 2); if (arr || dep) stops.push({ id: str(y, 4), arr: arr || dep, dep: dep || arr }); }
      out.lines.add(line); if (stops.length) out.trains.push({ line, north: m[2] === 'N', origin: +m[1], start: str(t, 3), set: !!(own && one(own, 2)), id: id + str(t, 3), stops });
    }
  }
  // the feeds keep listing some trips long after they ended, and some that never ran
  const old = out.at - 600; out.trains = out.trains.filter(r => r.stops.at(-1).arr > old && (r.set || r.stops[0].dep > old));
  for (const r of out.trains) r.at = at[r.id]; return out;
}
