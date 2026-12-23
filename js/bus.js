// NJ Transit's buses in Hudson County and Newark and to Manhattan, from the timetable, plus their live positions.
// They load only when the Buses tab is opened. A route's stopping pattern p becomes the path "B<p>:NY" or "B<p>:NJ", its two directions.
import { LINES } from './trains.js';
import { nyParts, ymd, dayStart } from './mnr.js';
import { nearest, applyReport } from './njt.js';

const COLORS = ['#1f5fc4', '#b3372e', '#0b7a5b', '#8a3fa0', '#b8540d', '#16718f', '#a22c69', '#4a7019', '#5b4fc0', '#8a5a14'];

export const HUBS = [[/^Port Authority/, 'port-authority'], [/^Newark Penn/, 'newark-penn-station'], [/^Journal Square/, 'journal-square'], [/^Hoboken Terminal/, 'hoboken-terminal'], [/^Irvington Bus/, 'irvington-bus-terminal'], [/^Hackensack Bus/, 'hackensack-bus-terminal'], [/^Livingston Mall/, 'livingston-mall'], [/^Willowbrook Mall/, 'willowbrook-mall'], [/^Newport Centre/, 'newport-centre-mall'], [/^Secaucus Junction/, 'secaucus-junction'], [/^Jersey Gardens/, 'jersey-gardens'], [/^Ivy Hill Loop/, 'ivy-hill-loop'], [/^Branch Brook Park/, 'branch-brook-park'], [/^Broadway Bus/, 'broadway-bus-terminal']]; // the big stops that Hudson and the AI radio can say

export function njBuses(net, { days, runs, sets, trips, ids }) {
  net.routes.forEach((r, i) => (LINES['B_' + r] ||= { name: 'Route ' + r, short: r, badge: r, colors: [COLORS[i % COLORS.length]], on: '#fff', sys: 'BUS', cars: 1 }));
  LINES.B_ALL ||= { name: 'NJ Transit buses', short: '', colors: ['#7c86a8'], sys: 'ROADS', cars: 1 };
  const stations = {}, keys = net.stations.map(([name, x, y, n, on], i) => { const k = 'b' + i; stations[k] = { name, x, y, n, z: 0, lines: on.map(r => 'B_' + net.routes[r]), sys: 'BUS' }; return k; });
  const paths = net.patterns.map(([l, s, o, h, k, d], i) => { let at = 0; return { path: `B${i}:${o ? 'NJ' : 'NY'}`, line: 'B_' + net.routes[l], shape: s, seq: k.map(k => 'b' + k), at: d.map(v => (at += v)), head: net.signs[h] }; });
  const seqs = Object.fromEntries(paths.map(p => [p.path, p.seq])), info = Object.fromEntries(paths.map(p => [p.path, p]));
  let run = 0; const byId = new Map(); ids.forEach((l, i) => { for (const d of l) byId.set(run += d, i); }); // the timetable's own trip numbers, which the live feed uses too
  const dates = Object.keys(days).sort(), weekday = s => new Date(Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6))).getUTCDay(), cache = new Map();
  const services = (date, wd) => days[date] || (date > dates.at(-1) ? days[dates.findLast(d => weekday(d) === wd)] : date < dates[0] ? days[dates.find(d => weekday(d) === wd)] : null) || []; // outside the published dates: the nearest matching weekday
  const dayOf = u => { const date = ymd(new Date(u)); if (!cache.has(date)) { if (cache.size > 4) cache.clear(); const on = new Set(services(date, new Date(u).getUTCDay())), run = sets.map(s => s.some(x => on.has(x))), list = []; trips.forEach((t, i) => run[t[3]] && list.push(i)); cache.set(date, { date, t0: dayStart(u), list }); } return cache.get(date); };
  function make({ date, t0 }, i) { // work out every stop's time from the few that are stored
    const [p, start, r] = trips[i], w = paths[p], d = w.at, q = runs[r], v = t0 + start, sa = [], sd = [];
    for (let k = 0; k < q.length; k += 2) { const [a, ta, b, tb] = [q[k], q[k + 1], q[k + 2], q[k + 3]]; sa[a] = v + ta; if (b === undefined) break; for (let j = a + 1; j < b; j++) sa[j] = v + ta + (tb - ta) * (d[j] - d[a]) / (d[b] - d[a] || 1); }
    for (let j = 0; j < sa.length; j++) sd[j] = j && j < sa.length - 1 ? sa[j] + Math.min(12, (sa[j + 1] - sa[j]) * .3) : sa[j];
    return { id: `B${date}-${i}`, no: '', sys: 'BUS', path: w.path, line: w.line, head: w.head, v, sa, sd, arr: sa, dep: sd, live: false, late: 0, car: 'BUS', eng: null, cars: 1 };
  }
  const daysNear = (t0, t1) => { const p = nyParts(t0), l = []; for (let u = Date.UTC(p.year, p.month - 1, p.day) - 864e5; u / 1000 < t1 + 864e2; u += 864e5) l.push(dayOf(u)); return l; };
  const wide = net.draw.map(p => ({ l: 'B_ALL', t: 0, p }));
  return {
    stations, keys, seqs, info, shapes: net.shapes.map(p => ({ t: 0, p })), draw: wide, routes: net.routes.map(r => 'B_' + r), last: dates.at(-1),
    // the shapes one route uses, to pick it out on the map
    solo: line => [...new Set(paths.filter(p => p.line === line).map(p => p.shape))].map(i => ({ l: line, t: 0, p: net.shapes[i] })),
    // the routes that serve a stop with this name
    through: re => new Set(keys.filter(k => re.test(stations[k].name)).flatMap(k => stations[k].lines)),
    daily(t) { const p = nyParts(t - 10800); return dayOf(Date.UTC(p.year, p.month - 1, p.day)).list.length; },
    // every bus running, or due out, between t0 and t1
    between(t0, t1) {
      const out = []; for (const day of daysNear(t0, t1)) for (const i of day.list) { const [, s, r] = trips[i], v = day.t0 + s; if (v < t1 && v + runs[r].at(-1) + 3600 > t0) out.push(make(day, i)); }
      return out;
    },
    // put live positions on the timetable's buses. A report counts only if its bus is close to its route and to its time
    merge(list, reports, spot, now) {
      const by = new Map(), got = new Map(); for (const b of reports) { const i = byId.get(+b.trip); if (i !== undefined && b.lat && now - (b.seen || now) < 600) by.set(i, b); }
      for (const tr of list) { const b = by.get(+tr.id.split('-')[1]); if (!b || now < tr.v - 1800 || now > tr.sa.at(-1) + 3600) continue; if (nearest(spot.track(tr.path), ...spot.xy(b.lat, b.lon)).off > 150) continue; const x = applyReport(tr, { lat: b.lat, lon: b.lon, at: b.seen, late: null }, spot, now, 35); if (Math.abs(x.late) < 3600) got.set(tr.id, x); }
      return { trains: list.map(x => got.get(x.id) || x), matched: got.size };
    },
  };
}
