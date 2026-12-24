// The monorail's world in 3D: the beams on their columns, the six stations, and the hotel the trains run through. It also has the shop where they are kept. The parks' landmarks are in parks.js, the hotels in hotels.js.
// Drawn from map data and public descriptions, with no Disney artwork, characters or logos.
import * as THREE from '../vendor/three.module.min.js';
import { solidMaterial } from './parks.js';
import { PLACE } from './monorail.js';
import { mkStation } from './mkstation.js';

export const SHOP = { x: 257.6, y0: 2210, y1: 2281, wide: 64, beams: [228, 232, 237, 242, 247, 252, 263, 268, 273, 278, 283] }; // where the monorails are kept, in metres from the resort's middle, and the beams inside

const NEAR = 6000; // metres away from which it is drawn
const TOPS = ['#e8edf2', '#7a5638', '#b8433a', null, null, '#c9d2da']; // station roofs, in the order of the stations
const TILT = [[1.9, '#f7f6f1'], [4.6, '#c9a878'], [3.4, '#fbfaf5', 1], null, null, [1.5, '#eef1f3']]; // how high each station's roof rises, the colour of its edges, and whether it has a little tower
const BEAM = 1.5; // how tall the beam is

export function createResort({ stations, draw, spurs, info, shapes }, { fog, uniforms, C, undelta }) {
  let pos = [], nor = [], col = [], lit = []; const O = { x: stations.w0.x, y: stations.w0.y }; // everything is placed from the main station
  const tint = {}, rgb = h => tint[h] ||= C(h);
  const tri = (a, b, c, color, glow = 0) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], L = Math.hypot(...n) || 1, k = rgb(color); for (const p of [a, b, c]) { pos.push(...p); nor.push(n[0] / L, n[1] / L, n[2] / L); col.push(k.r, k.g, k.b); lit.push(glow); } };
  const quad = (a, b, c, d, color, glow) => { tri(a, b, c, color, glow); tri(a, c, d, color, glow); };
  const at = (x, y, h = 0) => [x - O.x, h, -(y - O.y)]; // from map metres
  // a turned shape: [radius, height] pairs from the bottom up, n sides
  const lathe = (x, y, rings, n, color, glow = 0, every) => { for (let r = 1; r < rings.length; r++) for (let i = 0; i < n; i++) { const p = (k, j) => { const a = (k + .5) / n * Math.PI * 2; return at(x + Math.cos(a) * rings[j][0], y + Math.sin(a) * rings[j][0], rings[j][1]); }; quad(p(i, r - 1), p(i + 1, r - 1), p(i + 1, r), p(i, r), every ? every(i, r) : color, glow); } };
  // a box that can be turned and can narrow toward the top; hx, hy: the way its length runs
  const block = (x, y, hx, hy, long, wide, y0, y1, color, k = 1, glow = 0) => { const p = (s, o, h, f) => at(x + (hx * s * long + hy * o * wide) / 2 * f, y + (hy * s * long - hx * o * wide) / 2 * f, h), q = [[-1, 1], [1, 1], [1, -1], [-1, -1]]; for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4]; quad(p(...a, y0, 1), p(...b, y0, 1), p(...b, y1, k), p(...a, y1, k), color, glow); } quad(...q.map(a => p(...a, y1, k)), color, glow); };

  /* the beams */
  const track = p => { const q = undelta(p.p, .1), s = [0]; for (let i = 1; i < q.length; i++) s[i] = s[i - 1] + q[i].distanceTo(q[i - 1]); return { q, s, e: p.e.map(v => v / 10), way: i => { const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)], L = a.distanceTo(b) || 1; return [(b.x - a.x) / L, (b.y - a.y) / L]; } }; };
  const lines = Object.fromEntries(draw.map(d => [d.l, track(d)])), all = [...Object.values(lines), ...spurs.map(track)];
  for (const t of all) {
    const side = (i, o, h) => { const [hx, hy] = t.way(i); return at(t.q[i].x + hy * o, t.q[i].y - hx * o, h); }, w = .45; let due = 12;
    for (let i = 1; i < t.q.length; i++) {
      const a = i - 1, y = t.e[a], z = t.e[i]; quad(side(a, -w, y), side(a, w, y), side(i, w, z), side(i, -w, z), '#d9d6cd'); quad(side(a, w, y), side(a, w, y - BEAM), side(i, w, z - BEAM), side(i, w, z), '#c4c0b5'); quad(side(a, -w, y - BEAM), side(a, -w, y), side(i, -w, z), side(i, -w, z - BEAM), '#c4c0b5'); quad(side(a, w, y - BEAM), side(a, -w, y - BEAM), side(i, -w, z - BEAM), side(i, w, z - BEAM), '#8f8b82');
      if (t.s[i] > due) { due += 29; const [hx, hy] = t.way(i), p = t.q[i]; block(p.x, p.y, hx, hy, 1.15, 1.7, 0, z - BEAM - .7, '#bdb9ae', .78); block(p.x, p.y, hx, hy, 1.3, 2.1, z - BEAM - .7, z - BEAM, '#cbc7bc'); }
    }
  }
  const gap = (x, y, not) => Math.min(...all.filter(t => t !== not).map(t => Math.min(...t.q.map(p => Math.hypot(p.x - x, p.y - y)))));

  /* the stations: a platform beside each beam, with a roof over it */
  const cover = [[], [], [], []], stops = {}; for (const p of Object.values(info)) { const t = track(shapes[p.shape]); p.seq.forEach((k, i) => { if (stations[k].shop) return; if (i || p.path === 'WX:NY' || p.path === 'WE:NY') { let j = t.s.findIndex(v => v >= p.at[i]); if (j < 0) j = t.q.length - 1; (stops[k + p.line] ||= { k, line: p.line, x: t.q[j].x, y: t.q[j].y, way: t.way(j), e: t.e[j] }); } }); }
  for (const S of Object.values(stops)) {
    if (S.k === 'w3') continue; // the Magic Kingdom's has a file of its own
    const { x, y, way: [hx, hy], e, k, line } = S, t = lines[line], roof = TOPS[+k.slice(1)], mid = t.q.reduce((b, p, i) => Math.hypot(p.x - x, p.y - y) < Math.hypot(t.q[b].x - x, t.q[b].y - y) ? i : b, 0);
    const room = o => Math.min(...[-24, 0, 24].map(s => gap(x + hx * s + hy * o, y + hy * s - hx * o, t))), o = [5, -5].sort((a, b) => room(b) - room(a))[0], g = Math.sign(o), wide = Math.min(4.8, room(o) - 1); if (wide < 2) continue;
    const p = (i, out, h) => { const j = (mid + i + t.q.length - 1) % (t.q.length - 1), [ax, ay] = t.way(j); return at(t.q[j].x + ay * out * g, t.q[j].y - ax * out * g, h); }, top = e - .1, n = 5;
    for (let i = -n; i < n; i++) { const F = (a, b, h, c, l) => g > 0 ? quad(p(i, a, h), p(i, b, h), p(i + 1, b, h), p(i + 1, a, h), c, l) : quad(p(i, b, h), p(i, a, h), p(i + 1, a, h), p(i + 1, b, h), c, l), W = (a, h, u, c, l = 0) => quad(p(i, a, h), p(i + 1, a, h), p(i + 1, a, u), p(i, a, u), c, l);
      F(1.95, 1.95 + wide, top, '#cdbfa6'); F(1.95, 2.45, top + .03, '#efe9dc'); W(1.95, top - .7, top, '#a99d88'); W(1.95 + wide, top - .7, top, '#a99d88'); W(1.95 + wide, top, top + 1.1, '#8d99a5');
      if (roof) { const kept = [pos, nor, col, lit]; [pos, nor, col, lit] = cover; const [rise, wall] = TILT[+k.slice(1)], A = -2.3, Z = 2.5 + wide, M = (A + Z) / 2, low = top + 4.4, high = low + rise; // a roof over the train and its platform, ending in a gable
        const slope = (a, h, b, u) => quad(p(i, a, h), p(i + 1, a, h), p(i + 1, b, u), p(i, b, u), roof); slope(A, low, M, high); slope(Z, low, M, high); W(A, low - .5, low, wall); W(Z, low - .5, low, wall); F(3, 1.2 + wide, low - .15, '#fff1cf', 1); for (const j of i === -n ? [i] : i === n - 1 ? [i + 1] : []) { tri(p(j, A, low), p(j, Z, low), p(j, M, high - .1), wall); quad(p(j, A, low - .5), p(j, Z, low - .5), p(j, Z, low), p(j, A, low), wall); }
        if (i === 0 && TILT[+k.slice(1)][2]) { const c = p(0, M, 0), X = c[0] + O.x, Y = O.y - c[2]; block(X, Y, hx, hy, 3.4, 3.4, high - 1.6, high + 2.4, wall); block(X, Y, hx, hy, 4.2, 4.2, high + 2.4, high + 2.8, '#ffffff'); lathe(X, Y, [[2.7, high + 2.8], [1.3, high + 5], [.1, high + 7.6]], 8, roof); lathe(X, Y, [[.12, high + 7.4], [.05, high + 9]], 4, '#e2c23f'); }
        [pos, nor, col, lit] = kept; }
      if (i % 2) { const q = p(i, 1.4 + wide, 0), b = p(i, 1.4 + wide, 0); block(q[0] + O.x, -b[2] + O.y, hx, hy, .4, .4, 0, roof ? top + 4.4 : top, '#d8dce0'); } }
  }

  const crowd = [[], [], [], []], into = b => f => { const kept = [pos, nor, col, lit]; [pos, nor, col, lit] = b; f(); [pos, nor, col, lit] = kept; };
  mkStation({ quad, tri, block, lathe, at }, { ...stations.w3, way: stops.w3WDW_X.way, beams: [lines.WDW_R.q, lines.WDW_X.q], roofed: into(cover), folk: into(crowd) });

  /* the hotel the trains run through: two leaning walls, open at the ends */
  { const S = stops.w4WDW_R, X = lines.WDW_X.q.reduce((b, p) => Math.hypot(p.x - S.x, p.y - S.y) < Math.hypot(b.x - S.x, b.y - S.y) ? p : b), [hx, hy] = S.way, cx = (S.x + X.x) / 2, cy = (S.y + X.y) / 2, LONG = 74, FLOORS = 13, UP = 3.7, half = h => 30 - 15.5 * h / (FLOORS * UP), P = (s, o, h) => at(cx + hx * s + hy * o, cy + hy * s - hx * o, h), top = FLOORS * UP;
    for (const g of [-1, 1]) for (let f = 0; f < FLOORS; f++) { const y0 = f * UP, y1 = y0 + 1.25, y2 = y0 + UP, F = (h, u, c, l) => { const N = 14; for (let i = 0; i < N; i++) { const a = -LONG + i * 2 * LONG / N, b = a + 2 * LONG / N - (l === undefined ? 0 : .8), q = [P(a, g * half(h), h), P(b, g * half(h), h), P(b, g * half(u), u), P(a, g * half(u), u)]; quad(...(g > 0 ? q : q.reverse()), c, l === undefined ? 0 : (i * 7 + f * 5 + (g > 0 ? 3 : 0)) % 5 < 3 ? .85 : 0); } }; F(y0, y1, '#f1ede4'); F(y1, y2, '#6f7f8d', 1); }
    quad(P(-LONG, half(top), top), P(LONG, half(top), top), P(LONG, -half(top), top), P(-LONG, -half(top), top), '#dcd7cc'); quad(P(-LONG, half(0) - 8, 5.6), P(LONG, half(0) - 8, 5.6), P(LONG, 8 - half(0), 5.6), P(-LONG, 8 - half(0), 5.6), '#b79f80'); // the roof, and the hall floor below the beams
    for (const s of [-LONG, LONG]) { for (const g of [-1, 1]) quad(P(s, g * half(0), 0), P(s, g * (half(0) - 5), 0), P(s, g * (half(top) - 3), top), P(s, g * half(top), top), '#e6e1d6'); const N = 7, y0 = 27; for (let i = 0; i < N; i++) for (let j = 0; j < 4; j++) { const h = y0 + j * (top - 3 - y0) / 4, u = h + (top - 3 - y0) / 4 - .5, X = (v, f) => (half(v) - 4) * (-1 + 2 * f); quad(P(s, X(h, i / N), h), P(s, X(h, (i + .93) / N), h), P(s, X(u, (i + .93) / N), u), P(s, X(u, i / N), u), '#7f93a5', (i + j) % 3 ? .8 : 0); } quad(P(s, half(0) - 5, y0 - 1.6), P(s, 5 - half(0), y0 - 1.6), P(s, 5 - half(y0), y0), P(s, half(y0) - 5, y0), '#e6e1d6'); }
    for (let i = -6; i <= 6; i++) for (const g of [-1, 1]) block(cx + hx * i * 11 + hy * g * 19, cy + hy * i * 11 - hx * g * 19, hx, hy, 1.2, 1.2, 5.6, 7.4, '#5f7f52'); // planters
  }

  /* the monorail shop: beams upstairs, steam trains downstairs. The outline and the eleven beams are the map's; walls and doors are made up */
  const shed = [[], [], [], []]; {
    const X0 = PLACE.x + SHOP.x - SHOP.wide / 2, Y0 = PLACE.y + SHOP.y0, Y1 = PLACE.y + SHOP.y1, X1 = X0 + SHOP.wide, X = (X0 + X1) / 2, Y = (Y0 + Y1) / 2, LONG = Y1 - Y0, W = SHOP.wide, tan = '#d9d2c2', dark = '#6f7a80', deck = 4.6, top = 13.2;
    block(X, Y, 0, 1, LONG, W, deck - .5, deck, '#b9b3a6'); block(X, Y1 - .4, 1, 0, W, .8, 0, top, tan); for (const x of [X0 + .3, X1 - .3]) { block(x, Y, 0, 1, LONG, .6, 0, deck, tan); block(x, Y, 0, 1, LONG, .6, deck, deck + 1.2, tan); }
    for (let i = 0; i <= 12; i++) block(X0 + W * i / 12, Y0 + .4, 1, 0, .8, .8, 0, deck, tan); for (let i = 1; i < 12; i++) for (let j = 1; j < 5; j++) block(X0 + W * i / 12, Y0 + LONG * j / 5, 1, 0, .5, .5, 0, deck, '#a8a295');
    for (let i = 0; i < 4; i++) { const x = X0 + W * (i * 2 + 1.5) / 12, y = Y0 - 1 + i % 2 * 3, c = ['#a5382f', '#2f6b4a', '#a5382f', '#3a5f8f'][i]; for (const g of [-.5, .5]) block(x + g, Y0 + 14, 0, 1, 50, .12, 0, .16, '#8a8f94'); block(x, y + 4.6, 0, 1, 8, 1.7, .7, 1.2, '#24272b'); for (let k = 0; k < 3; k++) for (const g of [-.75, .75]) lathe(x + g, y + 2.6 + k * 1.7, [[.6, .2], [.6, 1.3]], 8, c); block(x, y + 3.2, 0, 1, 5.4, 1.4, 1.2, 2.6, '#24272b', .96); block(x, y + 7.2, 0, 1, 2.6, 2.1, 1.2, 3.5, c); block(x, y + 7.2, 0, 1, 3.2, 2.5, 3.5, 3.8, '#24272b'); lathe(x, y + 1.2, [[.28, 2.5], [.55, 3.9]], 8, '#24272b'); lathe(x, y + 3.2, [[.42, 2.5], [.1, 3.3]], 8, '#d6ab4a'); block(x, y + 11, 0, 1, 3.6, 1.8, .7, 2.4, c); } // the four steam engines, each with its tender
    const kept = [pos, nor, col, lit]; [pos, nor, col, lit] = shed; for (const x of [X0 + .3, X1 - .3]) { block(x, Y, 0, 1, LONG, .6, deck + 3.6, top, tan); for (let j = 0; j < 9; j++) block(x, Y0 + LONG * (j + .5) / 9, 0, 1, LONG / 9 - 1, .3, deck + 1.2, deck + 3.6, '#8fa5b3', 1, .7); } block(X, Y, 0, 1, LONG + 1, W + 1, top, top + .7, dark); for (let j = 0; j < 5; j++) block(X, Y0 + LONG * (j + .5) / 5, 1, 0, W - 8, 3, top + .7, top + 1.9, '#b9c7cf', .8, .6); block(X, Y0 + .3, 1, 0, W, .6, top - 1.7, top, tan); [pos, nor, col, lit] = kept;
  }

  const solid = (pos, nor, col, lit) => { const g = new THREE.BufferGeometry(); for (const [n, a, s] of [['position', pos, 3], ['normal', nor, 3], ['aC', col, 3], ['aL', lit, 1]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); return g; };
  const mat = solidMaterial({ uniforms, fog });
  const glass = mat.clone(); for (const k in uniforms) glass.uniforms[k] = uniforms[k]; glass.transparent = true; // station roofs turn to glass while a train is followed, or they would hide it
  const mesh = new THREE.Group(), folk = new THREE.Mesh(solid(...crowd), mat), roofs = new THREE.Mesh(solid(...cover), glass), lid = mat.clone(), lids = new THREE.Mesh(solid(...shed), lid); for (const k in uniforms) lid.uniforms[k] = uniforms[k]; lid.transparent = true; mesh.add(new THREE.Mesh(solid(pos, nor, col, lit), mat), folk, roofs, lids); roofs.renderOrder = lids.renderOrder = 9; for (const m of mesh.children) m.frustumCulled = false; mesh.position.set(O.x, 0, -O.y); mesh.visible = false;
  return { mesh, frame({ dist, night, riding, peek, open }) { mesh.visible = dist < NEAR; folk.visible = open && dist < 900; mat.uniforms.uNight.value = glass.uniforms.uNight.value = lid.uniforms.uNight.value = night; lid.uniforms.uA.value += ((peek ? .1 : 1) - lid.uniforms.uA.value) * .08; lid.depthWrite = !peek; // the shop's roof fades while you look inside
     glass.uniforms.uA.value = riding ? .28 : 1; glass.depthWrite = !riding; } };
}
