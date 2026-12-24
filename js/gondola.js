// The Skyliner in 3D: its cables, towers and stations where the map has them, and the cabins that hang below. Heights, station walls and roofs are
// simplified, from public descriptions. The cabins come in plain colors, with no Disney artwork, characters or logos.
import * as THREE from '../vendor/three.module.min.js';
import { shaper, solidMaterial } from './parks.js';
import { GLOSS } from './cars.js';

const NEAR = 6000, MAX = 400; // metres away from which it is drawn, and the most cabins at once
const HANG = 4.7, TALL = 2.25, LONG = 2.15, WIDE = 2; // a cabin: how far its floor is below the cable, and its size
// Each station's look, in the order of the stations, then the place where the EPCOT line bends: walls, edges, roof, how steep, and what its floor stands on
const LOOKS = [
  { wall: '#f2e2c4', trim: '#e2774b', roof: '#3f929b', pitch: .46 }, { wall: '#ecd9b6', trim: '#b9392c', roof: '#66727e', pitch: .34 }, { wall: '#fbf7ee', trim: '#f2b233', roof: '#3f7cc6', pitch: .5 },
  { wall: '#f0e4cc', trim: '#a87f45', roof: '#b0654a', pitch: .62 }, { wall: '#e6eee8', trim: '#2f7566', roof: '#6fae9f', pitch: .7 }, { wall: '#dfe3e6', trim: '#7d8890', roof: '#aeb8bf', pitch: .4, up: 3.2 },
];

function cabinShape() { // hanging from the cable at 0, facing +x
  const pos = [], nor = [], tone = [], kind = [], ix = [], N = 32, PAINT = 0, GLASS = 1, DARK = 2, METAL = 3; // kind: which stuff it is made of
  const ring = (h, k) => Array.from({ length: N }, (_, i) => { const a = (i + .5) / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), p = 2 / 5.5; return [Math.sign(c) * Math.abs(c) ** p * LONG / 2 * k, -HANG + h * TALL, Math.sign(s) * Math.abs(s) ** p * WIDE / 2 * k]; });
  const face = (l, t) => { const u = [0, 1, 2].map(i => l[1][i] - l[0][i]), v = [0, 1, 2].map(i => l[2][i] - l[0][i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], L = Math.hypot(...n) || 1, a = pos.length / 3; for (const p of l) { pos.push(...p); nor.push(n[0] / L, n[1] / L, n[2] / L); kind.push(t); } for (let i = 2; i < l.length; i++) ix.push(a, a + i - 1, a + i); };
  const LEVEL = [[0, .8], [.06, .9], [.2, .965], [.36, .995], [.4, 1], [.62, .99], [.84, .94], [.89, .92], [.96, .84], [1, .66]].map(([h, k]) => ring(h, k)), post = (a, b) => { const x = Math.abs(a[0] + b[0]) / LONG, z = Math.abs(a[2] + b[2]) / WIDE; return x > .77 && z > .77; }; // paint at the corners, glass between them
  for (let j = 1; j < LEVEL.length; j++) for (let i = 0; i < N; i++) { const a = LEVEL[j - 1], b = LEVEL[j], k = (i + 1) % N; face([a[k], a[i], b[i], b[k]], j === 1 ? DARK : (j >= 5 && j <= 6) || j === 4 ? (post(b[i], b[k]) ? PAINT : GLASS) : PAINT); }
  face(LEVEL[0].slice(), DARK); face(LEVEL.at(-1).slice().reverse(), PAINT);
  const box = (x0, x1, y0, y1, z0, z1, t) => { const p = (x, y, z) => [x ? x1 : x0, y ? y1 : y0, z ? z1 : z0]; for (const q of [[p(1, 0, 1), p(1, 0, 0), p(1, 1, 0), p(1, 1, 1)], [p(0, 0, 0), p(0, 0, 1), p(0, 1, 1), p(0, 1, 0)], [p(0, 1, 0), p(0, 1, 1), p(1, 1, 1), p(1, 1, 0)], [p(0, 0, 1), p(0, 0, 0), p(1, 0, 0), p(1, 0, 1)], [p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)], [p(1, 0, 0), p(0, 0, 0), p(0, 1, 0), p(1, 1, 0)]]) face(q, t); };
  const top = -HANG + TALL; // the arm up to the cable, bent so that it clears the towers, and the grip that holds on
  box(-.55, .55, top - .03, top + .12, -.4, .4, METAL); box(-.1, .1, top + .1, top + .5, -.1, .1, METAL); for (let i = 0; i < 8; i++) { const f = i / 8, z = q => .42 * Math.sin(q * Math.PI), y = q => top + .45 + (-.1 - top - .45) * q; box(-.09, .09, y(f), y(f + 1 / 8) + .03, z(f + 1 / 16) - .09, z(f + 1 / 16) + .09, METAL); }
  box(-.34, .34, -.16, .1, -.13, .13, DARK); for (const s of [-1, 1]) { box(-.62, .62, -HANG + .14, -HANG + .2, s * 1.0 - .04, s * 1.0 + .04, DARK); box(-.012, .012, -HANG + .3, -HANG + 1.95, s * .985 - .02, s * .985 + .02, DARK); } // where the doors meet
  const g = new THREE.BufferGeometry(); for (const [n, a, s] of [['position', pos, 3], ['normal', nor, 3], ['aKind', kind, 1]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); g.setIndex(ix); return g;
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
  const shape = cabinShape(), tint = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); shape.setAttribute('aTint', tint);
  const paint = new THREE.ShaderMaterial({ uniforms: { uNight: { value: 0 }, uPlain: { value: 0 } }, side: THREE.DoubleSide,
    vertexShader: `attribute float aKind; attribute vec4 aTint; varying vec3 vN,vV,vP; varying vec4 vT; varying float vK; void main(){ vP=position; vK=aKind; vT=aTint; vec4 p=instanceMatrix*vec4(position,1.); vV=cameraPosition-p.xyz; vN=normalize(mat3(instanceMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*p; }`,
    fragmentShader: `uniform float uNight,uPlain; varying vec3 vN,vV,vP; varying vec4 vT; varying float vK; ${GLOSS}
      void main(){ vec3 n=normalize(vN), c=vK<.5?vT.rgb:vK<1.5?vec3(.055,.085,.12):vK<2.5?vec3(.03,.035,.04):vec3(.56,.6,.63); float self=0.;
        if(vK>.5&&vK<1.5){ float up=clamp((vP.y+${(HANG - TALL * .4).toFixed(2)})/1.1,0.,1.); c=mix(c,vec3(.30,.42,.52),up*.55); if(vP.y<-${(HANG - TALL * .52).toFixed(2)}) c=mix(c,vT.rgb*.5,.3); self=uNight*.5; c=mix(c,vec3(1.,.84,.55),self); }
        float sun=max(0.,dot(n,normalize(vec3(-.5,1.,.6)))), shade=mix(.62+.46*sun,.46+.36*sun,uNight); vec3 near=gloss(mix(c*shade,c,self),c,n,vV,uNight,self);
        gl_FragColor=vec4(mix(near,vT.rgb*(vK>2.5?1.:.82+.3*max(0.,n.y)),uPlain),1.); }` });
  const cars = new THREE.InstancedMesh(shape, paint, MAX); cars.frustumCulled = false; cars.renderOrder = 8; over.add(cars); let n = 0; const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), F = new THREE.Quaternion(), V = new THREE.Vector3(), Z = new THREE.Vector3(), E = new THREE.Euler();
  // how many times its real size a cabin is drawn: life size close up, bigger from far off so that it can be seen and tapped
  const big = look => Math.max(1, Math.min(13, look.w * .62 / WIDE));
  return {
    group, big, covers: (x, y) => mids.some(m => Math.hypot(m[0] - x, m[1] - y) < 4), towers: N.length / 5,
    begin() { n = 0; }, middle: (h, k = 1) => Math.max(h - HANG * k + TALL * k / 2, TALL * k * .6), // the height of a cabin's middle
    draw(t, look, q, { slow, still }) {
      const k = big(look), mine = t.follow === t.id; t.len = LONG * k * 1.3; if (n >= MAX || slow && k > 2 && !mine) return; // from far off, cabins in a station would cover each other
      E.set(still ? 0 : Math.sin(look.time * 1.1 + t.nth * 1.7) * (slow ? .006 : .02), Math.atan2(q.hy, q.hx), 0, 'YXZ'); Q.setFromEuler(E); const h = Math.max(q.h, HANG * k + .2 * k), s = k * (mine && k > 1.5 ? 1.25 : 1), c = C(t.tint);
      cars.setMatrixAt(n, M.compose(V.set(q.x, h, q.z), Q, Z.setScalar(s))); tint.setXYZW(n++, c.r, c.g, c.b, 1); if (k < 1.6) shadow({ x: q.x, h: slow ? .5 : .15, z: q.z }, 0, F.setFromAxisAngle(V.set(0, 1, 0), E.y), LONG, WIDE * .7);
    },
    end({ night, plain }) { cars.count = n; cars.visible = n > 0; paint.uniforms.uNight.value = night; paint.uniforms.uPlain.value = plain * .85; if (n) for (const b of [cars.instanceMatrix, tint]) { b.clearUpdateRanges(); b.addUpdateRange(0, n * b.itemSize); b.needsUpdate = true; } },
    frame({ dist, night, wide, riding }) { group.visible = dist < NEAR && wide; wires.material.opacity = dist < 1500 ? .9 : .5; mat.uniforms.uNight.value = glass.uniforms.uNight.value = night; const a = glass.uniforms.uA; a.value += ((riding ? .16 : 1) - a.value) * .1; glass.depthWrite = !riding; },
  };
}
