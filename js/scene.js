import * as THREE from '../vendor/three.module.min.js';
import { LINES, TINTS, locate } from './trains.js';
import { createStations, LOOKS } from './stations.js';
import { createResort, SHOP } from './resort.js';
import { createParks } from './parks.js';
import { createRuns, spot as rideSpot, trainsOf, RUNS, BUSMAP } from './rideruns.js';
import { createHotels } from './hotels.js';
import { createSkyway } from './gondola.js';
import { createFireworks } from './fireworks.js';
import { createSanta } from './santa.js';
import { createSky } from './sky.js';
import { createParade, nearStreet } from './parade.js';
import { createGate } from './race.js';
import { createTractor, LONG as TRACTOR } from './tractor.js';
import { createPeople } from './people.js';
import { createFleet, material } from './njcars.js';
import { createCrews } from './street.js';
import { createApart } from './apart.js';
import { carShapes, carMaterial, glowMaterial, KINDS, SHAPES, SIGNS, BADGES } from './cars.js';

const PALS = {
  dark: { sky: '#2b2c58', land: '#23274a', water: '#0d1534', park: '#1f3b45', major: '#555c94', minor: '#363c69', rail: '#4a5080', bld: '#363d6e', shade: '#12162f', under: '#0b0d1e', casing: '#0a0d1f', ink: '#0a0d1f', train: '#ffffff', ring: '#ffffff', pane: '#ffcb80', lit: 1, glow: .34 },
  show: { sky: '#0a0d20', land: '#141a33', water: '#0a1230', park: '#13282f', major: '#3a4170', minor: '#252b4c', rail: '#333960', bld: '#2a3058', shade: '#0d1024', under: '#0b0d1e', casing: '#0a0d1f', ink: '#0a0d1f', train: '#ffffff', ring: '#ffffff', pane: '#ffcb80', lit: 1, glow: .34 }, // the dark palette, darker still: a sky for fireworks
  light: { sky: '#dce6ea', land: '#ece8de', water: '#9cc3da', park: '#c4d9b3', major: '#ffffff', minor: '#faf8f2', rail: '#c8c2b4', bld: '#fffefa', shade: '#a39d90', under: '#0b0d1e', casing: '#ffffff', ink: '#16181d', train: '#16181d', ring: '#16181d', pane: '#7f97aa', lit: .45, glow: .2 },
};
const C = h => new THREE.Color(h).convertLinearToSRGB(); // shaders below write sRGB directly
const EXAG = 7; // how much deeper than life the tunnels are drawn in the underground view

const FOG = `uniform vec3 uSky; uniform vec2 uFog; varying float vD; vec3 fog(vec3 c){ return mix(c, uSky, smoothstep(uFog.x, uFog.y, vD)); }`;
const undelta = (a, q = 1) => { const p = []; let x = 0, y = 0; for (let i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; p.push(new THREE.Vector2(x * q, y * q)); } return p; };

export function createScene(canvas, net, city) {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  gl.outputColorSpace = THREE.LinearSRGBColorSpace; gl.autoClear = false;
  const world = new THREE.Scene(), over = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(38, 1, 10, 600000);
  const U = { uSky: { value: C('#fff') }, uFog: { value: new THREE.Vector2(1, 2) }, uUnder: { value: 0 }, uDeep: { value: C('#000') }, uW: { value: 10 }, uSlim: { value: 1 }, uEx: { value: 0 }, uSpot: { value: new THREE.Vector4(0, 0, 1, 0) }, uFlash: { value: new THREE.Vector3() } };

  /* ground: flat layers painted in order, no depth */
  const tint = {};
  const flat = (key, geo, order, lines) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...U, uC: (tint[key] ||= { value: C('#fff') }) }, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `varying float vD; void main(){ vec4 p = modelViewMatrix*vec4(position,1.); vD=-p.z; gl_Position=projectionMatrix*p; }`,
      fragmentShader: `uniform vec3 uC,uDeep; uniform float uUnder; ${FOG} void main(){ gl_FragColor=vec4(fog(mix(uC,uDeep,uUnder*${lines ? '.8' : '.72'})),1.); }`,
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
  flat('water', polyGeo(city.ground.water), 1); flat('park', polyGeo(city.ground.park), 2);
  const lineGeo = ls => {
    const v = [];
    for (const l of ls) { const p = undelta(l); for (let i = 1; i < p.length; i++) v.push(p[i - 1].x, 0, -p[i - 1].y, p[i].x, 0, -p[i].y); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); return g;
  };
  const lanes = [], lane2 = m => (lanes.push(m), m); // the streets, to find the nearest one
  const near = [lane2(flat('minor', lineGeo(city.streets.minor), 3, true))], local = []; lane2(flat('major', lineGeo(city.streets.major), 4, true)); flat('rail', lineGeo(city.streets.rail), 5, true);

  /* buildings: 8 bytes a vertex: x*2, height*2, z*2, brightness */
  const bm = new THREE.ShaderMaterial({
    uniforms: { ...U, uC: (tint.bld = { value: C('#fff') }), uS: (tint.shade = { value: C('#000') }), uL: (tint.pane = { value: C('#fff') }), uLit: (U.uLit = { value: 1 }), uCut: (U.uCut = { value: 0 }) }, transparent: true, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aP; attribute vec2 aM,aU; uniform vec4 uSpot; varying float vD,vS,vH,vF,vU; varying vec3 vP; void main(){ vP=aP.xyz*.5; vU=aU.x*.5; // how far along its wall vec2 mid=(modelMatrix*vec4(aM.x*.5,0.,aM.y*.5,1.)).xz; vF=uSpot.w*(1.-smoothstep(uSpot.z,uSpot.z*1.7,distance(mid,uSpot.xy))); vP.y=mix(vP.y,min(vP.y,.25),vF); // low around the station being shown
      vec4 p=modelViewMatrix*vec4(vP,1.); vD=-p.z; vS=aP.w*.001; vH=vP.y; gl_Position=projectionMatrix*p; }`,
    // lit windows: a grid on each wall, some on, blending to an even glow when too small to see
    fragmentShader: `uniform vec3 uC,uS,uL; uniform float uUnder,uLit,uCut; varying float vS,vH,vF,vU; varying vec3 vP; ${FOG}
      float rnd(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){
        if(vD<uCut) discard; // tall buildings right in front of the camera don't block a train you are following
        float s=vS>.99?1.:vS*(.72+.28*smoothstep(0.,45.,vH)); vec3 c=mix(uS,uC,s);
        vec2 g=vec2(vU/6.,vP.y/5.); float w=max(fwidth(g.x),fwidth(g.y));
        if(vS<.99){ vec2 q=fract(g); float on=step(.5,rnd(mod(floor(g),289.)+floor(vP.y/40.)))*step(.22,q.x)*step(q.x,.78)*step(.25,q.y)*step(q.y,.8);
          c=mix(c,uL,mix(on*.95,.13,smoothstep(.3,.9,w))*smoothstep(1.,5.,vH)*uLit); }
        c=mix(c,mix(uS,uC,.32),.8*vF);
        gl_FragColor=vec4(fog(c),1.-.9*uUnder);
      }`,
  });
  const town = new THREE.Group(); world.add(town);
  const inside = ([x, y], p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i].y > y) !== (p[j].y > y) && x < (p[j].x - p[i].x) * (y - p[i].y) / (p[j].y - p[i].y) + p[i].x) c = !c; return c; };
  const blocks = new Map(), block = (x, y) => Math.floor(x / 150) + ',' + Math.floor(y / 150); // how many buildings stand in each 150 metre square
  function addBuildings(B, k, gone = [], home = town) { // k: units per half metre. gone: points whose buildings are left out, or a function that says which ones are
    const vert = [], mid = [], idx = [], along = []; let fx = 0, fy = 0, d = 0, reach = 0;
    for (let b = 0; b < B.n.length; b++) {
      fx += B.first[b * 2] * k; fy += B.first[b * 2 + 1] * k; reach = Math.max(reach, Math.hypot(fx, fy));
      const p = [new THREE.Vector2(fx, fy)];
      for (let i = 1; i < B.n[b]; i++) { const q = p[i - 1]; p.push(new THREE.Vector2(q.x + B.d[d++] * k, q.y + B.d[d++] * k)); }
      if (gone.call ? gone(p) : gone.some(g => inside(g, p))) continue; if (home === town) { const c = block((B.at?.[0] || 0) + fx, (B.at?.[1] || 0) + fy); blocks.set(c, (blocks.get(c) || 0) + 1); }
      const h = B.h[b] * 2, top = vert.length / 4, mx = p.reduce((s, q) => s + q.x, 0) / p.length, my = -p.reduce((s, q) => s + q.y, 0) / p.length; for (let i = 0; i < p.length * 5; i++) mid.push(mx, my);
      for (const q of p) { vert.push(q.x, h, -q.y, 1000); along.push(0, 0); }
      for (const f of THREE.ShapeUtils.triangulateShape(p, [])) idx.push(top + f[0], top + f[1], top + f[2]);
      for (let i = 0; i < p.length; i++) {
        const a = p[i], c = p[(i + 1) % p.length], L = Math.hypot(c.x - a.x, c.y - a.y) || 1;
        const s = Math.round(1000 * (.5 + .28 * ((c.y - a.y) / L * -.75 + (c.x - a.x) / L * .66))), j = vert.length / 4; // light from the south-west
        const u = ((b * 13 + i * 7) % 400) * 12, U1 = Math.min(65535, u + Math.round(L)); vert.push(a.x, 0, -a.y, s, c.x, 0, -c.y, s, c.x, h, -c.y, s, a.x, h, -a.y, s); along.push(u, 0, U1, 0, U1, 0, u, 0); idx.push(j, j + 1, j + 2, j, j + 2, j + 3);
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('aP', new THREE.BufferAttribute(new Int16Array(vert), 4)); g.setAttribute('aM', new THREE.BufferAttribute(new Int16Array(mid), 2)); g.setAttribute('aU', new THREE.BufferAttribute(new Uint16Array(along), 2)); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), reach / 2 + 700); const [x, y] = B.at || [0, 0], m = new THREE.Mesh(g, bm); m.position.set(x, 0, -y); m.renderOrder = 10; home.add(m);
  }
  addBuildings(city.buildings, 1, Object.entries(LOOKS).flatMap(([k, L]) => (L.gone || []).map(([x, y]) => [(net.stations[k].x + x) * 2, (net.stations[k].y + y) * 2])));

  /* line ribbons: constant on-screen weight, side by side where lines share track */
  const paths = {}, ribbons = []; // ribbons: { lines, ms }, the lines drawn by a set of meshes
  for (const [k, p] of Object.entries(net.paths)) {
    const n = p.x.length, s = [0], hx = [], hy = [];
    for (let i = 1; i < n; i++) s[i] = s[i - 1] + Math.hypot(p.x[i] - p.x[i - 1], p.y[i] - p.y[i - 1]);
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), L = Math.hypot(p.x[b] - p.x[a], p.y[b] - p.y[a]) || 1; hx[i] = (p.x[b] - p.x[a]) / L; hy[i] = (p.y[b] - p.y[a]) / L; }
    paths[k] = { ...p, s, hx, hy, at: p.stops.map(i => s[i]) };
  }
  const ribbonMat = (color, grow, snug = 0, floor = 0) => new THREE.ShaderMaterial({ // snug: close up, the line runs right down the middle of the track
    defines: { SNUG: snug.toFixed(2), FLOOR: floor.toFixed(2) }, uniforms: { ...U, uC: color, uG: { value: grow }, uA: { value: 1 } }, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aR; uniform float uW,uEx,uG,uSlim; void main(){ vec3 p=position; float o=(aR.z+.56)*max(FLOOR,uW-SNUG)*1.1+aR.w*uW*uG*uSlim; p.x+=aR.x*o; p.z+=aR.y*o; p.y*=uEx; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
    fragmentShader: `uniform vec3 uC; uniform float uA; void main(){ gl_FragColor=vec4(uC,uA); }`,
  });
  const uGl = { value: .34 };
  // soft light each line throws on the city
  const glowMat = (color, snug, floor) => { const m = ribbonMat(color, 4.2, snug, floor); m.uniforms.uGl = uGl; m.vertexShader = m.vertexShader.replace('attribute vec4 aR;', 'attribute vec4 aR; varying float vE;').replace('void main(){', 'void main(){ vE=aR.w;'); m.fragmentShader = 'uniform vec3 uC; uniform float uA,uGl; varying float vE; void main(){ float k=1.-abs(vE); gl_FragColor=vec4(uC,uA*uGl*k*k); }'; return m; };
  tint.casing = { value: C('#fff') };
  for (const [k, p] of Object.entries(paths)) {
    const line = k.split(':')[0]; if (line === 'JSQ_33_HOB') continue; // overnight pattern runs on the other ribbons
    const v = [], r = [], ix = [];
    for (let i = 0; i < p.x.length; i++) { for (const e of [-1, 1]) { v.push(p.x[i], p.z[i], -p.y[i]); r.push(p.hy[i], p.hx[i], p.lane[i], e); } if (i) { const a = i * 2; ix.push(a - 2, a - 1, a, a - 1, a + 1, a); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(r, 4)); g.setIndex(ix);
    const ms = [new THREE.Mesh(g, glowMat({ value: C(LINES[line].colors[0]) })), new THREE.Mesh(g, ribbonMat(tint.casing, .82)), new THREE.Mesh(g, ribbonMat({ value: C(LINES[line].colors[0]) }, .5))];
    ms.forEach((m, i) => { m.frustumCulled = false; m.renderOrder = i; over.add(m); });
    ribbons.push({ lines: line === 'JSQ_33' || line === 'HOB_33' ? [line, 'JSQ_33_HOB'] : [line], ms, sys: 'PATH' });
  }

  /* the other railroads, added once the first map is up */
  // gap: space between lines on shared track; side: how far trains keep to the right; both in line widths. floor: the least a line width counts for, in metres, so that close up a train each way still fits
  const STYLES = {
    MN: { gap: 2.5, side: .62, fill: .76, casing: 1.1, order: 0, round: true, big: s => s.n > 300 || s.lines.length > 1, dots: [2.1, 1.25] },
    WDW: { gap: 0, side: .5, fill: .5, casing: .72, order: 0, unit: .1, snug: 3.4, big: () => true, dots: [1.9, 1.9] }, // the lagoon's two beams, one either side of the middle
    NJT: { gap: 1.25, side: .45, fill: .7, casing: 1, order: -2.9, round: true, own: true, big: s => s.n > 130, dots: [1.8, 1] }, // over the subway, under PATH
    BUS: { gap: 0, side: .4, fill: .42, casing: .62, order: -6, own: true, big: s => /Terminal|Penn Station/.test(s.name), dots: [1.5, .7] }, // streets, under every railroad
    DIB: { gap: 0, side: .4, fill: .34, casing: .52, order: -6, own: true, unit: .1, big: s => s.park, dots: [2.3, 1.35] }, // Disney's buses
    SKY: { gap: 0, side: .42, mid: true, fill: .42, casing: .62, order: 3, unit: .1, snug: 3.4, big: () => true, dots: [1.9, 1.9] }, // the Skyliner's cables: one line for the two of them
    TAXI: { gap: 0, side: .4, fill: .3, casing: .46, order: -6, own: true, unit: .1, big: s => s.w >= 4, dots: [1.9, 1.1] }, // New York's yellow cabs
    SUB: { gap: 1.72, side: .43, floor: 4.1, fill: .46, casing: .62, order: -3, big: s => s.n > 1100, dots: [1.5, .8] }, // painted under the other two
  };
  const lane = (n, gap, side = 0) => (n * gap + side) / 1.1 - .56; // to the units ribbonMat uses
  const deep = (x, y) => (x < 9500 && y < 6600 ? -14 * Math.min(1, (6600 - y) / 500) : 0); // the Park Avenue tunnel, to 97th Street
  function unpack(p, K, side = 0) {
    let q = undelta(p.p, K.unit).map((v, i) => [v.x, v.y, p.n ? p.n[i] : 0]); const long = q => q.reduce((t, v, i) => t + (i ? Math.hypot(v[0] - q[i - 1][0], v[1] - q[i - 1][1]) : 0), 0), was = long(q);
    if (K.round) for (let k = 0; k < 2; k++) q = q.flatMap((v, i) => { // round off the corners
      if (!i || i === q.length - 1) return [v]; const cut = o => { const L = Math.hypot(o[0] - v[0], o[1] - v[1]) || 1, f = Math.min(.25, 60 / L); return v.map((c, j) => c + (o[j] - c) * f); }; return [cut(q[i - 1]), cut(q[i + 1])];
    });
    const n = q.length, x = q.map(v => v[0]), y = q.map(v => v[1]), s = [0], hx = [], hy = [];
    for (let i = 1; i < n; i++) s[i] = s[i - 1] + Math.hypot(x[i] - x[i - 1], y[i] - y[i - 1]);
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), L = Math.hypot(x[b] - x[a], y[b] - y[a]) || 1; hx[i] = (x[b] - x[a]) / L; hy[i] = (y[b] - y[a]) / L; }
    let z;
    if (p.e) z = x.map(() => 0); else if (p.t !== undefined) z = x.map((v, i) => (p.t && v > 1480 && y[i] > 2100 && y[i] < 5400 ? -14 * Math.min(1, (v - 1480) / 300) : 0)); /* NJ Transit: under the Hudson to Penn Station */ else if (p.z) { // [in tunnel at the start?, then the points where that changes], sloped over a few hundred metres
      let on = p.z[0], k = 1; const flat = x.map((_, i) => { if (i === p.z[k]) { on = !on; k++; } return on ? -12 : 0; });
      let a = 0, b = 0, sum = 0; z = flat.map((_, i) => { while (b < n && s[b] <= s[i] + 150) sum += flat[b++]; while (s[a] < s[i] - 150) sum -= flat[a++]; return sum / (b - a); });
    } else z = x.map((v, i) => deep(v, y[i]));
    return { x, y, s, hx, hy, z, e: p.e?.map(v => v / 10), snug: K.snug || 0, floor: K.floor || 0, lane: q.map(v => lane(v[2], K.gap, side)), fit: s[n - 1] / (was || 1) };
  }
  // the ground around them
  async function addLand({ ground, streets }, more) { // more: another region, next to one that already has the sea
    // open sea past the edge of the mapped area, roughly
    const sea = [[23000, -36000, 7000, -80000, -7000, -130000, -40000, -170000, -75000, -7e5, 7e5, -7e5, 7e5, 70000, 173000, 62000, 173000, -36000]].map(p => [p.map((v, i) => i < 2 ? v : v - p[i - 2])]);
    flat('water', polyGeo(more ? ground.water : [...ground.water, ...sea]), 1); await rest(); flat('park', polyGeo(ground.park), 2); await rest();
    near.push(lane2(flat('minor', lineGeo(streets.minor), 3, true))); local.push(lane2(flat('minor', lineGeo(streets.street), 3, true))); lane2(flat('major', lineGeo(streets.major), 4, true)); crews?.forget(); flat('rail', lineGeo(streets.rail), 5, true); await rest();
  }
  const rest = () => new Promise(f => setTimeout(f, 0)); // keep the map moving while this loads
  async function addTown(buildings, k) { for (const b of buildings) { addBuildings(b, k); if (town.children.length % 12 === 0) await rest(); } }
  const roads = {}; let streets = null, picked = null, one = 'ALL'; // the buses, once loaded, a route someone picked, and the railroad to draw
  const FLORIDA = new Set(['WDW', 'DIB', 'SKY']), drawn = sys => (one === 'ALL' ? sys !== 'BUS' && sys !== 'TAXI' : one === 'NY' ? !FLORIDA.has(sys) && sys !== 'TAXI' : one === 'FLA' ? FLORIDA.has(sys) : sys === one); // all of New York without the buses, or with them, all of Disney's, or only one
  // a place to park near a station: on the closest street where no train is drawn, and the way that street runs
  const RAILS = new Set(['PATH', 'SUB', 'MN', 'NJT']), berth = (x, y) => {
    const z = -y, R = 190, tracks = [], found = [], gap = (px, pz, [ax, az, bx, bz]) => { const dx = bx - ax, dz = bz - az, f = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(ax + dx * f - px, az + dz * f - pz); };
    for (const r of ribbons) if (RAILS.has(r.sys) && !r.solo) { const g = r.ms[0].geometry, p = g.attributes.position.array, q = g.attributes.aR.array, ix = g.index.array, W1 = Math.max(3.6, r.floor || 0) * 1.1; for (let i = 0; i < ix.length; i += 6) { const e = [ix[i], ix[i + 2]].flatMap(v => { const o = (q[v * 4 + 2] + .56) * W1; return [p[v * 3] + q[v * 4] * o, p[v * 3 + 2] + q[v * 4 + 1] * o]; }); if (gap(x, z, e) < R + 20) tracks.push(e); } }
    for (const m of lanes) { const a = m.geometry.attributes.position.array; for (let i = 0; i < a.length; i += 6) { if (Math.abs(a[i] - x) > 1500 || Math.abs(a[i + 2] - z) > 1500 || gap(x, z, [a[i], a[i + 2], a[i + 3], a[i + 5]]) > R) continue; const dx = a[i + 3] - a[i], dz = a[i + 5] - a[i + 2], L = Math.hypot(dx, dz); if (L < 12) continue; for (let s = 6; s < L - 5; s += 10) for (const o of [3, -3]) { const X = a[i] + dx * s / L - dz / L * o, Z = a[i + 2] + dz * s / L + dx / L * o; found.push({ d: Math.hypot(X - x, Z - z), x: X, z: Z, hx: Math.sign(o) * dx / L, hz: Math.sign(o) * dz / L }); } } }
    let best = null; for (const p of found.sort((a, b) => a.d - b.d)) { if (p.d > R) break; let room = 1e9; for (const e of tracks) room = Math.min(room, gap(p.x, p.z, e)); if (!best || room > best.room) best = { ...p, room }; if (room > 12) return p; } return best;
  };
  let crews = null; // police cars and fire trucks, once there is something for them to do
  const systems = []; // their stations: { keys, ink, face, K }
  function ribbon(group, K, more) { // one mesh for these pieces of track, with its edge and glow
    const v = [], r = [], ix = [], color = { value: C(LINES[group[0].l].colors[0]) };
    for (const piece of group) { const p = unpack(piece, K, K.snug && !K.mid ? K.side : 0); for (let i = 0; i < p.x.length; i++) { const a = v.length / 3; for (const e of [-1, 1]) { v.push(p.x[i], p.z[i], -p.y[i]); r.push(p.hy[i], p.hx[i], p.lane[i], e); } if (i) ix.push(a - 2, a - 1, a, a - 1, a + 1, a); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(r, 4)); g.setIndex(ix);
    const ms = [new THREE.Mesh(g, glowMat(color, K.snug, K.floor)), new THREE.Mesh(g, ribbonMat(tint.casing, K.casing, K.snug, K.floor)), new THREE.Mesh(g, ribbonMat(color, K.fill, K.snug, K.floor))];
    ms.forEach((m, i) => { m.frustumCulled = false; m.renderOrder = K.order + i; over.add(m); }); const it = { lines: group[0].r || [group[0].l], ms, ...more }; ribbons.push(it); return it;
  }
  async function addRailroad(sys, R) {
    const K = STYLES[sys], shapes = [], shape = i => (shapes[i] ||= unpack(R.shapes[i], K, K.side));
    const lazy = p => Object.defineProperty(paths, p.path, { configurable: true, enumerable: true, get() { // unpacked when a train first uses it
      const q = shape(p.shape), v = { ...q, at: p.at.map(d => d * q.fit) }; Object.defineProperty(paths, p.path, { value: v }); return v;
    } });
    for (const p of Object.values(R.info)) lazy(p);
    R.track = p => { // the path a train runs on; a detour is joined up from pieces of the others
      if (p.path in paths) return; const o = { x: [], y: [], z: [], lane: [] }, at = [0]; let total = 0;
      for (const leg of p.legs) {
        for (const e of leg) {
          const q = shape(e.shape), L = q.s, cut = d => { let i = 1; while (i < L.length - 1 && L[i] < d) i++; const f = (d - L[i - 1]) / (L[i] - L[i - 1] || 1); return [i, k => q[k][i - 1] + (q[k][i] - q[k][i - 1]) * f]; }, [i, A] = cut(e.a), [j, B] = cut(e.b);
          const add = (x, y, z, l) => { const n = o.x.length, d = n ? Math.hypot(x - o.x[n - 1], y - o.y[n - 1]) : 0; if (n && d < 1) return; total += d; o.x.push(x); o.y.push(y); o.z.push(z); o.lane.push(l); };
          add(...['x', 'y', 'z', 'lane'].map(A)); for (let k = i; k < j; k++) add(q.x[k], q.y[k], q.z[k], q.lane[k]); add(...['x', 'y', 'z', 'lane'].map(B));
        }
        at.push(total);
      }
      const n = o.x.length, s = [0], hx = [], hy = []; for (let i = 1; i < n; i++) s[i] = s[i - 1] + Math.hypot(o.x[i] - o.x[i - 1], o.y[i] - o.y[i - 1]);
      for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), L = Math.hypot(o.x[b] - o.x[a], o.y[b] - o.y[a]) || 1; hx[i] = (o.x[b] - o.x[a]) / L; hy[i] = (o.y[b] - o.y[a]) / L; }
      paths[p.path] = { ...o, s, hx, hy, at, floor: K.floor || 0 };
    };
    const sets = {}; for (const d of R.draw) (sets[d.l + (d.r || '')] ||= []).push(d); // one set of meshes for track used by the same lines
    for (const group of Object.values(sets)) {
      ribbon(group, K, { away: FLORIDA.has(sys), sys });
    }
    if (sys === 'TAXI') { const v = [], ix = []; for (const d of R.draw) { const p = unpack(d, K); for (let i = 0; i < p.x.length; i++) { const a = v.length / 3; for (const e of [-7.5, 7.5]) v.push(p.x[i] + p.hy[i] * e, 0, -p.y[i] + p.hx[i] * e); if (i) ix.push(a - 2, a - 1, a, a - 1, a + 1, a); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); streets = flat('major', g, 4.2); streets.visible = false; } // the streets at about their real width, for up close
    if (sys === 'DIB') { // the roads they use, at their real width: what a bus drives on close up
      const v = [], ix = []; for (const d of R.draw) { const p = unpack(d, K); for (let i = 0; i < p.x.length; i++) { const a = v.length / 3; for (const e of [-6, 6]) v.push(p.x[i] + p.hy[i] * e, 0, -p.y[i] + p.hx[i] * e); if (i) ix.push(a - 2, a - 1, a, a - 1, a + 1, a); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); const m = flat('major', g, 4); m.visible = florida.visible; resort?.own.push(m);
      const pad = [], line = [], put = (path, a, b, c, d, to) => { const p = paths[path], L = p.s.at(-1), at = (s, o) => { let i = 1; while (i < p.s.length - 1 && p.s[i] < s) i++; const f = (s - p.s[i - 1]) / (p.s[i] - p.s[i - 1] || 1), l = q => q[i - 1] + (q[i] - q[i - 1]) * f; return [l(p.x) + l(p.hy) * o, 0, -l(p.y) + l(p.hx) * o]; }, n = Math.ceil((b - a) / 6); for (let i = 0; i < n; i++) { const [s0, s1] = [i, i + 1].map(k => Math.min(L, Math.max(0, a + (b - a) * k / n))), [A, B, C1, D] = [at(s0, c), at(s0, d), at(s1, c), at(s1, d)]; to.push(...A, ...B, ...C1, ...C1, ...B, ...D); } }, seen = new Set();
      for (const p of Object.values(R.info)) for (const s of p.at) { const q = api.at(p.path, s), k = [q.x, q.z, Math.atan2(q.hy, q.hx) * 6].map(v => Math.round(v / 3)).join(); if (seen.has(k)) continue; seen.add(k); put(p.path, s - 9, s + 9, 3.2, 7.4, pad); for (const [c, d] of [[3.2, 3.4], [7.2, 7.4]]) put(p.path, s - 8, s + 8, c, d, line); for (const e of [-8, 7.8]) put(p.path, s + e, s + e + .2, 3.2, 7.4, line); } // the bays they wait in
      for (const [list, key, order] of [[pad, 'major', 4], [line, 'rail', 4.1]]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3)); const m = flat(key, g, order); m.visible = florida.visible; resort?.own.push(m); }
    }
    const ink = new THREE.InstancedMesh(disc, inkMat, R.keys.length), face = new THREE.InstancedMesh(disc, faceMat, R.keys.length); ink.renderOrder = K.order < 0 ? 2.4 : 4; face.renderOrder = ink.renderOrder + (K.order < 0 ? .1 : 1);
    for (const m of [ink, face]) { m.frustumCulled = false; over.add(m); }
    for (const k of R.keys) { const s = R.stations[k]; stops[k] = { x: s.x, z: -s.y, d: s.z, big: K.big(s), on: sys === 'BUS' && s.lines }; }
    if (sys === 'BUS') roads.B_ = R; if (sys === 'DIB') roads.DB = R; if (sys === 'TAXI') roads.TX = R; systems.push({ sys, keys: R.keys, ink, face, K }); crews?.forget(); if (K.own) nj ||= createFleet({ over, C, at: api.at, apart: { side: id => apart.side(id), rise: (...a) => rise(...a) }, fold: (t, len) => api.fold(t, len), end: p => paths[p].s.at(-1), stops: p => paths[p].at, shadow });
  }
  let resort = null; const florida = new THREE.Group(); over.add(florida); florida.visible = false; // the monorail's own corner of the map, drawn only while the camera is there
  const PLACE = { x: -420000, y: -380000 }, land3 = b => addBuildings(b, 1, p => { // the resort's plain buildings, less those where a landmark stands
    const xs = p.map(q => q.x), ys = p.map(q => q.y), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0; let all = 0, hit = 0; if (skyway?.covers(b.at[0] + (x0 + w / 2) / 2 - PLACE.x, b.at[1] + (y0 + h / 2) / 2 - PLACE.y)) return true; if (hotels.has(b.at[0] + (x0 + w / 2) / 2 - PLACE.x, b.at[1] + (y0 + h / 2) / 2 - PLACE.y)) return true; if (parks.clear(b.at[0] + (x0 + w / 2) / 2 - PLACE.x, b.at[1] + (y0 + h / 2) / 2 - PLACE.y)) return true;
    for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { const x = x0 + w * (i + .5) / 9, y = y0 + h * (j + .5) / 9; if (!inside([x, y], p)) continue; all++; if (parks.covers(b.at[0] + x / 2 - PLACE.x, b.at[1] + y / 2 - PLACE.y)) hit++; } return hit > all * .24;
  }, florida);
  let air = null, falling = null, gate = null, finish = null, santa = null, flying = 0, sparks = null, bursting = null, tractor = null, towing = null, towSpot = null, parks = null, hotels = null, skyway = null, asleep = [], peeking = false, floats = null, marching = null, runs = null, rides = null;
  async function addResort(R, { ground, streets }, buildings, tracks, stay, sky) {
    const own = [flat('water', polyGeo(ground.water), 1), flat('park', polyGeo(ground.park), 2), flat('minor', lineGeo(streets.street), 3, true), flat('minor', lineGeo(streets.minor), 3, true), flat('major', lineGeo(streets.major), 4, true)]; await rest();
    skyway = createSkyway(sky, { fog: FOG, uniforms: U, C, undelta, over, shadow }, PLACE); florida.add(skyway.group); // shown once the ground under it has loaded
    sparks = createFireworks({ uniforms: U }, PLACE); florida.add(sparks.group); tractor = createTractor({ fog: FOG, uniforms: U, C }); tractor.renderOrder = 8; florida.add(tractor);
    parks = await createParks({ fog: FOG, uniforms: U, C, tracks }, PLACE, rest); florida.add(parks.group); hotels = await createHotels({ fog: FOG, uniforms: U, C }, stay, PLACE, rest); florida.add(hotels.group); for (const b of buildings) land3(b); await rest();
    runs = await createRuns({ fog: FOG, uniforms: U, C, tracks }, PLACE, rest); florida.add(runs.group);
    const made = createResort(R, { fog: FOG, uniforms: U, C, undelta }); florida.add(made.mesh); resort = { ...made, x: R.stations.w3.x, y: R.stations.w3.y - 1500, own };
  }

  // the rest of the resort, once its buses are wanted
  async function addBusLand({ ground, streets }, buildings) {
    const more = [flat('water', polyGeo(ground.water), 1), flat('park', polyGeo(ground.park), 2), flat('minor', lineGeo(streets.minor), 3, true), flat('major', lineGeo(streets.major), 4, true)]; for (const m of more) m.visible = florida.visible; resort.own.push(...more); await rest();
    for (const b of buildings) land3(b); resort.wide = true;
  }

  /* stations */
  const disc = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), stops = {};
  const inkMat = new THREE.MeshBasicMaterial({ depthTest: false, transparent: true }), faceMat = new THREE.MeshBasicMaterial({ depthTest: false, transparent: true });
  const stemPos = [], codes = Object.keys(net.stations);
  for (const k of codes) {
    const s = net.stations[k], g = new THREE.Group();
    const a = new THREE.Mesh(disc, inkMat), b = new THREE.Mesh(disc, TINTS[k] ? new THREE.MeshBasicMaterial({ color: C(TINTS[k]), depthTest: false, transparent: true }) : faceMat); b.scale.setScalar(.66); a.renderOrder = 4; b.renderOrder = 5; g.add(a, b); over.add(g);
    stops[k] = { g, x: s.x, z: -s.y, d: s.z }; stemPos.push(s.x, 0, -s.y, s.x, s.z, -s.y);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(stemPos, 3));
  const stems = new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ depthTest: false, transparent: true })); stems.renderOrder = 3; stems.frustumCulled = false; over.add(stems);
  const carMat = carMaterial(C), poolMat = glowMaterial();
  const you = new THREE.Mesh(disc, new THREE.MeshBasicMaterial({ color: C('#2f8bff'), depthTest: false, transparent: true })); you.visible = false; you.renderOrder = 6; over.add(you);

  const halo = new THREE.Mesh(new THREE.RingGeometry(.8, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: C('#ffffff'), depthTest: false, transparent: true })); halo.visible = false; halo.renderOrder = 6; over.add(halo);
  const glow = new THREE.Mesh(disc, new THREE.MeshBasicMaterial({ color: C('#ffffff'), depthTest: false, transparent: true, opacity: .3 })); glow.visible = false; glow.renderOrder = 6; over.add(glow);

  /* trains: see cars.js for what they look like */
  const MAX = 4200, fleet = carShapes().map(geo => {
    const g = geo.clone(), look = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), part = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3), open = new THREE.InstancedBufferAttribute(new Float32Array(MAX), 1); g.setAttribute('aOpen', open); g.setAttribute('aLook', look); g.setAttribute('aPart', part);
    const m = new THREE.InstancedMesh(g, carMat, MAX); m.frustumCulled = false; m.renderOrder = 8; over.add(m); return { m, look, part, open, n: 0 };
  });
  const pg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), pk = new THREE.InstancedBufferAttribute(new Float32Array(MAX), 1); pg.setAttribute('aKind', pk);
  const pool = new THREE.InstancedMesh(pg, poolMat, MAX); pool.frustumCulled = false; pool.renderOrder = 7; over.add(pool); // shadows, and light from the headlights
  let seen1 = null, nj = null, np = 0; // NJ Transit's vehicles, once they are needed; and how many shadows are in use
  const flatV = new THREE.Vector3(), flatS = new THREE.Vector3();
  function shadow(q, turn, quat, len, wide, first, grow) {
    if (np + 2 > MAX) return; pool.setMatrixAt(np, M.compose(flatV.set(q.x, q.h, q.z), quat, flatS.set(len * 1.06, 1, wide * 1.7))); pk.setX(np++, 0);
    if (first && poolMat.uniforms.uNight.value > .3) { const r = 60 * grow; flatV.set(q.x + Math.cos(turn) * (len / 2 + r / 2), q.h + .1, q.z - Math.sin(turn) * (len / 2 + r / 2)); pool.setMatrixAt(np, M.compose(flatV, quat, flatS.set(r, 1, wide * 4))); pk.setX(np++, 1); }
  }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler();

  /* camera: ground target, distance, yaw, pitch from straight down */
  const view = { x: 0, y: 0, h: 0, dist: 5000, yaw: 0, pitch: .8 }, goal = { ...view };
  let under = 0, underGoal = 0, W = 1, H = 1, pal = PALS.light; const sky = new THREE.Color();
  let eye = null; const spin = { yaw: 0, pitch: 0, walk: 0 }; // eye: standing on a platform instead of looking down at the map
  const place = () => {
    if (eye) { const a = eye.yaw + spin.yaw, b = eye.pitch + spin.pitch, x = eye.x + eye.ax * spin.walk, z = eye.z + eye.az * spin.walk, h = eye.h + eye.deep * U.uEx.value; cam.fov = W < H ? 62 : 50; cam.position.set(x, h, z); cam.up.set(0, 1, 0); cam.lookAt(x + Math.cos(a) * Math.cos(b), h + Math.sin(b), z + Math.sin(a) * Math.cos(b)); cam.near = .3; cam.far = 40000; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); return; }
    cam.fov = 38;
    const sp = Math.sin(view.pitch), cp = Math.cos(view.pitch);
    cam.position.set(view.x + Math.sin(view.yaw) * sp * view.dist, view.h + cp * view.dist, -view.y + Math.cos(view.yaw) * sp * view.dist);
    cam.up.set(-Math.sin(view.yaw), 0, -Math.cos(view.yaw)); if (view.pitch > .05) cam.up.set(0, 1, 0);
    cam.lookAt(view.x, view.h, -view.y); ground.constant = -view.h; cam.near = view.dist * .04; cam.far = view.dist * 12 + 30000; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  };
  const ray = new THREE.Raycaster(), ground = new THREE.Plane(UP, 0), nd = new THREE.Vector2();
  faceMat.color.copy(C('#ffffff')); stems.material.color.copy(C('#ffffff'));
  let sharp = 2, fitted = '';
  const turns = {}; // where a path doubles back on itself, as at Hoboken: metres along it, or 0
  function reversal(path) {
    if (turns[path] !== undefined) return turns[path]; const hits = [], end = paths[path].s.at(-1);
    for (let s = 60; s < end - 60; s += 5) { const a = api.at(path, s - 45), b = api.at(path, s + 45); if (a.hx * b.hx + a.hy * b.hy < -.5) hits.push(s); }
    return turns[path] = hits.length ? (hits[0] + hits.at(-1)) / 2 : 0;
  }
  const models = createStations({ net, paths, fog: FOG, uniforms: U, C, scenes: { world, over } }); let open = 0;
  const people = createPeople({ fog: FOG, uniforms: U, scene: over }), ajar = new Map(), slid = new Map(), stopAt = (path, k) => paths[path].s[net.paths[path].stops[net.paths[path].seq.indexOf(k)]]; let anew = false, crowding = () => ({ busy: .5, due: 200 });
  // The trains at one station: which platform each is for, how far its doors are open, and on the platform view which one gets the track beside it
  function docks(trains, k, dt, still, live) {
    const out = {}; for (const side of models.sides(k)) {
      const mine = trains.filter(t => !LINES[t.line].sys && t.path.endsWith(':' + side.d) && net.paths[t.path]?.seq.includes(k)).map(t => ({ t, stop: stopAt(t.path, k) })).filter(q => Math.abs(q.t.s - q.stop) < 420).sort((a, b) => Math.abs(a.t.s - a.stop) - Math.abs(b.t.s - b.stop));
      const info = out[side.d] = { ...crowding(k, side.d), train: null, doors: null, near: false };
      mine.forEach((q, i) => {
        const { t, stop } = q, clear = !mine.slice(0, i).some(o => Math.abs((o.t.s - o.stop) - (t.s - stop)) < (t.len || 170) + 12), goal = live && clear ? 1 : 0, was = slid.get(t.id) ?? goal; slid.set(t.id, still ? goal : was + Math.max(-dt, Math.min(dt, goal - was))); t.shift = live ? { lane: side.lane, stop: stop + side.shift, w: slid.get(t.id) } : null;
        const beside = live ? slid.get(t.id) > .9 : net.paths[t.path].lane[net.paths[t.path].stops[net.paths[t.path].seq.indexOf(k)]] === side.lane, home = api.fold({ ...t, s: stop }, t.len || 170), here = t.at === k && Math.abs(api.fold(t, t.len || 170) - home) < 2.5;
        const want = beside && here && t.been > .9 && t.left > 2.4 ? 1 : 0, o = ajar.get(t.id) || 0; t.open = still ? want : o + Math.max(-dt * .9, Math.min(dt * .9, want - o)); ajar.set(t.id, t.open);
        if (!here && t.s < stop && stop - t.s < 330) info.near = true; if (beside && here && !info.train) { const seq = net.paths[t.path].seq; info.train = { id: t.id, open: t.open, been: t.been, left: t.left, first: seq[0] === k, last: seq.at(-1) === k }; info.dock = { t, mid: () => t.s - stop - side.shift }; }
      });
    }
    return out;
  }
  const apart = createApart(), FLAT = { h: 0, slope: 0 }, rise = (id, q, a, b) => { const h = apart.lift(id, q.x, q.z), f = apart.lift(id, a.x, a.z), r = apart.lift(id, b.x, b.z); return h || f || r ? { h: Math.max(h, (f + r) / 2), slope: (f - r) / Math.max(1, Math.hypot(a.x - b.x, a.z - b.z)) } : FLAT; };
  // how big a train is drawn, in metres
  function size(L, t, { w, z, plain, dist }) {
    const mn = L.sys === 'MN', sub = L.sys === 'SUB', mono = L.sys === 'WDW', own = mono ? 10.3 : mn ? 25.9 : sub ? L.car : 15.5, base = mono ? 2.7 : mn ? 3.2 : sub && L.car < 16 ? 2.7 : sub ? 3.05 : 2.9, wide = Math.max(base, w * (mono ? 1 + plain * .5 + z : sub ? .74 + z * .25 : (mn ? 1.2 : 1.5) + plain * .4 + z * 1.1)), grow = Math.min(2.4, Math.max(1, (wide / base) ** .6)), all = t.cars || L.cars;
    const cars = dist > 9000 ? (sub && dist > 24000 ? 1 : 3) : all, len = Math.max(all * own * (mn ? Math.min(grow, 1.5) : grow), wide * 2.6); return { mn, sub, mono, own, wide, grow, cars, len, car: len / cars, tall: Math.min(wide * 1.15, (mn ? 4.2 : 3.7) * (wide / base) ** .8) * (1 - plain * .6) };
  }
  let novel = () => false, dressed = () => 0; // whether the monorail with this name has the design we made up
  let style = 'PA5', pulled = true; const OLD = ['PA5', 'PA4', 'PA1', 'TUBES'], pathKind = id => { if (style !== 'MIX') return KINDS[style]; let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; return KINDS[OLD[((h ^ h >>> 7) >>> 0) % 4]]; }; // in a mix, each train keeps its type
  const api = {
    // stand on a platform: d is the side, NY or NJ. Nothing to stand on returns null
    stand(k, d) {
      eye = null; anew = !!k && people.here !== k; people.here = k || null; models.live(k || null); Object.assign(spin, { yaw: 0, pitch: 0, walk: 0 }); if (!k) { place(); return null; }
      const sides = models.sides(k), side = sides.find(s => s.d === d) || sides[0], o = models.where(k); if (!side) return null; let s = 47.4; while (s > -60 && !(side.at(s + 8, 5) && side.at(s - 44, -1))) s -= 4;
      const a = side.at(s, W < H ? 2.7 : 4.9), b = side.at(s - 44, -4), v = side.dir(s), dx = b[0] - a[0], dz = b[1] - a[1]; eye = { k, d: side.d, s, o: W < H ? 2.7 : 4.9, to: -4, x: o.x + a[0], z: o.z + a[1], h: 1.15 + 3.25, deep: a[2], ax: v[0], az: v[1], yaw: Math.atan2(dz, dx), pitch: -.045 }; under = underGoal; place(); return eye;
    },
    standing: () => eye, crowdIs(f) { crowding = f; }, people,
    look(dx, dy) { if (!eye) return; spin.yaw = Math.max(-1.5, Math.min(1.5, spin.yaw + dx)); spin.pitch = Math.max(-.4, Math.min(.35, spin.pitch + dy)); }, stroll(m) { if (eye) spin.walk = Math.max(-95, Math.min(14, spin.walk + m)); },
    pathStyle(name) { style = name; }, metroStyle(name) { pulled = name === 'LOCO'; }, // LOCO: every Metro-North train has a locomotive in front
    // At Hoboken a train pulls in, then backs out: keep all its cars on one side of the turn.
    fold(t, len) { if (LINES[t.line].sys === 'SKY') return t.s; const turn = t.line === 'JSQ_33_HOB' && reversal(t.path); const S = !turn ? t.s : t.s <= turn ? Math.min(t.s, turn - 22 - len / 2) : Math.max(t.s, turn + 22 + len / 2), e = paths[t.path].s.at(-1); return len < e / 2 ? Math.max(len / 2, Math.min(e - len / 2, S)) : S; }, // the whole train stays on the track at either end
    sharp(v) { sharp = v; api.resize(); }, soft: () => { try { const e = gl.getContext().getExtension('WEBGL_debug_renderer_info'); return !!e && /swiftshader|llvmpipe|software|basic render/i.test(gl.getContext().getParameter(e.UNMASKED_RENDERER_WEBGL)); } catch { return false; } }, // soft: drawn by the processor, without a graphics chip
    lost(f) { canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); f(true); }); canvas.addEventListener('webglcontextrestored', () => { fitted = ''; f(false); }); },
    built(x, y) { let n = 0; for (const i of [-150, 0, 150]) for (const j of [-150, 0, 150]) n += blocks.get(block(x + i, y + j)) || 0; return n; }, // buildings around a point
    on(t, s = t.s) { if (LINES[t.line].sys === 'SKY') { const q = api.at(t.path, s); q.h = skyway.middle(q.h); return q; } const by = apart.side(t.id), q = t.car && nj && seen1 ? nj.spot(t, seen1, s, by) : api.at(t.path, s, { lane: 0, stop: 0, w: 0, by }); q.h += apart.lift(t.id, q.x, q.z); return q; }, // where a train is drawn, wherever it had to move over to
    paths, view, goal, stops, apart, addLand, addTown, addRailroad, addResort, addBusLand, models, away: () => florida.visible,
    theme(name) {
      pal = PALS[name]; for (const k in tint) tint[k].value.copy(C(pal[k]));
      sky.copy(C(pal.sky)); U.uDeep.value.copy(C(pal.under)); inkMat.color.copy(C(pal.ink)); halo.material.color.copy(C(pal.ring)); glow.material.color.copy(C(pal.ring)); U.uLit.value = pal.lit; uGl.value = pal.glow;
    },
    resize() { W = canvas.clientWidth; H = canvas.clientHeight; const q = Math.min(devicePixelRatio, sharp, Math.sqrt(9e6 / Math.max(1, W * H))), k = [W, H, q].join(); /* on a 5K screen, not every last dot */ if (k !== fitted) { fitted = k; gl.setPixelRatio(q); gl.setSize(W, H, false); } /* setting it clears the picture */ cam.aspect = W / H; place(); },
    nudge: () => place(),
    pad(x, y) { cam.setViewOffset(W, H, -x, y, W, H); },
    underground(on) { if (on !== undefined) underGoal = on ? 1 : 0; return underGoal; },
    highlight(line) { picked = line?.startsWith('B_') ? line : null;
      const R = roads[line?.slice(0, 2)], sys = LINES[line]?.sys; if (R && !ribbons.some(r => r.lines.includes(line))) ribbon(R.solo(line), { ...STYLES[sys], side: 0, fill: 1, casing: 1.4, order: -5.5 }, { sys, solo: true, away: FLORIDA.has(sys) }); // a bus route is drawn once someone picks it
      for (const r of ribbons) { r.off = r.solo && !r.lines.includes(line); for (const m of r.ms) m.material.uniforms.uA.value = !line || r.lines.includes(line) ? 1 : .12; }
    },
    only(sys) { one = sys; }, // draw one railroad's tracks and stations, or ALL, NY or FLA
    mark(q) { // pulsing ring under the tracked train
      halo.visible = glow.visible = !!q && view.dist > 700; if (!q) return; // up close the train speaks for itself
      const base = Math.max(75, view.dist * .032), k = q.t % 2 / 2; for (const m of [halo, glow]) m.position.set(q.x, q.h, q.z);
      glow.scale.setScalar(base); halo.scale.setScalar(base * (q.t ? 1 + k * .9 : 1)); halo.material.opacity = q.t ? 1 - k : 1;
    },
    nova(f, g) { novel = f; dressed = g; }, // and which Christmas clothes an original one wears, 0 for none
     gate(q) { finish = q; }, // the line of the monorail race
    parade(p, t) { marching = p && { p, t }; }, // what goes by at the Magic Kingdom, if anything
    weather(w) { falling = w; }, weathering: () => air?.state(), // what falls from the sky here: from sight() in weather.js, or nothing
    santa(t) { flying = t; }, // the time, on the days he is out
    rides(o) { rides = o; }, // the parks' rides: { t, up(k): is it open?, ride: the one someone is on }
    rideAt(px, py, reach) { // the ride whose train, or whose middle, is nearest to a spot on the screen: { k, i, d }
      let best = null; if (!runs?.group.visible || view.dist > 1500 || !rides) return best; for (const k of runs.list) { const o = RUNS[k]; if (o.inside || BUSMAP(o.park) && !resort.wide) continue; for (let i = 0, n = o.kind === 'track' ? trainsOf(k) : 1; i < n; i++) { const p = rideSpot(k, i, rides.t, rides.up(k)), c = p && api.project(PLACE.x + p.x, p.h + 1, -(PLACE.y + p.y)); if (!c?.on) continue; const d = Math.max(0, Math.hypot(c.x - px, c.y - py) - p.len * H / view.dist * .3); if (d < reach && (!best || d < best.d)) best = { k, i, d }; } } return best;
    },
    fireworks(v) { bursting = v; }, // what is in the air, or nothing
    tow(w) { towing = w; }, tractor: () => towSpot, // the work tractor: what it is doing, and where it was last drawn
    park(l) { asleep = l; }, peek(v) { peeking = v; }, // the monorails in the shop, and whether its roof is off
    crews(l) { if (l.length) crews ||= createCrews({ over, material, street: berth }); crews?.set(l); }, crewAt: id => crews?.at(id),
    you(p) { you.visible = !!p; if (p) you.position.set(p.x, 0, -p.y); },
    pick(px, py) { nd.set(px / W * 2 - 1, 1 - py / H * 2); ray.setFromCamera(nd, cam); const p = ray.ray.intersectPlane(ground, V); return p && p.distanceTo(cam.position) < view.dist * 8 ? { x: p.x, y: -p.z } : null; },
    project(x, h, z) { V.set(x, h, z).project(cam); return { x: (V.x + 1) / 2 * W, y: (1 - V.y) / 2 * H, on: V.z < 1 && Math.abs(V.x) < 1.15 && Math.abs(V.y) < 1.15 }; },
    station(k) { const s = stops[k]; return api.project(s.x, s.d * U.uEx.value, s.z); }, deep: k => stops[k].d * U.uEx.value,
    // world position at a distance along a path, on the lane its ribbon uses
    at(path, s, to) { // to: slide over to the platform's track while standing on it
      const p = paths[path]; s = Math.max(0, Math.min(p.s.at(-1), s));
      let a = 0, b = p.s.length - 1; while (b - a > 1) { const m = (a + b) >> 1; p.s[m] <= s ? a = m : b = m; }
      const f = (s - p.s[a]) / (p.s[b] - p.s[a] || 1), L = q => q[a] + (q[b] - q[a]) * f, hx = L(p.hx), hy = L(p.hy), own = L(p.lane), near = to ? to.w * (1 - THREE.MathUtils.smoothstep(Math.abs(s - to.stop), 105, 190)) : 0, o = (own + ((to ? to.lane : 0) - own) * near + .56) * Math.max(p.floor || 0, U.uW.value - (p.snug || 0)) * 1.1 + (to?.over || 0) * U.uW.value + (to?.by || 0); // over: in a bay at the curb. by: metres it has moved over for another train
      return { x: L(p.x) + hy * o, z: -L(p.y) + hx * o, h: L(p.z) * U.uEx.value + (p.e ? L(p.e) : 0), hx, hy, slope: p.e ? (p.e[b] - p.e[a]) / (p.s[b] - p.s[a] || 1) : (p.z[b] - p.z[a]) / (p.s[b] - p.s[a] || 1) * U.uEx.value };
    },
    frame(dt, trains, focus, still) {
      if (Math.hypot(goal.x - view.x, goal.y - view.y) > 150000) Object.assign(view, goal); // off to Florida or back: a cut, not a flight
      if (florida.visible && Math.hypot(goal.x - resort.x, goal.y - resort.y) < 40000) { const W = resort.wide; goal.dist = Math.min(goal.dist, W ? 32000 : 17000); goal.x = Math.min(resort.x + 7000, Math.max(resort.x - (W ? 5000 : 4000), goal.x)); goal.y = Math.min(resort.y + 3500, Math.max(resort.y - (W ? 8500 : 6000), goal.y)); }
      const k = still ? 1 : 1 - Math.exp(-dt * 9), there = !!resort && Math.hypot(view.x - resort.x, view.y - resort.y) < 40000; if (there !== florida.visible) { florida.visible = there; for (const m of resort.own) m.visible = there; }
      for (const f of ['x', 'y', 'h', 'yaw', 'pitch']) view[f] += (goal[f] - view[f]) * k; view.dist *= (goal.dist / view.dist) ** k;
      under += (underGoal - under) * (still ? 1 : 1 - Math.exp(-dt * 4)); if (Math.abs(under - underGoal) < .002) under = underGoal;
      U.uUnder.value = under; U.uSky.value.copy(sky).lerp(U.uDeep.value, under * .8); gl.setClearColor(U.uSky.value); U.uEx.value = under * EXAG; 
      const z = Math.min(1, Math.max(0, Math.log(view.dist / 15000) / 2.2)); // thinner lines from far off, so shared track stays readable
      U.uW.value = Math.max(3.4, view.dist * (.0036 - .0017 * z) * Math.min(1.5, Math.max(1, 900 / H)));
      U.uSlim.value = 1 - .62 * Math.min(1, Math.max(0, (900 - view.dist) / 600)); // slimmer lines up close, so the trains stand out
      const spot = view.dist < 1500 && models.spot(focus); open += ((spot ? 1 : 0) - open) * (still ? 1 : 1 - Math.exp(-dt * 5)); if (spot) U.uSpot.value.set(spot[0], spot[1], spot[2], open); else U.uSpot.value.w = open;
      const thick = eye || under > .5 ? 0 : air?.fog || 0; U.uFog.value.set((view.dist * 1.5 + 2500) * (1 - .62 * thick), (view.dist * 4.5 + 8000) * (1 - .55 * thick)); bm.depthWrite = under < .5; U.uCut.value = view.dist < 700 ? view.dist * .55 : 0; place();
      town.visible = view.dist < 26000; if (streets) streets.visible = drawn('TAXI') && view.dist < 2600; for (const m of near) m.visible = view.dist < 45000; for (const m of local) m.visible = view.dist < 16000;
      const w = U.uW.value;
      for (const c of codes) { const s = stops[c]; s.g.visible = !eye && drawn('PATH'); s.g.position.set(s.x, s.d * U.uEx.value, s.z); s.g.scale.setScalar(w * (view.dist < 700 ? .9 : c === focus ? 2.7 : z > .3 ? 1.25 : 1.9)); }
      stems.scale.y = Math.max(1e-4, U.uEx.value); stems.visible = under > .02 && !eye && drawn('PATH'); you.scale.setScalar(w * 2);
      for (const { sys, keys, ink, face, K } of systems) {
        ink.visible = face.visible = FLORIDA.has(sys) ? there && drawn(sys) && view.dist > (sys === 'DIB' ? 320 : sys === 'SKY' ? 1500 : 900) : !there && drawn(sys) && (sys !== 'BUS' || view.dist < 9000) && (sys !== 'TAXI' || view.dist > 320); if (!ink.visible) continue;
        for (let i = 0; i < keys.length; i++) {
          const k = keys[i], q = stops[k], e = q.on && !q.big && k !== focus && (picked ? !q.on.includes(picked) : view.dist > 2600) ? 1e-6 : w * (k === focus ? 2.9 : z > .15 ? K.dots[q.big ? 0 : 1] : K === STYLES.SUB ? 1.25 : 1.9); V.set(q.x, q.d * U.uEx.value, q.z); Q.identity();
          ink.setMatrixAt(i, M.compose(V, Q, S.setScalar(e))); face.setMatrixAt(i, M.compose(V, Q, S.setScalar(e * .66)));
        }
        ink.instanceMatrix.needsUpdate = face.instanceMatrix.needsUpdate = true;
      }
      // close up, trains are detailed and nearly life size; from far off each is a short solid bar around its line colour, big enough to see and tap
      const plain = Math.min(1, Math.max(0, (view.dist - 2200) / 1200)), night = Math.max(pal.lit === 1 ? 1 : 0, under);
      carMat.uniforms.uPlain.value = plain; carMat.uniforms.uNight.value = eye ? .7 : night; carMat.uniforms.uBody.value.copy(C(under > .5 ? '#ffffff' : pal.train)); poolMat.uniforms.uNight.value = night; poolMat.uniforms.uA.value = 1 - plain;
      const spotk = focus && models.ready(focus) && view.dist < 1100 && (models.open(focus) || U.uEx.value > .15) ? focus : null, yard = spotk ? docks(trains, spotk, dt, still, !!eye) : null; if (!spotk && ajar.size) { ajar.clear(); slid.clear(); }
      crews?.frame({ dist: view.dist, t: still ? 0 : performance.now() / 1000, night, show: s => !eye && !there && drawn(s) });
      sparks?.frame(there ? bursting : null, H * gl.getPixelRatio() / (2 * Math.tan(cam.fov * Math.PI / 360)));
      if (flying && !santa) { santa = createSanta({ fog: FOG, uniforms: U, C }); over.add(santa.group); } santa?.frame(!eye && under < .5 ? flying : 0, { dist: view.dist, night, px: H * gl.getPixelRatio() / (2 * Math.tan(cam.fov * Math.PI / 360)), still });
      if (there && !floats && (marching && view.dist < 2600 || nearStreet(view.x, view.y, view.dist))) { floats = createParade({ fog: FOG, uniforms: U, C }); florida.add(floats.group); } floats?.frame(there && !eye ? marching?.p : null, marching?.t ?? Date.now() / 1000, { x: view.x, y: view.y, dist: view.dist, night, px: H * gl.getPixelRatio() / (2 * Math.tan(cam.fov * Math.PI / 360)), still });
      if (finish && !gate) { gate = createGate({ fog: FOG, uniforms: U, C }); florida.add(gate.group); } gate?.frame(there ? finish : null, night, H * gl.getPixelRatio() / (2 * Math.tan(cam.fov * Math.PI / 360)));
      if (falling && !air) { air = createSky(); over.add(air.over); world.add(air.veil); }
      if (air) { const out = !eye && under < .5; air.frame(out ? falling : null, { t: performance.now() / 1000, dt, still: still || !out, x: view.x, y: view.y, h: view.h, dist: view.dist, night: Math.max(pal.lit === 1 ? 1 : 0, under) > .5, W, H, ratio: gl.getPixelRatio(), few: api.soft1 ??= api.soft() }); if (!out) air.over.visible = air.veil.visible = false; else air.over.visible = true; }
      models.frame({ dist: view.dist, focus, night, under, deep: U.uEx.value });
      for (const f of fleet) f.n = 0; np = 0; nj?.begin(); const look = seen1 = { time: performance.now() / 1000, w, z, plain, dist: view.dist, view, cam };
      for (const r of ribbons) for (const m of r.ms) m.visible = !eye && !r.off && drawn(r.sys) && (r.away ? there && view.dist > (r.sys === 'SKY' ? 1500 : 900) : !there); if (resort) { resort.frame({ dist: there ? view.dist : 1e9, night, riding: trains.some(t => t.follow === t.id), peek: peeking, open: trains.some(t => t.path.startsWith('W')) }); parks.frame({ dist: there ? view.dist : 1e9, night, wide: resort.wide }); runs.frame({ t: rides?.t ?? Date.now() / 1000, up: rides?.up ?? (() => false), ride: rides?.ride, dist: there && !eye ? view.dist : 1e9, night, wide: resort.wide, still, view }); hotels.frame({ dist: there ? view.dist : 1e9, night, wide: resort.wide }); skyway?.frame({ dist: there ? view.dist : 1e9, night, wide: resort.wide, riding: view.dist < 900 && trains.some(t => t.follow === t.id && t.path.startsWith('SK')) }); skyway?.begin(); } poolMat.depthTest = !!eye;
      { // who has to move over for whom
        const follow = trains[0]?.follow, time = performance.now() / 1000, reach = view.dist * 1.5 + 900, list = [];
        if (look.dist < 60000 && !eye) for (const t of trains) {
          const L = LINES[t.line]; if (L.sys === 'WDW' || L.sys === 'SKY' || FLORIDA.has(L.sys) !== there) continue; const z = t.car && nj ? nj.size(t, look) : size(L, t, look), end = paths[t.path].s.at(-1), s = api.fold(t, z.len); if (view.dist < 9000) { const q = api.at(t.path, s); if (Math.hypot(q.x - view.x, -q.z - view.y) > reach + z.len) continue; }
          list.push({ id: t.id, s, end, wide: z.wide * 1.15, tall: z.tall, car: z.car, len: z.len, pad: t.car === 'TAXI' ? .35 : 1, still, fixed: !!t.shift, at: t.car && nj ? s => nj.spot(t, look, s) : s => api.at(t.path, s) });
        }
        if (list.length) { apart.look(list, time, view.dist < 2500 ? 5 : 2.4, follow); apart.frame(time, still); }
      }
      for (const t of trains) {
        if (eye && !t.shift) continue; // standing on a platform: only the trains of this station
        const L = LINES[t.line]; if (FLORIDA.has(L.sys) !== there) continue; if (L.sys === 'SKY') { const q = api.at(t.path, t.s); skyway?.draw(t, look, q, { slow: t.slow, still, close: Math.hypot(q.x - view.x, -q.z - view.y) < 260 }); continue; } if (t.car) { nj?.draw(t, look); continue; }
        const { mn, sub, mono, own, wide, grow, cars, car: len, tall } = size(L, t, look), lift = t.id === t.follow ? 1.12 : 1, col = C(t.tint || L.colors[0]); t.len = len * cars;
        { // out of sight: skip the detail
          const q = api.at(t.path, t.s), d = Math.hypot(q.x - view.x, -q.z - view.y); if (d > view.dist * 1.2 + 400) { V.set(q.x, q.h, q.z).project(cam); if (Math.abs(V.x) > 1.3 || Math.abs(V.y) > 1.3 || V.z > 1) continue; }
        }
        const wear = mono && !novel(t.no) ? dressed(t.no) / 10 : 0, pk5 = mono ? novel(t.no) ? KINDS.NOVA : KINDS.MONO : L.sys ? 0 : pathKind(t.id), red = !/HUD|HAR/.test(t.line), sign = mn || mono ? 0 : sub ? BADGES.indexOf(t.line) : Math.max(0, SIGNS.indexOf(net.paths[t.path].seq.at(-1))), turn = t.line === 'JSQ_33_HOB' && reversal(t.path), entering = turn && t.s <= turn; t.s = api.fold(t, t.len);
        const end = entering ? turn - 22 : paths[t.path].s.at(-1), start = turn && !entering ? turn + 22 : 0, by = t.shift ? 0 : apart.side(t.id);
        for (let c = 0; c < cars; c++) {
          const s = t.s + (cars / 2 - c - .5) * len; if (s < 0 && c) break;
          const to = yard && t.shift || { lane: 0, stop: 0, w: 0, by }, q = api.at(t.path, s, to), h = Math.max(20, len * .5), a = api.at(t.path, Math.min(end, s + h), to), b = api.at(t.path, Math.max(start, s - h), to), first = c === 0, last = c === cars - 1 || s - len < 0;
          const up = rise(t.id, q, a, b);
          const loco = mn && (pulled ? first : t.loco && (t.path.endsWith('NY') ? last : first)), kind = sub ? (L.car < 17 ? KINDS.SUB_A : KINDS.SUB_B) : !mn ? pk5 : loco ? KINDS.LOCO : pulled ? KINDS.COACH : t.loco ? (red ? KINDS.COACH_CT : KINDS.COACH) : red ? KINDS.M8 : KINDS.M7A, f = fleet[kind === KINDS.M8 && c % 2 && !last ? 0 : SHAPES[kind][first || last ? 1 : 0]]; if (f.n >= MAX || np + 2 > MAX) break;
          const flip = last && !first; // the cab at the back faces backwards
          E.set(0, Math.atan2(-(a.z - b.z), a.x - b.x) + (flip ? Math.PI : 0), Math.atan(q.slope + up.slope) * (flip ? -1 : 1), 'YXZ'); Q.setFromEuler(E);
          const two = L.colors[1] && c % 2 ? C(L.colors[1]) : col;
          V.set(q.x, (mono && plain < 1 ? q.h - tall * .27 : q.h) + up.h, q.z); S.set(len * (mono ? 1.002 : .965 + plain * .055), tall, wide * lift); f.m.setMatrixAt(f.n, M.compose(V, Q, S));
          f.look.setXYZW(f.n, two.r, two.g, two.b, kind + wear); f.part.setXYZ(f.n, first ? 1 : last ? -1 : 0, own, sign); f.open.setX(f.n, yard ? (t.open || 0) * (flip ? -1 : 1) : 0); f.n++;
          if (plain < 1) {
            V.y = mono ? .1 : q.h; S.set(len * 1.06, 1, wide * lift * (eye ? 1.02 : 1.7)); pool.setMatrixAt(np, M.compose(V, Q, S)); pk.setX(np++, 0);
            if (first && night > .3 && !t.back) { const r = 60 * grow; V.set(q.x + Math.cos(E.y) * (len / 2 + r / 2), q.h + .1, q.z - Math.sin(E.y) * (len / 2 + r / 2)); S.set(r, 1, wide * 4); pool.setMatrixAt(np, M.compose(V, Q, S)); pk.setX(np++, 1); }
          }
        }
      }
      skyway?.end({ plain, night });
      if (tractor) { // the work tractor: out on the beam, on the end of the train it pulls, or on its own beam in the shop
        towSpot = null; const { len, tall, wide } = size(LINES.WDW_X, { cars: 6 }, look), k = len / 61.8, w = there && towing, t = w && trains.find(x => x.no === w.no && LINES[x.line].sys === 'WDW'), off = t ? t.len / 2 + (TRACTOR / 2 + .75) * k : 0; tractor.visible = false; tractor.material.uniforms.uNight.value = night;
        if (w && (t || !w.hooked)) {
          const path = w.hooked ? t.path : w.path, s = w.hooked ? t.s + w.end(path) * off : t && t.path === path ? Math.max(w.s, t.s + off) : w.s, q = api.at(path, s), a = api.at(path, s + 5), b = api.at(path, s - 5), out = /F:/.test(path) || !/S:/.test(path) && w.x.line === 'WDW_X'; // out: whether the way it left the shop is the way this path goes. It never turns round
          tractor.visible = true; tractor.position.set(q.x, q.h, q.z); tractor.rotation.set(0, Math.atan2(-(a.z - b.z), a.x - b.x) + (out ? Math.PI : 0), Math.atan(q.slope) * (out ? -1 : 1), 'YXZ'); tractor.scale.set(k, tall / 3.7, wide / 2.7); towSpot = { ...q, path, s, hooked: w.hooked };
          if (plain < 1 && np < MAX) { V.set(q.x, .1, q.z); S.set(TRACTOR * k * 1.06, 1, wide * 1.4); pool.setMatrixAt(np, M.compose(V, Q.setFromEuler(E.set(0, tractor.rotation.y, 0, 'YXZ')), S)); pk.setX(np++, 0); }
        } else if (!w && there && view.dist < 3000) { tractor.visible = true; tractor.position.set(PLACE.x + SHOP.beams[10], 6.5, -(PLACE.y + SHOP.y1 - 10)); tractor.rotation.set(0, -Math.PI / 2, 0); tractor.scale.set(1, 1, 1); }
      }
      nj?.end({ plain, night: carMat.uniforms.uNight.value, body: carMat.uniforms.uBody.value });
      if (there && asleep.length && Math.hypot(view.x - PLACE.x - SHOP.x, view.y - PLACE.y - SHOP.y1) < 2500 + view.dist && view.dist < 3000) for (const t of asleep) if (t.beam !== undefined) for (let c = 0; c < 6; c++) { // the monorails that sleep in the shop, life size
        const kind = novel(t.no) ? KINDS.NOVA : KINDS.MONO, f = fleet[SHAPES[kind][c === 0 || c === 5 ? 1 : 0]], k = C(t.tint), wear = kind === KINDS.MONO ? dressed(t.no) / 10 : 0; if (f.n >= MAX) break; E.set(0, c === 5 ? -Math.PI / 2 : Math.PI / 2, 0, 'YXZ'); V.set(PLACE.x + SHOP.beams[t.beam], 6.5 - 3.7 * .27, -(PLACE.y + SHOP.y1 - 4 - 10.4 * (c + .5))); S.set(10.45, 3.7, 2.7);
        f.m.setMatrixAt(f.n, M.compose(V, Q.setFromEuler(E), S)); f.look.setXYZW(f.n, k.r, k.g, k.b, kind + wear); f.part.setXYZ(f.n, c === 0 ? 1 : c === 5 ? -1 : 0, 0, 0); f.open.setX(f.n++, 0);
      }
      for (const f of fleet) { f.m.count = f.n; f.m.visible = f.n > 0; if (f.n) for (const b of [f.m.instanceMatrix, f.look, f.part, f.open]) { b.clearUpdateRanges(); b.addUpdateRange(0, f.n * b.itemSize); b.needsUpdate = true; } } pool.count = np; pool.instanceMatrix.needsUpdate = pk.needsUpdate = true;
      if (yard) for (const d in yard) if (yard[d].dock) { const { t, mid } = yard[d].dock, n = t.cars || LINES[t.line].cars, kind = pathKind(t.id); yard[d].doors = people.doors(kind === KINDS.PA1 ? 'PA1' : kind === KINDS.TUBES ? 'TUBES' : '', mid(), t.len / n, n); }
      people.frame({ station: spotk ? { k: spotk, ...models.where(spotk), sides: models.sides(spotk) } : null, infos: yard, dt, still, night, live: eye ? 1 : 0, deep: U.uEx.value, eye, reset: anew }); anew = false;
      if (eye && !models.open(eye.k)) { gl.setClearColor('#0c0d12'); gl.clear(); } else { gl.clear(); gl.render(world, cam); } // nothing of the city shows down in a tunnel
      gl.clearDepth(); gl.render(over, cam);
    },
  };
  return api;
}
export const along = (p, tr, t) => { const l = locate(tr, t); return p.at[l.leg] + (p.at[l.leg + 1] - p.at[l.leg]) * l.f; };
