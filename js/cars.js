import * as THREE from '../vendor/three.module.min.js';
// What the trains look like: car shapes one unit long, wide and tall, painted in the shader. Metro-North's middle car,
// cab car and locomotive wear their line's colour. PATH's two cars are its PA-5: steel sides and an arched blue cab.

// Cross-section from the bottom right round to the bottom left, as [across, up].
const BOXY = [[.40, 0], [.40, .13], [.5, .15], [.5, .79], [.455, .90], [.33, .965], [0, 1], [-.33, .965], [-.455, .90], [-.5, .79], [-.5, .15], [-.40, .13], [-.40, 0]];
const ARCH = [[.40, 0], [.40, .13], [.5, .15], ...Array.from({ length: 11 }, (_, i) => { const t = i / 10 * Math.PI / 2; return [i < 10 ? .5 * Math.cos(t) ** .75 : 0, .79 + .21 * Math.sin(t) ** .9]; })], PA5 = [...ARCH, ...ARCH.slice(0, -1).reverse().map(([z, y]) => [-z, y])];
function hull(rings, HULL = BOXY, boxes = []) { // rings: [x, width, height above the floor], nose last. boxes: extra parts, [x0, x1, y0, y1, half width]
  const v = [], at = ([x, w, h], [z, y]) => [x, y <= .15 ? y : .15 + (y - .15) * h, z * w], quad = (a, b, c, d) => v.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let r = 1; r < rings.length; r++) for (let i = 1; i < HULL.length; i++) quad(at(rings[r - 1], HULL[i - 1]), at(rings[r], HULL[i - 1]), at(rings[r], HULL[i]), at(rings[r - 1], HULL[i]));
  for (const [ring, back] of [[rings[0], true], [rings.at(-1), false]]) for (let i = 1; i < HULL.length - 1; i++) { const a = at(ring, HULL[0]), b = at(ring, HULL[i]), c = at(ring, HULL[i + 1]); v.push(...a, ...(back ? b : c), ...(back ? c : b)); }
  for (const [x0, x1, y0, y1, w] of boxes) {
    quad([x1, y0, w], [x1, y0, -w], [x1, y1, -w], [x1, y1, w]); quad([x0, y1, w], [x1, y1, w], [x1, y1, -w], [x0, y1, -w]);
    quad([x0, y0, w], [x1, y0, w], [x1, y1, w], [x0, y1, w]); quad([x1, y0, -w], [x0, y0, -w], [x0, y1, -w], [x1, y1, -w]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g;
}
export const carShapes = () => [
  hull([[-.5, 1, 1], [.5, 1, 1]]),
  hull([[-.5, 1, 1], [.44, 1, 1], [.485, .97, .95], [.5, .9, .84]]),
  hull([[-.5, 1, 1], [.30, 1, 1], [.40, .98, .93], [.475, .9, .62], [.5, .82, .5]]),
  hull([[-.5, 1, 1], [.5, 1, 1]], PA5),
  hull([[-.5, 1, 1], [.491, 1, 1], [.5, .97, .985]], PA5, [[.49, .507, .10, .165, .47], [.49, .52, .045, .095, .075]]), // with its bumper and coupler
];

// The PA-5's front, side and destination signs, drawn once
export const SIGNS = ['WTC', '33S', 'HOB', 'JSQ', 'NWK'];
function picture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}
function pa5() {
  const BLUE = '#1556d6', STEEL = '#c3c7cc', RIM = '#8d9299', GLASS = '#1a1f27';
  const block = (g, x, y, w, h, r, fill, line, lw = 4) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill(); if (line) { g.strokeStyle = line; g.lineWidth = lw; g.stroke(); } };
  const poly = (g, pts, fill, line, lw = 4) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = lw; g.lineJoin = 'round'; g.stroke(); } };
  const mark = (g, x, y, k) => { // the white ticket-shaped mark and the name under it
    g.save(); g.translate(x, y); g.scale(k, k); poly(g, [[14, 0], [92, 0], [80, 50], [22, 50], [14, 64], [10, 50], [2, 44]], '#fff'); poly(g, [[34, 13], [74, 13], [67, 38], [27, 38]], BLUE);
    g.fillStyle = '#fff'; g.font = 'italic 900 50px Arial, Helvetica, sans-serif'; g.textBaseline = 'top'; g.fillText('PATH', 2, 74, 152); g.restore();
  };
  const face = picture(1280, 1170, g => {
    g.scale(2, 2); g.fillStyle = BLUE; g.fillRect(0, 0, 640, 585);
    block(g, 240, 30, 166, 56, 9, '#15171b', '#0d3fa6', 3); // the sign's box
    block(g, 14, 138, 172, 218, 22, GLASS, '#0d2f7d', 7); poly(g, [[30, 330], [90, 152], [128, 152], [66, 340]], '#2b333f'); // the driver's window, with a reflection
    mark(g, 462, 142, 1.02);
    for (const side of [0, 1]) { // light panels
      g.save(); if (side) { g.translate(640, 0); g.scale(-1, 1); }
      poly(g, [[0, 350], [16, 350], [22, 366], [76, 366], [112, 398], [180, 398], [180, 585], [0, 585]], STEEL, RIM, 3);
      poly(g, [[18, 392], [66, 392], [108, 428], [168, 428], [168, 556], [104, 556], [18, 486]], '#a4a9b0', '#7d838b', 3);
      for (const [x, y] of [[38, 420], [74, 446]]) { g.beginPath(); g.arc(x, y, 12, 0, 7); g.fillStyle = '#5a5f67'; g.fill(); g.strokeStyle = '#d9dce0'; g.lineWidth = 3; g.stroke(); }
      g.beginPath(); g.arc(134, 500, 27, 0, 7); g.fillStyle = '#e6e8ea'; g.fill(); g.strokeStyle = '#70757d'; g.lineWidth = 4; g.stroke(); g.restore();
    }
    const d = g.createLinearGradient(208, 0, 430, 0); d.addColorStop(0, '#aeb3b9'); d.addColorStop(.3, '#d3d6da'); d.addColorStop(.7, '#c9cdd1'); d.addColorStop(1, '#a5aab1');
    block(g, 208, 112, 222, 480, 6, d, '#6f757e', 5); block(g, 256, 140, 116, 214, 20, GLASS, '#eceef0', 9); poly(g, [[270, 330], [318, 156], [340, 156], [292, 340]], '#2b333f');
    g.strokeStyle = '#4c525b'; g.lineWidth = 7; g.lineCap = 'round'; for (const y of [352, 414, 476]) { g.beginPath(); g.moveTo(230, y); g.lineTo(319, y + 34); g.lineTo(408, y); g.stroke(); } // the ribs on the door
    g.fillStyle = '#5b616a'; g.fillRect(214, 330, 12, 34);
  });
  const side = picture(4096, 660, g => { // 15.5 m long; x in centimetres, y from the shoulder down
    g.scale(4096 / 1550, 660 / 259); const f = g.createLinearGradient(0, 0, 0, 259); f.addColorStop(0, '#dfe2e5'); f.addColorStop(.12, '#c6cace'); f.addColorStop(.55, '#b4b9bf'); f.addColorStop(.7, '#cdd0d4'); f.addColorStop(1, '#9fa5ac'); g.fillStyle = f; g.fillRect(0, 0, 1550, 259);
    for (let y = 150; y < 250; y += 9) { g.fillStyle = '#8f959d'; g.fillRect(0, y, 1550, 2.4); g.fillStyle = '#e6e8ea'; g.fillRect(0, y + 2.4, 1550, 2); } // fluted steel
    g.fillStyle = '#9aa0a8'; g.fillRect(0, 24, 1550, 2.5);
    const window = (x, w) => { block(g, x, 58, w, 78, 10, GLASS, '#e3e5e8', 4); poly(g, [[x + w * .16, 130], [x + w * .42, 64], [x + w * .6, 64], [x + w * .34, 130]], '#262e39'); };
    for (const x of [294, 775, 1256]) { // doors
      block(g, x - 74, 32, 148, 228, 4, '#a9aeb5', '#747a83', 4); for (const s of [-1, 1]) { block(g, x + (s < 0 ? -68 : 3), 38, 65, 222, 3, '#c9cdd2'); block(g, x + (s < 0 ? -56 : 15), 56, 41, 98, 12, GLASS, '#eceef0', 4); } g.fillStyle = '#6d737c'; g.fillRect(x - 1.5, 36, 3, 224);
    }
    for (const x of [534, 1016]) { window(x - 138, 104); window(x + 34, 104); block(g, x - 26, 60, 52, 58, 4, BLUE); mark(g, x - 19, 68, .26); }
    window(66, 110); window(1374, 110);
  });
  const signs = picture(512, 5 * 160, g => { g.fillStyle = '#000'; g.fillRect(0, 0, 512, 800); g.font = '700 118px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; ['WTC', '33 ST', 'HOBOKEN', 'JSQ', 'NEWARK'].forEach((t, i) => g.fillText(t, 256, i * 160 + 84, 480)); });
  return { face, side, signs };
}

// aLook: line colour, and the kind of car (0 PATH, 1 Metro-North electric, 2 Metro-North coach, 3 locomotive)
// aPart: 1 for the front of the train, -1 for the back, 0 between; the car's real length in metres; and PATH's destination, from SIGNS
export function carMaterial(C) {
  const { face, side, signs } = pa5();
  return new THREE.ShaderMaterial({
    uniforms: { uPlain: { value: 0 }, uNight: { value: 0 }, uBody: { value: C('#ffffff') }, uFace: { value: face }, uSide: { value: side }, uSigns: { value: signs } }, transparent: true, side: THREE.DoubleSide, // transparent only so it is painted after the lines
    vertexShader: `attribute vec4 aLook; attribute vec3 aPart; varying vec3 vP,vN,vW,vC; varying float vK,vE,vL,vT;
      void main(){ vP=position; vN=normal; vC=aLook.rgb; vK=aLook.a; vE=aPart.x; vL=aPart.y; vT=aPart.z;
        mat3 m=mat3(instanceMatrix); vec3 s=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])); vW=normalize(m*(normal/s));
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float uPlain,uNight; uniform vec3 uBody; uniform sampler2D uFace,uSide,uSigns; varying vec3 vP,vN,vW,vC; varying float vK,vE,vL,vT;
      float box(vec2 p,vec2 c,vec2 h){ vec2 d=abs(p-c)-h, w=fwidth(p)+1e-4; return (1.-smoothstep(-w.x,w.x,d.x))*(1.-smoothstep(-w.y,w.y,d.y)); }
      void main(){
        float y=vP.y, z=vP.z, x=vP.x; bool path=vK<.5, coach=vK>1.5&&vK<2.5, loco=vK>2.5; float self=0., front=0.;
        vec2 fu=vec2(.5-z/.97,(y-.15)/.837), su=(fu-vec2(.38,.86))/vec2(.25,.08); // where this is on the drawings of the front and the sign
        vec3 tf=texture2D(uFace,fu).rgb, ts=texture2D(uSide,vec2(.5+x*sign(z),(y-.15)/.7)).rgb; float tg=texture2D(uSigns,vec2(su.x,(4.-floor(vT+.5)+clamp(su.y,.03,.97))/5.)).r;
        vec3 steel=vec3(.78,.80,.84), dark=vec3(.09,.10,.13), c=steel, lamp=vec3(0.);
        vec3 warm=vec3(1.,.86,.58), pane=mix(vec3(.13,.17,.23),warm,uNight*.92);
        if(path){
          vec3 blue=vec3(.082,.337,.839); bool wrap=vE!=0.&&x>.482&&y>.46; // the cab's blue runs a little way round the corner
          if(x>.5005) c=vec3(.33,.35,.39)*(vN.x>.5&&y>.12&&y<.145?.55:1.);                                                       // bumper and coupler
          else if(vE!=0.&&vN.x>.7){                                                                                            // the front
            c=y<.15?dark:tf; if(all(greaterThan(su,vec2(0.)))&&all(lessThan(su,vec2(1.)))) lamp+=vec3(1.,.16,.07)*tg;
            float l=length(vec2((abs(z)-.283)*2.9,(y-.272)*3.7)), bulb=1.-smoothstep(.12,.17,l); vec3 k=vE>0.?vec3(1.,.72,.24):vec3(.95,.07,.05); front=1.;
            c=mix(c,vec3(0.),bulb); lamp+=mix(k,vE>0.?vec3(1.,.96,.80):vec3(1.,.30,.24),1.-smoothstep(.0,.13,l))*bulb+k*(.42+.35*uNight)*pow(max(0.,1.-l/.60),2.)*(1.-bulb);
          } else if(abs(vN.z)>.72&&y>.145){                                                                                     // the sides
            c=wrap?blue:ts; float win=(1.-smoothstep(.16,.34,dot(ts,vec3(.333))))*step(ts.b,.4)*(wrap?0.:1.); c=mix(c,warm,win*uNight*.92); self=win*uNight; c=mix(c,dark,1.-smoothstep(.16,.175,y));
          } else if(y<=.16&&abs(vN.x)<.6){                                                                                      // wheels and underframe
            c=vec3(.10,.11,.14); vec2 q=vec2((abs(x)-.34)*vL,(y-.06)*3.8); float two=min(length(q-vec2(-1.05,0.)),length(q-vec2(1.05,0.))); c=mix(vec3(.42,.44,.48),c,smoothstep(.34,.42,two));
          } else if(vN.y>.2||vN.x<.5&&y>.79){                                                                                   // the roof: ribbed steel, air conditioning on top
            float rib=fract(z*26.), far1=smoothstep(.25,.6,fwidth(z)*26.); c=wrap?blue:vec3(.77,.79,.82)*mix(.86+.14*step(.35,rib),.95,far1);
            if(!wrap) c=mix(c,vec3(.55,.57,.61)*(.88+.18*step(.5,fract(x*70.))),box(vec2(abs(x),z),vec2(.27,0.),vec2(.085,.2)));
          } else c=mix(steel*.6,dark,step(abs(z),.2)*step(.15,y)*step(y,.78));                                                  // between cars
        } else if(abs(vN.z)>.72&&y>.145){                             // Metro-North from here on: sides
          c*=.94+.06*step(.5,fract(y*22.))*(1.-smoothstep(.2,.5,fwidth(y)*22.));   // fluted steel
          if(loco){
            c=mix(vec3(.80,.82,.85),vC,smoothstep(.40,.42,y)); c=mix(c,vec3(1.),box(vec2(x,y),vec2(0.,.41),vec2(.5,.018)));
            float g=box(vec2(x,y),vec2(-.18,.62),vec2(.26,.10)); c=mix(c,c*.45,g*step(.5,fract(x*46.)));                       // air grilles
            c=mix(c,pane,box(vec2(x,y),vec2(.335,.66),vec2(.03,.07)));
          } else {
            float door=step(abs(abs(x)-(coach?.44:.26)),.032);
            float cell=coach?vL*.52:vL*.5, u=abs(fract(x*cell)-.5), aa=fwidth(x*cell), lit=1.-smoothstep(.36-aa,.36+aa,u); lit=mix(lit,.72,smoothstep(.35,.9,aa));
            float band=smoothstep(.485,.495,y)*(1.-smoothstep(.735,.745,y));
            vec3 wall=mix(steel*.62,dark,.55); c=mix(c,wall,band*(1.-door)); c=mix(c,pane,smoothstep(.51,.52,y)*(1.-smoothstep(.71,.72,y))*lit*(1.-door)*step(abs(x),.475));
            c=mix(c,vC,smoothstep(.355,.365,y)*(1.-smoothstep(.445,.455,y)));                                                 // the line's stripe
            if(door>.5){ c=steel*.9; float dx=fract((x+.5)*vL*1.2); c=mix(c,pane,step(.48,y)*step(y,.72)*step(.14,dx)*step(dx,.86)); c=mix(c,vC,step(.36,y)*step(y,.45)*.85); }
          }
          c=mix(c,dark,1.-smoothstep(.16,.19,y));
        } else if(y<=.16&&abs(vN.x)<.6){                              // wheels and underframe
          c=vec3(.10,.11,.14); vec2 q=vec2((abs(x)-.34)*vL,(y-.06)*3.8); float two=min(length(q-vec2(-1.1,0.)),length(q-vec2(1.1,0.))); c=mix(vec3(.42,.44,.48),c,smoothstep(.34,.42,two));
        } else if(vN.y>.35&&abs(vN.x)<.35){                           // roof: line colour down the middle, air conditioning on top
          c=mix(vec3(.60,.62,.67),vC,1.-smoothstep(.30,.32,abs(z)));
          if(loco){ float fan=min(min(length(vec2((x+.32)*8.,z*1.4)),length(vec2((x+.12)*8.,z*1.4))),length(vec2((x-.08)*8.,z*1.4))); c=mix(vec3(.12,.13,.16),c,smoothstep(.34,.38,fan)); }
          else { float ac=box(vec2(abs(x),z),vec2(.25,0.),vec2(.085,.2)); c=mix(c,vec3(.36,.38,.43)*(.85+.3*step(.5,fract(x*70.))),ac); }
        } else if(vE!=0.&&(vN.x>.12||x>.44)){                         // cab end: windscreen, sign and lights
          c=loco?mix(vec3(.80,.82,.85),vC,smoothstep(.40,.42,y)):mix(steel,vC,step(y,.44)*step(.34,y));
          c=mix(c,vec3(.08,.10,.14),box(vec2(z,y),vec2(0.,loco?.68:.66),vec2(.40,loco?.10:.13))); c=mix(c,steel,box(vec2(z,y),vec2(0.,.57),vec2(.012,.22))*(loco?0.:.8));
          float l=min(length(vec2((abs(z)-.33)*1.,(y-.30)*1.15)),loco?length(vec2(z,(y-.52)*1.15)):9.); vec3 k=vE>0.?vec3(1.,.97,.84):vec3(1.,.16,.12); lamp=k*(1.-smoothstep(.055,.075,l)); lamp+=k*.35*uNight*(1.-smoothstep(.05,.26,l));
          if(!loco) lamp+=vec3(1.,.78,.30)*box(vec2(z,y),vec2(0.,.835),vec2(.2,.022));
        } else if(abs(vN.x)>.7){ c=mix(steel*.6,dark,step(abs(z),.2)*step(.15,y)*step(y,.78)); }                             // between cars
        float sun=max(0.,dot(normalize(vW),normalize(vec3(-.5,1.,.6)))), shade=mix(.60+.48*sun,.50+.40*sun,uNight); shade=mix(shade,max(shade,mix(1.02,.80,uNight)),front);
        bool glow=uNight>.02&&distance(c,pane)<.03; vec3 near=mix(c*shade,c,glow?uNight:self)+lamp;
        vec3 far=(vN.y>.35&&abs(z)<.31)?vC:uBody;                                                             // from a distance: a plain bar in the line's colour
        gl_FragColor=vec4(mix(near,far,uPlain),1.);
      }`,
  });
}
// Soft shadow under each car, and at night the light its headlights throw ahead.
export const glowMaterial = () => new THREE.ShaderMaterial({
  uniforms: { uNight: { value: 0 }, uA: { value: 1 } }, transparent: true, depthTest: false, depthWrite: false,
  vertexShader: `attribute float aKind; varying vec2 vU; varying float vK; void main(){ vU=position.xz; vK=aKind; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform float uNight,uA; varying vec2 vU; varying float vK; void main(){
    if(vK<.5){ vec2 e=smoothstep(vec2(.5),vec2(.40,.24),abs(vU)); gl_FragColor=vec4(0.,0.,.02,.34*e.x*e.y*uA); }
    else { float x=vU.x+.5, w=.10+.36*x, k=(1.-smoothstep(w*.4,w,abs(vU.y)))*(1.-x)*(1.-x); gl_FragColor=vec4(1.,.93,.72,.55*k*uNight*uA); } }`,
});
