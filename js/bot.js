// Hudson, the robot conductor: a small 3D character with a caption, who says what is happening on the map.
import * as THREE from '../vendor/three.module.min.js';
import { LINES } from './lines.js';
import { wardrobe } from './outfits.js';
import { createGags, BLOOPERS } from './bloopers.js';
import { createMom } from './mom.js';
import { ME, absent } from './cover.js';

const box = (w, h, d, r) => { // a box with rounded edges
  const b = .06, s = new THREE.Shape(), x = w / 2 - b, y = h / 2 - b; r = Math.min(r, x, y);
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 5, curveSegments: 12 }); g.translate(0, 0, -d / 2 + b); return g;
};

function figure(canvas) {
  const gl = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, .1, 50); cam.position.set(0, .5, 9.6); cam.lookAt(0, .12, 0);
  scene.add(new THREE.HemisphereLight('#ffffff', '#56617a', 2.1)); const sun = new THREE.DirectionalLight('#fff4e0', 2.4); sun.position.set(-3, 5, 6); scene.add(sun); const rim = new THREE.DirectionalLight('#9cc4ff', 1.6); rim.position.set(5, 2, -3); scene.add(rim);
  const sub = ME.sub, eye = sub ? '#ffd166' : '#7fd4ff', M = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: .45, metalness: .05, ...o }), steel = M(sub ? '#d8b98a' : '#c3c9d2', { roughness: .32, metalness: .25 }), blue = M(sub ? '#1f8f63' : '#1b57c4'), navy = M(sub ? '#6b3f24' : '#1c2748', { roughness: .7 }), dark = M('#0b0e16', { roughness: .25 }), gold = M('#ffb020', { roughness: .35 }), white = M('#f4f5f7'), glow = new THREE.MeshBasicMaterial({ color: '#ffe9ad' });
  const put = (p, g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o; }, all = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(); scene.add(all); all.add(body, head);
  // the coat, its buttons, the belt and the two wheels he rolls on
  const cloth = navy.clone(), sleeve = navy.clone(), coat = put(body, new THREE.SphereGeometry(1, 40, 28), cloth, 0, -.98); coat.scale.set(.84, .82, .7); put(body, new THREE.TorusGeometry(.79, .055, 12, 48), steel, 0, -1.2).rotation.x = Math.PI / 2; body.children[1].scale.set(1, .84, 1);
  for (const y of [-.72, -.96]) for (const x of [-.17, .17]) put(body, new THREE.SphereGeometry(.052, 16, 12), gold, x, y, .69 - Math.abs(y + .98) * .16);
  for (const x of [-.36, .36]) { const w = put(body, new THREE.CylinderGeometry(.27, .27, .16, 36), dark, x, -1.72); w.rotation.z = Math.PI / 2; const h = put(body, new THREE.CylinderGeometry(.13, .13, .18, 24), steel, x, -1.72); h.rotation.z = Math.PI / 2; }
  if (sub) { // Brooks: a yellow bow tie and a big moustache
    const tie = M('#ffc531', { roughness: .8 }), hair = M('#8a5a34', { roughness: .95 }); for (const x of [-1, 1]) { const b = put(body, new THREE.ConeGeometry(.2, .42, 28), tie, x * .2, -.33, .56); b.rotation.z = x * 1.571; b.scale.z = .55; }
    put(body, new THREE.SphereGeometry(.1, 20, 14), tie, 0, -.33, .6); for (const x of [-1, 1]) for (const [a, y, r, t] of [[.13, .455, .13, .1], [.3, .435, .12, -.12], [.45, .475, .085, -.6], [.53, .555, .055, -1]]) { const h = put(head, new THREE.SphereGeometry(r, 22, 16), hair, x * a, y, .79); h.scale.set(1.3, .72, .6); h.rotation.z = -x * t * -1; }
  } else {
  // a scarf in the colors of the lines
  ['#d93a30', '#ff9900', '#65c100', '#4d92fb'].forEach((c, i) => { const t = put(body, new THREE.TorusGeometry(.5 + i * .022, .066, 12, 44), M(c, { roughness: .8 }), 0, -.24 - i * .068, 0); t.rotation.x = Math.PI / 2; });
  ['#d93a30', '#ff9900', '#65c100', '#4d92fb'].forEach((c, i) => { const t = put(body, new THREE.BoxGeometry(.075, .5, .06), M(c, { roughness: .8 }), .3 + i * .078, -.62 - i * .02, .6 - i * .035); t.rotation.set(-.12, .2, .1); });
  }
  // the head is the front of a train: a blue face around a dark window, with a headlight on each side
  put(head, box(1.86, 1.28, 1.2, .36), steel, 0, .62); put(head, box(1.74, 1.16, .24, .32), blue, 0, .62, .54); put(head, box(1.5, .86, .14, .26), dark, 0, .64, .64);
  for (const x of [-1, 1]) { const c = put(head, new THREE.CylinderGeometry(.27, .27, .2, 36), blue, x * .98, .6); c.rotation.z = Math.PI / 2; const l = put(head, new THREE.CylinderGeometry(.17, .17, .24, 32), glow, x * 1, .6); l.rotation.z = Math.PI / 2; }
  put(body, new THREE.CylinderGeometry(.24, .3, .3, 24), steel, 0, -.12);
  // a conductor's cap
  const lid = new THREE.Group(), hats = new THREE.Group(); lid.position.y = 1.3; hats.position.y = -1.3; lid.add(hats); head.add(lid); const cap = new THREE.Group(); cap.position.set(0, 1.27, -.02); cap.rotation.x = -.1; hats.add(cap); put(cap, new THREE.CylinderGeometry(.72, .68, .26, 44), navy, 0, .1); put(cap, new THREE.CylinderGeometry(.86, .74, .22, 44), navy, 0, .33); put(cap, new THREE.SphereGeometry(.86, 44, 12, 0, 6.3, 0, 1.571), navy, 0, .44).scale.y = .12;
  put(cap, new THREE.CylinderGeometry(.7, .7, .07, 44), gold, 0, .04); const peak = put(cap, new THREE.CylinderGeometry(.8, .84, .055, 40, 1, false, -1.25, 2.5), dark, 0, -.03, .3); peak.rotation.x = .24; put(cap, new THREE.SphereGeometry(.13, 28, 18), gold, 0, .29, .8).scale.z = .45;
  // the face is drawn on the window
  const fc = document.createElement('canvas'); fc.width = 300; fc.height = 172; const g = fc.getContext('2d'), tex = new THREE.CanvasTexture(fc); tex.colorSpace = THREE.SRGBColorSpace; put(head, new THREE.PlaneGeometry(1.4, .8), new THREE.MeshBasicMaterial({ map: tex, transparent: true }), 0, .64, .722);
  // what he wears for the radio: a microphone on a boom, and an antenna
  const set = new THREE.Group(); head.add(set); set.visible = false; const boom = put(set, new THREE.TorusGeometry(.62, .035, 10, 26, 1.25), dark, .5, .5, .42); boom.rotation.set(-1.45, .15, -.95); put(set, new THREE.SphereGeometry(.1, 18, 14), dark, .62, .2, 1.0); put(set, new THREE.CylinderGeometry(.03, .045, .72, 12), dark, 1.06, 1.1, -.1); const tip = put(set, new THREE.SphereGeometry(.075, 16, 12), new THREE.MeshBasicMaterial({ color: '#ff4b3e' }), 1.06, 1.49, -.1);
  const arm = x => { const a = new THREE.Group(); a.position.set(x * .74, -.62, .05); all.add(a); const s = put(a, new THREE.CapsuleGeometry(.125, .5, 8, 18), sleeve, 0, -.32); put(a, new THREE.CylinderGeometry(.145, .145, .07, 24), gold, 0, -.6); put(a, new THREE.SphereGeometry(.175, 24, 18), white, 0, -.76); s.castShadow = false; return a; }, L = arm(-1), R = arm(1);
  const dress = wardrobe(head, cap, cloth, sleeve, put, M, hats), gags = createGags({ scene, all, body, head, lid, L, R }, THREE); let worried = false, droop = 0, sagging = 0, pop = 0, joy = 0, mouth = 0, open = 0, hop = 0, wave = 0, tuned = false, lean = 0, blink = 2, talk = 0;
  function bend(dt, t) { // slouching: his body sinks, his head hangs forward and his arms dangle. Straightening up takes a moment and ends with a little stretch
    droop += (sagging - droop) * Math.min(1, dt * (sagging > droop ? 1.3 : 7)); pop = Math.max(0, pop - dt * 1.1); const s = droop, up = Math.sin(pop * Math.PI) * .07; body.scale.set(1 + .05 * s - up * .5, 1 - .13 * s + up, 1 + .05 * s - up * .5); body.position.y = -.2 * s; body.rotation.x = .2 * s; head.position.set(.05 * s, -.42 * s + up * 1.5, .3 * s); head.rotation.x += .36 * s; head.rotation.z += (.22 + .03 * Math.sin(t * .9)) * s; all.rotation.z = .09 * s;
    for (const [a, x] of [[L, -1], [R, 1]]) { a.position.y = -.62 - .2 * s; a.position.z = .05 + .2 * s; a.rotation.z += (x * .1 - a.rotation.z) * s; a.rotation.x += (-.34 + Math.sin(t * 1.4 + x) * .07 - a.rotation.x) * s; }
  }
  function face(t, happy) {
    g.clearRect(0, 0, 300, 172); if (gags.dark) { tex.needsUpdate = true; return; } const odd = gags.eyes; g.fillStyle = eye; if (odd) {
      g.strokeStyle = eye; g.lineWidth = 13; g.lineCap = 'round'; for (const x of [88, 212]) { const s = x < 150 ? 1 : -1, l = (a, b, c, d) => { g.beginPath(); g.moveTo(x + a * s, b); g.lineTo(x + c * s, d); g.stroke(); }; if (odd === 'wide') { g.beginPath(); g.arc(x, 62, 34, 0, 7); g.fill(); g.fillStyle = '#0b0e16'; g.beginPath(); g.arc(x, 62, 12, 0, 7); g.fill(); g.fillStyle = eye; } else if (odd === 'shut') { l(-20, 44, 18, 62); l(18, 62, -20, 80); } else if (odd === 'sad') { g.beginPath(); g.roundRect(x - 18, 62, 36, 26, 9); g.fill(); g.strokeStyle = '#ffb35c'; g.lineWidth = 9; l(-26, 48, 22, 30); g.strokeStyle = eye; g.lineWidth = 13; } else if (Math.floor(t * 9) % 3) { l(-18, 42, 18, 80); l(18, 42, -18, 80); } else { g.beginPath(); g.roundRect(x - 26, 54 + s * 10, 52, 16, 6); g.fill(); } }
    } else { if (worried) { g.strokeStyle = '#ffb35c'; g.lineWidth = 9; g.lineCap = 'round'; for (const [a, b] of [[62, 108], [238, 192]]) { g.beginPath(); g.moveTo(a, 34); g.lineTo(b, 18); g.stroke(); } } const shut = blink < .13 ? .1 : 1 - .5 * droop, look = Math.sin(t * .7) * 5;
    for (const x of [88, 212]) { if (happy) { g.lineWidth = 15; g.lineCap = 'round'; g.strokeStyle = eye; g.beginPath(); g.arc(x, 74, 21, Math.PI * 1.08, Math.PI * 1.92); g.stroke(); } else { const h = (worried ? 42 : 60) * shut; g.beginPath(); g.roundRect(x - 19 + look, (worried ? 68 : 58) - h / 2, 38, h, Math.min(15, h / 2)); g.fill(); } }
    }
    g.fillStyle = '#ffd98a'; for (let i = 0; i < 9; i++) { const h = 7 + mouth * (sub ? 34 : 46) * (1 - Math.abs(i - 4) / 6.5) * (.62 + .38 * Math.sin(t * 21 + i * 1.9)); g.beginPath(); g.roundRect(150 - 58 + i * 13, (sub ? 150 : 130) - h / 2, 8, h, 4); g.fill(); } tex.needsUpdate = true;
  }
  return {
    drop() { gl.dispose(); gl.forceContextLoss(); }, still(n) { gl.setPixelRatio(1); gl.setSize(n, n, false); cam.aspect = 1; cam.updateProjectionMatrix(); },
    size() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w) return; gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); },
    greet() { wave = 2.4; }, cheer() { joy = 4; }, mood(v) { worried = v; }, wear: dress, headset(v) { set.visible = v; }, listen(v) { tuned = v; }, slump(v) { if (v < sagging - .5 && droop > .5) pop = 1; sagging = v; }, /* 1: he slouches */ act(a) { if (!a && !gags.now) return; gags.set(a); if (!a) { gags.move(1); gags.rest(); } },
    draw(t, dt, speaking, level, still, copy) {
      mouth += ((speaking ? Math.min(1, level) : 0) - mouth) * Math.min(1, dt * 22); talk += ((speaking ? 1 : 0) - talk) * Math.min(1, dt * 5); wave = Math.max(0, wave - dt); joy = Math.max(0, joy - dt); hop += ((joy > 0 ? 1 : 0) - hop) * Math.min(1, dt * 8); blink -= dt; if (blink < 0) blink = 2 + Math.random() * 3.5;
      const m = still ? 0 : 1, up = Math.min(1, wave * 2, (2.4 - wave) * 3 + .001) * (wave > 0 ? 1 : 0); open += (up - open) * Math.min(1, dt * 9);
      all.position.y = (Math.sin(t * 1.7) * .035 + Math.abs(Math.sin(t * 7)) * .13 * hop) * m; all.rotation.y = -.3 + Math.sin(t * .55) * .07 * m; body.rotation.z = Math.sin(t * 1.1) * .018 * m;
      head.rotation.set(Math.sin(t * 5.2) * .035 * talk * m, (Math.sin(t * .8) * .1 + (worried ? Math.sin(t * 6) * .07 : 0)) * m, Math.sin(t * 1.3) * .035 * m + Math.sin(t * 3.1) * .03 * talk * m);
      lean += ((tuned ? 1 : 0) - lean) * Math.min(1, dt * 6); head.rotation.z -= .13 * lean; head.rotation.y += .12 * lean; tip.material.color.set(tuned && (still || t * 3 % 1 < .55) ? '#ff4b3e' : '#5b1f22');
      const up2 = Math.max(open, hop); R.rotation.set(-.12, 0, .3 + up2 * 2.15 + Math.sin(t * 11) * .28 * up2 * m + lean * 1.95 * (1 - up2)); R.rotation.x -= .5 * lean * (1 - up2); L.rotation.set((-.15 - talk * (.95 + Math.sin(t * 3.4) * .22 * m)) * (1 - hop), 0, -.32 - talk * .22 * (1 - hop) - hop * (2.13 + Math.sin(t * 11 + 1) * .28 * m)); if (gags.now) gags.move(m); else bend(dt, t * m); face(t, !worried && up2 > .5); gl.render(scene, cam); copy?.drawImage(canvas, 0, 0);
    },
  };
}

// One still picture of him, for a poster: a square canvas with nothing behind him, or null where 3D doesn't work
export function portrait(n, { outfit = 'classic', worried, wave } = {}) {
  let f; try {
    f = figure(document.createElement('canvas')); f.still(n); f.wear(outfit); f.mood(!!worried); if (wave) f.greet(); for (let i = 0; i < 14; i++) f.draw(.35, .08, false, 0, false);
    const c = document.createElement('canvas'); c.width = c.height = n; f.draw(.35, .01, false, 0, false, c.getContext('2d')); return c;
  } catch (e) { console.warn(e.message); return null; } finally { f?.drop(); }
}

const OTHERS = { vh: 'Hudson, on the phone', vm: 'Hudson’s mom, on the phone', sn: 'Santa', blipd: 'Dispatcher', dsp: 'AI dispatch', gst: 'A made-up guest' }; // lines that somebody else says, while he listens

// The line drawing of him used on buttons
const HUDSON = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M10 14l2-8q12-5 24 0l2 8z" fill="#1c2748"/><path d="M9 13h30v3H9z" fill="#ffb020"/><circle cx="24" cy="9" r="2.4" fill="#ffb020"/><rect x="2" y="23" width="6" height="11" rx="3" fill="#ffe9ad"/><rect x="40" y="23" width="6" height="11" rx="3" fill="#ffe9ad"/><rect x="5" y="15" width="38" height="28" rx="9" fill="#1b57c4"/><rect x="9" y="19" width="30" height="20" rx="6" fill="#0b0e16"/><rect x="15" y="22.500" width="5" height="8" rx="2.500" fill="#7fd4ff"/><rect x="28" y="22.500" width="5" height="8" rx="2.500" fill="#7fd4ff"/><path d="M18 34.500h12" stroke="#ffd98a" stroke-width="2.600" stroke-linecap="round"/></svg>', BROOKS = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M10 14l2-8q12-5 24 0l2 8z" fill="#6b3f24"/><path d="M9 13h30v3H9z" fill="#ffb020"/><circle cx="24" cy="9" r="2.4" fill="#ffb020"/><rect x="2" y="23" width="6" height="11" rx="3" fill="#ffe9ad"/><rect x="40" y="23" width="6" height="11" rx="3" fill="#ffe9ad"/><rect x="5" y="15" width="38" height="28" rx="9" fill="#1f8f63"/><rect x="9" y="19" width="30" height="20" rx="6" fill="#0b0e16"/><rect x="15" y="21.500" width="5" height="7" rx="2.500" fill="#ffd166"/><rect x="28" y="21.500" width="5" height="7" rx="2.500" fill="#ffd166"/><path d="M24 31q-3-2-6 0t-6 0q1 5 6 5 4 0 6-3 2 3 6 3 5 0 6-5-3 2-6 0t-6 0z" fill="#c08a58"/></svg>';
export const FACE = { toString: () => (ME.sub ? BROOKS : HUDSON) }; // whoever is hosting

// An alert in pieces short enough for the caption, cut where there is a pause if possible
export function pieces(s, most = 92) {
  const out = []; while (s.length > most) { const c = s.slice(0, most + 1), at = Math.max(c.lastIndexOf('. ') + 1, c.lastIndexOf(', ') + 1), i = at > most * .45 ? at : Math.max(c.lastIndexOf(' '), 0) || most; out.push(s.slice(0, i).trim()); s = s.slice(i).trim(); }
  return s ? [...out, s] : out;
}
export function createBot({ sound, still, place }) {
  const el = document.createElement('div'); el.id = 'bot'; el.hidden = true; el.innerHTML = '<p role="status"><small></small><span></span></p><canvas class="pal" aria-label="Hudson’s mom, a robot too" hidden></canvas><canvas class="him" aria-label="' + (ME.sub ? 'Brooks, the robot conductor who takes over for Hudson' : 'Hudson, the robot conductor') + '"></canvas>'; document.body.append(el);
  let canvas = el.querySelector('.him'); const cap = el.querySelector('p'), words = el.querySelector('span'), who = el.querySelector('small'), side = el.querySelector('.pal'); let slack = 0, stays = false, pal = null, hers = false, fig = null, last = 0, busy = false, outfit = 'conductor', gear = false, from = 0, till = 0, turn = 0, w = 0;
  function loop(ms) {
    if (el.hidden) return; requestAnimationFrame(loop); if (ms - last < 30) return; const dt = Math.min(.1, (ms - last) / 1000), t = ms / 1000; last = ms;
    if (canvas.clientWidth * 1e4 + canvas.clientHeight !== w) { w = canvas.clientWidth * 1e4 + canvas.clientHeight; fig.size(); if (pal && !side.hidden) pal.size(); }
    const speaking = ms > from && ms < till, heard = sound.level(), loud = heard === null ? .45 + .4 * Math.abs(Math.sin(t * 7.3) * Math.sin(t * 3.1)) : heard; fig.draw(t, dt, speaking && !hers, loud, still()); if (pal && !side.hidden) pal.draw(t, dt, speaking && hers, loud, still(), speaking && !hers);
  }
  const wait = s => new Promise(r => setTimeout(r, s * 1000));
  const api = {
    wear(name) { outfit = name; fig?.wear(name); pal?.wear(name); }, cheer: () => { fig?.cheer(); if (!side.hidden) pal?.cheer(); }, mood: v => fig?.mood(v), headset(v) { gear = v; fig?.headset(v); },
    stays(v) { stays = v; api.friend(v); }, // whether she stands next to him all the time
    friend(v) { // his mom comes and stands next to him, or leaves
      v ||= stays && !el.hidden; if (ME.sub) v = false; if (v === !side.hidden || v && el.hidden) return; if (v && !pal) try { pal = createMom(side); pal.wear(outfit); } catch (e) { return console.warn(e.message); } side.hidden = !v; el.classList.toggle('duo', v); w = 0; if (v) pal.greet();
    }, visiting: () => !side.hidden,
    recast() { // somebody else is hosting now: a new picture in the same place
      const c = document.createElement('canvas'); c.className = 'him'; c.setAttribute('aria-label', ME.sub ? 'Brooks, the robot conductor who takes over for Hudson' : 'Hudson, the robot conductor'); canvas.replaceWith(c); canvas = c; fig?.drop(); fig = null; w = 0; if (!side.hidden) api.friend(false);
      if (!el.hidden) try { fig = figure(canvas); fig.wear(outfit); fig.headset(gear); fig.greet(); } catch (e) { console.warn(e.message); el.hidden = true; }
    },
    slump(v) { if (!ME.sub || !v) { slack = v; fig?.slump(v); } }, slumped: () => slack > 0,
    log: [], shown: () => !el.hidden, busy: () => busy, box: () => el,
    show() { if (!el.hidden) return; el.hidden = false; cap.classList.remove('on'); place(el); try { if (!fig) { fig = figure(canvas); fig.wear(outfit); fig.headset(gear); } } catch (e) { console.warn(e.message); el.hidden = true; return; } w = 0; last = 0; if (stays) api.friend(true); requestAnimationFrame(loop); },
    hide() { api.quiet(); el.hidden = true; api.friend(false); },
    quiet() { turn++; busy = false; till = 0; cap.classList.remove('on'); fig?.listen(false); fig?.headset(gear); fig?.act(null); api.slump(0); el.classList.remove('gag'); sound.cutBot(); }, // stop in the middle of a line
    // He listens to the AI radio: what it says is shown in place of his own words. Resolves to false when it is cut short.
    async radio(calls) {
      const mine = ++turn; busy = true; fig?.listen(true); if (calls.some(c => c.own)) fig?.headset(true); if (calls.some(c => c.slump)) api.slump(1); // own: he is the one talking, so his mouth moves
      for (const { who: name, text, secs, play, own, mom, tall } of calls) { // mom: his mom, standing next to him
        const r = await play(); if (mine !== turn) return false; if (r?.late > .05) { await wait(r.late); if (mine !== turn) return false; }
        if (tall) api.slump(0); if (mom) api.friend(true); who.textContent = mom ? 'Hudson’s mom' : own ? `${ME.name}, on the radio` : `AI radio, ${name}`; words.textContent = text; hers = !!mom; cap.classList.toggle('hers', hers); cap.classList.add('on'); cap.classList.toggle('radio', !own); fig?.listen(!own); from = performance.now(); till = own ? from + (r ? r.secs : secs) * 1000 : 0; await wait(r ? r.secs + .25 : Math.max(2, secs + .8)); if (mine !== turn) return false;
      }
      busy = false; fig?.listen(false); fig?.headset(gear); cap.classList.remove('on'); return true;
    },
    // A blooper, from start to finish. Resolves to false when it is cut short.
    async sketch(id, take) {
      let mine = ++turn; busy = true; el.classList.add('gag'); const done = () => { fig?.act(null); el.classList.remove('gag'); };
      for (const { say, act, fx, gap } of [...BLOOPERS[id].steps, ...(take % 2 ? [] : [{ say: 'blip-end', gap: .4 }])]) {
        if (say) { const p = api.say(say, null, { gap, begin() { fig?.act(act || null); if (fx) sound.gag(fx); } }); mine = turn; const ok = await p; if (!ok || mine !== turn) return false; busy = true; }
        else { fig?.act(act); if (fx) sound.gag(fx); await wait(gap); if (mine !== turn) return false; }
      }
      busy = false; done(); return true;
    },
    // Say one line, then optionally read out an alert. With the sound off, its words are only shown. Resolves when it is over: true, or nothing when something else came in between.
    async say(key, note, bit) { // bit: when it belongs to a blooper, or { gap, text } for one piece of a longer sentence
    // note.show: a place he has no recording for is only written
      if (absent(key)) return true; const mine = ++turn, [line, secs] = LINES[key], text = note?.show ? `${line} ${note.show}` : bit?.text || line, mom = key.startsWith('mom-'); if (note?.show) note = null; busy = true; if (note) sound.fetchAlert(note); const radio = /^(dsp|vh|vm)-/.test(key) && await sound.transmit([key]), late = radio ? radio.late : await sound.speak(key); if (mine !== turn) return; // how long until it is heard
      if (late > .05) await wait(late); if (mine !== turn) return;
      api.log = [...api.log, key].slice(-60); const other = OTHERS[key.split('-')[0]]; bit?.begin?.(); if (mom) api.friend(true); hers = mom; who.textContent = key.startsWith('dsp-') ? 'AI dispatch' : /^v[hm]-/.test(key) ? other : other ? `${other}, an AI voice` : bit?.begin ? 'Blooper' : mom ? 'Hudson’s mom' : side.hidden && !ME.sub ? '' : ME.name; cap.classList.toggle('hers', mom); cap.classList.toggle('radio', !!other); fig?.listen(!!other); words.textContent = text; cap.classList.add('on'); from = performance.now(); till = other ? 0 : from + secs * 1000; if (key.startsWith('hi-') || key === 'bye') fig?.greet(); if (key.startsWith('mom-r-hello') || key === 'mom-hi' || key === 'mom-par-hi' || key === 'mom-bye') pal?.greet(); await wait(secs + (note ? .3 : bit ? bit.gap : .9)); if (mine !== turn) return;
      if (note) {
        const r = await sound.readAlert(note); if (mine !== turn) return; if (r?.late > .05) { await wait(r.late); if (mine !== turn) return; }
        const time = r ? r.secs : Math.max(4.5, note.length / 14), all = pieces(note); if (r) { from = performance.now(); till = from + time * 1000; }
        for (const p of all) { words.textContent = p.replace(/\b([A-Z\d]{2,3})-(?=[A-Z\d]{2,3}\b)/g, '$1-\u2060'); await Promise.race([wait(time * p.length / note.length), r?.end || wait(99)]); if (mine !== turn) return; }
        if (r?.end) { till = performance.now() + 3e4; await r.end; till = 0; } await wait(.7); if (mine !== turn) return;
      }
      busy = false; if (other) fig?.listen(false); cap.classList.remove('on'); return true;
    },
  };
  return api;
}
