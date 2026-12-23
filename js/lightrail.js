// NJ Transit's light rail, drawn finely: the River Line's diesel cars, and the electric cars of Newark and Hudson-Bergen.
// A car is one unit long, wide and tall, with a cab at each end. Both ends are the same, so the drawing is of half a side, from the middle on the left to the nose on the right.
// The names on the sides are plain lettering: NJ Transit's logos are its own and aren't used.
import * as THREE from '../vendor/three.module.min.js';
import { builder, box, shape, disc } from './models.js';
import { ease, flow } from './monotrain.js';

const mix = (a, b, t) => a + (b - a) * t, SHEET = [2048, 1760], PANEL = {
  river: [0, 0, 2048, 500], tram: [0, 510, 2048, 500], riverFront: [0, 1020, 560, 728], tramFront: [570, 1020, 520, 706],
  name: [1100, 1020, 700, 130], number: [1100, 1160, 240, 80], coupler: [1100, 1250, 300, 260], ribs: [1410, 1250, 200, 120], white: [1360, 1160, 60, 60], grey: [1430, 1160, 60, 60], dark: [1500, 1160, 60, 60], silver: [1570, 1160, 60, 60], lamp: [1650, 1250, 100, 100],
};
const on = (p, u, v) => { const [x, y, w, h] = PANEL[p]; return [(x + 1 + u * (w - 2)) / SHEET[0], 1 - (y + 1 + (1 - v) * (h - 2)) / SHEET[1]]; };

/* ---------- shapes ---------- */
const CARS = {
  river: { size: [31, 3.9, 3], slim: .955, bow: .021, from: .40, // the flat glass front stands almost upright over a bumper that juts out
    hull: [[.455, .055], [.475, .075], [.497, .125], [.5, .20], [.5, .45], [.5, .705], [.494, .722], [.468, .80], [.436, .895], [.405, .94], [.34, .972], [.2, .992], [0, 1]],
    nose: ease([[.055, .474], [.10, .485], [.155, .4935], [.20, .4972], [.27, .4992], [.34, .5], [.40, .4978], [.50, .4925], [.62, .4855], [.74, .4775], [.84, .4695], [.90, .4625], [.945, .452], [.975, .438], [1, .405]]) },
  tram: { size: [27.4, 3.6, 2.65], slim: .86, bow: .030, from: .39,
    hull: [[.45, .06], [.47, .085], [.495, .13], [.5, .20], [.5, .45], [.5, .66], [.496, .78], [.482, .86], [.452, .92], [.39, .962], [.27, .988], [.14, .998], [0, 1]],
    nose: ease([[.06, .468], [.12, .482], [.20, .492], [.29, .4985], [.36, .5], [.42, .497], [.52, .488], [.64, .4755], [.76, .460], [.86, .444], [.92, .429], [.96, .411], [1, .36]]) },
};
const FACE = 12, WRAP = Array.from({ length: FACE + 1 }, (_, i) => Math.sin(i / FACE * Math.PI / 2)); // across half of the front, closer together near the corner
function body(k) {
  const { size, slim, bow, from, hull, nose } = CARS[k], b = builder(size), rows = hull.length, back = z => bow * (.28 * z * z + .72 * z ** 7); // how far the front has curved away, z of the way out to its edge
  for (const e of [1, -1]) for (const s of [1, -1]) { // each end, each side
    const f = e * s < 0;
    b.sheet(rows, 5, (j, i) => { const [z, y] = hull[j], tip = nose(y) - back(1), x = [0, from * .5, from, mix(from, tip, .55), tip][i], w = [1, 1, 1, mix(1, slim, .4), slim][i]; return [e * x, y, s * z * w, ...on(k, Math.min(1, x / .5), y)]; }, true, f);
    b.sheet(rows, FACE + 1, (j, i) => { const [z, y] = hull[j], a = WRAP[FACE - i], h = CARS[k].hull[4][0] * slim; return [e * (nose(y) - back(a)), y, s * z * slim * a, ...on(k + 'Front', .5 - e * s * z * slim * a / h / 2, y)]; }, true, f);
    b.sheet(2, 2, (j, i) => { const y = j * .13, x = i * .435; return [e * x, y, s * .43, ...on(k, x / .5, y)]; }, false, f); // wheels and underframe
  }
  return b;
}
// A picture lying on the side between two heights, the right way round on both sides
const decal = (b, p, x0, x1, [y0, z0], [y1, z1], e = 1) => { for (const s of [1, -1]) { const [a, c] = e > 0 ? [x0, x1] : [-x1, -x0], at = (u, v) => [s > 0 ? mix(a, c, u) : mix(c, a, u), v ? y1 : y0, s * (v ? z1 : z0)]; b.quad([at(0, 0), at(0, 1), at(1, 0), at(1, 1)], [on(p, 0, 0), on(p, 0, 1), on(p, 1, 0), on(p, 1, 1)], 2); } };
const solid = (b, [x0, x1, y0, y1, z0, z1], p, face) => { // a box, with a picture on its outward end if it has one
  const c = on(p, .5, .5), C = [c, c, c, c], f = (a, d, u, v, uv = C) => b.quad([a, d, u, v], uv), F = face ? [on(face, 0, 0), on(face, 0, 1), on(face, 1, 0), on(face, 1, 1)] : C;
  f([x0, y0, z1], [x0, y1, z1], [x1, y0, z1], [x1, y1, z1]); f([x1, y0, z0], [x1, y1, z0], [x0, y0, z0], [x0, y1, z0]); f([x1, y0, z1], [x1, y1, z1], [x1, y0, z0], [x1, y1, z0], x1 > 0 ? F : C); f([x0, y0, z0], [x0, y1, z0], [x0, y0, z1], [x0, y1, z1], x0 < 0 ? F : C); f([x0, y1, z1], [x0, y1, z0], [x1, y1, z1], [x1, y1, z0]);
};
const ends = (f, x0, x1) => { f(x0, x1); f(-x1, -x0); };
export const LIGHT_RAIL = {
  RIVER() {
    const b = body('river');
    ends((a, c) => { for (const s of [1, -1]) solid(b, [a, c, .075, .192, s > 0 ? .235 : -.475, s > 0 ? .475 : -.235], 'dark', 'ribs'); }, .462, .4855); // the ribbed bumpers
    ends((a, c) => solid(b, [a, c, .035, .165, -.135, .135], 'grey', 'coupler'), .47, .4965); ends((a, c) => solid(b, [a, c, .165, .18, -.05, .05], 'dark'), .47, .49); // the coupler's orange cover
    for (const e of [1, -1]) b.sheet(6, 7, (j, i) => { const a = i / 6 * Math.PI, r = .115 * (j < 5 ? 1 : .8), x = [.405, .425, .44, .452, .4565, .4565][j]; return [e * x, .955 + Math.sin(a) * .045 * (j / 5 * .5 + .5), Math.cos(a) * r, ...on('dark', .5, .5)]; }, true, e < 0); // the hood round the headlight
    for (const e of [1, -1]) { const c = [e * .4575, .972], n = 14, l = i => { const a = i / n * Math.PI * 2; return [c[0], c[1] + Math.sin(a) * .024, -e * Math.cos(a) * .031, ...on('lamp', .5 + Math.cos(a) * .46, .5 + Math.sin(a) * .46)]; }; b.sheet(2, n + 1, (j, i) => j ? l(i) : [c[0], c[1], 0, ...on('lamp', .5, .5)], false, e > 0); }
    for (const [x0, x1, h, w] of [[-.066, .066, 1.03, .36], [.10, .20, 1.022, .30], [-.20, -.10, 1.022, .30], [.29, .35, 1.018, .26], [-.35, -.29, 1.018, .26]]) solid(b, [x0, x1, .975, h, -w, w], 'silver'); // engine and air conditioning on the roof
    for (const e of [1, -1]) { decal(b, 'name', .375, .452, [.765, .4855], [.858, .4545], e); decal(b, 'number', .431, .451, [.726, .4985], [.757, .4885], e); for (const s of [1, -1]) solid(b, [Math.min(e * .4535, e * .4575), Math.max(e * .4535, e * .4575), .53, .63, s > 0 ? .488 : -.535, s > 0 ? .535 : -.488], 'dark'); } // mirrors
    return b.done(true);
  },
  TRAM() {
    const b = body('tram');
    ends((a, c) => solid(b, [a, c, .05, .12, -.11, .11], 'grey', 'ribs'), .47, .494);
    for (const [x0, x1, h, w] of [[.10, .30, 1.045, .34], [-.30, -.18, 1.045, .34], [-.055, .055, 1.02, .30], [.335, .37, 1.02, .22]]) solid(b, [x0, x1, .975, h, -w, w], 'silver');
    const bar = (...a) => solid(b, a, 'dark'); bar(-.17, -.085, 1, 1.025, -.26, .26); for (const z of [-.2, .188]) { bar(-.155, -.15, 1.02, 1.115, z, z + .012); bar(-.153, -.075, 1.105, 1.118, z * .6, z * .6 + .012); bar(-.08, -.075, 1.11, 1.2, z * .6, z * .6 + .012); } bar(-.088, -.082, 1.195, 1.208, -.36, .36); bar(-.074, -.068, 1.195, 1.208, -.36, .36); // the arm that takes power from the wire
    return b.done(true);
  },
};

/* ---------- drawings ---------- */
const BLUE = '#27419f', GOLD = '#dda41c', PALE = '#e9b858', WHITE = '#f7f8f8', LINE = '#22262c', STRIPE = ['#1f56b8', '#9a3a9e', '#ef6a32'];
function paint(g, l) { // g is the picture. l says what lights up: red for windows, green for lamps
  const glass = (x, y, w, h, r = 12, frame = '#14171b', o = {}) => { // black-framed, with sky at the top and seats at the bottom
    box(g, x - 4, y - 4, w + 8, h + 8, r + 3, frame); g.save(); g.beginPath(); g.roundRect(x, y, w, h, r); g.clip(); const f = g.createLinearGradient(0, y, 0, y + h); for (const [k, c] of [[0, '#4a5661'], [.3, '#2c353d'], [.65, '#191e24'], [1, '#22282e']]) f.addColorStop(k, c); g.fillStyle = f; g.fillRect(x, y, w, h);
    g.fillStyle = '#ffffff12'; for (const [a, b] of [[.12, .34], [.44, .52]]) { g.beginPath(); g.moveTo(x + w * a, y + h); g.lineTo(x + w * (a + .28), y); g.lineTo(x + w * (b + .28), y); g.lineTo(x + w * b, y + h); g.fill(); }
    if (!o.bare) { g.fillStyle = '#0e1114'; for (let s = 18; s < w - 40; s += 74) { g.beginPath(); g.roundRect(x + s, y + h * .66, 46, h, 12); g.fill(); } } if (o.split) { g.fillStyle = '#0c0e10'; g.fillRect(x, y + h * .27, w, 5); } g.restore(); l.fillStyle = o.dim ? '#600' : '#f00'; l.beginPath(); l.roundRect(x, y, w, h, r); l.fill();
  };
  const lamp = (x, y, r, c, glow = 0) => { disc(g, x, y, r + 5, '#dfe2e4', '#9aa0a6', 2); const f = g.createRadialGradient(x - r * .3, y - r * .3, 1, x, y, r); f.addColorStop(0, '#fff'); f.addColorStop(.35, c); f.addColorStop(1, c); g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = '#2b3036'; g.lineWidth = 2.5; g.stroke(); if (glow) { const h = l.createRadialGradient(x, y, 0, x, y, r * 2.6); h.addColorStop(0, '#0f0'); h.addColorStop(.36, '#0d0'); h.addColorStop(.4, '#040'); h.addColorStop(1, '#000'); l.globalCompositeOperation = 'lighter'; l.fillStyle = h; l.beginPath(); l.arc(x, y, r * 2.6, 0, 7); l.fill(); l.globalCompositeOperation = 'source-over'; } };
  const louvres = (x, y, w, h, c, d) => { g.fillStyle = c; g.fillRect(x, y, w, h); g.fillStyle = d; for (let i = 3; i < h - 4; i += 9) g.fillRect(x + 3, y + i, w - 6, 5); }, line = (x, y, w, h = 2, c = '#5b616855') => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const wheels = (H, Y, at, m) => { g.fillStyle = '#16181c'; g.fillRect(0, Y(.128), 2048, H); for (const x of at) { box(g, (x - 1.55) * m, Y(.115), 3.1 * m, 20, 6, '#33383f'); for (const o of [-.95, .95]) { const c = (x + o) * m; disc(g, c, Y(.055), 36, '#24282d', '#5e666e', 5); disc(g, c, Y(.055), 11, '#6d757d'); } } };
  const part = {
    river(W, H) {
      const m = W / 15.5, Y = y => (1 - y) * H, X = x => x * m, f = g.createLinearGradient(0, 0, 0, H); for (const [k, c] of [[0, '#eef0f1'], [.1, WHITE], [.26, '#fbfcfc'], [.29, '#e7eaec'], [.7, WHITE], [1, '#e3e6e8']]) f.addColorStop(k, c); g.fillStyle = f; g.fillRect(0, 0, W, H);
      g.fillStyle = BLUE; g.fillRect(0, Y(.700), X(14.62), .375 * H); const v = g.createLinearGradient(0, Y(.70), 0, Y(.325)); v.addColorStop(0, '#ffffff1c'); v.addColorStop(1, '#00000022'); g.fillStyle = v; g.fillRect(0, Y(.700), X(14.62), .375 * H);
      wheels(H, Y, [1.1, 11.9], m);
      // the power car in the middle, with its louvres and hatches
      line(X(.62), Y(.70), 2, .58 * H); line(X(1.2), Y(.70), 2, .58 * H); louvres(X(1.32), Y(.955), X(.62), .205 * H, '#d3d7da', '#8c939a'); louvres(X(1.32), Y(.70), X(.62), .375 * H, '#2b469f', '#182c70'); louvres(X(1.32), Y(.31), X(.62), .10 * H, '#d3d7da', '#8c939a'); louvres(X(.7), Y(.76), X(.36), .06 * H, '#b8bdc2', '#6d747b'); louvres(X(.7), Y(.67), X(.36), .10 * H, '#2b469f', '#182c70'); for (const x of [.15, .75]) box(g, X(x), Y(.46), X(.32), .09 * H, 4, null, '#182c7088', 2.5); box(g, X(.2), Y(.935), X(.9), .10 * H, 3, null, '#9aa0a6', 2.5);
      g.fillStyle = '#111418'; g.fillRect(X(2.13), 0, X(.10), H); g.fillStyle = '#c9ced1'; g.fillRect(X(2.10), 0, 3, H); g.fillRect(X(2.24), 0, 4, H);
      for (let i = 0; i < 3; i++) glass(X(2.62 + i * 1.40), Y(.692), X(1.30), .245 * H); // three windows, the door, two windows, then the cab
      glass(X(9.18), Y(.692), X(1.55), .245 * H, 12, '#14171b', { split: 1 }); glass(X(10.88), Y(.692), X(1.75), .245 * H, 12, '#14171b', { split: 1 });
      const D = X(7.30), dw = X(1.42); g.fillStyle = PALE; g.fillRect(D, 0, dw, Y(.735)); g.fillStyle = GOLD; g.fillRect(D, Y(.735), dw, Y(.105) - Y(.735)); g.fillStyle = '#ffffff22'; g.fillRect(D, Y(.735), dw, 8); g.strokeStyle = '#8a620c'; g.lineWidth = 3; g.strokeRect(D + 3, Y(.728), dw - 6, .62 * H); g.fillStyle = '#3a2c0c'; g.fillRect(D + dw / 2 - 2.5, Y(.728), 5, .62 * H); g.fillStyle = '#9a7114'; g.fillRect(D, Y(.735), dw, 4);
      for (const o of [.13, .60]) glass(D + dw * o, Y(.672), dw * .27, .315 * H, 24, '#1a1408', { bare: 1 }); disc(g, D + dw * .455, Y(.40), 5, '#2f8f4e'); box(g, D + dw * .43, Y(.775), 14, 14, 2, '#d8622a');
      shape(g, flow([[13.18, .715], [13.75, .722], [14.28, .718], [14.40, .66], [14.62, .52], [14.80, .42], [14.80, .375], [14.66, .362], [13.9, .362], [13.24, .366], [13.17, .40], [13.16, .55], [13.18, .715]], 6).map(([x, y]) => [X(x), Y(y)]), '#101316', '#101316', 6); glass(X(13.32), Y(.695), X(.86), .30 * H, 12, '#101316', { bare: 1, dim: 1 }); g.fillStyle = '#0c0e10'; g.fillRect(X(13.32), Y(.545), X(.86), 5); // the driver's side window
      for (const [a, b] of [[2.6, 6.9], [9.1, 12.9]]) { line(X(a), Y(.785), X(b - a), 2.5, '#6c727966'); line(X(a), Y(.262), X(b - a), 2.5, '#6c727966'); } line(X(9.0), Y(.355), X(4.0), 2.5, '#16266a88'); for (const x of [6.98, 9.0, 13.02, 14.66]) line(X(x), Y(.93), 2, .80 * H, '#6c727944'); line(0, Y(.715), X(14.7), 3, '#8d949a55'); box(g, X(8.85), Y(.30), 11, 40, 1, '#6d6f74'); box(g, X(5.9), Y(.285), 15, 20, 2, '#2a4da0'); box(g, X(5.62), Y(.285), 15, 20, 2, '#cfd3d6', '#6d747b', 2); disc(g, X(12.6), Y(.21), 13, '#3a4048', '#9aa0a6', 4);
      for (const [x, y, c] of [[4.4, .20, '#e07a24'], [14.42, .80, '#e07a24'], [14.3, .145, '#e8922c'], [14.5, .148, '#c2261f']]) box(g, X(x), Y(y), 16, 14, 4, c); for (const x of [14.25, 14.42, 14.6]) disc(g, X(x), Y(.215), 6, '#9aa0a6');
    },
    riverFront(W, H) {
      const Y = y => (1 - y) * H, f = g.createLinearGradient(0, Y(.45), 0, Y(.05)); f.addColorStop(0, '#fff'); f.addColorStop(.35, '#f6f7f7'); f.addColorStop(.5, '#e2e5e7'); f.addColorStop(.62, '#f4f5f5'); f.addColorStop(1, '#d6dadd'); g.fillStyle = f; g.fillRect(0, 0, W, H);
      const mask = flow([[26, 1.02], [26, .80], [24, .62], [32, .485], [58, .438], [130, .412], [W / 2, .398], [W - 130, .412], [W - 58, .438], [W - 32, .485], [W - 24, .62], [W - 26, .80], [W - 26, 1.02]], 8).map(([x, y]) => [x, Y(y)]); shape(g, mask, '#0b0e14', '#1b2028', 5); // one big black pane, up over the roof
      const pane = flow([[62, .80], [56, .62], [62, .50], [92, .462], [W / 2, .436], [W - 92, .462], [W - 62, .50], [W - 56, .62], [W - 62, .80], [W / 2, .806], [62, .80]], 8).map(([x, y]) => [x, Y(y)]); g.save(); shape(g, pane, '#141b2b', '#232b3a', 3); g.clip(); const q = g.createLinearGradient(0, Y(.80), 0, Y(.44)); q.addColorStop(0, '#0d1220'); q.addColorStop(.45, '#26365c'); q.addColorStop(1, '#1b2743'); g.fillStyle = q; g.fillRect(0, Y(.81), W, H * .4);
      g.fillStyle = '#0a0d14'; g.fillRect(64, Y(.79), 34, H * .4); g.fillRect(W - 98, Y(.79), 34, H * .4); shape(g, [[130, Y(.50)], [W - 130, Y(.50)], [W - 96, Y(.42)], [96, Y(.42)]], '#31456f'); g.fillStyle = '#0e1320'; g.fillRect(170, Y(.515), 90, 16); // the driver's desk through the glass
      g.lineCap = 'round'; for (const x of [152, 392]) { g.strokeStyle = '#dfe6f2'; g.lineWidth = 2.5; for (const o of [0, 9]) { g.beginPath(); g.moveTo(x + o - 26, Y(.775)); g.lineTo(x + o + 6, Y(.50)); g.stroke(); } } g.restore(); // wires in the glass
      g.strokeStyle = '#030406'; for (const [x, y, X, Z] of [[330, .425, 130, .470], [470, .432, 300, .492]]) { g.lineWidth = 8; g.beginPath(); g.moveTo(x, Y(y)); g.lineTo(mix(x, X, .45), Y(mix(y, Z, .8))); g.stroke(); g.lineWidth = 5; g.beginPath(); g.moveTo(mix(x, X, .1), Y(mix(y, Z, .9))); g.lineTo(X, Y(Z)); g.stroke(); } // wipers
      box(g, 178, Y(.905), 204, 46, 8, '#05070a', '#1f2632', 3); g.font = '700 30px "Barlow Condensed", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffb43a'; g.fillText('RIVER LINE', W / 2, Y(.905) + 25); l.fillStyle = '#0a0'; l.font = g.font; l.textAlign = 'center'; l.textBaseline = 'middle'; l.fillText('RIVER LINE', W / 2, Y(.905) + 25);
      for (const s of [0, 1]) { const x = s ? W - 106 : 106; box(g, x - 40, Y(.868), 80, 38, 12, '#1d2738', '#39465c', 3); disc(g, x - 14, Y(.842), 10, '#7c2a24'); disc(g, x + 14, Y(.842), 10, '#8a5a22'); }
      for (const [x, c, on] of [[46, '#f4f1e4', 1], [92, '#e08a24', 0], [138, '#c4221c', 0]]) for (const s of [0, 1]) lamp(s ? W - x : x, Y(.352 - x * .00006), 15, c, on);
      g.strokeStyle = '#b9bfc3'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, Y(.225)); g.quadraticCurveTo(W / 2, Y(.205), W, Y(.225)); g.stroke(); g.fillStyle = '#101216'; g.fillRect(0, Y(.105), W, H);
    },
    tram(W, H) {
      const m = W / 13.7, Y = y => (1 - y) * H, X = x => x * m, f = g.createLinearGradient(0, 0, 0, H); for (const [k, c] of [[0, '#d5d9dc'], [.12, '#eef0f1'], [.24, WHITE], [.6, '#f1f3f4'], [1, '#d9dde0']]) f.addColorStop(k, c); g.fillStyle = f; g.fillRect(0, 0, W, H);
      g.fillStyle = '#0f1217'; g.fillRect(0, Y(.805), W, .345 * H); wheels(H, Y, [2.05, 10.6], m); g.fillStyle = '#7d858d'; g.fillRect(0, Y(.165), W, .037 * H);
      STRIPE.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, Y(.375) + i * 13, W, 13.5); });
      g.fillStyle = '#23272d'; g.fillRect(X(1.78), 0, X(.56), H); g.fillStyle = '#3a4048'; for (let i = 0; i < 7; i++) g.fillRect(X(1.80 + i * .08), 0, 5, H); g.fillStyle = '#c9ced1'; g.fillRect(X(1.76), 0, 4, H); g.fillRect(X(2.33), 0, 4, H); // the joint between sections
      glass(X(-.8), Y(.785), X(2.35), .295 * H); glass(X(2.62), Y(.785), X(1.55), .295 * H, 12, '#14171b', { split: 1 }); glass(X(6.0), Y(.785), X(1.72), .295 * H, 12, '#14171b', { split: 1 }); glass(X(7.84), Y(.785), X(1.30), .295 * H, 12, '#14171b', { split: 1 }); glass(X(11.0), Y(.785), X(1.05), .295 * H, 12, '#14171b', { bare: 1, dim: 1 });
      for (const x of [4.36, 9.34]) { const w = X(1.42); box(g, X(x), Y(.845), w, .665 * H, 5, '#e8ebed', '#7d858d', 4); for (const o of [.045, .525]) glass(X(x) + w * o + 4, Y(.80), w * .43 - 8, .46 * H, 16, '#14171b', { bare: 1 }); g.fillStyle = '#22262c'; g.fillRect(X(x) + w / 2 - 2.5, Y(.842), 5, .66 * H); g.fillStyle = '#ffb43a'; g.fillRect(X(x) + w * .3, Y(.875), w * .4, 6); }
      for (const x of [5.9, 9.24, 10.86, 12.25]) line(X(x), Y(.93), 2, .74 * H, '#6c727955'); line(0, Y(.875), W, 2.5, '#8d949a66'); box(g, X(11.4), Y(.275), 16, 22, 2, '#2a4da0'); box(g, X(7.4), Y(.905), 120, 24, 4, '#0a0c10'); g.fillStyle = '#ffb43a'; g.fillRect(X(7.4) + 12, Y(.905) + 8, 96, 8);
    },
    tramFront(W, H) {
      const Y = y => (1 - y) * H, f = g.createLinearGradient(0, Y(.42), 0, Y(.05)); f.addColorStop(0, '#fbfcfc'); f.addColorStop(.6, '#eceff0'); f.addColorStop(1, '#cfd4d7'); g.fillStyle = f; g.fillRect(0, 0, W, H);
      const mask = flow([[60, .955], [22, .90], [8, .80], [4, .62], [10, .475], [46, .428], [W / 2, .408], [W - 46, .428], [W - 10, .475], [W - 4, .62], [W - 8, .80], [W - 22, .90], [W - 60, .955], [W / 2, .962], [60, .955]], 8).map(([x, y]) => [x, Y(y)]); shape(g, mask, '#0b0e14', '#1b2028', 5);
      const pane = flow([[52, .81], [38, .64], [46, .495], [84, .462], [W / 2, .444], [W - 84, .462], [W - 46, .495], [W - 38, .64], [W - 52, .81], [W / 2, .822], [52, .81]], 8).map(([x, y]) => [x, Y(y)]); g.save(); shape(g, pane, '#1a2230', '#2a3342', 3); g.clip(); const q = g.createLinearGradient(0, Y(.82), 0, Y(.45)); q.addColorStop(0, '#39485a'); q.addColorStop(.4, '#1e2835'); q.addColorStop(1, '#151b24'); g.fillStyle = q; g.fillRect(0, Y(.83), W, H * .4); shape(g, [[120, Y(.51)], [W - 120, Y(.51)], [W - 84, Y(.43)], [84, Y(.43)]], '#2b3542'); g.fillStyle = '#ffffff10'; shape(g, [[150, Y(.44)], [250, Y(.83)], [320, Y(.83)], [220, Y(.44)]], '#ffffff10'); g.restore();
      g.strokeStyle = '#030406'; g.lineCap = 'round'; g.lineWidth = 8; g.beginPath(); g.moveTo(W / 2 + 40, Y(.432)); g.lineTo(W / 2 - 20, Y(.50)); g.stroke(); g.lineWidth = 5; g.beginPath(); g.moveTo(W / 2 - 60, Y(.475)); g.lineTo(W / 2 + 10, Y(.70)); g.stroke();
      box(g, 120, Y(.905), W - 240, 48, 8, '#05070a', '#1f2632', 3); g.fillStyle = '#ffb43a'; l.fillStyle = '#0a0'; for (let i = 0; i < 22; i++) if (i % 5 !== 3) for (const c of [g, l]) c.fillRect(146 + i * 10.6, Y(.905) + 15, 7, 19);
      STRIPE.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, Y(.375) + i * 18.36, W, 19); });
      for (const s of [0, 1]) { const X = x => s ? W - x : x; box(g, s ? W - 128 : 28, Y(.268), 100, 46, 20, '#22272e', '#9aa0a6', 3); lamp(X(56), Y(.268) + 23, 15, '#f8f4e6', 1); lamp(X(98), Y(.268) + 23, 12, '#e08a24'); }
      g.fillStyle = '#7d858d'; g.fillRect(0, Y(.165), W, .04 * H); g.fillStyle = '#16181c'; g.fillRect(0, Y(.128), W, H);
    },
    name(W, H, M) { const c = M ? l : g; c.fillStyle = M ? '#000' : BLUE; c.fillRect(0, 0, W, H); c.fillStyle = M ? '#f00' : BLUE; c.font = 'italic 800 118px "Barlow Condensed", "Arial Narrow", Arial, sans-serif'; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillText('River Line', W - 14, H / 2 + 6, W - 24); if (!M) this.name(W, H, 1); },
    number(W, H, M) { const c = M ? l : g; c.fillStyle = M ? '#000' : LINE; c.fillRect(0, 0, W, H); c.fillStyle = M ? '#f00' : LINE; c.font = '700 66px "Barlow Condensed", Arial, sans-serif'; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillText('3518', W - 8, H / 2 + 4); if (!M) this.number(W, H, 1); },
    coupler(W, H) { box(g, 0, 0, W, H, 0, '#b8481a'); box(g, 8, 8, W - 16, H - 16, 10, '#e06a2a', '#8a3410', 6); box(g, 38, 50, W - 76, 130, 14, '#1d2025', '#8a3410', 5); disc(g, 108, 118, 44, '#5a6068', '#24282d', 6); disc(g, 198, 118, 44, '#2b2f35', '#5a6068', 6); disc(g, 198, 118, 20, '#0c0e10'); for (const x of [26, W - 26]) for (const y of [26, H - 26]) disc(g, x, y, 6, '#7a2e0e'); g.fillStyle = '#8a3410'; g.fillRect(40, 202, W - 80, 7); },
    ribs(W, H) { g.fillStyle = '#1a1c20'; g.fillRect(0, 0, W, H); for (let y = 6; y < H; y += 14) { g.fillStyle = '#3b4047'; g.fillRect(8, y, W - 16, 5); } },
    lamp(W, H) { const h = g.createRadialGradient(W / 2, H / 2, 4, W / 2, H / 2, W / 2); for (const [k, c] of [[0, '#fffdf4'], [.5, '#e6e9ea'], [.8, '#aab1b6'], [1, '#6d747b']]) h.addColorStop(k, c); g.fillStyle = h; g.fillRect(0, 0, W, H); l.fillStyle = '#0f0'; l.beginPath(); l.arc(W / 2, H / 2, W * .34, 0, 7); l.fill(); },
    white(W, H) { g.fillStyle = WHITE; g.fillRect(0, 0, W, H); }, grey(W, H) { g.fillStyle = '#5b6168'; g.fillRect(0, 0, W, H); }, dark(W, H) { g.fillStyle = '#14161a'; g.fillRect(0, 0, W, H); }, silver(W, H) { g.fillStyle = '#dfe3e5'; g.fillRect(0, 0, W, H); },
  };
  for (const k in part) { const [x, y, w, h] = PANEL[k]; for (const c of [g, l]) { c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, w, h); c.clip(); } part[k](w, h); g.restore(); l.restore(); }
}
export function lightRailArt() {
  const make = k => { const c = document.createElement('canvas'); c.width = SHEET[0] * k; c.height = SHEET[1] * k; const g = c.getContext('2d'); g.scale(k, k); return g; }, g = make(1), l = make(.5); l.fillStyle = '#000'; l.fillRect(0, 0, ...SHEET); paint(g, l);
  return [g, l].map(c => { const t = new THREE.CanvasTexture(c.canvas); t.anisotropy = 8; return t; });
}
