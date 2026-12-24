// Hudson's mom: a robot too, who stands next to him, talks with him, watches the parades and keeps him on task. She is our own drawing, and her voice is computer-made like his.
import * as THREE from '../vendor/three.module.min.js';
import { today } from './outfits.js';

// What the two of them talk about, line by line: pal- is Hudson, mom- is his mom
export const MEET = ['pal-hi', 'mom-hi', 'pal-hi2', 'mom-hi2'];
export const CHATS = [['pal-fav', 'mom-fav', 'pal-fav2', 'mom-fav2'], ['mom-lunch', 'pal-lunch', 'mom-lunch2', 'pal-lunch2'], ['pal-knock', 'mom-knock', 'pal-knock2', 'mom-knock2', 'pal-knock3'], ['mom-hat', 'pal-hat', 'mom-hat2', 'pal-hat2'], ['mom-mono', 'pal-mono', 'mom-mono2'], ['mom-lost', 'pal-lost', 'mom-lost2'], ['mom-dream', 'pal-dream', 'mom-dream2']];

// and with the dispatcher, who answers on the AI radio: dsp-
const CALLS = [['mom-tired', 'dsp-tired', 'pal-tired'], ['pal-song', 'dsp-song', 'mom-song', 'dsp-song2'], ['pal-pizza', 'dsp-pizza', 'pal-pizza2', 'dsp-pizza2', 'mom-pizza'], ['mom-look', 'dsp-look', 'mom-look2', 'dsp-look2'], ['pal-where', 'dsp-where', 'pal-where2', 'dsp-where2', 'mom-where'], ['pal-check', 'dsp-check', 'pal-check2', 'dsp-check2', 'mom-check']];
const deck = make => { let l = []; return () => { if (!l.length) l = make().map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]); return l.shift(); }; }, say = (l, gap = .12) => l.map(k => [k, null, { gap }]); // each one once before any comes again
const chat = deck(() => CHATS), call = deck(() => CALLS), guest = deck(() => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]); let met = false, turn = 0;
export function banter() { // the next thing they talk about. The first time, he introduces her
  if (!met) { met = true; return { kind: 'chat', list: say([...MEET, ...call()], .2) }; } return ++turn % 2 ? { kind: 'chat', list: say(chat(), .2) } : { kind: 'call', list: say(call(), .15) };
}
// Asking people in the parks how they are doing. The people and what they say are made up. Three of them each time; hello and goodbye come from Hudson
export const guests = () => [...say(['pal-ask'], .3), ...[guest(), guest(), guest()].flatMap(n => say([(n % 2 ? 'pal' : 'mom') + '-ask' + n, 'gst-' + n, (n % 2 ? 'mom' : 'pal') + '-ask' + n], .25)), ...say(['pal-bye'], .3)];
// where they stand, in metres from the resort's middle, and what is behind them
export const ASK = { M: { name: 'Main Street, U.S.A.', x: 10, y: 1406, back: [11, 1553] }, E: { name: 'EPCOT', x: 3092, y: -3371, back: [3125, -3351] }, H: { name: 'Hollywood Studios', x: 2016, y: -5369, back: [2028, -5402], far: true }, A: { name: 'Animal Kingdom', x: -872, y: -5253, back: [-913, -5273], far: true } };

export function createMom(canvas) {
  const gl = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, .1, 50); cam.position.set(0, .5, 9.6); cam.lookAt(0, .12, 0);
  scene.add(new THREE.HemisphereLight('#ffffff', '#6a5a70', 2.1)); const sun = new THREE.DirectionalLight('#fff4e0', 2.4); sun.position.set(-3, 5, 6); scene.add(sun); const rim = new THREE.DirectionalLight('#ffc4b0', 1.4); rim.position.set(5, 2, -3); scene.add(rim);
  const M = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: .42, metalness: .05, ...o }), shell = M('#f6f3ee', { roughness: .3 }), plum = M('#7a4fb0', { roughness: .6 }), deep = M('#5b3789', { roughness: .6 }), rose = M('#e2608f'), cream = M('#fff4e2', { roughness: .8 }), pearl = M('#fffaf0', { roughness: .15, metalness: .15 }), hair = M('#c9cedb', { roughness: .6 }), dark = M('#0b0e16', { roughness: .25 }), gold = M('#ffb020', { roughness: .35 }), steel = M('#b9c0ca', { roughness: .32, metalness: .25 });
  const put = (p, g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o; }, all = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(); all.add(body, head); scene.add(all); all.scale.setScalar(.94);
  // a long dress with an apron, a string of pearls, and one big wheel
  const gown = [[0, -1.62], [.8, -1.6], [.88, -1.52], [.76, -1.05], [.56, -.6], [.44, -.28], [0, -.2]].map(([x, y]) => new THREE.Vector2(x, y)), dress = put(body, new THREE.LatheGeometry(gown, 44), plum); dress.scale.z = .88; const hem = put(body, new THREE.TorusGeometry(.85, .05, 12, 48), cream, 0, -1.53); hem.rotation.x = Math.PI / 2; hem.scale.y = .88;
  const apron = put(body, new THREE.LatheGeometry(gown.slice(2, 6).map(p => new THREE.Vector2(p.x + .022, p.y + .03)), 24, -.62, 1.24), cream); apron.scale.z = .9; put(body, new THREE.TorusGeometry(.595, .045, 10, 44), deep, 0, -.63).rotation.x = Math.PI / 2; const pocket = put(body, new THREE.SphereGeometry(.19, 24, 16), deep, 0, -1.08, .7); pocket.scale.set(1.15, .8, .22); const love = put(body, new THREE.SphereGeometry(.05, 14, 10), rose, -.035, -1.05, .75); love.scale.z = .5; const love2 = love.clone(); love2.position.x = .035; body.add(love2); put(body, new THREE.ConeGeometry(.078, .1, 16), rose, 0, -1.115, .75).rotation.x = Math.PI;
  const wheel = put(body, new THREE.SphereGeometry(.42, 32, 24), dark, 0, -1.68); const hub = put(body, new THREE.TorusGeometry(.42, .03, 10, 40), steel, 0, -1.68); hub.rotation.y = Math.PI / 2;
  put(body, new THREE.CylinderGeometry(.2, .26, .24, 24), steel, 0, -.18); for (let i = 0; i < 17; i++) { const a = -1.75 + i * 3.5 / 16; put(body, new THREE.SphereGeometry(.058, 16, 12), pearl, Math.sin(a) * .45, -.33 - .1 * Math.cos(a), Math.cos(a) * .44); }
  // a round head with a wide window, silver curls with a bun on top, pearl earrings and round glasses
  const skull = put(head, new THREE.SphereGeometry(.92, 48, 36), shell, 0, .58); skull.scale.set(1.06, .84, .9); const band = put(head, new THREE.SphereGeometry(.8, 44, 30), rose, 0, .56, .16); band.scale.set(1.04, .74, .92); const pane = put(head, new THREE.SphereGeometry(.76, 44, 30), dark, 0, .56, .24); pane.scale.set(1, .68, .92);
  const curl = (x, y, z, r) => put(head, new THREE.SphereGeometry(r, 24, 18), hair, x, y, z); for (let i = 0; i < 9; i++) { const a = -1.32 + i * 2.64 / 8; curl(Math.sin(a) * .93, .66 + Math.cos(a) * .6, .22, .215); curl(Math.sin(a) * .9, .64 + Math.cos(a) * .58, -.2, .27); } for (const g of [-1, 1]) { curl(g * .99, .62, -.08, .25); curl(g * .95, .38, -.14, .22); put(head, new THREE.SphereGeometry(.085, 18, 14), pearl, g * 1.02, .27, .16); }
  const cap = new THREE.Group(); cap.position.set(0, 1.36, -.06); head.add(cap); put(cap, new THREE.SphereGeometry(.34, 32, 24), hair, 0, .1).scale.y = .88; put(cap, new THREE.TorusGeometry(.29, .05, 12, 40), rose, 0, -.08).rotation.x = Math.PI / 2; const pin = put(cap, new THREE.CylinderGeometry(.022, .022, .95, 10), gold, 0, .14, .05); pin.rotation.z = 1.15; put(pin, new THREE.SphereGeometry(.06, 14, 10), pearl, 0, .48);
  for (const g of [-1, 1]) put(head, new THREE.TorusGeometry(.265, .028, 12, 44), gold, g * .285, .6, .99); put(head, new THREE.TorusGeometry(.06, .024, 10, 20, Math.PI), gold, 0, .61, 1);
  const fc = document.createElement('canvas'); fc.width = 300; fc.height = 172; const g = fc.getContext('2d'), tex = new THREE.CanvasTexture(fc); tex.colorSpace = THREE.SRGBColorSpace; put(head, new THREE.PlaneGeometry(1.32, .757), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false }), 0, .56, .95).renderOrder = 3;
  const arm = x => { const a = new THREE.Group(); a.position.set(x * .5, -.52, .05); all.add(a); put(a, new THREE.CapsuleGeometry(.105, .48, 8, 18), plum, 0, -.3); put(a, new THREE.CylinderGeometry(.128, .128, .08, 24), cream, 0, -.56); put(a, new THREE.SphereGeometry(.15, 24, 18), shell, 0, -.7); return a; }, L = arm(-1), R = arm(1);
  const purse = new THREE.Group(); purse.position.set(-.03, -.74, .1); L.add(purse); put(purse, new THREE.TorusGeometry(.15, .025, 10, 28, Math.PI), gold, 0, -.02); const bag = put(purse, new THREE.CylinderGeometry(.17, .23, .3, 4, 1, false, Math.PI / 4), rose, 0, -.17); bag.scale.z = .5; put(purse, new THREE.SphereGeometry(.04, 12, 10), gold, 0, -.06, .1); // always on her arm
  // and the hat of the season
  const tall = (c, trim, ball, tilt) => { const h = new THREE.Group(); h.position.set(-.08, 1.3, 0); h.rotation.z = tilt; h.visible = false; head.add(h); put(h, new THREE.ConeGeometry(.52, .98, 40), M(c, { roughness: .75 }), 0, .5); const r = put(h, new THREE.TorusGeometry(.52, .115, 14, 44), M(trim, { roughness: .95 }), 0, .02); r.rotation.x = Math.PI / 2; put(h, new THREE.SphereGeometry(.15, 24, 18), M(ball, { roughness: .95 }), 0, 1.02); return h; };
  const hats = { santa: tall('#0f8a5b', '#ffffff', '#ffffff', .2), newyear: tall('#8b5cf6', '#ffcf4a', '#ffcf4a', .16) };
  let mouth = 0, talk = 0, blink = 1.4, wave = 0, joy = 0, up = 0, hop = 0;
  function face(t, happy) {
    g.clearRect(0, 0, 300, 172); const c = '#ffc6dc'; g.fillStyle = g.strokeStyle = c; g.lineCap = 'round'; const shut = blink < .13, look = Math.sin(t * .9 + 2) * 6;
    for (const [x, s] of [[92, -1], [208, 1]]) { if (happy || shut) { g.lineWidth = 12; g.beginPath(); happy ? g.arc(x, 72, 20, Math.PI * 1.08, Math.PI * 1.92) : g.arc(x, 54, 20, Math.PI * .15, Math.PI * .85); g.stroke(); } else { g.beginPath(); g.ellipse(x + look, 60, 21, 27, 0, 0, 7); g.fill(); g.fillStyle = '#0b0e16'; g.beginPath(); g.arc(x + look + 6, 51, 7, 0, 7); g.fill(); g.fillStyle = c; g.lineWidth = 7; for (const k of [0, 1]) { g.beginPath(); g.moveTo(x + look + s * (17 - k * 3), 44 - k * 9); g.lineTo(x + look + s * (32 - k * 6), 33 - k * 12); g.stroke(); } } }
    g.lineWidth = 9; g.strokeStyle = g.fillStyle = '#ff86ad'; if (mouth > .08) { g.beginPath(); g.ellipse(150, 122, 21 + mouth * 9, 6 + mouth * 23, 0, 0, 7); g.fill(); } else { g.beginPath(); g.arc(150, 104, 27, Math.PI * .18, Math.PI * .82); g.stroke(); } tex.needsUpdate = true;
  }
  return {
    size() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w) return; gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); },
    wear(name) { const s = name === 'florida' ? today(Date.now()) : name; for (const k in hats) hats[k].visible = k === s; cap.visible = !hats[s]; },
    greet() { wave = 2.6; }, cheer() { joy = 4; },
    draw(t, dt, speaking, level, still, listening) { // listening: Hudson is talking, so she looks at him
      const m = still ? 0 : 1; mouth += ((speaking ? Math.min(1, level) : 0) - mouth) * Math.min(1, dt * 22); talk += ((speaking ? 1 : 0) - talk) * Math.min(1, dt * 5); wave = Math.max(0, wave - dt); joy = Math.max(0, joy - dt); hop += ((joy > 0 ? 1 : 0) - hop) * Math.min(1, dt * 8); up += ((wave > 0 ? 1 : 0) - up) * Math.min(1, dt * 9); blink -= dt; if (blink < 0) blink = 1.8 + Math.random() * 3;
      all.position.y = (Math.sin(t * 2 + 1) * .035 + Math.abs(Math.sin(t * 7.4)) * .15 * hop) * m; all.rotation.y = -.16 + Math.sin(t * .6 + 1) * .06 * m; body.rotation.z = Math.sin(t * 1.3) * .025 * m; hub.rotation.x = Math.sin(t * .8) * .5 * m;
      head.rotation.set(Math.sin(t * 5.6) * .04 * talk * m, (listening ? -.34 : 0) + Math.sin(t * .9) * .07 * m, (.05 + Math.sin(t * 1.5) * .04 + Math.sin(t * 3.3) * .05 * talk) * m); purse.rotation.set(-L.rotation.x, 0, -L.rotation.z + Math.sin(t * 2.2) * .09 * m);
      const u = Math.max(up, hop); R.rotation.set(-.12 - talk * (.75 + Math.sin(t * 3.7) * .25 * m) * (1 - u), 0, .34 + u * 2.15 + Math.sin(t * 12) * .28 * u * m); L.rotation.set(-.1 - talk * .35 * (1 - hop), 0, -.34 - hop * (2.1 + Math.sin(t * 12 + 1) * .28 * m)); face(t, u > .5); gl.render(scene, cam);
    },
  };
}
