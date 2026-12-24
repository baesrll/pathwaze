// The Skyliner in 3D: its cables, towers and stations where the map has them, and the cabins that hang below. Heights, station walls and roofs are
// simplified, from public descriptions. The cabins follow a photo of a real one, with pictures of our own (cabinart.js): no Disney artwork, characters or logos.
import * as THREE from '../vendor/three.module.min.js';
import { shaper, solidMaterial } from './parks.js';
import { GLOSS } from './cars.js';
import { cabinArt } from './cabinart.js';
import { COLORS } from './skyliner.js';

const NEAR = 6000, MAX = 400; // metres away from which it is drawn, and the most cabins at once
const HANG = 4.7, TALL = 2.25, LONG = 2.15, WIDE = 2; // a cabin: how far its floor is below the cable, and its size
// Each station's look, in the order of the stations, then the place where the EPCOT line bends: walls, edges, roof, how steep, and what its floor stands on
const LOOKS = [
  { wall: '#f2e2c4', trim: '#e2774b', roof: '#3f929b', pitch: .46 }, { wall: '#ecd9b6', trim: '#b9392c', roof: '#66727e', pitch: .34 }, { wall: '#fbf7ee', trim: '#f2b233', roof: '#3f7cc6', pitch: .5 },
  { wall: '#f0e4cc', trim: '#a87f45', roof: '#b0654a', pitch: .62 }, { wall: '#e6eee8', trim: '#2f7566', roof: '#6fae9f', pitch: .7 }, { wall: '#dfe3e6', trim: '#7d8890', roof: '#aeb8bf', pitch: .4, up: 3.2 },
];

// A cabin, hanging from the cable at 0 and facing +x: four rounded corner posts with panels set in between them. Fine is for close by, the other for all the rest
const PAINT = 0, DARK = 1, METAL = 2, RIBS = 3, ART = 4; // what a part is made of
const GIRTH = [[0, .64], [.05, .72], [.13, .81], [.22, .885], [.34, .965], [.45, 1], [.58, .99], [.72, .95], [.85, .885], [.93, .83], [1, .745]]; // how wide it is at each height
const girth = h => { let i = 1; while (i < GIRTH.length - 1 && GIRTH[i][0] < h) i++; const [a, k] = GIRTH[i - 1], [b, l] = GIRTH[i]; return k + (l - k) * (h - a) / (b - a); };
function cabinShape(fine) {
  const pos = [], nor = [], stuff = [], ix = [], X = LONG / 2, Z = WIDE / 2, R = .2, floor = -HANG, top = floor + TALL;
  const vert = (p, n, k, u = .5, v = .5) => { const L = Math.hypot(...n) || 1; pos.push(...p); nor.push(n[0] / L, n[1] / L, n[2] / L); stuff.push(k, u, v); return pos.length / 3 - 1; };
  const sheet = (rows, cols, at) => { const o = pos.length / 3; for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) vert(...at(j, i)); for (let j = 1; j < rows; j++) for (let i = 1; i < cols; i++) { const c = o + j * cols + i, d = c - cols; ix.push(d - 1, d, c, d - 1, c, c - 1); } };
  const flat = (l, k, uv) => { const [a, b, c] = l, u = b.map((q, i) => q - a[i]), w = c.map((q, i) => q - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], o = l.map((p, i) => vert(p, n, k, ...(uv?.[i] || []))); for (let i = 2; i < o.length; i++) ix.push(o[0], o[i - 1], o[i]); };
  const box = (x0, x1, y0, y1, z0, z1, k) => { const p = (x, y, z) => [x ? x1 : x0, y ? y1 : y0, z ? z1 : z0]; for (const q of [[p(1, 0, 1), p(1, 0, 0), p(1, 1, 0), p(1, 1, 1)], [p(0, 0, 0), p(0, 0, 1), p(0, 1, 1), p(0, 1, 0)], [p(0, 1, 0), p(0, 1, 1), p(1, 1, 1), p(1, 1, 0)], [p(0, 0, 1), p(0, 0, 0), p(1, 0, 0), p(1, 0, 1)], [p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)], [p(1, 0, 0), p(0, 0, 0), p(0, 1, 0), p(1, 1, 0)]]) flat(q, k); };
  const tube = (l, r, k, N = fine ? 8 : 4) => sheet(l.length, N + 1, (j, i) => { // a round bar along some points
    const a = l[Math.max(0, j - 1)], b = l[Math.min(l.length - 1, j + 1)], d = b.map((q, m) => q - a[m]), L = Math.hypot(...d), t = d.map(q => q / L), s = Math.abs(t[0]) > .8 ? [0, 0, 1] : [1, 0, 0], u = [t[1] * s[2] - t[2] * s[1], t[2] * s[0] - t[0] * s[2], t[0] * s[1] - t[1] * s[0]], U = Math.hypot(...u), e = u.map(q => q / U), f = [t[1] * e[2] - t[2] * e[1], t[2] * e[0] - t[0] * e[2], t[0] * e[1] - t[1] * e[0]], g = i / N * Math.PI * 2, n = e.map((q, m) => q * Math.cos(g) + f[m] * Math.sin(g)), w = Array.isArray(r) ? r[j] : r; return [l[j].map((q, m) => q + n[m] * w), n, k]; });
  const slope = h => (girth(Math.min(1, h + .02)) - girth(Math.max(0, h - .02))) / (Math.min(1, h + .02) - Math.max(0, h - .02)) / TALL, rows = l => (fine ? l : [l[0], l.at(-1)]);
  const corner = (q, h, a, out) => { const k = girth(h), sx = q === 0 || q === 3 ? 1 : -1, sz = q < 2 ? 1 : -1, c = Math.cos(a), s = Math.sin(a), r = R * k; return [[sx * (X * k - r + c * (r + out)), floor + h * TALL, sz * (Z * k - r + s * (r + out))], [sx * c, -slope(h) * X, sz * s]]; };
  const LEV = fine ? [0, .03, .08, .13, .22, .32, .42, .52, .62, .72, .85, .93, 1] : [0, .13, .32, .45, .72, 1], ARC = fine ? 5 : 2;
  for (let q = 0; q < 4; q++) { // the posts, with an edge down to the panels on either side, and a black bumper around each
    sheet(LEV.length, ARC + 3, (j, i) => { const edge = i === 0 || i === ARC + 2, a = Math.max(0, Math.min(1, (i - 1) / ARC)) * Math.PI / 2, [p, n] = corner(q, LEV[j], a, edge ? -.05 : .012); return [p, n, PAINT]; });
    const B = fine ? [[.27, 0], [.3, .05], [.4, .065], [.5, .065], [.57, .05], [.6, 0]] : [[.27, .03], [.32, .06], [.45, .07], [.58, .06], [.61, .03]]; sheet(B.length, ARC + 1, (j, i) => { const [p, n] = corner(q, B[j][0], (i / ARC * 1.16 - .08) * Math.PI / 2, i % ARC ? B[j][1] : B[j][1] * .4); return [p, n, DARK]; });
  }
  const spot = (f, u, h, out) => { const k = girth(h), end = f % 2 === 0, s = f < 2 ? 1 : -1, r = R * k, w = (end ? Z : X) * k - r, d = (end ? X : Z) * k + out + (1 - (u * 2 - 1) ** 2) * .035, a = (u * 2 - 1) * w; return end ? [s * d, floor + h * TALL, -s * a] : [s * a, floor + h * TALL, s * d]; }; // a place on one of the faces: 0 front, 1 right, 2 back, 3 left. u runs from left to right, seen from outside
  for (let f = 0; f < 4; f++) {
    const s = f < 2 ? 1 : -1, end = f % 2 === 0, C = fine ? 7 : 2, wall = (l, k) => sheet(l.length, C, (j, i) => { const u = i / (C - 1), t = (u * 2 - 1) * .09 * s; return [spot(f, u, l[j], k === DARK ? -.13 : -.03), end ? [s, -slope(l[j]) * X, -t] : [t, -slope(l[j]) * X, s], k, u, (l[j] - .13) / .72]; });
    wall(rows([0, .13]), RIBS); wall(fine ? [.13, .22, .32, .42, .52, .62, .72, .85] : [.13, .45, .85], ART); wall([.85, .965], fine ? DARK : PAINT); wall([.965, 1], PAINT);
    if (!fine) continue;
    flat([spot(f, 0, .85, -.03), spot(f, 1, .85, -.03), spot(f, 1, .85, -.14), spot(f, 0, .85, -.14)], PAINT);
    for (const [a, b] of end ? [[.985, .905]] : [[.985, .925], [.918, .858]]) { const l = [spot(f, .01, a, -.01), spot(f, .99, a, -.01), spot(f, .99, b, .14), spot(f, .01, b, .14)]; flat(l, end ? METAL : ART, [[.03, .97], [.97, .97], [.97, .82], [.03, .82]]); for (const [i, j] of [[0, 3], [1, 2]]) flat([l[i], l[j], spot(f, i ? .99 : .01, b + .02, -.02)], DARK); } // the vents: one steel flap at the ends, two with the picture's colors on the sides
    if (end) for (const u of [.12, .88]) for (const h of [.79, .2]) { const [x, y, z] = spot(f, u, h, 0); box(x - .02, x + .02, y - .035, y + .035, z - .05, z + .05, DARK); } // the window's catches
    else { const l = [.14, .22, .32, .42, .52, .62, .72, .85].map(h => spot(f, .5, h, -.026)); sheet(8, 2, (j, i) => [[l[j][0] + (i ? .012 : -.012), l[j][1], l[j][2] + s * .004], [0, 0, s], DARK]); } // where the doors meet
    if (end) { const x = s * (X * girth(0) + .13), y = floor + .03, z = Z * .6; tube([[x - s * .22, y + .03, -z - .1], [x - s * .05, y, -z - .07], [x, y, -z + .08], [x, y, z - .08], [x - s * .05, y, z + .07], [x - s * .22, y + .03, z + .1]], .026, METAL); } // the bar along the bottom
  }
  const lid = h => { const l = []; for (let q = 0; q < 4; q++) for (let i = 0; i <= ARC; i++) l.push(corner(q, h, (q % 2 ? 1 - i / ARC : i / ARC) * Math.PI / 2, .012)[0]); return l; }; flat(lid(1).reverse(), PAINT); flat(lid(0), DARK);
  // on the roof: two arched beams with a stop at each end, one along the middle, and the arm that bends out of the towers' way up to the grip
  if (fine) {
    for (const s of [-1, 1]) { const A = 8, x = s * .5, arch = z => top + .1 + .1 * (1 - (z / .84) ** 2); for (const e of [-1, 1]) sheet(A + 1, 2, (j, i) => { const z = (j / A * 2 - 1) * .84; return [[x + e * .055, i ? arch(z) : top + .015, z], [e, 0, 0], METAL]; }); sheet(A + 1, 2, (j, i) => { const z = (j / A * 2 - 1) * .84; return [[x + (i ? .055 : -.055), arch(z), z], [0, 1, z * .3], METAL]; }); for (const e of [-1, 1]) tube([[x, top - .01, e * .78], [x, top + .15, e * .78], [x, top + .2, e * .78], [x, top + .21, e * .78]], [.06, .06, .045, .001], DARK); }
    box(-.52, .52, top + .08, top + .19, -.09, .09, METAL); box(-.17, .17, top + .16, top + .34, -.15, .15, METAL); tube([[-.21, top + .33, 0], [.21, top + .33, 0]], .1, METAL);
  } else box(-.5, .5, top, top + .16, -.5, .5, METAL);
  const M = fine ? 14 : 4, y0 = top + (fine ? .33 : .1), arm = Array.from({ length: M + 1 }, (_, i) => { const f = i / M; return [0, y0 + (-.08 - y0) * f, .46 * Math.sin(Math.min(1, f * 1.25) ** .8 * Math.PI * .5) * (f < .8 ? 1 : Math.cos((f - .8) / .2 * Math.PI / 2) ** .8)]; }); tube(arm, arm.map((_, i) => .105 - .035 * i / M), METAL);
  box(-.34, .34, -.16, .1, -.12, .12, DARK); if (fine) { box(-.44, .44, -.04, .05, -.075, .075, METAL); tube([[-.3, -.2, .1], [.3, -.2, .1]], .05, METAL); }
  const g = new THREE.BufferGeometry(); for (const [n, a] of [['position', pos], ['normal', nor], ['aStuff', stuff]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, 3)); g.setIndex(ix); return g;
}

export function createSkyway(net, { fog, uniforms, C, undelta, over, shadow }, { x: OX, y: OY }) {
  const O = [3100, -5000], at = (x, y, h = 0) => [x - O[0], h, -(y - O[1])], S = shaper(C, at), T = shaper(C, at), group = new THREE.Group(), G = net.side; group.visible = false; // S: always solid. T: roofs
  const ways = net.lines.flatMap(L => [L.out, L.back].map(q => ({ q: undelta(q.p, .1).map(p => [p.x - OX, p.y - OY]), e: q.e.map(v => v / 10) })));

  /* the cables */
  const wire = []; for (const { q, e } of ways) for (let i = 1; i < q.length; i++) {
    const [a, b] = [q[i - 1], q[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [-(b[1] - a[1]) / L * .045, (b[0] - a[0]) / L * .045]; wire.push(...at(...a, e[i - 1]), ...at(...b, e[i]));
    S.quad(at(a[0] + n[0], a[1] + n[1], e[i - 1]), at(b[0] + n[0], b[1] + n[1], e[i]), at(b[0] - n[0], b[1] - n[1], e[i]), at(a[0] - n[0], a[1] - n[1], e[i - 1]), '#3b4148'); S.quad(at(...a, e[i - 1] - .045), at(...b, e[i] - .045), at(...b, e[i] + .045), at(...a, e[i - 1] + .045), '#3b4148');
  }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3)); const wires = new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: C('#4a515a'), transparent: true })); wires.renderOrder = 7; wires.frustumCulled = false;

  /* the towers: a round mast, an arm across the top, and a row of little wheels under each cable */
  const N = net.towers; for (let i = 0; i < N.length; i += 5) {
    const x = N[i] / 10 - OX, y = N[i + 1] / 10 - OY, hx = N[i + 2], hy = N[i + 3], h = N[i + 4]; S.lathe(x, y, [[1.05, 0], [1.05, .5]], 10, '#a9a79f'); S.lathe(x, y, [[.62, .4], [.42, h + .3]], 12, '#d3d7da'); S.lathe(x, y, [[.5, h + .25], [.5, h + .5], [.05, h + .55]], 12, '#b7bdc2');
    S.block(x, y, hy, -hx, G * 2 + 1.5, .5, h + .55, h + 1.05, '#c3c9cd'); for (const g of [-1, 1]) { const X = x + hy * G * g, Y = y - hx * G * g; S.block(X, Y, hx, hy, .35, .35, h - .05, h + .6, '#aab1b7'); S.block(X + hy * .24 * g, Y - hx * .24 * g, hx, hy, 4.6, .1, h - .36, h - .16, '#8d959c'); for (let k = -3; k <= 3; k++) S.block(X + hx * k * .68, Y + hy * k * .68, hx, hy, .5, .16, h - .5, h - .04, '#2b3036'); S.block(X + hy * .75 * g, Y - hx * .75 * g, hx, hy, 4.4, .5, h + .1, h + .16, '#9aa2a8'); S.block(X + hy * .98 * g, Y - hx * .98 * g, hx, hy, 4.4, .05, h + 1.05, h + 1.1, '#9aa2a8'); }
  }

  /* the stations: open on every side a cabin comes through, with one roof over it all */
  const ground = []; net.houses.forEach((H, k) => {
    const L = LOOKS[k], up = L.up || 0, floor = up + .35, eave = up + 6.6, ring = undelta(H.ring, .1).map(p => [p.x + H.x, p.y + H.y]), [levels, flat, tris] = H.roof, area = ring.reduce((s, p, i) => { const q = ring[(i + 1) % ring.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0); ground.push(ring);
    const free = (x, y, d) => ways.every(w => w.q.every((p, i) => { if (!i) return true; const a = w.q[i - 1], dx = p[0] - a[0], dy = p[1] - a[1], f = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(a[0] + dx * f - x, a[1] + dy * f - y) > d; }));
    const pts = []; for (let i = 0; i < flat.length; i += 3) pts.push([flat[i] / 10 + H.x, flat[i + 1] / 10 + H.y, levels[flat[i + 2]] / 10]); // the flat ones do for the floor and the ceiling as well
    for (let i = 0; i < tris.length; i += 3) { let [a, b, c] = [tris[i], tris[i + 1], tris[i + 2]].map(j => pts[j]); if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0) [b, c] = [c, b]; const P = (p, h) => at(p[0], p[1], h); S.tri(P(a, floor), P(b, floor), P(c, floor), '#c9c0ae'); T.tri(P(a, eave + .5 + a[2] * L.pitch), P(b, eave + .5 + b[2] * L.pitch), P(c, eave + .5 + c[2] * L.pitch), L.roof); T.tri(P(a, eave), P(c, eave), P(b, eave), '#fff0cf', .8); }
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length], len = Math.hypot(q[0] - p[0], q[1] - p[1]); if (len < .3) return; const hx = (q[0] - p[0]) / len, hy = (q[1] - p[1]) / len, out = area > 0 ? [hy, -hx] : [-hy, hx], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
      T.block(mx + out[0] * .35, my + out[1] * .35, hx, hy, len + .7, .7, eave - .15, eave + .75, L.trim); S.quad(at(...p, up ? up - .4 : 0), at(...q, up ? up - .4 : 0), at(...q, floor), at(...p, floor), '#a79f90');
      const n = Math.max(1, Math.round(len / 7)); for (let j = 0; j < n; j++) { const f = j / n, x = p[0] + (q[0] - p[0]) * f - out[0] * .5, y = p[1] + (q[1] - p[1]) * f - out[1] * .5; if (free(x, y, 1.75)) { S.block(x, y, hx, hy, .55, .55, up ? 0 : floor, eave, L.wall); S.block(x, y, hx, hy, .8, .8, floor, floor + 1, L.trim); S.block(x, y, hx, hy, .8, .8, eave - .5, eave, L.trim); } }
      const m = Math.max(1, Math.round(len / 2.4)); for (let j = 0; j < m; j++) { const f = (j + .5) / m, x = p[0] + (q[0] - p[0]) * f - out[0] * .5, y = p[1] + (q[1] - p[1]) * f - out[1] * .5; if (!free(x, y, 3.1) || (i * 3 + j) % 9 === 4 && !up) continue; S.block(x, y, hx, hy, len / m, .16, floor, floor + 1.05, up ? '#8f999f' : L.wall); if (!up && (i + (j >> 2)) % 3) S.block(x, y, hx, hy, len / m - .1, .08, floor + 1.1, floor + 3.4, '#9db4bf', 1, .35); } // low walls, some with glass above, and gaps to walk in by
    });
  });
  const mids = ground.map(r => [0, 1].map(k => (Math.min(...r.map(p => p[k])) + Math.max(...r.map(p => p[k]))) / 2)); // for finding the map's own plain buildings, to leave them out
  const inside = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
  // inside: the rail the cabins roll along, the edge of the platform beside it, and the big wheel at the end of every cable
  for (const { q, e } of ways) for (let i = 1; i < q.length; i++) { const a = q[i - 1], b = q[i], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, k = ground.findIndex(r => inside(mx, my, r)); if (k < 0) continue; const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, hx = (b[0] - a[0]) / L, hy = (b[1] - a[1]) / L; S.block(mx, my, hx, hy, L + .15, .5, e[i] + .3, e[i] + .62, '#e4e8ea'); S.block(mx, my, hx, hy, L + .15, .7, e[i] + .62, e[i] + .72, LOOKS[k].trim); S.block(mx, my, hx, hy, L + .12, 1.9, e[i] - HANG - .13, e[i] - HANG - .06, '#8d8779'); }
  for (const L of net.lines) { const p = undelta(L.mid, .1).map(p => [p.x - OX, p.y - OY]); for (const [[cx, cy], h] of [[p[0], L.out.e[0] / 10], [p.at(-1), L.out.e.at(-1) / 10]]) { S.lathe(cx, cy, [[G - .25, h - .1], [G, h - .02], [G, h + .12], [G - .3, h + .2], [G - .3, h + .05], [.5, h + .05]], 28, '#d9b13c'); S.lathe(cx, cy, [[.5, h - .4], [.5, h + 1.2]], 10, '#59626a'); for (let i = 0; i < 3; i++) { const t = i * Math.PI / 3; S.block(cx, cy, Math.cos(t), Math.sin(t), G * 2 - .3, .22, h - .02, h + .14, '#c39d31'); } } }

  const mat = solidMaterial({ uniforms, fog }), glass = mat.clone(); for (const k in uniforms) glass.uniforms[k] = uniforms[k]; glass.transparent = true; // roofs fade while someone rides through
  const body = new THREE.Mesh(S.done(), mat), roofs = new THREE.Mesh(T.done(), glass); roofs.renderOrder = 9; for (const m of [body, roofs]) m.frustumCulled = false; group.add(body, wires, roofs); group.position.set(OX + O[0], 0, -(OY + O[1]));

  /* the cabins */
  const looks = new Map(COLORS.map(([, c], i) => [c, i]));
  const paint = new THREE.ShaderMaterial({ uniforms: { uNight: { value: 0 }, uPlain: { value: 0 }, uArt: { value: cabinArt(COLORS) } }, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 aStuff; attribute vec4 aTint; varying vec3 vN,vV,vP,vS; varying vec4 vT; void main(){ vP=position; vS=aStuff; vT=aTint; vec4 p=instanceMatrix*vec4(position,1.); vV=cameraPosition-p.xyz; vN=normalize(mat3(instanceMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*p; }`,
    fragmentShader: `uniform float uNight,uPlain; uniform sampler2D uArt; varying vec3 vN,vV,vP,vS; varying vec4 vT; ${GLOSS}
      void main(){ vec3 n=normalize(vN); float k=floor(vS.x+.5), t=floor(vT.w+.5), self=0.; vec2 q=clamp(vS.yz,.006,.994);
        vec3 art=texture2D(uArt,vec2((mod(t,4.)+q.x)/4.,(1.-floor(t/4.)+q.y)/2.)).rgb, c=vT.rgb*.9;
        if(k==1.){ c=vec3(.035,.04,.05); } else if(k==2.) c=vec3(.60,.63,.66);
        else if(k==3.){ float y=(vP.y+${HANG.toFixed(2)})/.052, w=fwidth(y); c=mix(vT.rgb*.62,vT.rgb*.3,mix(smoothstep(.55,.75,fract(y))-smoothstep(.9,1.,fract(y)),.3,smoothstep(.25,.8,w))); }
        else if(k==4.){ float up=smoothstep(.27,.33,vS.z); self=uNight*.42*up; c=mix(art,art*.75+vec3(.30,.22,.10),uNight*up); } // the picture is on the glass, so at night the light inside shines through
        float sun=max(0.,dot(n,normalize(vec3(-.5,1.,.6)))), shade=mix(.66+.42*sun,.46+.36*sun,uNight); vec3 near=gloss(mix(c*shade,c,self),max(c,vec3(k==4.?.3:0.)),n,vV,uNight,self);
        gl_FragColor=vec4(mix(near,vT.rgb*(k==2.?1.:.82+.3*max(0.,n.y)),uPlain),1.); }` });
  const sets = [true, false].map(fine => { const shape = cabinShape(fine), tint = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), cars = new THREE.InstancedMesh(shape, paint, MAX); shape.setAttribute('aTint', tint); cars.frustumCulled = false; cars.renderOrder = 8; over.add(cars); return { cars, tint, n: 0 }; });
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), F = new THREE.Quaternion(), V = new THREE.Vector3(), Z = new THREE.Vector3(), E = new THREE.Euler();
  // how many times its real size a cabin is drawn: life size close up, bigger from far off so that it can be seen and tapped
  const big = look => Math.max(1, Math.min(13, look.w * .62 / WIDE));
  return {
    group, big, covers: (x, y) => mids.some(m => Math.hypot(m[0] - x, m[1] - y) < 4), towers: N.length / 5,
    begin() { for (const o of sets) o.n = 0; }, middle: (h, k = 1) => Math.max(h - HANG * k + TALL * k / 2, TALL * k * .6), // the height of a cabin's middle
    draw(t, look, q, { slow, still, close }) {
      const k = big(look), mine = t.follow === t.id, o = sets[mine || close && k < 1.6 ? 0 : 1]; t.len = LONG * k * 1.3; if (o.n >= MAX || slow && k > 2 && !mine) return; // from far off, cabins in a station would cover each other
      E.set(still ? 0 : Math.sin(look.time * 1.1 + t.nth * 1.7) * (slow ? .006 : .02), Math.atan2(q.hy, q.hx), 0, 'YXZ'); Q.setFromEuler(E); const h = Math.max(q.h, HANG * k + .2 * k), s = k * (mine && k > 1.5 ? 1.25 : 1), c = C(t.tint);
      o.cars.setMatrixAt(o.n, M.compose(V.set(q.x, h, q.z), Q, Z.setScalar(s))); o.tint.setXYZW(o.n++, c.r, c.g, c.b, looks.get(t.tint) || 0); if (k < 1.6) shadow({ x: q.x, h: slow ? .5 : .15, z: q.z }, 0, F.setFromAxisAngle(V.set(0, 1, 0), E.y), LONG, WIDE * .7);
    },
    end({ night, plain }) { for (const { cars, tint, n } of sets) { cars.count = n; cars.visible = n > 0; if (n) for (const b of [cars.instanceMatrix, tint]) { b.clearUpdateRanges(); b.addUpdateRange(0, n * b.itemSize); b.needsUpdate = true; } } paint.uniforms.uNight.value = night; paint.uniforms.uPlain.value = plain * .85; },
    frame({ dist, night, wide, riding }) { group.visible = dist < NEAR && wide; wires.material.opacity = dist < 1500 ? .9 : .5; mat.uniforms.uNight.value = glass.uniforms.uNight.value = night; const a = glass.uniforms.uA; a.value += ((riding ? .16 : 1) - a.value) * .1; glass.depthWrite = !riding; },
  };
}
