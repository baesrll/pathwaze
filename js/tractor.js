// The work tractor that fetches a monorail when it breaks down: a red body that straddles the beam, a gray engine cover, and a railing around it.
// Drawn after a photo of a real one, without its lettering. Life size, in metres, with the top of the beam at zero; it is as long as LONG.
import * as THREE from '../vendor/three.module.min.js';
import { shaper, solidMaterial } from './parks.js';

export const LONG = 9.5;
export function createTractor({ fog, uniforms, C }) {
  const S = shaper(C, (a, b, h = 0) => [a, h, -b]), { quad, tri, block, lathe, ball } = S, P = (a, b, h) => [a, h, -b];
  const red = '#d3171d', deep = '#a81016', cream = '#d8d3c4', gray = '#b9bbb5', pale = '#cfd0ca', dark = '#23262a', iron = '#8b9095', steel = '#c3c7ca';
  const bar = (a, b, r = .035, color = steel) => { // a thin round-looking bar between two points
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d) || 1, u = Math.abs(d[2]) / L > .8 ? [1, 0, 0] : [0, 0, 1], x = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], n = x(d, u), N = Math.hypot(...n) || 1, m = n.map(v => v / N * r), o = x(d, m).map(v => v / L), at = (p, i) => { const c = [[1, 0], [0, 1], [-1, 0], [0, -1]][i % 4]; return P(...p.map((v, k) => v + m[k] * c[0] + o[k] * c[1])); };
    for (let i = 0; i < 4; i++) quad(at(a, i), at(b, i), at(b, i + 1), at(a, i + 1), color);
  };
  const TOP = .95, LOW = -1.12, WIDE = 1.45, NEAR = 1.02, FOLD = 2.75, END = [4.45, 4.7]; // END: how far the ends reach, at the top and lower down
  for (const g of [-1, 1]) { // the two sides that hang down beside the beam
    const f = (a, h, o = 0) => P(a, g * (WIDE + o), h), win = [-2.35, 2.45, -.66, .5];
    quad(f(-FOLD, win[3]), f(FOLD, win[3]), f(FOLD, TOP), f(-FOLD, TOP), red); quad(f(-FOLD, LOW), f(FOLD, LOW), f(FOLD, win[2]), f(-FOLD, win[2]), red); quad(f(-FOLD, win[2]), f(win[0], win[2]), f(win[0], win[3]), f(-FOLD, win[3]), red); quad(f(win[1], win[2]), f(FOLD, win[2]), f(FOLD, win[3]), f(win[1], win[3]), red);
    for (const [a, b, c, d] of [[win[0], win[2], win[1], win[2] + .07], [win[0], win[3] - .07, win[1], win[3]], [win[0], win[2], win[0] + .07, win[3]], [win[1] - .16, win[2], win[1], win[3]]]) quad(f(a, b, .012), f(c, b, .012), f(c, d, .012), f(a, d, .012), cream); // the edge of the opening
    { const y = g * .52; quad(P(win[0], y, win[2] - .1), P(win[1], y, win[2] - .1), P(win[1], y, TOP), P(win[0], y, TOP), dark); quad(f(win[0], win[2]), f(win[1], win[2]), P(win[1], y, win[2]), P(win[0], y, win[2]), '#3a3e43'); quad(f(win[0], win[3]), f(win[1], win[3]), P(win[1], y, win[3]), P(win[0], y, win[3]), '#17191c'); for (const a of [win[0], win[1]]) quad(f(a, win[2]), P(a, y, win[2]), P(a, y, win[3]), f(a, win[3]), '#2d3136'); }
    for (const a of [-1.55, 1.5]) { const w = (r, h0, h1, c) => { for (let i = 0; i < 12; i++) { const p = (k, y) => P(a + Math.cos(k / 12 * 6.283) * r, g * y, -.12 + Math.sin(k / 12 * 6.283) * r); quad(p(i, h0), p(i + 1, h0), p(i + 1, h1), p(i, h1), c); tri(p(i, h1), p(i + 1, h1), P(a, g * h1, -.12), c); } }; w(.46, .6, .92, '#15171a'); w(.26, .92, 1, '#8d9296'); w(.09, 1, 1.12, '#5d6368'); bar([a - .4, g * 1.02, -.42], [a + .45, g * 1.02, .3], .05, '#a9adb0'); } // wheels and rods inside
    block(-.35, g * 1.0, 1, 0, .8, .6, .02, .42, iron); block(.55, g * .9, 1, 0, .6, .5, -.6, -.2, '#596067');
    bar([.42, g * 1.5, -.62], [.42, g * 1.5, .5]); bar([.98, g * 1.5, -.62], [.98, g * 1.5, .5]); for (let i = 0; i < 4; i++) bar([.42, g * 1.5, -.5 + i * .28], [.98, g * 1.5, -.5 + i * .28], .028); // the ladder
    { const q = [[-1.05, -.66], [-.85, -.42], [-.4, -.36], [1.3, -.42], [1.75, -.5], [1.95, -.66]]; for (let i = 1; i < q.length; i++) bar([q[i - 1][0], g * 1.52, q[i - 1][1]], [q[i][0], g * 1.52, q[i][1]], .035); }
    for (const e of [-1, 1]) { // the ends, turned in, with their lower corners cut off
      const a = (x, y, h) => P(e * x, g * y, h), mid = -.5; quad(a(FOLD, WIDE, mid), a(END[1], NEAR, mid), a(END[0], NEAR, TOP), a(FOLD, WIDE, TOP), red); quad(a(FOLD, WIDE, LOW), a(4.15, 1.12, LOW), a(END[1], NEAR, mid), a(FOLD, WIDE, mid), red); quad(a(4.15, 1.12, LOW), a(4.15, .5, LOW), a(END[1], .5, mid), a(END[1], NEAR, mid), deep);
      quad(a(END[1], NEAR, mid), a(END[1], .5, mid), a(4.55, .5, .12), a(4.55, NEAR, .12), red); quad(a(4.15, .5, LOW), a(FOLD, .5, LOW), a(FOLD, .5, TOP), a(4.45, .5, TOP), '#2d3136'); bar([e * 2.76, g * 1.46, LOW], [e * 2.76, g * 1.46, TOP], .012, deep);
      ball(e * 4.62, g * .82, .5, .1, '#fff3cf', 8); // headlights
    }
    quad(f(-FOLD, LOW), f(FOLD, LOW), P(FOLD, g * .5, LOW), P(-FOLD, g * .5, LOW), deep);
    for (const a of [-1.9, 3.05]) lathe(a, g * .78, [[.38, -1.36], [.44, -1.3], [.44, -1.12], [.38, -1.06]], 12, '#17191b'); // the wheels that press against the beam
    // the railing, sloping down at both ends
    const y = g * 1.32, top = 2.12, half = 1.55; bar([-3.35, y, top], [3.3, y, top], .042); bar([-3.35, y, top], [-4.42, g * .96, TOP + .25], .042); bar([3.3, y, top], [4.42, g * .96, TOP + .1], .042); bar([-4.42, g * .96, TOP + .25], [-4.42, g * .96, TOP], .042); bar([-3.35, y, half], [-1.1, y, half], .024); bar([1.4, y, half], [3.7, y, half], .024);
    for (const a of [-3.35, -2.2, -1.1, .1, 1.4, 2.4, 3.3]) bar([a, y, TOP], [a, y, top], .034); for (let i = 0; i < 8; i++) { const h = k => 1.62 - .17 * Math.sin(k / 8 * Math.PI); bar([-1.1 + i * .3125, y, h(i)], [-1.1 + (i + 1) * .3125, y, h(i + 1)], .014, '#6d7276'); } // a chain across the way in
  }
  for (const e of [-1, 1]) { const a = (x, y, h) => P(e * x, y, h); quad(a(4.55, -NEAR, .12), a(4.55, NEAR, .12), a(END[0], NEAR, TOP), a(END[0], -NEAR, TOP), red); bar([e * 4.5, 0, .3], [e * 5.15, 0, .3], .07, '#4b5055'); block(e * 5.15, 0, 1, 0, .16, .5, .16, .46, '#33373b'); } // the bar that hooks onto a train
  quad(P(-FOLD, -WIDE, TOP), P(FOLD, -WIDE, TOP), P(FOLD, WIDE, TOP), P(-FOLD, WIDE, TOP), '#9a9e9f'); for (const e of [-1, 1]) quad(P(e * FOLD, -WIDE, TOP), P(e * END[0], -NEAR, TOP), P(e * END[0], NEAR, TOP), P(e * FOLD, WIDE, TOP), '#9a9e9f');
  { // the engine cover: sides leaning in, ends sloping, with vents, a pipe and boxes on top
    const A = [[-2.95, 1.02], [-2.95, 1.02]], lo = [-2.95, 3.35, 1.02, TOP], hi = [-2.3, 2.75, .8, 1.92], p = (q, i) => P(q[i === 0 || i === 3 ? 0 : 1], (i < 2 ? -1 : 1) * q[2], q[3]);
    for (let i = 0; i < 4; i++) quad(p(lo, i), p(lo, (i + 1) % 4), p(hi, (i + 1) % 4), p(hi, i), i % 2 ? pale : gray); quad(p(hi, 0), p(hi, 1), p(hi, 2), p(hi, 3), pale);
    const on = (g, a, h, o = .015) => P(a, g * (1.02 - .22 * (h - TOP) / .97 + o), h); for (const g of [-1, 1]) {
      const panel = (a0, a1, h0, h1, c, o) => quad(on(g, a0, h0, o), on(g, a1, h0, o), on(g, a1, h1, o), on(g, a0, h1, o), c);
      for (const a of [-.75, 1.7]) { panel(a, a + .62, 1.12, 1.78, '#2c3034'); for (let i = 0; i < 6; i++) panel(a + .03, a + .59, 1.15 + i * .105, 1.18 + i * .105, '#7e8488', .03); } panel(-1.95, -1.05, 1.1, 1.52, '#dadbd6'); panel(-2.2, -1.6, 1.68, 1.8, '#c9302c', .02); panel(.15, 1.45, 1.1, 1.72, '#c6c8c3'); panel(2.55, 2.85, 1.1, 1.6, '#c6c8c3'); for (const a of [-1.0, .05, 1.55, 2.45]) panel(a, a + .025, 1, 1.86, '#83888b', .02);
    }
    for (let i = 0; i < 8; i++) { const q = (k, a) => P(a, .2 + Math.cos(k / 8 * 6.283) * .17, 2.06 + Math.sin(k / 8 * 6.283) * .17); quad(q(i, -1.5), q(i, .4), q(i + 1, .4), q(i + 1, -1.5), '#a7abab'); for (const a of [-1.5, .4]) tri(q(i, a), q(i + 1, a), P(a, .2, 2.06), '#8d9192'); }
    block(1.9, -.1, 1, 0, 1.1, .9, 1.92, 2.12, '#d5d6d1'); block(-1.95, -.2, 1, 0, .5, .6, 1.92, 2.1, '#c9cbc6'); lathe(-1.1, -.45, [[.07, 1.9], [.07, 2.42], [.11, 2.44], [.11, 2.52]], 8, dark); lathe(.95, .62, [[.1, 1.92], [.1, 2.3], [.04, 2.38], [.04, 2.46]], 8, '#c8161c'); lathe(1.15, .3, [[.09, 1.9], [.09, 2.12]], 8, dark);
    lathe(2.6, 0, [[.09, 1.92], [.09, 1.98]], 8, dark); lathe(2.6, 0, [[.1, 1.98], [.1, 2.12], [.05, 2.2]], 8, '#ff9d1c', .9); // an amber light
  }
  { // the person driving it, at the front
    const x = -3.85; lathe(x, .25, [[.17, .3], [.19, .95], [.2, 1.2]], 8, '#2b3a55'); lathe(x, .25, [[.2, 1.15], [.24, 1.5], [.22, 1.68], [.08, 1.74]], 9, '#a9c4dd'); for (const g of [-1, 1]) { bar([x, .25 + g * .25, 1.6], [x - .12, .25 + g * .3, 1.32], .055, '#a9c4dd'); bar([x - .12, .25 + g * .3, 1.32], [x - .42, .25 + g * .2, 1.3], .042, '#c08d6d'); } lathe(x, .25, [[.06, 1.7], [.06, 1.8]], 7, '#c08d6d'); ball(x, .25, 1.92, .125, '#c08d6d', 10, 1.15); ball(x + .02, .25, 1.96, .13, '#2b221d', 10, .95); ball(x - .035, .25, 1.905, .115, '#c08d6d', 10, 1.05);
  }
  const g = new THREE.BufferGeometry(); for (const [n, a, s] of [['position', S.pos, 3], ['normal', S.nor, 3], ['aC', S.col, 3], ['aL', S.lit, 1]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
  const mat = solidMaterial({ uniforms, fog }, '.5+.4*s'); mat.vertexShader = mat.vertexShader.replace('vN=normal', 'vN=mat3(modelMatrix)*normal'); const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.visible = false; return mesh;
}
