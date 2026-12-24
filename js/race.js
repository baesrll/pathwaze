// Hudson's Monorail Race: two monorails, one lap around the lagoon, side by side on the two beams that really are there.
// It is only for fun. A roll of the dice decides who wins, and the regular monorails are out of the picture until it is over.
import * as THREE from '../vendor/three.module.min.js';
import { shaper, solidMaterial } from './parks.js';
import { newYork } from './outfits.js';

// Only for the holidays: December 23 to 25, and December 31 and January 1. t in seconds
export const raceDay = t => [1223, 1224, 1225, 1231, 101].includes(newYork(t * 1000).md);

// Each lane goes from the Magic Kingdom past the Contemporary to the Ticket Center, and back past the Polynesian and the Grand Floridian.
// [path, from, to] in metres along it: the Express Line's trains go round the other way, so its lane runs backwards
export const LANES = info => { const R = info['WR:NY'].at, A = info['WX:NY'].at, B = info['WX:NJ'].at; return [['WDW_R', [['WR:NY', R[3], R[5]], ['WR:NY', R[0], R[3]]]], ['WDW_X', [['WX:NY', A[1], A[0]], ['WX:NJ', B[1], B[0]]]]]; };
const HALF = .463, LINE = .066; // where the Ticket Center is on the way round, and the start and finish line, just past the Magic Kingdom's station
export const LAP = 4550; // metres
export function laneAt([line, parts], u) { // u: 0 at the start, 1 at the finish, and a little further
  const v = ((LINE + u) % 1 + 1) % 1, k = v < HALF ? 0 : 1, [path, a, b] = parts[k], f = k ? (v - HALF) / (1 - HALF) : v / HALF; return { line, path, s: a + (b - a) * f, back: b < a };
}
export const PLACES = [[.146, 'hotel'], [.398, 'ticket'], [.712, 'floridian'], [.86, 'last']]; // what they pass, and when
export const TIME = 68, AFTER = 9; // seconds the winner takes, and how long the picture stays at the line

function dice(n) { let a = n >>> 0; return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// The whole race beforehand: at(T) gives how far round both are, T seconds after the start
export function plan(seed) {
  const r = dice(seed), win = r() < .5 ? 0 : 1, margin = r() < .3 ? 5 + r() * 6 : 16 + r() * 42, W = [1, 2, 3, 5].map((n, i) => [n, (r() - .5) * [70, 80, 46, 20][i]]), sign = win ? -1 : 1;
  const lead = T => { const x = Math.min(1, Math.max(0, T / TIME)); return Math.min(1, x * 5) * (1 - x ** 6) * W.reduce((a, [n, w]) => a + w * Math.sin(n * Math.PI * x), 0) + sign * margin * x ** 5; }; // metres that lane one is ahead
  const v = 1 / (TIME - 3), base = T => T <= 0 ? 0 : T < 6 ? v * T * T / 12 : T < TIME ? v * (T - 3) : 1 + v * (T - TIME < 7 ? (T - TIME) - (T - TIME) ** 2 / 14 : 3.5); // pulling away, the lap, and braking after the line
  return { win, margin, close: margin < 12, lead, at(T) { const b = base(T), d = lead(T) / LAP; return win === 0 ? [b, b - d] : [b + d, b]; } }; // the winner crosses the line at exactly TIME
}

// The arch over the line, and paper confetti for the winner
export function createGate({ fog, uniforms, C }) {
  const S = shaper(C, (a, b, h) => [a, h, -b]), W = 17, H = 26, put = (y0, y1, h0, h1, c) => { for (const x of [-.35, .35]) S.quad([x, h0, -y0], [x, h0, -y1], [x, h1, -y1], [x, h1, -y0], c); };
  for (const g of [-1, 1]) { S.block(0, g * W, 1, 0, 1.5, 1.5, 0, H, '#e9ebee'); for (let i = 0; i < 6; i++) S.block(0, g * W, 1, 0, 1.56, 1.56, i * 4.4 + 1, i * 4.4 + 3.1, '#d92a20'); S.ball(0, g * W, H + .9, 1.1, '#ffb020', 10); }
  const n = 17, w = 2 * W / n; for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) put(-W + i * w, -W + (i + 1) * w, H - 6 + j * 2, H - 4 + j * 2, (i + j) % 2 ? '#15171b' : '#ffffff');
  const geo = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', S.pos, 3], ['normal', S.nor, 3], ['aC', S.col, 3], ['aL', S.lit, 1]]) geo.setAttribute(k, new THREE.Float32BufferAttribute(a, s));
  const mat = solidMaterial({ uniforms, fog }, '.6+.4*s'); mat.vertexShader = mat.vertexShader.replace('vN=normal', 'vN=mat3(modelMatrix)*normal'); const arch = new THREE.Mesh(geo, mat); arch.renderOrder = 7;
  const N = 420, at = new Float32Array(N * 3), col = new Float32Array(N * 4), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.setAttribute('aK', new THREE.BufferAttribute(col, 4)); const r = dice(77), bits = Array.from({ length: N }, () => [r(), r(), r(), r(), r()]);
  const paper = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uPx: { value: 1000 } }, vertexShader: 'attribute vec4 aK; uniform float uPx; varying vec4 vK; void main(){ vK=aK; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); gl_PointSize=clamp(uPx*.95/gl_Position.w,2.,16.); }', fragmentShader: 'varying vec4 vK; void main(){ if(abs(gl_PointCoord.y-.5)>.32) discard; gl_FragColor=vK; }' })); paper.renderOrder = 46;
  const group = new THREE.Group(); group.add(arch, paper); group.visible = false; for (const m of [arch, paper]) m.frustumCulled = false; const v3 = c => { const k = C(c); return [k.r, k.g, k.b]; }, MIX = ['#ffffff', '#ffb020', '#d92a20', '#2f7be0', '#35b35c'].map(v3);
  return { group, frame(q, night, px) { // q: { x, y, hx, hy, since: seconds since somebody won, tint }
    group.visible = !!q; if (!q) return; mat.uniforms.uNight.value = night; paper.material.uniforms.uPx.value = px; arch.position.set(q.x, 0, -q.y); arch.rotation.y = Math.atan2(q.hy, q.hx); paper.visible = q.since > 0 && q.since < 12; if (!paper.visible) return; const own = v3(q.tint), t = q.since;
    bits.forEach(([a, b, c, d, e], i) => { const side = (a - .5) * 44, up = 26 + 20 * b * (1 - Math.exp(-t * 2.5)) - Math.max(0, t - .25) * (3.4 + 3 * c), along = (d - .5) * 46 + Math.sin(t * 2.2 + i) * 1.6; at[i * 3] = q.x - q.hy * side + q.hx * along; at[i * 3 + 1] = Math.max(1, up); at[i * 3 + 2] = -(q.y + q.hx * side + q.hy * along); const k = e < .45 ? own : MIX[i % 5], flip = .72 + .28 * Math.sin(t * 9 + i * 1.7); col.set([k[0] * flip, k[1] * flip, k[2] * flip, up < 1 ? 0 : Math.min(1, (12 - t) / 2)], i * 4); });
    g.attributes.position.needsUpdate = g.attributes.aK.needsUpdate = true;
  } };
}
