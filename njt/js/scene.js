import * as THREE from '../../vendor/three.module.min.js';
import { LINES } from './trains.js';

const PAL = { sky: '#66748f', land: '#7a8396', water: '#4f7093', park: '#64796f', major: '#a3adc0', minor: '#8b94a7', street: '#838da1', rail: '#5f6779', bld: '#99a2b5', shade: '#565e70', under: '#2b3140', casing: '#2a303d', ink: '#171b24' };
const C = h => new THREE.Color(h).convertLinearToSRGB(); // shaders below write sRGB directly

const FOG = `uniform vec3 uSky; uniform vec2 uFog; varying float vD; vec3 fog(vec3 c){ return mix(c, uSky, smoothstep(uFog.x, uFog.y, vD)); }`;
const undelta = (a, q = 1) => { const p = []; let x = 0, y = 0; for (let i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; p.push(new THREE.Vector2(x * q, y * q)); } return p; };

export function createScene(canvas, net, city) {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  gl.outputColorSpace = THREE.LinearSRGBColorSpace; gl.autoClear = false;
  const world = new THREE.Scene(), over = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(38, 1, 10, 600000);
  const U = { uSky: { value: C('#fff') }, uFog: { value: new THREE.Vector2(1, 2) }, uW: { value: 10 } };

  /* ground: flat layers painted in order, no depth */
  const tint = {};
  const flat = (key, geo, order, lines) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...U, uC: (tint[key] = { value: C('#fff') }) }, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `varying float vD; void main(){ vec4 p = modelViewMatrix*vec4(position,1.); vD=-p.z; gl_Position=projectionMatrix*p; }`,
      fragmentShader: `uniform vec3 uC; ${FOG} void main(){ gl_FragColor=vec4(fog(uC),1.); }`,
    });
    const m = lines ? new THREE.LineSegments(geo, mat) : new THREE.Mesh(geo, mat);
    m.renderOrder = order; m.frustumCulled = false; world.add(m); return m;
  };
  const plane = new THREE.PlaneGeometry(1600000, 1600000, 60, 60); plane.rotateX(-Math.PI / 2);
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
  // open sea past the edge of the mapped area, roughly
  const sea = [[48000, -15000, 48000, -172100, -57000, -172100, -75000, -198000, -75000, -7e5, 7e5, -7e5, 7e5, 90000], [-113000, -171900, -88000, -171900, -78000, -199000, -76000, -7e5, -105000, -7e5, -92000, -215000]].map(p => [p.map((v, i) => i < 2 ? v : v - p[i - 2])]);
  flat('water', polyGeo([...city.ground.water, ...sea]), 1); flat('park', polyGeo(city.ground.park), 2);
  const lineGeo = ls => {
    const v = [];
    for (const l of ls) { const p = undelta(l); for (let i = 1; i < p.length; i++) v.push(p[i - 1].x, 0, -p[i - 1].y, p[i].x, 0, -p[i].y); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); return g;
  };
  const street = flat('street', lineGeo(city.streets.street), 3, true), minor = flat('minor', lineGeo(city.streets.minor), 3, true); flat('major', lineGeo(city.streets.major), 4, true); flat('rail', lineGeo(city.streets.rail), 5, true);

  /* buildings: one mesh per station area, 8 bytes a vertex: x*2, height*2, z*2, brightness */
  const bm = new THREE.ShaderMaterial({
    uniforms: { ...U, uC: (tint.bld = { value: C('#fff') }), uS: (tint.shade = { value: C('#000') }) }, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aP; varying float vD,vS,vH; void main(){ vec4 p=modelViewMatrix*vec4(aP.xyz*.5,1.); vD=-p.z; vS=aP.w*.001; vH=aP.y*.5; gl_Position=projectionMatrix*p; }`,
    fragmentShader: `uniform vec3 uC,uS; varying float vS,vH; ${FOG} void main(){ float s=vS>.99?1.:vS*(.72+.28*smoothstep(0.,45.,vH)); gl_FragColor=vec4(fog(mix(uS,uC,s)),1.); }`,
  });
  const town = new THREE.Group(); world.add(town);
  function addBuildings(B, k) { // k: units per half metre
    const vert = [], idx = []; let fx = 0, fy = 0, d = 0, reach = 0;
    for (let b = 0; b < B.n.length; b++) {
      fx += B.first[b * 2] * k; fy += B.first[b * 2 + 1] * k; reach = Math.max(reach, Math.hypot(fx, fy));
      const p = [new THREE.Vector2(fx, fy)];
      for (let i = 1; i < B.n[b]; i++) { const q = p[i - 1]; p.push(new THREE.Vector2(q.x + B.d[d++] * k, q.y + B.d[d++] * k)); }
      const h = B.h[b] * 2, top = vert.length / 4;
      for (const q of p) vert.push(q.x, h, -q.y, 1000);
      for (const f of THREE.ShapeUtils.triangulateShape(p, [])) idx.push(top + f[0], top + f[1], top + f[2]);
      for (let i = 0; i < p.length; i++) {
        const a = p[i], c = p[(i + 1) % p.length], L = Math.hypot(c.x - a.x, c.y - a.y) || 1;
        const s = Math.round(1000 * (.5 + .28 * ((c.y - a.y) / L * -.75 + (c.x - a.x) / L * .66))), j = vert.length / 4; // light from the south-west
        vert.push(a.x, 0, -a.y, s, c.x, 0, -c.y, s, c.x, h, -c.y, s, a.x, h, -a.y, s); idx.push(j, j + 1, j + 2, j, j + 2, j + 3);
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('aP', new THREE.BufferAttribute(new Int16Array(vert), 4)); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), reach / 2 + 700); const [x, y] = B.at || [0, 0], m = new THREE.Mesh(g, bm); m.position.set(x, 0, -y); m.renderOrder = 10; town.add(m);
  }

  /* line ribbons: constant on-screen weight, side by side where lines share track */
  const ribbons = {}, shapes = [], GAP = 1.75; // space between neighbouring lines, in line widths
  function build(p) {
    const q = undelta(p.p), n = q.length, x = q.map(v => v.x), y = q.map(v => v.y), s = [0], hx = [], hy = [];
    for (let i = 1; i < n; i++) s[i] = s[i - 1] + Math.hypot(x[i] - x[i - 1], y[i] - y[i - 1]);
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), L = Math.hypot(x[b] - x[a], y[b] - y[a]) || 1; hx[i] = (x[b] - x[a]) / L; hy[i] = (y[b] - y[a]) / L; }
    return { x, y, s, hx, hy, lane: p.n };
  }
  const shapeOf = i => (shapes[i] ||= build(net.shapes[i])); // unpacked when a train first uses it
  const ribbonMat = (color, grow) => new THREE.ShaderMaterial({
    uniforms: { ...U, uC: color, uG: { value: grow }, uA: { value: 1 } }, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aR; uniform float uW,uG; void main(){ vec3 p=position; float o=aR.z*uW*${GAP.toFixed(2)}+aR.w*uW*uG; p.x+=aR.x*o; p.z+=aR.y*o; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
    fragmentShader: `uniform vec3 uC; uniform float uA; void main(){ gl_FragColor=vec4(uC,uA); }`,
  });
  tint.casing = { value: C('#fff') };
  for (const piece of net.draw) {
    const p = build(piece), line = piece.l, v = [], r = [], ix = [];
    for (let i = 0; i < p.x.length; i++) { for (const e of [-1, 1]) { v.push(p.x[i], 0, -p.y[i]); r.push(p.hy[i], p.hx[i], p.lane[i], e); } if (i) { const a = i * 2; ix.push(a - 2, a - 1, a, a - 1, a + 1, a); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(r, 4)); g.setIndex(ix);
    const ms = [new THREE.Mesh(g, ribbonMat(tint.casing, 1.12)), new THREE.Mesh(g, ribbonMat({ value: C(LINES[line].color) }, .78))];
    ms.forEach((m, i) => { m.frustumCulled = false; m.renderOrder = i + 1; over.add(m); });
    (ribbons[line] ||= []).push(...ms);
  }

  /* stations */
  const disc = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), stops = {};
  const inkMat = new THREE.MeshBasicMaterial({ depthTest: false, transparent: true }), faceMat = new THREE.MeshBasicMaterial({ depthTest: false, transparent: true });
  net.stations.forEach((s, k) => {
    const g = new THREE.Group(), a = new THREE.Mesh(disc, inkMat), b = new THREE.Mesh(disc, faceMat); b.scale.setScalar(.66); a.renderOrder = 4; b.renderOrder = 5; g.add(a, b); over.add(g);
    g.position.set(s.x, 0, -s.y); stops[k] = { g, x: s.x, z: -s.y, big: s.lines.length > 2 };
  });
  const you = new THREE.Mesh(disc, new THREE.MeshBasicMaterial({ color: C('#2f8bff'), depthTest: false, transparent: true })); you.visible = false; you.renderOrder = 6; over.add(you);

  const halo = new THREE.Mesh(new THREE.RingGeometry(.8, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: C('#ffffff'), depthTest: false, transparent: true })); halo.visible = false; halo.renderOrder = 6; over.add(halo);
  const glow = new THREE.Mesh(disc, new THREE.MeshBasicMaterial({ color: C('#ffffff'), depthTest: false, transparent: true, opacity: .22 })); glow.visible = false; glow.renderOrder = 6; over.add(glow);

  /* trains: marked transparent only so they are painted after the ribbons, which are */
  const MAX = 1600, box = new THREE.BoxGeometry(1, 1, 1);
  const body = new THREE.InstancedMesh(box, new THREE.MeshLambertMaterial({ color: C('#f3f6f6'), transparent: true }), MAX);
  const roof = new THREE.InstancedMesh(box, new THREE.MeshLambertMaterial({ transparent: true }), MAX);
  const glass = new THREE.InstancedMesh(box, new THREE.MeshLambertMaterial({ color: C('#1a2023'), transparent: true }), MAX);
  for (const m of [body, roof, glass]) { m.frustumCulled = false; m.renderOrder = 7; over.add(m); }
  over.add(new THREE.AmbientLight('#fff', 2.1)); const sun = new THREE.DirectionalLight('#fff', 1.6); sun.position.set(-.5, 1, .6); over.add(sun);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler();

  /* camera: ground target, distance, yaw, pitch from straight down */
  const view = { x: 0, y: 0, dist: 5000, yaw: 0, pitch: .8 }, goal = { ...view };
  let W = 1, H = 1;
  const place = () => {
    const sp = Math.sin(view.pitch), cp = Math.cos(view.pitch);
    cam.position.set(view.x + Math.sin(view.yaw) * sp * view.dist, cp * view.dist, -view.y + Math.cos(view.yaw) * sp * view.dist);
    cam.up.set(-Math.sin(view.yaw), 0, -Math.cos(view.yaw)); if (view.pitch > .05) cam.up.set(0, 1, 0);
    cam.lookAt(view.x, 0, -view.y); cam.near = view.dist * .04; cam.far = view.dist * 12 + 30000; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  };
  const ray = new THREE.Raycaster(), ground = new THREE.Plane(UP, 0), nd = new THREE.Vector2();
  for (const k in tint) tint[k].value.copy(C(PAL[k]));
  U.uSky.value.copy(C(PAL.sky)); gl.setClearColor(C(PAL.sky)); inkMat.color.copy(C(PAL.ink)); faceMat.color.copy(C('#ffffff'));
  let sharp = 2;
  const api = {
    lighter() { sharp = 1; api.resize(); },
    shapeOf, view, goal, stops, addBuildings,
    resize() { W = canvas.clientWidth; H = canvas.clientHeight; gl.setPixelRatio(Math.min(devicePixelRatio, sharp)); gl.setSize(W, H, false); cam.aspect = W / H; place(); },
    nudge: () => place(),
    pad(x, y) { cam.setViewOffset(W, H, -x, y, W, H); },
    highlight(line) { for (const k in ribbons) ribbons[k].forEach(m => { m.material.uniforms.uA.value = !line || line === k ? 1 : .12; }); },
    mark(q) { // pulsing ring under the tracked train
      halo.visible = glow.visible = !!q; if (!q) return;
      const base = Math.max(75, view.dist * .032), k = q.t % 2 / 2; for (const m of [halo, glow]) m.position.set(q.x, 0, q.z);
      glow.scale.setScalar(base); halo.scale.setScalar(base * (q.t ? 1 + k * .9 : 1)); halo.material.opacity = q.t ? 1 - k : 1;
    },
    you(p) { you.visible = !!p; if (p) you.position.set(p.x, 0, -p.y); },
    pick(px, py) { nd.set(px / W * 2 - 1, 1 - py / H * 2); ray.setFromCamera(nd, cam); const p = ray.ray.intersectPlane(ground, V); return p && p.distanceTo(cam.position) < view.dist * 8 ? { x: p.x, y: -p.z } : null; },
    project(x, h, z) { V.set(x, h, z).project(cam); return { x: (V.x + 1) / 2 * W, y: (1 - V.y) / 2 * H, on: V.z < 1 && Math.abs(V.x) < 1.15 && Math.abs(V.y) < 1.15 }; },
    station(k) { const s = stops[k]; return api.project(s.x, 0, s.z); },
    // world position at a distance along a shape, on its line's lane and a little to the right, so trains can pass
    at(shape, s) {
      const p = shapeOf(shape); s = Math.max(0, Math.min(p.s.at(-1), s));
      let a = 0, b = p.s.length - 1; while (b - a > 1) { const m = (a + b) >> 1; p.s[m] <= s ? a = m : b = m; }
      const f = (s - p.s[a]) / (p.s[b] - p.s[a] || 1), L = q => q[a] + (q[b] - q[a]) * f, hx = L(p.hx), hy = L(p.hy), o = (L(p.lane) * GAP + .4) * U.uW.value;
      return { x: L(p.x) + hy * o, z: -L(p.y) + hx * o, hx, hy };
    },
    frame(dt, trains, focus, still) {
      const k = still ? 1 : 1 - Math.exp(-dt * 9);
      for (const f of ['x', 'y', 'yaw', 'pitch']) view[f] += (goal[f] - view[f]) * k; view.dist *= (goal.dist / view.dist) ** k;
      const z = Math.min(1, Math.max(0, Math.log(view.dist / 15000) / 2.2)); // thinner lines from far off, so shared track stays readable
      U.uW.value = Math.max(2.6, view.dist * (.0034 - .0015 * z) * Math.min(1.5, Math.max(1, 900 / H)));
      U.uFog.value.set(view.dist * 1.5 + 2500, view.dist * 4.5 + 8000); place();
      town.visible = view.dist < 14000; street.visible = view.dist < 16000; minor.visible = view.dist < 60000;
      const w = U.uW.value;
      const small = view.dist > 45000; for (const c in stops) { const s = stops[c]; s.g.scale.setScalar(w * (+c === focus ? 3 : small ? (s.big ? 2.3 : 1.45) : 2)); }
      you.scale.setScalar(w * 2);
      // close up, trains are life size; from far off each is a short white bar around its line colour, big enough to see and tap
      const far = view.dist > 3200, wide = Math.max(3.1, w * (far ? 1.75 + z * 1.1 : 1.4)), tall = Math.min(wide * 1.1, 4.4 * (wide / 3.1) ** .75);
      body.material.color.copy(C(far ? '#ffffff' : '#f3f6f6'));
      let n = 0;
      for (const t of trains) {
        const L = LINES[t.line], real = L.cars * 25.9, total = Math.max(real, wide * 2.6), cars = view.dist > 9000 ? 3 : L.cars, len = total / cars, lift = t.mine ? 1.25 : 1; t.len = total;
        for (let c = 0; c < cars && n < MAX; c++) {
          const q = api.at(t.shape, t.s + (cars / 2 - c - .5) * len), a = Math.atan2(q.hy, q.hx);
          E.set(0, a, 0, 'YXZ'); Q.setFromEuler(E);
          const put = (m, l, h, wd, y) => { V.set(q.x, y, q.z); S.set(l, h, wd); m.setMatrixAt(n, M.compose(V, Q, S)); };
          put(body, len * (far ? 1.02 : .95), tall, wide * lift, tall / 2); put(glass, far ? 0 : len * .8, tall * .28, wide * lift * 1.03, tall * .64); put(roof, len * (far ? 1.02 : .88), tall * .2, wide * .62 * lift, tall * 1.08);
          roof.setColorAt(n, C(L.color)); n++;
        }
      }
      for (const m of [body, roof, glass]) { m.count = n; m.instanceMatrix.needsUpdate = true; } if (roof.instanceColor) roof.instanceColor.needsUpdate = true;
      gl.clear(); gl.render(world, cam); gl.clearDepth(); gl.render(over, cam);
    },
  };
  return api;
}
