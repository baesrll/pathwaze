// Nova: a monorail that doesn't exist. We made it up: a long pointed nose like a rocket's, a bubble of glass over the cab, a fin on top, a pearl body over
// a night sky full of little lights, and a comet's tail in the train's own colour from the nose to the last car. Built the way monotrain.js builds the
// real one: a car is one unit long, wide and tall, its front at x = .5, and the beam's top is at y = .27.
import { builder } from './models.js';
import { ease, flow } from './monotrain.js';
import * as THREE from '../vendor/three.module.min.js';

const mix = (a, b, t) => a + (b - a) * t, LONG = 10.3, WIDE = 2.7, HIGH = 3.7, FROM = -.16, STEPS = 26, ROUND = 2.05;
const HULL = [[.405, 0], [.437, .035], [.462, .085], [.482, .15], [.4945, .22], [.4995, .29], [.5, .35], [.4985, .41], [.494, .47], [.486, .53], [.474, .59], [.457, .65], [.434, .71], [.405, .765], [.368, .817], [.323, .864], [.270, .905], [.210, .94], [.143, .967], [.073, .984], [0, .99]]; // rounder than the real one, like an egg
const TIP = ease([[0, .06], [.05, .14], [.10, .222], [.16, .317], [.22, .397], [.27, .449], [.31, .479], [.35, .496], [.385, .5], [.42, .494], [.46, .474], [.51, .435], [.57, .372], [.64, .290], [.71, .203], [.78, .113], [.85, .020], [.91, -.052], [.96, -.108], [1, -.14]]);
const across = ease(HULL.slice(0, -1).map(([z, y]) => [y, z]).concat([[1, .01]]));
const BEND = Array.from({ length: STEPS + 1 }, (_, i) => { const a = i / STEPS * Math.PI / 2; return i === STEPS ? [1, 0] : [Math.sin(a) ** (2 / ROUND), Math.cos(a) ** (2 / ROUND)]; });
const rolled = y => { const l = (TIP(y) - FROM) * LONG, w = across(y) * WIDE; return BEND.reduce((o, [t, z], i) => { if (i) o.push(o[i - 1] + Math.hypot((t - BEND[i - 1][0]) * l, (z - BEND[i - 1][1]) * w)); return o; }, [(FROM + .5) * LONG]); }; // the drawing goes round the nose like a label off a bottle
const FAR = Math.max(...[.32, .35, .37, .385, .40, .42, .45].map(y => rolled(y).at(-1))) + .02, nose = (z, y) => rolled(y).at(-1) - z;
const side = (x, y) => { const t = (x - FROM) / (TIP(y) - FROM), r = rolled(y); if (t <= 0) return (x + .5) * LONG; if (t >= 1) return r.at(-1); let i = 1; while (BEND[i][0] < t) i++; return mix(r[i - 1], r[i], (t - BEND[i - 1][0]) / (BEND[i][0] - BEND[i - 1][0])); };

const SHEET = [2048, 1024], PANEL = { nose: [0, 0, 2048, 500], mid: [0, 510, 1640, 440], grey: [1660, 510, 60, 60], fin: [1740, 510, 300, 160] };
const on = (p, u, v) => { const [x, y, w, h] = PANEL[p]; return [(x + 1 + u * (w - 2)) / SHEET[0], 1 - (y + 1 + (1 - v) * (h - 2)) / SHEET[1]]; };
const FIN = [[-.40, .985], [-.30, 1.03], [-.215, 1.095], [-.165, 1.145], [-.150, 1.145], [-.142, 1.08], [-.125, 1.0], [-.10, .955]]; // seen from the side
export function novaCar(front) {
  const b = builder([LONG, HIGH, WIDE]), rows = HULL.length, R = HULL.map(([, y]) => rolled(y));
  for (const s of [1, -1]) {
    if (!front) b.sheet(rows, 2, (j, i) => { const [z, y] = HULL[j]; return [i - .5, y, s * z, ...on('mid', i, y)]; }, true, s < 0);
    else {
      b.sheet(rows, STEPS + 2, (j, i) => { const [z, y] = HULL[j]; if (!i) return [-.5, y, s * z, ...on('nose', 0, y)]; const [t, w] = BEND[i - 1]; return [FROM + (TIP(y) - FROM) * t, y, s * z * w, ...on('nose', R[j][i - 1] / FAR, y)]; }, true, s < 0);
      b.sheet(FIN.length, 2, (j, i) => { const [x, y] = FIN[j]; return [i ? x : Math.max(-.40, x - .001), i ? y : .955, s * (i ? .004 : .034), ...on('fin', (x + .40) / .30, i ? 1 : 0)]; }, true, s > 0);
    }
    for (const x of front ? [-.5] : [-.5, .5]) b.sheet(rows, 2, (j, i) => { const [z, y] = HULL[j]; return [x, y, i ? 0 : s * z, ...on('grey', .5, .5)]; }, false, (s > 0) !== (x > 0));
  }
  return b.done(true);
}

/* The drawing, and beside it what lights up: red for windows and the little lights, green for lamps, blue for what takes the train's own colour */
const GOLD = '#e2b84c', INK = '#141a33', wave = x => .392 + .034 * Math.sin(x / LONG * Math.PI * 2); // the comet's tail: it meets itself where the cars meet
function car(g, l, W, H, m, front) {
  const X = x => x * m, Y = y => (1 - y) * H, P = pts => pts.map(([x, y]) => [X(x), Y(y)]), trace = (c, pts) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); }, fill = (c, pts, f) => { trace(c, pts); c.closePath(); c.fillStyle = f; c.fill(); }, line = (c, pts, f, w) => { trace(c, pts); c.strokeStyle = f; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); };
  // pearl above, night sky below
  const d = g.createLinearGradient(0, 0, 0, Y(.36)); for (const [o, c] of [[0, '#ffffff'], [.35, '#f7f6fb'], [.62, '#e9ecf8'], [.85, '#dcd9f1'], [1, '#d3cdea']]) d.addColorStop(o, c); g.fillStyle = d; g.fillRect(0, 0, W, H);
  const END = front ? FAR + .4 : LONG, low = x => { if (!front || x < 5.2) return wave(x); const t = Math.min(1, (x - 5.2) / (FAR - 5.2)), s = t * t * (3 - 2 * t); return mix(wave(Math.min(x, 5.2) + (x - 5.2) * .35), .385, s); }, N = 90, xs = Array.from({ length: N + 1 }, (_, i) => END * i / N), thick = x => { if (!front) return .040; const t = Math.max(0, (x - 3) / (FAR - 3)); return .040 + .075 * t * t; };
  const top = xs.map(x => [x, low(x) + thick(x)]), bot = xs.map(x => [x, low(x) - thick(x)]);
  const n = g.createLinearGradient(0, Y(.40), 0, H); n.addColorStop(0, '#2b2f73'); n.addColorStop(.45, '#1a2154'); n.addColorStop(1, '#0d1230'); fill(g, [...P(bot), [X(END), H], [0, H]], n);
  let seed = front ? 7 : 3; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647; // the little lights
  for (let i = 0; i < 90; i++) { const x = rnd() * END, y = rnd() * (low(x) - thick(x) - .05) + .02, r = 1 + rnd() * 2.2; for (const [c, k] of [[g, i % 4 ? '#fff6d8' : '#a9c7ff'], [l, '#e00']]) { c.fillStyle = k; c.beginPath(); c.arc(X(x), Y(y), r, 0, 7); c.fill(); } }
  for (let i = 0; i < 5; i++) { const x = (i + .5) * END / 5 + rnd(), y = .10 + rnd() * .11, r = 8; for (const [c, k] of [[g, '#fff3c4'], [l, '#f00']]) fill(c, Array.from({ length: 8 }, (_, j) => { const a = j * Math.PI / 4 + .1, q = j % 2 ? r * .28 : r; return [X(x) + Math.cos(a) * q, Y(y) + Math.sin(a) * q]; }), k); }
  // the tail, in the train's colour, with gold edges and a thin line above it
  const t = g.createLinearGradient(0, Y(.47), 0, Y(.31)); t.addColorStop(0, '#ffffff'); t.addColorStop(.6, '#ececec'); t.addColorStop(1, '#c4c4c4'); for (const [c, k] of [[g, t], [l, '#00f']]) fill(c, [...P(top), ...P(bot).reverse()], k);
  line(g, P(top), GOLD, 6); line(l, P(top), '#000', 6); line(g, P(bot), GOLD, 4); line(l, P(bot), '#000', 4);
  { const thin = xs.map(x => [x, low(x) + thick(x) + (front ? mix(.024, .010, Math.max(0, (x - 5) / (FAR - 5))) : .024)]).filter(([x]) => !front || x < FAR - 1.1); line(g, P(thin), '#ececec', 5); line(l, P(thin), '#00f', 5); }
  // windows: long capsules that lean forward and climb into the roof; doors have a round one
  const pane = (pts, dim) => { fill(g, pts, INK); line(g, pts.concat([pts[0]]), '#b9b4d6', 5); g.save(); trace(g, pts); g.closePath(); g.clip(); const y0 = Math.min(...pts.map(p => p[1])), y1 = Math.max(...pts.map(p => p[1])), x0 = Math.min(...pts.map(p => p[0])), x1 = Math.max(...pts.map(p => p[0])), k = g.createLinearGradient(0, y0, 0, y1); for (const [o, c] of [[0, '#7288a6'], [.28, '#3d4a6b'], [.65, '#1c2340'], [1, '#262d4d']]) k.addColorStop(o, c); g.fillStyle = k; g.fillRect(x0, y0, x1 - x0, y1 - y0); g.fillStyle = '#ffffff1c'; g.beginPath(); g.moveTo(mix(x0, x1, .12), y1); g.lineTo(mix(x0, x1, .48), y0); g.lineTo(mix(x0, x1, .66), y0); g.lineTo(mix(x0, x1, .30), y1); g.fill(); g.restore(); fill(l, pts, dim ? '#700' : '#f00'); };
  const capsule = (x0, x1, y0 = .505, y1 = .845, lean = .22) => { const r = Math.min((y1 - y0) * H / m / 2, (x1 - x0) / 2), o = [], add = (cx, a0, a1) => { for (let i = 0; i <= 10; i++) { const a = mix(a0, a1, i / 10), y = mix(y0, y1, .5) + Math.sin(a) * (y1 - y0) / 2; o.push([X(cx + Math.cos(a) * r + (y - y0) / (y1 - y0) * lean - lean / 2), Y(y)]); } }; add(x1 - r, -Math.PI / 2, Math.PI / 2); add(x0 + r, Math.PI / 2, Math.PI * 1.5); return o; };
  const door = x => { for (const k of [-.52, 0, .52]) line(g, [[X(x + k), Y(.90)], [X(x + k), Y(low(x + k) + thick(x + k) + .012)]], '#a9a5c4', 2.5); for (const k of [-.26, .26]) pane(capsule(x + k - .15, x + k + .15, .56, .80, .02)); };
  if (front) { pane(capsule(.34, 1.42)); door(2.02); pane(capsule(2.62, 4.02)); } else { pane(capsule(.34, 1.62)); door(2.24); pane(capsule(2.86, 5.02)); pane(capsule(5.20, 7.36)); door(8.00); pane(capsule(8.62, LONG - .30)); }
  // glass along the ridge of the roof
  g.fillStyle = '#39426a'; g.fillRect(0, 0, front ? X(3.0) : W, H * .022); l.fillStyle = '#900'; l.fillRect(0, 0, front ? X(3.0) : W, H * .022);
  g.fillStyle = '#59608a'; for (const x of front ? [0] : [0, W - m * .15]) { g.fillRect(x, 0, m * .15, H); l.fillStyle = '#000'; l.fillRect(x, 0, m * .15, H); g.fillStyle = '#3c4268'; for (let i = 0; i < 4; i++) g.fillRect(x + (i + .3) * m * .15 / 4, 0, m * .017, H); g.fillStyle = '#59608a'; } // between the cars
  if (!front) return;
  // the bubble over the cab: one drop of glass that ends in a point far back on the side
  const drop = flow([[nose(-.5, .545), .545], [nose(0, .545), .545], [nose(.55, .552), .552], [side(.30, .575), .572], [side(.18, .605), .600], [side(.06, .65), .648], [side(-.06, .70), .700], [side(-.155, .745), .745], [side(-.10, .80), .800], [side(-.04, .85), .852], [side(-.045, .895), .895], [nose(.35, .915), .922], [nose(0, .925), .930], [nose(-.5, .925), .930]], 9), E = P(drop);
  line(g, E, '#c9c3e6', 13); fill(g, E, '#0b1024'); g.save(); trace(g, E); g.closePath(); g.clip(); const q = g.createLinearGradient(0, Y(.93), 0, Y(.55)); for (const [o, c] of [[0, '#6b83ad'], [.25, '#33406a'], [.6, '#161d3a'], [1, '#0a0e20']]) q.addColorStop(o, c); g.fillStyle = q; g.fillRect(0, Y(.95), W, H * .42);
  g.strokeStyle = '#ffffff24'; g.lineWidth = 16; for (const o of [0, .34]) { g.beginPath(); for (let i = 0; i <= 12; i++) { const y = mix(.58, .92, i / 12); g.lineTo(X(nose(.95 + o + .35 * (i / 12) ** 2, y)), Y(y)); } g.stroke(); } g.restore(); line(g, E, GOLD, 4); fill(l, E, '#200');
  // the headlights: a bright sliver on each side of the nose, and the star on its tip
  const c = nose(.74, .36), moon = flow([[c - .74, .422], [c - .20, .392], [c + .20, .352], [c + .30, .322], [c + .02, .334], [c - .34, .366], [c - .74, .422]], 8), M = P(moon); line(g, M, INK, 11); fill(g, M, '#fffdf2'); line(g, M, GOLD, 3); fill(l, M, '#0f0'); l.save(); l.globalCompositeOperation = 'lighter'; const h = l.createRadialGradient(0, 0, 6, 0, 0, 74); h.addColorStop(0, '#080'); h.addColorStop(1, '#000'); l.translate(X(c), Y(.365)); l.scale(1.3, .7); l.fillStyle = h; l.beginPath(); l.arc(0, 0, 74, 0, 7); l.fill(); l.restore();
  const s = [X(nose(0, .385)), Y(.385)], star = Array.from({ length: 16 }, (_, j) => { const a = j * Math.PI / 8, r = j % 2 ? 9 : j % 4 ? 20 : 34; return [s[0] + Math.cos(a) * r, s[1] + Math.sin(a) * r]; }); fill(g, star, '#fff7d6'); fill(l, star, '#0a0');
}
export function novaArt() {
  const make = k => { const c = document.createElement('canvas'); c.width = SHEET[0] * k; c.height = SHEET[1] * k; const g = c.getContext('2d'); g.scale(k, k); return g; }, g = make(1), l = make(.5); g.fillStyle = '#eeeef6'; g.fillRect(0, 0, ...SHEET); l.fillStyle = '#000'; l.fillRect(0, 0, ...SHEET);
  for (const [k, f] of [['nose', (W, H) => car(g, l, W, H, W / FAR, true)], ['mid', (W, H) => car(g, l, W, H, W / LONG, false)], ['grey', (W, H) => { g.fillStyle = '#3c4268'; g.fillRect(0, 0, W, H); }], ['fin', (W, H) => { const d = g.createLinearGradient(0, 0, 0, H); d.addColorStop(0, '#fff'); d.addColorStop(1, '#cfcfcf'); g.fillStyle = d; g.fillRect(0, 0, W, H); l.fillStyle = '#00f'; l.fillRect(0, 0, W, H); }]]) { const [x, y, w, h] = PANEL[k]; for (const c of [g, l]) { c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, w, h); c.clip(); } f(w, h); g.restore(); l.restore(); }
  return [g, l].map(c => { const t = new THREE.CanvasTexture(c.canvas); t.anisotropy = 8; return t; });
}
