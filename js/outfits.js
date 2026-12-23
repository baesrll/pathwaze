// What Hudson wears. "Auto" follows the calendar.
import * as THREE from '../vendor/three.module.min.js';

export const OUTFITS = [['conductor', 'Conductor'], ['santa', 'Santa'], ['newyear', 'New Year'], ['winter', 'Winter'], ['rain', 'Rain'], ['summer', 'Summer'], ['halloween', 'Halloween'], ['florida', 'Florida']];
const COATS = { santa: '#b81f28', rain: '#f2b705', halloween: '#3c2159', summer: '#2b7fb8', florida: '#ffffff' };

export const newYork = (t = Date.now()) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(t).map(x => [x.type, +x.value])); return { y: p.year, m: p.month, d: p.day, md: p.month * 100 + p.day }; };
export function today(t) {
  const { md } = newYork(t);
  return md >= 1227 || md <= 102 ? 'newyear' : md >= 1201 ? 'santa' : md <= 310 ? 'winter' : md >= 621 && md <= 907 ? 'summer' : md >= 1018 && md <= 1031 ? 'halloween' : 'conductor';
}

export function wardrobe(head, cap, coat, sleeves, put, M) {
  const hats = { conductor: cap }, navy = coat.color.getStyle(), hat = (name, y = 1.24) => { const g = new THREE.Group(); g.position.set(0, y, 0); g.visible = false; head.add(g); return (hats[name] = g); };
  const cone = (r, h, bend, drop) => { const g = new THREE.CylinderGeometry(.02, r, h, 40, 16, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = (p.getY(i) + h / 2) / h; p.setX(i, p.getX(i) + bend * k * k); p.setY(i, p.getY(i) + h / 2 - drop * k * k); } g.computeVertexNormals(); return g; };
  const ring = (g, r, tube, m, y, z = .86) => { const o = put(g, new THREE.TorusGeometry(r, tube, 14, 48), m, 0, y); o.rotation.x = Math.PI / 2; o.scale.y = z; return o; }, soft = { roughness: .95 };
  { const g = hat('santa'), red = M('#d3202c', soft), fur = M('#ffffff', { roughness: 1 }); red.side = THREE.DoubleSide; put(g, cone(.72, 1.2, .62, .42), red).scale.z = .86; ring(g, .72, .13, fur, .06); put(g, new THREE.SphereGeometry(.17, 24, 18), fur, .64, .78); }
  { const g = hat('newyear'), c = document.createElement('canvas'), { y, m } = newYork(), x = c.getContext('2d'); c.width = 1024; c.height = 256; x.fillStyle = '#ffc531'; x.fillRect(0, 0, 1024, 256); x.fillStyle = '#d9308a'; for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { x.beginPath(); x.arc(i * 64 + (j % 2) * 32, 40 + j * 50, 9, 0, 7); x.fill(); }
    x.fillStyle = '#1c2748'; x.fillRect(0, 128, 1024, 128); x.fillStyle = '#ffffff'; x.font = '700 128px "Barlow Condensed", sans-serif'; x.textAlign = 'center'; for (const u of [0, 512, 1024]) x.fillText(String(m > 6 ? y + 1 : y), u, 238);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const mat = M('#ffffff', { roughness: .4 }); mat.map = t; put(g, new THREE.CylinderGeometry(.06, .6, .74, 48, 1, true), mat, 0, .38); ring(g, .6, .06, M('#d9308a', soft), .03, 1); put(g, new THREE.SphereGeometry(.12, 20, 14), M('#d9308a', soft), 0, .78); g.rotation.z = -.08; }
  { const g = hat('winter'), a = M('#d93a30', soft), b = M('#f4f3ef', soft); put(g, new THREE.SphereGeometry(.8, 44, 20, 0, 6.3, 0, 1.571), a, 0, .1).scale.set(1, .72, .82); for (const [y, r] of [[.3, .75], [.45, .62]]) ring(g, r, .035, b, y, .82); const band = put(g, new THREE.CylinderGeometry(.84, .84, .24, 44), b, 0, .1); band.scale.z = .82; put(g, new THREE.SphereGeometry(.18, 22, 16), b, 0, .76); }
  { const g = hat('rain'), y = M('#ffc61a', { roughness: .3 }); put(g, new THREE.SphereGeometry(.76, 44, 20, 0, 6.3, 0, 1.571), y, 0, .06).scale.set(1, .74, .84); const brim = put(g, new THREE.CylinderGeometry(.76, 1.06, .16, 48, 1, true), y, 0, .02, -.03); y.side = THREE.DoubleSide; brim.scale.z = .86; ring(g, 1.06, .025, y, -.06, .86); g.rotation.x = .06; }
  { const g = hat('summer'), s = M('#ecd08c', { roughness: .9 }), dark = M('#07080c', { roughness: .12, metalness: .3 }); put(g, new THREE.CylinderGeometry(.6, .66, .42, 44), s, 0, .22).scale.z = .88; put(g, new THREE.CylinderGeometry(1.12, 1.14, .06, 52), s, 0, .02).scale.z = .8; put(g, new THREE.CylinderGeometry(.67, .675, .13, 44), M('#d93a30', soft), 0, .1).scale.z = .88;
    for (const x of [-.31, .31]) { const l = put(g, new THREE.CylinderGeometry(.235, .235, .06, 36), dark, x, -.55, .76); l.rotation.x = Math.PI / 2; l.scale.z = .86; const f = put(g, new THREE.TorusGeometry(.235, .03, 10, 40), M('#ff9900'), x, -.55, .79); f.scale.y = .86; } put(g, new THREE.CylinderGeometry(.025, .025, .18, 10), M('#ff9900'), 0, -.5, .79).rotation.z = Math.PI / 2; }
  { const g = hat('halloween'), k = M('#1b1426', soft); k.side = THREE.DoubleSide; put(g, cone(.62, 1.1, -.42, .22), k).scale.z = .9; put(g, new THREE.CylinderGeometry(1.08, 1.1, .06, 52), k, 0, .02).scale.z = .82; const b = put(g, new THREE.CylinderGeometry(.58, .635, .17, 44), M('#ff8a1f', soft), -.01, .13); b.scale.z = .92; put(g, new THREE.BoxGeometry(.24, .2, .05), M('#ffd34d'), 0, .13, .58); }
  // Florida: a flowered shirt and sunglasses, with the hat of the season on top
  const shades = new THREE.Group(); shades.position.y = 1.24; shades.visible = false; head.add(shades); { const lens = M('#07080c', { roughness: .12, metalness: .3 }), rim = M('#ff6f59'); for (const x of [-.31, .31]) { const l = put(shades, new THREE.CylinderGeometry(.235, .235, .06, 36), lens, x, -.55, .76); l.rotation.x = Math.PI / 2; l.scale.z = .86; put(shades, new THREE.TorusGeometry(.235, .035, 10, 40), rim, x, -.55, .79).scale.y = .86; } put(shades, new THREE.CylinderGeometry(.028, .028, .18, 10), rim, 0, -.5, .79).rotation.z = Math.PI / 2; }
  let shirt = null; const flowers = () => shirt ||= (() => { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 512; c.height = 256; x.fillStyle = '#12958c'; x.fillRect(0, 0, 512, 256); const at = [[40, 44], [168, 96], [296, 40], [424, 100], [100, 170], [232, 214], [360, 168], [488, 222], [0, 222]];
    at.forEach(([a, b], i) => { x.save(); x.translate(a, b); x.rotate(i); x.fillStyle = '#0c6f69'; for (const s of [1, -1]) { x.beginPath(); x.ellipse(s * 34, 12, 22, 8, s * .5, 0, 7); x.fill(); } x.fillStyle = ['#ff7a5c', '#ffd34d', '#fff4e2'][i % 3]; for (let k = 0; k < 5; k++) { x.rotate(Math.PI * 2 / 5); x.beginPath(); x.ellipse(0, -15, 10, 15, 0, 0, 7); x.fill(); } x.fillStyle = '#b8322a'; x.beginPath(); x.arc(0, 0, 6, 0, 7); x.fill(); x.restore(); });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1); return t; })();
  return name => {
    const sun = name === 'florida', s = today(Date.now()), hat = sun ? (s === 'santa' || s === 'newyear' ? s : 'summer') : name; for (const k in hats) hats[k].visible = k === hat; shades.visible = sun && hat !== 'summer';
    const c = COATS[name] || navy, map = sun ? flowers() : null; for (const m of [coat, sleeves]) { m.color.set(c); if (m.map !== map) { m.map = map; m.needsUpdate = true; } }
  };
}
