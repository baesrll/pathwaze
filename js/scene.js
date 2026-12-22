import * as THREE from '../vendor/three.module.min.js';
import { LINES, locate } from './trains.js';

const PALS = {
  dark: { sky: '#2b2c58', land: '#23274a', water: '#0d1534', park: '#1f3b45', major: '#555c94', minor: '#363c69', rail: '#4a5080', bld: '#363d6e', shade: '#12162f', under: '#0b0d1e', casing: '#0a0d1f', ink: '#0a0d1f', train: '#ffffff', near: '#f3f6f6', ring: '#ffffff', pane: '#ffcb80', lit: 1, glow: .34 },
  light: { sky: '#dce6ea', land: '#ece8de', water: '#9cc3da', park: '#c4d9b3', major: '#ffffff', minor: '#faf8f2', rail: '#c8c2b4', bld: '#fffefa', shade: '#a39d90', under: '#0b0d1e', casing: '#ffffff', ink: '#16181d', train: '#16181d', near: '#2b303b', ring: '#16181d', pane: '#7f97aa', lit: .45, glow: .2 },
};
const C = h => new THREE.Color(h).convertLinearToSRGB(); // shaders below write sRGB directly
const EXAG = 7; // how much deeper than life the tunnels are drawn in the underground view

const FOG = `uniform vec3 uSky; uniform vec2 uFog; varying float vD; vec3 fog(vec3 c){ return mix(c, uSky, smoothstep(uFog.x, uFog.y, vD)); }`;
const undelta = (a, q = 1) => { const p = []; let x = 0, y = 0; for (let i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; p.push(new THREE.Vector2(x * q, y * q)); } return p; };

export function createScene(canvas, net, city) {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  gl.outputColorSpace = THREE.LinearSRGBColorSpace; gl.autoClear = false;
  const world = new THREE.Scene(), over = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(38, 1, 10, 60000);
  const U = { uSky: { value: C('#fff') }, uFog: { value: new THREE.Vector2(1, 2) }, uUnder: { value: 0 }, uDeep: { value: C('#000') }, uW: { value: 10 }, uEx: { value: 0 } };

  /* ground: flat layers painted in order, no depth */
  const tint = {};
  const flat = (key, geo, order, lines) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...U, uC: (tint[key] = { value: C('#fff') }) }, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `varying float vD; void main(){ vec4 p = modelViewMatrix*vec4(position,1.); vD=-p.z; gl_Position=projectionMatrix*p; }`,
      fragmentShader: `uniform vec3 uC,uDeep; uniform float uUnder; ${FOG} void main(){ gl_FragColor=vec4(fog(mix(uC,uDeep,uUnder*${lines ? '.8' : '.72'})),1.); }`,
    });
    const m = lines ? new THREE.LineSegments(geo, mat) : new THREE.Mesh(geo, mat);
    m.renderOrder = order; m.frustumCulled = false; world.add(m);
  };
  const plane = new THREE.PlaneGeometry(160000, 160000, 40, 40); plane.rotateX(-Math.PI / 2);
  flat('land', plane, 0);
  const polyGeo = polys => {
    const v = [], ix = [];
    for (const rings of polys) {
      const [o, ...holes] = rings.map(r => undelta(r)), base = v.length / 3;
      for (const p of [o, ...holes].flat()) v.push(p.x, 0, -p.y);
      for (const f of THREE.ShapeUtils.triangulateShape(o, holes)) ix.push(base + f[0], base + f[1], base + f[2]);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); return g;
  };
  flat('water', polyGeo(city.ground.water), 1); flat('park', polyGeo(city.ground.park), 2);
  const lineGeo = ls => {
    const v = [];
    for (const l of ls) { const p = undelta(l); for (let i = 1; i < p.length; i++) v.push(p[i - 1].x, 0, -p[i - 1].y, p[i].x, 0, -p[i].y); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); return g;
  };
  flat('minor', lineGeo(city.streets.minor), 3, true); flat('major', lineGeo(city.streets.major), 4, true); flat('rail', lineGeo(city.streets.rail), 5, true);

  /* buildings: one mesh, 8 bytes a vertex: x*2, height*2, z*2, brightness */
  const B = city.buildings, vert = [], idx = [];
  { let fx = 0, fy = 0, d = 0;
    for (let b = 0; b < B.n.length; b++) {
      fx += B.first[b * 2]; fy += B.first[b * 2 + 1];
      const p = [new THREE.Vector2(fx, fy)];
      for (let k = 1; k < B.n[b]; k++) { const q = p[k - 1]; p.push(new THREE.Vector2(q.x + B.d[d++], q.y + B.d[d++])); }
      const h = B.h[b] * 2, top = vert.length / 4;
      for (const q of p) vert.push(q.x, h, -q.y, 1000);
      for (const f of THREE.ShapeUtils.triangulateShape(p, [])) idx.push(top + f[0], top + f[1], top + f[2]);
      for (let k = 0; k < p.length; k++) {
        const a = p[k], c = p[(k + 1) % p.length], L = Math.hypot(c.x - a.x, c.y - a.y) || 1;
        const s = Math.round(1000 * (.5 + .28 * ((c.y - a.y) / L * -.75 + (c.x - a.x) / L * .66))), i = vert.length / 4; // light from the south-west
        vert.push(a.x, 0, -a.y, s, c.x, 0, -c.y, s, c.x, h, -c.y, s, a.x, h, -a.y, s); idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
      }
    } }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('aP', new THREE.BufferAttribute(new Int16Array(vert), 4)); bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3)); bg.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
  const bm = new THREE.ShaderMaterial({
    uniforms: { ...U, uC: (tint.bld = { value: C('#fff') }), uS: (tint.shade = { value: C('#000') }), uL: (tint.pane = { value: C('#fff') }), uLit: (U.uLit = { value: 1 }) }, transparent: true, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aP; varying float vD,vS,vH; varying vec3 vP; void main(){ vP=aP.xyz*.5; vec4 p=modelViewMatrix*vec4(vP,1.); vD=-p.z; vS=aP.w*.001; vH=aP.y*.5; gl_Position=projectionMatrix*p; }`,
    // lit windows: a grid on each wall, some on, blending to an even glow when too small to see
    fragmentShader: `uniform vec3 uC,uS,uL; uniform float uUnder,uLit; varying float vS,vH; varying vec3 vP; ${FOG}
      float rnd(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){
        float s=vS>.99?1.:vS*(.72+.28*smoothstep(0.,45.,vH)); vec3 c=mix(uS,uC,s);
        vec3 n=cross(dFdx(vP),dFdy(vP)); vec2 g=vec2(dot(vP.xz,normalize(vec2(-n.z,n.x)+1e-6))/6.,vP.y/5.); float w=max(fwidth(g.x),fwidth(g.y));
        if(vS<.99){ vec2 q=fract(g); float on=step(.5,rnd(mod(floor(g),289.)+floor(vP.y/40.)))*step(.22,q.x)*step(q.x,.78)*step(.25,q.y)*step(q.y,.8);
          c=mix(c,uL,mix(on*.95,.13,smoothstep(.3,.9,w))*smoothstep(1.,5.,vH)*uLit); }
        gl_FragColor=vec4(fog(c),1.-.9*uUnder);
      }`,
  });
  const buildings = new THREE.Mesh(bg, bm); buildings.frustumCulled = false; buildings.renderOrder = 10; world.add(buildings);

  /* line ribbons: constant on-screen weight, side by side where lines share track */
  const paths = {}, ribbons = {};
  for (const [k, p] of Object.entries(net.paths)) {
    const n = p.x.length, s = [0], hx = [], hy = [];
    for (let i = 1; i < n; i++) s[i] = s[i - 1] + Math.hypot(p.x[i] - p.x[i - 1], p.y[i] - p.y[i - 1]);
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), L = Math.hypot(p.x[b] - p.x[a], p.y[b] - p.y[a]) || 1; hx[i] = (p.x[b] - p.x[a]) / L; hy[i] = (p.y[b] - p.y[a]) / L; }
    paths[k] = { ...p, s, hx, hy, at: p.stops.map(i => s[i]) };
  }
  const ribbonMat = (color, grow) => new THREE.ShaderMaterial({
    uniforms: { ...U, uC: color, uG: { value: grow }, uA: { value: 1 } }, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aR; uniform float uW,uEx,uG; void main(){ vec3 p=position; float o=(aR.z+.56)*uW*1.1+aR.w*uW*uG; p.x+=aR.x*o; p.z+=aR.y*o; p.y*=uEx; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
    fragmentShader: `uniform vec3 uC; uniform float uA; void main(){ gl_FragColor=vec4(uC,uA); }`,
  });
  const uGl = { value: .34 };
  // soft light each line throws on the city
  const glowMat = color => { const m = ribbonMat(color, 4.2); m.uniforms.uGl = uGl; m.vertexShader = m.vertexShader.replace('attribute vec4 aR;', 'attribute vec4 aR; varying float vE;').replace('void main(){', 'void main(){ vE=aR.w;'); m.fragmentShader = 'uniform vec3 uC; uniform float uA,uGl; varying float vE; void main(){ float k=1.-abs(vE); gl_FragColor=vec4(uC,uA*uGl*k*k); }'; return m; };
  tint.casing = { value: C('#fff') };
  for (const [k, p] of Object.entries(paths)) {
    const line = k.split(':')[0]; if (line === 'JSQ_33_HOB') continue; // overnight pattern runs on the other ribbons
    const v = [], r = [], ix = [];
    for (let i = 0; i < p.x.length; i++) { for (const e of [-1, 1]) { v.push(p.x[i], p.z[i], -p.y[i]); r.push(p.hy[i], p.hx[i], p.lane[i], e); } if (i) { const a = i * 2; ix.push(a - 2, a - 1, a, a - 1, a + 1, a); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(r, 4)); g.setIndex(ix);
    const ms = [new THREE.Mesh(g, glowMat({ value: C(LINES[line].colors[0]) })), new THREE.Mesh(g, ribbonMat(tint.casing, .82)), new THREE.Mesh(g, ribbonMat({ value: C(LINES[line].colors[0]) }, .5))];
    ms.forEach((m, i) => { m.frustumCulled = false; m.renderOrder = i; over.add(m); });
    (ribbons[line] ||= []).push(...ms);
  }

  /* stations */
  const disc = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), stops = {};
  const inkMat = new THREE.MeshBasicMaterial({ depthTest: false, transparent: true }), faceMat = new THREE.MeshBasicMaterial({ depthTest: false, transparent: true });
  const stemPos = [], codes = Object.keys(net.stations);
  for (const k of codes) {
    const s = net.stations[k], g = new THREE.Group();
    const a = new THREE.Mesh(disc, inkMat), b = new THREE.Mesh(disc, faceMat); b.scale.setScalar(.66); a.renderOrder = 4; b.renderOrder = 5; g.add(a, b); over.add(g);
    stops[k] = { g, x: s.x, z: -s.y, d: s.z }; stemPos.push(s.x, 0, -s.y, s.x, s.z, -s.y);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(stemPos, 3));
  const stems = new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ depthTest: false, transparent: true })); stems.renderOrder = 3; stems.frustumCulled = false; over.add(stems);
  const you = new THREE.Mesh(disc, new THREE.MeshBasicMaterial({ color: C('#2f8bff'), depthTest: false, transparent: true })); you.visible = false; you.renderOrder = 6; over.add(you);

  const halo = new THREE.Mesh(new THREE.RingGeometry(.8, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: C('#ffffff'), depthTest: false, transparent: true })); halo.visible = false; halo.renderOrder = 6; over.add(halo);
  const glow = new THREE.Mesh(disc, new THREE.MeshBasicMaterial({ color: C('#ffffff'), depthTest: false, transparent: true, opacity: .3 })); glow.visible = false; glow.renderOrder = 6; over.add(glow);

  /* trains: marked transparent only so they are painted after the ribbons, which are */
  const MAX = 900, box = new THREE.BoxGeometry(1, 1, 1);
  const body = new THREE.InstancedMesh(box, new THREE.MeshLambertMaterial({ color: C('#f3f6f6'), transparent: true }), MAX);
  const roof = new THREE.InstancedMesh(box, new THREE.MeshLambertMaterial({ transparent: true }), MAX);
  const glass = new THREE.InstancedMesh(box, new THREE.MeshLambertMaterial({ color: C('#1a2023'), transparent: true }), MAX);
  for (const m of [body, roof, glass]) { m.frustumCulled = false; m.renderOrder = 7; over.add(m); }
  over.add(new THREE.AmbientLight('#fff', 2.1)); const sun = new THREE.DirectionalLight('#fff', 1.6); sun.position.set(-.5, 1, .6); over.add(sun);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler();

  /* camera: ground target, distance, yaw, pitch from straight down */
  const view = { x: 0, y: 0, dist: 5000, yaw: 0, pitch: .8 }, goal = { ...view };
  let under = 0, underGoal = 0, W = 1, H = 1, pal = PALS.light; const sky = new THREE.Color();
  const place = () => {
    const sp = Math.sin(view.pitch), cp = Math.cos(view.pitch);
    cam.position.set(view.x + Math.sin(view.yaw) * sp * view.dist, cp * view.dist, -view.y + Math.cos(view.yaw) * sp * view.dist);
    cam.up.set(-Math.sin(view.yaw), 0, -Math.cos(view.yaw)); if (view.pitch > .05) cam.up.set(0, 1, 0);
    cam.lookAt(view.x, 0, -view.y); cam.near = view.dist * .04; cam.far = view.dist * 12 + 30000; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  };
  const ray = new THREE.Raycaster(), ground = new THREE.Plane(UP, 0), nd = new THREE.Vector2();
  faceMat.color.copy(C('#ffffff')); stems.material.color.copy(C('#ffffff'));
  let sharp = 2;
  const api = {
    lighter() { sharp = 1; api.resize(); },
    paths, view, goal, stops,
    theme(name) {
      pal = PALS[name]; for (const k in tint) tint[k].value.copy(C(pal[k]));
      sky.copy(C(pal.sky)); U.uDeep.value.copy(C(pal.under)); inkMat.color.copy(C(pal.ink)); halo.material.color.copy(C(pal.ring)); glow.material.color.copy(C(pal.ring)); U.uLit.value = pal.lit; uGl.value = pal.glow;
    },
    resize() { W = canvas.clientWidth; H = canvas.clientHeight; gl.setPixelRatio(Math.min(devicePixelRatio, sharp)); gl.setSize(W, H, false); cam.aspect = W / H; place(); },
    nudge: () => place(),
    pad(x, y) { cam.setViewOffset(W, H, -x, y, W, H); },
    underground(on) { if (on !== undefined) underGoal = on ? 1 : 0; return underGoal; },
    highlight(line) { for (const k in ribbons) ribbons[k].forEach(m => { m.material.uniforms.uA.value = !line || line === k || (line === 'JSQ_33_HOB' && (k === 'JSQ_33' || k === 'HOB_33')) ? 1 : .12; }); },
    mark(q) { // pulsing ring under the tracked train
      halo.visible = glow.visible = !!q; if (!q) return;
      const base = Math.max(75, view.dist * .032), k = q.t % 2 / 2; for (const m of [halo, glow]) m.position.set(q.x, q.h, q.z);
      glow.scale.setScalar(base); halo.scale.setScalar(base * (q.t ? 1 + k * .9 : 1)); halo.material.opacity = q.t ? 1 - k : 1;
    },
    you(p) { you.visible = !!p; if (p) you.position.set(p.x, 0, -p.y); },
    pick(px, py) { nd.set(px / W * 2 - 1, 1 - py / H * 2); ray.setFromCamera(nd, cam); const p = ray.ray.intersectPlane(ground, V); return p && p.distanceTo(cam.position) < view.dist * 8 ? { x: p.x, y: -p.z } : null; },
    project(x, h, z) { V.set(x, h, z).project(cam); return { x: (V.x + 1) / 2 * W, y: (1 - V.y) / 2 * H, on: V.z < 1 && Math.abs(V.x) < 1.15 && Math.abs(V.y) < 1.15 }; },
    station(k) { const s = stops[k]; return api.project(s.x, s.d * U.uEx.value, s.z); },
    // world position at a distance along a path, on the lane its ribbon uses
    at(path, s) {
      const p = paths[path]; s = Math.max(0, Math.min(p.s.at(-1), s));
      let a = 0, b = p.s.length - 1; while (b - a > 1) { const m = (a + b) >> 1; p.s[m] <= s ? a = m : b = m; }
      const f = (s - p.s[a]) / (p.s[b] - p.s[a] || 1), L = q => q[a] + (q[b] - q[a]) * f, hx = L(p.hx), hy = L(p.hy), o = (L(p.lane) + .56) * U.uW.value * 1.1;
      return { x: L(p.x) + hy * o, z: -L(p.y) + hx * o, h: L(p.z) * U.uEx.value, hx, hy, slope: (p.z[b] - p.z[a]) / (p.s[b] - p.s[a] || 1) * U.uEx.value };
    },
    frame(dt, trains, focus, still) {
      const k = still ? 1 : 1 - Math.exp(-dt * 9);
      for (const f of ['x', 'y', 'yaw', 'pitch']) view[f] += (goal[f] - view[f]) * k; view.dist *= (goal.dist / view.dist) ** k;
      under += (underGoal - under) * (still ? 1 : 1 - Math.exp(-dt * 4)); if (Math.abs(under - underGoal) < .002) under = underGoal;
      U.uUnder.value = under; U.uSky.value.copy(sky).lerp(U.uDeep.value, under * .8); gl.setClearColor(U.uSky.value); U.uEx.value = under * EXAG; U.uW.value = Math.max(3.4, view.dist * .0036 * Math.min(1.5, Math.max(1, 900 / H)));
      U.uFog.value.set(view.dist * 1.5 + 2500, view.dist * 4.5 + 8000); bm.depthWrite = under < .5; place();
      const w = U.uW.value;
      for (const c of codes) { const s = stops[c]; s.g.position.set(s.x, s.d * U.uEx.value, s.z); s.g.scale.setScalar(w * (c === focus ? 2.7 : 1.9)); }
      stems.scale.y = Math.max(1e-4, U.uEx.value); stems.visible = under > .02; you.scale.setScalar(w * 2);
      const far = view.dist > 3200, wide = Math.max(2.9, w * (far ? 1.75 : 1.4)), len = 15.5 * Math.min(2.4, Math.max(1, (wide / 2.9) ** .5)), tall = Math.min(wide * 1.1, 3.7 * (wide / 2.9) ** .75);
      body.material.color.copy(C(under > .5 ? '#ffffff' : far ? pal.train : pal.near)); // seen from far off, trains are one solid shade around their line colour
      let n = 0;
      for (const t of trains) {
        const L = LINES[t.line];
        for (let c = 0; c < L.cars && n < MAX; c++) {
          const s = t.s + (L.cars / 2 - c - .5) * len; if (s < 0 && c) break;
          const q = api.at(t.path, s), a = Math.atan2(q.hy, q.hx), lift = t.id === t.follow ? 1.25 : 1;
          E.set(0, a, Math.atan(q.slope), 'YXZ'); Q.setFromEuler(E);
          const put = (m, l, h, wd, y) => { V.set(q.x, q.h + y, q.z); S.set(l, h, wd); m.setMatrixAt(n, M.compose(V, Q, S)); };
          put(body, len * (far ? 1.02 : .94), tall, wide * lift, tall / 2); put(glass, far ? 0 : len * .8, tall * .3, wide * lift * 1.03, tall * .62); put(roof, len * (far ? 1.02 : .86), tall * .2, wide * .62 * lift, tall * 1.08);
          roof.setColorAt(n, C(L.colors[c % L.colors.length])); n++;
        }
      }
      for (const m of [body, roof, glass]) { m.count = n; m.instanceMatrix.needsUpdate = true; } if (roof.instanceColor) roof.instanceColor.needsUpdate = true;
      gl.clear(); gl.render(world, cam); gl.clearDepth(); gl.render(over, cam);
    },
  };
  return api;
}
export const along = (p, tr, t) => { const l = locate(tr, t); return p.at[l.leg] + (p.at[l.leg + 1] - p.at[l.leg]) * l.f; };
