// The Magic Kingdom's monorail station in 3D. The hall, its two platforms' beams and the long ramps down to the front gate lie where the map has them.
// The roofs, colours, lamps and people are our own drawing, with no Disney artwork, lettering or logos.
import * as THREE from '../vendor/three.module.min.js';

const BLUE = '#3e6aa8', DEEP = '#2f5388', WHITE = '#fbfaf5', CREAM = '#efe6d3', STONE = '#d8cdb8', GOLD = '#d9b04a', RAIL = '#7f97b5', GLASS = '#9cc3d6';
const FROM = -24, TO = 40, HALF = 13.6, DECK = 6.4, STEP = 4; // the hall, in metres along and across from the point where the trains stop

// S: { quad, tri, block, lathe, at } from resort.js. x, y, way: the station's middle and the way its beams run. beams: the two beams, as points on the map. roofed, folk: draw something into the roof, or into the crowd
export function mkStation({ quad, tri, block, lathe, at }, { x, y, way: [hx, hy], beams, roofed, folk }) {
  const X = (s, o) => x + hx * s + hy * o, Y = (s, o) => y + hy * s - hx * o, P = (s, o, h) => at(X(s, o), Y(s, o), h);
  const box = (s, o, long, wide, y0, y1, c, k, glow) => block(X(s, o), Y(s, o), hx, hy, long, wide, y0, y1, c, k, glow), turn = (s, o, rings, n, c, glow, every) => lathe(X(s, o), Y(s, o), rings, n, c, glow, every);
  const flat = (a, b, o, q, h, c, glow) => quad(P(a, o, h), P(b, o, h), P(b, q, h), P(a, q, h), c, glow), wall = (a, b, o, h, u, c, glow) => quad(P(a, o, h), P(b, o, h), P(b, o, u), P(a, o, u), c, glow), end = (s, o, q, h, u, c, glow) => quad(P(s, o, h), P(s, q, h), P(s, q, u), P(s, o, u), c, glow);
  const zero = at(0, 0), P0 = [-zero[0], zero[2]]; // back to map metres
  // how far across each beam is, at s metres along
  const lane = beams.map(q => q.map(p => [(p.x - x) * hx + (p.y - y) * hy, (p.x - x) * hy - (p.y - y) * hx]).filter(p => Math.abs(p[0]) < 80 && Math.abs(p[1]) < 25).sort((a, b) => a[0] - b[0])).sort((a, b) => a[0][1] - b[0][1]);
  const across = (i, s) => { const l = lane[i]; let k = 1; while (k < l.length - 1 && l[k][0] < s) k++; const [a, b] = [l[k - 1], l[k]]; return a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, (s - a[0]) / (b[0] - a[0]))); }, WAY = 1.8; // room for the train on each side of its beam

  /* the platforms: one between the beams, and one outside each */
  for (let s = FROM; s < TO; s += STEP) {
    const t = s + STEP, [r0, r1, e0, e1] = [across(0, s), across(0, t), across(1, s), across(1, t)], floor = (a, b, c, d, h, col) => quad(P(s, a, h), P(s, b, h), P(t, d, h), P(t, c, h), col), face = (a, b, h, u, c, l) => quad(P(s, a, h), P(t, b, h), P(t, b, u), P(s, a, u), c, l);
    for (const [a, b, c, d] of [[-HALF, r0 - WAY, -HALF, r1 - WAY], [r0 + WAY, e0 - WAY, r1 + WAY, e1 - WAY], [e0 + WAY, HALF, e1 + WAY, HALF]]) { floor(a, b, c, d, DECK, (s / STEP) % 2 ? '#e4d8c0' : '#ded1b7'); floor(a, b, c, d, DECK - .7, '#b5aa95'); }
    for (const [a, b, g] of [[r0 - WAY, r1 - WAY, -1], [r0 + WAY, r1 + WAY, 1], [e0 - WAY, e1 - WAY, -1], [e0 + WAY, e1 + WAY, 1]]) { floor(a, a + g * .5, b, b + g * .5, DECK + .02, '#f0c94a'); face(a, b, DECK - .7, DECK, '#a99d88'); // a yellow line along the edge, then the gates with room at the doors
      const m = (a + b) / 2 + g * .75; box(s + 1.2, m, 1.9, .1, DECK + .15, DECK + 1.1, BLUE); box(s + 1.2, m, 2, .16, DECK + 1.1, DECK + 1.2, GOLD); }
    for (const g of [-1, 1]) { wall(s, t, g * HALF, DECK - 1.5, DECK - .1, WHITE); wall(s, t, g * (HALF + .04), DECK - .95, DECK - .5, BLUE); wall(s, t, g * (HALF + .08), DECK - .2, DECK, GOLD); if (s >= 4 || s < -8) { wall(s, t, g * (HALF - .1), DECK + .95, DECK + 1.1, WHITE); for (let i = 0; i < 6; i++) box(s + i * STEP / 6, g * (HALF - .1), .09, .09, DECK, DECK + 1, WHITE); } }
  }
  for (const s of [FROM, TO]) { end(s, -HALF, across(0, s) - WAY, DECK - 1.5, DECK, WHITE); end(s, across(0, s) + WAY, across(1, s) - WAY, DECK - 1.5, DECK, WHITE); end(s, across(1, s) + WAY, HALF, DECK - 1.5, DECK, WHITE); for (const [a, b] of [[-HALF, across(0, s) - WAY], [across(1, s) + WAY, HALF]]) { end(s, a, b, DECK + .95, DECK + 1.1, WHITE); for (let i = 0; i <= 4; i++) box(s, a + (b - a) * i / 4, .09, .09, DECK, DECK + 1, WHITE); } }

  /* downstairs: arches, and lit windows behind them */
  for (const g of [-1, 1]) for (let s = FROM; s < TO; s += 8) {
    for (const e of [s, s + 8]) { box(e, g * (HALF - .4), .9, .9, 0, 4.9, WHITE); box(e, g * (HALF - .4), 1.25, 1.25, 0, .7, STONE); box(e, g * (HALF - .4), 1.2, 1.2, 3.2, 3.5, GOLD); }
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI, b = (i + 1) / 8 * Math.PI, p = q => [s + 4 - Math.cos(q) * 3.5, 3.4 + Math.sin(q) * 1.45]; const [u, h] = p(a), [v, k] = p(b); quad(P(u, g * HALF, h), P(v, g * HALF, k), P(v, g * HALF, 4.95), P(u, g * HALF, 4.95), WHITE); }
    wall(s, s + 8, g * 9.9, 0, 4.9, CREAM); for (let i = 0; i < 3; i++) { wall(s + .7 + i * 2.5, s + 2.5 + i * 2.5, g * 9.96, .5, 3.5, GLASS, .9); }
  }
  flat(FROM - 1, TO + 1, -HALF - .6, HALF + .6, .06, STONE); for (const s of [FROM + .2, TO - .2]) { end(s, -9.9, 9.9, 0, 4.9, CREAM); for (let i = -3; i <= 3; i++) end(s + (s < 0 ? -.06 : .06), i * 2.6 - .9, i * 2.6 + .9, 0, 3.4, GLASS, .9); }

  /* the two ramps down to the front gate, bending in toward each other as the real ones do */
  const curve = new THREE.CatmullRomCurve3([[4, 18.5], [-8, 18.5], [-24, 18.5], [-39, 17.4], [-49, 13.6], [-57.5, 8.6]].map(p => new THREE.Vector3(...p, 0))), N = 26, pts = curve.getSpacedPoints(N), LEVEL = 6, high = i => DECK * (1 - Math.max(0, i - LEVEL) / (N - LEVEL)), WIDE = 2.8;
  for (const g of [-1, 1]) {
    const e = (i, o, h) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N, i + 1)], L = Math.hypot(b.x - a.x, b.y - a.y); return P(pts[i].x - (b.y - a.y) / L * o, g * (pts[i].y + (b.x - a.x) / L * o), high(i) + h); }; // o: toward the station is above 0
    for (let i = 0; i < N; i++) {
      const j = i + 1, up = (o, h, u, c) => quad(e(i, o, h), e(j, o, h), e(j, o, u), e(i, o, u), c), top = (o, q, h, c) => quad(e(i, o, h), e(j, o, h), e(j, q, h), e(i, q, h), c), open = pts[i].x > -7.4;
      top(-WIDE, WIDE, .02, i % 2 ? '#e4d8c0' : '#ded1b7'); top(-WIDE, WIDE, -.55, '#a99d88');
      for (const o of [-WIDE, WIDE]) { if (o < 0 || !open) { up(o, 0, .95, WHITE); up(o * .955, 0, .95, WHITE); top(o * 1.03, o * .93, .95, BLUE); } up(o, -.55, 0, WHITE); up(o * 1.005, -.38, -.18, BLUE); }
      if (i % 3 === 1 && high(i) > 1.4) for (const o of [-1.9, 1.9]) { const q = e(i, o, 0); lathe(q[0] + P0[0], P0[1] - q[2], [[.42, 0], [.36, high(i) - .5]], 8, WHITE); }
      if (i % 3 === 2) { const o = -WIDE * .97, q = e(i, o, 0), a = q[0] + P0[0], b = P0[1] - q[2], h = high(i); lathe(a, b, [[.07, h + .9], [.05, h + 3.4]], 5, DEEP); lathe(a, b, [[.05, h + 3.4], [.28, h + 3.6], [.28, h + 3.9], [.04, h + 4.15]], 7, '#fff3cf', 1); }
    }
    flat(-8, 4, g * HALF, g * 15.8, DECK, '#e4d8c0'); flat(-8, 4, g * HALF, g * 15.8, DECK - .55, '#a99d88'); for (const s of [-8, 4]) end(s, g * HALF, g * (s > 0 ? 21.3 : 15.7), DECK - .55, DECK + .95, WHITE); // from the platform to the ramp
    for (let i = 0; i < 9; i++) { const s = 10 + i * 3.6; turn(s, g * 17.2, [[.5, 0], [1.25, .7], [1.1, 1.5], [.1, 1.9]], 7, ['#5f8f4e', '#6d9d58', '#557f47'][i % 3]); if (i % 2) turn(s + 1.7, g * 16.6, [[.6, 0], [.75, .5], [.05, .75]], 6, ['#d9596b', '#f0c94a', '#ffffff'][i % 3]); } // hedges and flowers
  }
  // the square at the bottom, with a bed of flowers, and steps at the other end
  turn(-66, 0, [[11, .05], [.01, .07]], 28, '#dccfb6'); turn(-66, 0, [[3.4, 0], [3.4, .6], [3, .6]], 20, WHITE); turn(-66, 0, [[3, .5], [1.9, 1], [.05, 1.25]], 20, '', 0, i => ['#d9596b', '#5f8f4e', '#f0c94a', '#5f8f4e'][i % 4]); turn(-66, 0, [[.16, 1], [.1, 5.2]], 6, DEEP); for (const [a, b] of [[0, 0], [.9, 0], [-.9, 0], [0, .9], [0, -.9]]) turn(-66 + a, b, [[.05, a || b ? 4.5 : 5.2], [.33, a || b ? 4.75 : 5.5], [.33, a || b ? 5 : 5.8], [.05, a || b ? 5.3 : 6.1]], 8, '#fff3cf', 1);
  for (let i = 0; i < 16; i++) box(TO + .4 + i * .75, 0, .75, 8.6, 0, DECK - (i + .5) * .4, i % 2 ? '#d6cbb5' : '#e2d7c1'); for (const o of [-4.4, 0, 4.4]) quad(P(TO, o, DECK + 1), P(TO + 12.4, o, 1), P(TO + 12.4, o, .8), P(TO, o, DECK + .8), GOLD);

  /* on the middle platform: a glass lift, benches, plants and lamps */
  box(TO - 5, 0, 3, 3, 0, DECK + 4.2, GLASS, 1, .55); box(TO - 5, 0, 3.3, 3.3, DECK + 4.2, DECK + 4.6, BLUE); for (const a of [-1.5, 1.5]) for (const b of [-1.5, 1.5]) box(TO - 5 + a, b, .22, .22, 0, DECK + 4.2, WHITE);
  for (let s = FROM + 6; s < TO - 10; s += 9) { for (const g of [-1, 1]) { box(s, g * .5, 3, .55, DECK + .42, DECK + .54, '#8a5a34'); box(s, g * .18, 3, .1, DECK + .54, DECK + 1.05, '#8a5a34'); } for (const a of [-1.2, 1.2]) box(s + a, 0, .12, 1.3, DECK, DECK + .44, DEEP); turn(s + 4.5, 0, [[.45, DECK], [.62, DECK + .6]], 8, WHITE); turn(s + 4.5, 0, [[.5, DECK + .55], [.95, DECK + 1.3], [.6, DECK + 2.1], [.05, DECK + 2.6]], 8, '#5f8f4e'); }

  /* the roof: a low one over each beam, and a tall one of glass down the middle */
  roofed(() => {
    const LOW = DECK + 4.4, SHED = LOW + 1.9, IN = 5.2, OUT = HALF + 1.3, TOP = SHED + 1.7, A = FROM - 1.2, B = TO + 1.2, L = 5.8, K = 8, arc = i => { const a = i / K * Math.PI; return [-Math.cos(a) * L, TOP + Math.sin(a) * 3.5]; }, n = 16, D = (B - A) / n;
    for (let i = 0; i < n; i++) {
      const a = A + i * D, b = a + D; for (const g of [-1, 1]) { quad(P(a, g * OUT, LOW), P(b, g * OUT, LOW), P(b, g * IN, SHED), P(a, g * IN, SHED), i % 2 ? BLUE : '#4472b2'); quad(P(a, g * OUT, LOW - .12), P(b, g * OUT, LOW - .12), P(b, g * IN, SHED - .12), P(a, g * IN, SHED - .12), WHITE, .35); wall(a, b, g * OUT, LOW - .45, LOW + .05, WHITE); wall(a, b, g * (IN + .02), SHED, TOP, GLASS, 1); box(a + D / 2, g * IN, .3, .3, SHED, TOP, WHITE); wall(a, b, g * L, TOP - .15, TOP + .15, GOLD);
        for (let j = 0; j < 4; j++) { const c = a + (j + .5) * D / 4; tri(P(c - .5, g * OUT, LOW - .45), P(c + .5, g * OUT, LOW - .45), P(c, g * OUT, LOW - .95), WHITE); } } // a lace edge
      for (let j = 0; j < K; j++) { const [o, h] = arc(j), [q, u] = arc(j + 1); quad(P(a + .25, o, h), P(b, o, h), P(b, q, u), P(a + .25, q, u), j === 0 || j === K - 1 ? BLUE : '#b9dbe8', j === 0 || j === K - 1 ? 0 : .75); quad(P(a, o * 1.015, h + .06), P(a + .25, o * 1.015, h + .06), P(a + .25, q * 1.015, u + .06), P(a, q * 1.015, u + .06), WHITE); }
    }
    for (const s of [A, B]) { // both ends: half a wheel of glass over the way in
      const w = s < 0 ? -.05 : .05; for (let j = 0; j < K; j++) { const [o, h] = arc(j), [q, u] = arc(j + 1); tri(P(s, 0, TOP), P(s, o, h), P(s, q, u), j % 2 ? '#a9d2e2' : '#c3e2ec', .85); quad(P(s + w, o, h), P(s + w, q, u), P(s + w, q * 1.09, TOP + (u - TOP) * 1.13 + .1), P(s + w, o * 1.09, TOP + (h - TOP) * 1.13 + .1), WHITE); }
      for (let j = 0; j <= 4; j++) { const a = j / 4 * Math.PI, c = [Math.cos(a), Math.sin(a)]; quad(P(s + w, c[0] * 1.2 - c[1] * .1, TOP + c[1] * 1.2), P(s + w, c[0] * 1.2 + c[1] * .1, TOP + c[1] * 1.2), P(s + w, c[0] * L + c[1] * .1, TOP + c[1] * 3.5), P(s + w, c[0] * L - c[1] * .1, TOP + c[1] * 3.5), WHITE); } for (let j = 0; j < 8; j++) { const a = j / 8 * Math.PI, b = (j + 1) / 8 * Math.PI; tri(P(s + w * 2, 0, TOP), P(s + w * 2, Math.cos(a) * 1.3, TOP + Math.sin(a) * 1.3), P(s + w * 2, Math.cos(b) * 1.3, TOP + Math.sin(b) * 1.3), GOLD); }
      end(s, -L, L, SHED - .5, TOP, WHITE); for (const g of [-1, 1]) quad(P(s, g * OUT, LOW - .45), P(s, g * IN, SHED - .5), P(s, g * IN, SHED), P(s, g * OUT, LOW), WHITE); turn(s, 0, [[.12, TOP + 3.5], [.09, TOP + 5.4]], 5, GOLD); turn(s, 0, [[.05, TOP + 5.3], [.32, TOP + 5.6], [.05, TOP + 5.95]], 8, GOLD);
    }
    // a lantern in the middle, and a small tower on each corner
    const M = (A + B) / 2, up = TOP + 3; turn(M, 0, [[2.7, up - 1.2], [2.7, up + .9]], 8, WHITE); turn(M, 0, [[2.95, up + .9], [2.95, up + 1.2]], 8, GOLD); turn(M, 0, [[2.1, up + 1.2], [2.1, up + 3.8]], 8, '', .95, i => i % 2 ? '#ffe9b0' : '#fff6da'); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; turn(M + Math.cos(a) * 2.3, Math.sin(a) * 2.3, [[.16, up + 1.2], [.16, up + 3.8]], 4, WHITE); } turn(M, 0, [[3, up + 3.7], [3, up + 4], [2.5, up + 5], [1.3, up + 6.1], [.35, up + 6.7], [.22, up + 7.8]], 8, BLUE); turn(M, 0, [[.05, up + 7.7], [.42, up + 8.1], [.05, up + 8.6], [.05, up + 10.6]], 8, GOLD);
    const flag = (s, o, h, c) => { turn(s, o, [[.06, h], [.05, h + 3]], 4, GOLD); tri(P(s, o, h + 2.9), P(s, o, h + 1.9), P(s - 2, o + .3, h + 2.4), c); };
    for (const s of [FROM + .6, TO - .6]) for (const g of [-1, 1]) { const o = g * (HALF - .2); turn(s, o, [[1.25, DECK], [1.25, LOW + 2.4]], 8, WHITE); turn(s, o, [[1.32, LOW + .9], [1.32, LOW + 1.9]], 8, '', .9, i => i % 2 ? '#ffe9b0' : WHITE); turn(s, o, [[1.55, LOW + 2.4], [1.55, LOW + 2.7], [.6, LOW + 4.6], [.08, LOW + 6.4]], 8, BLUE); flag(s, o, LOW + 6.2, g > 0 ? '#e0543c' : '#1f9e8d'); }
    for (let i = 1; i < 4; i++) for (const g of [-1, 1]) flag(A + (B - A) * i / 4, g * IN, TOP - .2, GOLD);
    for (let s = FROM + 4; s < TO; s += 8) for (const g of [-1, 1]) for (const o of [HALF - .5, 4.9]) { turn(s, g * o, [[.28, DECK], [.2, DECK + .8], [.17, o > 9 ? LOW : SHED]], 8, WHITE); for (const w of [-1, 1]) { const h = o > 9 ? LOW : SHED; tri(P(s, g * o, h - 1.3), P(s + w * 1.5, g * o, h), P(s, g * o, h), WHITE); } } // columns with brackets
    for (let s = FROM + 8; s < TO - 6; s += 8) for (const g of [-1, 1]) { turn(s, g * 3, [[.04, SHED - .8], [.04, SHED + 1.6]], 4, DEEP); turn(s, g * 3, [[.05, SHED - 1.5], [.34, SHED - 1.2], [.34, SHED - .95], [.05, SHED - .75]], 8, '#fff3cf', 1); }
  });

  /* people, waiting and walking */
  folk(() => {
    const rnd = i => { const v = Math.sin(i * 127.1 + 31.7) * 43758.5453; return v - Math.floor(v); }, SKIN = ['#f0c9a4', '#d9a273', '#a8703f', '#6f4527', '#f3d5b8'], TOPC = ['#d9483b', '#3f6fc0', '#f2c23f', '#5f9e6e', '#ffffff', '#e98ab0', '#7a5fb0', '#2f9d8f', '#f08a3c'], LEG = ['#2f3f5f', '#5a5148', '#24272b', '#8a7a62'];
    const one = (s, o, h, i) => { const k = rnd(i + .3) < .2 ? .66 : .92 + rnd(i) * .14, c = TOPC[Math.floor(rnd(i + 7) * 9)]; turn(s, o, [[.17, h], [.2, h + .8 * k]], 5, LEG[i % 4]); turn(s, o, [[.23, h + .8 * k], [.28, h + 1.35 * k], [.1, h + 1.48 * k]], 6, c); turn(s, o, [[.06, h + 1.46 * k], [.145, h + 1.58 * k], [.14, h + 1.7 * k], [.03, h + 1.8 * k]], 6, SKIN[Math.floor(rnd(i + 3) * 5)]); if (i % 3 === 0) turn(s, o, [[.17, h + 1.7 * k], [.13, h + 1.82 * k], [.02, h + 1.86 * k]], 6, i % 2 ? '#3a2a22' : c); };
    let i = 0; for (; i < 34; i++) { const s = FROM + 2 + rnd(i) * (TO - FROM - 12), side = i % 3; one(s, side === 0 ? 11 + rnd(i + 50) * 1.6 : side === 1 ? -11 - rnd(i + 50) * 1.6 : (rnd(i + 50) - .5) * 5.6, DECK, i); }
    for (; i < 58; i++) { const g = i % 2 ? 1 : -1, j = 2 + rnd(i) * (N - 3), f = Math.floor(j), a = pts[f], b = pts[f + 1], t = j - f; one(a.x + (b.x - a.x) * t, g * (a.y + (b.y - a.y) * t + (rnd(i + 9) - .5) * 3.4), high(f) + (high(f + 1) - high(f)) * t, i); }
    for (; i < 74; i++) { const a = rnd(i) * 6.28, r = 4.6 + rnd(i + 5) * 5; one(-66 + Math.cos(a) * r, Math.sin(a) * r, .08, i); }
  });
}
