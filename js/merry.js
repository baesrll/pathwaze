// Christmas clothes for the original monorails: four designs of our own, drawn over the real train's picture (js/monotrain.js). Windows, lamps and the stripe in the
// train's own colour stay as they are: the shader in cars.js leaves out whatever is dark or lit on the picture below.
import * as THREE from '../vendor/three.module.min.js';

export const WRAPS = ['', 'Candy Cane', 'Snowflake', 'Gingerbread', 'Christmas Lights']; // by number; 0 is none
export const merryTime = date => date.slice(4) >= '1115' || date.slice(4) <= '0106'; // date: a service day like 20261224. From the middle of November to the Twelfth Day of Christmas

const W = 2048, H = 1024, rnd = n => { let s = n; return () => (s = s * 16807 % 2147483647) / 2147483647; };
// the two cars on the sheet: where each begins and ends, and its height. The stripe is between .403 and .470 of the height, and opens into the whole nose at the front
const CARS = [{ x0: 32, x1: 2048, y0: 0, h: 500, nose: true }, { x0: 27, x1: 1613, y0: 510, h: 440 }];

const flake = (g, x, y, r, turn = 0, flat = 1) => { g.save(); g.translate(x, y); g.scale(1, flat); g.rotate(turn); g.lineCap = 'round'; g.lineWidth = Math.max(2, r * .13); g.beginPath(); for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.moveTo(0, 0); g.lineTo(0, r); for (const k of [.45, .72]) for (const s of [-1, 1]) { g.moveTo(0, r * k); g.lineTo(s * r * .24, r * (k + .22)); } } g.stroke(); g.restore(); };
const star = (g, x, y, r, n = 5, k = .45) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n - Math.PI / 2, q = i % 2 ? r * k : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); };
const bow = (g, x, y, r, c = '#d3202c') => { g.fillStyle = c; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + s * r * .6, y - r * 1.1, x + s * r * 1.5, y - r * .7, x + s * r * 1.25, y); g.bezierCurveTo(x + s * r * 1.5, y + r * .6, x + s * r * .5, y + r * .5, x, y); g.fill(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + s * r * .95, y + r * 1.5); g.lineTo(x + s * r * .55, y + r * 1.35); g.lineTo(x + s * r * .4, y + r * 1.65); g.closePath(); g.fill(); } g.fillStyle = '#8f111c'; g.beginPath(); g.ellipse(x, y, r * .27, r * .33, 0, 0, 7); g.fill(); };
// a string of lights that hangs in loops: the lamps shine at night, because only they are fully solid
const string = (g, x0, x1, y, drop, wide, per, colors, size = 7, flat = 1) => { const n = Math.round((x1 - x0) / wide), w = (x1 - x0) / n, at = t => { const i = Math.min(n - 1, Math.floor(t)), f = t - i; return [x0 + t * w, y + drop * 4 * f * (1 - f)]; }; g.strokeStyle = '#1d3a29'; g.lineWidth = 2.5; g.beginPath(); for (let i = 0; i <= n * 12; i++) g.lineTo(...at(i / 12)); g.stroke(); for (let i = 0; i < n * per; i++) { const [x, z] = at((i + .5) / per); glow(g, x, z + size * .7 * flat, size, colors[i % colors.length], flat); } };
const glow = (g, x, y, r, c, flat = 1) => { g.globalAlpha = .28; g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r * 2, r * 2 * flat, 0, 0, 7); g.fill(); g.globalAlpha = 1; g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r * .85, r * 1.1 * flat, 0, 0, 7); g.fill(); g.globalAlpha = SOLID; };
const SOLID = .93, LAMPS = ['#ff3b3b', '#ffd23f', '#39d353', '#3fa9ff', '#ff7ad9'];
const scallop = (g, x0, x1, y, w, d, up) => { g.beginPath(); g.moveTo(x0, up); g.lineTo(x0, y); const n = Math.round((x1 - x0) / w), k = (x1 - x0) / n; for (let i = 0; i < n; i++) { const deep = d * (.65 + .35 * Math.sin(i * 2.4 + 1)); g.bezierCurveTo(x0 + i * k + k * .1, y + deep * 1.3, x0 + (i + 1) * k - k * .1, y + deep * 1.3, x0 + (i + 1) * k, y); } g.lineTo(x1, up); g.closePath(); g.fill(); };

/* what goes on each car: y is from the top (0) to the hem of the skirt (1) */
const DRAW = [
  (g, c, Y) => { // red and white like a stick of candy, with a green bow
    g.fillStyle = '#fffafa'; g.fillRect(c.x0, Y(0), c.x1 - c.x0, c.h); const lean = c.h * .75, n = Math.round((c.x1 - c.x0) / 122), w = (c.x1 - c.x0) / n; for (let i = -4; i < n; i++) { const x = c.x0 + i * w; for (const [a, b, k] of [[0, .46, '#d81f2f'], [.60, .67, '#e8606b'], [.80, .87, '#e8606b']]) { g.fillStyle = k; g.beginPath(); g.moveTo(x + a * w, Y(1)); g.lineTo(x + b * w, Y(1)); g.lineTo(x + b * w + lean, Y(0)); g.lineTo(x + a * w + lean, Y(0)); g.fill(); } }
    for (const x of c.nose ? [460, 896] : [470, 882, 1296]) bow(g, x, Y(.80), 34, '#1f8a4c');
  },
  (g, c, Y) => { // a clear winter night, with drifts along the bottom
    const d = g.createLinearGradient(0, Y(0), 0, Y(1)); for (const [o, k] of [[0, '#0f3f86'], [.45, '#2b74c4'], [.8, '#7cbbe8'], [1, '#cfe9f8']]) d.addColorStop(o, k); g.fillStyle = d; g.fillRect(c.x0, Y(0), c.x1 - c.x0, c.h); const r = rnd(c.nose ? 5 : 9); g.strokeStyle = '#ffffff'; g.fillStyle = '#ffffff';
    for (let i = 0; i < 90; i++) { g.beginPath(); g.arc(c.x0 + r() * (c.x1 - c.x0), Y(r()), 1.5 + r() * 3.5, 0, 7); g.fill(); } const n = c.nose ? 15 : 12; for (let i = 0; i < n; i++) flake(g, c.x0 + (i + .5) / n * (c.x1 - c.x0), Y([.70, .06, .74][i % 3]), [44, 24, 32][i % 3], r(), i % 3 === 1 ? .42 : 1); // flatter on the roof, which curves away
    g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(c.x0, Y(1)); for (let i = 0; i <= 60; i++) { const f = i / 60; g.lineTo(c.x0 + f * (c.x1 - c.x0), Y(.90 - .045 * Math.sin(f * Math.PI * 6) - .02 * Math.sin(f * Math.PI * 14))); } g.lineTo(c.x1, Y(1)); g.fill();
  },
  (g, c, Y) => { // gingerbread, with icing and sweets
    const d = g.createLinearGradient(0, Y(0), 0, Y(1)); d.addColorStop(0, '#b06a33'); d.addColorStop(1, '#8f4f22'); g.fillStyle = d; g.fillRect(c.x0, Y(0), c.x1 - c.x0, c.h); const r = rnd(4); g.fillStyle = '#7a4119'; for (let i = 0; i < 240; i++) { g.beginPath(); g.arc(c.x0 + r() * (c.x1 - c.x0), Y(r()), 1 + r() * 2, 0, 7); g.fill(); }
    g.fillStyle = '#fffdf8'; scallop(g, c.x0, c.x1, Y(.055), 62, c.h * .055, Y(0)); scallop(g, c.x0, c.x1, Y(.615), 74, c.h * .05, Y(.60)); g.fillRect(c.x0, Y(.955), c.x1 - c.x0, c.h * .045); g.strokeStyle = '#fffdf8'; g.lineWidth = 5; g.beginPath(); for (let x = c.x0; x <= c.x1; x += 8) g.lineTo(x, Y(.90) + Math.sin((x - c.x0) / (c.x1 - c.x0) * Math.PI * 56) * 9); g.stroke();
    const n = c.nose ? 14 : 11, sweet = ['#e2342f', '#39a85a', '#f7c531', '#e667a8', '#4aa3df']; for (let i = 0; i < n; i++) { const x = c.x0 + (i + .5) / n * (c.x1 - c.x0), y = Y(.775); if (i % 3 === 1) man(g, x, y, c.h * .085); else if (i % 3) { g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y, 25, 0, 7); g.fill(); for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? '#ffffff' : '#e2342f'; g.beginPath(); g.moveTo(x, y); g.arc(x, y, 23, k * Math.PI / 3, (k + 1) * Math.PI / 3); g.fill(); } } else { g.fillStyle = sweet[i % 5]; g.beginPath(); g.arc(x, y + 6, 22, Math.PI, 0); g.lineTo(x + 22, y + 16); g.lineTo(x - 22, y + 16); g.fill(); g.fillStyle = '#ffffff88'; g.beginPath(); g.arc(x - 7, y - 4, 5, 0, 7); g.fill(); } }
  },
  (g, c, Y) => { // a dark green evening with gold stars, a garland with bows, and strings of lights
    const d = g.createLinearGradient(0, Y(0), 0, Y(1)); d.addColorStop(0, '#0f4a33'); d.addColorStop(1, '#0a3325'); g.fillStyle = d; g.fillRect(c.x0, Y(0), c.x1 - c.x0, c.h); const r = rnd(11); g.fillStyle = '#f0cc62'; for (let i = 0; i < 60; i++) star(g, c.x0 + r() * (c.x1 - c.x0), Y(r()), 4 + r() * 7, 4, .3);
    string(g, c.x0, c.x1, Y(.045), c.h * .04, 200, 7, LAMPS, 9, .5); const n = c.nose ? 7 : 6, w = (c.x1 - c.x0) / n; for (let i = 0; i < n; i++) for (let k = 0; k <= 46; k++) { const f = k / 46, x = c.x0 + (i + f) * w, y = Y(.66 + .30 * f * (1 - f)); g.strokeStyle = ['#2f8a4d', '#3fa35f', '#1f6f3c'][k % 3]; g.lineWidth = 5; g.beginPath(); for (const a of [-2.3, -.9, .7, 2.2]) { g.moveTo(x, y); g.lineTo(x + Math.cos(a + k) * 15, y + Math.sin(a + k) * 15); } g.stroke(); if (k % 6 === 3) glow(g, x, y, 7, LAMPS[(k / 6 | 0) % 5]); }
    for (let i = 1; i < n; i++) bow(g, c.x0 + i * w, Y(.665), 25); string(g, c.x0, c.x1, Y(.90), c.h * .045, 150, 6, ['#ffe9a8'], 6);
  },
];
const man = (g, x, y, r) => { g.fillStyle = '#d99a5b'; g.strokeStyle = '#fffdf8'; g.lineWidth = 3.5; g.lineCap = 'round'; const p = () => { g.beginPath(); g.arc(x, y - r * .62, r * .36, 0, 7); g.fill(); g.lineWidth = r * .36; g.strokeStyle = '#d99a5b'; g.beginPath(); g.moveTo(x - r * .62, y - r * .12); g.lineTo(x + r * .62, y - r * .12); g.moveTo(x, y); g.lineTo(x - r * .34, y + r * .8); g.moveTo(x, y); g.lineTo(x + r * .34, y + r * .8); g.stroke(); g.fillRect(x - r * .26, y - r * .3, r * .52, r * .7); }; p(); g.fillStyle = '#4a2812'; for (const s of [-1, 1]) { g.beginPath(); g.arc(x + s * r * .13, y - r * .68, r * .05, 0, 7); g.fill(); } g.strokeStyle = '#e2342f'; g.lineWidth = r * .06; g.beginPath(); g.arc(x, y - r * .6, r * .16, .3, 2.84); g.stroke(); g.fillStyle = '#e2342f'; for (const k of [-.05, .18]) { g.beginPath(); g.arc(x, y + r * k, r * .07, 0, 7); g.fill(); } g.strokeStyle = '#fffdf8'; g.lineWidth = r * .07; g.beginPath(); for (const s of [-1, 1]) { g.moveTo(x + s * r * .58, y - r * .27); g.lineTo(x + s * r * .58, y + r * .04); g.moveTo(x + s * r * .16, y + r * .74); g.lineTo(x + s * r * .46, y + r * .62); } g.stroke(); };

export function merryArt() { // the four on one sheet, two by two, each at half size
  const v = document.createElement('canvas'); v.width = W; v.height = H; const g = v.getContext('2d');
  DRAW.forEach((draw, i) => { for (const c of CARS) { g.save(); g.translate(i % 2 * W / 2, (i >> 1) * H / 2); g.scale(.5, .5); g.globalAlpha = SOLID; g.beginPath(); const Y = f => c.y0 + f * c.h, up = 1 - .470, low = 1 - .403;
    // everywhere but on the stripe
    g.rect(c.x0, Y(0), c.x1 - c.x0, c.h * up - 2); if (!c.nose) g.rect(c.x0, Y(low) + 2, c.x1 - c.x0, c.h * (1 - low)); else { const p = [[c.x0, .597], [1280, .597], [1420, .603], [1560, .634], [1700, .684], [1850, .704], [2048, .706]]; g.moveTo(c.x0, Y(1)); for (const [x, y] of p) g.lineTo(x, Y(y) + 3); g.lineTo(2048, Y(1)); g.closePath(); }
    g.clip(); if (c.nose) { g.beginPath(); g.moveTo(0, -5); g.lineTo(2048, -5); g.lineTo(2048, Y(.462)); g.lineTo(1850, Y(.468)); g.lineTo(1620, Y(.492)); g.lineTo(1400, Y(.524)); g.lineTo(1280, Y(.53)); g.lineTo(0, Y(.53)); g.closePath(); g.moveTo(0, Y(.59)); g.lineTo(2048, Y(.59)); g.lineTo(2048, Y(1) + 5); g.lineTo(0, Y(1) + 5); g.closePath(); g.clip(); }
    draw(g, c, Y); g.restore(); } });
  const t = new THREE.CanvasTexture(v); t.anisotropy = 8; return t;
}
