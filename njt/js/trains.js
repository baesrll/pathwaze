// Train engine. A train is {id, no, k, line, v, arr[], dep[], sa[], sd[], live, late}: k indexes its stopping
// pattern, arr/dep are epoch seconds at each stop, and sa/sd are the timetable's own times.

export const LINES = {
  NEC:   { name: 'Northeast Corridor', color: '#e8474d', cars: 10, find: 'nec trenton new york' },
  NJCL:  { name: 'North Jersey Coast', color: '#1fb1ea', cars: 8, find: 'njcl shore long branch bay head' },
  RARV:  { name: 'Raritan Valley', color: '#f2a537', cars: 7, find: 'rvl high bridge' },
  MNE:   { name: 'Morristown', color: '#10b45a', cars: 8, find: 'morris & essex m&e dover' },
  MNEG:  { name: 'Gladstone Branch', color: '#a9d8b0', cars: 6, find: 'morris & essex m&e' },
  BNTN:  { name: 'Montclair-Boonton', color: '#f07c6b', cars: 7, find: 'hackettstown' },
  MNBN:  { name: 'Main/Bergen County', color: '#ffd411', cars: 7, find: 'suffern' },
  MNBNP: { name: 'Port Jervis', color: '#fff0a3', cars: 6, find: 'metro-north' },
  PASC:  { name: 'Pascack Valley', color: '#c86fd1', cars: 6, find: 'spring valley' },
  PRIN:  { name: 'Princeton Shuttle', color: '#e8474d', cars: 2, find: 'dinky' },
  ATLC:  { name: 'Atlantic City', color: '#4b8bf0', cars: 5, find: 'acrl philadelphia' },
  MRL:   { name: 'Meadowlands', color: '#d6bf86', cars: 8, find: 'metlife stadium giants jets event', event: true },
};

const nyFmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
const ny = t => Object.fromEntries(nyFmt.formatToParts(t * 1000).map(p => [p.type, +p.value]));
const ymd = d => d.toISOString().slice(0, 10).replaceAll('-', '');
// Timetable times count from noon minus 12 hours, which keeps them right when the clocks change.
function dayStart(utcDay) {
  const noon = utcDay / 1000 + 43200; let t = noon;
  for (let i = 0; i < 2; i++) { const p = ny(t); t += noon - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) / 1000; }
  return t - 43200;
}

export function timetable(data) {
  const { patterns, runs, trips, days } = data, dates = Object.keys(days).sort(), cache = new Map();
  const weekday = s => new Date(Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6))).getUTCDay();
  // past the end of the published timetable, use its last matching weekday
  const services = (date, wd) => days[date] || (date > dates.at(-1) ? days[dates.findLast(d => weekday(d) === wd)] : null) || [];
  function day(utcDay) {
    const d = new Date(utcDay), date = ymd(d); if (cache.has(date)) return cache.get(date);
    const on = new Set(services(date, d.getUTCDay())), t0 = dayStart(utcDay), out = [];
    trips.forEach(([k, no, sv, start, r], i) => {
      if (!on.has(sv)) return; const v = t0 + start, run = runs[r], sa = [], sd = [];
      for (let j = 0; j < run.length; j += 2) { sa.push(v + run[j]); sd.push(v + run[j] + run[j + 1]); }
      out.push({ id: `${date}-${i}`, no: no.replace(/^0+/, ''), k, line: patterns[k].l, v, sa, sd, arr: sa, dep: sd, live: false, late: 0 });
    });
    if (cache.size > 4) cache.clear(); cache.set(date, out); return out;
  }
  return {
    patterns, first: dates[0], last: dates.at(-1),
    stale: t => { const p = ny(t); return ymd(new Date(Date.UTC(p.year, p.month - 1, p.day))) > dates.at(-1); },
    // every train running, or due out, between t0 and t1
    between(t0, t1) {
      const out = [], p = ny(t0);
      for (let u = Date.UTC(p.year, p.month - 1, p.day) - 864e5; u / 1000 < t1 + 864e2; u += 864e5) for (const tr of day(u)) if (tr.v < t1 && tr.sa.at(-1) + 5400 > t0) out.push(tr);
      return out;
    },
  };
}

// Distance along the track, in metres, and the stops either side, for a train at time t.
export function locate(tr, t, d) {
  const { arr, dep } = tr, n = arr.length;
  if (t < dep[0]) return { s: d[0], leg: 0, f: 0, next: 0, stopped: true };
  for (let i = 0; i < n - 1; i++) {
    if (t < arr[i + 1]) {
      const T = Math.max(1, arr[i + 1] - dep[i]), u = Math.max(0, (t - dep[i]) / T);
      const a = Math.min(.45, 40 / T), q = 1 / (1 - a); // accelerate, cruise, brake
      const f = u < a ? q * u * u / (2 * a) : u > 1 - a ? 1 - q * (1 - u) ** 2 / (2 * a) : q * (u - a / 2);
      return { s: d[i] + (d[i + 1] - d[i]) * f, leg: i, f, next: i + 1, stopped: false };
    }
    if (t < dep[i + 1] && i + 1 < n - 1) return { s: d[i + 1], leg: i + 1, f: 0, next: i + 1, stopped: true };
  }
  return { s: d[n - 1], leg: n - 2, f: 1, next: n - 1, stopped: true };
}
export const visible = (tr, t) => t > tr.dep[0] - 240 && t < tr.arr.at(-1) + 90;

// Timetable time at which a train should be s metres along its track.
function due(tr, s, d) {
  const n = d.length; if (s <= d[0] + 60) return tr.sd[0]; if (s >= d[n - 1] - 60) return tr.sa[n - 1];
  let i = 0; while (i < n - 2 && d[i + 1] <= s) i++;
  const f = (s - d[i]) / (d[i + 1] - d[i]), T = tr.sa[i + 1] - tr.sd[i], a = Math.min(.45, 40 / Math.max(1, T)), q = 1 / (1 - a), e = q * a / 2; // locate() run backwards
  const u = f < e ? Math.sqrt(2 * a * f / q) : f > 1 - e ? 1 - Math.sqrt(2 * a * (1 - f) / q) : f / q + a / 2;
  return tr.sd[i] + T * u;
}

// One live report -> the same train with times shifted to match where it really is.
// track: { d, project(lat, lon) -> { s, off } } for the train's pattern.
const AT = 250; // within this many metres of a stop counts as standing there
export function applyReport(tr, r, track, now) {
  const { sa, sd } = tr, d = track.d, n = sa.length, at = Math.min(r.at ?? now, now), arr = [], dep = [];
  const p = r.lat && r.lon ? track.project(r.lat, r.lon) : null, seen = p && p.off < 700 ? p.s : null;
  let off = r.late ?? 0, here = -1, next; // off: seconds behind the timetable; here: the stop it is standing at
  if (seen !== null) {
    here = d.findIndex(q => Math.abs(q - seen) < AT); next = here >= 0 ? here + 1 : d.findIndex(q => q > seen);
    if (here < 0) { const g = at - due(tr, seen, d); if (r.late == null || Math.abs(g - r.late) < 600) off = g; }
    else if (at > sd[here]) off = at - sd[here]; else off = Math.min(0, at - sa[here]);
    if (next < 0) next = n - 1;
  } else { next = sa.findIndex(t => t + off > now); if (next < 0) next = n - 1; if (at < sd[0]) { here = 0; next = 1; off = Math.max(0, off); } }
  if (here === 0 && at < sd[0]) off = Math.max(0, r.late ?? 0); // not out yet
  for (let i = 0; i < n; i++) {
    if (i < next) { arr[i] = sa[i] + off; dep[i] = i === here ? Math.max(sd[i] + Math.max(0, off), at < sd[i] ? 0 : at + 20) : sd[i] + off; continue; }
    arr[i] = i === next && here < 0 ? sa[i] + off : dep[i - 1] + sa[i] - sd[i - 1];
    dep[i] = Math.max(sd[i], arr[i] + (arr[i] < sa[i] ? 20 : sd[i] - sa[i])); // never leaves a station ahead of the timetable
  }
  const k = Math.min(here >= 0 && here < n - 1 ? here + 1 : next, n - 1);
  return { ...tr, arr, dep, live: true, late: Math.round(arr[k] - sa[k]), at };
}

// Match reports to timetable trains by train number.
export function merge(trains, reports, trackOf, now) {
  const by = new Map(); for (const tr of trains) by.has(tr.no) ? by.get(tr.no).push(tr) : by.set(tr.no, [tr]);
  const got = new Map(); let extra = 0;
  for (const r of reports) {
    if (r.at && now - r.at > 900) continue;
    const near = (by.get(r.no.replace(/^0+/, '')) || []).filter(tr => now > tr.v - 3600 && now < tr.sa.at(-1) + 14400).sort((a, b) => Math.abs(a.v - (r.out ?? now)) - Math.abs(b.v - (r.out ?? now)))[0];
    if (near) got.set(near.id, applyReport(near, r, trackOf(near.k), now)); else extra++;
  }
  return { trains: trains.map(tr => got.get(tr.id) || tr), matched: got.size, extra };
}

/* ---------- trip planner: earliest arrival over real departures ---------- */

function connections(trains, patterns, t0) {
  const con = [];
  for (const tr of trains) { const k = patterns[tr.k].k; for (let i = 0; i < k.length - 1; i++) if (tr.dep[i] >= t0) con.push({ tr, i, a: k[i], b: k[i + 1], dep: tr.dep[i], arr: tr.arr[i + 1] }); }
  return con.sort((a, b) => a.dep - b.dep || a.arr - b.arr);
}
function plan(con, from, to, t0, change) {
  const best = { [from]: t0 - change }, link = {}, board = new Map();
  for (const c of con) {
    if (c.dep < t0) continue; if (c.dep >= (best[to] ?? Infinity)) break;
    if (!board.has(c.tr.id) && (best[c.a] ?? Infinity) + change <= c.dep) board.set(c.tr.id, c);
    if (board.has(c.tr.id) && c.arr < (best[c.b] ?? Infinity)) { best[c.b] = c.arr; link[c.b] = [board.get(c.tr.id), c]; }
  }
  if (!link[to]) return null;
  const legs = [];
  for (let at = to; at !== from;) { const [a, b] = link[at]; legs.unshift({ train: a.tr, from: a.a, to: b.b, dep: a.dep, arr: b.arr }); at = a.a; }
  return legs;
}
export function options(trains, patterns, from, to, t0, n = 4, change = 300) {
  const con = connections(trains, patterns, t0), out = []; let t = t0;
  while (out.length < n) {
    const legs = plan(con, from, to, t, change); if (!legs) break;
    const later = plan(con, from, to, legs[0].dep + 1, change); t = legs[0].dep + 1;
    if (later && later.at(-1).arr <= legs.at(-1).arr) continue; // leaves earlier, gets there no sooner
    out.push(legs);
  }
  return out;
}
