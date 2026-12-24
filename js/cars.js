import { LINES } from './trains.js';
import * as THREE from '../vendor/three.module.min.js';
import { locomotive, drawings as models, face } from './models.js';
import { monorailCar, monorailArt } from './monotrain.js';
import { novaCar, novaArt } from './nova.js';
import { merryArt } from './merry.js';
// What the trains look like: car shapes one unit long, wide and tall, wearing drawings of the real thing. PATH runs PA-5
// cars, and can be shown as the retired types it ran before. Metro-North runs M7A cars on the Hudson and Harlem Lines, M8 cars on the New Haven Line, and coaches with a
// locomotive past the end of the electric track. The locomotive is in models.js and the monorail in monotrain.js.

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
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('aArt', new THREE.Float32BufferAttribute(new Float32Array(v.length), 3)); g.computeVertexNormals(); return g;
}
// Boxes for a raised pantograph: the arm that takes power from the overhead wire
const PANTO = [[-.075, .075, 1, 1.015, .20], [-.05, -.042, 1.015, 1.16, .02], [.042, .05, 1.015, 1.16, .02], [-.05, .05, 1.15, 1.165, .02], [-.008, .008, 1.165, 1.19, .30]];
const M7 = [[-.5, 1, 1], [.472, 1, 1], [.492, .98, .97], [.5, .95, .93]], FLAT = [[-.5, 1, 1], [.5, 1, 1]];
// The kinds of car, in the order the drawings use, and the shapes each is made of: [middle car, front car]
export const KINDS = { PA5: 0, M7A: 1, COACH: 2, LOCO: 3, M8: 4, COACH_CT: 5, PA4: 6, PA1: 7, TUBES: 8, SUB_A: 9, SUB_B: 10, MONO: 11, NOVA: 12 }, SHAPES = [[3, 4], [0, 1], [0, 1], [2, 2], [5, 1], [0, 1], [0, 6], [7, 8], [3, 4], [0, 6], [0, 6], [9, 10], [11, 12]];
// PA-1 to PA-3: the sides lean out to a waistline, then in again
const HEX = [[.40, 0], [.40, .13], [.465, .15], [.5, .44], [.425, .86], [.30, .955], [0, 1], [-.30, .955], [-.425, .86], [-.5, .44], [-.465, .15], [-.40, .13], [-.40, 0]];
const BLUNT = [[-.5, 1, 1], [.491, 1, 1], [.5, .97, .985]], BUMPER = [[.49, .507, .10, .165, .47], [.49, .52, .045, .095, .075]];
export const carShapes = () => [
  hull(FLAT), hull(M7), locomotive(),
  hull(FLAT, PA5), hull(BLUNT, PA5, BUMPER), // with its bumper and coupler
  hull(FLAT, BOXY, PANTO), hull(BLUNT, BOXY, BUMPER), hull(FLAT, HEX), hull(BLUNT, HEX, BUMPER),
  monorailCar(false), monorailCar(true), novaCar(false), novaCar(true),
];

/* The fronts and sides, drawn once: fronts are 640 x 585, sides 1550 x 259 from the shoulder down, whatever the car's real length */
export const SIGNS = ['WTC', '33S', 'HOB', 'JSQ', 'NWK'];
function picture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}
const PATH_BLUE = '#1556d6', ROYAL = '#2339d6', BLUE = '#0b4aa8', RED = '#c8102e', STEEL = '#c3c7cc', RIM = '#8d9299', GLASS = '#1a1f27', SHINE = '#2b333f';
const block = (g, x, y, w, h, r, fill, line, lw = 4) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = lw; g.stroke(); } };
const poly = (g, pts, fill, line, lw = 4) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = lw; g.lineJoin = 'round'; g.stroke(); } };
const ring = (g, x, y, r, fill, line, lw = 4) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = fill; g.fill(); if (line) { g.strokeStyle = line; g.lineWidth = lw; g.stroke(); } };
const both = (g, w, f) => { for (const side of [0, 1]) { g.save(); if (side) { g.translate(w, 0); g.scale(-1, 1); } f(); g.restore(); } }; // the same on the left and right
const mark = (g, x, y, k, ink = '#fff', back = PATH_BLUE) => { // PATH's ticket-shaped mark and the name under it
  g.save(); g.translate(x, y); g.scale(k, k); poly(g, [[14, 0], [92, 0], [80, 50], [22, 50], [14, 64], [10, 50], [2, 44]], ink); poly(g, [[34, 13], [74, 13], [67, 38], [27, 38]], back);
  g.fillStyle = ink; g.font = 'italic 900 50px Arial, Helvetica, sans-serif'; g.textBaseline = 'top'; g.fillText('PATH', 2, 74, 152); g.restore();
};
const steelDoor = (g, x, y, w, h) => { const d = g.createLinearGradient(x, 0, x + w, 0); d.addColorStop(0, '#aeb3b9'); d.addColorStop(.3, '#d3d6da'); d.addColorStop(.7, '#c9cdd1'); d.addColorStop(1, '#a5aab1'); block(g, x, y, w, h, 6, d, '#6f757e', 5); };

const FRONTS = [
  g => { // PATH PA-5
    g.fillStyle = PATH_BLUE; g.fillRect(0, 0, 640, 585); block(g, 240, 30, 166, 56, 9, '#15171b', '#0d3fa6', 3); // the sign's box
    block(g, 14, 138, 172, 218, 22, GLASS, '#0d2f7d', 7); poly(g, [[30, 330], [90, 152], [128, 152], [66, 340]], SHINE); mark(g, 462, 142, 1.02); // the driver's window, with a reflection
    both(g, 640, () => { // light panels
      poly(g, [[0, 350], [16, 350], [22, 366], [76, 366], [112, 398], [180, 398], [180, 585], [0, 585]], STEEL, RIM, 3);
      poly(g, [[18, 392], [66, 392], [108, 428], [168, 428], [168, 556], [104, 556], [18, 486]], '#a4a9b0', '#7d838b', 3);
      for (const [x, y] of [[38, 420], [74, 446]]) ring(g, x, y, 12, '#5a5f67', '#d9dce0', 3); ring(g, 134, 500, 27, '#e6e8ea', '#70757d');
    });
    steelDoor(g, 208, 112, 222, 480); block(g, 256, 140, 116, 214, 20, GLASS, '#eceef0', 9); poly(g, [[270, 330], [318, 156], [340, 156], [292, 340]], SHINE);
    g.strokeStyle = '#4c525b'; g.lineWidth = 7; g.lineCap = 'round'; for (const y of [352, 414, 476]) { g.beginPath(); g.moveTo(230, y); g.lineTo(319, y + 34); g.lineTo(408, y); g.stroke(); } // the ribs on the door
    g.fillStyle = '#5b616a'; g.fillRect(214, 330, 12, 34);
  },
  ...[[BLUE, '#083779'], null, null, [RED, '#8f0b20']].map(c => c && (g => { // Metro-North M7A, in blue, and M8, in red: mostly the line's colour, with white stripes
    g.fillStyle = c[0]; g.fillRect(0, 0, 640, 585); g.fillStyle = '#eef0f2'; for (const y of [362, 384, 406]) g.fillRect(0, y, 640, 11);
    block(g, 22, 104, 596, 236, 34, '#0e1116'); both(g, 640, () => { block(g, 40, 122, 176, 200, 20, GLASS, '#343b46', 4); poly(g, [[62, 306], [122, 136], [160, 136], [100, 306]], SHINE); });
    block(g, 226, 84, 188, 470, 10, c[0], c[1], 7); g.fillStyle = '#eef0f2'; for (const y of [362, 384, 406]) g.fillRect(232, y, 176, 11); block(g, 256, 116, 128, 210, 18, GLASS, '#d5d8dc', 7); poly(g, [[272, 306], [318, 132], [342, 132], [296, 306]], SHINE);
    both(g, 640, () => { block(g, 40, 402, 126, 78, 18, '#12151a', '#d5d8dc', 5); ring(g, 140, 441, 11, '#7c1a1a'); }); g.fillStyle = '#3a3f47'; g.fillRect(0, 536, 640, 49); g.fillStyle = '#5a6069'; g.fillRect(0, 536, 640, 6);
  })),
];
const coachFront = c => g => { // the end coach, which has a cab for when the locomotive pushes
  g.fillStyle = '#e6e7e5'; g.fillRect(0, 0, 640, 585); g.fillStyle = '#cfd1d0'; for (let y = 350; y < 540; y += 14) g.fillRect(0, y, 640, 3); g.fillStyle = c; g.fillRect(0, 108, 640, 178);
  both(g, 640, () => { block(g, 44, 128, 148, 138, 16, GLASS, '#e3e5e8', 7); poly(g, [[62, 254], [108, 138], [140, 138], [94, 254]], SHINE); ring(g, 74, 62, 17, '#8a1f1f', '#8d9299', 5); ring(g, 102, 482, 30, '#8d939b', '#5f656d', 5); });
  block(g, 206, 40, 228, 545, 30, '#4b5159'); steelDoor(g, 232, 70, 176, 515); block(g, 268, 112, 104, 150, 14, GLASS, '#8d9299', 6); poly(g, [[282, 250], [312, 124], [332, 124], [302, 250]], SHINE); // the gangway frame round the door
  block(g, 262, 10, 116, 52, 22, '#2a2f37', '#8d9299', 4); g.fillStyle = '#30353d'; g.fillRect(0, 548, 206, 37); g.fillRect(434, 548, 206, 37);
};
FRONTS[2] = coachFront(ROYAL); FRONTS[5] = coachFront(RED);
// PATH's retired cars. Their colours, materials and doors are on record; the smaller details are a best guess.
const oldFront = (body, trim, glass, o) => g => {
  g.fillStyle = body; g.fillRect(0, 0, 640, 585); const shine = o.lit ? '#a3b1ba' : SHINE;
  if (o.band) block(g, 18, 112, 604, 234, 24, o.band);
  both(g, 640, () => { block(g, 40, 134, 146, 190, o.r, glass, trim, 8); poly(g, [[60, 310], [112, 146], [142, 146], [90, 310]], shine); });
  block(g, 216, 104, 208, 481, 6, o.door, trim, 5); block(g, 258, 134, 124, 190, o.r, glass, trim, 7); poly(g, [[274, 310], [318, 146], [342, 146], [298, 310]], shine);
  if (o.sign) block(g, 240, 28, 166, 58, 6, '#15171b', trim, 4); if (o.mark) mark(g, 482, 357, .7, '#1f5fc4', body);
  both(g, 640, () => ring(g, o.lamp[0], o.lamp[1], o.lamp[2], '#5b6068', trim, 6));
  if (o.chains) { g.strokeStyle = trim; g.lineWidth = 6; for (const y of [380, 430]) { g.beginPath(); g.moveTo(216, y); g.quadraticCurveTo(320, y + 46, 424, y); g.stroke(); } }
  g.fillStyle = '#30353d'; g.fillRect(0, 556, 640, 29);
};
FRONTS[6] = oldFront('#eceeee', '#8d9299', GLASS, { r: 14, door: '#d3d6da', band: '#23272e', sign: 1, mark: 1, lamp: [102, 490, 36] });
FRONTS[7] = oldFront('#f0f1ee', '#8b9096', GLASS, { r: 26, door: '#e2e4e2', sign: 1, mark: 1, lamp: [112, 490, 36] });
FRONTS[8] = oldFront('#22332b', '#101a15', '#83929c', { r: 4, door: '#1b2a23', lit: 1, chains: 1, lamp: [82, 66, 20] });

// The subway: narrow cars for the numbered lines, wide ones for the lettered lines. The line's own badge is added on top, from badges().
const subFront = (wide, low) => g => {
  const f = g.createLinearGradient(0, 0, 640, 0); for (const [o, c] of [[0, '#a9afb6'], [.2, '#d2d5d9'], [.8, '#cdd0d4'], [1, '#a4aab1']]) f.addColorStop(o, c); g.fillStyle = f; g.fillRect(0, 0, 640, 585);
  g.fillStyle = '#b1b6bc'; for (let y = 372; y < 520; y += 13) g.fillRect(0, y, 640, 3); block(g, wide ? 14 : 26, 98, wide ? 612 : 588, low - 98, 26, '#0f1216', '#8d939b', 4); block(g, 262, 4, 116, 92, 14, '#0c0e11', '#7d838b', 4);
  both(g, 640, () => { block(g, wide ? 34 : 46, 120, wide ? 172 : 156, low - 144, 16, GLASS, '#39424e', 4); poly(g, [[64, low - 38], [116, 134], [146, 134], [94, low - 38]], SHINE); block(g, 40, 440, 132, 74, 16, '#14171c', '#e0e2e5', 5); ring(g, 148, 477, 13, '#7c1a1a'); });
  steelDoor(g, 218, 104, 204, 481); block(g, 254, 126, 132, 206, 16, GLASS, '#eceef0', 7); poly(g, [[270, 318], [318, 140], [342, 140], [294, 318]], SHINE); ring(g, 320, 392, 21, '#0b4aa8', '#dfe3ea', 4); g.fillStyle = '#fff'; g.font = '700 17px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('MTA', 320, 393);
  g.strokeStyle = '#3d434b'; g.lineWidth = 6; for (const y of [440, 492]) { g.beginPath(); g.moveTo(222, y); g.quadraticCurveTo(320, y + 34, 418, y); g.stroke(); } g.fillStyle = '#30353d'; g.fillRect(0, 548, 640, 37);
};
FRONTS[9] = subFront(false, 338); FRONTS[10] = subFront(true, 352);
export const BADGES = Object.keys(LINES).filter(l => LINES[l].sys === 'SUB');
const badges = () => picture(6 * 128, 5 * 128, g => { g.fillStyle = '#0c0e11'; g.fillRect(0, 0, 768, 640); BADGES.forEach((l, i) => { const x = i % 6 * 128 + 64, y = (i / 6 | 0) * 128 + 64, L = LINES[l]; ring(g, x, y, 58, L.colors[0]); g.fillStyle = L.on; g.font = `700 ${L.badge.length > 1 ? 46 : 88}px Arial, Helvetica, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(L.badge, x, y + 5); }); });

const base = (g, flutes) => { // brushed steel
  const f = g.createLinearGradient(0, 0, 0, 259); f.addColorStop(0, '#dfe2e5'); f.addColorStop(.12, '#c6cace'); f.addColorStop(.55, '#b4b9bf'); f.addColorStop(.7, '#cdd0d4'); f.addColorStop(1, '#9fa5ac'); g.fillStyle = f; g.fillRect(0, 0, 1550, 259);
  for (let y = flutes; y < 250; y += 9) { g.fillStyle = '#8f959d'; g.fillRect(0, y, 1550, 2.4); g.fillStyle = '#e6e8ea'; g.fillRect(0, y + 2.4, 1550, 2); } g.fillStyle = '#9aa0a8'; g.fillRect(0, 24, 1550, 2.5);
};
const pane = (g, x, y, w, h, line = '#e3e5e8', r = 10) => { block(g, x, y, w, h, r, GLASS, line, 4); poly(g, [[x + w * .16, y + h - 6], [x + w * .42, y + 6], [x + w * .6, y + 6], [x + w * .34, y + h - 6]], '#262e39'); };
const doors = (g, x, w, y = 32) => { block(g, x - w, y, w * 2, 260 - y, 4, '#a9aeb5', '#747a83', 4); for (const s of [-1, 1]) { const L = s < 0 ? x - w + 6 : x + 3, W = w - 9; block(g, L, y + 6, W, 254 - y, 3, '#c9cdd2'); block(g, L + W * .18, y + 24, W * .64, 98, 12, GLASS, '#eceef0', 4); } g.fillStyle = '#6d737c'; g.fillRect(x - 1.5, y + 4, 3, 256 - y); };
const electric = stripe => g => { // two wide doors a side, a long row of windows between them
  base(g, 190); if (stripe) { g.fillStyle = stripe; g.fillRect(0, 146, 1550, 26); g.fillStyle = '#eef0f2'; g.fillRect(0, 175, 1550, 5); }
  for (let i = 0; i < 7; i++) pane(g, 436 + i * 97.5, 56, 86, 76); both(g, 1550, () => { pane(g, 60, 56, 76, 76); pane(g, 150, 56, 76, 76); pane(g, 240, 56, 62, 76); }); for (const x of [372, 1178]) doors(g, x, 52);
};
const coach = band => g => { // white, with the windows in a band of colour
  const f = g.createLinearGradient(0, 0, 0, 259); f.addColorStop(0, '#f3f3f1'); f.addColorStop(.6, '#e6e7e5'); f.addColorStop(1, '#cfd1d0'); g.fillStyle = f; g.fillRect(0, 0, 1550, 259); g.fillStyle = '#c3c6c7'; for (let y = 176; y < 246; y += 14) g.fillRect(0, y, 1550, 2); g.fillRect(0, 26, 1550, 2.5);
  g.fillStyle = band; g.fillRect(0, 62, 1550, 92); for (let i = 0; i < 14; i++) pane(g, 172 + i * 78, 72, 70, 58, '#0d1230', 7); ring(g, 1290, 100, 17, '#fff'); g.fillStyle = band; g.font = 'italic 900 15px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('MTA', 1290, 101); g.fillStyle = '#fff'; g.font = '700 19px Arial, Helvetica, sans-serif'; g.textAlign = 'left'; g.fillText('Metro-North', 1313, 93, 96); g.fillText('Railroad', 1313, 113, 96);
  for (const x of [92, 1458]) { block(g, x - 36, 34, 72, 226, 4, '#dfe0de', '#8a8f96', 4); block(g, x - 20, 62, 40, 74, 8, GLASS, '#8a8f96', 4); g.fillStyle = '#8a8f96'; g.fillRect(x - 1, 140, 2, 118); }
};
const SIDES = [
  g => {
    base(g, 150); for (const x of [294, 775, 1256]) doors(g, x, 74);
    for (const x of [534, 1016]) { pane(g, x - 138, 58, 104, 78); pane(g, x + 34, 58, 104, 78); block(g, x - 26, 60, 52, 58, 4, PATH_BLUE); mark(g, x - 19, 68, .26); } pane(g, 66, 58, 110, 78); pane(g, 1374, 58, 110, 78);
  },
  electric(), coach(ROYAL),
  () => {}, // the locomotive has its own drawing
  electric(RED), coach(RED),
  g => { // PA-4: stainless steel, three doors a side
    base(g, 150); for (const x of [270, 775, 1280]) doors(g, x, 74); for (const x of [522, 1028]) for (const o of [-152, 8]) pane(g, x + o, 54, 144, 84); pane(g, 50, 54, 126, 84); pane(g, 1374, 54, 126, 84);
  },
  g => { // PA-1 to PA-3: painted aluminium, two doors a side
    const f = g.createLinearGradient(0, 0, 0, 259); f.addColorStop(0, '#fafaf8'); f.addColorStop(.58, '#eceeeb'); f.addColorStop(.6, '#d8dbd9'); f.addColorStop(1, '#c6cac9'); g.fillStyle = f; g.fillRect(0, 0, 1550, 259);
    for (const x of [430, 1120]) { block(g, x - 80, 30, 160, 230, 4, '#dfe2e0', '#8b9096', 4); for (const o of [-74, 4]) { block(g, x + o, 36, 70, 224, 4, '#eef0ee', '#a3a8ad', 2); pane(g, x + o + 13, 56, 44, 92, '#9aa0a6', 14); } }
    for (let i = 0; i < 3; i++) pane(g, 530 + i * 166, 54, 154, 88, '#9aa0a6', 18); both(g, 1550, () => { pane(g, 50, 54, 138, 88, '#9aa0a6', 18); pane(g, 200, 54, 138, 88, '#9aa0a6', 18); });
  },
  g => { // the Hudson Tubes' "black" cars, really a very dark green: riveted plates, tall windows, three doors a side
    g.fillStyle = '#22332b'; g.fillRect(0, 0, 1550, 259); g.fillStyle = '#2c4137'; g.fillRect(0, 150, 1550, 8); g.fillRect(0, 20, 1550, 5); g.fillStyle = '#17231d'; for (let x = 10; x < 1550; x += 20) { g.fillRect(x, 166, 4, 4); g.fillRect(x, 236, 4, 4); }
    const glass = (x, y, w, h) => { block(g, x, y, w, h, 3, '#83929c', '#101a15', 5); g.fillStyle = '#101a15'; g.fillRect(x, y + h * .42, w, 4); };
    for (const x of [120, 775, 1430]) { block(g, x - 62, 32, 124, 228, 3, '#1b2a23', '#101a15', 5); g.fillStyle = '#101a15'; g.fillRect(x - 2, 32, 4, 228); glass(x - 48, 50, 36, 92); glass(x + 12, 50, 36, 92); }
    for (const s of [216, 872]) for (let i = 0; i < 6; i++) glass(s + i * 78, 46, 58, 96);
  },
  g => { base(g, 150); for (const x of [270, 775, 1280]) doors(g, x, 70); for (const x of [522, 1028]) for (const o of [-158, 6]) pane(g, x + o, 54, 152, 84); pane(g, 60, 54, 120, 84); pane(g, 1370, 54, 120, 84); }, // numbered lines: three doors a side
  g => { base(g, 150); for (const x of [206, 585, 965, 1344]) doors(g, x, 60); for (const x of [395, 775, 1154]) pane(g, x - 104, 54, 208, 84); pane(g, 44, 54, 86, 84); pane(g, 1420, 54, 86, 84); }, // lettered lines: four
];
// The front of a PATH train as a small picture, for the train picker
export function portrait(kind, w = 128) {
  const c = document.createElement('canvas'), h = Math.round(w * .92), g = c.getContext('2d'); if (kind === KINDS.LOCO) { c.width = w; c.height = h; const W = h * .74; g.translate((w - W) / 2, 0); face(g, W, h * 1.17); return c.toDataURL(); } const hull = SHAPES[kind][1] === 4 ? PA5 : kind === KINDS.PA1 ? HEX : BOXY; c.width = w; c.height = h;
  g.beginPath(); for (const [z, y] of hull) if (y >= .15) g.lineTo((.5 - z) * w, (1 - (y - .15) / .85) * h); g.closePath(); g.clip(); g.scale(w / 640, h / 585); FRONTS[kind](g);
  if (kind !== KINDS.TUBES && kind !== KINDS.M7A) { g.fillStyle = kind ? '#ffe9b0' : '#ff3a24'; g.font = '700 46px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PATH', 323, 59, 140); }
  return c.toDataURL();
}
function drawings() {
  const FW = 640, FH = 585, SW = 2048, SH = 342; // fronts three to a row, sides one above the other
  const fronts = picture(FW * 3, FH * 4, g => FRONTS.forEach((f, i) => { g.save(); g.translate(i % 3 * FW, (i / 3 | 0) * FH); g.beginPath(); g.rect(0, 0, FW, FH); g.clip(); f?.(g); g.restore(); }));
  const sides = picture(SW, SH * 11, g => SIDES.forEach((f, i) => { g.save(); g.translate(0, i * SH); g.beginPath(); g.rect(0, 0, SW, SH); g.clip(); g.scale(SW / 1550, SH / 259); f(g); g.restore(); }));
  const signs = picture(512, 5 * 160, g => { g.fillStyle = '#000'; g.fillRect(0, 0, 512, 800); g.font = '700 118px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; ['WTC', '33 ST', 'HOBOKEN', 'JSQ', 'NEWARK'].forEach((t, i) => g.fillText(t, 256, i * 160 + 84, 480)); });
  return { fronts, sides, signs, badges: badges(), ...models() };
}

// aLook: line colour, and the kind of car, from KINDS. The subway's badge number goes where PATH's destination does
// aPart: 1 for the front of the train, -1 for the back, 0 between; the car's real length in metres; and PATH's destination, from SIGNS
// A wet shine: sky and ground mirrored in the paint, more in glass and at a glancing angle, and a glint of the sun
export const GLOSS = `vec3 gloss(vec3 lit,vec3 paint,vec3 n,vec3 v,float night,float self){
        n=normalize(n); v=normalize(v); if(dot(n,v)<0.) n=-n; vec3 r=reflect(-v,n), sun=normalize(vec3(-.5,1.,.6)); float edge=pow(1.-max(0.,dot(n,v)),4.), glass=1.-smoothstep(.10,.34,max(paint.r,max(paint.g,paint.b)));
        vec3 day=mix(mix(vec3(.40,.39,.36),vec3(.93,.95,.97),smoothstep(-.10,.04,r.y)),vec3(.42,.63,.90),smoothstep(.04,.75,r.y)), dark=mix(vec3(.10,.10,.13),mix(vec3(.30,.27,.30),vec3(.06,.08,.16),smoothstep(.0,.5,r.y)),smoothstep(-.10,.04,r.y));
        float much=mix(mix(.05,.42,edge),mix(.13,.75,edge),glass)*(1.-self); return mix(lit,mix(day,dark,night),much)+vec3(1.,.97,.9)*pow(max(0.,dot(r,sun)),90.)*mix(.55,.12,night)*(1.-self); }`;
export function carMaterial(C) {
  const { fronts, sides, signs, badges, art, lights } = drawings();
  const [mono, monoLit] = monorailArt(), [nova, novaLit] = novaArt();
  return new THREE.ShaderMaterial({
    uniforms: { uMono: { value: mono }, uMonoLit: { value: monoLit }, uNova: { value: nova }, uNovaLit: { value: novaLit }, uMerry: { value: merryArt() }, uPlain: { value: 0 }, uNight: { value: 0 }, uBody: { value: C('#ffffff') }, uFronts: { value: fronts }, uSides: { value: sides }, uSigns: { value: signs }, uBadges: { value: badges }, uArt: { value: art }, uLights: { value: lights } }, transparent: true, side: THREE.DoubleSide, // transparent only so it is painted after the lines
    vertexShader: `attribute vec4 aLook; attribute vec3 aPart; attribute float aOpen; attribute vec3 aArt; varying vec3 vP,vN,vW,vC,vA,vV; varying float vK,vE,vL,vT,vO;
      void main(){ vP=position; vV=cameraPosition-(instanceMatrix*vec4(position,1.)).xyz; vN=normal; vC=aLook.rgb; vK=aLook.a; vE=aPart.x; vL=aPart.y; vT=aPart.z; vO=aOpen; vA=aArt;
        mat3 m=mat3(instanceMatrix); vec3 s=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])); vW=normalize(m*(normal/s));
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float uPlain,uNight; uniform vec3 uBody; uniform sampler2D uFronts,uSides,uSigns,uBadges,uArt,uLights,uMono,uMonoLit,uNova,uNovaLit,uMerry; varying vec3 vP,vN,vW,vC,vA,vV; varying float vK,vE,vL,vT,vO;
      ${GLOSS}
      float box(vec2 p,vec2 c,vec2 h){ vec2 d=abs(p-c)-h, w=fwidth(p)+1e-4; return (1.-smoothstep(-w.x,w.x,d.x))*(1.-smoothstep(-w.y,w.y,d.y)); }
      void main(){
        float y=vP.y, z=vP.z, x=vP.x, k=floor(vK+.5); bool path=k<.5, old=k>5.5, blunt=path||old, tubes=k==8., sub=k>8.5, coach=k==2.||k==5., wired=k==4.; float self=0., front=0., ink=1.;
        // where this is on the drawings of the fronts, the sides and the sign
        vec2 fu=vec2(.5-z/(blunt?.97:1.),(y-.15)/(blunt?.837:.85)), su=(fu-vec2(.38,.86))/vec2(.25,.08), fc=clamp(fu,.004,.996), sc=clamp(vec2(.5+x*sign(z),(y-.15)/.7),.003,.985);
        vec3 tf=texture2D(uFronts,vec2((mod(k,3.)+fc.x)/3.,(3.-floor(k/3.)+fc.y)/4.)).rgb, ts=texture2D(uSides,vec2(sc.x,(10.-k+sc.y)/11.)).rgb; float tg=texture2D(uSigns,vec2(su.x,(4.-min(4.,floor(vT+.5))+clamp(su.y,.03,.97))/5.)).r;
        vec3 steel=vec3(.78,.80,.84), dark=vec3(.09,.10,.13), warm=vec3(1.,.86,.58), c=steel, lamp=vec3(0.);
        bool wrap=path&&vE!=0.&&x>.482&&y>.46;                                                                                  // PATH's blue runs a little way round the corner
        if(k>10.5){                                                                                                            // the monorail
          bool nova=k>11.5; vec3 what=nova?texture2D(uNovaLit,vA.xy).rgb:texture2D(uMonoLit,vA.xy).rgb; c=nova?texture2D(uNova,vA.xy).rgb:texture2D(uMono,vA.xy).rgb; float th=floor((vK-11.)*10.+.5), bulb=0.; vec4 on=vec4(0.);
          if(!nova&&th>.5){ vec2 q=vec2(mod(th-1.,2.),1.-floor((th-1.)*.5)); on=texture2D(uMerry,(q+clamp(vA.xy,.002,.998))*.5); on.a*=smoothstep(.28,.5,dot(c,vec3(.333)))*(1.-smoothstep(.1,.5,max(what.r,what.g))); bulb=th>3.5?smoothstep(.955,.985,on.a):0.; } // Christmas clothes: 11.1 to 11.4
          c=mix(c,c*vC,what.b); c=mix(c,on.rgb,min(1.,on.a*1.08)); self=max(what.r*.9,bulb)*uNight; c=mix(c,mix(c,warm,.80),what.r*uNight*.9); front=.8;
          if(vE!=0.) lamp+=(vE>0.?vec3(1.,.93,.74):vec3(.95,.07,.05))*what.g*mix(.75,1.15,uNight);
        } else if(vA.z>.5){                                                                                                            // the locomotive: straight from its own drawing
          vec3 what=texture2D(uLights,vA.xy).rgb; if(vA.z>1.5){ ink=what.r; if(ink<.03) discard; what=vec3(0.); } c=texture2D(uArt,vA.xy).rgb; c=mix(c,c*vC,what.b); float win=what.r; self=win*uNight*.9; c=mix(c,mix(c,warm,.80),self); front=k==3.&&x>.4?.8:.62;
          if(vE!=0.) lamp+=(vE>0.?vec3(1.,.93,.74):vec3(.95,.07,.05))*what.g*mix(.75,1.15,uNight);
        } else if(wired&&y>1.001) c=vec3(.20,.22,.26);                                                                                // pantograph
        else if(blunt&&x>.5005&&y<.17) c=vec3(.33,.35,.39)*(vN.x>.5&&y>.12&&y<.145?.55:1.);                                            // bumper and coupler
        else if(vE!=0.&&(blunt?vN.x>(path?.7:.45):vN.x>.12||x>.4725)){                                                  // the front
          c=y<.15?dark:tf; if(blunt&&!tubes&&!sub&&all(greaterThan(su,vec2(0.)))&&all(lessThan(su,vec2(1.)))) lamp+=(path?vec3(1.,.16,.07):vec3(1.,.90,.66))*tg;
          if(sub){ vec2 bu=(fu-vec2(.431,.838))/vec2(.138,.15); float n=floor(vT+.5); if(all(greaterThan(bu,vec2(0.)))&&all(lessThan(bu,vec2(1.)))){ vec3 b=texture2D(uBadges,vec2((mod(n,6.)+bu.x)/6.,(4.-floor(n/6.)+bu.y)/5.)).rgb; c=b; lamp+=b*.25*uNight; } }
          vec2 at=path?vec2(.283,.272):sub?vec2(.375,.292):tubes?vec2(.361,.893):old?vec2(k<6.5?.330:.315,.286):coach?vec2(.34,.30):vec2(.365,.36), m=blunt?vec2(2.9,3.7):vec2(3.2,4.2);
          float l=length((vec2(abs(z),y)-at)*m), r=tubes?.11:blunt?.17:.15, up=coach?length((vec2(abs(z),y)-vec2(.045,.90))*m):9.;
          vec3 h=vE>0.?(path?vec3(1.,.72,.24):vec3(1.,.90,.62)):vec3(.95,.07,.05); front=1.; if(vE>0.) l=min(l,up);
          float bulb=1.-smoothstep(r*.7,r,l); c=mix(c,vec3(0.),bulb);
          lamp+=mix(h,vE>0.?vec3(1.,.97,.84):vec3(1.,.30,.24),1.-smoothstep(.0,r*.8,l))*bulb+h*(.42+.35*uNight)*pow(max(0.,1.-l/.60),2.)*(1.-bulb);
        } else if(abs(vN.z)>.72&&y>.145){                                                                                      // the sides
          float top=max(ts.r,max(ts.g,ts.b)), win=tubes?smoothstep(.36,.52,top):1.-smoothstep(.20,.36,top); c=wrap?vec3(.082,.337,.839):ts; if(wrap) win=0.; c=mix(c,warm,win*uNight*.92); self=win*uNight; c=mix(c,dark,1.-smoothstep(.16,.175,y)); if(coach) front=.5;
          if(vO*z>0.){ float a=abs(x), at=k==7.?abs(a-.223):k==8.?min(a,abs(a-.42)):min(a,abs(a-.31)), w=(k==8.?.036:.044)*abs(vO), e=fwidth(x), in1=(1.-smoothstep(w-e,w+e,at))*step(.17,y)*step(y,.76); vec3 inside=mix(vec3(.52,.50,.47),vec3(1.,.96,.86),smoothstep(.2,.7,y)); inside*=1.-.35*(1.-smoothstep(.0,.004+e,abs(at-.012))); c=mix(c,inside,in1); self=mix(self,1.,in1); } // open doors
        } else if(y<=.16&&abs(vN.x)<.6){                                                                                       // wheels and underframe
          c=vec3(.10,.11,.14); vec2 q=vec2((abs(x)-.34)*vL,(y-.06)*3.8); float two=min(length(q-vec2(-1.1,0.)),length(q-vec2(1.1,0.))); c=mix(vec3(.42,.44,.48),c,smoothstep(.34,.42,two));
        } else if(vN.y>.2||vN.x<.5&&y>.79){                                                                                    // the roof: ribbed steel, air conditioning or fans on top
          float rib=fract(z*26.), blur=smoothstep(.25,.6,fwidth(z)*26.); c=wrap?vec3(.082,.337,.839):(tubes?vec3(.17,.23,.20):k==7.?vec3(.88,.89,.88):vec3(.77,.79,.82))*(mix(.86+.14*step(.35,rib),.95,blur));
          if(!wrap&&!tubes) c=mix(c,vec3(.55,.57,.61)*(.88+.18*step(.5,fract(x*70.))),box(vec2(abs(x),z),vec2(.27,0.),vec2(.085,.2)));
        } else c=mix(steel*.6,dark,step(abs(z),.2)*step(.15,y)*step(y,.78));                                                   // between cars
        float sun=max(0.,dot(normalize(vW),normalize(vec3(-.5,1.,.6)))), shade=mix(.60+.48*sun,.50+.40*sun,uNight); shade=mix(shade,max(shade,mix(1.02,.80,uNight)),front);
        vec3 near=mix(c*shade,c,self)+lamp; if(k>10.5) near=gloss(near,c,vW,vV,uNight,self); vec3 far=(vN.y>.35&&abs(z)<.31)?vC:uBody;                                                // from a distance: a plain bar in the line's colour
        gl_FragColor=vec4(mix(near,far,uPlain),(y>1.001?1.-uPlain:1.)*ink);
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
