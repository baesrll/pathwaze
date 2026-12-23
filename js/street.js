// What drives on the streets: a yellow taxi, a police car and a fire truck. Each is a shape one unit long, wide and tall, its front at x = .5, in plain
// colours from one small drawing. The city's crests and badges are its own and aren't used.
import * as THREE from '../vendor/three.module.min.js';
import { builder } from './models.js';

export const SIZE = { TAXI: [4.9, 1.95, 1.95], POLICE: [5, 1.98, 1.95], FIRE: [9.8, 2.55, 3.3] }; // length, width and height in metres
const COLORS = { yellow: '#f7b718', glass: '#1a222d', dark: '#1c1f24', rim: '#a9b0b8', lamp: '#f6f1df', tail: '#b3221d', white: '#f3f4f5', blue: '#1d4fa3', red: '#c3231d', chrome: '#c9ced4', cream: '#fff6d8', gold: '#e8b33a' }, NAMES = Object.keys(COLORS), S = 512, CELL = 32;
const WORDS = [['TAXI', '#111', 0], ['NYC TAXI', '#111', 1], ['POLICE', '#1d4fa3', 2], ['FIRE', '#ffd873', 3]]; // drawn as [words, colour, row]
const at = c => { const i = NAMES.indexOf(c); return [((i % 16) + .5) * CELL / S, 1 - (Math.floor(i / 16) + .5) * CELL / S]; }, word = (w, u, v) => { const r = WORDS.findIndex(x => x[0] === w); return [(4 + u * 248) / S, 1 - (68 + r * 64 + (1 - v) * 56) / S]; };

function make(k) {
  const [L, W, H] = SIZE[k], b = builder([L, H, W]), X = v => v / L, Y = v => v / H, Z = v => v / W; // everything below is in metres: x forward from the middle, y up, z to the right
  const box = (x0, x1, y0, y1, z0, z1, c) => { const p = at(c), C = [p, p, p, p], f = (...q) => b.quad(q.map(([x, y, z]) => [X(x), Y(y), Z(z)]), C); f([x0, y0, z1], [x0, y1, z1], [x1, y0, z1], [x1, y1, z1]); f([x1, y0, z0], [x1, y1, z0], [x0, y0, z0], [x0, y1, z0]); f([x1, y0, z1], [x1, y1, z1], [x1, y0, z0], [x1, y1, z0]); f([x0, y0, z0], [x0, y1, z0], [x0, y0, z1], [x0, y1, z1]); f([x0, y1, z1], [x0, y1, z0], [x1, y1, z1], [x1, y1, z0]); };
  // a body from a side view: rows of [y, back, front, half width], smooth across
  const body = (rows, c, soft = true) => { for (const s of [1, -1]) { const p = at(c); b.sheet(rows.length, 5, (j, i) => { const [y, x0, x1, z] = rows[j], t = [0, .06, .5, .94, 1][i]; return [X(x0 + (x1 - x0) * t), Y(y), Z(s * z * (i === 0 || i === 4 ? .86 : 1)), ...p]; }, soft, s < 0); for (const e of [0, 1]) b.sheet(rows.length, 2, (j, i) => { const [y, x0, x1, z] = rows[j]; return [X(e ? x1 : x0), Y(y), Z(i ? 0 : s * z * .86), ...p]; }, soft, e ? s < 0 : s > 0); }
    const [y, x0, x1, z] = rows.at(-1), p = at(c), q = (x, w) => [X(x), Y(y), Z(w)]; b.quad([q(x0, z * .9), q(x0, -z * .9), q(x1, z * .9), q(x1, -z * .9)], [p, p, p, p]); };
  const glass = (pts, z, c = 'glass') => { const p = at(c), C = [p, p, p, p]; for (const s of [1, -1]) { const q = pts.map(([x, y, w = z]) => [X(x), Y(y), Z(s * w)]); b.quad(s > 0 ? q : [q[2], q[3], q[0], q[1]], C); } }; // a pane on both sides: bottom back, top back, bottom front, top front
  const across = (x0, y0, x1, y1, w0, w1, c = 'glass') => { const p = at(c); b.quad([[X(x0), Y(y0), Z(w0)], [X(x1), Y(y1), Z(w1)], [X(x0), Y(y0), Z(-w0)], [X(x1), Y(y1), Z(-w1)]], [p, p, p, p]); }; // and one across the car
  const text = (w, x0, x1, y0, y1, z) => { for (const s of [1, -1]) { const q = (u, v) => [X(s > 0 ? x0 + (x1 - x0) * u : x1 - (x1 - x0) * u), Y(y0 + (y1 - y0) * v), Z(s * z)]; b.quad([q(0, 0), q(0, 1), q(1, 0), q(1, 1)], [word(w, 0, 0), word(w, 0, 1), word(w, 1, 0), word(w, 1, 1)], 2); } };
  const wheel = (x, r, z) => { for (const s of [1, -1]) { const N = 14, ring = (i, k) => { const a = i / N * Math.PI * 2; return [X(x + Math.cos(a) * r * k), Y(r + Math.sin(a) * r * k)]; }; b.sheet(2, N + 1, (j, i) => [...ring(i, 1), Z(s * (j ? z : z - .24)), ...at('dark')], true, s > 0); for (const [k0, k1, c] of [[.62, 1, 'dark'], [0, .62, 'rim']]) b.sheet(2, N + 1, (j, i) => [...ring(i, j ? k1 : k0), Z(s * z), ...at(c)], false, s < 0); } };
  if (k === 'FIRE') {
    box(-4.8, 4.75, .45, .75, -1.15, 1.15, 'dark'); box(-4.85, 1.9, .75, 2.75, -1.24, 1.24, 'red'); box(2.1, 4.8, .7, 2.85, -1.24, 1.24, 'red'); box(1.9, 2.1, .8, 2.6, -1.1, 1.1, 'dark'); box(2.2, 4.7, 2.85, 2.95, -1.18, 1.18, 'white'); box(3.2, 3.6, 2.95, 3.22, -1, 1, 'red');
    for (const [a, c] of [[2.35, 3.25], [3.45, 4.6]]) glass([[a, 1.75], [a, 2.6], [c, 1.75], [c, 2.6]], 1.25); across(4.82, 1.65, 4.82, 2.65, 1.12, 1.12); box(4.8, 5, .5, .95, -1.22, 1.22, 'chrome');
    for (const s of [0, 1, 2, 3]) box(-4.5 + s * 1.55, -3.1 + s * 1.55, 1, 2.3, -1.262, 1.262, s === 2 ? 'dark' : 'chrome'); box(-4.86, 4.81, 1.42, 1.56, -1.268, 1.268, 'white'); text('FIRE', 2.4, 4.4, .82, 1.36, 1.27); // rolling doors and the white stripe
    for (const z of [-.55, .55]) box(-4.6, 2.6, 2.92, 3.05, z - .06, z + .06, 'chrome'); for (let x = -4.4; x < 2.5; x += .5) box(x, x + .08, 2.94, 3.02, -.55, .55, 'chrome'); box(-1.6, -.4, 2.75, 3.1, -.4, .4, 'dark'); // the ladder on the roof
    for (const x of [-3.05, 3.3]) wheel(x, .52, 1.27); for (const z of [-.95, .95]) { box(4.8, 4.86, 1.05, 1.3, z - .16, z + .16, 'lamp'); box(-4.9, -4.85, 1, 1.35, z - .12, z + .12, 'tail'); } return b.done();
  }
  const main = k === 'TAXI' ? 'yellow' : 'white', back = -2.42, front = 2.43;
  body([[.32, back + .1, front - .12, .9], [.5, back, front, .955], [.78, back + .02, front - .02, .965], [.98, back + .06, front - .16, .95], [1.04, back + .1, 1.32, .93]], main); box(back + .12, front - .14, .22, .36, -.86, .86, 'dark');
  { const p = at(main), q = (x, y, z) => [X(x), Y(y), Z(z), ...p]; for (const s of [1, -1]) b.sheet(3, 2, (j, i) => q([1.25, 2, 2.3][j], [1.05, .985, .92][j], s * [.92, .9, .84][j] * (i ? 0 : 1)), true, s > 0); } // the hood
  body([[1.02, back + .16, 1.42, .9], [1.36, back + .3, .98, .83], [1.6, back + .46, .55, .73], [1.66, back + .7, .3, .62]], main);
  for (const [a, c, e, f] of [[-2.02, -1.88, -1.1, -1.1], [-1.02, -1.02, -.12, -.12], [-.04, -.04, 1.14, .62]]) glass([[a, 1.08, .905], [c, 1.54, .775], [e, 1.08, .905], [f, 1.54, .775]], .9); across(1.36, 1.08, .6, 1.585, .82, .7); across(back + .22, 1.1, back + .46, 1.56, -.78, -.68);
  for (const x of [-1.45, 1.5]) wheel(x, .335, .975); for (const s of [1, -1]) { box(front - .09, front + .01, .66, .82, s * .72 - .16, s * .72 + .16, 'lamp'); box(back - .01, back + .05, .72, .92, s * .78 - .11, s * .78 + .11, 'tail'); box(.98, 1.14, 1.05, 1.2, s > 0 ? .92 : -1.06, s > 0 ? 1.06 : -.92, main); } box(front - .04, front + .02, .42, .6, -.5, .5, 'dark');
  if (k === 'TAXI') { box(-.42, -.12, 1.66, 1.9, -.44, .44, 'cream'); for (const e of [1, -1]) { const q = (u, v) => [X(-.27 + e * .16), Y(1.69 + v * .18), Z(e * (.4 - u * .8))]; b.quad([q(0, 0), q(0, 1), q(1, 0), q(1, 1)], [word('TAXI', 0, 0), word('TAXI', 0, 1), word('TAXI', 1, 0), word('TAXI', 1, 1)], 2); } text('NYC TAXI', -.95, .85, .56, .9, .975); }
  else { box(back + .04, front - .06, .62, .7, -.972, .972, 'blue'); text('POLICE', -.95, .95, .72, 1, .976); box(-.42, -.1, 1.66, 1.74, -.62, .62, 'dark'); box(-.4, -.12, 1.74, 1.9, -.62, -.06, 'red'); box(-.4, -.12, 1.74, 1.9, .06, .62, 'blue'); }
  return b.done();
}
export const STREET = Object.fromEntries(Object.keys(SIZE).map(k => [k, () => make(k)]));
export function streetArt() {
  const page = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c.getContext('2d'); }, g = page(), l = page(); l.fillStyle = '#000'; l.fillRect(0, 0, S, S); // l: red for what glows at night, green for lamps
  NAMES.forEach((k, i) => { g.fillStyle = COLORS[k]; g.fillRect((i % 16) * CELL, 0, CELL, CELL); const on = { lamp: '#0f0', tail: '#0f0', cream: '#f00' }[k]; if (on) { l.fillStyle = on; l.fillRect((i % 16) * CELL, 0, CELL, CELL); } });
  for (const [w, c, r] of WORDS) { for (const [o, f] of [[g, c], [l, '#f00']]) { if (o === g) { o.fillStyle = c; o.fillRect(0, 64 + r * 64, 256, 64); } o.fillStyle = f; o.font = '800 46px "Barlow Condensed", "Arial Narrow", Arial, sans-serif'; o.textAlign = 'center'; o.textBaseline = 'middle'; o.fillText(w, 128, 64 + r * 64 + 34, 240); } }
  const tex = o => { const t = new THREE.CanvasTexture(o.canvas); t.anisotropy = 8; return t; }; return [tex(g), tex(l)];
}

// The police cars and fire trucks at the places alerts name, with their lights going
export function createCrews({ over, material, street }) {
  const MOST = 12, mat = material(streetArt, true), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), spots = new Map(); let list = [];
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), f = g.createRadialGradient(32, 32, 0, 32, 32, 32); f.addColorStop(0, '#fff'); f.addColorStop(.25, '#ffffffd0'); f.addColorStop(1, '#ffffff00'); g.fillStyle = f; g.fillRect(0, 0, 64, 64); const soft = new THREE.CanvasTexture(c);
  const fleet = Object.fromEntries(['POLICE', 'FIRE'].map(k => { const geo = STREET[k](); geo.setAttribute('aTone', new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3).fill(1), 3)); geo.setAttribute('aEnd', new THREE.InstancedBufferAttribute(new Float32Array(MOST).fill(2), 1)); const m = new THREE.InstancedMesh(geo, mat, MOST); m.frustumCulled = false; m.renderOrder = 8; m.count = 0; over.add(m); return [k, m]; }));
  const lamps = Array.from({ length: MOST * 2 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, transparent: true, depthWrite: false })); s.renderOrder = 9; s.visible = false; over.add(s); return s; }), washGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), washes = Array.from({ length: MOST }, () => { const m = new THREE.Mesh(washGeo, new THREE.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false })); m.renderOrder = 5; m.visible = false; over.add(m); return m; });
  const COLOR = { police: ['#ff2a1f', '#2257ff'], fire: ['#ff2a1f', '#ffd9a0'] };
  return {
    // l: [{ id, kind, sys, x, y }], where the stations are. Each one stands on the street nearest to its station
    set(l) { list = l.slice(0, MOST); const live = new Set(list.map(x => x.id)); for (const id of spots.keys()) if (!live.has(id)) spots.delete(id); for (const x of list) if (!spots.has(x.id)) spots.set(x.id, street(x.x, x.y) || { x: x.x, z: -x.y, hx: 1, hz: 0 }); },
    forget() { const l = list; spots.clear(); this.set(l); }, // more streets or tracks have loaded
    frame({ dist, t, night, show }) {
      const n = { POLICE: 0, FIRE: 0 }; mat.uniforms.uNight.value = night; for (const s of lamps) s.visible = false; for (const m of washes) m.visible = false;
      list.forEach((x, i) => {
        if (dist > 2200 || !show(x.sys)) return; const p = spots.get(x.id), k = x.kind === 'fire' ? 'FIRE' : 'POLICE', [L, W, H] = SIZE[k], z = Math.min(4, Math.max(k === 'FIRE' ? 1.6 : 2.1, dist / 230)), X = p.x, Z = p.z;
        fleet[k].setMatrixAt(n[k]++, M.compose(V.set(X, .1, Z), Q.setFromAxisAngle(UP, Math.atan2(-p.hz, p.hx)), S.set(L * z, H * z, W * z)));
        const beat = t === 0 ? .5 : .5 + .5 * Math.sin(t * 5.2 + i), roof = k === 'FIRE' ? [3.4, 3.2] : [-.26, 1.95]; // a little under one flash a second, and steady when the device asks for less motion
        [0, 1].forEach(j => { const s = lamps[i * 2 + j], side = (j ? 1 : -1) * W * z * .26, a = j ? beat : 1 - beat; s.visible = true; s.material.color.set(COLOR[x.kind][j]); s.material.opacity = .15 + .85 * a; s.position.set(X + p.hx * roof[0] * z - p.hz * side, roof[1] * z, Z + p.hz * roof[0] * z + p.hx * side); s.scale.setScalar(z * (1.1 + 1.5 * a)); });
        const m = washes[i]; m.visible = true; m.material.color.set(COLOR[x.kind][beat > .5 ? 1 : 0]); m.material.opacity = .1 + .38 * Math.abs(beat - .5) * 2; m.position.set(X, .3, Z); m.scale.setScalar(z * 26);
      });
      for (const k in fleet) { fleet[k].count = n[k]; fleet[k].visible = n[k] > 0; fleet[k].instanceMatrix.needsUpdate = true; }
    },
    at: id => { const p = spots.get(id); return p && { x: p.x, y: -p.z }; },
  };
}
