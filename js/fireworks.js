// Fireworks over the Magic Kingdom and EPCOT: when Disney's shows start, and our own drawing of them.
// The start times are the ones reported for the 2026 holidays, then the usual ones. The bursts are made up here: they are not copied from Disney's shows.
import * as THREE from '../vendor/three.module.min.js';
import { serviceDay, parkHours } from './monorail.js';
import { dayStart } from './mnr.js';

// [start, in hours after midnight, how many minutes it lasts, its name]
const EVER = [21, 18, 'Happily Ever After'], LUM = [21, 17, 'Luminous'], MINNIE = [20, 15, 'Minnie’s Wonderful Christmastime Fireworks'], SKY = 'Fantasy in the Sky';
const nights = { M: d => (d >= 20261223 && d <= 20261229 ? [MINNIE] : d === 20261230 || d === 20261231 ? [[18.5, 12, SKY], [23 + 50 / 60, 15, SKY]] : d === 20270101 ? [[20, 18, EVER[2]]] : [parkHours(String(d)).M[1] < 22 ? [20, 18, EVER[2]] : EVER]), E: d => (d >= 20261127 && d <= 20261230 ? [[21.25, 17, LUM[2]]] : d === 20261231 ? [[18.5, 17, LUM[2]], [23.9, 10, 'New Year’s Eve countdown']] : [LUM]) };
const HEARD = d => d >= 20261223 && d <= 20270101; // the nights whose times were reported, not just usual
export const OVER = { M: ['Cinderella Castle', 'Magic Kingdom'], E: ['World Showcase Lagoon', 'EPCOT'] };
// Where to watch from, in metres from the resort's middle: what to look at, how high, how far and which way
export const VIEW = { M: { sight: 'castle', x: 11, y: 1600, h: 104, dist: 520, yaw: -.1, pitch: 1.53 }, E: { sight: 'sphere', x: 3140, y: -3930, h: 112, dist: 620, yaw: .05, pitch: 1.5 } };
export function tonight(t) { // every show of the day t belongs to, in order
  const date = serviceDay(t), y = Date.UTC(+date.slice(0, 4), +date.slice(4, 6) - 1, +date.slice(6)), t0 = dayStart(y);
  return ['M', 'E'].flatMap(park => nights[park](+date).map(([h, m, name]) => ({ park, name, t0: Math.round(t0 + h * 3600), secs: m * 60, sure: HEARD(+date), key: `${date}${park}${h}` }))).sort((a, b) => a.t0 - b.t0);
}
export const showing = t => tonight(t).filter(s => t >= s.t0 && t < s.t0 + s.secs);
export const OWN = 80; // seconds that Hudson's own show lasts
export const FINALE = 22;

const GOLD = '#ffc65a', WARM = ['#ff4d4d', '#ff8a3c', '#ffd24d'], COOL = ['#4da3ff', '#7be0ff', '#b48bff'], ALL = [...WARM, ...COOL, '#ff6fc0', '#62f08a', '#ffffff', GOLD], HOLIDAY = ['#ff4343', '#45e07a', '#ffffff', GOLD];
const KIND = { ball: 0, ring: 1, willow: 2, two: 3, crackle: 4, palm: 5, fan: 6 }, LIFE = [2.6, 2.4, 4.6, 2.8, 3, 3.2, 2];
function dice(seed) { let a = 2166136261; for (const c of seed) a = Math.imul(a ^ c.charCodeAt(0), 16777619); return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// The whole show, worked out beforehand and the same for everybody: each shell with when it goes up and when it bursts, in seconds from the start
export function compose({ park, secs, key, name }) {
  const r = dice(key), out = [], pick = l => l[Math.floor(r() * l.length)], C = VIEW[park], own = secs <= OWN, wide = park === 'M' ? 185 : 150, back = park === 'M' ? 150 : 0, merry = /Christmas/.test(name || '');
  const add = (t, kind, o = {}) => { const x = C.x + (o.x ?? (r() - .5) * 2) * wide, y = C.y + back + (r() - .5) * 70, low = kind === 'fan', up = low ? .1 : 1.15 + r() * .35, c = o.c || pick(merry ? HOLIDAY : ALL); out.push({ t, b: t + up, x: low ? x : x, y, h: low ? 6 : o.h ?? 125 + r() * 95, gx: x + (C.x - x) * .3, gy: y, kind: KIND[kind], c, d: o.d || pick(merry ? HOLIDAY : ALL), r: o.r ?? { ball: 74, ring: 70, willow: 88, two: 78, crackle: 74, palm: 78, fan: 100 }[kind] * (.8 + r() * .4), life: LIFE[KIND[kind]] * (.9 + r() * .2), tilt: r() * 6.283 }); };
  const acts = { // each a few bursts that belong together, and gives the seconds they take
    mix(t) { let s = 0; for (let i = 0; i < 7; i++) { add(t + s, pick(['ball', 'ring', 'two', 'crackle', 'palm'])); s += .5 + r() * .5; } return s; },
    gold(t) { for (let i = 0; i < 4; i++) add(t + i * 1.3, 'willow', { c: GOLD, d: '#fff0c0', x: [-.7, .7, -.25, .3][i] }); return 5.6; },
    rings(t) { const c = pick(ALL); for (let i = 0; i < 6; i++) add(t + i * .55, 'ring', { c, d: '#ffffff', x: (i - 2.5) / 2.6, h: 150 + (i % 2) * 45 }); return 5; },
    fans(t) { for (let k = 0; k < 3; k++) { const c = pick(merry ? HOLIDAY : ALL); for (const x of [-.95, -.45, .45, .95]) add(t + k * 1.7, 'fan', { x, c, d: '#ffffff' }); } add(t + 3.6, 'two', { x: 0, h: 185, r: 85 }); return 6.4; },
    climb(t) { const p = pick([WARM, COOL, HOLIDAY]); for (let i = 0; i < 9; i++) add(t + i * .34, 'ball', { x: (i - 4) / 4.2, h: 130 + (4 - Math.abs(i - 4)) * 22, c: p[i % p.length], r: 44 }); return 5.4; },
    sparkle(t) { for (let i = 0; i < 6; i++) add(t + i * .5, 'crackle', { c: pick(['#ffffff', GOLD, '#bfe6ff']), r: 66 }); return 5.6; },
    pair(t) { const c = pick(ALL), d = pick(ALL); for (let i = 0; i < 3; i++) for (const x of [-.6, .6]) add(t + i * 1.25, 'two', { x: x * (1 - i * .25), c, d, h: 140 + i * 28 }); return 4.8; },
  }, names = Object.keys(acts), end = secs - FINALE; let t = 1, last = '', n = 0;
  while (t < end - 2) { let a = n++ === 0 ? 'climb' : pick(names); if (a === last) a = names[(names.indexOf(a) + 1) % names.length]; last = a; t += acts[a](t) + (own ? -.9 : .3 + r() * 1.8); }
  for (let s = end; s < secs - 6.5; s += .62 - .34 * (s - end) / (FINALE - 6.5)) { add(s, pick(['ball', 'two', 'crackle', 'ring', 'ball']), { h: 120 + r() * 125 }); if (r() < .3) add(s, 'fan', { x: (r() - .5) * 1.9 }); } // the big finish: faster and faster
  for (const x of [-.95, -.5, 0, .5, .95]) add(secs - 6.1 + Math.abs(x) * .3, 'willow', { x, c: GOLD, d: '#fff4d0', h: 215 - Math.abs(x) * 40, r: 115 }); add(secs - 5.4, 'ball', { x: 0, h: 175, r: 130, c: '#ffffff', d: GOLD });
  return out.sort((a, b) => a.t - b.t);
}

const SLOTS = 40, SPARKS = 100, TAIL = 8; // shells in the air at once, sparks in each, and dots that trail behind each spark
export function createFireworks({ uniforms }, PLACE) {
  const n = SLOTS * SPARKS * TAIL, dir = new Float32Array(n * 4), id = new Float32Array(n * 3), rnd = dice('sparks'); let i = 0;
  for (let s = 0; s < SLOTS; s++) for (let k = 0; k < SPARKS; k++) { const z = 1 - 2 * (k + .5) / SPARKS, a = k * 2.39996 + rnd() * .3, q = Math.sqrt(1 - z * z), w = rnd(); for (let j = 0; j < TAIL; j++) { dir.set([Math.cos(a) * q, z, Math.sin(a) * q, w], i * 4); id.set([s, k / SPARKS, j / (TAIL - 1)], i * 3); i++; } }
  const v4 = () => Array.from({ length: SLOTS }, () => new THREE.Vector4(0, 0, 0, -99)), own = { uP: { value: v4() }, uC: { value: v4() }, uD: { value: v4() }, uG: { value: v4() }, uPx: { value: 1000 } }; // place and age, colour and kind, second colour and size, where it went up from and how long it lasts
  const HEAD = `uniform vec4 uP[${SLOTS}],uC[${SLOTS}],uD[${SLOTS}],uG[${SLOTS}];`;
  const dots = new THREE.ShaderMaterial({ uniforms: own, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `${HEAD} uniform float uPx; attribute vec4 aDir; attribute vec3 aI; varying vec3 vC; varying float vA;
      void main(){ int s=int(aI.x+.5); vec4 P=uP[s],K=uC[s],D=uD[s],G=uG[s]; float kind=K.w,age=P.w,life=G.w,j=aI.z; vec3 p=P.xyz,c=K.rgb; float a=0.,size=3.;
        if(age<0.&&age>-2.){ // on the way up: a short tail of sparks
          float up=G.y,f=1.+age/up,back=aI.y*.16+j*.02; f-=back; if(f>0.&&kind<5.5&&aI.y<.6){ p=mix(vec3(G.x,4.,G.z),P.xyz,1.-(1.-f)*(1.-f)); p.xz+=(aDir.xz)*back*7.; a=max(0.,1.-back/.2)*.8; c=vec3(1.,.8,.5); size=2.6; }
        } else if(age>=0.&&age<life){
          float slow=kind==2.?1.5:kind==5.?1.8:2.7,g=kind==2.?9.:kind==6.?26.:7.; float t=max(0.,age-j*(kind==2.?.34:kind==5.?.3:.24)*min(1.,age*1.4)); vec3 d=aDir.xyz; float v=.86+.2*aDir.w;
          if(kind==1.){ float q=aI.y*6.2832; d=vec3(cos(q),sin(q)*cos(G.y*4.),sin(q)*sin(G.y*4.)); v=1.; }
          if(kind==5.){ float q=floor(aI.y*9.)/9.*6.2832; d=normalize(vec3(cos(q),.55+.25*aDir.w,sin(q))); v=.75+.35*fract(aI.y*9.); }
          if(kind==6.){ float q=(aI.y-.5)*.95; d=normalize(vec3(sin(q),cos(q),aDir.z*.12)); v=.62+.55*aDir.w; slow=1.5; }
          if(kind==3.&&aDir.w<.42){ v*=.52; c=D.rgb; }
          p+=d*D.w*v*(1.-exp(-t*slow)); p.y-=.5*g*t*t*(kind==2.?.42+.1*t:.6);
          float f=1.-age/life; a=min(1.,1.5*pow(f,kind==2.?.8:1.1))*(1.-j*.8); c=mix(c,D.rgb,kind==3.||kind==6.?0.:smoothstep(.45,.95,age/life)*.55); c=mix(vec3(1.),c,smoothstep(.0,.35,age)); c=mix(c,c*c*1.25,.75*smoothstep(.2,.6,age));
          if(kind==4.){ float tw=fract(sin(dot(vec2(aI.y*91.7,floor(age*13.)+aDir.w*9.),vec2(12.9898,78.233)))*43758.5453); a*=mix(1.,step(.55,tw)*1.9,smoothstep(.5,1.2,age)); }
          size=(kind==2.?3.:3.9)*(1.-.55*j)*(kind==5.?1.35:1.);
        }
        vC=c; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); float px=uPx*size/gl_Position.w; vA=a*min(1.,px/1.6); gl_PointSize=clamp(px,1.6,60.); if(a<=.004||p.y<1.) gl_Position=vec4(2.,2.,2.,1.); }`,
    fragmentShader: `varying vec3 vC; varying float vA; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.1,d)*vA; gl_FragColor=vec4(vC*a*1.3+vec3(a*a*a*a*.16),a); }` });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aDir', new THREE.BufferAttribute(dir, 4)); g.setAttribute('aI', new THREE.BufferAttribute(id, 3)); const sparks = new THREE.Points(g, dots); sparks.renderOrder = 40;
  // the light of each burst: on the ground and the water below it, and a soft glow around it in the air
  const q = [], who = [], ix = []; for (let s = 0; s < SLOTS; s++) for (const air of [0, 1]) { const b = q.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { q.push(x, y, air); who.push(s); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); lg.setAttribute('aS', new THREE.Float32BufferAttribute(who, 1)); lg.setIndex(ix);
  const shine = new THREE.ShaderMaterial({ uniforms: own, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `${HEAD} attribute float aS; varying vec2 vU; varying vec3 vC; void main(){ int s=int(aS+.5); vec4 P=uP[s],K=uC[s],D=uD[s]; float a=P.w<0.?0.:exp(-P.w*1.7)*(1.-smoothstep(.7,1.,P.w/uG[s].w)); vU=position.xy; vec4 p;
        if(position.z<.5){ p=viewMatrix*vec4(P.x+position.x*D.w*3.4,1.4,P.z+position.y*D.w*3.4,1.); vC=K.rgb*a*.42; } else { p=viewMatrix*vec4(P.xyz,1.); p.xy+=position.xy*D.w*2.3; vC=K.rgb*a*.42; } gl_Position=a<.01?vec4(2.,2.,2.,1.):projectionMatrix*p; }`,
    fragmentShader: `varying vec2 vU; varying vec3 vC; void main(){ float d=max(0.,1.-length(vU)); gl_FragColor=vec4(vC*d*d,1.); }` });
  const light = new THREE.Mesh(lg, shine); light.renderOrder = 39; const group = new THREE.Group(); group.add(light, sparks); group.visible = false; for (const m of [sparks, light]) m.frustumCulled = false;
  const rgb = new Map(), colour = c => { if (!rgb.has(c)) { const k = new THREE.Color(c).convertLinearToSRGB(); rgb.set(c, [k.r, k.g, k.b]); } return rgb.get(c); }, flash = uniforms.uFlash.value;
  return { group, frame(show, px) { // show: { shells, T }, how far in it is
    flash.setScalar(0); group.visible = !!show; if (!show) return; const { shells, T } = show; own.uPx.value = px; for (const p of own.uP.value) p.w = -99; let lo = 0, hi = shells.length; while (lo < hi) { const m = lo + hi >> 1; shells[m].t < T - 7 ? lo = m + 1 : hi = m; }
    for (let i = lo; i < shells.length && shells[i].t <= T; i++) {
      const s = shells[i], age = T - s.b; if (age > s.life) continue; const k = i % SLOTS, a = colour(s.c), b = colour(s.d), up = s.b - s.t; own.uP.value[k].set(PLACE.x + s.x, s.h, -(PLACE.y + s.y), age); own.uC.value[k].set(...a, s.kind); own.uD.value[k].set(...b, s.r); own.uG.value[k].set(PLACE.x + s.gx, up, -(PLACE.y + s.gy), s.life);
      if (age >= 0) { const f = Math.exp(-age * 2.4) * .26 * s.r / 70; flash.x += a[0] * f; flash.y += a[1] * f; flash.z += a[2] * f; }
    }
    const m = Math.max(flash.x, flash.y, flash.z); if (m > .75) flash.multiplyScalar(.75 / m);
  } };
}
