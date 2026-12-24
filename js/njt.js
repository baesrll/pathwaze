// NJ Transit: its trains and light rail, from the timetable, plus its live reports.
// A stopping pattern p becomes the path "J<p>:NY" (toward New York, Hoboken or Newark) or "J<p>:NJ" (away from there).
import { timetable } from './mnr.js';

const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
// What each train is drawn as: its engine, its coaches and how many vehicles. NJ Transit doesn't say which train gets which, so this is a guess from what usually runs where.
function stock(line, no, cars) {
  const h = hash(no || line) % 10, arrow = { eng: null, car: 'ARROW' };
  if (/HBLR|NLR|RVLN/.test(line)) return { eng: null, car: line === 'NJ_RVLN' ? 'RIVER' : 'TRAM', cars }; if (line === 'NJ_PRIN') return { ...arrow, cars };
  if (line === 'NJ_NEC') return h < 2 ? { ...arrow, cars } : { eng: 'ALP', car: 'MULTI', cars: cars + (h > 6 ? 2 : 0) };
  if (line === 'NJ_GLAD') return h < 6 ? { ...arrow, cars } : { eng: 'ALP', car: 'COMET', cars };
  if (line === 'NJ_MNE') return { eng: 'ALP', car: h < 6 ? 'MULTI' : 'COMET', cars }; if (line === 'NJ_NJCL') return { eng: h < 8 ? 'ALP' : 'GP', car: 'MULTI', cars };
  if (line === 'NJ_BNTN') return { eng: h < 5 ? 'ALP' : 'GP', car: 'COMET', cars };
  return { eng: 'GP', car: line === 'NJ_RARV' || line === 'NJ_MRL' ? 'MULTI' : 'COMET', cars };
}
export const njTransit = (net, times) => timetable(net, times, {
  sys: 'NJT', key: 'j', letter: 'J', deep: s => (s.name === 'New York Penn Station' ? -14 : 0), train: (w, L, no) => stock(w.line, no, L.cars),
});

/* ---------- live reports: a train number, how late it is and where it is, about every quarter of a minute ---------- */

// The point of a path nearest to X, Y: how far off it is, and how far along
export function nearest({ x, y, s }, X, Y) {
  let off = 1e9, at = 0;
  for (let i = 1; i < x.length; i++) {
    const dx = x[i] - x[i - 1], dy = y[i] - y[i - 1], f = Math.min(1, Math.max(0, ((X - x[i - 1]) * dx + (Y - y[i - 1]) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(x[i - 1] + dx * f - X, y[i - 1] + dy * f - Y);
    if (d < off) { off = d; at = s[i - 1] + (s[i] - s[i - 1]) * f; }
  }
  return { off, s: at };
}
// The timetable's time for being s metres along: locate() run backwards
function due(tr, s, d) {
  const n = d.length; if (s <= d[0] + 60) return tr.sd[0]; if (s >= d[n - 1] - 60) return tr.sa[n - 1];
  let i = 0; while (i < n - 2 && d[i + 1] <= s) i++;
  const f = (s - d[i]) / (d[i + 1] - d[i]), T = tr.sa[i + 1] - tr.sd[i], a = Math.min(.45, 22 / Math.max(1, T)), q = 1 / (1 - a), e = q * a / 2;
  const u = f < e ? Math.sqrt(2 * a * f / q) : f > 1 - e ? 1 - Math.sqrt(2 * a * (1 - f) / q) : f / q + a / 2;
  return tr.sd[i] + T * u;
}
const AT = 250; // within this many metres of a stop counts as standing there
// One report -> the same train with its times moved to match where it really is. spot: { track(path), xy(lat, lon) }
export function applyReport(tr, r, spot, now, close = AT) {
  const { sa, sd } = tr, track = spot.track(tr.path), d = track.at, n = sa.length, at = Math.min(r.at ?? now, now), arr = [], dep = [];
  const p = r.lat && r.lon ? nearest(track, ...spot.xy(r.lat, r.lon)) : null; let seen = p && p.off < 700 ? p.s : null;
  // NJ Transit often gives the next stop's own spot for a train still on its way there: when it can't have arrived yet, go by how late it is instead
  if (seen !== null && r.late != null) { const i = d.findIndex(q => Math.abs(q - seen) < close); if (i > 0 && at < sa[i] + r.late - 90) seen = null; }
  let off = r.late ?? 0, here = -1, next; // off: seconds behind the timetable; here: the stop it is standing at
  if (seen !== null) {
    here = d.findIndex(q => Math.abs(q - seen) < close); next = here >= 0 ? here + 1 : d.findIndex(q => q > seen);
    if (here < 0) { const g = at - due(tr, seen, d); if (r.late == null || Math.abs(g - r.late) < 600) off = g; }
    else if (r.late != null) off = Math.max(r.late, at - sd[here]); else if (at > sd[here]) off = at - sd[here]; else off = Math.min(0, at - sa[here]);
    if (next < 0) next = n - 1;
  } else { next = sa.findIndex(t => t + off > now); if (next < 0) next = n - 1; if (at < sd[0]) { here = 0; next = 1; off = Math.max(0, off); } }
  if (here === 0 && at < sd[0]) off = Math.max(0, r.late ?? 0); // not out yet
  for (let i = 0; i < n; i++) {
    if (i < next) { arr[i] = sa[i] + off; dep[i] = i === here ? Math.max(sd[i] + Math.max(0, off), at < sd[i] ? 0 : at + 20) : sd[i] + off; continue; }
    arr[i] = i === next && here < 0 ? sa[i] + off : dep[i - 1] + sa[i] - sd[i - 1];
    dep[i] = Math.max(sd[i], arr[i] + (arr[i] < sa[i] ? 20 : sd[i] - sa[i])); // never leaves a station ahead of the timetable
  }
  const k = Math.min(here >= 0 && here < n - 1 ? here + 1 : next, n - 1);
  return { ...tr, arr, dep, live: true, gps: seen !== null, late: Math.round(arr[k] - sa[k]) };
}
// The numbers of the trains its alerts call cancelled: "… train #643, the 4:35 PM departure from Hoboken, …, is cancelled". Not one that only covers for another, or that is cut short
export function cancelled(texts) {
  const out = new Set();
  for (const s of texts) { const m = /^[^#]*#\s?(\d+)([^#]*?)(?:is|has been|was)\s*cancell?ed\b\s*(\w*)/i.exec(s || ''); if (m && !/\b(will|mak(?:ing|es?)|because|due|after|since|operat\w*)\b/i.test(m[2]) && !/^(between|from|at|past|west|east|north|south|beyond)$/i.test(m[3])) out.add(m[1].replace(/^0+/, '')); }
  return out;
}
// Match the reports to the timetable's trains by their number
export function mergeReports(trains, rows, spot, now) {
  const by = new Map(); for (const tr of trains) if (tr.no) by.has(tr.no) ? by.get(tr.no).push(tr) : by.set(tr.no, [tr]);
  const got = new Map();
  for (const r of rows) {
    if (r.at && now - r.at > 900) continue;
    const near = (by.get(r.no.replace(/^0+/, '')) || []).filter(tr => now > tr.v - 3600 && now < tr.sa.at(-1) + 14400).sort((a, b) => Math.abs(a.v - (r.out ?? now)) - Math.abs(b.v - (r.out ?? now)))[0];
    if (near) got.set(near.id, applyReport(near, r, spot, now));
  }
  return { trains: trains.map(tr => got.get(tr.id) || tr), matched: got.size };
}
