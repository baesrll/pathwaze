// NJ Transit's buses in Hudson County and Newark and to Manhattan, from the timetable, plus their live positions.
// They load only when the Buses tab is opened. A route's stopping pattern p becomes the path "B<p>:NY" or "B<p>:NJ", its two directions.
import { LINES } from './trains.js';
import { nyParts, ymd, dayStart } from './mnr.js';
import { nearest, applyReport } from './njt.js';

const COLORS = ['#1f5fc4', '#b3372e', '#0b7a5b', '#8a3fa0', '#b8540d', '#16718f', '#a22c69', '#4a7019', '#5b4fc0', '#8a5a14'];

export const HUBS = [[/^Port Authority/, 'port-authority'], [/^Newark Penn/, 'newark-penn-station'], [/^Journal Square/, 'journal-square'], [/^Hoboken Terminal/, 'hoboken-terminal'], [/^Irvington Bus/, 'irvington-bus-terminal'], [/^Hackensack Bus/, 'hackensack-bus-terminal'], [/^Livingston Mall/, 'livingston-mall'], [/^Willowbrook Mall/, 'willowbrook-mall'], [/^Newport Centre/, 'newport-centre-mall'], [/^Secaucus Junction/, 'secaucus-junction'], [/^Jersey Gardens/, 'jersey-gardens'], [/^Ivy Hill Loop/, 'ivy-hill-loop'], [/^Branch Brook Park/, 'branch-brook-park'], [/^Broadway Bus/, 'broadway-bus-terminal']]; // the big stops that Hudson and the AI radio can say

export function njBuses(net, { days, runs, sets, trips }) {
  net.routes.forEach((r, i) => (LINES['B_' + r] ||= { name: 'Route ' + r, short: r, badge: r, colors: [COLORS[i % COLORS.length]], on: '#fff', sys: 'BUS', cars: 1 }));
  LINES.B_ALL ||= { name: 'NJ Transit buses', short: '', colors: ['#7c86a8'], sys: 'ROADS', cars: 1 };
  const stations = {}, keys = net.stations.map(([name, x, y, n, on], i) => { const k = 'b' + i; stations[k] = { name, x, y, n, z: 0, lines: on.map(r => 'B_' + net.routes[r]), sys: 'BUS' }; return k; });
  const paths = net.patterns.map(([l, s, o, h, k, d], i) => { let at = 0; return { path: `B${i}:${o ? 'NJ' : 'NY'}`, line: 'B_' + net.routes[l], shape: s, seq: k.map(k => 'b' + k), at: d.map(v => (at += v)), head: net.signs[h] }; });
  const seqs = Object.fromEntries(paths.map(p => [p.path, p.seq])), info = Object.fromEntries(paths.map(p => [p.path, p]));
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
    // Put live positions on the timetable's buses. The feed numbers its trips its own way, so a bus is found by its route and the time it was due to
    // start: the same minute first, then a few minutes off, for trips that were moved since the timetable came out. It counts only if it is close to
    // that trip's streets and to its time. Between several, the one nearest to its time
    merge(list, reports, spot, now) {
      const due = new Map(), fits = [], got = new Map(), used = new Set(), DAY = 86400; for (const b of reports) { const m = /^(\d+):(\d\d):(\d\d)$/.exec(b.begin || ''); if (!m || !b.lat || now - (b.seen || now) >= 600) continue; const x = { b, at: m[1] * 3600 + m[2] * 60 + +m[3] }; due.has(b.route) ? due.get(b.route).push(x) : due.set(b.route, [x]); }
      for (const tr of list) {
        if (now < tr.v - 1800 || now > tr.sa.at(-1) + 3600) continue; const start = trips[+tr.id.split('-')[1]][1];
        for (const { b, at } of due.get(tr.line.slice(2)) || []) {
          const moved = ((at - start) % DAY + DAY * 1.5) % DAY - DAY / 2; if (Math.abs(moved) > 360) continue; const w = spot.track(tr.path), n = nearest(w, ...spot.xy(b.lat, b.lon));
          const wait = now < tr.v + moved - 60; if (n.off > 150 || wait && n.s > w.at[0] + 300) continue; // the second: still on another trip
          const x = applyReport(tr, wait ? { at: b.seen, late: 0 } : { lat: b.lat, lon: b.lon, at: b.seen, late: null }, spot, now, 35); x.late -= wait ? 0 : moved; if (x.late < 3600 && x.late > -900) fits.push([Math.abs(moved) * 100 + Math.abs(x.late), x, b]);
        }
      }
      for (const [, x, b] of fits.sort((a, b) => a[0] - b[0])) if (!got.has(x.id) && !used.has(b)) { got.set(x.id, x); used.add(b); }
      return { trains: list.map(x => got.get(x.id) || x), matched: got.size };
    },
  };
}
