// Train engine. Every train, live or estimated, is {id, path, line, v, arr[], dep[], live}
// where arr/dep are epoch seconds at each stop of its path.

export const LINES = {
  NWK_WTC:    { name: 'Newark – World Trade Center', short: 'NWK–WTC', colors: ['#d93a30'], cars: 9, on: '#fff' },
  HOB_33:     { name: 'Hoboken – 33rd Street', short: 'HOB–33', colors: ['#4d92fb'], cars: 8 },
  JSQ_33:     { name: 'Journal Square – 33rd Street', short: 'JSQ–33', colors: ['#ff9900'], cars: 8 },
  HOB_WTC:    { name: 'Hoboken – World Trade Center', short: 'HOB–WTC', colors: ['#65c100'], cars: 8 },
  JSQ_33_HOB: { name: 'Journal Square – 33rd Street via Hoboken', short: 'JSQ–33 via HOB', colors: ['#4d92fb', '#ff9900'], cars: 8 },
  MN_HUD: { name: 'Hudson Line', short: 'Poughkeepsie', colors: ['#12a150'], cars: 8, sys: 'MN' },
  MN_HAR: { name: 'Harlem Line', short: 'White Plains Southeast Wassaic', colors: ['#2f62e0'], cars: 8, sys: 'MN', on: '#fff' },
  MN_NH:  { name: 'New Haven Line', short: 'Stamford Connecticut', colors: ['#e00031'], cars: 8, sys: 'MN', on: '#fff' },
  MN_NC:  { name: 'New Canaan Branch', short: 'New Haven', colors: ['#e00031'], cars: 6, sys: 'MN', on: '#fff' },
  MN_DAN: { name: 'Danbury Branch', short: 'New Haven', colors: ['#e00031'], cars: 5, sys: 'MN', on: '#fff' },
  MN_WAT: { name: 'Waterbury Branch', short: 'New Haven', colors: ['#e00031'], cars: 4, sys: 'MN', on: '#fff' },
  NJ_NEC:  { name: 'Northeast Corridor', short: 'NEC Trenton', colors: ['#e8474d'], cars: 9, sys: 'NJT', on: '#fff' },
  NJ_NJCL: { name: 'North Jersey Coast Line', short: 'NJCL shore Long Branch Bay Head', colors: ['#1aa9e0'], cars: 8, sys: 'NJT' },
  NJ_RARV: { name: 'Raritan Valley Line', short: 'RVL High Bridge', colors: ['#f2a537'], cars: 7, sys: 'NJT' },
  NJ_MNE:  { name: 'Morristown Line', short: 'Morris & Essex Dover', colors: ['#10b45a'], cars: 8, sys: 'NJT' },
  NJ_GLAD: { name: 'Gladstone Branch', short: 'Morris & Essex', colors: ['#8ccf98'], cars: 6, sys: 'NJT' },
  NJ_BNTN: { name: 'Montclair-Boonton Line', short: 'Hackettstown', colors: ['#f07c6b'], cars: 7, sys: 'NJT' },
  NJ_MNBN: { name: 'Main/Bergen County Line', short: 'Suffern', colors: ['#ffd411'], cars: 7, sys: 'NJT' },
  NJ_PJ:   { name: 'Port Jervis Line', short: 'Metro-North Orange County', colors: ['#e3b02a'], cars: 7, sys: 'NJT' },
  NJ_PASC: { name: 'Pascack Valley Line', short: 'Spring Valley', colors: ['#b45ac0'], cars: 6, sys: 'NJT', on: '#fff' },
  NJ_PRIN: { name: 'Princeton Shuttle', short: 'Dinky', colors: ['#e8474d'], cars: 2, sys: 'NJT', on: '#fff' },
  NJ_ATLC: { name: 'Atlantic City Line', short: 'ACRL Philadelphia', colors: ['#4b8bf0'], cars: 5, sys: 'NJT' },
  NJ_MRL:  { name: 'Meadowlands Line', short: 'stadium events', colors: ['#cdb06a'], cars: 8, sys: 'NJT', event: true },
  NJ_HBLR: { name: 'Hudson-Bergen Light Rail', short: 'HBLR tram Bayonne', colors: ['#12a3a3'], cars: 2, sys: 'NJT', light: true },
  NJ_NLR:  { name: 'Newark Light Rail', short: 'NLR tram city subway', colors: ['#2fa8e6'], cars: 1, sys: 'NJT', light: true },
  NJ_RVLN: { name: 'River Line', short: 'light rail Camden Trenton', colors: ['#5566e0'], cars: 1, sys: 'NJT', on: '#fff', light: true },
  WDW_R: { name: 'Resort Line', short: 'hotels loop monorail', colors: ['#0c9488'], cars: 6, sys: 'WDW', on: '#fff' },
  WDW_X: { name: 'Express Line', short: 'Magic Kingdom monorail', colors: ['#e2543d'], cars: 6, sys: 'WDW', on: '#fff' },
  WDW_E: { name: 'EPCOT Line', short: 'monorail', colors: ['#7a55d6'], cars: 6, sys: 'WDW', on: '#fff' },
  SK_H: { name: 'Hollywood Studios line', short: 'skyliner gondola', colors: ['#c8452f'], cars: 1, sys: 'SKY', on: '#fff' },
  SK_E: { name: 'EPCOT line', short: 'skyliner gondola riviera', colors: ['#2a7fc9'], cars: 1, sys: 'SKY', on: '#fff' },
  SK_P: { name: 'Pop Century and Art of Animation line', short: 'skyliner gondola', colors: ['#b8860b'], cars: 1, sys: 'SKY', on: '#fff' },
  DB_M: { name: 'Magic Kingdom buses', short: 'disney bus', badge: 'MK', colors: ['#3557c4'], cars: 1, sys: 'DIB', on: '#fff' },
  DB_E: { name: 'EPCOT buses', short: 'disney bus', badge: 'EP', colors: ['#6b49c9'], cars: 1, sys: 'DIB', on: '#fff' },
  DB_H: { name: 'Hollywood Studios buses', short: 'disney bus', badge: 'HS', colors: ['#b8392f'], cars: 1, sys: 'DIB', on: '#fff' },
  DB_A: { name: 'Animal Kingdom buses', short: 'disney bus', badge: 'AK', colors: ['#2f7d3b'], cars: 1, sys: 'DIB', on: '#fff' },
  DB_S: { name: 'Disney Springs buses', short: 'disney bus', badge: 'DS', colors: ['#a8590c'], cars: 1, sys: 'DIB', on: '#fff' },
  DB_P: { name: 'Park to park buses', short: 'disney bus', badge: 'P2P', colors: ['#0d7a82'], cars: 1, sys: 'DIB', on: '#fff' },
  TX_M: { name: 'Taxis to Midtown', short: 'nyc yellow cab', badge: 'TAXI', colors: ['#f7b718'], cars: 1, sys: 'TAXI', on: '#17171a' },
  TX_D: { name: 'Taxis to Downtown', short: 'nyc yellow cab', badge: 'TAXI', colors: ['#f7b718'], cars: 1, sys: 'TAXI', on: '#17171a' },
  TX_U: { name: 'Taxis to Uptown', short: 'nyc yellow cab harlem', badge: 'TAXI', colors: ['#f7b718'], cars: 1, sys: 'TAXI', on: '#17171a' },
  TX_A: { name: 'Airport taxis', short: 'nyc yellow cab jfk laguardia', badge: 'TAXI', colors: ['#f7b718'], cars: 1, sys: 'TAXI', on: '#17171a' },
  TX_ALL: { name: 'Taxis', short: '', colors: ['#c79a2b'], cars: 1, sys: 'ROADS' }, // the streets they use
  DB_ALL: { name: 'Disney buses', short: '', colors: ['#b98a3e'], cars: 1, sys: 'ROADS' }, // the roads they use
};
// The subway: letter, color, cars, and the length of a car in metres
for (const [ids, color, cars, car, on] of [
  ['1 2 3', '#d82233', 10, 15.6], ['4 5 6', '#009952', 10, 15.6], ['7', '#9a38a1', 11, 15.6], ['A E', '#0062cf', 10, 18.4], ['C', '#0062cf', 8, 18.4], ['B D F', '#eb6800', 10, 18.4], ['M', '#eb6800', 8, 18.4], ['G', '#799534', 5, 18.4],
  ['J Z', '#8e5c33', 8, 18.4], ['L', '#7c858c', 8, 18.4], ['N Q R W', '#f6bc26', 10, 18.4, '#000'], ['GS', '#7c858c', 6, 15.6], ['FS', '#7c858c', 2, 23], ['H', '#7c858c', 4, 23], ['SI', '#08179c', 4, 23],
]) for (const id of ids.split(' ')) LINES['S_' + id] = { name: { GS: '42nd Street Shuttle', FS: 'Franklin Avenue Shuttle', H: 'Rockaway Park Shuttle', SI: 'Staten Island Railway' }[id] || id + ' train', short: 'subway', badge: { GS: 'S', FS: 'S', H: 'S', SI: 'SIR' }[id] || id, colors: [color], cars, car, sys: 'SUB', on: on || '#fff' };
export const DWELL = 25;

// Minutes from the first stop: medians from PATH's published GTFS timetable.
export const RUN = {
  'NWK_WTC:NY': [0, 2, 11, 15, 18, 22], 'NWK_WTC:NJ': [0, 4, 7, 11, 20, 22],
  'HOB_WTC:NY': [0, 4, 7, 11], 'HOB_WTC:NJ': [0, 4, 7, 11],
  'JSQ_33:NY': [0, 4, 7, 17, 19, 20, 21, 23], 'JSQ_33:NJ': [0, 2, 3, 4, 6, 16, 19, 23],
  'HOB_33:NY': [0, 9, 11, 12, 13, 15], 'HOB_33:NJ': [0, 2, 3, 4, 6, 15],
  'JSQ_33_HOB:NY': [0, 4, 7, 13, 21, 23, 24, 25, 27], 'JSQ_33_HOB:NJ': [0, 2, 3, 4, 6, 14, 20, 23, 27],
};

// Trains per hour, by hour of day. Weekdays: PATH GTFS timetable counts.
// Weekends 10am-9pm: the every-line pattern that started 17 May 2026.
const h24 = s => s.trim().split(/\s+/).map(Number);
const WEEKDAY = {
  'NWK_WTC:NY': h24('1 2 2 1 2 5 10 15 16 13 4 4 4 4 4 7 11 16 12 9 6 4 4 2'),
  'NWK_WTC:NJ': h24('1 2 2 1 2 3 8 14 15 12 5 4 4 4 4 5 14 16 14 11 6 5 3 3'),
  'HOB_WTC:NY': h24('0 0 0 0 0 0 5 8 9 9 5 5 5 5 5 5 7 10 7 5 5 5 4 1'),
  'HOB_WTC:NJ': h24('0 0 0 0 0 1 6 7 10 7 5 5 5 5 5 5 8 10 7 5 5 5 4 0'),
  'JSQ_33:NY':  h24('0 0 0 0 0 1 6 11 14 11 6 6 6 6 6 6 9 12 12 7 6 5 4 0'),
  'JSQ_33:NJ':  h24('0 0 0 0 0 0 4 8 14 13 7 6 6 6 6 6 6 14 11 10 6 6 4 1'),
  'HOB_33:NY':  h24('0 0 0 0 0 0 5 9 9 8 6 6 6 6 6 6 7 10 9 6 6 5 4 0'),
  'HOB_33:NJ':  h24('0 0 0 0 0 0 3 9 9 9 6 6 6 6 6 6 8 10 10 6 6 5 4 0'),
  'JSQ_33_HOB:NY': h24('2 2 1 2 2 2 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 2'),
  'JSQ_33_HOB:NJ': h24('2 2 1 2 2 1 2 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 4'),
};
const WEEKEND = {};
for (const d of ['NY', 'NJ']) {
  WEEKEND['NWK_WTC:' + d]    = h24('2 2 2 1 2 2 2 2 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 2');
  WEEKEND['HOB_WTC:' + d]    = h24('0 0 0 0 0 0 0 0 0 0 3 3 3 3 3 3 3 3 3 3 3 0 0 0');
  WEEKEND['JSQ_33:' + d]     = h24('0 0 0 0 0 0 0 0 0 0 6 6 6 6 6 6 6 6 6 6 6 0 0 0');
  WEEKEND['HOB_33:' + d]     = WEEKEND['JSQ_33:' + d];
  WEEKEND['JSQ_33_HOB:' + d] = h24('3 2 2 2 2 1 2 2 4 5 0 0 0 0 0 0 0 0 0 0 0 5 5 4');
}
const PHASE = { NWK_WTC: .3, HOB_33: .15, JSQ_33: .6, HOB_WTC: .8, JSQ_33_HOB: .4 };

const nyFmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', weekday: 'short', hour: 'numeric', minute: 'numeric', second: 'numeric' });
export function nyTime(t) {
  const p = Object.fromEntries(nyFmt.formatToParts(t * 1000).map(x => [x.type, x.value]));
  return { sod: +p.hour * 3600 + +p.minute * 60 + +p.second, weekend: p.weekday[0] === 'S' };
}

export function makeTrain(path, v, extra) {
  const arr = RUN[path].map(m => v + m * 60);
  return { id: path + '@' + Math.round(v), path, line: path.split(':')[0], v, arr, dep: arr.map((a, i) => i ? a + DWELL : a), live: false, ...extra };
}

// Estimated trains that are running, or due out, between t0 and t1.
export function scheduled(t0, t1) {
  const out = [];
  for (let h = Math.floor((t0 - 1800) / 3600); h <= Math.floor(t1 / 3600); h++) {
    const start = h * 3600, ny = nyTime(start), hour = Math.floor(ny.sod / 3600);
    const table = ny.weekend ? WEEKEND : WEEKDAY;
    for (const path in table) {
      const n = table[path][hour]; if (!n) continue;
      const line = path.split(':')[0], phase = (PHASE[line] + (path.endsWith('NJ') ? .45 : 0)) % 1;
      for (let k = 0; k < n; k++) {
        const t = makeTrain(path, Math.round(start + (k + phase) * 3600 / n));
        if (t.arr.at(-1) + 60 > t0 && t.v < t1) out.push(t);
      }
    }
  }
  return out;
}

// Distance along the path, 0..1 within the current leg, for a train at time t.
export function locate(tr, t) {
  const { arr, dep } = tr, n = arr.length;
  if (t < dep[0]) return { leg: 0, f: 0, next: 0, stopped: true };
  for (let i = 0; i < n - 1; i++) {
    if (t < arr[i + 1]) {
      const h = tr.halts?.[i], part = h && (t < h.a ? [dep[i], h.a, 0, h.f] : t < h.b ? null : [h.b, arr[i + 1], h.f, 1 - h.f]); if (h && !part) return { leg: i, f: h.f, next: i + 1, stopped: false, halt: h }; // standing between two stations
      const [from, to, f0, f1] = part || [dep[i], arr[i + 1], 0, 1], T = Math.max(1, to - from), u = Math.max(0, (t - from) / T);
      const a = Math.min(.45, 22 / T), k = 1 / (1 - a); // accelerate, cruise, brake
      const f = u < a ? k * u * u / (2 * a) : u > 1 - a ? 1 - k * (1 - u) ** 2 / (2 * a) : k * (u - a / 2);
      return { leg: i, f: f0 + f1 * f, next: i + 1, stopped: false };
    }
    if (t < dep[i + 1] && i + 1 < n - 1) return { leg: i + 1, f: 0, next: i + 1, stopped: true };
  }
  return { leg: n - 2, f: 1, next: n - 1, stopped: true };
}
// Where to draw a train a moment later. o: { s, v }, the metres along its path and its speed as drawn; at: the metres to each stop.
// New live times move a train's place. Behind it, the train hurries. Ahead of it, it never rolls back or waits:
// it slows down just enough to reach the next stop on time.
export function glide(o, at, tr, t, dt) {
  const l = locate(tr, t), want = at[l.leg] + (at[l.leg + 1] - at[l.leg]) * l.f, gap = o.s - want;
  if (Math.abs(gap) > 900) return { s: want, v: 0 }; // too far out to make up for
  if (gap <= 0) { const step = Math.min(-gap * Math.min(1, dt * 1.6), 75 * dt); return { s: o.s + step, v: dt ? step / dt : o.v }; }
  let k = l.next; while (k < at.length - 1 && at[k] < o.s - 8) k++; // the next stop from where it is drawn
  const left = tr.arr[k] - t, room = at[k] - o.s; if (room <= 0 || left <= 0) return { s: o.s, v: 0 };
  const v = o.v + (room / Math.max(left, 1) - o.v) * Math.min(1, dt * 1.2); return { s: o.s + Math.min(room, v * dt), v }; // eases into the slower speed
}
// Stations with a color of their own on the map and the line strips.
export const TINTS = { GRV: '#8a3ffc' };
// end: set for the monorail, whose trains carry on into the next lap at that moment
export const visible = (tr, t) => tr.end ? t >= tr.v && t < tr.end : t > tr.dep[0] - 90 && t < tr.arr.at(-1) + 40;

/* ---------- live feed ---------- */

const TO_NY = new Set(['WTC', '33S']);
const BY_COLOR = { D93A30: 'NWK_WTC', '65C100': 'HOB_WTC', '4D92FB': 'HOB_33', FF9900: 'JSQ_33' };

// Official Port Authority feed -> flat list of {stop, path, t}
export function parseRidepath(json) {
  const raw = [];
  for (const r of json.results || []) for (const d of r.destinations || []) for (const m of d.messages || []) {
    const t = Date.parse(m.lastUpdated) / 1000 + Number(m.secondsToArrival);
    if (Number.isFinite(t)) raw.push({ stop: r.consideredStation, target: m.target, colors: String(m.lineColor || '').toUpperCase().replace(/#/g, '').split(','), sign: m.headSign || '', t });
  }
  return toEvents(raw);
}
// Community API (path.api.razza.dev), one response per station
export function parseRazza(byStop) {
  const raw = [];
  for (const [stop, json] of Object.entries(byStop)) for (const m of json.upcomingTrains || []) {
    const t = Date.parse(m.projectedArrival) / 1000;
    if (Number.isFinite(t)) raw.push({ stop, ny: m.direction === 'TO_NY', route: m.route, colors: (m.lineColors || []).map(c => c.toUpperCase().replace('#', '')), sign: m.headsign || '', t });
  }
  return toEvents(raw);
}
function toEvents(raw) {
  const via = m => /via hob/i.test(m.sign) || m.colors.length > 1;
  // Overnight, both 33rd Street lines run as one train through Hoboken, but some
  // stations still report it in plain orange.
  const combined = raw.some(m => m.stop === 'HOB' && via(m));
  return raw.flatMap(m => {
    let line = via(m) ? 'JSQ_33_HOB' : m.route || BY_COLOR[m.colors[0]];
    if (line === 'JSQ_33' && combined) line = 'JSQ_33_HOB';
    const path = line + ':' + ((m.ny ?? TO_NY.has(m.target)) ? 'NY' : 'NJ');
    return RUN[path] ? [{ stop: m.stop, path, t: m.t }] : [];
  });
}

// The feed only gives arrival times per station, with no train ids. Rebuild trains by
// walking each path from its last stop back, chaining arrivals that fit the run times.
const TOL = 170;
export function reconstruct(events, seqs, now, prev = []) {
  const out = [];
  const byPath = Object.groupBy ? Object.groupBy(events, e => e.path) : events.reduce((o, e) => ((o[e.path] ||= []).push(e), o), {});
  for (const path in byPath) {
    const run = RUN[path], seq = seqs[path], groups = [];
    for (let i = seq.length - 1; i >= 0; i--) {
      const ev = byPath[path].filter(e => e.stop === seq[i] && e.t > now - 45).sort((a, b) => a.t - b.t);
      const pairs = [];
      ev.forEach((e, k) => groups.forEach(g => { const d = Math.abs(e.t - run[i] * 60 - g.v); if (d < TOL) pairs.push([d, k, g]); }));
      pairs.sort((a, b) => a[0] - b[0]);
      const used = new Set(), taken = new Set();
      for (const [, k, g] of pairs) if (!used.has(k) && !taken.has(g)) { used.add(k); taken.add(g); g.at[i] = ev[k].t; g.v = ev[k].t - run[i] * 60; }
      ev.forEach((e, k) => { if (!used.has(k)) groups.push({ v: e.t - run[i] * 60, at: { [i]: e.t } }); });
    }
    const old = prev.filter(p => p.path === path), claimed = new Set();
    for (const g of groups.sort((a, b) => a.v - b.v)) {
      const j = Math.min(...Object.keys(g.at)), arr = [], dep = [];
      for (let i = j; i < seq.length; i++) arr[i] = Math.max(g.at[i] ?? -1, i > j ? (g.at[i] ? arr[i - 1] + 40 : arr[i - 1] + (run[i] - run[i - 1]) * 60) : g.at[i]);
      for (let i = j - 1; i >= 0; i--) arr[i] = arr[i + 1] - (run[i + 1] - run[i]) * 60;
      const mate = old.filter(p => !claimed.has(p.id) && Math.abs(p.v - g.v) < TOL).sort((a, b) => Math.abs(a.v - g.v) - Math.abs(b.v - g.v))[0];
      if (mate) claimed.add(mate.id);
      for (let i = 0; i < seq.length; i++) dep[i] = i ? arr[i] + DWELL : arr[i];
      if (j > 0) { // it has already left stop j-1, even if it is running slow
        dep[j - 1] = Math.min(dep[j - 1], mate && mate.dep[j - 1] < now ? mate.dep[j - 1] : now);
        arr[j - 1] = Math.min(arr[j - 1], dep[j - 1] - (j > 1 ? DWELL : 0));
        for (let i = j - 2; i >= 0; i--) { dep[i] = Math.min(dep[i], arr[i + 1] - 30); arr[i] = Math.min(arr[i], dep[i]); }
      }
      out.push({ id: mate ? mate.id : path + '@L' + Math.round(g.v), path, line: path.split(':')[0], v: g.v, arr, dep, live: true, known: j });
    }
  }
  return out;
}

/* ---------- trip planner: earliest arrival over real departures ---------- */

// Stations near enough to change between on foot, in seconds. main.js adds these once both networks are loaded.
export const WALKS = {};
export const CHANGE = 120;

function connections(trains, seqs, t0) {
  const con = [];
  for (const tr of trains) for (let i = 0; i < tr.arr.length - 1; i++) { const dep = tr.dep[i]; if (dep >= t0) con.push({ tr, i, a: seqs[tr.path][i], b: seqs[tr.path][i + 1], dep, arr: tr.arr[i + 1] }); }
  return con.sort((a, b) => a.dep - b.dep || a.arr - b.arr);
}
function scan(con, from, to, t0, change) {
  const best = { [from]: t0 - change }, link = {}, board = new Map();
  const walk = k => { for (const [w, sec] of WALKS[k] || []) if (best[k] + sec < (best[w] ?? Infinity)) { best[w] = best[k] + sec; link[w] = { walk: sec, from: k }; } };
  walk(from);
  for (const c of con) {
    if (c.dep < t0) continue; if (c.dep >= (best[to] ?? Infinity)) break;
    if (!board.has(c.tr.id) && (best[c.a] ?? Infinity) + change <= c.dep) board.set(c.tr.id, c);
    if (board.has(c.tr.id) && c.arr < (best[c.b] ?? Infinity)) { best[c.b] = c.arr; link[c.b] = [board.get(c.tr.id), c]; walk(c.b); }
  }
  if (!link[to]) return null;
  const legs = [];
  for (let at = to; at !== from;) {
    const l = link[at];
    if (l.walk) { legs.unshift({ walk: l.walk, from: l.from, to: at }); at = l.from; continue; }
    const [a, b] = l; legs.unshift({ train: a.tr, from: a.a, to: b.b, dep: a.dep, arr: b.arr, i: a.i, j: b.i + 1 }); at = a.a;
  }
  legs.forEach((l, i) => { // a walk starts when the train before it arrives, or just in time for the first train
    if (l.walk) { l.dep = i ? legs[i - 1].arr : legs[1] ? legs[1].dep - l.walk : t0; l.arr = l.dep + l.walk; }
  });
  return legs;
}
export const plan = (trains, seqs, from, to, t0, change = CHANGE) => scan(connections(trains, seqs, t0), from, to, t0, change);
export function options(trains, seqs, from, to, t0, n = 3) {
  const con = connections(trains, seqs, t0), out = []; let t = t0;
  while (out.length < n) {
    const legs = scan(con, from, to, t, CHANGE); if (!legs) break;
    if (legs.length === 1 && legs[0].walk) { out.push(legs); break; }
    const next = legs[0].dep + 1, later = scan(con, from, to, next, CHANGE); t = next;
    if (later && later.at(-1).arr <= legs.at(-1).arr) continue; // leaves earlier but gets there no sooner
    out.push(legs);
  }
  return out;
}
