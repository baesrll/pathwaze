// The Walt Disney World monorail: a long curved nose, a windshield that sweeps back over it, and skirts that hang down both sides of the beam.
// A car is one unit long, wide and tall, its front at x = .5, and the beam's top is at y = .27. Every point says where it is on one drawing, made below.
import { builder, box, shape, disc } from './models.js';
import * as THREE from '../vendor/three.module.min.js';

// A smooth line through [at, value] points, and a smooth path through [x, y] points
export const ease = pts => {
  const d = pts.slice(1).map((p, i) => (p[1] - pts[i][1]) / (p[0] - pts[i][0])), m = pts.map((_, i) => !i ? d[0] : i === d.length ? d[i - 1] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return v => { if (v <= pts[0][0]) return pts[0][1]; if (v >= pts.at(-1)[0]) return pts.at(-1)[1]; let i = 1; while (v > pts[i][0]) i++; const [a, p] = pts[i - 1], [b, q] = pts[i], h = b - a, t = (v - a) / h; return p * (1 + 2 * t) * (1 - t) ** 2 + m[i - 1] * h * t * (1 - t) ** 2 + q * t * t * (3 - 2 * t) + m[i] * h * t * t * (t - 1); };
};
export const flow = (pts, n = 10) => { const o = [], P = i => pts[Math.min(pts.length - 1, Math.max(0, i))]; for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < n; k++) { const t = k / n, [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)]; o.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3))); } o.push(pts.at(-1)); return o; };
const mix = (a, b, t) => a + (b - a) * t;

/* ---------- shape ---------- */
const LONG = 10.3, WIDE = 2.7, HIGH = 3.7, FROM = -.02, STEPS = 20, ROUND = 2.35;
const HULL = [[.405, 0], [.44, .06], [.468, .15], [.474, .215], [.466, .25], [.478, .272], [.488, .295], [.4945, .325], [.4985, .37], [.4998, .41], [.5, .45], [.4995, .49], [.4975, .53], [.494, .575], [.486, .66], [.466, .76], [.43, .85], [.375, .915], [.295, .958], [.19, .985], [.095, .997], [0, 1]]; // half of the outline, from the bottom up: [across, up]
const TIP = ease([[0, .085], [.04, .115], [.10, .165], [.17, .225], [.215, .275], [.25, .335], [.28, .400], [.31, .449], [.35, .483], [.40, .4975], [.445, .5], [.49, .496], [.535, .479], [.59, .440], [.66, .384], [.74, .322], [.82, .258], [.88, .206], [.93, .155], [.97, .105], [1, .05]]); // how far forward the nose reaches at each height
const across = ease(HULL.slice(0, -1).map(([z, y]) => [y, z]).concat([[1, .02]]));
const BEND = Array.from({ length: STEPS + 1 }, (_, i) => { const a = i / STEPS * Math.PI / 2; return i === STEPS ? [1, 0] : [Math.sin(a) ** (2 / ROUND), Math.cos(a) ** (2 / ROUND)]; });
// The drawing is unrolled like a label off a bottle: metres from the car's back, round the nose at that height
const rolled = y => { const l = (TIP(y) - FROM) * LONG, w = across(y) * WIDE; return BEND.reduce((o, [t, z], i) => { if (i) o.push(o[i - 1] + Math.hypot((t - BEND[i - 1][0]) * l, (z - BEND[i - 1][1]) * w)); return o; }, [(FROM + .5) * LONG]); };
const FAR = Math.max(...[.40, .43, .445, .46, .49].map(y => rolled(y).at(-1))) + .02;
const sideOf = (x, y) => { const t = (x - FROM) / (TIP(y) - FROM), r = rolled(y); if (t <= 0) return (x + .5) * LONG; if (t >= 1) return r.at(-1); let i = 1; while (BEND[i][0] < t) i++; return mix(r[i - 1], r[i], (t - BEND[i - 1][0]) / (BEND[i][0] - BEND[i - 1][0])); }; // a spot seen from the side
const noseOf = (z, y) => rolled(y).at(-1) - z; // a spot z metres round from the middle of the nose

const SHEET = [2048, 1024], PANEL = { nose: [0, 0, 2048, 500], mid: [0, 510, 1640, 440], white: [1660, 510, 60, 60], grey: [1740, 510, 60, 60] };
const on = (p, u, v) => { const [x, y, w, h] = PANEL[p]; return [(x + 1 + u * (w - 2)) / SHEET[0], 1 - (y + 1 + (1 - v) * (h - 2)) / SHEET[1]]; };
export function monorailCar(front) {
  const b = builder([LONG, HIGH, WIDE]), rows = HULL.length;
  for (const s of [1, -1]) {
    if (!front) b.sheet(rows, 2, (j, i) => { const [z, y] = HULL[j]; return [i - .5, y, s * z, ...on('mid', i, y)]; }, true, s < 0);
    else {
      const R = HULL.map(([, y]) => rolled(y));
      b.sheet(rows, STEPS + 2, (j, i) => { const [z, y] = HULL[j]; if (!i) return [-.5, y, s * z, ...on('nose', 0, y)]; const [t, w] = BEND[i - 1]; return [FROM + (TIP(y) - FROM) * t, y, s * z * w, ...on('nose', R[j][i - 1] / FAR, y)]; }, true, s < 0);
      b.sheet(5, 6, (j, i) => { const a = j / 4 * Math.PI, c = i / 5; const k = Math.sqrt(1.02 - (2 * c - 1) ** 2); return [.150 + .034 * c, .850 + .024 * Math.cos(a) * k, s * (.335 + .085 * Math.sin(a) * k), ...on('white', .5, .5)]; }, true, s < 0); // the camera pods by the cab door
    }
    for (const x of front ? [-.5] : [-.5, .5]) b.sheet(rows, 2, (j, i) => { const [z, y] = HULL[j]; return [x, y, i ? 0 : s * z, ...on('grey', .5, .5)]; }, false, (s > 0) !== (x > 0));
  }
  return b.done(true);
}

/* ---------- drawing: what it looks like, and what lights up or takes the train's own colour (red for windows, green for lamps, blue for the colour) ---------- */
const LINE = '#23262b', WHITE = '#f6f6f4', DOWN = .403, UP = .470; // the stripe
const NOSE = {
  band: [[6.75, UP], [7.3, .474], [8.0, .490], [8.8, .512], [9.6, .526], [10.2, .531], [FAR + .3, .532]], chin: [[6.75, DOWN], [7.2, .400], [7.7, .384], [8.2, .350], [8.75, .316], [9.4, .298], [10.1, .294], [FAR + .3, .294]],
};
// Each window, in metres from the back of the row, then how far its bottom corners are cut in: [from, to, cut at the back, cut at the front]
const row = (n, k) => { const w = [[0, .92, .36, 0]]; for (let i = 0; i < n; i++) { const x = 1.10 + i * 2.32; w.push([x, x + .34], [x + .44, x + .78]); if (i < n - 1) w.push([x + 1.02, x + 2.08]); } const e = 1.10 + (n - 1) * 2.32 + .96; w.push([e, e + 1.24, 0, .62]); return w.map(([a, b, c = 0, d = 0]) => [a * k, b * k, c * k, d * k]); };
const FEW = row(2, 1), MANY = row(3, 1.12), ROW = w => w.at(-1)[1];
function car(g, l, W, H, m, windows, front) { // both drawings at once: g is the picture, l says what glows
  const at = front ? .42 : (LONG - ROW(windows)) / 2, leaves = windows.filter(([a, b]) => b - a < .5), wide = windows.slice(1, -1).filter(([a, b]) => b - a > .5), Y = y => (1 - y) * H, X = x => x * m, pts = l => l.map(([x, y]) => [X(x), Y(y)]), path = (c, l) => { c.beginPath(); l.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); };
  const d = g.createLinearGradient(0, 0, 0, Y(.26)); for (const [o, c] of [[0, '#ffffff'], [.55, WHITE], [.78, '#ecebe8'], [1, '#d2d1cd']]) d.addColorStop(o, c); g.fillStyle = d; g.fillRect(0, 0, W, H);
  const s = g.createLinearGradient(0, Y(.255), 0, H); s.addColorStop(0, '#dfe2e4'); s.addColorStop(.5, '#e9ebec'); s.addColorStop(1, '#c3c8cb'); g.fillStyle = s; g.fillRect(0, Y(.252), W, H);
  const end = front ? 6.8 : W / m, stripe = (c, y0, y1, fill, x0 = 0, x1 = end) => { c.fillStyle = fill; c.fillRect(X(x0), Y(y1), X(x1 - x0), (y1 - y0) * H); };
  const f = g.createLinearGradient(0, Y(UP), 0, Y(DOWN)); f.addColorStop(0, '#fff'); f.addColorStop(1, '#dcdcdc'); stripe(g, DOWN, UP, f); stripe(l, DOWN, UP, '#00f'); for (const y of [DOWN, UP]) { g.fillStyle = LINE; g.fillRect(0, Y(y) - 2.5, X(end), 5); }
  if (front) for (const [c, fill] of [[g, 0], [l, '#00f']]) { // the stripe opens out into the whole nose
    const a = flow(pts(NOSE.band)), b = flow(pts(NOSE.chin)), k = c.createLinearGradient(0, Y(.53), 0, Y(.29)); for (const [o, t] of [[0, '#fff'], [.45, '#f4f4f4'], [.8, '#cfcfcf'], [1, '#b5b5b5']]) k.addColorStop(o, t);
    path(c, [...a, ...b.slice().reverse()]); c.fillStyle = fill || k; c.fill(); if (!fill) { g.strokeStyle = LINE; g.lineWidth = 5; for (const e of [a, b]) { path(g, e); g.stroke(); } }
  }
  // seams: door edges, the skirt's hatches
  g.lineWidth = 2; g.strokeStyle = '#a9aaa8'; for (const x of leaves.map(([a, b], i) => i % 2 ? b + .08 : a - .08)) { g.beginPath(); g.moveTo(X(at + x), Y(.93)); g.lineTo(X(at + x), Y(.30)); g.stroke(); }
  g.fillStyle = '#1b1d20'; for (const [i, [a]] of leaves.entries()) if (!(i % 2)) g.fillRect(X(at + a - .06), Y(.318), X(.92), 7); g.fillStyle = '#9b9d9e'; g.fillRect(0, Y(.254), X(end), 5);
  g.strokeStyle = '#b4b8ba'; for (let x = .6; x < ROW(windows); x += 2.05) { g.beginPath(); g.moveTo(X(at + x), Y(.24)); g.lineTo(X(at + x), Y(.03)); g.stroke(); }
  for (const [a, b] of wide) { const p = [[a + .06, .477], [b - .06, .477], [b - .24, .396], [a + .24, .396]].map(([x, y]) => [X(at + x), Y(y)]); shape(g, p, '#15181c'); shape(l, p, '#000'); } // the black panels in the stripe
  for (const [a, b, c = 0, e = 0] of windows) {
    const [t, u] = [Y(.862), Y(.520)], r = 13, P = [[X(at + a), t], [X(at + b), t], [X(at + b - e), u], [X(at + a + c), u]], round = (q, k = 0) => { q.beginPath(); const n = P.map(([x, y], i) => [x + (i % 3 ? -k : k), y + (i < 2 ? k : -k)]); q.moveTo((n[0][0] + n[1][0]) / 2, n[0][1]); for (const i of [1, 2, 3, 0]) q.arcTo(...n[i], ...n[(i + 1) % 4], r - k / 2); q.closePath(); };
    round(g, -3); g.fillStyle = LINE; g.fill(); g.save(); round(g, 2); g.clip(); const w = g.createLinearGradient(0, t, 0, u); for (const [o, k] of [[0, '#5b6b78'], [.3, '#39454f'], [.62, '#1f272e'], [1, '#2b3238']]) w.addColorStop(o, k); g.fillStyle = w; g.fillRect(P[0][0], t, P[1][0] - P[0][0], u - t);
    g.fillStyle = '#ffffff14'; g.beginPath(); g.moveTo(X(at + a) + 10, u); g.lineTo(X(at + mix(a, b, .55)), t); g.lineTo(X(at + mix(a, b, .8)), t); g.lineTo(X(at + mix(a, b, .35)), u); g.fill(); g.fillStyle = '#0f1317'; for (let x = a + .22; x < b - .2; x += .48) { g.beginPath(); g.ellipse(X(at + x), u - 6, X(.17), H * .075, 0, Math.PI, 0); g.fill(); } g.restore(); // seat backs
    round(l, 2); l.fillStyle = '#f00'; l.fill();
  }
  g.fillStyle = '#7e8a93'; for (const x of front ? [0] : [0, W - m * .17]) { g.fillRect(x, 0, m * .17, H); l.fillStyle = '#000'; l.fillRect(x, 0, m * .17, H); g.fillStyle = '#56616a'; for (let i = 0; i < 4; i++) g.fillRect(x + (i + .3) * m * .17 / 4, 0, m * .02, H); g.fillStyle = '#7e8a93'; } // the bellows between cars
  if (!front) { g.fillStyle = LINE; g.fillRect(0, Y(.085), W, 3); return; }
  // the skirt's black line sweeps up its leading edge
  const lead = flow([[0, .085], [3, .085], [4.6, .085], [5.3, .088], [5.75, .110], [6.15, .150], [6.6, .195], [7.1, .228], [7.5, .240]]).map(([x, y]) => [X(x), Y(y)]); g.strokeStyle = LINE; g.lineWidth = 4; path(g, lead); g.stroke();
  // the cab door and its slim window, a red sign and a grey vent
  const door = [[6.22, .925], [6.22, .33], [6.34, .30], [6.86, .30], [6.98, .33], [7.02, .60], [6.92, .86]]; g.strokeStyle = '#8f9190'; g.lineWidth = 2.5; path(g, pts(door)); g.stroke();
  const slim = flow([[6.44, .845], [6.60, .858], [6.735, .845], [6.80, .75], [6.84, .64], [6.83, .575], [6.76, .553], [6.60, .553], [6.51, .572], [6.47, .70], [6.44, .845]], 6); shape(g, pts(slim), '#1a2027', LINE, 4); shape(l, pts(slim), '#500');
  box(g, X(6.02), Y(.822), 17, 26, 3, '#e4573d'); box(g, X(6.02) + 4, Y(.812), 9, 9, 2, '#fff'); shape(g, [[5.93, .575], [6.16, .575], [6.10, .70]].map(([x, y]) => [X(x), Y(y)]), '#cfd0ca'); // sign, vent
  // the windshield: one sheet of dark glass from door to door
  const glass = flow([[noseOf(-.4, .55), .549], [noseOf(0, .549), .549], [noseOf(.6, .552), .552], [sideOf(.41, .565), .562], [sideOf(.33, .578), .576], [sideOf(.262, .592), .592], [sideOf(.226, .628), .628], [sideOf(.206, .70), .70], [sideOf(.199, .76), .76], [sideOf(.202, .81), .81], [noseOf(.72, .848), .848], [noseOf(.36, .874), .874], [noseOf(0, .887), .887], [noseOf(-.4, .887), .887]], 8);
  const E = pts(glass); path(g, E); g.closePath(); g.strokeStyle = '#4e555b'; g.lineWidth = 9; g.stroke(); g.save(); g.clip(); const q = g.createLinearGradient(0, Y(.90), 0, Y(.55)); for (const [o, k] of [[0, '#2b333b'], [.35, '#151a20'], [1, '#0b0e12']]) q.addColorStop(o, k); g.fillStyle = q; g.fillRect(0, Y(.92), W, H * .4);
  g.fillStyle = '#05070a'; path(g, flow([[sideOf(.25, .59), .56], [sideOf(.29, .60), .612], [sideOf(.36, .60), .618], [noseOf(.3, .59), .600], [noseOf(-.5, .59), .598]].map(([x, y]) => [X(x), Y(y)]))); g.lineTo(W, Y(.54)); g.lineTo(X(6.8), Y(.54)); g.fill(); g.strokeStyle = '#2c343c'; g.lineWidth = 5; g.beginPath(); for (let i = 0; i <= 10; i++) { const y = mix(.56, .89, i / 10); g.lineTo(X(noseOf(.62 - .1 * i / 10, y)), Y(y)); } g.stroke(); g.restore(); // the dashboard, and the post in the glass
  // the headlights: two small round lamps in a black hollow, on each side of the nose
  const c = noseOf(.62, .415), hollow = [[c - .30, .436], [c - .08, .452], [c + .27, .444], [c + .33, .425], [c + .24, .392], [c - .04, .384], [c - .24, .402]].map(([x, y]) => [X(x), Y(y)]); shape(g, hollow, '#14110f', '#7a7d80', 3); shape(l, hollow, '#000');
  for (const x of [-.09, .13]) { const [u, v] = [X(c + x), Y(.417)]; disc(g, u, v, 15, '#fdfbf2', '#8d9296', 4); disc(g, u, v, 6, '#fff'); const h = l.createRadialGradient(u, v, 0, u, v, 44); h.addColorStop(0, '#0f0'); h.addColorStop(.33, '#0d0'); h.addColorStop(.36, '#040'); h.addColorStop(1, '#000'); l.globalCompositeOperation = 'lighter'; l.fillStyle = h; l.beginPath(); l.arc(u, v, 44, 0, 7); l.fill(); l.globalCompositeOperation = 'source-over'; }
}
export function monorailArt() {
  const make = k => { const c = document.createElement('canvas'); c.width = SHEET[0] * k; c.height = SHEET[1] * k; const g = c.getContext('2d'); g.scale(k, k); return g; }, g = make(1), l = make(.5); g.fillStyle = '#f1f1ee'; g.fillRect(0, 0, ...SHEET); l.fillStyle = '#000'; l.fillRect(0, 0, ...SHEET);
  for (const [k, f] of [['nose', (W, H) => car(g, l, W, H, W / FAR, FEW, true)], ['mid', (W, H) => car(g, l, W, H, W / LONG, MANY, false)], ['grey', (W, H) => { g.fillStyle = '#59636b'; g.fillRect(0, 0, W, H); }]]) { const [x, y, w, h] = PANEL[k]; for (const c of [g, l]) { c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, w, h); c.clip(); } f(w, h); g.restore(); l.restore(); }
  return [g, l].map(c => { const t = new THREE.CanvasTexture(c.canvas); t.anisotropy = 8; return t; });
}
