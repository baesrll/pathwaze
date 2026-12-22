import * as THREE from '../vendor/three.module.min.js';
// What the trains look like. Three car shapes (middle car, cab car, locomotive), one unit long, wide and tall,
// painted in the shader: windows, doors, stripes, roof, windscreen and lights, in the train's line colour.

// Cross-section from the bottom right round to the bottom left, as [across, up].
const HULL = [[.40, 0], [.40, .13], [.5, .15], [.5, .79], [.455, .90], [.33, .965], [0, 1], [-.33, .965], [-.455, .90], [-.5, .79], [-.5, .15], [-.40, .13], [-.40, 0]];
function hull(rings) { // rings: [x, width, height above the floor], nose last
  const v = [], at = ([x, w, h], [z, y]) => [x, y <= .15 ? y : .15 + (y - .15) * h, z * w], quad = (a, b, c, d) => v.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let r = 1; r < rings.length; r++) for (let i = 1; i < HULL.length; i++) quad(at(rings[r - 1], HULL[i - 1]), at(rings[r], HULL[i - 1]), at(rings[r], HULL[i]), at(rings[r - 1], HULL[i]));
  for (const [ring, back] of [[rings[0], true], [rings.at(-1), false]]) for (let i = 1; i < HULL.length - 1; i++) { const a = at(ring, HULL[0]), b = at(ring, HULL[i]), c = at(ring, HULL[i + 1]); v.push(...a, ...(back ? c : b), ...(back ? b : c)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g;
}
export const carShapes = () => [
  hull([[-.5, 1, 1], [.5, 1, 1]]),
  hull([[-.5, 1, 1], [.44, 1, 1], [.485, .97, .95], [.5, .9, .84]]),
  hull([[-.5, 1, 1], [.30, 1, 1], [.40, .98, .93], [.475, .9, .62], [.5, .82, .5]]),
];

// aLook: line colour, and the kind of car (0 PATH, 1 Metro-North electric, 2 Metro-North coach, 3 locomotive, 4 subway)
// aPart: 1 for the front of the train, -1 for the back, 0 between; and the car's real length in metres
export function carMaterial(C) {
  return new THREE.ShaderMaterial({
    uniforms: { uPlain: { value: 0 }, uNight: { value: 0 }, uBody: { value: C('#ffffff') } }, transparent: true, side: THREE.DoubleSide, // transparent only so it is painted after the lines
    vertexShader: `attribute vec4 aLook; attribute vec2 aPart; varying vec3 vP,vN,vW,vC; varying float vK,vE,vL;
      void main(){ vP=position; vN=normal; vC=aLook.rgb; vK=aLook.a; vE=aPart.x; vL=aPart.y;
        mat3 m=mat3(instanceMatrix); vec3 s=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])); vW=normalize(m*(normal/s));
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float uPlain,uNight; uniform vec3 uBody; varying vec3 vP,vN,vW,vC; varying float vK,vE,vL;
      float box(vec2 p,vec2 c,vec2 h){ vec2 d=abs(p-c)-h, w=fwidth(p)+1e-4; return (1.-smoothstep(-w.x,w.x,d.x))*(1.-smoothstep(-w.y,w.y,d.y)); }
      void main(){
        float y=vP.y, z=vP.z, x=vP.x; bool path=vK<.5, coach=vK>1.5&&vK<2.5, loco=vK>2.5&&vK<3.5, sub=vK>3.5;
        vec3 steel=path?vec3(.82,.84,.87):vec3(.78,.80,.84), dark=vec3(.09,.10,.13), c=steel, lamp=vec3(0.);
        vec3 warm=vec3(1.,.86,.58), pane=mix(vec3(.13,.17,.23),warm,uNight*.92);
        if(abs(vN.z)>.72&&y>.145){                                   // sides
          c*=.94+.06*step(.5,fract(y*22.))*(1.-smoothstep(.2,.5,fwidth(y)*22.));   // fluted steel
          if(loco){
            c=mix(vec3(.80,.82,.85),vC,smoothstep(.40,.42,y)); c=mix(c,vec3(1.),box(vec2(x,y),vec2(0.,.41),vec2(.5,.018)));
            float g=box(vec2(x,y),vec2(-.18,.62),vec2(.26,.10)); c=mix(c,c*.45,g*step(.5,fract(x*46.)));                       // air grilles
            c=mix(c,pane,box(vec2(x,y),vec2(.335,.66),vec2(.03,.07)));
          } else {
            bool four=sub&&vL>17.; float n=path||(sub&&!four)?3.:2., spread=path||sub?.31:coach?.44:.26, dw=path?.047:sub?.040:.032, door=0.;
            if(four) door=max(step(abs(abs(x)-.125),.035),step(abs(abs(x)-.375),.035)); // four doors a side on the longer cars
            else for(float i=0.;i<3.;i++){ if(i<n) door=max(door,step(abs(x-(n>2.5?(i-1.)*spread:(i*2.-1.)*spread)),dw)); }
            float cell=coach?vL*.52:path?vL*.62:vL*.5, u=abs(fract(x*cell)-.5), aa=fwidth(x*cell), lit=1.-smoothstep(.36-aa,.36+aa,u); lit=mix(lit,.72,smoothstep(.35,.9,aa));
            float band=smoothstep(.485,.495,y)*(1.-smoothstep(.735,.745,y));
            vec3 wall=path?dark:sub?mix(steel*.8,dark,.35):mix(steel*.62,dark,.55); c=mix(c,wall,band*(1.-door)); c=mix(c,pane,smoothstep(.51,.52,y)*(1.-smoothstep(.71,.72,y))*lit*(1.-door)*step(abs(x),.475));
            if(!sub) c=mix(c,vC,smoothstep(.355,.365,y)*(1.-smoothstep(.445,.455,y))); else c=mix(c,vC,smoothstep(.755,.765,y));                                                 // the line's stripe
            if(door>.5){ c=mix(path?vec3(.70,.73,.78):steel*.9,vC,path?0.:.0); float dx=fract((x+.5)*vL*1.2); c=mix(c,pane,step(.48,y)*step(y,.72)*step(.14,dx)*step(dx,.86)); if(!sub) c=mix(c,vC,step(.36,y)*step(y,.45)*.85); }
          }
          c=mix(c,dark,1.-smoothstep(.16,.19,y));
        } else if(y<=.16&&abs(vN.x)<.6){                              // wheels and underframe
          c=vec3(.10,.11,.14); vec2 q=vec2((abs(x)-.34)*vL,(y-.06)*3.8); float two=min(length(q-vec2(-1.1,0.)),length(q-vec2(1.1,0.))); c=mix(vec3(.42,.44,.48),c,smoothstep(.34,.42,two));
        } else if(vN.y>.35&&abs(vN.x)<.35){                           // roof: line colour down the middle, air conditioning on top
          c=mix(vec3(.60,.62,.67),vC,1.-smoothstep(.30,.32,abs(z)));
          if(loco){ float fan=min(min(length(vec2((x+.32)*8.,z*1.4)),length(vec2((x+.12)*8.,z*1.4))),length(vec2((x-.08)*8.,z*1.4))); c=mix(vec3(.12,.13,.16),c,smoothstep(.34,.38,fan)); }
          else { float ac=box(vec2(abs(x),z),vec2(.25,0.),vec2(.085,.2)); c=mix(c,vec3(.36,.38,.43)*(.85+.3*step(.5,fract(x*70.))),ac); }
        } else if(vE!=0.&&(vN.x>.12||x>.44)){                         // cab end: windscreen, sign and lights
          c=loco?mix(vec3(.80,.82,.85),vC,smoothstep(.40,.42,y)):path||sub?vec3(.12,.13,.16):mix(steel,vC,step(y,.44)*step(.34,y));
          c=mix(c,vec3(.08,.10,.14),box(vec2(z,y),vec2(0.,loco?.68:.66),vec2(.40,loco?.10:.13))); c=mix(c,steel,box(vec2(z,y),vec2(0.,.57),vec2(.012,.22))*(loco?0.:.8));
          float l=min(length(vec2((abs(z)-.33)*1.,(y-.30)*1.15)),loco?length(vec2(z,(y-.52)*1.15)):9.); vec3 k=vE>0.?vec3(1.,.97,.84):vec3(1.,.16,.12); lamp=k*(1.-smoothstep(.055,.075,l)); lamp+=k*.35*uNight*(1.-smoothstep(.05,.26,l));
          if(sub){ float b=length(vec2(z*1.05,(y-.40)*1.25)); c=mix(c,steel,1.-smoothstep(.170,.185,b)); c=mix(c,vC,1.-smoothstep(.140,.155,b)); if(vE>0.) lamp+=vC*.35*uNight*(1.-smoothstep(.14,.155,b)); } // the line's bullet
          if(!loco) lamp+=vec3(1.,.78,.30)*box(vec2(z,y),vec2(0.,.835),vec2(.2,.022));
        } else if(abs(vN.x)>.7){ c=mix(steel*.6,dark,step(abs(z),.2)*step(.15,y)*step(y,.78)); }                             // between cars
        float sun=max(0.,dot(normalize(vW),normalize(vec3(-.5,1.,.6)))), shade=mix(.60+.48*sun,.50+.40*sun,uNight);
        bool glow=uNight>.02&&distance(c,pane)<.03; vec3 near=glow?mix(c*shade,c,uNight):c*shade; near=mix(near,vec3(1.),0.)+lamp;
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
