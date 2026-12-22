// The monorail's world in 3D: the beams on their columns, the six stations, and simplified shapes of the buildings people know the resort by.
// Drawn from map data and public descriptions, with no Disney artwork, characters or logos.
import * as THREE from '../vendor/three.module.min.js';

const NEAR = 6000; // metres away from which it is drawn
const TOPS = ['#e8edf2', '#7a5638', '#b8433a', '#3f6fb0', null, '#c9d2da']; // station roofs, in the order of the stations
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
  const cover = [[], [], [], []], stops = {}; for (const p of Object.values(info)) { const t = track(shapes[p.shape]); p.seq.forEach((k, i) => { if (i || p.path === 'WX:NY' || p.path === 'WE:NY') { let j = t.s.findIndex(v => v >= p.at[i]); if (j < 0) j = t.q.length - 1; (stops[k + p.line] ||= { k, line: p.line, x: t.q[j].x, y: t.q[j].y, way: t.way(j), e: t.e[j] }); } }); }
  for (const S of Object.values(stops)) {
    const { x, y, way: [hx, hy], e, k, line } = S, t = lines[line], roof = TOPS[+k.slice(1)], mid = t.q.reduce((b, p, i) => Math.hypot(p.x - x, p.y - y) < Math.hypot(t.q[b].x - x, t.q[b].y - y) ? i : b, 0);
    const room = o => Math.min(...[-24, 0, 24].map(s => gap(x + hx * s + hy * o, y + hy * s - hx * o, t))), o = [5, -5].sort((a, b) => room(b) - room(a))[0], g = Math.sign(o), wide = Math.min(4.8, room(o) - 1); if (wide < 2) continue;
    const p = (i, out, h) => { const j = (mid + i + t.q.length - 1) % (t.q.length - 1), [ax, ay] = t.way(j); return at(t.q[j].x + ay * out * g, t.q[j].y - ax * out * g, h); }, top = e - .1, n = 5;
    for (let i = -n; i < n; i++) { const F = (a, b, h, c, l) => g > 0 ? quad(p(i, a, h), p(i, b, h), p(i + 1, b, h), p(i + 1, a, h), c, l) : quad(p(i, b, h), p(i, a, h), p(i + 1, a, h), p(i + 1, b, h), c, l), W = (a, h, u, c, l = 0) => quad(p(i, a, h), p(i + 1, a, h), p(i + 1, a, u), p(i, a, u), c, l);
      F(1.95, 1.95 + wide, top, '#cdbfa6'); F(1.95, 2.45, top + .03, '#efe9dc'); W(1.95, top - .7, top, '#a99d88'); W(1.95 + wide, top - .7, top, '#a99d88'); W(1.95 + wide, top, top + 1.1, '#8d99a5');
      if (roof) { const kept = [pos, nor, col, lit]; [pos, nor, col, lit] = cover; F(2.1, 2.3 + wide, top + 4.4, roof); W(2.1, top + 3.9, top + 4.4, roof); W(2.3 + wide, top + 3.9, top + 4.4, roof); F(3, 1.2 + wide, top + 3.85, '#fff1cf', 1); [pos, nor, col, lit] = kept; }
      if (i % 2) { const q = p(i, 1.4 + wide, 0), b = p(i, 1.4 + wide, 0); block(q[0] + O.x, -b[2] + O.y, hx, hy, .4, .4, 0, roof ? top + 4.4 : top, '#d8dce0'); } }
  }

  /* the hotel the trains run through: two leaning walls, open at the ends */
  const place = (x, y) => [x - 420000, y - 380000];
  { const S = stops.w4WDW_R, X = lines.WDW_X.q.reduce((b, p) => Math.hypot(p.x - S.x, p.y - S.y) < Math.hypot(b.x - S.x, b.y - S.y) ? p : b), [hx, hy] = S.way, cx = (S.x + X.x) / 2, cy = (S.y + X.y) / 2, LONG = 74, FLOORS = 13, UP = 3.7, half = h => 30 - 15.5 * h / (FLOORS * UP), P = (s, o, h) => at(cx + hx * s + hy * o, cy + hy * s - hx * o, h), top = FLOORS * UP;
    for (const g of [-1, 1]) for (let f = 0; f < FLOORS; f++) { const y0 = f * UP, y1 = y0 + 1.25, y2 = y0 + UP, F = (h, u, c, l) => { const N = 14; for (let i = 0; i < N; i++) { const a = -LONG + i * 2 * LONG / N, b = a + 2 * LONG / N - (l === undefined ? 0 : .8), q = [P(a, g * half(h), h), P(b, g * half(h), h), P(b, g * half(u), u), P(a, g * half(u), u)]; quad(...(g > 0 ? q : q.reverse()), c, l === undefined ? 0 : (i * 7 + f * 5 + (g > 0 ? 3 : 0)) % 5 < 3 ? .85 : 0); } }; F(y0, y1, '#f1ede4'); F(y1, y2, '#6f7f8d', 1); }
    quad(P(-LONG, half(top), top), P(LONG, half(top), top), P(LONG, -half(top), top), P(-LONG, -half(top), top), '#dcd7cc'); quad(P(-LONG, half(0) - 8, 5.6), P(LONG, half(0) - 8, 5.6), P(LONG, 8 - half(0), 5.6), P(-LONG, 8 - half(0), 5.6), '#b79f80'); // the roof, and the hall floor below the beams
    for (const s of [-LONG, LONG]) { for (const g of [-1, 1]) quad(P(s, g * half(0), 0), P(s, g * (half(0) - 5), 0), P(s, g * (half(top) - 3), top), P(s, g * half(top), top), '#e6e1d6'); const N = 7, y0 = 27; for (let i = 0; i < N; i++) for (let j = 0; j < 4; j++) { const h = y0 + j * (top - 3 - y0) / 4, u = h + (top - 3 - y0) / 4 - .5, X = (v, f) => (half(v) - 4) * (-1 + 2 * f); quad(P(s, X(h, i / N), h), P(s, X(h, (i + .93) / N), h), P(s, X(u, (i + .93) / N), u), P(s, X(u, i / N), u), '#7f93a5', (i + j) % 3 ? .8 : 0); } quad(P(s, half(0) - 5, y0 - 1.6), P(s, 5 - half(0), y0 - 1.6), P(s, 5 - half(y0), y0), P(s, half(y0) - 5, y0), '#e6e1d6'); }
    for (let i = -6; i <= 6; i++) for (const g of [-1, 1]) block(cx + hx * i * 11 + hy * g * 19, cy + hy * i * 11 - hx * g * 19, hx, hy, 1.2, 1.2, 5.6, 7.4, '#5f7f52'); // planters
  }
  /* the sphere: flat panels catching the light differently */
  { const [x, y] = place(3123, -3348), g = new THREE.IcosahedronGeometry(25, 9).getAttribute('position'), c = at(x, y, 31); for (let i = 0; i < g.count; i += 3) { const q = [0, 1, 2].map(j => [g.getX(i + j) + c[0], g.getY(i + j) + c[1], g.getZ(i + j) + c[2]]); tri(...q, ['#dfe4ea', '#cfd6de', '#c3cbd5', '#e9edf1'][(i / 3 * 7 + (i / 27 | 0)) % 4], .12); } for (let i = 0; i < 6; i++) { const a = (i / 2 | 0) * Math.PI * 2 / 3 + (i % 2 ? .28 : -.28) + .5, dx = Math.cos(a), dy = Math.sin(a), n = [-dy, dx], F = (r, h, s) => at(x + dx * r + n[0] * s, y + dy * r + n[1] * s, h); for (const [s, t] of [[-1.6, 1.6], [1.6, -1.6]]) quad(F(24, 0, s), F(24, 0, t), F(15, 13.5, t), F(15, 13.5, s), '#aeb6bf'); quad(F(21, 0, -1.6), F(24, 0, -1.6), F(15, 13.5, -1.6), F(12, 13.5, -1.6), '#9da6b0'); quad(F(24, 0, 1.6), F(21, 0, 1.6), F(12, 13.5, 1.6), F(15, 13.5, 1.6), '#9da6b0'); } }
  /* a fairy-tale castle */
  { const [x, y] = place(-2, 1551), wall = '#ece7df', stone = '#cfc9c4', blue = '#41639f', gold = '#d6ab4a', tower = (dx, dy, r, h0, h, cone, c = wall) => { lathe(x + dx, y + dy, [[r, h0], [r, h], [r * 1.22, h + .8], [r * 1.22, h + 2]], 10, c); lathe(x + dx, y + dy, [[r * 1.3, h + 2], [.12, h + 2 + cone]], 10, blue); lathe(x + dx, y + dy, [[.14, h + 1.6 + cone], [.14, h + 4 + cone]], 4, gold); };
    block(x, y, 0, 1, 40, 30, 0, 13, stone); block(x, y, 0, 1, 26, 21, 13, 24, wall); block(x, y + 2, 0, 1, 14, 13, 24, 33, wall); for (const [a, b] of [[-11, -16], [11, -16], [-11, 16], [11, 16]]) tower(a, b, 2.7, 0, 17, 8, stone); for (const [a, b] of [[-8, -9], [8, -9], [-8, 10], [8, 10]]) tower(a, b, 1.7, 13, 28, 8); for (const [a, b] of [[-5, -3], [5, -3], [-5, 7], [5, 7]]) tower(a, b, 1.3, 24, 36, 7); tower(0, 2, 2.9, 33, 41, 14); block(x, y - 20.2, 1, 0, 6, .6, 0, 8, '#6d5a4a'); for (let i = -3; i <= 3; i++) block(x + i * 2.6, y - 13.1, 1, 0, 1, .3, 16, 20, '#7e93a8', 1, .9); }
  /* a white cone with ribs */
  { const [x, y] = place(397, 1514), R = [[47, 0], [47, 8], [39, 17], [27, 28], [14, 39], [8, 43], [8, 47]]; lathe(x, y, R, 48, '#f2f3f4', 0, i => i % 2 ? '#f4f5f6' : '#d9dee3'); lathe(x, y, [[8.6, 47], [.2, 49]], 48, '#e6e9ec'); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; lathe(x + Math.cos(a) * 5, y + Math.sin(a) * 5, [[.35, 47], [.08, 62]], 5, '#f4f5f6'); } }

  const solid = (pos, nor, col, lit) => { const g = new THREE.BufferGeometry(); for (const [n, a, s] of [['position', pos, 3], ['normal', nor, 3], ['aC', col, 3], ['aL', lit, 1]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); return g; };
  const mat = new THREE.ShaderMaterial({ uniforms: { ...uniforms, uNight: { value: 0 }, uA: { value: 1 } }, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 aC; attribute float aL; varying vec3 vC,vN; varying float vD,vL; void main(){ vC=aC; vN=normal; vL=aL; vec4 p=modelViewMatrix*vec4(position,1.); vD=-p.z; gl_Position=projectionMatrix*p; }`,
    fragmentShader: `uniform float uNight,uA; varying vec3 vC,vN; varying float vL; ${fog} void main(){ vec3 n=normalize(gl_FrontFacing?vN:-vN); float s=max(0.,dot(n,normalize(vec3(-.45,.9,.55)))); vec3 c=vC*mix(.62+.44*s,.30+.26*s,uNight); c=mix(c,c*vec3(.86,.9,1.18),uNight); c=mix(c,vec3(1.,.84,.55),vL*uNight*.9); gl_FragColor=vec4(fog(c),uA); }` });
  const glass = mat.clone(); for (const k in uniforms) glass.uniforms[k] = uniforms[k]; glass.transparent = true; // station roofs turn to glass while a train is followed, or they would hide it
  const mesh = new THREE.Group(), roofs = new THREE.Mesh(solid(...cover), glass); mesh.add(new THREE.Mesh(solid(pos, nor, col, lit), mat), roofs); roofs.renderOrder = 9; for (const m of mesh.children) m.frustumCulled = false; mesh.position.set(O.x, 0, -O.y); mesh.visible = false;
  return { mesh, frame({ dist, night, riding }) { mesh.visible = dist < NEAR; mat.uniforms.uNight.value = glass.uniforms.uNight.value = night; glass.uniforms.uA.value = riding ? .28 : 1; glass.depthWrite = !riding; } };
}
