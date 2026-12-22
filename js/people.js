// The people on PATH's platforms. They come down the stairs, wait, get on when a train stops and walk away when they get off.
// How many there are is a guess from the hour and the time to the next train. Nobody is counted and there is no camera.
import * as THREE from '../vendor/three.module.min.js';

export const TALL = 1.46; // the trains are drawn about half as big again as life, so the people are too
const MAX = 240, H = 1.15, STAIRS = [-26, 26], WALK = 4.55, DOORS = { PA1: [-.223, .223], TUBES: [-.42, 0, .42] }, THREEDOORS = [-.31, 0, .31];
const hex = s => s.split(' ').map(h => parseInt(h, 16));
const COATS = hex('23262c 1f2f4d 3b4a3a 6b2f33 8a6b45 b9a98c 4b5563 c8402f 2f6b8f 5a4a78 d9d4c8 1a1c20 71563c e0a63a 335c4a'), LEGS = hex('1d2027 2a3a57 3a3d44 5b4a3a 22304a 6f7480'), SKIN = hex('f0c9a4 c68a5e 8a5a3b e2b089 5e3d29 d9a074'), HAIR = hex('1b1512 3a2618 6b4526 b98d4f 8e8a86 2a1d18'), HATS = hex('c8402f 1f2f4d e9e4d8 3f5f4a 23262c e0a63a'), BAGS = hex('16181d 5b3b2a 7b2d3a 2f4a6b');
// how busy a station usually is, and an hour of the day, from 0 to 1
const SIZE = { WTC: 1, JSQ: .9, HOB: .95, GRV: .85, '33S': .9, NWK: .9, EXP: .7, NEW: .75, HAR: .55, '14S': .6, '23S': .6, '09S': .5, CHR: .5 }, WEEKDAY = [.16, .1, .07, .06, .08, .2, .5, .85, 1, .8, .55, .5, .52, .5, .55, .7, .92, 1, .9, .7, .55, .45, .36, .26], WEEKEND = [.25, .18, .12, .08, .06, .08, .14, .2, .3, .4, .5, .58, .62, .64, .64, .62, .6, .6, .58, .54, .5, .46, .4, .32];
export const bustle = (k, hour, weekend, reported) => Math.min(1.25, (SIZE[k] || .6) * (weekend ? WEEKEND : WEEKDAY)[hour] * (reported ? 1.7 : 1));
const any = (a, r = Math.random()) => a[Math.floor(r * a.length)];

// One figure, facing +x and standing on y = 0, in metres. slot: what colours it; part: what moves it
function figure() {
  const P = [], N = [], S = [], ring = (list, n, slot, part, fx = 0) => { // list: [y, half width across, half depth, forward]
    const at = (i, j) => { const [y, w, d, f = 0] = list[i], a = j / n * 2 * Math.PI; return [f + fx + Math.cos(a) * d, y, Math.sin(a) * w]; };
    const quad = (a, b, c, d) => { for (const t of [[a, b, c], [a, c, d]]) { const u = t[1].map((v, i) => v - t[0][i]), w = t[2].map((v, i) => v - t[0][i]); let q = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const L = Math.hypot(...q); if (L < 1e-9) continue; q = q.map(v => v / L); for (const p of t) { P.push(...p); N.push(...q); S.push(slot, part); } } };
    for (let i = 0; i + 1 < list.length; i++) for (let j = 0; j < n; j++) quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1));
  };
  const move = (from, dz) => { for (let i = from; i < P.length; i += 3) P[i + 2] += dz; };
  for (const [side, part] of [[-1, 1], [1, 2]]) { let n = P.length; ring([[.09, 0, 0], [.09, .062, .07], [.5, .07, .078], [.9, .095, .105], [.92, 0, 0]], 7, 1, part); ring([[0, 0, 0, .05], [0, .055, .135, .05], [.07, .055, .13, .05], [.12, .045, .07, 0], [.12, 0, 0]], 7, 4, part); move(n, side * .105); }
  ring([[.78, 0, 0], [.78, .185, .13], [1.0, .175, .125], [1.3, .215, .14], [1.43, .2, .12], [1.5, .07, .07], [1.5, 0, 0]], 10, 0, 0); // the coat
  ring([[1.46, .06, .06], [1.56, .055, .055, .01]], 7, 2, 0);
  ring([[1.53, 0, 0, .02], [1.55, .05, .06, .02], [1.62, .078, .095, .015], [1.7, .083, .1, .01], [1.76, .066, .08, 0], [1.79, 0, 0]], 9, 2, 0);
  ring([[1.58, .08, .035, -.07], [1.67, .092, .085, -.028], [1.74, .092, .108, -.006], [1.79, .066, .08, -.006], [1.815, 0, 0]], 9, 3, 0); // hair, or a wool hat
  ring([[1.7, .097, .112, 0], [1.74, .098, .114, 0], [1.81, .075, .088, -.005], [1.85, 0, 0]], 9, 6, 6);
  for (const [side, part] of [[-1, 3], [1, 4]]) { let n = P.length; ring([[.86, 0, 0], [.86, .042, .048], [1.12, .05, .055], [1.4, .062, .066], [1.45, 0, 0]], 7, 0, part); ring([[.77, 0, 0], [.79, .03, .04], [.87, .034, .04]], 6, 2, part); move(n, side * .255); }
  ring([[.98, 0, 0, -.2], [.98, .13, .075, -.2], [1.36, .13, .08, -.19], [1.42, 0, 0, -.16]], 8, 4, 5); // a backpack
  ring([[.03, 0, 0], [.03, .34, .34]], 12, 5, 7); // the shadow underneath
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 2)); return g;
}

export function createPeople({ fog, uniforms, scene }) {
  const geo = figure(), look = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), wear = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), act = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); geo.setAttribute('aLook', look); geo.setAttribute('aWear', wear); geo.setAttribute('aAct', act);
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uNight: { value: 0 }, uLive: { value: 0 }, uTime: { value: 0 } }, transparent: true, side: THREE.DoubleSide,
    // aLook: coat, trousers, skin, hair. aWear: hat or 0, bag or 0, shoes, holding a phone. aAct: how fast they walk, their own rhythm, how far round the head is, breathing
    vertexShader: `attribute vec2 aS; attribute vec4 aLook,aWear,aAct; uniform float uTime; varying vec3 vC,vN; varying float vS,vD;
      vec3 rgb(float v){ return vec3(floor(v/65536.),floor(mod(v,65536.)/256.),mod(v,256.))/255.; }
      void turn(inout vec3 p,inout vec3 n,float y,float a){ float c=cos(a),s=sin(a); p.y-=y; p.xy=vec2(c*p.x-s*p.y,s*p.x+c*p.y); p.y+=y; n.xy=vec2(c*n.x-s*n.y,s*n.x+c*n.y); }
      void main(){ vec3 p=position,n=normal; float slot=aS.x,part=aS.y,walk=aAct.x,beat=uTime*(5.2+walk*2.2)+aAct.y,swing=sin(beat)*walk;
        if(part==6.&&aWear.x==0.||part==5.&&aWear.y==0.) p=vec3(0.);
        if(part==1.) turn(p,n,.9,swing*.52); else if(part==2.) turn(p,n,.9,-swing*.52);
        else if(part==3.) turn(p,n,1.4,-swing*.46+.05); else if(part==4.){ if(aWear.w>.5&&p.y<1.13) turn(p,n,1.13,1.5); turn(p,n,1.4,aWear.w>.5?.30:swing*.46+.05); }
        if(part==0.&&p.y>1.5){ float c=cos(aAct.z),s=sin(aAct.z); p.xz=vec2(c*p.x-s*p.z,s*p.x+c*p.z); n.xz=vec2(c*n.x-s*n.z,s*n.x+c*n.z); }
        if(part==6.){ float c=cos(aAct.z),s=sin(aAct.z); p.xz=vec2(c*p.x-s*p.z,s*p.x+c*p.z); }
        if(part!=7.){ p.y+=abs(cos(beat))*.035*walk; p.z+=sin(uTime*.55+aAct.y)*.022*p.y*(1.-walk)*aAct.w; p.x+=.05*walk*p.y; }
        vS=slot; vC=slot<.5?rgb(aLook.x):slot<1.5?rgb(aLook.y):slot<2.5?rgb(aLook.z):slot<3.5?rgb(aLook.w):slot<4.5?(part==5.?rgb(aWear.y):rgb(aWear.z)):slot<5.5?vec3(0.):rgb(aWear.x);
        vN=mat3(instanceMatrix)*n; vec4 q=modelViewMatrix*instanceMatrix*vec4(p,1.); vD=-q.z; gl_Position=projectionMatrix*q; }`,
    fragmentShader: `uniform float uNight,uLive; varying vec3 vC,vN; varying float vS; ${fog}
      void main(){ if(vD<2.6) discard; if(vS>4.5&&vS<5.5){ gl_FragColor=vec4(0.,0.,.02,.28); return; }
        vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; float sun=max(0.,dot(n,normalize(vec3(-.5,1.,.6)))), up=n.y*.5+.5;
        vec3 day=vec3(.60+.12*up)+.42*sun, dark=vec3(.36,.38,.50)+.14*up+.18*sun, lit=vec3(.66+.30*up)+.14*sun;
        gl_FragColor=vec4(fog(vC*mix(mix(day,dark,uNight),lit,uLive)),1.); }`,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, MAX); mesh.frustumCulled = false; mesh.renderOrder = 7.5; mesh.visible = false; mesh.count = 0; scene.add(mesh);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  let people = [], here = null, crowd = {}, time = 0; // crowd: what each platform is up to

  const person = (d, s, o) => ({ d, s, o, way: [], end: null, seat: null, speed: 2.1 + Math.random() * .8, yaw: null, walk: 0, beat: Math.random() * 6.28, turn: 0, glance: 0, off: Math.random() * 1.1 - .55, big: TALL * (.9 + Math.random() * .17), pace: 0, late: Math.random(),
    look: [any(COATS), any(LEGS), any(SKIN), any(HAIR)], wear: [Math.random() < .3 ? any(HATS) : 0, Math.random() < .35 ? any(BAGS) : 0, 0x1a1c20, Math.random() < .38 ? 1 : 0] });
  // a free place to stand: near the stairs more often than not, clear of the pillars, the benches, other people and the camera
  function seat(side, eye) {
    for (let i = 0; i < 24; i++) {
      const s = Math.random() < .6 ? any(STAIRS) + (Math.random() + Math.random() - 1) * 34 : Math.random() * 164 - 82, o = Math.random() < .76 ? 1.35 + Math.random() * 1.6 : 5.35 + Math.random() * .9;
      if (Math.abs(s) > 84 || !side.at(s, o) || Math.abs((s + 81) % 13 - 0) < .9 && o > 2.6 && o < 4.6) continue; if (o > 5 && (STAIRS.some(x => Math.abs(s - x) < 4) || side.open || [-62, -10, 42].some(x => Math.abs(s - x) < 1.8))) continue;
      if (eye && eye.d === side.d) { const f = (eye.s - s) / 48; if (f > -.08 && f < .26 && Math.abs(o - (eye.o + (eye.to - eye.o) * f)) < 1.5) continue; }
      if (people.some(p => p.d === side.d && p.seat && Math.abs(p.seat[0] - s) < 1.15 && Math.abs(p.seat[1] - o) < 1.05)) continue; return [s, o];
    } return null;
  }
  const arrive = (side, eye) => { const q = seat(side, eye); if (!q) return; const x = any(STAIRS) + Math.random() * 3 - 1.5, p = person(side.d, x, side.wide - .1); p.seat = q; p.way = [[x, WALK + p.off], [q[0], WALK + p.off], q]; people.push(p); };

  function run(side, c, dt, eye, info) {
    const all = people.filter(p => p.d === side.d), mine = all.filter(p => p.seat), tr = info.train, doors = tr && info.doors;
    // a train is in: people get off, then the ones waiting get on
    if (tr && c.train !== tr.id) { c.train = tr.id; c.off = tr.been < 14 ? Math.round((3 + 26 * info.busy) * (.7 + Math.random() * .6) * (tr.first ? 0 : 1)) : 0; c.wait = .8; c.going = false; }
    if (!tr) c.train = null;
    if (tr && tr.open > .7) {
      while (c.off > 0 && (c.wait -= dt) < 0 && people.length < MAX) { const x = any(doors), p = person(side.d, x + Math.random() * .8 - .4, -1.3); if (side.at(x, 0)) { const st = Math.abs(x - STAIRS[0]) < Math.abs(x - STAIRS[1]) ? 0 : 1, e = STAIRS[st] + Math.random() * 3 - 1.5; p.way = [[p.s, .9], [p.s + Math.random() * 2 - 1, WALK + p.off], [e, WALK + p.off], [e, side.wide + .2]]; p.end = 'gone'; p.wear[3] = 0; people.push(p); } c.off--; c.wait += .16 + Math.random() * .3; dt = 0; }
      if (!tr.last && tr.left > 3 && (tr.been > 3 || c.going)) for (const p of mine) if (!p.way.length && !p.aim && p.late < .93 && tr.been > 3 + p.late * 5) { const x = doors.reduce((a, b) => (Math.abs(b - p.s) < Math.abs(a - p.s) ? b : a)); if (Math.abs(x - p.s) < 14 && side.at(x, 0)) { p.aim = true; p.way = [[x + Math.random() * .9 - .45, .55], [x, -1.5]]; } }
    }
    for (const p of mine) if (p.aim && (!tr || tr.open < .4) && p.o > .2) { p.aim = false; p.way = [p.seat]; } // the doors closed: back to where they stood
    // more people come as the next train gets nearer
    const want = info.due === null ? 0 : tr ? Math.round(info.busy * 7) : Math.round(info.busy * 68 * (.3 + .7 * Math.min(1, Math.max(0, 1 - info.due / 420)))); if (!c.full) { c.full = true; for (let i = 0; i < want && people.length < MAX; i++) { const q = seat(side, eye); if (q) { const p = person(side.d, ...q); p.seat = q; people.push(p); } } }
    c.come = (c.come || 0) + dt; if (mine.length < want && c.come > .9) { c.come = 0; if (people.length < MAX) arrive(side, eye); }
  }

  return {
    here: null, MAX, count: () => (mesh.visible ? mesh.count : 0), list: () => people, stairs: STAIRS, uniforms: mat.uniforms,
    // station: { k, x, z, sides } or null. infos: by direction, { busy, due, train, doors }
    frame({ station, infos, dt, still, night, live, deep, eye, reset }) {
      mesh.visible = !!station; if (!station) { if (here) { here = null; people = []; crowd = {}; } return; }
      if (here !== station.k || reset) { here = station.k; people = []; crowd = {}; }
      time += dt; mat.uniforms.uTime.value = still ? 0 : time; mat.uniforms.uNight.value = night; mat.uniforms.uLive.value = live;
      for (const side of station.sides) run(side, crowd[side.d] ||= {}, dt, eye, infos[side.d]);
      let n = 0; const keep = [];
      for (const p of people) {
        const side = station.sides.find(x => x.d === p.d), info = infos[p.d]; let go = 0;
        if (p.way.length) { const [s, o] = p.way[0], a = s - p.s, b = o - p.o, L = Math.hypot(a, b), v = p.speed * TALL * (p.aim ? 1.12 : .82), step = still ? L : Math.min(L, v * dt); go = still ? 0 : 1; p.s += L ? a / L * step : 0; p.o += L ? b / L * step : 0; if (L - step < .02) { p.way.shift(); if (!p.way.length && (p.end || p.aim)) continue; } if (L > .05) p.head = [a / L, b / L]; }
        const q = side.at(p.s, p.o); if (!q) continue; keep.push(p); if (n >= MAX) continue;
        // which way they face: where they walk, or the track, or up the tunnel when a train is close
        p.walk += (go - p.walk) * Math.min(1, dt * 7); const f = go ? p.head : [Math.sin(p.beat * 5) * .55, -1], x = side.dir(p.s), wx = x[0] * f[0] + x[2] * f[1], wz = x[1] * f[0] + x[3] * f[1], want = Math.atan2(-wz, wx); if (p.yaw === null) p.yaw = want; const d = Math.atan2(Math.sin(want - p.yaw), Math.cos(want - p.yaw)); p.yaw += d * Math.min(1, dt * 6);
        const watch = !go && info.near && !p.wear[3] ? -1.05 : go ? 0 : Math.sin(time * .13 + p.beat) > .75 ? .6 * Math.sign(Math.sin(p.beat * 9)) : 0; p.turn += (watch - p.turn) * Math.min(1, dt * 3);
        V.set(station.x + q[0], H + q[2] * deep, station.z + q[1]); M.compose(V, Q.setFromAxisAngle(UP, p.yaw), S.setScalar(p.big)); mesh.setMatrixAt(n, M); look.setXYZW(n, ...p.look); wear.setXYZW(n, ...p.wear); if (go && p.wear[3]) wear.setW(n, 0); act.setXYZW(n, p.walk, p.beat, p.turn, 1); n++;
      }
      people = keep; mesh.count = n; for (const b of [mesh.instanceMatrix, look, wear, act]) { b.clearUpdateRanges(); b.addUpdateRange(0, n * b.itemSize); b.needsUpdate = true; }
    },
    doors: (kind, t, len, cars) => { const D = DOORS[kind] || THREEDOORS, out = []; for (let c = 0; c < cars; c++) for (const x of D) out.push(t + ((cars / 2 - c - .5) + x) * len); return out; },
  };
}
