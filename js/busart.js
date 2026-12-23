// Disney World's buses, each in one of eight wraps. The wraps are drawn here: the real red and yellow one has a famous mouse on it, and
// Disney's characters and logos are its own, so this one has the colours and the sweep of black without him, and the rest are made up.
// A bus is one unit long, wide and tall, its front at x = .5. Its doors are on its right (z > 0), as in life.
import * as THREE from '../vendor/three.module.min.js';
import { builder } from './models.js';

export const THEMES = [['Classic', '#d3202c'], ['Polka Dots', '#ef5f97'], ['Fireworks', '#4b2a8f'], ['Under the Sea', '#0f8fb8'], ['Safari', '#e08a2c'], ['Outer Space', '#182046'], ['Toy Blocks', '#2f9e4f'], ['Snowflakes', '#7cc3ea']];
export const DBUS = [12.2, 2.6, 3.2]; // length, width, height in metres
const [LONG, WIDE, HIGH] = DBUS, SW = 1360, FW = 320, SH = 250, ROW = 504, W = 2048, H = ROW * THEMES.length;
// Each wrap: right side, front and back in a row; under them the left side, the roof and a few small pieces
const PANEL = { right: [0, 0, SW, SH], front: [SW, 0, FW, SH], back: [SW + FW, 0, FW, SH], left: [0, SH + 2, SW, SH], roof: [SW + 2, SH + 2, 640, 150], wheel: [SW + 2, SH + 156, 90, 90], dark: [SW + 100, SH + 156, 60, 90], pale: [SW + 170, SH + 156, 60, 90], skin: [SW + 240, SH + 156, 60, 90] };
const mix = (a, b, t) => a + (b - a) * t;

function bus(n) {
  const on = (p, u, v) => { const [x, y, w, h] = PANEL[p]; return [(x + 1.5 + Math.min(1, Math.max(0, u)) * (w - 3)) / W, 1 - (n * ROW + y + 1.5 + (1 - v) * (h - 3)) / H]; };
  const b = builder([LONG, HIGH, WIDE]), HULL = [[.485, .1], [.5, .16], [.5, .55], [.494, .84], [.47, .925], [.41, .965]], TOP = [[.41, .965], [.22, .985], [0, .99]];
  const nose = y => (y < .16 ? .492 : y < .4 ? .5 : .5 - (y - .4) ** 2 * .062), tail = y => -.5 + Math.max(0, y - .85) * .05;
  const solid = ([x0, x1, y0, y1, z0, z1], p, end) => { const c = on(p, .5, .5), C = [c, c, c, c], E = end ? [on(end, 1 - z0 - .5, y0), on(end, 1 - z0 - .5, y1), on(end, .5 - z1, y0), on(end, .5 - z1, y1)] : C, f = (a, d, u, v, uv = C) => b.quad([a, d, u, v], uv); f([x0, y0, z1], [x0, y1, z1], [x1, y0, z1], [x1, y1, z1]); f([x1, y0, z0], [x1, y1, z0], [x0, y0, z0], [x0, y1, z0]); f([x1, y0, z1], [x1, y1, z1], [x1, y0, z0], [x1, y1, z0]); f([x0, y0, z0], [x0, y1, z0], [x0, y0, z1], [x0, y1, z1]); f([x0, y1, z1], [x0, y1, z0], [x1, y1, z1], [x1, y1, z0]); };
  for (const s of [1, -1]) {
    const side = s > 0 ? 'right' : 'left', u = x => (s > 0 ? .5 + x : .5 - x);
    b.sheet(HULL.length, 4, (j, i) => { const [z, y] = HULL[j], x = [tail(y), -.45, .455, nose(y) - .012][i]; return [x, y, s * z * (i === 3 ? .985 : 1), ...on(side, u(x), y)]; }, true, s < 0);
    b.sheet(3, 3, (j, i) => { const [z, y] = TOP[j], x = [tail(y), 0, nose(y) - .012][i]; return [x, y, s * z, ...on('roof', .5 + x, .5 - s * z)]; }, true, s < 0);
    const FACE = [...HULL, ...TOP.slice(1)]; // the front bows out a little toward the middle; the back is flat
    b.sheet(FACE.length, 4, (j, i) => { const [z, y] = FACE[j], w = [.985, .8, .4, 0][i], x = nose(y) - .012 * w ** 4; return [x, y, s * z * w, ...on('front', .5 - s * z * w, y)]; }, true, s < 0);
    b.sheet(FACE.length, 2, (j, i) => { const [z, y] = FACE[j]; return [tail(y), y, i ? 0 : s * z, ...on('back', i ? .5 : .5 + s * z, y)]; }, false, s > 0);
    for (const x of [-.262, .292]) { // wheels
      const N = 18, rx = .5 / LONG, ry = .5 / HIGH, ring = (i, k) => { const a = i / N * Math.PI * 2; return [x + Math.cos(a) * rx * k, ry + Math.sin(a) * ry * k]; };
      b.sheet(2, N + 1, (j, i) => { const [X, Y] = ring(i, 1); return [X, Y, s * (j ? .505 : .36), ...on('dark', .5, .5)]; }, true, s > 0);
      b.sheet(2, N + 1, (j, i) => { const a = i / N * Math.PI * 2, [X, Y] = ring(i, j); return [X, Y, s * .505, ...on('wheel', .5 + Math.cos(a) * .49 * j, .5 + Math.sin(a) * .49 * j)]; }, false, s < 0);
    }
    solid([.487, .503, .60, .80, s > 0 ? .53 : -.60, s > 0 ? .60 : -.53], 'dark'); solid([.478, .49, .80, .825, s > 0 ? .44 : -.60, s > 0 ? .60 : -.44], 'dark'); // mirrors
  }
  solid([.485, .515, .1, .2, -.47, .47], 'dark'); solid([-.51, -.49, .1, .19, -.47, .47], 'dark'); solid([-.49, .485, .06, .13, -.44, .44], 'dark'); // bumpers and underframe
  solid([-.43, -.22, .975, 1.055, -.33, .33], 'pale'); solid([.16, .24, .975, 1.01, -.2, .2], 'pale'); // air conditioning and a hatch
  return b.done();
}
export const BUSES = Object.fromEntries(THEMES.map((_, i) => ['DBUS' + i, () => bus(i)]));

/* ---------- the wraps: everything below is drawn in metres ---------- */
const random = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const disc = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }, blend = (g, w, h, ...c) => { const f = g.createLinearGradient(0, 0, w, h); c.forEach((x, i) => f.addColorStop(i / (c.length - 1), x)); g.fillStyle = f; };
const hills = (g, w, h, y, a, n, c, o = 0) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w + .1; x += .1) g.lineTo(x, y + Math.sin(x * n + o) * a + Math.sin(x * n * 2.3 + o) * a * .4); g.lineTo(w, h); g.fill(); };
const star = (g, x, y, r, c, n = 5) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n - Math.PI / 2, q = i % 2 ? r * .42 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); };
// (g, width, height, front on the right?) for a side; the front, back and roof get the same picture, cut to size
const WRAP = [
  (g, w, h, ahead) => { // red over yellow over red, with a white line, and a sweep of black in the middle
    g.fillStyle = '#d3202c'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffc526'; g.fillRect(0, h * .60, w, h * .135); g.fillStyle = '#fff'; g.fillRect(0, h * .575, w, h * .028); if (w < 6) return;
    if (!ahead) { g.translate(w, 0); g.scale(-1, 1); } g.fillStyle = '#17171a'; g.beginPath(); g.moveTo(3.6, 0); g.lineTo(6.9, 0); g.bezierCurveTo(5.7, .8, 7.9, 1.9, 6.4, h); g.lineTo(4.7, h); g.bezierCurveTo(5.4, 1.9, 3.1, 1.1, 3.6, 0); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = .07; g.beginPath(); g.moveTo(7.05, 0); g.bezierCurveTo(5.85, .8, 8.05, 1.9, 6.55, h); g.stroke(); g.strokeStyle = '#ffc526'; g.lineWidth = .12; g.beginPath(); g.moveTo(7.2, 0); g.bezierCurveTo(6, .8, 8.2, 1.9, 6.7, h); g.stroke();
  },
  (g, w, h) => { blend(g, 0, h, '#f47fae', '#e63f7f'); g.fillRect(0, 0, w, h); for (let j = 0, y = .22; y < h + .3; y += .52, j++) for (let x = j % 2 ? .3 : 0; x < w + .3; x += .6) disc(g, x, y, .15, '#fff'); g.fillStyle = '#17171a'; g.fillRect(0, h * .83, w, h * .035); },
  (g, w, h) => { const R = random(77); blend(g, w * .3, h, '#0e1038', '#3a1f7d', '#8a2f8c'); g.fillRect(0, 0, w, h); for (let i = 0; i < w * 9; i++) disc(g, R() * w, R() * h, .012 + R() * .02, '#ffffffcc'); const C = ['#ffd34d', '#ff6fa8', '#6fe3ff', '#a4ff8f', '#ffffff', '#ff9a4d']; g.lineCap = 'round'; for (let i = 0; i < w * .95; i++) { const x = (i + .5) / (w * .95) * w, y = h * (i % 2 ? .22 : .73) + (R() - .5) * .3, r = .42 + R() * .3; for (let k = 0; k < 18; k++) { const a = k / 18 * Math.PI * 2; g.strokeStyle = C[i % 6]; g.lineWidth = .035; g.beginPath(); g.moveTo(x + Math.cos(a) * r * .3, y + Math.sin(a) * r * .3); g.lineTo(x + Math.cos(a) * r * .85, y + Math.sin(a) * r * .85); g.stroke(); disc(g, x + Math.cos(a) * r, y + Math.sin(a) * r, .035, C[(i + 2) % 6]); } } },
  (g, w, h) => { const R = random(31); blend(g, 0, h, '#7fdcea', '#1fa4cb', '#0b5f98'); g.fillRect(0, 0, w, h); hills(g, w, h, .5, .12, 1.7, '#2fb3d3'); hills(g, w, h, .95, .13, 1.3, '#1793be', 1); hills(g, w, h, 2.05, .12, 1.6, '#0c6ea6', 2); hills(g, w, h, 2.75, .07, 1.1, '#f0d79a', 0); for (let i = 0; i < w * 4; i++) { g.strokeStyle = '#ffffffb0'; g.lineWidth = .025; g.beginPath(); g.arc(R() * w, R() * h * .8, .04 + R() * .08, 0, 7); g.stroke(); }
    for (let i = 0; i < w * 1.1; i++) { const x = (i + .5) / 1.1, c = ['#ff6b5e', '#ffb03a', '#e65a9c'][i % 3]; g.strokeStyle = c; g.lineWidth = .1; g.lineCap = 'round'; for (const a of [-.5, -.15, .2, .55]) { g.beginPath(); g.moveTo(x, h - .3); g.quadraticCurveTo(x + a * .3, h - .6, x + a, h - .85 + Math.abs(a) * .3); g.stroke(); } }
    for (let i = 0; i < w * .8; i++) { const x = (i + .3) / .8, y = i % 2 ? 2.02 : 1.9, c = ['#ffd23f', '#ff7a45', '#f7f7f2'][i % 3]; g.fillStyle = c; g.beginPath(); g.ellipse(x, y, .2, .11, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(x - .16, y); g.lineTo(x - .34, y - .12); g.lineTo(x - .34, y + .12); g.fill(); disc(g, x + .1, y - .02, .022, '#17171a'); } },
  (g, w, h) => { const R = random(12); blend(g, 0, h * .85, '#f6a63a', '#f8cf6a', '#fbe6a8'); g.fillRect(0, 0, w, h); disc(g, w * .3, h * .62, .5, '#fff3c9'); hills(g, w, h, 2.05, .13, .9, '#c98a3a', 1); hills(g, w, h, 2.45, .08, 1.3, '#7d6a2c'); for (let x = w > 6 ? 1.1 : .5; x < w; x += 2.55) { g.fillStyle = '#3f3018'; g.fillRect(x - .04, 1.85, .08, .8); g.beginPath(); g.moveTo(x, 2.15); g.lineTo(x - .3, 1.8); g.lineTo(x + .3, 1.8); g.fill(); for (const [a, b, r, q] of [[0, 1.76, .62, .16], [-.25, 1.86, .4, .1], [.3, 1.86, .38, .1]]) { g.fillStyle = '#4e6b2a'; g.beginPath(); g.ellipse(x + a, b, r, q, 0, 0, 7); g.fill(); } } g.strokeStyle = '#4d4a1c'; g.lineWidth = .025; for (let x = 0; x < w; x += .07) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + (R() - .5) * .16, h - .35 - R() * .25); g.stroke(); } },
  (g, w, h) => { const R = random(5); blend(g, w * .4, h, '#070a1f', '#1a2358', '#372a74'); g.fillRect(0, 0, w, h); for (let i = 0; i < w * 16; i++) disc(g, R() * w, R() * h, .01 + R() * .022, '#fff'); for (let i = 0; i < w * .8; i++) star(g, R() * w, R() * h, .07 + R() * .06, '#ffe27a', 4); const P = ['#ff9a56', '#6fd0ff', '#e06bd0', '#9be36b']; for (let i = 0; i < w / 2.2; i++) { const x = 1.1 + i * 2.2, y = i % 2 ? 2.25 : 2.1, r = .3 + (i % 3) * .06, c = P[i % 4]; disc(g, x, y, r, c); g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip(); g.fillStyle = '#00000022'; for (const o of [-.12, .06, .2]) g.fillRect(x - r, y + o, r * 2, .06); disc(g, x + r * .75, y + r * .4, r, '#00000030'); g.restore(); if (i % 2 === 0) { g.strokeStyle = '#ffe9b8'; g.lineWidth = .05; g.beginPath(); g.ellipse(x, y, r * 1.65, r * .4, -.3, 0, 7); g.stroke(); } } },
  (g, w, h) => { const C = ['#e23b30', '#ffcb2e', '#2c7be0', '#2f9e4f', '#ff8a2b'], bw = .76, bh = .4; for (let j = 0, y = 0; y < h; y += bh, j++) for (let i = -1; i * bw < w + bw; i++) { const x = i * bw + (j % 2) * bw / 2, c = C[((i * 2 + j * 3) % 5 + 5) % 5]; g.fillStyle = c; g.fillRect(x, y, bw, bh); g.fillStyle = '#ffffff40'; g.fillRect(x, y, bw, .05); g.fillStyle = '#00000030'; g.fillRect(x, y + bh - .04, bw, .04); g.fillRect(x + bw - .03, y, .03, bh); for (const o of [.19, .57]) { disc(g, x + o, y + .21, .1, '#00000022'); disc(g, x + o, y + .19, .1, c); disc(g, x + o - .02, y + .17, .06, '#ffffff38'); } } },
  (g, w, h) => { const R = random(9); blend(g, 0, h, '#2b6cb8', '#6fb6e6', '#d9f0fb'); g.fillRect(0, 0, w, h); for (let i = 0; i < w * 8; i++) disc(g, R() * w, R() * h, .015 + R() * .03, '#ffffffd0'); for (let i = 0; i < w * 1.25; i++) { const x = (i + .5) / 1.25, y = i % 2 ? .3 : 2.1 + (i % 4 ? 0 : .15), r = .24 + (i % 3) * .06; g.strokeStyle = '#fff'; g.lineWidth = .045; g.lineCap = 'round'; for (let k = 0; k < 6; k++) { g.save(); g.translate(x, y); g.rotate(k * Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r); for (const q of [.5, .75]) { g.moveTo(0, -r * q); g.lineTo(r * .22, -r * (q + .2)); g.moveTo(0, -r * q); g.lineTo(-r * .22, -r * (q + .2)); } g.stroke(); g.restore(); } } hills(g, w, h, 2.78, .06, 1.2, '#fff'); },
];
function paint(g, l) { // l: red where windows glow at night, green for lamps, blue where the colour of its route goes
  THEMES.forEach((_, n) => {
    const into = (p, w, h, f) => { const [x, y, W2, H2] = PANEL[p]; for (const c of [g, l]) { c.save(); c.beginPath(); c.rect(x, n * ROW + y, W2, H2); c.clip(); c.translate(x, n * ROW + y); c.scale(W2 / w, H2 / h); } f(); for (const c of [g, l]) c.restore(); };
    const wrap = (w, h, ahead = true) => { g.save(); WRAP[n](g, w, h, ahead); g.restore(); }, box = (c, x, y, w, h, r, fill) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
    const glass = (x, y, w, h, r = .05) => { box(g, x, y, w, h, r, '#141a22'); g.save(); g.beginPath(); g.roundRect(x, y, w, h, r); g.clip(); g.fillStyle = '#ffffff17'; g.beginPath(); g.moveTo(x + w * .1, y + h); g.lineTo(x + w * .4, y); g.lineTo(x + w * .68, y); g.lineTo(x + w * .38, y + h); g.fill(); g.restore(); box(l, x + .03, y + .03, w - .06, h - .06, r, '#f00'); };
    const lamp = (x, y, r, c = '#f6f3e6') => { disc(g, x, y, r * 1.3, '#3c4149'); disc(g, x, y, r, c); disc(l, x, y, r, '#0f0'); }, own = (x, y, w, h, r = .03) => { box(g, x, y, w, h, r, '#888'); box(l, x, y, w, h, r, '#00f'); };
    const sign = (x, y, w, h, t) => { box(g, x, y, w, h, .04, '#0a0c10'); g.fillStyle = '#ffb43a'; g.font = `700 ${h * .74}px "Barlow Condensed",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x + w / 2, y + h * .54, w * .92); l.fillStyle = '#f00'; l.font = g.font; l.textAlign = 'center'; l.textBaseline = 'middle'; l.fillText(t, x + w / 2, y + h * .54, w * .92); };
    for (const p of ['right', 'left']) into(p, LONG, HIGH, () => {
      const R = p === 'right', X = (x, w) => (R ? x : LONG - x - w), pane = (x, w) => glass(X(x, w), .62, w, 1.02), box2 = (x, y, w, h, r, c) => box(g, X(x, w), y, w, h, r, c); wrap(LONG, HIGH, R);
      box2(.75, .57, 10.95, 1.12, .1, '#0b0e13'); if (R) { for (let i = 0; i < 3; i++) pane(.85 + i * 1.12, 1.06); pane(5.95, 1.1); pane(7.12, 1.1); pane(8.3, 1.1); } else for (let i = 0; i < 9; i++) pane(.85 + i * 1.18, 1.12); // the windows
      if (R) for (const x of [4.35, 9.85 + .62]) { const w = 1.28; box2(x - .06, .5, w + .12, 2.36, .06, '#0b0e13'); for (const o of [0, w / 2]) glass(x + o + .04, .6, w / 2 - .08, 2.12); } else glass(X(11.35, .55), .62, .55, 1.12); // the doors, and the driver's window
      if (R) sign(9.42, .67, .98, .24, 'ALL ABOARD'); box2(.12, 2.0, .62, .62, .03, '#4a4f57'); g.fillStyle = '#7d838b'; for (let i = 0; i < 7; i++) g.fillRect(X(.16, .54), 2.04 + i * .08, .54, .04);
      for (const x of [2.905, 9.66]) { disc(g, X(x, 0), 2.7, .66, '#0c0e11'); l.fillStyle = '#000'; } g.fillStyle = '#0c0e11'; g.fillRect(0, 2.93, LONG, .3); for (const x of [.1, 5.7, 8.8]) box2(x, 2.72, .16, .07, .02, '#ff9d2b'); lamp(X(12.02, 0), 2.35, .07, '#ffab3d');
      g.fillStyle = '#ffffff30'; g.fillRect(0, .14, LONG, .025);
    });
    into('front', WIDE, HIGH, () => { wrap(WIDE, HIGH); own(.1, 2.03, WIDE - .2, .2); box(g, .12, .16, WIDE - .24, 1.82, .18, '#0b0e13'); glass(.18, .62, WIDE - .36, 1.3, .12); g.strokeStyle = '#05070a'; g.lineWidth = .04; g.beginPath(); g.moveTo(WIDE / 2, .62); g.lineTo(WIDE / 2, 1.92); g.stroke(); for (const s of [0, 1]) { const x = s ? WIDE / 2 + .1 : .35; g.beginPath(); g.moveTo(x, 1.9); g.lineTo(x + .8, 1.3); g.stroke(); } sign(.45, .22, WIDE - .9, .34, 'ALL ABOARD'); for (const s of [1, -1]) { box(g, WIDE / 2 + s * 1.0 - .24, 2.36, .48, .24, .06, '#20242a'); lamp(WIDE / 2 + s * 1.1, 2.48, .085); lamp(WIDE / 2 + s * .88, 2.48, .085); lamp(WIDE / 2 + s * 1.17, .1, .035, '#ffab3d'); } g.fillStyle = '#1b1e23'; g.fillRect(0, 2.68, WIDE, .6); });
    into('back', WIDE, HIGH, () => { wrap(WIDE, HIGH); box(g, .45, .3, WIDE - .9, .5, .06, '#0b0e13'); own(.62, .42, WIDE - 1.24, .26); box(g, .4, 1.55, WIDE - .8, .85, .05, '#4a4f57'); g.fillStyle = '#7d838b'; for (let i = 0; i < 8; i++) g.fillRect(.46, 1.62 + i * .095, WIDE - .92, .045); for (const s of [1, -1]) for (const [y, c] of [[1.2, '#d3202c'], [1.5, '#d3202c'], [1.8, '#ff9d2b'], [2.1, '#f1efe6']]) lamp(WIDE / 2 + s * 1.1, y, .1, c); g.fillStyle = '#1b1e23'; g.fillRect(0, 2.66, WIDE, .6); });
    into('roof', LONG, WIDE, () => { wrap(LONG, WIDE); g.fillStyle = '#ffffff24'; g.fillRect(0, 0, LONG, WIDE); own(4.4, .55, 4.6, WIDE - 1.1, .3); }); // the colour of its route, for looking down on it
    into('wheel', 1, 1, () => { g.fillStyle = '#15181c'; g.fillRect(0, 0, 1, 1); disc(g, .5, .5, .34, '#c9ced4'); disc(g, .5, .5, .27, '#8d949c'); disc(g, .5, .5, .12, '#4a5058'); for (let i = 0; i < 8; i++) disc(g, .5 + Math.cos(i * .785) * .2, .5 + Math.sin(i * .785) * .2, .03, '#2b2f35'); });
    for (const [p, c] of [['dark', '#1b1e23'], ['pale', '#e6e8ea'], ['skin', THEMES[n][1]]]) into(p, 1, 1, () => { g.fillStyle = c; g.fillRect(0, 0, 1, 1); });
  });
}
export function busArt() {
  const Z = Math.min(innerWidth, innerHeight) < 500 ? .6 : 1, make = k => { const c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k); const g = c.getContext('2d'); g.scale(k, k); return g; }, g = make(Z), l = make(Z / 2); l.fillStyle = '#000'; l.fillRect(0, 0, W, H); paint(g, l); // a phone gets a smaller drawing
  return [g, l].map(c => { const t = new THREE.CanvasTexture(c.canvas); t.anisotropy = 8; return t; });
}
