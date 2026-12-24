// Pretend monorail breakdowns. Disney doesn't say when a monorail breaks down, so every one of these is made up, and the page and Hudson both say so.
// One stops on the beam between two stations. The shop sends out a train that was resting, which takes over at the Magic Kingdom. Then the
// A work tractor drives out to the broken one, pulls it in to the Magic Kingdom, where everybody gets off, and takes it to the shop. One that
// has just left the Magic Kingdom goes round slowly by itself first, and the tractor meets it there. The trains behind it wait, so nothing ever overlaps.

// Why it stopped. Real things that real monorails have (doors, rubber tires, power from the side of the beam), but which one it was is made up.
export const WHY = [['A door sensor', 'A sensor says one of the doors isn’t shut all the way. The train won’t move until it does.'], ['A flat tire', 'Monorails roll on rubber tires, and one of them went flat.'], ['No power', 'The part that picks up electricity from the side of the beam came loose.'],
  ['Stuck brakes', 'The brakes came on by themselves and won’t let go.'], ['A computer problem', 'The computer lost track of the train ahead, so it stopped to be safe.'], ['A hot motor', 'One of the motors got too hot and shut itself off.']];
export const MADE = 'Disney doesn’t say when a monorail breaks down, so these are made up.';

// Small delays: a train waits at a station for a few minutes, and the ones behind it wait their turn. Made up as well
export const SLOW = [['A big crowd', 'So many people are getting on that the train needs a little more time.'], ['A stroller in the door', 'A stroller was in the doorway, so the doors had to open again.'], ['A duck on the beam', 'A duck is sitting on the beam, and nobody wants to rush it.'],
  ['A change of drivers', 'One driver is going home, and the next one is getting ready.'], ['A signal check', 'The crew is checking a signal before the train goes.'], ['A lost hat', 'Somebody’s hat fell next to the beam, and the crew is getting it.']];
const HOLDS = 7; // how many a line has in a day
const A_DAY = 4, MOVE = 8.5; // breakdowns a day, and metres a second to and from the shop
const LINE = { WDW_X: { stops: 2, from: [0], home: 1 }, WDW_R: { stops: 5, from: [0, 1, 2], home: 3 } }; // stops in a lap, the stops after which one can break down, and where the Magic Kingdom comes
export const LOOK = 18, FIXED = 170, LEAVE = 35; // seconds: from when it is in the shop until the crew has looked at it, until they know how it went, and from then until it may go out again
const KINGDOM = 3; // among the stations
// the work tractor: metres a second, seconds to speed up and slow down, how far ahead of the shop's own train it starts, and from the middle of a train to the middle of a tractor on its end
const TOW = { v: 11, ease: 22, door: 40, off: 36.5 }, drive = d => Math.abs(d) / TOW.v + TOW.ease;

/* The way to the shop and back: from the Magic Kingdom along the beam to where the shop's own beam leaves it. */
export function shopWays(net) {
  const read = p => { const o = []; let x = 0, y = 0; for (let i = 0; i < p.p.length; i += 2) o.push([(x += p.p[i]) / 10, (y += p.p[i + 1]) / 10, p.e[i / 2]]); return o; }, far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const write = q => { const p = [], e = []; let x = 0, y = 0; for (const [a, b, h] of q) { const X = Math.round(a * 10), Y = Math.round(b * 10); p.push(X - x, Y - y); x = X; y = Y; e.push(h); } return { p, e }; }, long = q => q.reduce((s, v, i) => s + (i ? far(v, q[i - 1]) : 0), 0);
  const spur = read(net.spurs[0]), ways = {}; let cross = null;
  for (const [line, way] of [['WDW_X', -1], ['WDW_R', 1]]) {
    const pat = net.patterns.find(p => p.l === line && p.k.includes(KINGDOM) && (way > 0 || p.k.at(-1) === KINGDOM)), q = read(net.shapes[pat.s]), stop = pat.d[pat.k.indexOf(KINGDOM)], s = [0]; for (let i = 1; i < q.length; i++) s[i] = s[i - 1] + far(q[i], q[i - 1]);
    let j = 0; q.forEach((v, i) => { if (far(v, spur[0]) < far(q[j], spur[0])) j = i; });
    let run = q.map((v, i) => [...v, s[i]]).filter((v, i) => way > 0 ? v[3] > stop - 110 && i < j : v[3] < stop + 110 && i > j); if (way < 0) run.reverse();
    const lead = Math.abs(run[0][3] - stop), off = [spur[0][0] - q[j][0], spur[0][1] - q[j][1]], ease = v => { const u = Math.max(0, 1 - Math.abs(s[j] - v[3]) / 60), k = u * u * (3 - 2 * u); return [v[0] + off[0] * k, v[1] + off[1] * k, v[2]]; }; run = run.map(v => (way > 0 ? ease(v) : v.slice(0, 3)));
    if (way > 0) cross = write([...run.filter((v, i) => far(v, spur[0]) < 64), spur[0]]); // the two beams run side by side here, and this joins them
    const out = [...run, ...spur], L = long(out); ways[line] = { out: write(out), back: write(out.slice().reverse()), at: [lead, L - 34], tail: 34, turn: long(run) - lead, secs: Math.round((L - 34 - lead) / MOVE) };
  }
  return { ways, cross };
}

/* A line's whole day, one departure at a time, so a stopped train holds up those behind it. */
export function run(o) { // now and then the train ahead reaches the Magic Kingdom later than expected. Then the spare has to leave the shop later, so work the day out again
  for (let n = 0; ; n++) { const r = day(o); let ok = true; for (const x of r.told) { const need = x.after(); if (x.goes < need - 1 && n < 8) { x.T.push = need; ok = false; } } if (ok || n === 8) return r; }
}
function day({ line, runs, secs, units, first, shut, stay, who, troubles, way, busy, holds = [] }) {
  const H = secs / units, GAP = .8 * H, K = LINE[line], N = K.stops, legs = [], where = []; runs.forEach((r, k) => r.arr.slice(1).forEach((a, i) => { legs.push(a - r.dep[i]); where.push([k, i]); }));
  const U = Array.from({ length: units }, (_, u) => ({ u, who: { i: who[u] }, p: 0, ready: first + u * H + stay, arr: [first + u * H], dep: [], floor: [], halt: [], hold: null, list: [], done: false })), told = [], todo = troubles.slice(), slow = [], late = holds.slice();
  const lead = x => U[(x.u + units - 1) % units], idx = (x, p) => (x.u ? p : p - N); // the train ahead, and which of its stops is the same one
  const begin = (x, p) => { const [k, i] = where[p % N]; if (!i && !x.cur?.fresh) { x.cur && (x.cur.next = true); x.cur = { k: Math.floor(p / N), r: runs[k], who: x.who, from: p, stops: runs[k].arr.length, unit: x.u }; x.list.push(x.cur); } if (x.cur) x.cur.fresh = false; };
  const outside = (leg, back = 0) => 1 - Math.min(.5, (260 + back) / (leg * 9.5)); // how far along a train stops to wait for the one at the next stop
  const clash = t => busy.some(b => Math.abs(b - t) < 52);
  function go(x) {
    const p = x.p, L = lead(x), q = idx(x, p), leg = legs[p % N]; let t = x.ready;
    if (!where[p % N][1] && where[p % N][0] === 0 && !x.forced && x.arr[p] >= shut) { x.done = true; return; } // the day ends once a lap is finished
    if (!x.forced && !L.done && q >= 0) { if (L.dep[q] === undefined || L.arr[q + 1] === undefined || L.hold?.p === q) { x.ready = Math.max(x.ready, L.ready) + .5; return; } t = Math.max(t, L.dep[q] + GAP, L.arr[q + 1] - leg + 100, L.halt[q]?.wait ? L.halt[q].b + 25 - leg * outside(leg) : 0); } // not before the place to wait outside the next stop is free
    if (x.floor[p + 1]) t = Math.max(t, x.floor[p + 1] - leg); if (t > x.ready + .01) { x.ready = t; return; } // look again when it is time
    const W = x.forced ? -1 : late.findIndex(h => h.t <= t && (h.unit === undefined || h.unit === x.u)); // a small delay: it stays where it is for a while
    if (W >= 0) { const h = late.splice(W, 1)[0]; if (x.arr[p] < shut - 900 && told.every(r => t > r.bEnd + 60)) { const [k, i] = where[p % N]; slow.push({ ...h, line, a: t, b: t + h.secs, who: x.who, stop: runs[k].p.seq[i] }); x.ready = t + h.secs; return; } }
    begin(x, p); const back = x.forced ? 85 : 0; x.forced = false; // back: the one taking over may find another already waiting, so it stops a train's length behind it
    x.dep[p] = t; const T = todo[0];
    if (T?.back) { if (p % N === K.home - 1 && T.t <= t && x.arr[p] < shut - 1500) return swap(x, p, t, leg, todo.shift()); }
    else if (T && (T.unit === undefined ? K.from.includes(p % N) : T.unit === x.u) && x.arr[p] < shut - 1800 && (x.who.i !== undefined || told.length > 2 || T.asked) && (!x.who.mended || T.asked) && T.t <= t + leg * .68) return breaks(x, p, t, leg, todo.shift());
    x.arr[p + 1] = t + leg; x.hold = { p, leg, f: outside(leg, back) }; x.ready = t + leg * .8;
  }
  function pull(x) { // almost at the next stop: wait outside when the train ahead is still there
    const { p, leg, f } = x.hold, L = lead(x), q = idx(x, p + 1), far = (1 - f) * leg * 1.25 + 8; if (!L.done && q >= 0) { const gone = L.dep[q]; if (gone === undefined) { x.ready = Math.max(x.ready, L.ready) + .5; return; } if (gone + 42 > x.arr[p + 1]) { const b = Math.max(x.dep[p] + leg * f + 12, gone + 42 - far); x.halt[p] = { f, a: x.dep[p] + leg * f + 6, b, wait: true }; x.arr[p + 1] = b + far; } }
    x.hold = null; x.p = p + 1; x.ready = x.arr[p + 1] + stay;
  }
  function breaks(x, p, dep, leg, T) {
    const L = lead(x), lap = p - p % N, late = p % N >= K.home, B = late ? lap + N : p, home = (late ? B : lap) + K.home, t1 = Math.max(T.t, dep + 50 + T.r * (leg * .68 - 50)), f = (t1 - dep - 22) / (leg - 22), spare = {}; // f: how far along it stands
    const D = [(1 - f) * leg * 1.6 + 10]; for (let i = p + 1; i < home; i++) D.push(stay, legs[i % N] * 1.3); const rest = D.reduce((a, b) => a + b, 0);
    let ahead = -1e9; if (!L.done && idx(x, home) >= 0) { const q = idx(x, home); let i = q; while (i >= 0 && L.dep[i] === undefined && L.arr[i] === undefined) i--; ahead = L.dep[i] ?? L.arr[i] + stay; for (; i < q; i++) ahead += legs[(i + N) % N] + stay; } // when the train in front is out of the Magic Kingdom
    const R = line === 'WDW_R', meet = way.secs * (1 - way.turn / (way.at[1] - way.at[0])); const [run, stop] = where[p % N], AT = runs[run].p.at, long = way.at[1] - way.at[0], reach = (long - way.turn - TOW.door) / TOW.v + TOW.ease / 2, gate = v => { while (R && clash(v + reach)) v += 4; return v; }; // reach: how long the tractor takes to where the shop's beam meets the line
    const S0 = way.tail + TOW.door, segs = []; let ts, hook; const tour = () => { let t = ts; for (const g of segs) { g.t0 = t; t = g.t1 = t + drive(g.b - g.a); t += 10; } return t - 10; }; // S0: where it starts, on the way out of the shop
    if (!late) { // out before the other train, and back along the line to the front of the broken one
      ts = gate(Math.max(t1 + 60, T.push || 0, ahead + (R ? 112 : 10) - reach)); const nose = AT[stop] + (AT[stop + 1] - AT[stop]) * f + TOW.off, end = S0 - TOW.door + long;
      if (R) segs.push({ a: S0, b: end + AT[K.home] - nose, over: end, from: AT[K.home] }); else segs.push({ a: S0, b: end - way.turn + 22 }, { a: AT[K.home] - way.turn + 22, b: nose, main: true }); hook = tour();
    }
    let send = late ? Math.max(t1 + 100, T.push || 0, ahead + (R ? 112 - meet : 45 - way.secs)) : ts + 60; while (R && clash(send + meet)) send += 4;
    const inArr = send + way.secs, inDep = inArr + stay, t2 = Math.max(t1 + 240, inDep + 40 - rest, late ? 0 : hook + 35); let s = t2; const arr = [s += D[0]], deps = []; for (let i = 1; i < D.length; i += 2) { deps.push(s += D[i]); arr.push(s += D[i + 1]); }
    const bArr = arr.at(-1);
    if (late) { segs.push({ a: S0, b: S0 - TOW.door + long - TOW.off }); const all = drive(segs[0].b - S0); ts = gate(R ? Math.max(send + 60, inDep + 112 - reach, bArr + 15 - all) : Math.max(send + 60, bArr + 5 - reach)); hook = tour(); }
    let bDep = Math.max(bArr + 90, hook + 30); while (R && clash(bDep + way.secs - meet)) bDep += 4; const bEnd = bDep + way.secs;
    x.halt[p] = { f, a: t1, b: t2 }; arr.forEach((a, i) => { x.arr[p + 1 + i] = a; if (i < deps.length) x.dep[p + 1 + i] = deps[i]; });
    // B: when it is already past the Magic Kingdom, it has to finish this lap and go round to there again, which is a trip of its own
    const cur = x.cur, own = x.who; if (late) x.list.push(x.cur = { k: B / N, r: runs[0], who: own, from: B, stops: runs[0].arr.length, unit: x.u }); x.cur.broke = { p: B, home, bArr, bDep, bEnd, late: { arr: arr.slice(B - p), dep: deps.slice(B - p) }, whole: R };
    takeOver(x, home, spare, { v: t1 + 25, send, inArr, inDep, bDep, no: T.n }); if (T.fate === 'back') { const r = T.ret ||= { back: true, n: T.n + 'r' }; Object.assign(r, { t: bEnd + FIXED + LEAVE, of: T }); todo.unshift(r); T.own = own; } // once it is fixed it goes back out, before anything else happens
    const q = idx(x, home); told.push({ ...T, T, goes: late ? send : ts, tow: { ts, hook, late, segs, end: bEnd + 20 }, after: () => (L.dep[q] === undefined ? 0 : L.dep[q] + (late ? (R ? 112 - meet : 45 - way.secs) : (R ? 112 : 10) - reach)), path: runs[run].p.path, stop, line, t1, f, leg: p % N, own, spare, send, inArr, inDep, t2, bArr, bDep, bEnd, cur, stock: x.list.at(R ? -2 : -1) });
  }
  function takeOver(x, home, who, { v, send, inArr, inDep, bDep, no }) { // from the Magic Kingdom on, another train does what this one did
    const R = line === 'WDW_R'; x.arr[home] = inArr; x.dep[home] = undefined; x.who = who; x.p = home; x.ready = inDep; x.forced = true; x.list.push(x.cur = { spare: true, who, v, send, inArr, unit: x.u, no, next: true });
    if (R) x.list.push(x.cur = { k: Math.floor(home / N), r: runs[0], who, from: home, stops: 3, part: K.home, unit: x.u, fresh: true }); // the rest of the lap
    U[(x.u + 1) % units].floor[home + (x.u + 1 === units ? N : 0)] = bDep + (R ? 62 : 160);
  }
  // The fixed one goes back in service. It takes over at the Magic Kingdom from whichever train gets there next, and that one goes to rest in the shop
  function swap(x, p, dep, leg, T) {
    const L = lead(x), home = p + 1, R = line === 'WDW_R', meet = way.secs * (1 - way.turn / (way.at[1] - way.at[0])), [run, stop] = where[p % N], AT = runs[run].p.at, q = idx(x, home), own = x.who, gap = R ? 112 - meet : 45 - way.secs;
    let ahead = -1e9; if (!L.done && q >= 0) ahead = L.dep[q] ?? (L.arr[q] ?? L.dep[q - 1] + legs[(q - 1 + N) % N]) + stay;
    let send = Math.max(T.t, T.push || 0, dep + (R ? -185 : 5), ahead + gap); while (R && clash(send + meet)) send += 4;
    const inArr = send + way.secs, inDep = inArr + stay, f = Math.min(outside(leg, 60), R ? 1 : 1 - (way.turn + 150) / (AT[stop + 1] - AT[stop])), far = (1 - f) * leg * 1.25 + 8; let bArr = dep + leg; // it waits outside while the other one is still there
    if (bArr < inDep + 40) { const a = dep + leg * f + 6, b = Math.max(a + 6, inDep + 40 - far); x.halt[p] = { f, a, b, wait: true }; bArr = b + far; }
    let bDep = bArr + 90; while (R && clash(bDep + way.secs - meet)) bDep += 4; const bEnd = bDep + way.secs; x.cur.broke = { p, home, bArr, bDep, bEnd, late: { arr: [bArr], dep: [] }, whole: R }; const cur = x.cur;
    T.of.own.mended = true; takeOver(x, home, T.of.own, { v: send - 30, send, inArr, inDep, bDep, no: T.n });
    told.push({ T, back: true, of: T.of, goes: send, after: () => (L.dep[q] === undefined ? 0 : L.dep[q] + gap), line, t1: send - 30, own, spare: T.of.own, send, inArr, inDep, bArr, bDep, bEnd, cur, stock: x.list.at(R ? -2 : -1) });
  }
  for (let guard = 0; guard < 2e5 && U.some(x => !x.done); guard++) { const x = U.filter(x => !x.done).sort((a, b) => a.ready - b.ready || a.u - b.u)[0]; x.hold ? pull(x) : go(x); }
  return { units: U, told, slow };
}

// When they happen on a day, spread between opening and closing. Two never overlap. mine: those someone asked for
export function troublesOn(n, open, shut, roll, mine) {
  const a = open + 4500, step = (shut - 7200 - a) / A_DAY, own = mine.map(m => ({ ...m })), auto = Array.from({ length: A_DAY }, (_, i) => ({ t: a + step * (i + .15 + .6 * roll(i + 200, n)), line: roll(i + 230, n) < .5 ? 'WDW_X' : 'WDW_R', r: roll(i + 260, n) })).filter(x => !own.some(m => x.t > m.t - 1100 && x.t < m.t + 3000));
  const order = WHY.map((_, i) => [roll(i + 290, n), i]).sort((x, y) => x[0] - y[0]).map(x => x[1]); /* fate: how it goes in the shop. Back in service, fixed but not needed, or not today */ return [...auto, ...own].sort((x, y) => x.t - y.t).map((x, i) => { const f = roll(i + 380, n); return { why: order[i % order.length], fate: f < .68 ? 'back' : f < .82 ? 'ready' : 'night', ...x, n: i }; });
}

// The small delays of a day, spread over it and kept clear of the breakdowns. auto: the breakdowns nobody asked for. mine: the delays someone asked for
export function holdsOn(n, open, shut, roll, auto, mine) {
  const l = []; ['WDW_X', 'WDW_R', 'WDW_E'].forEach((line, j) => { const a = open + 1500, step = (shut - 3000 - a) / HOLDS; for (let i = 0; i < HOLDS; i++) { const k = 400 + j * 40 + i, t = a + step * (i + .1 + .8 * roll(k, n)); if (!auto.some(x => t > x.t - 900 && t < x.t + 2700)) l.push({ t, line, secs: 120 + 30 * Math.floor(roll(k + 150, n) * 7), why: Math.floor(roll(k + 300, n) * SLOW.length) }); } });
  return [...l.filter(x => !mine.some(m => m.line === x.line && Math.abs(m.t - x.t) < 900 && x.t > m.t - 5)), ...mine].sort((a, b) => a.t - b.t);
}
