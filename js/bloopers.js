// Hudson's bloopers: short sketches where something goes wrong. Each step is a line to say, a thing to do, or both at once.
// say: a clip. act: how he moves, see createGags below. fx: a sound. gap: seconds to wait after a line, or for an act on its own.
export const BLOOPERS = {
  hat: { name: 'The hat', steps: [{ say: 'blip-hat1', gap: .1 }, { act: 'gust', fx: 'wind', gap: .7 }, { say: 'blip-hat2', act: 'reach', gap: .7 }, { act: 'plop', fx: 'plop', gap: 1.1 }, { say: 'blip-hat3', gap: .5 }] },
  miss: { name: 'The missed train', steps: [{ say: 'blip-miss1', act: 'peer', gap: .2 }, { act: 'zoom', fx: 'zoom', gap: 1.9 }, { say: 'blip-miss2', act: 'slump', gap: .8 }, { say: 'blip-miss3', act: 'shrug', gap: .7 }] },
  desk: { name: 'A word with the dispatcher', steps: [{ say: 'blip-desk1', gap: .3 }, { say: 'blipd-desk1', gap: .3 }, { say: 'blip-desk2', act: 'plead', gap: .2 }, { say: 'blipd-desk2', gap: .5 }, { say: 'blip-desk3', act: 'plead', gap: .3 }, { say: 'blipd-desk3', gap: .2 }, { act: 'slump', gap: 1.6 }] },
  twist: { name: 'The tongue twister', steps: [{ say: 'blip-twist1', act: 'tangle', gap: .3 }, { act: 'freeze', gap: 1 }, { say: 'blip-twist2', act: 'shrug', gap: .8 }] },
  loop: { name: 'Stuck', steps: [{ say: 'blip-loop1', gap: .05 }, { say: 'blip-loop1', act: 'jam', gap: 0 }, { say: 'blip-loop1', act: 'jam', gap: 0 }, { act: 'off', fx: 'off', gap: 2 }, { act: 'boot', fx: 'boot', gap: 1.2 }, { say: 'blip-loop2', gap: .6 }] },
  choo: { name: 'The sneeze', steps: [{ say: 'blip-choo1', act: 'tickle', gap: .1 }, { say: 'blip-choo2', act: 'sneeze', fx: 'whistle', gap: .9 }, { say: 'blip-choo3', gap: .6 }] },
  mic: { name: 'Is this thing on?', steps: [{ say: 'blip-mic1', act: 'dance', gap: .3 }, { say: 'blipd-mic1', act: 'freeze', gap: .5 }, { say: 'blip-mic2', act: 'shock', gap: 1 }] },
};
export const TAKES = Object.keys(BLOOPERS);
export const clips = id => [...BLOOPERS[id].steps.filter(s => s.say).map(s => s.say), 'blip-end'];

// How he moves, on top of what he does anyway. P: the parts of him that move
export function createGags(P, THREE) {
  let act = null, from = 0, lost = false, dark = 0; const ease = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, { all, body, head, lid, L, R } = P, puffs = [];
  const mat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false }); for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(.2, 14, 10), mat.clone()); m.visible = false; all.add(m); puffs.push(m); }
  const train = new THREE.Group(); train.visible = false; P.scene.add(train); { const M = c => new THREE.MeshStandardMaterial({ color: c, roughness: .4 }), S = M('#c3c9d2'), B = M('#1b57c4'), W = M('#0b0e16'); for (let i = 0; i < 4; i++) { const box = (w, h, d, m, x, y, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x + i * 5.1, y, z); train.add(o); }; box(4.9, 2.1, 1.2, S, 0, 0); box(4.92, .3, 1.24, B, 0, -.75); for (let k = -2; k <= 2; k++) box(.6, .7, 1.26, W, k * .92, .3); } }
  return {
    set(a) { act = a; from = performance.now(); if (a === 'gust') lost = true; if (!a) { lost = false; dark = 0; } }, get dark() { return dark; }, get eyes() { return act === 'shock' || act === 'freeze' ? 'wide' : act === 'jam' || act === 'tangle' ? 'jam' : act === 'slump' ? 'sad' : act === 'tickle' || act === 'sneeze' && performance.now() - from < 900 ? 'shut' : ''; }, get now() { return act; },
    move(m) { // m: 0 for people who don't want things to move, then only his face and his hat change
      const a = (performance.now() - from) / 1000, on = k => act === k; train.visible = false; lid.visible = true; lid.position.set(0, 1.3, 0); lid.rotation.set(0, 0, 0); for (const p of puffs) p.visible = false; if (!act) return; const k = ease(a * 4);
      if (lost) { const f = on('gust') ? a : 9; lid.position.set(Math.max(0, f - .12) * 1.2 + f * f * 4.6, 1.3 + Math.sin(Math.min(1.6, f * 2.6)) * .9 - f * f * .3, .1); lid.rotation.set(f * 2, f * 3, -f * 6); lid.visible = f < 1.2 && !!m; }
      if (on('gust')) { all.rotation.z = -.2 * k * (1 - ease((a - .9) * 3)) * m; head.rotation.y += .35 * k * m; }
      if (on('reach')) { R.rotation.set(-.5, 0, 1.9 + Math.sin(a * 13) * .35 * m); L.rotation.set(-.5, 0, -1.9 - Math.sin(a * 13 + 1) * .35 * m); all.position.y += Math.abs(Math.sin(a * 9)) * .16 * m; head.rotation.y += .4; }
      if (on('plop')) { lost = false; const f = Math.min(1, a / .42), h = f < 1 ? 3.2 * (1 - f * f) : Math.abs(Math.sin((a - .42) * 11)) * .16 * Math.exp(-(a - .42) * 5); lid.position.y = 1.3 + h * m; lid.rotation.z = (f < 1 ? .5 * (1 - f) : 0) * m - .13 * f; if (f >= 1) head.position.y = -.12 * Math.exp(-(a - .42) * 7) * m; } else head.position.y = 0;
      if (on('peer')) { head.rotation.y += .62 * k; R.rotation.set(-.4, 0, .3 + 1.7 * k); }
      if (on('zoom')) { train.visible = !!m && a < 1.35; train.position.set(12 - a * 28, .35, -2.3); const w = Math.max(0, 1 - Math.abs(a - .72) / .75); all.rotation.z = .16 * w * m; head.rotation.y += (.6 - 1.5 * ease((a - .3) * 1.6)) * m; lid.rotation.z = Math.sin(a * 44) * .09 * w * m; lid.position.y = 1.3 + .12 * w * m; R.rotation.z += w * 1.1 * m; L.rotation.z -= w * 1.1 * m; }
      if (on('slump')) { head.rotation.x += .42 * k; head.position.y = -.12 * k; all.position.y -= .06 * k; L.rotation.set(.05, 0, -.12); R.rotation.set(.05, 0, .12); }
      if (on('shrug')) { const s = k * (1 - ease((a - 1.1) * 3)); R.rotation.set(-.5 * s, 0, .3 + 1.15 * s); L.rotation.set(-.5 * s, 0, -.32 - 1.15 * s); head.rotation.z += .2 * s; }
      if (on('plead')) { R.rotation.set(-1.25 * k, 0, -.35 * k); L.rotation.set(-1.25 * k, 0, .35 * k); all.position.y += Math.abs(Math.sin(a * 8)) * .06 * m; head.rotation.z += .16 * k; }
      if (on('tangle')) { const s = ease((a - .8) / 3) * m; head.rotation.z += Math.sin(a * 9) * .24 * s; head.rotation.y += Math.sin(a * 7) * .4 * s; all.rotation.z = Math.sin(a * 6) * .06 * s; }
      if (on('freeze') || on('shock')) { head.rotation.set(0, .2, 0); L.rotation.set(0, 0, -.3); R.rotation.set(0, 0, .3); if (on('shock')) { L.rotation.set(-2.5 * k, 0, .5 * k); R.rotation.set(-2.5 * k, 0, -.5 * k); head.rotation.x = .12 * k; } }
      if (on('jam')) { const s = Math.floor(a * 11), r = i => (Math.sin(s * 12.9 + i * 78.2) * 43758.5 % 1); head.rotation.z += r(1) * .28 * m; head.rotation.y += r(2) * .4 * m; all.position.x = r(3) * .07 * m; R.rotation.z += Math.abs(r(4)) * 1.2 * m; } else all.position.x = 0;
      if (on('off')) { dark = 1; const f = ease(a * 1.4); head.rotation.set(.5 * f, 0, .1 * f); head.position.y = -.16 * f; L.rotation.set(0, 0, -.08); R.rotation.set(0, 0, .08); all.position.y = -.08 * f; } if (on('boot')) { dark = a < .55 ? a % .2 < .1 ? 1 : 0 : 0; const f = 1 - ease(a * 2); head.rotation.x += .5 * f; head.position.y = -.16 * f; } else if (!on('off')) dark = 0;
      if (on('tickle')) { const s = Math.min(1, a / 2) * (.6 + .4 * Math.sin(a * 6)); head.rotation.x -= .38 * s; L.rotation.z -= .5 * s; R.rotation.z += .5 * s; }
      if (on('sneeze')) { const f = Math.exp(-a * 3.4) * Math.min(1, a * 14); head.rotation.x += .75 * f; all.rotation.x = .16 * f * m; lid.position.y = 1.3 + Math.sin(Math.min(1, a / .6) * Math.PI) * .75 * m; lid.rotation.x = Math.sin(Math.min(1, a / .6) * Math.PI) * -.5 * m; R.rotation.z += f; L.rotation.z -= f; if (m) puffs.forEach((p, i) => { const q = a * 1.1 - i * .035; p.visible = q > 0 && q < 1; if (!p.visible) return; const w = i * 2.4; p.position.set(Math.cos(w) * .75 * q + .15, .32 + Math.sin(w) * .4 * q + q * .5, 1 + q * 1.5); p.scale.setScalar(.6 + q * 2.1); p.material.opacity = .8 * (1 - q); }); } else all.rotation.x = 0;
      if (on('dance')) { all.position.y += Math.abs(Math.sin(a * 5.6)) * .15 * m; all.rotation.z = Math.sin(a * 5.6) * .11 * m; head.rotation.z -= Math.sin(a * 5.6) * .2 * m; L.rotation.set(-.6, 0, -.7 - Math.sin(a * 5.6) * .7 * m); R.rotation.set(-.6, 0, .7 - Math.sin(a * 5.6) * .7 * m); }
    },
    rest() { all.position.x = 0; all.rotation.x = all.rotation.z = 0; head.position.y = 0; },
  };
}
