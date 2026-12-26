// Digging into the rides: which are down, since when, and how crowded each park is. Everything comes from the waits Queue-Times.com posts.
// Nobody publishes why a ride is closed or when it will be back, so neither is ever guessed. How crowded a park is, is our own estimate:
// the posted waits now, next to the same rides' average for the year.
import { PARKS, STALE, rideOf } from './waits.js';
import { USUAL } from './usual.js';
import { RIDE } from './ridefacts.js';
export const LEVELS = ['Very quiet', 'Quiet', 'About usual', 'Busy', 'Very busy'];
const EDGE = [.6, .9, 1.25, 1.7], EARLY = { 'kilimanjaro-safaris': 17, 'kali-river-rapids': 17.5 }, LATER = { 'gran-fiesta-tour-starring-the-three-caballeros': 11 }; // these two can stop hours before the park does, and Mexico at EPCOT opens at 11
const local = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export function florida(t) { const p = Object.fromEntries(local.formatToParts(new Date((t - 4 * 3600) * 1000)).map(x => [x.type, x.value])); return { date: `${p.year}${p.month}${p.day}`, hour: +p.hour + 4 + p.minute / 60 }; } // a day at the parks ends at 4 am, so 25.5 is half past one
const isRide = (k, s) => Object.hasOwn(USUAL[k] || {}, s), big = (k, p) => p.rides.map(([n, w]) => [n, w, rideOf(n)]).filter(r => isRide(k, r[2]));
const running = l => l.length > 2 && l.filter(r => r[1] !== null).length > l.length * .4; // with most rides shut the park itself is closed

// How the waits compare with the year's average: 1.5 is half as long again. Nothing when too few rides have a line
export function crowd(k, p) {
  let now = 0, usual = 0, n = 0; for (const [, w, s] of big(k, p)) { const u = USUAL[k][s]; if (w > 0 && u >= 15) { now += Math.min(w, u * 3); usual += u; n++; } }
  return n > 2 ? now / usual : null;
}
export const levelOf = r => r == null ? null : EDGE.filter(e => r > e).length;

// The relay's diary: it looks every five minutes and remembers when each ride stopped, how often, and which never opened. A new one each day
export class RideDay {
  constructor(o) { this.d = o?.parks ? o : { date: '', parks: {}, seen: {}, began: '' }; }
  note(parks, t) {
    const { date } = florida(t), d = this.d; if (d.date !== date) { if (d.date) d.last = { date: d.date, list: this.worst(), parks: this.told() }; d.date = date; d.parks = {}; } d.began ||= date;
    for (const k in parks) {
      const p = parks[k], l = PARKS[k] ? big(k, p) : [], o = d.parks[k] ||= { from: p.at, at: 0, up: false, r: {}, crowd: [], top: {}, topped: p.at }; if (!l.length || p.at <= o.at || florida(p.at).date !== date) continue;
      const was = o.up; o.up = running(l); o.at = p.at; if (o.up) o.shut = 0; else if (was) o.shut = p.at; const off = l.filter(r => r[1] === null && o.r[r[2]]?.[0]), all = !o.up || off.length > 4 && off.length > l.length * .3; // so many at once is the park closing, or a storm
      o.top ||= {}; o.topped ||= p.at; d.names ||= {};
      for (const [name, w, s] of l) {
        d.names[s] = name; if (w > (o.top[s]?.[0] || 0)) o.top[s] = [w, p.at]; // its longest line, and when
        const r = o.r[s] ||= [null, 0, 0, 0], on = w !== null; // open?, stopped at, times stopped, seconds stopped before, when it opened again, how long that stop was
        if (on) { if (r[0] === false && r[1]) { r[3] += p.at - r[1]; if (r[4] === 0) { r[4] = p.at; r[5] = p.at - r[1]; } r[1] = 0; } r[0] = true; d.seen[s] = date; } else if (r[0]) { r[0] = false; r[1] = p.at; if (was && !all) { r[2]++; r[4] = 0; } else r[4] = -1; }
      }
      const c = crowd(k, p); if (c !== null && o.up && p.at - (o.crowd.at(-1)?.[0] || 0) > 840) { o.crowd.push([p.at, Math.round(c * 100)]); if (o.crowd.length > 80) o.crowd.shift(); }
    }
    return this;
  }
  // the rides that were closed longest today, for the recap: { k: park, s: ride, secs, times }. Closing time doesn't count
  worst(n = 3) {
    return Object.entries(this.d.parks).flatMap(([k, o]) => Object.entries(o.r).filter(([, r]) => r[2]).map(([s, r]) => ({ k, s, times: r[2], secs: Math.round(r[3] + (r[0] === false && r[1] ? Math.max(0, (o.shut || o.at) - r[1]) : 0)) }))).filter(x => x.secs > 900).sort((a, b) => b.secs - a.secs).slice(0, n);
  }
  // the whole day, park by park, for the Disney recap: how crowded it was, the longest lines, and every ride that stopped
  told() {
    const d = this.d, name = s => d.names?.[s] || ''; return Object.fromEntries(Object.entries(d.parks).filter(([, o]) => o.at).map(([k, o]) => {
      const stops = Object.entries(o.r).filter(([, r]) => r[2]).map(([s, r]) => ({ s, name: name(s), times: r[2], secs: Math.round(r[3] + (r[0] === false && r[1] ? Math.max(0, (o.shut || o.at) - r[1]) : 0)), down: r[0] === false && !o.shut })).filter(x => x.secs > 240).sort((a, b) => b.secs - a.secs);
      return [k, { from: o.from, at: o.at, topped: o.topped || 0, crowd: o.crowd, tops: Object.entries(o.top || {}).map(([s, [wait, at]]) => ({ s, name: name(s), wait, at })).sort((a, b) => b.wait - a.wait).slice(0, 5), n: stops.length, stops: stops.slice(0, 8) }];
    }));
  }
  days() { const d = this.d; return { day: d.date ? { date: d.date, parks: this.told() } : null, last: d.last?.parks ? { date: d.last.date, parks: d.last.parks } : null }; }
  // what goes to the page with a park's waits
  of(k) {
    const o = this.d.parks[k]; if (!o) return; const r = Object.entries(o.r), days = s => { const n = x => Date.UTC(+x.slice(0, 4), x.slice(4, 6) - 1, +x.slice(6)) / 864e5; return Math.round(n(this.d.date) - n(this.d.seen[s] || this.d.began)) + (this.d.seen[s] ? 0 : 1); };
    return { from: o.from, since: Object.fromEntries(r.filter(([, x]) => x[0] === false && x[1]).map(([s, x]) => [s, x[1]])), times: Object.fromEntries(r.filter(([, x]) => x[2]).map(([s, x]) => [s, x[2]])), lost: Object.fromEntries(r.filter(([, x]) => x[0] === false && x[2] > 1 && x[3]).map(([s, x]) => [s, x[3]])), back: Object.fromEntries(r.filter(([, x]) => x[0] && x[2] && x[4] > 0).map(([s, x]) => [s, [x[4], x[5]]])), away: Object.fromEntries(r.filter(([s, x]) => x[0] === null && days(s) > 2).map(([s]) => [s, days(s)])), crowd: o.crowd, top: o.top || {} };
  }
  add(parks) { return Object.fromEntries(Object.entries(parks).map(([k, p]) => { const day = this.of(k); return [k, day ? { ...p, day } : p]; })); }
}

// A park in short: { state, ratio, level, trend, up, rides, down, late, long }. `hours` is [opens, closes] as in monorail.js
//   down: stopped today and hasn't come back, or closed since before anyone looked. late: hasn't opened today. long: closed for days
export function dig(k, p, t, hours) {
  if (!p || t - p.at > STALE) return null; const l = big(k, p), { hour } = florida(t), D = p.day, out = { k, at: p.at, rides: l.length, up: l.filter(r => r[1] !== null).length, down: [], late: [], long: [], early: [], back: [], ratio: null, level: null, trend: 0 };
  out.state = running(l) ? hours && hour >= hours[1] ? 'closing' : 'open' : 'closed'; if (out.state === 'closed') return out;
  out.ratio = crowd(k, p); out.level = levelOf(out.ratio); const before = D?.crowd.filter(c => t - c[0] > 2700 && t - c[0] < 7200).at(-1); if (before && out.ratio !== null) out.trend = Math.abs(out.ratio * 100 - before[1]) < 12 ? 0 : Math.sign(out.ratio * 100 - before[1]);
  if (out.state === 'closing') return out; // rides stop one by one then, and that is nothing special
  for (const [name, w, s] of l) {
    if (w !== null) { const b = D?.back?.[s]; if (b) out.back.push({ name, s, at: b[0], secs: b[1], wait: w, times: D.times[s] || 1 }); continue; }
    const since = D?.since[s] || 0, x = { name, s, since, times: D?.times[s] || 0, days: D?.away[s] || 0, lost: since && D?.lost?.[s] || 0, usual: USUAL[k][s] || 0 };
    if (!since && hours && hour < (LATER[s] || hours[0]) + .75) continue; // rides open one by one in the first minutes
    if (hour >= EARLY[s]) out.early.push(x); else if (x.days) out.long.push(x); else if (!since && hours && D && florida(D.from).hour < hours[0] + .5) out.late.push(x); else out.down.push(x);
  }
  const by = (a, b) => b.since - a.since || (USUAL[k][b.s] - USUAL[k][a.s]); out.down.sort(by); out.late.sort(by); out.back.sort((a, b) => b.at - a.at); out.back.length = Math.min(out.back.length, 5);
  const taken = new Set(); for (const x of [...out.down, ...out.late]) { const near = RIDE[x.s]?.[1], o = l.filter(r => r[1] > 0 && !taken.has(r[2])).sort((a, b) => a[1] - (RIDE[a[2]]?.[1] === near ? 20 : 0) - b[1] + (RIDE[b[2]]?.[1] === near ? 20 : 0))[0]; if (o) { taken.add(o[2]); x.instead = { name: o[0], wait: o[1], s: o[2], near: RIDE[o[2]]?.[1] === near }; } } // somewhere to go: a short line, in the same part of the park if there is one
  return out;
}
export const digAll = (parks, t, hours) => Object.fromEntries(Object.keys(PARKS).map(k => [k, dig(k, parks?.[k], t, hours?.[k])]).filter(x => x[1]));
export const ago = s => s < 5400 ? `${Math.max(5, Math.round(s / 300) * 5)} minutes` : `${Math.round(s / 1800) / 2} hours`;

const step = (l, m) => l.reduce((a, b) => (Math.abs(b - m) < Math.abs(a - m) ? b : a)), minutes = m => (m < 90 ? `${Math.max(5, Math.round(m / 5) * 5)} min` : `${Math.floor(Math.round(m / 15) / 4)} h${Math.round(m / 15) % 4 ? ` ${Math.round(m / 15) % 4 * 15} min` : ''}`), LONGS = [15, 30, 60, 90, 120, 180, 240];
export const about = s => { const r = RIDE[s]; return r ? `${r[0][0].toUpperCase()}${r[0].slice(1)}, in ${r[1]}` : ''; };
export const totalOf = (x, t) => (x.lost ? x.lost + t - x.since : 0); // seconds closed today, all together, when it stopped more than once

// Everything there is to know about one that is down, as rows for a card
export function rideFacts(x, t, clock) {
  const total = totalOf(x, t); return [['Stopped', x.since ? `${clock(x.since)}, about ${ago(t - x.since)} ago` : x.days ? 'Closed for days' : 'Before anyone here looked'], ...(x.times > 1 ? [['Today', `Down ${x.times} times${total ? `, ${minutes(total / 60)} in all` : ''}`]] : []), ...(x.usual ? [['Usual wait', `About ${x.usual} min`]] : []), ...(RIDE[x.s]?.[3] ? [['Weather', 'Partly outside, so storms stop it']] : []), ...(x.instead ? [['Try instead', `${x.instead.name}, ${x.instead.wait} min`]] : [])];
}
// What Hudson says about one that is down: what kind of ride, for how long, how often, the usual wait, and where to go instead
export function rideWords(x, t, said, short) {
  const m = x.since ? (t - x.since) / 60 : 0, total = totalOf(x, t) / 60, out = [['wdown-' + x.s], ...(short ? [] : [['wdis-' + x.s]])]; if (x.late) out.push(['down-late']); else if (m) out.push(['downfor-' + (m < 20 ? 15 : m < 45 ? 30 : m < 90 ? 60 : m < 180 ? 120 : 180)]);
  if (x.times > 1) out.push(['down-again']); if (short) return out.filter(([c]) => said[c]); if (total > 8) out.push(['rd-total-' + step(LONGS, total)]);
  if (RIDE[x.s]?.[3]) out.push(['rd-out']); if (x.usual >= 5) out.push(['rd-usual-' + Math.min(70, Math.round(x.usual / 5) * 5)]); if (x.instead && said['wdalt-' + x.instead.s]) out.push(['wdalt-' + x.instead.s], ['wdmin-' + x.instead.wait]); return out.filter(([c]) => said[c]);
}
const lost = d => (d?.state === 'open' ? [...d.down, ...d.late.map(x => ({ ...x, late: true }))] : []);
const returned = (d, t, said) => d.back.filter(x => t - x.at < 5400 && said['wdback-' + x.s]).slice(0, 2).flatMap(x => [['wdback-' + x.s], ['rd-was-' + step(LONGS, x.secs / 60)]]);

// What Hudson says about a park, as clips: how crowded, what is down and for how long, and where it is quieter
export function digWords(k, all, t, said, short) {
  const d = all[k]; if (!d) return [['dig-none']]; if (d.state === 'closed') return [['dig-shut-' + k]]; const out = [];
  if (d.level !== null) out.push(['crowd-' + k + '-' + d.level], ...(d.trend && !short ? [[d.trend > 0 ? 'crowd-up' : 'crowd-off']] : []));
  if (d.state === 'open') {
    const n = d.down.length + d.late.length, list = lost(d).filter(x => said['wdown-' + x.s]).slice(0, short ? 2 : 3); let outside = false;
    out.push([n ? 'down-' + Math.min(n, 6) : d.long.length ? 'down-long' : 'down-none']);
    for (const x of list) for (const c of rideWords(x, t, said, short)) { if (c[0] === 'rd-out') { if (outside) continue; outside = true; } out.push(c); } // the lightning once is enough
    if (n && !short) { if (n > list.length) out.push(['rd-more']); out.push(['rd-why']); } const b = short ? [] : returned(d, t, said); if (b.length) out.push(['rd-back'], ...b); if (n && !short) out.push(['down-tip']);
  }
  const quiet = Object.values(all).filter(x => x.state === 'open' && x.level !== null).sort((a, b) => a.ratio - b.ratio)[0]; if (quiet && quiet.k !== k && d.ratio - quiet.ratio > .25 && !short) out.push(['crowd-least-' + quiet.k]);
  return out;
}
// The same for every park at once: which rides are down where, and since when
export function downWords(all, t, said) {
  const open = Object.values(all).filter(d => d.state === 'open'); if (!open.length) return [['dig-none']]; const with1 = open.filter(d => lost(d).length); if (!with1.length) return [['rd-none']]; const out = [['rd-hello']]; let more = false;
  for (const d of with1) { const l = lost(d).filter(x => said['wdown-' + x.s]), few = with1.length > 2 ? 2 : 3; if (!l.length) continue; more ||= lost(d).length > few; out.push(['rd-at-' + d.k], ...l.slice(0, few).flatMap(x => rideWords(x, t, said, true))); }
  if (more) out.push(['rd-more']); if (with1.length < open.length) out.push(['rd-rest']); const b = open.flatMap(d => returned(d, t, said)).slice(0, 4); if (b.length) out.push(['rd-back'], ...b); out.push(['rd-why'], ['down-tip']); return out;
}
