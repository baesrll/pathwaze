// Santa's sleigh: from December 23 to 25 he flies over New York and over Walt Disney World, in turns. Everybody sees him in the same place.
// The route, the sleigh and the reindeer are our own. In place of a red nose, the first pair carries a red signal lamp.
import * as THREE from '../vendor/three.module.min.js';
import { shaper, solidMaterial } from './parks.js';
import { PLACE } from './monorail.js';

const NY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
// Which part of his trip it is, or null for the rest of the year: a practice flight, the big night, or the day itself
export function season(t) { const p = Object.fromEntries(NY.formatToParts(t * 1000).map(x => [x.type, +x.value])); return p.month !== 12 ? null : p.day === 23 ? 'test' : p.day === 24 || p.day === 25 && p.hour < 6 ? 'eve' : p.day === 25 ? 'day' : null; }

/* [east, north, height] in metres, once round. New York counts from the middle of the PATH map, Florida from the resort's */
const WAYS = {
  NY: [[-300, 500, 420], [1100, 200, 400], [2568, 760, 390], [3900, 1700, 520], [5900, 2350, 640], [6900, 3800, 600], [7000, 5600, 480], [5200, 5400, 420], [4100, 3300, 380], [3250, 900, 400], [3300, -900, 540], [4300, -2100, 700], [3500, -3300, 560], [1900, -3700, 400], [900, -2300, 360], [1500, -900, 360], [600, 700, 380], [-1500, 1500, 400], [-3400, 1200, 420], [-3300, -300, 420], [-1700, -500, 420]],
  FL: [[150, -300, 150], [60, 700, 150], [40, 1500, 170], [-250, 2150, 170], [-900, 1900, 150], [-1050, 1000, 140], [-500, 200, 140], [500, 100, 150], [1000, 900, 160], [1900, 1000, 180], [2700, -300, 180], [2900, -2100, 170], [3150, -3300, 165], [3100, -4300, 160], [2400, -4800, 170], [1500, -4000, 180], [900, -2400, 180], [450, -1200, 160]],
};
const LEGS = [['NY', 510], [null, 30], ['FL', 330], [null, 30]], ROUND = LEGS.reduce((a, l) => a + l[1], 0); // seconds over each, and between them
const curves = Object.fromEntries(Object.entries(WAYS).map(([k, l]) => [k, new THREE.CatmullRomCurve3(l.map(([x, y, h]) => new THREE.Vector3(k === 'FL' ? PLACE.x + x : x, h, k === 'FL' ? PLACE.y + y : y)), true, 'centripetal')])); for (const k in curves) curves[k].arcLengthDivisions = 600;
function spot(k, u) { // u: how much of the way round
  const c = curves[k], p = c.getPointAt((u % 1 + 1) % 1), d = c.getTangentAt((u % 1 + 1) % 1), e = c.getTangentAt(((u + .008) % 1 + 1) % 1), L = Math.hypot(d.x, d.z) || 1; let turn = Math.atan2(e.z, e.x) - Math.atan2(d.z, d.x); turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  return { x: p.x, y: p.z, h: p.y, hx: d.x / L, hy: d.z / L, slope: d.y / L, bank: Math.max(-.5, Math.min(.5, turn * 2.2)) };
}
// Where he is: { place, left: seconds until he leaves, ...the spot }, or on his way: { place: null, to, left }
export function santaAt(t) {
  if (!season(t)) return null; let T = (t % ROUND + ROUND) % ROUND; for (let i = 0; i < LEGS.length; i++) { const [k, n] = LEGS[i]; if (T < n) return k ? { place: k, left: n - T, u: T / n, secs: n, ...spot(k, T / n) } : { place: null, to: LEGS[(i + 1) % LEGS.length][0], left: n - T }; T -= n; }
}

// a round bar that can get thinner, closed at both ends
export const tubes = ({ at: P, quad, tri }) => (a, b, r, q, color, n = 7, glow = 0) => {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d) || 1, k = d.map(v => v / L), up = Math.abs(k[2]) > .8 ? [1, 0, 0] : [0, 0, 1], x = (p, o) => [p[1] * o[2] - p[2] * o[1], p[2] * o[0] - p[0] * o[2], p[0] * o[1] - p[1] * o[0]], m = x(k, up), M = Math.hypot(...m), e = m.map(v => v / M), f = x(k, e), at = (p, i, R) => { const w = i / n * 6.2832, c = Math.cos(w) * R, s = Math.sin(w) * R; return P(p[0] + e[0] * c + f[0] * s, p[1] + e[1] * c + f[1] * s, p[2] + e[2] * c + f[2] * s); };
  for (let i = 0; i < n; i++) { quad(at(a, i, r), at(b, i, q), at(b, i + 1, q), at(a, i + 1, r), color, glow); tri(at(a, i, r), at(a, i + 1, r), P(...a), color, glow); tri(at(b, i, q), at(b, i + 1, q), P(...b), color, glow); }
};
const gold = '#f0b83c', red = '#c9161d', white = '#fbfaf6', leather = '#5b2f1c';
export function sleigh(S) { // the sleigh with Santa and his sack, about four metres long, facing along the first axis
  const { at: P, quad, tri, block, ball, lathe } = S, tube = tubes(S);
  { // the sleigh, a side view given width
    const side = [[-1.35, .52], [-1.72, 1.1], [-1.9, 1.95], [-1.62, 2.02], [-1.2, 1.42], [-.6, 1.25], [.35, 1.22], [.85, 1.45], [1.15, 1.9], [1.42, 1.85], [1.38, 1.2], [1.0, .68], [.6, .5]], mid = [-.2, .9], W = .78, n = side.length;
    for (const g of [-1, 1]) { for (let i = 0; i < n; i++) tri(P(...[mid[0], g * W], mid[1]), P(side[i][0], g * W, side[i][1]), P(side[(i + 1) % n][0], g * W, side[(i + 1) % n][1]), red); for (let i = 2; i < 10; i++) tube([side[i - 1][0], g * W, side[i - 1][1]], [side[i][0], g * W, side[i][1]], .055, .055, gold, 6); for (const [x, h] of [[-1.1, .95], [-.35, .9], [.4, .92]]) { ball(x, g * (W + .01), h, .1, gold, 6); } }
    for (let i = 0; i < n; i++) { const a = side[i], b = side[(i + 1) % n]; quad(P(a[0], -W, a[1]), P(b[0], -W, b[1]), P(b[0], W, b[1]), P(a[0], W, a[1]), i > 2 && i < 8 ? '#7d0f14' : red); }
    for (const g of [-1, 1]) { const y = g * .62, r = [[-2.05, .2], [-1.8, .08], [1.3, .08], [1.8, .25], [2.0, .6], [1.82, .88], [1.6, .78]]; for (let i = 1; i < r.length; i++) tube([r[i - 1][0], y, r[i - 1][1]], [r[i][0], y, r[i][1]], .055, .055, gold, 6); for (const x of [-1.2, -.2, .75]) tube([x, y, .1], [x, y, .6], .045, .045, gold, 5); }
  }
  { // Santa himself, and the sack behind him
    const x = -.12; ball(x, 0, 1.62, .48, red, 14, 1.05); ball(x + .12, 0, 1.5, .44, red, 12, .8); for (let i = 0; i < 14; i++) { const p = (j, h) => { const w = j / 14 * 6.2832; return P(x + .04 + Math.cos(w) * .5, Math.sin(w) * .5, h); }; quad(p(i, 1.44), p(i + 1, 1.44), p(i + 1, 1.55), p(i, 1.55), '#16110e'); } block(x + .54, 0, 0, 1, .16, .05, 1.42, 1.57, gold);
    for (const g of [-1, 1]) { tube([x + .05, g * .42, 1.84], [x + .28, g * .52, 1.6], .14, .12, red, 8); tube([x + .28, g * .52, 1.6], [x + .46, g * .24, 1.7], .12, .11, red, 8); ball(x + .47, g * .23, 1.71, .11, white, 7); tube([x + .2, g * .22, 1.36], [x + .75, g * .24, 1.34], .17, .15, red, 8); tube([x + .75, g * .24, 1.4], [x + .8, g * .24, 1.05], .13, .13, '#16110e', 7); }
    ball(x + .04, 0, 2.28, .25, '#eab893', 12); ball(x + .15, 0, 2.13, .23, white, 12, 1.15); ball(x + .22, 0, 1.98, .15, white, 10, 1.2); ball(x + .29, 0, 2.27, .045, '#e59a7c', 7); for (const g of [-1, 1]) { ball(x + .25, g * .09, 2.35, .026, '#1a1412', 5); ball(x + .27, g * .08, 2.2, .06, white, 6, .7); }
    lathe(x + .02, 0, [[.27, 2.4], [.28, 2.5], [.22, 2.52]], 12, white); tube([x + .01, 0, 2.48], [x - .12, 0, 2.82], .24, .1, red, 10); tube([x - .12, 0, 2.82], [x - .36, .06, 2.86], .1, .05, red, 8); ball(x - .42, .07, 2.83, .09, white, 8);
    ball(-1.05, 0, 1.75, .62, '#7a5a34', 12, 1.08); ball(-1.02, .1, 2.25, .36, '#86643b', 10, .8); const box = (a, b, h, s, c, r) => { block(a, b, 1, .3, s, s, h, h + s, c); block(a, b, 1, .3, s * 1.03, s * .2, h, h + s * 1.03, r); block(a, b, 1, .3, s * .2, s * 1.03, h, h + s * 1.03, r); }; box(-1.0, .3, 2.3, .36, '#2f8f4e', gold); box(-1.25, -.2, 2.32, .32, '#2d6fc4', white); box(-.85, -.18, 2.36, .3, '#d2362f', '#7be08d'); box(-1.45, .18, 2.05, .3, '#8a49b8', gold);
  }
}

export const LONG = 16; // metres from the lamp to the back of the sleigh
const TRAIL = 260, GIFTS = 6, EVERY = 2.3, FALL = 11;
export function createSanta({ fog, uniforms, C }) {
  const P = (a, b, h) => [a, h, -b], S = shaper(C, P), { quad, tri, block, ball, lathe } = S, G = [], fill = f => { for (let i = G.length / 3; i < S.pos.length / 3; i++) G.push(...f(S.pos[i * 3], S.pos[i * 3 + 1])); }, stay = () => fill(() => [0, 0, 0]);
  const tube = tubes(S);
  function deer(a, b, no) { // [the way he runs, sideways, up]
    const coat = ['#8a5a36', '#7a4c2c', '#94643f', '#80522f'][no % 4], pale = '#d9bf9c', f = no * 1.9, bob = .07, at = (x, y, h) => [a + x, b + y, h], still = () => fill(() => [f, 0, bob]);
    tube(at(-.62, 0, 1.16), at(.5, 0, 1.22), .27, .31, coat, 9); ball(a - .62, b, 1.16, .27, coat, 9); ball(a + .5, b, 1.22, .31, coat, 9); tube(at(-.4, 0, 1.0), at(.45, 0, 1.03), .2, .22, pale, 7); // body and belly
    tube(at(.55, 0, 1.32), at(.95, 0, 1.92), .21, .13, coat, 8); tube(at(.7, 0, 1.38), at(.98, 0, 1.75), .12, .08, pale, 6); ball(a + .98, b, 1.96, .16, coat, 8); tube(at(1.0, 0, 1.95), at(1.36, 0, 1.8), .125, .075, coat, 7); ball(a + 1.37, b, 1.8, .075, '#2b1a12', 6); // neck, head and muzzle
    for (const g of [-1, 1]) {
      tube(at(.92, g * .1, 2.06), at(.82, g * .3, 2.12), .05, .015, coat, 5); ball(a + 1.1, b + g * .115, 1.98, .028, '#120c08', 5); // an ear and an eye
      const an = (p, q, r = .028) => tube(at(p[0], g * p[1], p[2]), at(q[0], g * q[1], q[2]), r, r * .6, '#e6d2ac', 5); an([.95, .06, 2.08], [.78, .24, 2.45]); an([.78, .24, 2.45], [.88, .4, 2.82]); an([.84, .17, 2.28], [1.1, .24, 2.46], .02); an([.8, .29, 2.56], [1.06, .38, 2.7], .018); an([.8, .3, 2.6], [.62, .42, 2.74], .018); // antlers
    }
    ball(a - .88, b, 1.3, .1, white, 6); const strap = (x, r) => { for (let i = 0; i < 12; i++) { const p = (j, o) => { const w = j / 12 * 6.2832; return P(a + x + o, b + Math.cos(w) * r, 1.2 + Math.sin(w) * r); }; quad(p(i, -.045), p(i, .045), p(i + 1, .045), p(i + 1, -.045), red); if (i % 3 === 0) { const w = i / 12 * 6.2832; ball(a + x, b + Math.cos(w) * r, 1.2 + Math.sin(w) * r, .045, gold, 5); } } }; strap(.32, .34); strap(-.28, .31); still();
    for (const [x, g, o] of [[.42, -1, 0], [.42, 1, .5], [-.55, -1, 3.1], [-.55, 1, 3.6]]) { // the legs swing from the top
      tube(at(x, g * .15, 1.08), at(x + (x > 0 ? .1 : -.1), g * .15, .62), .1, .06, coat, 6); tube(at(x + (x > 0 ? .1 : -.1), g * .15, .62), at(x - .02, g * .15, .14), .055, .038, coat, 6); tube(at(x - .02, g * .15, .16), at(x + .02, g * .15, .02), .05, .06, '#2b1a12', 6); fill((_, h) => [f + o, Math.max(0, 1.05 - h) * .62, bob]);
    }
  }
  for (let i = 0; i < 4; i++) for (const g of [-1, 1]) deer(3.6 + i * 2.35, g * .62, i * 2 + (g > 0 ? 1 : 0));
  tube([12.0, 0, 1.3], [12.75, 0, 1.5], .035, .03, gold); tube([12.0, -.55, 1.25], [12.0, .55, 1.25], .035, .035, gold); lathe(12.75, 0, [[.1, 1.4], [.14, 1.5], [.14, 1.7], [.07, 1.78]], 8, '#ff2a1f'); // the signal lamp
  for (const g of [-1, 1]) { tube([1.35, g * .3, .85], [11.95, g * .1, 1.18], .022, .022, leather, 5); for (let i = 0; i < 4; i++) tube([3.35 + i * 2.35, g * .3, 1.18], [3.35 + i * 2.35, 0, .95], .02, .02, leather, 4); tube([.35, g * .22, 1.72], [3.9, g * .5, 1.55], .014, .014, leather, 4); tube([3.9, g * .5, 1.55], [11.6, g * .5, 1.6], .014, .014, leather, 4); } // the harness and the reins
  sleigh(S);
  stay(); const geo = (s, g) => { const o = new THREE.BufferGeometry(); for (const [n, a, k] of [['position', s.pos, 3], ['normal', s.nor, 3], ['aC', s.col, 3], ['aL', s.lit, 1], ['aG', g, 3]]) o.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); return o; };
  const mat = solidMaterial({ uniforms, fog }, '.62+.42*s'); mat.uniforms.uT = { value: 0 }; mat.vertexShader = 'attribute vec3 aG; uniform float uT;' + mat.vertexShader.replace('vN=normal', 'vN=mat3(modelMatrix)*normal').replace('vec4(position,1.)', 'vec4(position+vec3(aG.y*sin(uT*8.5+aG.x),aG.y*.35*max(0.,cos(uT*8.5+aG.x))+aG.z*sin(uT*8.5+aG.x),0.),1.)');
  const team = new THREE.Mesh(geo(S, G), mat), group = new THREE.Group(); team.renderOrder = 45; group.add(team);
  const gifts = [['#d2362f', '#ffffff'], ['#2f8f4e', gold], ['#2d6fc4', '#ffffff'], ['#f0b83c', red], ['#8a49b8', '#ffd7f0'], ['#ffffff', red]].slice(0, GIFTS).map(([c, r]) => { const s = shaper(C, P); s.block(0, 0, 1, 0, 1, 1, -.5, .5, c); s.block(0, 0, 1, 0, 1.03, .2, -.51, .52, r); s.block(0, 0, 1, 0, .2, 1.03, -.51, .52, r); for (const g of [-1, 1]) s.ball(g * .2, 0, .66, .17, r, 6); const m = new THREE.Mesh(geo(s, s.pos.map(() => 0)), mat); m.renderOrder = 44; group.add(m); return m; });
  // the sparkle he leaves behind, and the light of the lamp
  const N = TRAIL + 1, at = new Float32Array(N * 3), how = new Float32Array(N * 4), rnd = i => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); }, tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(at, 3)); tg.setAttribute('aH', new THREE.BufferAttribute(how, 4));
  const dust = new THREE.Points(tg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uPx: { value: 1000 }, uNight: mat.uniforms.uNight }, vertexShader: 'attribute vec4 aH; uniform float uPx; varying vec2 vH; void main(){ vec4 p=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; float s=uPx*aH.x/gl_Position.w; vH=vec2(aH.y*min(1.,s/1.5),aH.z); gl_PointSize=clamp(s,1.5,90.); }', fragmentShader: 'uniform float uNight; varying vec2 vH; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.05,d); vec3 c=vH.y>1.5?vec3(1.,.16,.1):mix(mix(vec3(.86,.55,.05),vec3(1.,.82,.36),uNight),vec3(1.),vH.y*.7*uNight+pow(a,6.)*.5*uNight); gl_FragColor=vec4(c,min(1.,a*a*vH.x)); }' })); dust.renderOrder = 43; group.add(dust);
  group.visible = false; for (const m of [team, dust, ...gifts]) m.frustumCulled = false;
  return { group, frame(t, { dist, night, px, still }) { // t: the time, or nothing when he isn't to be seen
    const q = t && santaAt(t); group.visible = !!q?.place; if (!group.visible) return null; const k = Math.max(3.1, dist * .062 / LONG), T = still ? 0 : t % 1000; mat.uniforms.uNight.value = night; mat.uniforms.uT.value = T; dust.material.uniforms.uPx.value = px;
    const yaw = Math.atan2(q.hy, q.hx), up = still ? 0 : Math.sin(t * 1.3) * .35 * k; team.position.set(q.x, q.h + up, -q.y); team.rotation.set(-q.bank, yaw, Math.atan(q.slope), 'YZX'); team.scale.setScalar(k); team.updateMatrixWorld();
    const v = new THREE.Vector3(), W = curves[q.place], speed = W.getLength() / q.secs, close = dist < 1500; gifts.forEach((m, i) => { const n = Math.floor(t / EVERY) - i, t0 = n * EVERY, age = t - t0, o = close && !still && age < FALL && santaAt(t0); m.visible = o?.place === q.place; if (!m.visible) return; const s = k * .62 * Math.min(1, age * 2, (FALL - age) * 1.2); m.position.set(o.x - o.hx * k * 1.5 + Math.sin(n * 4.1) * age * 2 + o.hx * speed * .8 * (1 - Math.exp(-age * .9)), Math.max(6, o.h + k * .8 - age * 5 - age * age * 1.7), -(o.y - o.hy * k * 1.5 + Math.cos(n * 2.3) * age * 2 + o.hy * speed * .8 * (1 - Math.exp(-age * .9)))); m.rotation.set(age * 1.3 + n, age * .9, Math.sin(age * 2) * .6); m.scale.setScalar(Math.max(.01, s)); });
    const span = Math.max(4.5, 11 * k * 4 / speed); for (let i = 0; i < TRAIL; i++) { // each dot stays where he was, and drifts down
      const n = Math.floor((T + i * 7.3) / span), f = ((T / span + rnd(i)) % 1 + 1) % 1, a = still ? rnd(i) : f, p = spot(q.place, q.u - (a * span + 1.6 * k / speed) / q.secs), w = k * (.35 + 1.6 * a), z = i * 3; at[z] = p.x + (rnd(i + 200) - .5) * w * 2; at[z + 1] = p.h + up * (1 - a) + k * .7 + (rnd(i + 400) - .5) * w * 1.6 - a * a * k * 3; at[z + 2] = -p.y + (rnd(i + 600) - .5) * w * 2; how.set([k * (.34 + .62 * rnd(i + 800) ** 2) * (1 - a * .4), 1.7 * (1 - a) * Math.min(1, a * 12) * (.55 + .45 * Math.sin(T * 9 + i * 2.4 + n)), rnd(i + 900), 0], i * 4);
    }
    v.set(12.75, 1.6, 0).applyMatrix4(team.matrixWorld); at.set([v.x, v.y, v.z], TRAIL * 3); how.set([k * 2.6, night > .5 ? .85 : .5, 2, 0], TRAIL * 4); tg.attributes.position.needsUpdate = tg.attributes.aH.needsUpdate = true; return q;
  } };
}
