// PATH's 13 stations in 3D. Each is a simplified model of what stands at the street, set at its real place, plus platforms
// beside the tracks. They are drawn from public descriptions, not from plans.
// A model's own axes: x along its front, y up, z out of the front. Sizes are in metres.
import * as THREE from '../vendor/three.module.min.js';

const COL = { stone: '#eae2cf', trim: '#d9cfb6', lime: '#f3ecdb', brick: '#a4553f', tan: '#c9a27b', concrete: '#b7b1a6', white: '#f6f6f4', steel: '#c9ced4', dark: '#39404a', roof: '#6d747d', glass: '#a9cbe0', copper: '#7fb09b', patina: '#93c2ad', bronze: '#8a6b45', blue: '#1556d6', yellow: '#f2c230', green: '#5f9a57', leaf: '#77ad62', trunk: '#7a5c43', walk: '#d2ccbf', path: '#c4bdae', asphalt: '#767b82', red: '#c8402f', ink: '#23262c', navy: '#14213f' };
const PLAIN = 0, GLASS = 1, WINDOWS = 2, TILE = 3, GLOW = 4;
const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255].map(v => v / 255); };

export function kit() { // collects shapes into one mesh
  const pos = [], nor = [], col = [], kind = []; let M = null;
  const tri = (a, b, c, color, k) => {
    if (M) [a, b, c] = [a, b, c].map(M); const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], L = Math.hypot(...n) || 1, q = rgb(COL[color] || color);
    for (const p of [a, b, c]) { pos.push(...p); nor.push(n[0] / L, n[1] / L, n[2] / L); col.push(...q); kind.push(k); }
  };
  const K = {
    pos, nor, col, kind, tri,
    at(x, z, turn, f, y = 0) { const old = M, c = Math.cos(turn), s = Math.sin(turn); M = p => { const q = [x + p[0] * c + p[2] * s, y + p[1], z - p[0] * s + p[2] * c]; return old ? old(q) : q; }; f(); M = old; },
    quad(a, b, c, d, color, k = PLAIN) { tri(a, b, c, color, k); tri(a, c, d, color, k); },
    // centred on x and z, standing on y
    box(x, y, z, w, h, d, color, k = PLAIN, top = color) {
      const a = x - w / 2, b = x + w / 2, c = z - d / 2, e = z + d / 2, t = y + h, q = K.quad;
      q([a, y, e], [b, y, e], [b, t, e], [a, t, e], color, k); q([b, y, c], [a, y, c], [a, t, c], [b, t, c], color, k); q([b, y, e], [b, y, c], [b, t, c], [b, t, e], color, k); q([a, y, c], [a, y, e], [a, t, e], [a, t, c], color, k); q([a, t, e], [b, t, e], [b, t, c], [a, t, c], top, PLAIN);
    },
    // a roof that narrows to w2 by d2
    hip(x, y, z, w, d, h, w2, d2, color) {
      const A = [[-w, d], [w, d], [w, -d], [-w, -d]].map(([p, q]) => [x + p / 2, y, z + q / 2]), B = [[-w2, d2], [w2, d2], [w2, -d2], [-w2, -d2]].map(([p, q]) => [x + p / 2, y + h, z + q / 2]);
      for (let i = 0; i < 4; i++) K.quad(A[i], A[(i + 1) % 4], B[(i + 1) % 4], B[i], color); K.quad(...B, color);
    },
    cyl(x, y, z, r, h, color, n = 10, r2 = r, k = PLAIN) {
      for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, b = (i + 1) / n * 2 * Math.PI, p = (t, R, Y) => [x + Math.sin(t) * R, Y, z + Math.cos(t) * R]; K.quad(p(a, r, y), p(b, r, y), p(b, r2, y + h), p(a, r2, y + h), color, k); if (r2 > .01) tri([x, y + h, z], p(a, r2, y + h), p(b, r2, y + h), color, k); }
    },
    ball(x, y, z, r, color, flat = 1) { for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) { const p = (u, v) => { const t = u / 4 * Math.PI - Math.PI / 2, a = v / 7 * 2 * Math.PI; return [x + r * Math.cos(t) * Math.sin(a), y + r * flat * Math.sin(t), z + r * Math.cos(t) * Math.cos(a)]; }; K.quad(p(i, j), p(i, j + 1), p(i + 1, j + 1), p(i + 1, j), color); } },
    // a tall window with a round top, standing proud of a wall that faces z
    arch(x, y, z, w, h, frame = 'trim', k = GLASS, fill = 'glass') {
      const r = w / 2, n = 8, rim = (R, Z, c, kk) => { const base = y + h - r; K.quad([x - R, y, Z], [x + R, y, Z], [x + R, base, Z], [x - R, base, Z], c, kk); for (let i = 0; i < n; i++) { const a = i / n * Math.PI, b = (i + 1) / n * Math.PI; tri([x, base, Z], [x + R * Math.cos(a), base + R * Math.sin(a), Z], [x + R * Math.cos(b), base + R * Math.sin(b), Z], c, kk); } };
      rim(r + .35, z + .06, frame, PLAIN); rim(r, z + .12, fill, k);
    },
    // a flat strip bent along points in the y and z directions, as wide as w along x
    rib(x, pts, w, color, thick = .7) {
      for (let i = 1; i < pts.length; i++) { const [y0, z0] = pts[i - 1], [y1, z1] = pts[i], L = Math.hypot(y1 - y0, z1 - z0) || 1, oy = (z1 - z0) / L * thick / 2, oz = -(y1 - y0) / L * thick / 2;
        for (const s of [-1, 1]) K.quad([x + s * w / 2, y0 - oy, z0 - oz], [x + s * w / 2, y0 + oy, z0 + oz], [x + s * w / 2, y1 + oy, z1 + oz], [x + s * w / 2, y1 - oy, z1 - oz], color), K.quad([x - w / 2, y0 + s * oy, z0 + s * oz], [x + w / 2, y0 + s * oy, z0 + s * oz], [x + w / 2, y1 + s * oy, z1 + s * oz], [x - w / 2, y1 + s * oy, z1 + s * oz], color); }
    },
    tree(x, z, s = 1) { K.cyl(x, 0, z, .22 * s, 2.6 * s, 'trunk', 6); K.ball(x, 4.2 * s, z, 2.2 * s, 'leaf', 1.1); K.ball(x + .9 * s, 3.5 * s, z + .5 * s, 1.5 * s, 'green'); },
    person(x, z, y = 0, i = 0) { const c = ['red', 'navy', 'green', 'yellow', 'blue', 'dark', 'tan', 'white', 'copper'][i * 7 % 9]; K.cyl(x, y, z, .28, .85, 'ink', 6, .24); K.cyl(x, y + .85, z, .33, .75, c, 6, .22); K.ball(x, y + 1.82, z, .24, ['#f0c9a4', '#c68a5e', '#8a5a3b', '#e2b089'][i % 4]); },
    lamp(x, z, h = 6) { K.cyl(x, 0, z, .11, h, 'dark', 6); K.ball(x, h + .2, z, .42, '#fff3cf'); for (let i = kind.length - 168; i < kind.length; i++) kind[i] = GLOW; },
    taxi(x, z, turn = 0, color = 'yellow') { K.at(x, z, turn, () => { K.box(0, .35, 0, 4.6, .75, 1.9, color); K.box(-.2, 1.1, 0, 2.5, .65, 1.65, 'ink', PLAIN, color); if (color === 'yellow') K.box(-.2, 1.75, 0, .7, .25, .35, 'white', GLOW); for (const a of [-1.45, 1.45]) for (const b of [-.85, .85]) K.box(a, 0, b, .7, .65, .25, 'ink'); }); },
    // a stairway down from the sidewalk, along x, with railings, a sign and a lamp each side
    stairs(x, z, turn, cover) {
      K.at(x, z, turn, () => {
        K.box(0, .02, 0, 7, .12, 3.2, 'ink'); for (let i = 0; i < 7; i++) K.box(-3 + i * .85, .1, 0, .8, .62 - i * .08, 2.6, i % 2 ? 'path' : 'walk');
        for (const s of [-1, 1]) { K.box(0, .1, s * 1.6, 7, .45, .25, 'stone'); for (let i = 0; i < 8; i++) K.box(-3.4 + i * .97, .5, s * 1.6, .09, .85, .09, 'blue'); K.box(0, 1.35, s * 1.6, 7, .13, .13, 'blue'); } K.box(3.45, .1, 0, .2, 1.4, 3.2, 'blue');
        K.cyl(-3.6, 0, 1.9, .12, 3.6, 'dark', 6); K.box(-3.6, 3.1, 1.9, 2.3, 1.1, .22, 'blue');
        if (cover) { for (const a of [-3.2, 3.2]) for (const b of [-1.7, 1.7]) K.box(a, 0, b, .16, 3.3, .16, 'steel'); K.box(0, 3.3, 0, 8, .2, 4.4, 'white'); K.box(0, 3.5, 0, 7.2, .12, 3.8, 'glass', GLASS); }
      });
    },
    // where an avenue crosses a street, with sidewalks, crosswalks and street life; the avenue runs along x
    crossing(half = 11.2, side = 6, long = 62, cut = 9) {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(sx * (cut + (long - cut) / 2), 0, sz * (half + side / 2), long - cut, .22, side, 'walk');
      for (const sx of [-1, 1]) for (let i = 0; i < 9; i++) K.box(sx * (cut + 2), .02, -half + 1.4 + i * 2.45, 3.4, .06, 1.1, 'white'); for (const sz of [-1, 1]) for (let i = 0; i < 7; i++) K.box(-cut + 1.6 + i * 2.6, .02, sz * (half + 2), 1.1, .06, 3.4, 'white');
      for (const [x, z] of [[-1, -1], [1, 1]]) { K.cyl(x * (cut + .8), 0, z * (half + .8), .14, 6.4, 'dark', 6); K.box(x * (cut + .8), 4.6, z * (half + 1.1), .6, 1.7, .6, 'yellow'); }
    },
  };
  return K;
}

/* ---------- the buildings ---------- */
// at: where the model stands, in metres east and north of the station's point. turn: which way x points, in degrees north of east.
// gone: points inside ordinary buildings on the map that the model replaces. from: how the camera looks at it.
export const LOOKS = {
  NWK: { at: [-53, 27], turn: 223, gone: [[-77, -53]], from: { dist: 330, pitch: 1.12, h: 14, yaw: .42 }, sign: [['PENN STATION', 0, 22.6, 17.4, 30, 2.4]], open: true, build(K) {
    K.box(0, 0, 22, 150, .3, 26, 'walk');
    K.box(0, 0, 0, 136, 15, 30, 'stone', WINDOWS, 'roof'); K.box(0, 15, 0, 138, 1.4, 32, 'trim'); K.box(0, 0, 0, 137, 1.6, 31, 'trim');
    K.box(0, 0, 1, 48, 24, 32, 'lime', PLAIN, 'roof'); K.box(0, 24, 1, 50, 1.6, 34, 'trim'); K.box(0, 25.6, 1, 34, 2.4, 22, 'stone');
    for (let i = -2; i <= 2; i++) K.arch(i * 8.4, 2.6, 17, 5, 17, 'bronze'); for (let i = -2; i <= 3; i++) K.box((i - .5) * 8.4, 0, 17.3, 1.3, 21.5, .8, 'stone');
    for (const s of [-1, 1]) { K.box(s * 62, 0, 1, 15, 18.5, 33, 'lime', PLAIN, 'roof'); K.arch(s * 62, 2, 17.5, 5.5, 12.5, 'bronze'); K.box(s * 62, 18.5, 1, 16.5, 1.2, 34.5, 'trim'); }
    K.box(0, 4.6, 20, 44, .5, 6.5, 'bronze'); for (const x of [-66, -44, -30, 30, 44, 66]) K.lamp(x, 30); for (let i = 0; i < 6; i++) K.tree(-52 + i * 20.8, 32, 1.1); for (let i = 0; i < 16; i++) K.person(-40 + i * 5.3, 21 + (i * 5) % 9, .3, i); for (let i = 0; i < 5; i++) K.taxi(-34 + i * 8, 38.5);
    // the great arched train shed, as open ribs so the trains show through
    for (let i = 0; i < 13; i++) for (const c of [-46, -84]) K.rib(-72 + i * 12, Array.from({ length: 13 }, (_, j) => { const a = j / 12 * Math.PI; return [6 + 11 * Math.sin(a) ** .8, c + 18.5 * Math.cos(a)]; }), .7, 'steel', .8);
    for (const c of [-27.5, -65, -102.5]) K.box(0, 6, c, 146, .7, 1, 'steel'); for (const c of [-46, -84]) K.box(0, 16.7, c, 146, .5, 6, 'glass', GLASS); for (let i = 0; i < 13; i++) for (const c of [-27.5, -65, -102.5]) K.box(-72 + i * 12, 0, c, .8, 6.2, .8, 'steel');
  } },
  HAR: { at: [0, 0], turn: 39, aim: [48, 40], gone: [[62, 12], [44, 76], [52, 64], [50, 21], [-19, 7], [-6, 24]], from: { dist: 300, pitch: 1.1, h: 9, yaw: .5 }, sign: [['HARRISON', 56, 12.2, 45.2, 17, 2.3]], open: true, build(K) {
    for (const s of [-1, 1]) K.at(0, 0, s > 0 ? 0 : Math.PI, () => {
      const x = s > 0 ? 56 : -80; K.box(x, 0, 44, 34, .3, 24, 'walk'); K.box(x, .3, 36, 24, 11, 17, 'glass', GLASS); for (let i = 0; i < 5; i++) K.box(x - 12 + i * 6, 0, 44.7, .5, 11.3, .5, 'steel'); K.box(x + 12.6, 0, 36, 2.4, 14, 17, 'steel');
      K.quad([x - 17, 12.6, 49], [x + 17, 15.6, 49], [x + 17, 14.4, 25], [x - 17, 11.4, 25], 'white'); K.quad([x - 17, 12, 25], [x + 17, 15, 25], [x + 17, 15.6, 49], [x - 17, 12.6, 49], 'steel'); K.quad([x - 17, 12, 49], [x + 17, 15, 49], [x + 17, 15.6, 49], [x - 17, 12.6, 49], 'steel');
      for (let i = 0; i < 9; i++) K.person(x - 14 + i * 3.4, 47 + (i * 3) % 7, .3, i + (s > 0 ? 0 : 5)); for (let i = 0; i < 4; i++) K.tree(x - 24 + i * 16, 57, .9); K.lamp(x - 14, 54); K.lamp(x + 14, 54);
    });
  } },
  JSQ: { at: [9, 86], turn: 131, aim: [22, 70], gone: [[9, 86]], from: { dist: 340, pitch: 1.1, h: 14, yaw: -.5 }, sign: [['JOURNAL SQUARE', -50, 9.1, 2.6, 26, 2.3]], open: true, build(K) {
    K.box(2, 0, 4, 72, .4, 74, 'walk'); K.box(0, .4, 0, 62, 9, 56, 'concrete', WINDOWS, 'path'); K.box(0, 9.4, 0, 64, 1.3, 58, 'trim');
    K.box(4, 10.7, 0, 46, 34, 24, 'concrete', WINDOWS, 'roof'); for (let i = 0; i < 10; i++) K.box(4, 13 + i * 3.4, 0, 47, .9, 25, 'stone'); for (const s of [-1, 1]) K.box(4 + s * 24.6, 0, 0, 4, 48.5, 16, 'trim'); K.box(4, 44.7, 0, 24, 4, 12, 'roof');
    K.box(-50, 0, -6, 34, .4, 34, 'walk'); K.box(-50, .4, -9, 26, 7, 14, 'glass', GLASS); for (let i = 0; i < 6; i++) K.box(-62.5 + i * 5, .4, -1.9, .45, 7, .45, 'steel'); K.box(-50, 7.4, -7, 32, 1.1, 20, 'white'); for (const x of [-64, -36]) K.cyl(x, .4, 1.6, .4, 7, 'steel', 8);
    for (let i = 0; i < 4; i++) K.tree(-63 + i * 9, 8, 1); for (let i = 0; i < 5; i++) K.tree(-24 + i * 13, 33, 1); for (let i = 0; i < 18; i++) K.person(-64 + (i * 11) % 30, 2.5 + (i * 5) % 7, .4, i); for (let i = 0; i < 9; i++) K.person(-28 + i * 7, 30.5 + i % 3 * 3, .4, i + 4); for (const x of [-30, -10, 10, 30]) K.lamp(x, 39);
    for (let i = 0; i < 4; i++) K.at(-26 + i * 17, 45, 0, () => { K.box(0, .8, 0, 12, 2.6, 2.6, 'white'); K.box(0, 1.8, 0, 11.4, 1.1, 2.7, 'ink'); K.box(0, 1.1, 0, 12.05, .35, 2.65, 'blue'); for (const a of [-4, 4]) K.box(a, .4, 0, 1, .8, 2.7, 'ink'); }); // buses
  } },
  GRV: { at: [68, 3], turn: 157, aim: [62, 2], gone: [[64, -4]], from: { dist: 150, pitch: 1.1, h: 5, yaw: .4 }, sign: [['GROVE STREET', 0, 7.7, 6.9, 14, 1.9]], build(K) {
    K.box(0, 0, 0, 54, .3, 27, 'walk'); for (let i = 0; i < 6; i++) K.box(-25 + i * 10, .3, 0, .5, .05, 27, 'path');
    K.box(0, .3, -1, 17, 6.4, 9, 'glass', GLASS); for (let i = 0; i < 5; i++) for (const z of [-5.6, 3.6]) K.box(-8.5 + i * 4.25, .3, z, .3, 6.6, .3, 'steel'); K.quad([-11, 6.9, 6.4], [11, 6.9, 6.4], [11, 9.2, -8], [-11, 9.2, -8], 'white'); K.quad([-11, 6.6, 6.4], [11, 6.6, 6.4], [11, 6.9, 6.4], [-11, 6.9, 6.4], 'blue'); K.quad([-11, 8.9, -8], [11, 8.9, -8], [11, 6.6, 6.4], [-11, 6.6, 6.4], 'steel');
    for (const [x, z] of [[-24, 9], [-24, -9], [-15, -11], [16, -11], [24, -9], [24, 9]]) { K.box(x, .3, z, 2.8, .5, 2.8, 'stone'); K.tree(x, z, 1); } for (const x of [-16, 16]) { K.box(x, .3, 9, 4.6, .55, .8, 'bronze'); K.lamp(x + 3, 12, 5); } for (let i = 0; i < 14; i++) K.person(-21 + (i * 13) % 43, 5.5 + (i * 4) % 8, .3, i);
    for (let i = 0; i < 3; i++) K.at(-22 + i * 5, -5, 0, () => { K.cyl(0, .3, 0, .06, 2.6, 'white', 5); K.cyl(0, 2.6, 0, 1.6, .7, ['red', 'yellow', 'copper'][i], 8, .05); K.cyl(0, .3, 0, .6, .8, 'white', 8); }); // café tables
  } },
  EXP: { at: [-17, 4], turn: 82, aim: [-12, 4], gone: [[-15, 4]], from: { dist: 185, pitch: 1.12, h: 8, yaw: .55 }, sign: [['EXCHANGE PLACE', 0, 9.2, 9.9, 20, 2.1]], build(K) {
    K.box(0, 0, 0, 39, .3, 34, 'walk'); const n = 9, arc = i => { const a = i / n * Math.PI; return [9 + 7.5 * Math.sin(a), 9 * Math.cos(a)]; };
    K.box(0, .3, 0, 38, 8.8, 18, 'glass', GLASS); for (let i = 0; i < n; i++) { const [y0, z0] = arc(i), [y1, z1] = arc(i + 1); K.quad([-19, y0, z0], [19, y0, z0], [19, y1, z1], [-19, y1, z1], 'glass', GLASS); for (const s of [-1, 1]) K.tri([s * 19, 9, 0], [s * 19, y0, z0], [s * 19, y1, z1], 'glass', GLASS); }
    for (let i = 0; i < 8; i++) { const x = -19.2 + i * 5.49; K.rib(x, [[.3, 9.2], ...Array.from({ length: n + 1 }, (_, j) => { const [y, z] = arc(j); return [y + .15, z * 1.02]; }), [.3, -9.2]], .5, 'white', .5); } K.box(0, 8.5, 9.3, 39.5, 1.9, .8, 'white'); K.box(0, 4, 11, 14, .35, 4.5, 'white');
    for (let i = 0; i < 5; i++) K.tree(-16 + i * 8, 14.5, .8); for (let i = 0; i < 14; i++) K.person(-17 + (i * 11) % 35, 11.5 + (i * 3) % 4, .3, i); for (const x of [-18, 18]) K.lamp(x, 16);
  } },
  NEW: { at: [21, -23], turn: 64, gone: [[-4, -11]], from: { dist: 150, pitch: 1.12, h: 5, yaw: -.45 }, sign: [['NEWPORT', 0, 7.2, 7.7, 11, 1.9]], build(K) {
    K.box(0, 0, 3, 50, .3, 21, 'walk'); K.box(0, .3, 0, 26, 7, 13, 'tan', PLAIN, 'roof'); K.box(0, 7.3, 0, 27, .9, 14, 'brick'); K.box(0, .3, .3, 13, 9.5, 13.2, 'brick', PLAIN, 'roof'); K.box(0, .5, 6.95, 10, 5.4, .3, 'glass', GLASS); K.box(0, 9.8, .3, 14, .8, 14.2, 'trim');
    for (const s of [-1, 1]) for (const x of [8.2, 11]) K.box(s * x, 2, 6.55, 1.9, 3.4, .2, 'glass', GLASS); K.box(0, 6, 9.3, 16, .4, 5.4, 'white'); for (const x of [-7, 7]) K.cyl(x, .3, 11.4, .22, 5.8, 'steel', 7);
    for (const x of [-23, -17, 17, 23]) K.tree(x, x % 2 ? 9 : 5, .9); for (const x of [-20, 20]) K.lamp(x, 11); for (let i = 0; i < 12; i++) K.person(-18 + (i * 7) % 36, 8.5 + (i * 5) % 5, .3, i); K.taxi(-6, 17); K.taxi(4, 17, 0, 'white');
  } },
  HOB: { at: [237, -20], turn: 62, aim: [232, -22], gone: [[60, -60]], from: { dist: 340, pitch: 1.2, h: 24, yaw: -.35 }, sign: [['HOBOKEN TERMINAL', 0, 17.6, 24.7, 44, 3.2]], tower: 'LACKAWANNA', build(K) {
    K.box(0, 0, 8, 158, .3, 62, 'walk'); K.box(0, .3, 0, 146, 12, 42, 'lime', WINDOWS, 'copper'); K.box(0, 12.3, 0, 149, 1.6, 45, 'copper'); K.hip(0, 13.9, 0, 146, 42, 7.5, 126, 20, 'patina'); for (let i = 0; i < 9; i++) K.box(-56 + i * 14, 14.4, 17.8, 5, 4, 5, 'copper', WINDOWS, 'patina');
    K.at(-122, -133, -62 * Math.PI / 180, () => { for (let i = 0; i < 8; i++) { const z = -45.5 + i * 13; K.box(0, 5.4, z, 200, .7, 9.6, 'patina'); K.box(0, 6.1, z, 200, .5, 3, 'glass', GLASS); for (let j = 0; j < 14; j++) K.box(-97 + j * 15, 0, z, .6, 5.4, .6, 'copper'); } K.box(118, .3, 4, 44, 9, 92, 'copper', WINDOWS, 'patina'); }); // the low train sheds and the concourse
    K.box(0, .3, 3, 54, 20, 42, 'copper', PLAIN, 'patina'); K.box(0, 20.3, 3, 57, 1.7, 45, 'patina'); K.hip(0, 22, 3, 54, 42, 8, 34, 16, 'patina'); for (let i = -1; i <= 1; i++) K.arch(i * 15.5, 1, 24, 10.5, 15.5, 'trim'); for (const x of [-25, -7.8, 7.8, 25]) K.box(x, .3, 24.4, 2.6, 19.6, 1.2, 'patina');
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) K.arch(s * (35 + i * 10.4), .8, 21, 6.4, 9.4, 'copper');
    // the clock tower
    K.at(56, 24, 0, () => { K.box(0, .3, 0, 11, 45, 11, 'copper'); for (const s of [-1, 1]) { K.box(s * 5.2, .3, 5.2, 1.6, 45, 1.6, 'patina'); K.box(s * 5.2, .3, -5.2, 1.6, 45, 1.6, 'patina'); } K.box(0, 34.5, 0, 12.4, 1, 12.4, 'patina'); K.box(0, 45.3, 0, 13, 1.4, 13, 'patina'); for (const a of [-4, 4]) for (const b of [-4, 4]) K.box(a, 46.7, b, 1.3, 8, 1.3, 'patina'); K.box(0, 54.7, 0, 10.5, 1, 10.5, 'patina'); K.hip(0, 55.7, 0, 9.5, 9.5, 9, .6, .6, 'copper'); K.cyl(0, 64, 0, .15, 6, 'steel', 5); });
    for (let i = 0; i < 7; i++) K.tree(-30 + i * 13, 35, 1); for (let i = 0; i < 18; i++) K.person(-36 + (i * 17) % 90, 28 + (i * 5) % 9, .3, i); for (const x of [-72, -20, 20, 48, 72]) K.lamp(x, 32); for (let i = 0; i < 4; i++) K.taxi(8 + i * 8, 43);
  } },
  WTC: { at: [60, -128], turn: -38, gone: [[60, -128]], from: { dist: 270, pitch: 1.1, h: 18, yaw: .5 }, sign: [['WORLD TRADE CENTER', 0, 3.1, 25.2, 26, 1.9]], build(K) {
    K.box(0, 0, 0, 136, .3, 60, 'walk'); const n = 47, half = 53.5, S = u => Math.sqrt(Math.max(0, 1 - u * u)); // the Oculus: two rows of white ribs that lean together, then open like wings
    const pts = u => { const s = S(u), w = 3 + 16 * s, H = 9 + 20 * s; return [[.2, w], [H * .32, w * .98], [H * .66, w * .72], [H * .9, w * .36], [H, 2.2 + 1.2 * s]]; }, wing = u => { const s = S(u) ** .8, [y, z] = pts(u).at(-1); return [[y, z], [y + 3 + 5 * s, z + 2 + 3.4 * s], [y + 5 + 11 * s, z + 5 + 11 * s], [y + 5.5 + 14.5 * s, z + 8 + 21 * s]]; };
    for (const side of [1, -1]) { const flip = q => q.map(([y, z]) => [y, z * side]);
      for (let i = 0; i < n; i++) { const u = (i / (n - 1) * 2 - 1) * .985; K.rib(u * half, flip(pts(u)), .75, 'white', 1.1); K.rib(u * half, flip(wing(u)), .8, 'white', .8); }
      for (let i = 1; i < n; i++) { const a = ((i - 1) / (n - 1) * 2 - 1) * .985, b = (i / (n - 1) * 2 - 1) * .985, p = flip(pts(a)), q = flip(pts(b)); for (let j = 1; j < 5; j++) K.quad([a * half, ...p[j - 1]], [b * half, ...q[j - 1]], [b * half, ...q[j]], [a * half, ...p[j]], 'glass', GLASS); } }
    for (let i = 1; i < n; i++) { const a = ((i - 1) / (n - 1) * 2 - 1) * .985, b = (i / (n - 1) * 2 - 1) * .985, p = pts(a)[4], q = pts(b)[4]; K.quad([a * half, p[0], p[1]], [b * half, q[0], q[1]], [b * half, q[0], -q[1]], [a * half, p[0], -p[1]], 'glass', GLASS); }
    K.box(0, .3, 24.6, 30, 2.6, .8, 'stone'); for (let i = 0; i < 9; i++) { K.tree(-62 + i * 15.5, 29, .9); K.tree(-62 + i * 15.5, -28, .9); } for (let i = 0; i < 22; i++) K.person(-60 + (i * 23) % 120, 25.6 + (i * 5) % 6 * .7, .3, i); for (const x of [-64, -36, 36, 64]) K.lamp(x, 25);
  } },
  CHR: { at: [4, -24], turn: 194, aim: [2, -18], gone: [[-4, -15], [-32, -50]], from: { dist: 115, pitch: 1.15, h: 5, yaw: .4 }, sign: [['HUDSON TUNNELS', 0, 5.15, 9.05, 7.4, .95]], build(K) {
    K.box(0, 0, 1.5, 32, .3, 17, 'walk'); K.box(0, .3, 0, 11, 11.5, 11, 'brick', PLAIN, 'roof'); K.box(0, .3, .15, 11.3, 1.2, 11.2, 'stone'); for (const s of [-1, 1]) K.box(s * 4.9, .3, 5.4, 1.3, 11.5, .7, 'stone'); K.box(0, 11.8, 0, 12.4, 1, 12.4, 'trim'); K.box(0, 9, 5.55, 8.4, 1.5, .4, 'lime'); K.box(0, 12.8, 1.5, 7, 1.4, 8, 'stone');
    K.arch(0, .4, 5.5, 5.4, 7.6, 'stone', PLAIN, 'navy'); for (const s of [-1, 1]) K.arch(s * 3.95, 1.5, 5.45, .9, 4.6, 'stone');
    K.box(0, 4.55, 7.3, 8, .22, 3.6, 'glass', GLASS); K.box(0, 4.45, 9, 8.4, 1.3, .2, 'dark'); for (const s of [-1, 1]) { K.box(s * 4.1, 4.45, 7.3, .2, 1.1, 3.6, 'dark'); K.rib(s * 3.8, [[8.6, 5.6], [5.6, 8.9]], .1, 'dark', .1); } // the iron and glass marquee
    for (const x of [-13, 13]) { K.tree(x, x > 0 ? 4 : 7, .95); K.lamp(x * .62, 9.2, 4.6); } for (let i = 0; i < 9; i++) K.person(-13 + (i * 5) % 19, 6.6 + (i * 3) % 4 * .5, .3, i);
  } },
  '09S': { at: [30, -1], turn: 241, aim: [24, 2], gone: [[39, -2], [-100, -34]], from: { dist: 130, pitch: 1.12, h: 7, yaw: -.45 }, sign: [['9TH STREET', 0, 4.55, 7.95, 7, 1.1]], build(K) {
    K.box(-6, 0, 9, 46, .25, 6, 'walk'); K.box(0, .2, 0, 15, 18, 13, 'brick', WINDOWS, 'roof'); K.box(0, 18.2, 0, 16, 1.2, 14, 'trim'); K.box(0, .2, .2, 15.4, 4.6, 13.2, 'stone'); K.arch(0, .3, 6.9, 4.4, 4.1, 'trim', PLAIN, 'navy'); K.box(0, 4.35, 7.6, 8, 1.4, .5, 'blue'); for (const s of [-1, 1]) K.box(s * 5, 1, 6.9, 3, 2.6, .2, 'glass', GLASS);
    for (const [x, w, h, c] of [[-16.6, 16, 14, 'tan'], [12.6, 9, 12.5, 'stone']]) { K.box(x, .2, -.6, w, h, 11.5, c, WINDOWS, 'roof'); K.box(x, h + .2, -.6, w + .6, .8, 12.2, 'trim'); K.box(x, .3, 5.3, w - 1.5, 3, .3, 'glass', GLASS); K.box(x, 3.4, 6.1, w - 1, .25, 1.9, c === 'tan' ? 'red' : 'green'); }
    for (const x of [-25, -11, 11]) K.tree(x, 10, .6); for (let i = 0; i < 11; i++) K.person(-24 + (i * 9) % 38, 8.6 + (i * 3) % 3, .25, i);
  } },
  '14S': { at: [-10, -18], turn: 61, from: { dist: 130, pitch: 1.02, h: 2, yaw: .6 }, sign: [['14TH STREET', 27, 4.8, 12.95, 9, 1.35]], build(K) {
    K.crossing(); for (const [x, z, t] of [[17, 13.3, Math.PI], [-17, 13.3, 0], [17, -13.3, Math.PI], [-17, -13.3, 0]]) K.stairs(x, z, t); K.box(27, .2, 13, .3, 4.4, .3, 'dark'); K.box(27, 4, 12.8, 9.6, 1.6, .25, 'blue');
    for (const x of [-52, -40, -29, 33, 44, 55]) for (const z of [-15.6, 15.6]) K.tree(x, z, .85); for (let i = 0; i < 20; i++) K.person((i % 2 ? 1 : -1) * (11 + (i * 7) % 30), (i % 4 < 2 ? 1 : -1) * (12.2 + i % 3), .22, i); for (let i = 0; i < 4; i++) K.taxi(4.5, 20 + i * 8, Math.PI / 2); K.taxi(-4.5, 24, Math.PI / 2, 'white'); K.taxi(-4.5, -20, Math.PI / 2); K.taxi(4.5, -27, Math.PI / 2);
  } },
  '23S': { at: [-30, -54], turn: 61, aim: [-24, -42], from: { dist: 130, pitch: 1.02, h: 2, yaw: -.6 }, sign: [['23RD STREET', -27, 4.8, 12.95, 9, 1.35]], build(K) {
    K.crossing(); for (const [x, z, t] of [[17, 13.3, Math.PI], [-17, 13.3, 0], [17, -13.3, Math.PI]]) K.stairs(x, z, t, true); K.box(-18, .2, -14, 5, 5.4, 4, 'glass', GLASS); for (const a of [-20.4, -15.6]) for (const b of [-15.9, -12.1]) K.box(a, .2, b, .3, 5.8, .3, 'steel'); K.box(-18, 5.8, -14, 6.4, .4, 5.2, 'white'); // the elevator
    K.box(-27, .2, 13, .3, 4.4, .3, 'dark'); K.box(-27, 4, 12.8, 9.6, 1.6, .25, 'blue'); for (const x of [-52, -41, 32, 43, 54]) for (const z of [-15.6, 15.6]) K.tree(x, z, .85); for (let i = 0; i < 20; i++) K.person((i % 2 ? 1 : -1) * (11 + (i * 9) % 32), (i % 4 < 2 ? 1 : -1) * (12.2 + i % 3), .22, i + 3); for (let i = 0; i < 3; i++) K.taxi(4.5, 20 + i * 8, Math.PI / 2); K.taxi(-4.5, 30, Math.PI / 2, 'blue'); K.taxi(-4.5, -21, Math.PI / 2); K.taxi(-4.5, -29, Math.PI / 2, 'white');
  } },
  '33S': { at: [-2, -4], turn: 61, gone: [[0, 0]], from: { dist: 165, pitch: 1.05, h: 3, yaw: .5 }, sign: [['33RD STREET', -20, 5.55, 22.7, 14, 1.8]], build(K) {
    K.crossing(11.2, 16, 66); K.box(-20, .2, 18, 17, 4.8, 8, 'glass', GLASS); for (let i = 0; i < 5; i++) K.box(-28.5 + i * 4.25, .2, 22.1, .3, 5, .3, 'steel'); K.box(-20, 5, 18.4, 20, .5, 10.5, 'white'); K.box(-20, 5.2, 22.5, 16, 2, .3, 'blue'); // the main way in
    for (const [x, z, t] of [[18, 13.5, Math.PI], [18, -13.5, Math.PI], [-18, -13.5, 0]]) K.stairs(x, z, t, z < 0);
    K.tri([30, .26, 27], [66, .26, 27], [30, .26, 17], 'green', PLAIN); K.box(48, .2, 28, 40, .7, .5, 'dark'); for (let i = 0; i < 7; i++) K.tree(33 + i * 5, 24 - i % 2 * 3, .9); K.box(38, .2, 20, 1.8, 2, 1.8, 'stone'); K.cyl(38, 2.2, 20, .6, 1.7, 'bronze', 7, .4); K.ball(38, 4.2, 20, .4, 'bronze'); // a small park with a statue
    for (const x of [-60, -48, -36]) K.tree(x, 15, .9); for (const x of [-60, -48, -36, 36, 48, 60]) K.tree(x, -15.5, .9); for (let i = 0; i < 28; i++) K.person((i % 2 ? 1 : -1) * (10 + (i * 9) % 44), (i % 4 < 2 ? 1 : -1) * (12.5 + i % 4), .22, i); for (let i = 0; i < 4; i++) K.taxi(4.5, 20 + i * 8, Math.PI / 2), K.taxi(-4.5, -20 - i * 8, Math.PI / 2, i % 2 ? 'white' : 'yellow');
  } },
};

/* ---------- platforms: they follow the track ---------- */
function platform(K, side, open, reach, spots) { // side(s, o): the point s metres along and o metres out from the track, or null past its end
  const step = 6, inn = 0, wide = 7, H = 1.15, strip = (o1, o2, y1, y2, color, k = PLAIN) => { for (let s = -reach; s < reach; s += step) { const a = side(s, o1), b = side(s + step, o1), c = side(s + step, o2), d = side(s, o2); if (a && b) K.quad([a[0], y1, a[1]], [b[0], y1, b[1]], [c[0], y2, c[1]], [d[0], y2, d[1]], color, k); } };
  const slab = (s1, s2, o1, o2, y1, y2, color) => { const [a, b, c, d] = [[s1, o1], [s2, o1], [s2, o2], [s1, o2]].map(p => side(...p)); if (!a || !b || !c || !d) return; for (const [p, q] of [[a, b], [b, c], [c, d], [d, a]]) K.quad([p[0], y1, p[1]], [q[0], y1, q[1]], [q[0], y2, q[1]], [p[0], y2, p[1]], color); K.quad([a[0], y2, a[1]], [b[0], y2, b[1]], [c[0], y2, c[1]], [d[0], y2, d[1]], color); };
  strip(inn, wide, H, H, 'path'); strip(inn, inn + .75, H + .03, H + .03, 'yellow'); strip(inn, inn, 0, H, 'concrete'); strip(wide, wide, 0, H, 'concrete');
  if (open) strip(inn - .4, wide + .6, 6.9, 7.5, 'white'), strip(inn - .4, inn - .4, 6.4, 6.9, 'steel'), strip(wide + .6, wide + .6, 6.9, 7.5, 'steel');
  else strip(wide, wide, H, H + 3.5, 'white', TILE), strip(wide - .06, wide - .06, H + 2.5, H + 3.1, 'blue');
  for (let s = -reach + 9, i = 0; s < reach - 8; s += 13, i++) { const p = side(s, 3.6), q = side(s, 4.9); if (!p || !q) continue; K.cyl(p[0], H, p[1], .32, open ? 5.8 : 3.4, open ? 'steel' : 'lime', 8); if (!open) K.cyl(p[0], H + 3.1, p[1], .34, .55, 'blue', 8, .75); if (i % 4 === 1) { const at = s + 6; slab(at - 1.5, at + 1.5, 5.5, 6.2, H + .62, H + .74, 'bronze'); slab(at - 1.5, at + 1.5, 6.2, 6.3, H + .74, H + 1.35, 'bronze'); for (const u of [-1.2, 1.1]) slab(at + u, at + u + .1, 5.6, 6.2, H, H + .62, 'dark'); } }
  for (const s of [-52, 0, 52]) { const p = side(s, open ? 5.8 : 6.7), q = side(s + 1, open ? 5.8 : 6.7); if (p && q) { const turn = Math.atan2(-(q[1] - p[1]), q[0] - p[0]) + Math.PI; spots.push({ x: p[0], z: p[1], y: H + (open ? 3 : 2.1), turn }); if (open) spots.push({ ...spots.at(-1), turn: turn + Math.PI }); } }

  // the ways up to the street: a doorway in the wall, or a small stair house where the platform is outdoors
  for (const s of STAIRS) { const [a, b, c, d, e, f] = [[-2.6, 5.7], [2.6, 5.7], [-2.6, wide], [2.6, wide], [-3, wide - .1], [3, wide - .1]].map(([u, o]) => side(s + u, o)); if (!a || !b) continue; const wall = (p, q, y1, y2, color, k) => K.quad([p[0], y1, p[1]], [q[0], y1, q[1]], [q[0], y2, q[1]], [p[0], y2, p[1]], color, k);
    const steps = (o, tall) => { const n = 11, p = side(s - 2.3, o), q = side(s + 2.3, o), l = side(s - 2.6, o), m = side(s + 2.6, o), y = i => H + tall * i / n; for (let i = 0; i < n; i++) { const g = Math.round(150 - i * 9), c = v => '#' + (v << 16 | v << 8 | v - 6).toString(16).padStart(6, '0'); wall(p, q, y(i), y(i + .62), c(g), PLAIN); wall(p, q, y(i + .62), y(i + 1), c(Math.round(g * 1.32))); } wall(l, p, H, H + tall, 'steel'); wall(q, m, H, H + tall, 'steel'); }; // a flight of steps, seen from the front
    if (open) steps(5.7, 3.7), wall(a, c, H, H + 4.4, 'steel'), wall(b, d, H, H + 4.4, 'steel'), wall(c, d, H, H + 4.4, 'steel'), wall(a, b, H + 3.7, H + 4.4, 'blue'), K.quad([a[0], H + 4.4, a[1]], [b[0], H + 4.4, b[1]], [d[0], H + 4.4, d[1]], [c[0], H + 4.4, c[1]], 'steel');
    else { wall(e, f, H, H + 3.5, 'steel'); steps(wide - .14, 3.1); }
  }
}
// Everything you only see from down on the platform: the rest of the wall, the ceiling and its lights, the rails and the tunnel
function room(K, side, open, off) {
  const H = 1.15, wide = 7, top = 7, step = 6, strip = (o1, o2, y1, y2, color, k = PLAIN, from = -90, to = 90) => { for (let s = from; s < to; s += step) { const e = Math.min(to, s + step), a = side(s, o1), b = side(e, o1), c = side(e, o2), d = side(s, o2); if (a && b) K.quad([a[0], y1, a[1]], [b[0], y1, b[1]], [c[0], y2, c[1]], [d[0], y2, d[1]], color, k); } };
  const track = (from, to) => { for (let c = -2.95; c > -off + .5 || c === -2.95; c -= 3.74) { for (let s = from; s < to; s += 1.8) { const a = side(s, c - 1.75), b = side(s + .6, c - 1.75), d = side(s + .6, c + 1.75), e = side(s, c + 1.75); if (a && b) K.quad([a[0], .1, a[1]], [b[0], .1, b[1]], [d[0], .1, d[1]], [e[0], .1, e[1]], 'dark'); } for (const r of [-1.06, 1.06]) strip(c + r - .09, c + r + .09, .24, .24, 'steel', PLAIN, from, to), strip(c + r - .09, c + r - .09, .08, .24, 'dark', PLAIN, from, to); } };
  track(-180, 180); strip(0, -off - 34, .02, .02, open ? 'concrete' : 'asphalt', PLAIN, -180, 180);
  if (open) { for (let s = -84; s < 84; s += 12) strip(3.1, 3.7, 6.8, 6.8, 'white', GLOW, s, s + 5); return; }
  strip(wide, wide, H + 3.5, top, 'white', TILE); strip(wide - .06, wide - .06, H + 4.6, H + 4.8, 'blue'); strip(wide, -off - 34, top, top, 'lime');
  for (let s = -81; s < 82; s += 13) { const p = side(s, 3.6); if (p) K.cyl(p[0], H + 3.3, p[1], .32, top - H - 3.3, 'lime', 8); }
  for (let s = -86; s < 84; s += 9) { strip(2, 2.35, top - .12, top - .12, 'white', GLOW, s, s + 6); strip(5.2, 5.5, top - .12, top - .12, 'white', GLOW, s, s + 6); }
  for (const u of [-1, 1]) { // past each end: a dark tunnel with a few lamps
    if (!side(u * 112, 0)) { const a = side(u * 90, -off - 34), b = side(u * 90, wide); if (a && b) K.quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], top, b[1]], [a[0], top, a[1]], 'concrete'); continue; } // the last stop: the track ends at a wall
    const from = u < 0 ? -186 : 90, to = u < 0 ? -90 : 186, a = side(u * 90, .5), b = side(u * 90, wide); if (a && b) K.quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], top, b[1]], [a[0], top, a[1]], 'concrete');
    strip(.5, .5, 0, top, 'roof', PLAIN, from, to); strip(.5, -off - 34, top, top, 'dark', PLAIN, from, to); for (let s = from + 6; s < to; s += 18) strip(.42, .42, 4.4, 4.7, 'white', GLOW, s, s + 1.2);
  }
}

/* ---------- everything together ---------- */
const STAIRS = [-26, 26]; // metres along a platform
export function createStations({ net, paths, fog, uniforms, C, scenes: { world, over } }) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uNight: { value: 0 }, uPane: { value: C('#ffcf87') }, uLive: { value: 0 } }, transparent: true, side: THREE.DoubleSide,
    vertexShader: 'attribute vec3 aC; attribute float aK; attribute float aZ; uniform float uEx; varying vec3 vC,vN,vP,vL; varying float vK,vD; void main(){ vC=aC; vK=aK; vP=position; vL=normal; vN=mat3(modelMatrix)*normal; vec4 p=modelViewMatrix*vec4(position+vec3(0.,aZ*uEx,0.),1.); vD=-p.z; gl_Position=projectionMatrix*p; }',
    fragmentShader: `uniform float uNight,uUnder,uLive; uniform vec3 uPane; varying vec3 vC,vN,vP,vL; varying float vK; ${fog}
      float rnd(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      float line(float x,float w){ float f=fwidth(x)+1e-4, d=abs(fract(x-.5)-.5); return 1.-smoothstep(w-f,w+f,d); }
      void main(){
        float k=floor(vK+.5); vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; vec3 c=vC; float self=0.; vec2 a=normalize(vL.xz+vec2(1e-5,0.)); float along=dot(vP.xz,vec2(a.y,-a.x)); // metres along the wall
        if(k==1.){ float bar=max(line(along/2.,.045),line(vP.y/2.2,.04)*step(abs(n.y),.8)); vec3 day=mix(vC,vec3(.93,.97,1.),.35*smoothstep(0.,18.,vP.y)); c=mix(mix(day,uPane,uNight*.8),vec3(.96),bar*(1.-uNight*.45)); self=uNight*.75; }
        else if(k==2.&&abs(n.y)<.5){ vec2 q=vec2(along,vP.y)/vec2(3.,3.4), f=fract(q), w=fwidth(q); float on=smoothstep(.22-w.x,.22+w.x,f.x)*smoothstep(.22-w.x,.22+w.x,1.-f.x)*smoothstep(.26-w.y,.26+w.y,f.y)*smoothstep(.2-w.y,.2+w.y,1.-f.y), lit=step(.4,rnd(floor(q)))*uNight; c=mix(c,mix(vec3(.36,.46,.56),uPane,lit),on*.92); self=on*lit; }
        else if(k==3.){ vec2 q=vec2(along,vP.y)/vec2(.9,.45); c*=1.-.10*max(line(q.x,.06),line(q.y,.08)); }
        else if(k==4.){ c=mix(c,vec3(1.,.93,.7),uNight); self=uNight; }
        float sun=max(0.,dot(n,normalize(vec3(-.5,1.,.6)))), up=n.y*.5+.5; vec3 shade=mix(vec3(.56+.10*up)+.42*sun,vec3(.30,.33,.46)+vec3(.10,.10,.13)*up+.16*sun,uNight); shade=mix(shade,vec3(.62,.62,.60)+.26*up+.12*sun,uLive);
        gl_FragColor=vec4(fog(mix(c*shade,c,self)),1.-.86*uUnder*step(-.5,uUnder));
      }`,
  });
  const deckMat = mat.clone(); deckMat.uniforms = { ...mat.uniforms, uUnder: { value: 0 }, uLive: { value: 0 } }; // platforms stay bright underground
  const mesh = (K, m, deep) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(K.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(K.nor, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(K.col, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K.kind, 1)); g.setAttribute('aZ', new THREE.Float32BufferAttribute(deep ? Array.from({ length: K.pos.length / 3 }, (_, i) => deep(K.pos[i * 3], K.pos[i * 3 + 2])) : new Float32Array(K.pos.length / 3), 1)); return new THREE.Mesh(g, m); };
  const board = (text, w, h, ink = '#fff', back = null, down = false) => { // lettering
    const c = document.createElement('canvas'); c.width = down ? 128 : 1024; c.height = Math.round(c.width * h / w); const g = c.getContext('2d'); if (back) { g.fillStyle = back; g.fillRect(0, 0, c.width, c.height); } g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (down) { const s = c.height / text.length; g.font = `700 ${s * .98}px Barlow Condensed, sans-serif`; [...text].forEach((t, i) => g.fillText(t, 64, s * (i + .55), 110)); } else { g.font = `700 ${c.height * .82}px "Barlow Condensed", sans-serif`; g.fillText(text, c.width / 2, c.height * .55, c.width * .95); }
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.colorSpace = THREE.NoColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false })); m.userData.canvas = c; return m;
  };
  const list = {}, order = Object.keys(LOOKS);
  function make(k) {
    const L = LOOKS[k], s = net.stations[k], a = L.turn * Math.PI / 180, K = kit(), g = new THREE.Group(), deck = new THREE.Group(); L.build(K); g.add(mesh(K, mat));
    for (const [text, x, y, z, w, h] of L.sign) { const m = board(text, w, h, ['NWK', 'HAR', 'JSQ', 'EXP', 'WTC', 'HOB'].includes(k) ? '#1c2748' : '#ffffff'); m.position.set(x, y, z + .3); g.add(m); }
    let clock = null; if (L.tower) for (let i = 0; i < 4; i++) { const t = i * Math.PI / 2, m = board(L.tower, 3, 26, '#fff4d6', null, true), f = board('', 7, 7, '#222', '#fffdf2'); m.position.set(56 + Math.sin(t) * 5.65, 20, 24 + Math.cos(t) * 5.65); m.rotation.y = t; f.geometry = new THREE.CircleGeometry(3.7, 36); f.position.set(56 + Math.sin(t) * 5.7, 40.2, 24 + Math.cos(t) * 5.7); f.rotation.y = t; if (clock) f.material = clock.material; else clock = f; g.add(m, f); }
    g.position.set(s.x + L.at[0], 0, -s.y - L.at[1]); g.rotation.y = a;
    // platforms, outside the outermost line each way
    const D = kit(), spots = [], bed = [], sides = []; for (const dir of [':NY', ':NJ']) {
      let best = null; for (const [n, p] of Object.entries(net.paths)) if (n.endsWith(dir) && !n.startsWith('JSQ_33_HOB') && p.seq.includes(k)) { const i = p.stops[p.seq.indexOf(k)]; if (!best || p.lane[i] > best.lane) best = { n, i, lane: p.lane[i] }; } if (!best) continue;
      const p = paths[best.n], s0 = p.s[best.i], end = p.s.at(-1), off = (best.lane + .56) * 3.4 * 1.1 + 2.95, last = s0 > end - 30, first = s0 < 30;
      for (let i = 0; i < p.x.length; i++) if (Math.abs(p.s[i] - s0) < 260) { for (let j = 0, n = i + 1 < p.x.length ? 8 : 1; j < n; j++) { const f = j / 8, e = Math.min(i + 1, p.x.length - 1), m = v => v[i] + (v[e] - v[i]) * f; bed.push([m(p.x) - s.x, -(m(p.y) - s.y), m(p.z)]); } }
      const place = (d, o) => { const at = s0 + d + (last ? -84 : first ? 84 : 0); const past = at < 0 ? at : at > end ? at - end : 0; if (Math.abs(past) > 14) return null; // a little further than the last bit of track
        let lo = 0, hi = p.s.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; p.s[m] <= at ? lo = m : hi = m; } const f = (at - past - p.s[lo]) / (p.s[hi] - p.s[lo] || 1), q = v => v[lo] + (v[hi] - v[lo]) * f, hx = q(p.hx), hy = q(p.hy); return [q(p.x) + hx * past + hy * (off + o) - s.x, -(q(p.y) + hy * past - hx * (off + o)) + s.y, q(p.z), hx, hy]; };
      platform(D, place, L.open, 90, spots); sides.push({ d: dir.slice(1), at: place, dir(d) { const q = place(d, 0); return [q[3], -q[4], q[4], q[3]]; }, lane: best.lane, shift: last ? -84 : first ? 84 : 0, off, open: L.open, wide: 7 }); // dir: which way is along the track, and which way is out from it
    }
    const depth = (x, z) => { let b = 1e9, v = s.z; for (const q of bed) { const d = (q[0] - x) ** 2 + (q[1] - z) ** 2; if (d < b) b = d, v = q[2]; } return v; };
    deck.add(mesh(D, deckMat, depth)); const plate = board(s.name, 11, 1.7, '#ffffff', '#14213f'); for (const q of spots) { const m = new THREE.Mesh(plate.geometry, plate.material); m.position.set(q.x, q.y, q.z); m.rotation.y = q.turn; m.userData = { y: q.y, z: depth(q.x, q.z) }; deck.add(m); }
    deck.position.set(s.x, 0, -s.y); for (const [o, n] of [[g, 6], [deck, 6.5]]) o.traverse(m => { if (m.isMesh) { m.renderOrder = n; m.frustumCulled = false; } }); g.children.slice(1).forEach(m => (m.renderOrder = 6.1)); deck.children.slice(1).forEach(m => (m.renderOrder = 6.6));
    world.add(g); over.add(deck); deck.visible = false; return (list[k] = { g, deck, clock, sides, depth, at: { x: s.x, z: -s.y }, open: L.open, x: s.x + L.at[0], y: s.y + L.at[1] });
  }
  return {
    // build one at a time, so that nothing stutters
    async build() { try { await document.fonts.load('700 40px "Barlow Condensed"'); } catch {} for (const k of order) { make(k); await new Promise(r => setTimeout(r, 0)); } },
    sides: k => list[k]?.sides || [], where: k => list[k]?.at, stairs: STAIRS,
    // what is only seen from the platform itself, built the first time someone goes down
    live(k) {
      for (const j in list) if (list[j].room) list[j].room.visible = j === k; deckMat.uniforms.uLive.value = k ? 1 : 0; const q = list[k]; if (!q || q.room) return;
      const K = kit(); for (const s of q.sides) room(K, s.at, s.open, s.off); q.room = mesh(K, deckMat, q.depth); q.room.frustumCulled = false; q.room.renderOrder = 6.4; q.deck.add(q.room);
    },
    ready: k => !!list[k], open: k => !!LOOKS[k]?.open, all: order,
    // where to look at a station from
    look(k, narrow) { const L = LOOKS[k], s = net.stations[k]; if (!L) return null; const [x, y] = L.aim || L.at; return { x: s.x + x, y: s.y + y, dist: L.from.dist * (narrow ? 1.35 : 1), pitch: L.from.pitch, h: L.from.h, yaw: L.turn * Math.PI / 180 + L.from.yaw }; },
    // buildings around the station in focus sink out of the way
    spot: k => { const q = list[k]; return q && [q.x, -q.y, LOOKS[k].from.dist * .4]; },
    frame({ dist, focus, night, under, deep }) {
      mat.uniforms.uNight.value = night; mat.depthWrite = under < .3; // once faded, the street hides nothing below it
      deckMat.uniforms.uNight.value = night;
      for (const k in list) { const q = list[k], near = k === focus && dist < 1500, home = near ? over : world; if (q.g.parent !== home) home.add(q.g); q.g.visible = dist < 9000 && (near || under < .6); q.deck.visible = dist < 1100 && (q.open || deep > .15); if (q.deck.visible) for (const m of q.deck.children) if (m.userData.y) m.position.y = m.userData.y + m.userData.z * deep; }
      const c = list.HOB?.clock, m = Math.floor(Date.now() / 60000); if (c && c.at !== m && list.HOB.g.visible) { // the tower's clock keeps New York time
        c.at = m; const v = c.userData.canvas, g = v.getContext('2d'), R = v.width / 2, [h, n] = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).format(m * 60000).split(':').map(Number);
        g.fillStyle = '#fffdf2'; g.fillRect(0, 0, 2 * R, 2 * R); g.strokeStyle = '#7fb09b'; g.lineWidth = R * .09; g.beginPath(); g.arc(R, R, R * .95, 0, 7); g.stroke(); g.lineCap = 'round'; g.strokeStyle = '#23262c';
        const hand = (t, a, b, w) => { g.lineWidth = R * w; g.beginPath(); g.moveTo(R + Math.sin(t) * R * a, R - Math.cos(t) * R * a); g.lineTo(R + Math.sin(t) * R * b, R - Math.cos(t) * R * b); g.stroke(); }; for (let i = 0; i < 12; i++) hand(i * Math.PI / 6, .76, .86, .05); hand((h % 12 + n / 60) * Math.PI / 6, 0, .5, .1); hand(n * Math.PI / 30, 0, .74, .06); c.material.map.needsUpdate = true;
      }
    },
  };
}
