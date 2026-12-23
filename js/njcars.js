// What NJ Transit's trains and buses look like (its light rail is in lightrail.js). Each is a shape one unit long, wide and tall, its front at x = .5,
// wearing its own part of one drawing. The stripes are plain bands of colour: NJ Transit's logos are its own and aren't used.
import * as THREE from '../vendor/three.module.min.js';
import { LINES } from './trains.js';
import { builder } from './models.js';
import { LIGHT_RAIL, lightRailArt } from './lightrail.js';
import { GLOSS } from './cars.js';

const SW = 1800, SH = 300, FW = 340, W = SW + FW * 2, KIND = ['ALP', 'GP', 'MULTI', 'COMET', 'ARROW', 'BUS', 'DBUS'], H = SH * KIND.length + 12; // each kind: a side on the left, then its front and its back
const DIM = { ALP: [19.5, 3], GP: [18.5, 3.1], MULTI: [25.9, 3.05, 4.45], COMET: [25.9, 3.2, 4], ARROW: [25.9, 3.15, 4], TRAM: [27.4, 2.65, 3.6], RIVER: [31, 3, 3.9], BUS: [12.2, 2.6, 3.2], DBUS: [12.2, 2.6, 3.2] }; // length, width and height in metres
const sideAt = (k, x, y) => { const i = KIND.indexOf(k); return [(2 + Math.min(1, Math.max(0, x)) * (SW - 4)) / W, 1 - (i * SH + 2 + (1 - y) * (SH - 4)) / H]; };
const frontAt = (k, x, y) => { const i = KIND.indexOf(k); return [(SW + (i % 2) * FW + 2 + x * (FW - 4)) / W, 1 - (i * SH + 2 + (1 - y) * (SH - 4)) / H]; };
const backAt = (k, x, y) => { const i = KIND.indexOf(k); return [(SW + ((i + 1) % 2) * FW + 2 + x * (FW - 4)) / W, 1 - (i * SH + 2 + (1 - y) * (SH - 4)) / H]; };
const lerp = (a, b, t) => a + (b - a) * t, curve = pts => y => { let i = 1; while (i < pts.length - 1 && y > pts[i][0]) i++; const [a, b] = [pts[i - 1], pts[i]]; return lerp(a[1], b[1], Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0])))); };

/* ---------- shapes ---------- */
const ROUND = [[.44, .03], [.44, .15], [.5, .17], [.5, .48], [.497, .72], [.47, .84], [.38, .93], [.2, .985], [0, 1]], TALL = [[.44, .03], [.44, .13], [.5, .16], [.5, .5], [.5, .74], [.44, .88], [.33, .965], [.18, .99], [0, 1]], SQUARE = [[.46, .05], [.47, .12], [.5, .16], [.5, .55], [.492, .86], [.46, .95], [.36, .985], [.2, .998], [0, 1]];
// A body with a rounded roof. nose(y): how far forward the front reaches at that height
function shell(k, outline, nose, slim = 1, both) { // both: a cab at each end
  const b = builder([DIM[k][0], DIM[k][2] || 4.2, DIM[k][1]]), rows = outline.length;
  for (const s of [1, -1]) {
    b.sheet(rows, 4, (j, i) => { const [z, y] = outline[j], x = [both ? -nose(y) : -.5, -.4, nose ? .40 : .5, nose ? nose(y) : .5][i]; return [x, y, s * z * (nose && (i === 3 || both && !i) ? slim : 1), ...sideAt(k, .5 + x, y)]; }, false, s < 0);
    b.sheet(rows, 2, (j, i) => { const [z, y] = outline[j]; return [nose ? nose(y) : .5, y, i ? 0 : s * z * (nose ? slim : 1), ...(nose ? frontAt(k, i ? .5 : .5 - s * z, y) : sideAt(k, .003, .5))]; }, false, s < 0);
    b.sheet(rows, 2, (j, i) => { const [z, y] = outline[j]; return [nose && both ? -nose(y) : -.5, y, i ? 0 : s * z * (both ? slim : 1), ...(both ? frontAt : backAt)(k, i ? .5 : .5 + s * z, y)]; }, false, s > 0);
  }
  return b;
}
// A plain box wearing the same drawing where it lies
function block(b, k, [x0, x1, y0, y1, w], bare) {
  const f = (p, uv) => b.quad(p, uv), S = (x, y) => sideAt(k, .5 + x, y), R = (z, y) => frontAt(k, .5 - z, y), top = S((x0 + x1) / 2, .992), T = [top, top, top, top];
  f([[x0, y0, w], [x0, y1, w], [x1, y0, w], [x1, y1, w]], [S(x0, y0), S(x0, y1), S(x1, y0), S(x1, y1)]); f([[x1, y0, -w], [x1, y1, -w], [x0, y0, -w], [x0, y1, -w]], [S(x1, y0), S(x1, y1), S(x0, y0), S(x0, y1)]);
  f([[x1, y0, w], [x1, y1, w], [x1, y0, -w], [x1, y1, -w]], bare ? T : [R(w, y0), R(w, y1), R(-w, y0), R(-w, y1)]); f([[x0, y0, -w], [x0, y1, -w], [x0, y0, w], [x0, y1, w]], T); f([[x0, y1, w], [x0, y1, -w], [x1, y1, w], [x1, y1, -w]], T);
}
const bar = (b, k, [x0, x1, y0, y1, z0, z1], at = [.003, .5]) => { const c = sideAt(k, ...at), C = [c, c, c, c], f = (...p) => b.quad(p, C); f([x0, y0, z1], [x0, y1, z1], [x1, y0, z1], [x1, y1, z1]); f([x1, y0, z0], [x1, y1, z0], [x0, y0, z0], [x0, y1, z0]); f([x1, y0, z1], [x1, y1, z1], [x1, y0, z0], [x1, y1, z0]); f([x0, y0, z0], [x0, y1, z0], [x0, y0, z1], [x0, y1, z1]); f([x0, y1, z1], [x0, y1, z0], [x1, y1, z1], [x1, y1, z0]); };
const wire = (b, k, x) => { bar(b, k, [x - .07, x + .07, 1, 1.02, -.24, .24]); bar(b, k, [x - .05, x - .042, 1.02, 1.15, -.02, .02]); bar(b, k, [x - .046, x + .05, 1.14, 1.155, -.02, .02]); bar(b, k, [x + .042, x + .05, 1.15, 1.2, -.02, .02]); bar(b, k, [x + .036, x + .056, 1.195, 1.21, -.34, .34]); }; // the arm that takes power from the overhead wire
const SHAPE = {
  ALP() { const b = shell('ALP', ROUND, curve([[.03, .478], [.14, .485], [.17, .495], [.44, .5], [.52, .496], [.88, .452], [1, .436]]), .93); for (const [x0, x1, h, w] of [[-.42, -.12, 1.03, .3], [-.06, .1, 1.025, .32]]) block(b, 'ALP', [x0, x1, .95, h, w]); wire(b, 'ALP', .24); return b; },
  GP() { const b = builder([18.5, 4.2, 3.1]); block(b, 'GP', [-.5, .5, .2, .27, .48]); block(b, 'GP', [-.4, .4, .03, .2, .4]); block(b, 'GP', [.36, .485, .27, .66, .3]); block(b, 'GP', [.2, .36, .27, .97, .48]); block(b, 'GP', [-.47, .2, .27, .88, .3], 1); block(b, 'GP', [-.42, -.06, .88, .95, .24], 1); block(b, 'GP', [.01, .15, .88, .97, .3], 1); block(b, 'GP', [.22, .345, .97, 1, .4], 1);
    for (const s of [1, -1]) { const z = s > 0 ? [.468, .478] : [-.478, -.468]; bar(b, 'GP', [-.47, .2, .5, .512, ...z], [.3, .262]); bar(b, 'GP', [.38, .495, .5, .512, ...z], [.3, .262]); for (let i = 0; i < 9; i++) { const x = -.47 + i * .083; bar(b, 'GP', [x, x + .004, .27, .51, ...z], [.3, .262]); } bar(b, 'GP', [.49, .495, .27, .51, ...z], [.3, .262]); } bar(b, 'GP', [.485, .52, .06, .2, -.42, .42], [.3, .17]); return b; },
  MULTI: front => shell('MULTI', TALL, front && curve([[.03, .485], [.16, .5], [.55, .5], [.9, .484], [1, .475]]), .98), COMET: front => shell('COMET', ROUND, front && curve([[.03, .49], [.2, .5], [.8, .5], [1, .49]]), .97),
  ARROW(front) { const b = shell('ARROW', ROUND, front && curve([[.03, .49], [.2, .5], [.8, .5], [1, .488]]), .97); if (front) wire(b, 'ARROW', -.1); return b; },
  BUS() { const b = shell('BUS', SQUARE, curve([[.05, .49], [.3, .5], [.6, .496], [1, .478]]), .97); block(b, 'BUS', [-.44, -.2, .97, 1.06, .34]); return b; },
  DBUS() { const b = shell('DBUS', SQUARE, curve([[.05, .49], [.3, .5], [.6, .496], [1, .478]]), .97); block(b, 'DBUS', [-.44, -.2, .97, 1.06, .34]); return b; },
};

/* ---------- drawings ---------- */
const BLUE = '#1f56b8', PURPLE = '#9a3a9e', ORANGE = '#ef6a32', GLASS = '#161b23', SHINE = '#283241', DARK = '#23272e';
function paint() {
  const make = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c.getContext('2d'); }, g = make(), l = make(); l.fillStyle = '#000'; l.fillRect(0, 0, W, H); // l: red where windows glow at night, green for lamps, blue where the line's own colour goes
  const box = (x, y, w, h, r, fill, line, lw = 3, on = g) => { on.beginPath(); on.roundRect(x, y, w, h, r); if (fill) { on.fillStyle = fill; on.fill(); } if (line) { on.strokeStyle = line; on.lineWidth = lw; on.stroke(); } };
  const pane = (x, y, w, h, r = 6, line = '#7d848c') => { box(x, y, w, h, r, GLASS, line); g.save(); g.beginPath(); g.roundRect(x + 2, y + 2, w - 4, h - 4, r); g.clip(); g.fillStyle = SHINE; g.beginPath(); g.moveTo(x + w * .15, y + h); g.lineTo(x + w * .45, y); g.lineTo(x + w * .65, y); g.lineTo(x + w * .35, y + h); g.fill(); g.restore(); box(x + 2, y + 2, w - 4, h - 4, r, '#f00', 0, 0, l); };
  const lamp = (x, y, r) => { for (const [c, k] of [['#4a4f57', 1.35], ['#f4f1e4', 1]]) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r * k, 0, 7); g.fill(); } l.fillStyle = '#0f0'; l.beginPath(); l.arc(x, y, r, 0, 7); l.fill(); };
  const metal = (w, a = '#e4e6e8', b = '#bcc1c7', c = '#a4aab1') => { const f = g.createLinearGradient(0, 0, 0, SH); f.addColorStop(0, '#b4b9bf'); f.addColorStop(.13, a); f.addColorStop(.5, b); f.addColorStop(.82, a); f.addColorStop(.84, c); g.fillStyle = f; g.fillRect(0, 0, w, SH); };
  const wheels = (...at) => { g.fillStyle = DARK; g.fillRect(0, 252, SW, 48); g.fillStyle = '#343a43'; g.fillRect(560, 256, 680, 26); for (const x of at) { box(x - 118, 258, 236, 18, 6, '#454b54'); for (const o of [-72, 72]) { for (const [r, c] of [[26, '#15181d'], [21, '#7d848d'], [9, '#3b4048']]) { g.fillStyle = c; g.beginPath(); g.arc(x + o, 274, r, 0, 7); g.fill(); } } } };
  const fade = (x, y, w, h, soft = true) => { const f = g.createLinearGradient(x, 0, x + w, 0); if (soft) { f.addColorStop(0, '#1f56b800'); f.addColorStop(.12, BLUE); } else f.addColorStop(0, BLUE); f.addColorStop(.42, BLUE); f.addColorStop(.58, PURPLE); f.addColorStop(.8, ORANGE); f.addColorStop(1, soft ? '#ef6a3200' : ORANGE); g.fillStyle = f; g.fillRect(x, y, w, h); };
  const bands = (x, y, w, h) => [BLUE, PURPLE, ORANGE].forEach((c, i) => { g.fillStyle = c; g.fillRect(x, y + i * h, w, h); });
  const door = (x, y, w, h) => { box(x, y, w, h, 3, '#c9cdd2', '#6f757e'); pane(x + w * .2, y + h * .1, w * .6, h * .38, 5); };
  const leaves = (x, y, w, h) => { door(x, y, w / 2 - 1, h); door(x + w / 2 + 1, y, w / 2 - 1, h); }, grille = (x, y, w, h) => { box(x, y, w, h, 3, '#5a6069'); g.fillStyle = '#7d848d'; for (let i = 4; i < h - 2; i += 7) g.fillRect(x + 4, y + i, w - 8, 3); };
  const ribs = (y0, y1, step) => { for (let y = y0; y < y1; y += step) { g.fillStyle = '#8f969e'; g.fillRect(0, y, SW, 2.2); g.fillStyle = '#eef0f1'; g.fillRect(0, y + 2.4, SW, 1.8); } }, roof = h => { g.fillStyle = '#9aa0a8'; g.fillRect(0, 0, SW, h); g.fillStyle = '#868d95'; for (let x = 60; x < SW; x += 120) g.fillRect(x, 0, 3, h); };
  const own = (x, y, w, h) => { g.fillStyle = '#888'; g.fillRect(x, y, w, h); l.fillStyle = '#00f'; l.fillRect(x, y, w, h); }; // painted in the line's colour
  const wave = w => { for (const [y, c] of [[168, '#f4f2ec'], [178, '#f2c14e']]) for (const o of [g, l]) { o.fillStyle = o === g ? c : '#000'; o.beginPath(); o.moveTo(0, y - 12); for (let x = 0; x <= w; x += 20) o.lineTo(x, y + 12 * Math.sin(x / w * 9)); for (let x = w; x >= 0; x -= 20) o.lineTo(x, y + 10 + 12 * Math.sin(x / w * 9)); o.fill(); } };
  const mirror = f => { for (const s of [0, 1]) { g.save(); l.save(); if (s) for (const c of [g, l]) { c.translate(FW, 0); c.scale(-1, 1); } f(s); g.restore(); l.restore(); } };
  const tail = (y, w = 20) => mirror(() => { g.fillStyle = '#a31c1c'; g.beginPath(); g.arc(w, y, 8, 0, 7); g.fill(); });
  const SIDE = {
    ALP() { metal(SW, '#dcdfe2', '#c2c7cc'); roof(26); grille(420, 34, 620, 40); fade(560, 96, 640, 112); g.fillStyle = '#ef6a32'; g.fillRect(0, 238, SW, 8); g.fillStyle = '#16191e'; g.beginPath(); g.moveTo(1470, 26); g.lineTo(1800, 26); g.lineTo(1800, 250); g.lineTo(1540, 250); g.closePath(); g.fill(); pane(1580, 62, 88, 78); box(1490, 60, 66, 176, 4, '#b9bec4', '#6d737c'); g.fillStyle = '#16191e'; g.fillRect(0, 26, 180, 224); wheels(330, 1470); },
    GP() { metal(SW, '#dfe1e3', '#c4c9ce'); g.fillStyle = '#4b5159'; for (let x = 90; x < 1180; x += 118) g.fillRect(x, 60, 3, 160); grille(120, 52, 300, 62); grille(470, 52, 420, 44); fade(820, 120, 420, 100); box(1010, 60, 150, 60, 4, '#5a6069'); g.fillStyle = '#d7dadd'; g.fillRect(1260, 0, 288, 222); pane(1300, 48, 86, 74); pane(1420, 48, 86, 74); bands(1268, 150, 270, 12); g.fillStyle = '#2a2f36'; g.fillRect(0, 219, SW, 26); g.fillStyle = '#ef6a32'; g.fillRect(0, 219, SW, 5); g.fillStyle = DARK; g.fillRect(0, 245, SW, 55); box(640, 248, 500, 40, 10, '#3a4049'); wheels(330, 1470); g.fillStyle = '#8d949c'; g.fillRect(0, 0, SW, 12); },
    MULTI() { metal(SW); roof(16); for (let i = 0; i < 12; i++) { pane(424 + i * 80, 56, 70, 44); pane(424 + i * 80, 176, 70, 44); } fade(540, 118, 720, 34, false); for (const x of [250, 1440]) { leaves(x, 92, 118, 158); } for (const x of [60, 1640]) pane(x, 100, 92, 58); g.fillStyle = '#8f969e'; for (const x of [396, 1396]) g.fillRect(x, 30, 3, 214); g.fillRect(0, 244, SW, 4); wheels(230, 1570); },
    COMET() { metal(SW, '#e2e4e6', '#c6cbd0'); roof(34); g.fillStyle = '#d3d6da'; g.fillRect(0, 88, SW, 74); for (let i = 0; i < 5; i++) { pane(120 + i * 82, 96, 72, 58); pane(700 + i * 82, 96, 72, 58); pane(1270 + i * 82, 96, 72, 58); } for (const x of [560, 1140]) leaves(x, 74, 112, 176); for (const x of [16, 1716]) door(x, 74, 68, 176); g.fillStyle = BLUE; g.fillRect(0, 196, SW, 12); g.fillStyle = PURPLE; g.fillRect(0, 208, SW, 6); g.fillStyle = ORANGE; g.fillRect(0, 214, SW, 6); for (const x of [560, 1140]) { g.fillStyle = '#c9cdd2'; g.fillRect(x + 4, 194, 104, 28); } wheels(230, 1570); },
    ARROW() { metal(SW, '#d5d7d8', '#b7bbbf', '#9a9fa5'); roof(30); ribs(38, 86, 7); ribs(166, 246, 7); g.fillStyle = '#c4c8cb'; g.fillRect(0, 88, SW, 76); for (let i = 0; i < 6; i++) { pane(176 + i * 84, 98, 72, 52); pane(1130 + i * 84, 98, 72, 52); } leaves(836, 70, 128, 180); for (const x of [66, 1664]) door(x, 70, 70, 180); for (const x of [744, 980]) { g.fillStyle = '#c4c8cb'; g.fillRect(x, 96, 76, 60); fade(x + 4, 104, 68, 40, false); } wheels(230, 1570); },
    BUS() { g.fillStyle = '#eef0f1'; g.fillRect(0, 0, SW, SH); g.fillStyle = '#d4d8db'; g.fillRect(0, 0, SW, 16); g.fillStyle = '#12161c'; g.fillRect(90, 50, 1690, 96); for (const [x, n] of [[100, 5], [1000, 3]]) for (let i = 0; i < n; i++) pane(x + i * 150, 54, 142, 88, 6, '#2b313a'); for (const x of [860, 1600]) { box(x, 42, 130, 222, 5, '#22272e', '#8c939b'); for (const o of [6, 68]) pane(x + o, 52, 56, 198, 6); } fade(110, 176, 720, 44); fade(1010, 176, 560, 44); g.fillStyle = '#b9bec3'; g.fillRect(0, 236, SW, 5); g.fillStyle = '#2a2e35'; g.fillRect(0, 266, SW, 34); for (const x of [420, 1410]) { g.fillStyle = '#1a1d22'; g.beginPath(); g.arc(x, 262, 78, Math.PI, 0); g.fill(); for (const [r, c] of [[64, '#101215'], [38, '#a7adb4'], [15, '#5b616a']]) { g.fillStyle = c; g.beginPath(); g.arc(x, 252, r * .72, 0, 7); g.fill(); } } g.fillStyle = '#b01e1e'; g.fillRect(4, 190, 16, 36); },
    DBUS() { g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, SW, SH); for (const [a, b] of [[0, 860], [990, 1600], [1730, SW]]) own(a, 158, b - a, 108); wave(SW); l.fillStyle = '#000'; for (const x of [420, 1410]) { l.beginPath(); l.arc(x, 262, 80, Math.PI, 0); l.fill(); } l.fillRect(0, 186, 24, 44); g.fillStyle = '#d4d8db'; g.fillRect(0, 0, SW, 16); g.fillStyle = '#12161c'; g.fillRect(90, 50, 1690, 96); for (const [x, n] of [[100, 5], [1000, 3]]) for (let i = 0; i < n; i++) pane(x + i * 150, 54, 142, 88, 6, '#2b313a'); for (const x of [860, 1600]) { box(x, 42, 130, 222, 5, '#22272e', '#8c939b'); for (const o of [6, 68]) pane(x + o, 52, 56, 198, 6); } g.fillStyle = '#b9bec3'; g.fillRect(0, 236, SW, 5); g.fillStyle = '#2a2e35'; g.fillRect(0, 266, SW, 34); for (const x of [420, 1410]) { g.fillStyle = '#1a1d22'; g.beginPath(); g.arc(x, 262, 78, Math.PI, 0); g.fill(); for (const [r, c] of [[64, '#101215'], [38, '#a7adb4'], [15, '#5b616a']]) { g.fillStyle = c; g.beginPath(); g.arc(x, 252, r * .72, 0, 7); g.fill(); } } g.fillStyle = '#b01e1e'; g.fillRect(4, 190, 16, 36); },
  };
  const FRONT = {
    ALP() { metal(FW, '#dfe2e5', '#c9cdd2'); g.fillStyle = '#16191e'; g.beginPath(); g.moveTo(14, 158); g.lineTo(34, 30); g.lineTo(306, 30); g.lineTo(326, 158); g.closePath(); g.fill(); pane(46, 46, 118, 100, 8); pane(176, 46, 118, 100, 8); box(136, 8, 68, 22, 4, '#0c0e11'); fade(64, 176, 212, 16, false); mirror(() => { lamp(58, 214, 11); lamp(84, 214, 9); }); lamp(158, 20, 7); lamp(182, 20, 7); g.fillStyle = '#ef6a32'; g.fillRect(0, 238, FW, 7); g.fillStyle = '#1b1f25'; g.fillRect(0, 245, FW, 55); tail(262, 40); },
    GP() { metal(FW, '#e2e4e6', '#cfd3d7'); mirror(() => { pane(24, 34, 62, 58, 6); pane(100, 30, 62, 46, 6); }); box(30, 8, 104, 22, 4, '#15181d'); box(206, 8, 104, 22, 4, '#15181d'); lamp(170, 12, 7); lamp(170, 28, 7); g.fillStyle = '#d9dcdf'; g.fillRect(68, 102, 204, 118); g.strokeStyle = '#8b9199'; g.lineWidth = 3; g.strokeRect(68, 102, 204, 118); fade(92, 128, 156, 18, false); mirror(() => { g.fillStyle = '#c4c8cd'; g.fillRect(0, 219, FW, 4); lamp(100, 188, 10); }); g.fillStyle = '#22262d'; g.fillRect(0, 222, FW, 78); g.fillStyle = '#ef6a32'; g.fillRect(0, 219, FW, 5); mirror(() => { g.fillStyle = '#e06a2c'; g.fillRect(24, 224, 8, 50); }); },
    MULTI() { metal(FW); g.fillStyle = '#16191e'; g.fillRect(22, 60, 296, 88); mirror(() => pane(32, 68, 88, 72, 8)); box(126, 58, 88, 194, 4, '#c9cdd2', '#6f757e'); pane(142, 74, 56, 66, 6); fade(24, 160, 96, 14, false); fade(220, 160, 96, 14, false); mirror(() => lamp(56, 206, 13)); lamp(158, 30, 8); lamp(182, 30, 8); g.fillStyle = '#23272e'; g.fillRect(0, 252, FW, 48); tail(232, 30); },
    COMET() { metal(FW, '#e3e5e7', '#c9ced3'); mirror(() => { pane(28, 100, 70, 62, 8, '#f0f1f2'); lamp(58, 218, 13); g.fillStyle = '#9da3aa'; g.beginPath(); g.arc(58, 56, 13, 0, 7); g.fill(); }); box(112, 72, 116, 184, 16, '#3b4048'); box(126, 84, 88, 172, 5, '#d5d8dc', '#7d848c'); pane(142, 98, 56, 62, 6); lamp(156, 46, 8); lamp(184, 46, 8); fade(238, 176, 74, 14, false); fade(28, 176, 74, 14, false); g.fillStyle = '#23272e'; g.fillRect(0, 256, FW, 44); },
    ARROW() { metal(FW, '#cfd2d4', '#b9bdc1', '#a3a8ad'); mirror(() => { pane(34, 90, 70, 72, 12, '#8c9299'); lamp(66, 222, 13); g.fillStyle = '#a02222'; g.beginPath(); g.arc(32, 72, 9, 0, 7); g.fill(); }); box(118, 78, 104, 178, 4, '#c3c7cb', '#5d636b', 4); pane(142, 92, 56, 66, 12); box(44, 36, 74, 24, 6, '#15181d'); box(222, 36, 74, 24, 6, '#15181d'); box(130, 32, 80, 32, 8, '#22262d'); lamp(148, 48, 9); lamp(192, 48, 9); g.strokeStyle = '#30353d'; g.lineWidth = 4; for (const y of [176, 200, 224]) { g.beginPath(); g.moveTo(120, y); g.quadraticCurveTo(170, y + 20, 220, y); g.stroke(); } g.fillStyle = '#2a2e35'; g.fillRect(0, 256, FW, 44); },
    BUS() { g.fillStyle = '#eef0f1'; g.fillRect(0, 0, FW, SH); box(14, 14, 312, 164, 18, '#0f1319'); pane(24, 60, 292, 112, 14, '#2b313a'); box(54, 20, 232, 34, 5, '#0a0c10'); g.fillStyle = '#ffb43a'; g.fillRect(80, 30, 180, 13); l.fillStyle = '#0f0'; l.fillRect(80, 30, 180, 13); fade(60, 192, 220, 16, false); mirror(() => { lamp(42, 226, 14); lamp(76, 228, 9); }); g.fillStyle = '#2a2e35'; g.fillRect(0, 258, FW, 42); },
    DBUS() { g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, FW, SH); own(0, 184, FW, 74); l.fillStyle = '#000'; for (const x of [59, FW - 59]) l.fillRect(x - 36, 206, 72, 40); box(14, 14, 312, 164, 18, '#0f1319'); pane(24, 60, 292, 112, 14, '#2b313a'); box(54, 20, 232, 34, 5, '#0a0c10'); g.fillStyle = '#ffb43a'; g.fillRect(80, 30, 180, 13); l.fillStyle = '#0f0'; l.fillRect(80, 30, 180, 13); mirror(() => { lamp(42, 226, 14); lamp(76, 228, 9); }); g.fillStyle = '#2a2e35'; g.fillRect(0, 258, FW, 42); },
  };
  // the back: a rubber gangway to the next car, or the rear of a bus
  const back = k => () => { if (k !== 'BUS' && k !== 'DBUS') { metal(FW, '#c3c7cb', '#a9aeb4', '#989ea5'); if (k !== 'ALP' && k !== 'GP') { box(104, 66, 132, 190, 14, '#2c3138'); box(122, 82, 96, 174, 4, '#8d939a', '#5d636b'); pane(140, 96, 60, 60, 6); } g.fillStyle = DARK; g.fillRect(0, 254, FW, 46); return; }
    g.fillStyle = '#eef0f1'; g.fillRect(0, 0, FW, SH); box(34, 36, 272, 74, 10, '#0f1319'); box(120, 44, 100, 22, 4, '#0a0c10'); g.fillStyle = '#ffb43a'; g.fillRect(144, 49, 52, 12); grille(60, 150, 220, 66); if (k === 'BUS') fade(60, 124, 220, 14, false); else own(60, 122, 220, 18); mirror(() => { for (const y of [142, 176, 210]) { g.fillStyle = '#c4261f'; l.fillStyle = '#0f0'; for (const c of [g, l]) { c.beginPath(); c.arc(32, y, 11, 0, 7); c.fill(); } } }); g.fillStyle = '#2a2e35'; g.fillRect(0, 252, FW, 48); };
  KIND.forEach((k, i) => { for (const [f, x, w] of [[SIDE[k], 0, SW], [FRONT[k], SW + (i % 2) * FW, FW], [back(k), SW + ((i + 1) % 2) * FW, FW]]) { for (const c of [g, l]) { c.save(); c.beginPath(); c.rect(x, i * SH, w, SH); c.clip(); c.translate(x, i * SH); } f(); for (const c of [g, l]) c.restore(); } });
  const tex = c => { const t = new THREE.CanvasTexture(c.canvas); t.anisotropy = 8; return t; }; return [tex(g), tex(l)];
}

const material = (paint, shiny) => { const [art, lights] = paint(); return new THREE.ShaderMaterial({
  uniforms: { uPlain: { value: 0 }, uNight: { value: 0 }, uBody: { value: new THREE.Color() }, uArt: { value: art }, uLights: { value: lights } }, transparent: true, side: THREE.DoubleSide,
  vertexShader: `attribute vec3 aTone, aArt; attribute float aEnd; varying vec3 vP,vN,vW,vC,vV,vA; varying float vE;
    void main(){ vP=position; vN=normal; vC=aTone; vE=aEnd; vA=aArt; vV=cameraPosition-(instanceMatrix*vec4(position,1.)).xyz; mat3 m=mat3(instanceMatrix); vec3 s=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])); vW=normalize(m*(normal/s)); gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform float uPlain,uNight; uniform vec3 uBody; uniform sampler2D uArt,uLights; varying vec3 vP,vN,vW,vC,vV,vA; varying float vE;
    ${GLOSS}
    void main(){
      vec3 c=texture2D(uArt,vA.xy).rgb, what=texture2D(uLights,vA.xy).rgb, warm=vec3(1.,.86,.58); float ink=1.; if(vA.z>1.5){ ink=what.r; if(ink<.03) discard; what=vec3(0.); } // vA.z of 2: lettering, and what.r says where
      c=mix(c,vC,what.b); float self=what.r*uNight*.9; c=mix(c,mix(c,warm,.8),self);
      float end=vE>1.5?sign(vP.x):vE; vec3 lamp=end!=0.?(end>0.?vec3(1.,.93,.74):vec3(.95,.07,.05))*what.g*mix(.75,1.15,uNight):vec3(0.); if(end<0.) c*=1.-.6*what.g;
      float sun=max(0.,dot(normalize(vW),normalize(vec3(-.5,1.,.6)))), shade=mix(.60+.48*sun,.50+.40*sun,uNight); shade=mix(shade,max(shade,mix(1.02,.80,uNight)),${shiny ? '.78' : 'vN.x>.4?.7:.4'});
      vec3 near=mix(c*shade,c,self)+lamp; ${shiny ? 'near=gloss(near,c,vW,vV,uNight,self);' : ''} vec3 far=(vN.y>.35&&abs(vP.z)<.31)?vC:uBody;
      gl_FragColor=vec4(mix(near,far,uPlain),(vP.y>1.07?1.-uPlain:1.)*ink);
    }`,
}); };

const MAX = 1500;
// ctx: { over, at(path, s), fold(t, len), end(path), shadow(q, turn, len, wide, first, grow) }
export function createFleet({ over, C, at, fold, end, shadow }) {
  const mat = material(paint), sets = {}; let fine; let used = 0;
  const get = (k, front) => sets[k + (front ? '!' : '')] ||= (() => {
    const own = LIGHT_RAIL[k], geo = own ? own() : SHAPE[k](front).done(), tone = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3), tip = new THREE.InstancedBufferAttribute(new Float32Array(MAX), 1); geo.setAttribute('aTone', tone); geo.setAttribute('aEnd', tip);
    const m = new THREE.InstancedMesh(geo, own ? fine ||= material(lightRailArt, true) : mat, MAX); m.frustumCulled = false; m.renderOrder = 8; over.add(m); return { m, tone, tip, n: 0 };
  })();
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler(), P = new THREE.Vector3();
  return {
    // one train: t is as main.js shows it, with the engine and coaches from njt.js
    draw(t, { w, z, plain, dist, view, cam }) {
      const near = 1 - THREE.MathUtils.smoothstep(dist, 1500, 6000), L = LINES[t.line], [own, base, high = 4.2] = DIM[t.car], bus = t.car === 'BUS' || t.car === 'DBUS', tram = !!LIGHT_RAIL[t.car], wide = Math.max(base, w * (bus ? .9 + z * .3 : tram ? 1.15 + z * 1.1 : 1.5 + plain * .4 + z * 1.1)), grow = Math.min(bus ? 2 : 1.5, Math.max(1, (wide / base) ** .6)), all = t.cars || L.cars;
      const cars = dist > 9000 ? Math.min(3, all) : all, short = t.eng && cars === all ? DIM[t.eng][0] / own : 1, units = cars - 1 + short, len = Math.max(all * own * grow, wide * (bus ? 2.1 : 2.6)) / (cars === all ? units : cars); t.len = len * units;
      const spot = s => at(t.path, s, { lane: (bus ? .5 : tram ? .62 : .8) / 1.1 - .56, w: near, stop: s }); // up close the lines on one stretch of track share two tracks, one each way
      const q = spot(t.s), d = Math.hypot(q.x - view.x, -q.z - view.y); if (d > dist * 1.2 + 400) { P.set(q.x, q.h, q.z).project(cam); if (Math.abs(P.x) > 1.3 || Math.abs(P.y) > 1.3 || P.z > 1) return; }
      const lift = t.id === t.follow ? 1.12 : 1, tall = Math.min(wide * 1.3, high * (wide / base) ** .8) * (1 - plain * .6), stop = end(t.path), tone = C(L.colors[0]), lead = t.path.endsWith('NY'); t.s = fold(t, t.len); let edge = t.s + t.len / 2;
      for (let c = 0; c < cars; c++) {
        const first = c === 0, last = c === cars - 1, eng = short < 1 && (lead ? last : first), size = eng ? len * short : len, s = edge - size / 2; edge -= size; if (s < 0 && c) break; // the engine is at the end away from the city
        const p = spot(s), h = Math.max(6, size * .42), a = spot(Math.min(stop, s + h)), b = spot(Math.max(0, s - h)), flip = last && !first, f = get(eng ? t.eng : t.car, !eng && (first || last) || bus && !eng); if (f.n >= MAX) return;
        E.set(0, Math.atan2(-(a.z - b.z), a.x - b.x) + (flip ? Math.PI : 0), Math.atan(p.slope) * (flip ? -1 : 1), 'YXZ'); Q.setFromEuler(E); V.set(p.x, p.h, p.z); S.set(size * (.968 + plain * .05), tall, wide * lift); f.m.setMatrixAt(f.n, M.compose(V, Q, S));
        f.tone.setXYZ(f.n, tone.r, tone.g, tone.b); f.tip.setX(f.n, first && last ? 2 : first ? 1 : last ? -1 : 0); f.n++; if (plain < 1) shadow(p, E.y, Q, size, wide * lift, first, grow);
      }
    },
    begin() { for (const k in sets) sets[k].n = 0; },
    end({ plain, night, body }) { for (const { uniforms: u } of fine ? [mat, fine] : [mat]) { u.uPlain.value = plain; u.uNight.value = night; u.uBody.value.copy(body); } used = 0; for (const k in sets) { const f = sets[k]; f.m.count = f.n; f.m.visible = f.n > 0; used += f.n; if (f.n) for (const b of [f.m.instanceMatrix, f.tone, f.tip]) { b.clearUpdateRanges(); b.addUpdateRange(0, f.n * b.itemSize); b.needsUpdate = true; } } return used; },
  };
}
