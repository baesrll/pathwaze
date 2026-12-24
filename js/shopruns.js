// When the monorail closes, its trains drive to the shop behind the Magic Kingdom one after another, and before it opens they come out again.
// The beams, the switches and the way there are the real ones. The order and the minutes are ours: Disney doesn't say how it does this.
const MOVE = 8.5, SWITCH = 'wJ', FAST = 9; // metres a second on the shop's own beam, and over the switches
const secs = d => 22 + d / FAST; // for a short move, with speeding up and slowing down
// how long until a train that covers `long` metres in T seconds has gone d of them, by the way trains speed up and slow down (see locate)
const after = (d, long, T) => { const a = Math.min(.45, 22 / T); return T * (d / long * (1 - a) + a / 2); };

const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const read = p => { const o = []; let x = 0, y = 0; for (let i = 0; i < p.p.length; i += 2) o.push([(x += p.p[i]) / 10, (y += p.p[i + 1]) / 10, p.e[i / 2]]); return o; };
const write = q => { const p = [], e = []; let x = 0, y = 0; for (const [a, b, h] of q) { const X = Math.round(a * 10), Y = Math.round(b * 10); p.push(X - x, Y - y); x = X; y = Y; e.push(h); } return { p, e }; }, long = q => q.reduce((s, v, i) => s + (i ? far(v, q[i - 1]) : 0), 0);
const close = (q, v) => { let j = 0; q.forEach((w, i) => { if (far(w, v) < far(q[j], v)) j = i; }); return j; };
const cut = (q, s0, s1) => { const o = []; let s = 0; for (let i = 0; i < q.length; i++) { if (i) s += far(q[i], q[i - 1]); if (s >= s0 && s <= s1) o.push(q[i]); } return o; };

// which of the map's pieces of beam ends at each place in the shop, by the order of SHOP.beams in resort.js: the piece itself, and the one it turns off from
const PIECE = [[9, 1], [10, 1], [11, 1], [1, 0], [6, 1], [7, 1], [2, 0], [3, 0], [0, 0], [5, 0], [4, 0]];
export const WAITS = 8, OUTSIDE = 'abcdefgh'; // trains that fit on the beam just outside the shop
export function shopPaths(net, ways) { // [path, line, points, stops, metres to each]
  const out = [], spur = net.spurs.map(read), turn = {}; // turn: metres from the Magic Kingdom to where each line's way leaves it
  for (const [line, w] of [['WDW_X', ways.WDW_X], ['WDW_R', ways.WDW_R]]) {
    const all = read(w.out), c = 'W' + line.at(-1); turn[line] = w.turn;
    const put = (k, q, end) => { const L = long(q); out.push([`${c}S${k}:NY`, line, write(q), ['w3', 'wS'], [w.at[0], L - end]], [`${c}F${k}:NY`, line, write(q.slice().reverse()), ['wS', 'w3'], [end, L - w.at[0]]]); };
    PIECE.forEach(([n, from], k) => { if (k === 10) return; let q = all; if (from) q = [...q.slice(0, close(q, spur[1][0])), ...spur[1]]; if (n > 1) q = [...q.slice(0, close(q, spur[n][0])), ...spur[n]]; else if (n === 1) q = [...all.slice(0, close(all, spur[1][0])), ...spur[1]]; put(k, q, 34); });
    const door = long(all.slice(0, close(all, spur[1][0]) + 1)); for (let j = 0; j < WAITS; j++) put(OUTSIDE[j], cut(all, 0, door - 10), 40 + 72 * j); // a: the nearest to the doors
  }
  // the EPCOT Line's trains cross over to the Express Line's beam at the Ticket Center: out past the switch, and back over it
  const E = read(net.shapes[3]), X = read(net.shapes[1]), link = spur[12], at = long(E.slice(0, close(E, link.at(-1)) + 1)), on = close(X, link[0]), J = cut(E, 0, at + 78), K = [...cut(E, at + 2, at + 78).reverse(), ...link.slice().reverse(), ...cut(X, 100, long(X.slice(0, on + 1)) - 2).reverse()], LJ = long(J), LK = long(K);
  out.push(['WEJ:NY', 'WDW_E', write(J), ['w0', SWITCH], [160, LJ - 38]], ['WEG:NY', 'WDW_E', write(J.slice().reverse()), [SWITCH, 'w0'], [38, LJ - 160]], ['WEK:NY', 'WDW_E', write(K), [SWITCH, 'w0'], [38, LK - 60]], ['WEH:NY', 'WDW_E', write(K.slice().reverse()), ['w0', SWITCH], [60, LK - 38]]);
  return { out, turn, link: { J: LJ - 38 - 160, K: LK - 98, a: 38, b: 76 + long(link) } }; // a, b: where the beam between the lines begins and ends on K, from the start of the drawing
}

/* The day's first and last drives. units: { u, line, who, first, last }: when each has to be at the Ticket Center, and when it gets there for the last time.
   busy: when the Express Line passes the place where the shop's beam leaves. Gives each one's legs: { path, arr, dep, halts } */
export function shopRuns({ units, laps, info, turn, link, rests, busy, berths }) {
  const X = units.filter(x => x.line === 'WDW_X'), R = units.filter(x => x.line === 'WDW_R'), Eu = units.filter(x => x.line === 'WDW_E'), leg = (r, i) => r.arr[i + 1] - r.dep[i], [XN, XJ] = laps.WDW_X.runs, RL = laps.WDW_R.runs[0], span = p => info[p].at.at(-1) - info[p].at[0];
  const way = (c, d, k) => `W${c}${d}${k}:NY`, spot = i => (i < 10 ? berths[i] : OUTSIDE[i - 10]), time = p => span(p) / MOVE, LK = link.K, ends = new Map(), starts = new Map();
  const passX = after(info['WX:NY'].at[1] - info['WX:NY'].at[0] - turn.WDW_X, info['WX:NY'].at[1] - info['WX:NY'].at[0], leg(XN, 0)); // from the Ticket Center to the shop's switch
  /* the evening */ {
    const cross = busy.slice(), spur = [], home = []; let gone = -1e9; // home: { x, T, D, legs }, at the Magic Kingdom from T to D
    const toKingdom = (x, d0, a, legs, line) => { const T = d0 + leg(XN, 0), D = T + 40, s = after(turn.WDW_X, span('WXS8:NY'), time('WXS8:NY')); legs.push({ path: 'WX:NY', arr: [a, T], dep: [d0, T] }); cross.push(d0 + passX, D + s); spur.push(D + s); home.push({ x, c: 'X', T, D, legs }); };
    for (const x of X.slice().sort((a, b) => a.last - b.last)) { const d0 = Math.max(x.last + 60, gone + 200); gone = d0; toKingdom(x, d0, x.last, []); }
    let rel = gone + 110 - 200, n = 0; for (const x of Eu.slice().sort((a, b) => a.last - b.last)) {
      const d0 = x.last + 60, a1 = d0 + secs(link.J), d1 = a1 + 12, slot = link.b - 38 - 76 - 71 * n++, f = slot / LK, there = d1 + secs(slot), legs = [{ path: 'WEJ:NY', arr: [x.last, a1], dep: [d0, a1] }]; rel = Math.max(rel + 200, there + 6);
      const free = rel < there + 7, a2 = free ? (rel = d1 + secs(LK)) - 0 : rel + secs(LK - slot); legs.push({ path: 'WEK:NY', arr: [a1, a2], dep: [d1, a2], ...(free ? {} : { halts: { 0: { f, a: there, b: rel, wait: true } } }) }); if (free) rel -= secs(LK - slot);
      toKingdom(x, a2 + 15, a2, legs);
    }
    gone = -1e9; for (const x of R.slice().sort((a, b) => a.last - b.last)) {
      const d0 = Math.max(x.last + 60, gone + 240), arr = [x.last], dep = [d0]; gone = d0; for (let i = 0; i < 3; i++) { arr[i + 1] = dep[i] + leg(RL, i); dep[i + 1] = arr[i + 1] + (i < 2 ? 20 : 0); }
      const T = arr[3], s = after(turn.WDW_R, span('WRS8:NY'), time('WRS8:NY')); let D = T + 30; while (cross.some(c => Math.abs(c - D - s) < 42) || spur.some(c => Math.abs(c - D - s) < 70)) D += 3; spur.push(D + s); home.push({ x, c: 'R', T, D, legs: [{ path: 'WRB:NY', arr, dep }] });
    }
    home.sort((a, b) => a.D - b.D).forEach((h, i) => { const k = spot(rests + i), path = way(h.c, 'S', k), t = h.D + time(path); h.legs.push({ path, arr: [h.T, t], dep: [h.D, t] }); ends.set(h.x, { legs: h.legs, spot: k, at: t }); });
  }
  /* the morning, the other way round */ {
    const out = [], spur = [], S = time('WXF8:NY'), s = S - after(turn.WDW_X, span('WXF8:NY'), S), P0 = Math.min(...X.map(x => x.first)); // s: from the shop until it is on the line
    const leave = (x, c, T, D, legs) => { out.push({ x, c, T, D, legs }); spur.push(T - S + s); };
    for (const x of X) leave(x, 'X', x.first - leg(XJ, 0) - 30, x.first - leg(XJ, 0), [{ path: 'WX:NJ', arr: [0, x.first], dep: [0, x.first] }]);
    Eu.slice().sort((a, b) => a.first - b.first).forEach((x, k) => {
      const need = secs(LK) + 12 + secs(link.J), Aq = Math.min(P0 - 200 * (3 - k), x.first - need - 25), d1 = Aq + 15, slot = LK - (link.a + 91) - 71 * Math.max(0, k - 1), f = slot / LK, there = d1 + secs(slot), go = x.first - secs(link.J) - 12 - secs(LK - slot), wait = k > 0 && go > there + 10, a2 = wait ? go + secs(LK - slot) : d1 + secs(LK), d2 = a2 + 12, a3 = d2 + secs(link.J);
      leave(x, 'X', Aq - leg(XJ, 0) - 30, Aq - leg(XJ, 0), [{ path: 'WX:NJ', arr: [0, Aq], dep: [0, Aq] }, { path: 'WEH:NY', arr: [Aq, a2], dep: [d1, a2], ...(wait ? { halts: { 0: { f, a: there, b: go, wait: true } } } : {}) }, { path: 'WEG:NY', arr: [a2, a3], dep: [d2, a3] }]);
    });
    const Q = time('WRF8:NY'), q = Q - after(turn.WDW_R, span('WRF8:NY'), Q); for (const x of R) {
      const a2 = x.first, d1 = a2 - leg(RL, 4), a1 = d1 - 20, D = a1 - leg(RL, 3); let T = D - 30; while (spur.some(c => Math.abs(c - (T - Q + q)) < 70) || busy.some(c => Math.abs(c - (T - Q + q)) < 42)) T -= 3;
      out.push({ x, c: 'R', T, D, legs: [{ path: 'WRM:NY', arr: [0, a1, a2], dep: [0, d1, a2] }] }); spur.push(T - Q + q);
    }
    out.sort((a, b) => a.T - b.T); const over = Math.max(0, rests + out.length - 10); out.forEach((h, i) => { const k = i < over ? OUTSIDE[over - 1 - i] : spot(rests + i - over), path = way(h.c, 'F', k), v = h.T - time(path); h.legs[0].arr[0] = h.T; h.legs[0].dep[0] = h.D; h.legs.unshift({ path, arr: [v - 5, h.T], dep: [v, h.T] }); starts.set(h.x, { legs: h.legs, spot: k, at: v - 5 }); });
  }
  return { starts, ends };
}
