// Rain, snow and fog over the map. The drops live in a box around what you look at, twice as big each time you go twice as far away, and stay put in it when the map moves.
import * as THREE from '../vendor/three.module.min.js';

const DROPS = 1500, FLAKES = 1700;
const HEAD = `attribute vec4 aSeed; uniform vec3 uMid,uOff,uBox; uniform float uT,uWind,uNear;
  vec3 spot(float fall, float drift, float sway){ vec3 p=vec3(aSeed.x+uT*fall*drift*uWind+sin(uT*(.5+aSeed.w)+aSeed.x*40.)*sway, aSeed.y-uT*fall*(.8+.4*aSeed.w), aSeed.z+cos(uT*(.4+aSeed.w)+aSeed.z*40.)*sway); return fract(p-uOff)-.5; }
  float edge(vec3 q){ vec3 a=smoothstep(.5,.4,abs(q)); return a.x*a.y*a.z; }`;

export function createSky() {
  const over = new THREE.Group(), U = { uMid: { value: new THREE.Vector3() }, uOff: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(1, 1, 1) }, uT: { value: 0 }, uWind: { value: 0 }, uNear: { value: 1 }, uPx: { value: new THREE.Vector2(1, 1) }, uDot: { value: 1 }, uC: { value: new THREE.Color() }, uEdge: { value: new THREE.Color() }, uA: { value: 0 }, uFlake: { value: 0 } };
  const seeds = n => { const a = new Float32Array(n * 4); let s = 7; for (let i = 0; i < a.length; i++) { s = (s * 16807) % 2147483647; a[i] = s / 2147483647; } return a; };
  // a drop is a thin strip along the way it falls, about as wide on every screen
  const strip = new THREE.InstancedBufferGeometry(); strip.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3)); strip.setIndex([0, 1, 2, 2, 1, 3]); strip.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds(DROPS), 4));
  const rain = new THREE.Mesh(strip, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `${HEAD} uniform vec2 uPx; varying float vA; void main(){ vec3 q=spot(1.15,.45,0.); float k=.035+.03*aSeed.w; vec4 a=projectionMatrix*viewMatrix*vec4(uMid+q*uBox,1.), b=projectionMatrix*viewMatrix*vec4(uMid+(q+vec3(-uWind*.45*k,k,0.))*uBox,1.);
      vec2 d=(b.xy/b.w-a.xy/a.w)*uPx; d=length(d)<1e-4?vec2(0.,1.):normalize(d); vec4 p=mix(a,b,position.y); p.xy+=vec2(-d.y,d.x)*position.x*uNear*(.6+.5*aSeed.w)/uPx*p.w; vA=edge(q)*(1.-position.y)*(a.w>.1&&b.w>.1?1.:0.); gl_Position=p; }`,
    fragmentShader: 'uniform vec3 uC; uniform float uA; varying float vA; void main(){ gl_FragColor=vec4(uC,vA*uA); }',
  }));
  const dots = new THREE.BufferGeometry(); dots.setAttribute('position', new THREE.BufferAttribute(new Float32Array(FLAKES * 3), 3)); dots.setAttribute('aSeed', new THREE.BufferAttribute(seeds(FLAKES), 4));
  const snow = new THREE.Points(dots, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: `${HEAD} uniform float uDot; varying float vA; void main(){ vec3 q=spot(.11,1.1,.012); gl_Position=projectionMatrix*viewMatrix*vec4(uMid+q*uBox,1.); gl_PointSize=uDot*(3.+4.6*aSeed.w); vA=edge(q); }`,
    fragmentShader: 'uniform vec3 uEdge; uniform float uFlake; varying float vA; void main(){ float r=length(gl_PointCoord-.5)*2.; if(r>1.) discard; gl_FragColor=vec4(mix(vec3(1.),uEdge,smoothstep(.45,.85,r)),vA*uFlake*smoothstep(1.,.7,r)); }',
  }));
  // the light: one flat colour over the land, under the trains
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { uV: { value: new THREE.Vector4() } }, transparent: true, depthTest: false, depthWrite: false, vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'uniform vec4 uV; void main(){ gl_FragColor=uV; }' }));
  for (const m of [rain, snow, veil]) { m.frustumCulled = false; m.visible = false; } rain.renderOrder = 60; snow.renderOrder = 61; veil.renderOrder = 999; over.add(rain, snow);
  const V = veil.material.uniforms.uV.value, C = new THREE.Color(), D = new THREE.Color(), put = (c, a) => V.set(c.r, c.g, c.b, a); let wet = 0, white = 0, fog = 0, gray = 0, bolt = 0, nextBolt = 0;
  const mod = v => v - Math.floor(v);
  return {
    over, veil, get fog() { return fog; }, state: () => ({ wet, white, fog, gray, bolt }),
    // w: from sight() in weather.js, or nothing
    frame(w, o) { // o: { t, dt, x, y, h, dist, night, W, H, ratio, few }
      const k = o.still ? 1 : 1 - Math.exp(-o.dt * 1.2), to = (a, b) => (Math.abs(b - a) < .004 ? b : a + (b - a) * k), kind = w?.kind, n = w?.amount || 0;
      wet = to(wet, kind === 'rain' || kind === 'storm' ? n : kind === 'ice' ? n * .45 : 0); white = to(white, kind === 'snow' ? n : kind === 'ice' ? n * .5 : 0); fog = to(fog, kind === 'fog' ? 1 : kind === 'snow' && n > .9 ? .5 : 0); gray = to(gray, w?.gray || 0);
      const many = (o.few ? .3 : 1) * (o.W * o.H < 5e5 ? .6 : 1); rain.visible = wet > .01; snow.visible = white > .01; veil.visible = false; if (!rain.visible && !snow.visible && fog < .01 && gray < .01) return;
      const B = 2 ** Math.ceil(Math.log2(Math.max(60, o.dist) * .95)); U.uBox.value.set(B * 1.35, B * .7, B * 1.35); U.uMid.value.set(o.x, o.h + B * .2, -o.y); U.uOff.value.set(mod(o.x / (B * 1.35)), mod((o.h + B * .2) / (B * .7)), mod(-o.y / (B * 1.35)));
      U.uT.value = o.still ? 3 : o.t % 2000; U.uWind.value = w?.wind || 0; U.uPx.value.set(o.W * o.ratio / 2, o.H * o.ratio / 2); U.uNear.value = o.ratio * .8; U.uDot.value = o.ratio * (o.dist < 900 ? 1.25 : 1) * (o.night ? .85 : 1);
      strip.instanceCount = Math.round(DROPS * many * Math.min(1, .25 + wet * .75)); dots.setDrawRange(0, Math.round(FLAKES * many * Math.min(1, .2 + white * .8)));
      U.uC.value.set(o.night ? '#c4dafa' : '#46698f'); U.uEdge.value.set(o.night ? '#c9d6ea' : '#6f8bb0'); U.uA.value = (o.night ? .8 : .55) * Math.min(1, wet * 2.2); U.uFlake.value = Math.min(1, white * 3);
      // lightning is one slow, soft glow, never a flicker, and never for someone who asked for less motion
      if (kind === 'storm' && !o.still) { if (!nextBolt) nextBolt = o.t + 9; if (o.t > nextBolt) { bolt = o.t; nextBolt = o.t + 14 + 16 * mod(o.t * 7.13); } } else nextBolt = bolt = 0;
      const q = bolt ? (o.t - bolt) / 1.3 : 2, glow = q < 1 ? Math.sin(Math.PI * Math.sqrt(q)) * (o.night ? .16 : .22) : 0;
      if (glow > .005) put(C.set('#e9f0ff'), glow); else { const a = Math.max(gray * .13, fog * .3); C.set(o.night ? '#1b2334' : '#6d7f92').lerp(D.set(o.night ? '#6b7690' : '#e4eaf0'), Math.max(fog, Math.min(1, white * 1.4) * .85)); put(C, white > .1 ? Math.max(a, o.night ? .1 + white * .1 : .16 + white * .24) : a); } veil.visible = V.w > .004;
    },
  };
}
