// Metro-North's locomotive: a shape and a drawing of its own. The tools here also build the monorail (monotrain.js) and the light rail (lightrail.js).
// A car is one unit long, wide and tall, its front at x = .5. Every point also says where it is on one big drawing, made below.
import * as THREE from '../vendor/three.module.min.js';

const SIZE = 2048, PANEL = { // where each part is on the drawing: x, y, width, height
  side: [0, 0, 2048, 330], front: [0, 340, 560, 760], roof: [580, 340, 1460, 200], name: [580, 560, 700, 130], flag: [1300, 560, 150, 100], number: [1470, 560, 150, 90], dark: [1660, 560, 60, 60], silver: [1740, 560, 60, 60], grey: [1820, 560, 60, 60],
};
const on = (p, u, v) => { const [x, y, w, h] = PANEL[p]; return [(x + 1 + u * (w - 2)) / SIZE, 1 - (y + 1 + (1 - v) * (h - 2)) / SIZE]; }, mix = (a, b, t) => a + (b - a) * t;
const curve = pts => y => { let i = 1; while (i < pts.length - 1 && y > pts[i][0]) i++; const [a, b] = [pts[i - 1], pts[i]]; return mix(a[1], b[1], Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0])))); };

export function builder(size) { // size: the car's real length, height and width, so that round things are lit as round
  const P = [], N = [], T = [], sub = (a, b) => a.map((v, i) => (v - b[i]) * size[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = n => { const v = n.map((x, i) => x * size[i]), l = Math.hypot(...v) || 1; return v.map(x => x / l); };
  const api = {
    // a sheet of points, at(i, j) = [x, y, z, u, v]; soft: lit as one smooth surface
    sheet(rows, cols, at, soft, flip, kind = 1) {
      const G = Array.from({ length: rows }, (_, i) => Array.from({ length: cols }, (_, j) => at(i, j))), sum = G.map(r => r.map(() => [0, 0, 0])), quads = [];
      for (let i = 1; i < rows; i++) for (let j = 1; j < cols; j++) { const q = [[i - 1, j - 1], [i, j - 1], [i, j], [i - 1, j]]; if (flip) q.reverse(); const p = q.map(([a, b]) => G[a][b].slice(0, 3)), n = cross(sub(p[2], p[0]), sub(p[3], p[1])); quads.push([q, n]); for (const [a, b] of q) for (let k = 0; k < 3; k++) sum[a][b][k] += n[k]; }
      for (const [q, n] of quads) for (const k of [0, 1, 2, 0, 2, 3]) { const [a, b] = q[k], g = G[a][b]; P.push(g[0], g[1], g[2]); N.push(...norm(soft ? sum[a][b] : n)); T.push(g[3], g[4], kind); }
    },
    quad(pts, uv, kind = 1) { api.sheet(2, 2, (i, j) => [...pts[i * 2 + j], ...uv[i * 2 + j]], false, false, kind); },
    box([x0, x1, y0, y1, z0, z1], p) { const c = on(p, .5, .5), C = [c, c, c, c], f = (a, b, d, e) => api.quad([a, b, d, e], C); f([x0, y0, z1], [x0, y1, z1], [x1, y0, z1], [x1, y1, z1]); f([x1, y0, z0], [x1, y1, z0], [x0, y0, z0], [x0, y1, z0]); f([x1, y0, z1], [x1, y1, z1], [x1, y0, z0], [x1, y1, z0]); f([x0, y0, z0], [x0, y1, z0], [x0, y0, z1], [x0, y1, z1]); f([x0, y1, z1], [x0, y1, z0], [x1, y1, z1], [x1, y1, z0]); },
    done(seam) { if (seam) for (let i = 0; i < P.length; i += 3) if (Math.abs(P[i + 2]) < 1e-5) { const l = Math.hypot(N[i], N[i + 1]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] = 0; } // seam: the two halves meet without a crease
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aArt', new THREE.Float32BufferAttribute(T, 3)); return g; },
  }; return api;
}
// a picture on both sides of a car, the right way round on each
const decal = (b, p, x0, x1, y0, y1, z) => { for (const s of [1, -1]) { const at = (u, v) => [s > 0 ? mix(x0, x1, u) : mix(x1, x0, u), mix(y0, y1, v), z * s]; b.quad([at(0, 0), at(0, 1), at(1, 0), at(1, 1)], [on(p, 0, 0), on(p, 0, 1), on(p, 1, 0), on(p, 1, 1)], 2); } };

/* The locomotive */
const NOSE = curve([[.15, .491], [.22, .496], [.36, .5], [.60, .482], [.79, .454], [.91, .430], [.97, .405], [1, .39]]), CAB = .37, SLIM = .80;
const SHELL = [[.5, .17], [.5, .36], [.5, .56], [.488, .70], [.462, .85], [.40, .935], [.24, .98], [0, 1]]; // half of the outline, from the bottom up: [across, up]
export function locomotive() {
  const b = builder([21, 4.2, 3.1]);
  for (const s of [1, -1]) {
    b.sheet(5, 3, (j, i) => { const [z, y] = SHELL[j], x = [-.5, CAB, NOSE(y)][i]; return [x, y, s * z * (i === 2 ? SLIM : 1), ...on('side', .5 + x, y)]; }, false, s < 0);
    b.sheet(4, 3, (j, i) => { const [z, y] = SHELL[j + 4], x = [-.5, CAB, NOSE(y)][i]; return [x, y, s * z * (i === 2 ? SLIM : 1), ...on('roof', .5 + x, .5 + .5 * z)]; }, false, s < 0);
    b.sheet(8, 2, (j, i) => { const [z, y] = SHELL[j]; return [NOSE(y) + (i ? .006 * Math.min(1, (1 - y) * 6) : 0), y, i ? 0 : s * z * SLIM, ...on('front', i ? .5 : .5 - s * z, y)]; }, false, s < 0); // the face, in two halves with a crease down the middle
    b.sheet(2, 2, (j, i) => { const y = j * .17, x = i ? .48 : -.49; return [x, y, s * .42, ...on('side', .5 + x, y)]; }, false, s < 0);
    b.sheet(3, 3, (j, i) => { const x = [[.44, .492, .512], [.44, .487, .507], [.44, .497, .522]][2 - j][i], z = [[.47, .47, 0], [.44, .44, 0], [.47, .47, 0]][j][i]; return [x, [.012, .09, .185][j], s * z, ...on('dark', .5, j / 2)]; }, false, s < 0); // the plow
    b.box(s > 0 ? [.388, .391, .79, .90, .47, .56] : [.388, .391, .79, .90, -.56, -.47], 'silver'); // mirrors
    for (const x of [.292, .336]) b.box(s > 0 ? [x, x + .0025, .27, .82, .50, .515] : [x, x + .0025, .27, .82, -.515, -.50], 'silver'); // the handrails by the door
  }
  b.box([.5, .53, .085, .20, -.085, .085], 'dark'); b.box([-.515, -.5, .10, .19, -.08, .08], 'dark');
  { const back = SHELL.map(([z, y]) => [-.5, y, z]); b.sheet(8, 2, (j, i) => [...back[j].slice(0, 2), back[j][2] * (i ? -1 : 1), ...on('grey', .5, .5)], false, true); }
  for (const [x0, x1, h, w] of [[-.44, -.24, 1.012, .30], [-.22, .06, 1.03, .27], [.09, .20, 1.015, .24]]) b.box([x0, x1, .96, h, -w, w], 'grey');
  decal(b, 'name', -.07, .205, .515, .635, .505); decal(b, 'number', -.325, -.275, .575, .635, .505); decal(b, 'flag', .345, .372, .60, .70, .5);
  return b.done();
}

/* The drawing, and a second one that says what lights up or takes the train's own colour: red for windows, green for lamps, blue for the colour. For lettering it says where the paint is */
const BLUE = '#2339d6', NAVY = '#1b2491', RED = '#e41b20', WHITE = '#e9eae8', DARK = '#17191d', LINE = '#2b2f36';
export const box = (g, x, y, w, h, r, fill, line, lw = 3) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = lw; g.stroke(); } };
export const shape = (g, pts, fill, line, lw = 3) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = lw; g.lineJoin = 'round'; g.stroke(); } };
export const disc = (g, x, y, r, fill, line, lw = 3) => { g.beginPath(); g.arc(x, y, r, 0, 7); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = lw; g.stroke(); } };

const PAINT = {
  side(g, W, H) { // from the back on the left to the nose on the right
    const X = u => u * W, Y = y => (1 - y) * H, L = pts => pts.map(([x, y]) => [X(x), Y(y)]);
    g.fillStyle = DARK; g.fillRect(0, 0, W, H);
    for (const [x, n] of [[.135, 2], [.80, 2]]) for (let i = 0; i < n; i++) { const c = X(x) + (i - .5) * 218; disc(g, c, Y(.10), 39, '#2a2d33', '#4a4f57', 6); disc(g, c, Y(.10), 13, '#4a4f57'); box(g, c - 30, Y(.27), 60, 30, 5, '#24272c', '#3a3e45'); } // wheels
    box(g, X(.33), Y(.165), X(.26), 44, 10, '#22252a', '#353941'); // fuel tank
    shape(g, [[0, 0], [W, 0], ...L([[1, .155], [.945, .165], [.905, .25], [.70, .30], [.655, .215], [.63, .19], [.29, .19], [.255, .30], [.02, .30], [0, .27]])], WHITE);
    shape(g, L([[0, .675], [.735, .675], [.80, .86], [.815, 1], [1, 1], [1, .22], [.955, .25], [.88, .33], [.80, .435], [.735, .487], [.66, .505], [0, .505]]), BLUE); // blue, with the red line under it
    shape(g, L([[.915, .43], [.955, .385], [1, .355], [1, .315], [.965, .335]]), '#f0f1ef'); shape(g, L([[.905, .325], [.965, .325], [1, .312], [1, .23], [.96, .258]]), NAVY);
    const red = L([[0, .492], [.66, .492], [.735, .472], [.80, .42], [.88, .315], [.955, .237], [1, .21]]); g.strokeStyle = RED; g.lineWidth = 11; g.lineJoin = 'round'; g.beginPath(); red.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.stroke();
    g.fillStyle = '#d3d5d3'; g.fillRect(0, Y(.86), X(.80), 2); g.fillStyle = '#8f939a33'; for (const u of [.02, .25, .47, .73]) g.fillRect(X(u), Y(.86), 2, H * .6); // panel joins
    const grille = (x, w, y0, y1) => { box(g, X(x), Y(y1), X(w), (y1 - y0) * H, 2, '#0b0c0e'); g.fillStyle = '#24272c'; for (let y = Y(y1) + 5; y < Y(y0) - 2; y += 6) g.fillRect(X(x) + 3, y, X(w) - 6, 1.6); };
    grille(.265, .022, .715, .82); for (const x of [.455, .492, .522]) grille(x, x < .46 ? .03 : .024, .705, .83); grille(.555, .10, .70, .835); for (let i = 0; i < 4; i++) grille(.075 + i * .0225, .0185, .33, .60);
    box(g, X(.793), Y(.835), 88, 186, 5, null, '#1626a0', 4); box(g, X(.800), Y(.80), 58, 60, 6, '#3c4148', '#1626a0', 4); // the crew's door
    shape(g, L([[.862, .86], [.918, .86], [.927, .735], [.862, .735]]), '#33383f', '#111522', 4); shape(g, L([[.868, .845], [.89, .845], [.88, .75], [.868, .75]]), '#59616b'); // the cab's side window
    for (const [x, y, w] of [[.80, .235, 56], [.806, .165, 40]]) { g.fillStyle = '#a9adb3'; g.fillRect(X(x), Y(y), w, 5); } box(g, X(.765), Y(.26), 22, 34, 2, '#f47a1f'); box(g, X(.765) + 12, Y(.26), 10, 34, 1, RED); box(g, X(.035), Y(.26), 14, 30, 2, '#f47a1f');
  },
  front(g, W, H) {
    const Y = y => (1 - y) * H, c = W / 2; g.fillStyle = BLUE; g.fillRect(0, 0, W, H); const d = g.createLinearGradient(0, 0, 0, H); d.addColorStop(0, '#0000'); d.addColorStop(.7, '#00000012'); g.fillStyle = d; g.fillRect(0, 0, W, H);
    const band = (a, b, col, up = .02) => shape(g, [[0, Y(a)], [c, Y(a + up)], [W, Y(a)], [W, Y(b)], [c, Y(b + up)], [0, Y(b)]], col); band(.355, .315, '#f0f1ef'); band(.315, .23, NAVY); band(.23, .205, RED, .012); band(.205, .15, WHITE, .008); g.fillStyle = DARK; g.fillRect(0, Y(.17), W, H);
    for (const s of [0, 1]) { g.save(); if (s) { g.translate(W, 0); g.scale(-1, 1); }
      shape(g, [[42, Y(.905)], [c - 14, Y(.905)], [c - 14, Y(.79)], [22, Y(.79)]], '#33383f', '#0f1430', 6); shape(g, [[70, Y(.80)], [116, Y(.895)], [168, Y(.895)], [122, Y(.80)]], '#525a64'); // windshields, with their wipers
      g.strokeStyle = '#0a0b0d'; g.lineWidth = 5; g.beginPath(); g.moveTo(c - 90, Y(.76)); g.lineTo(c - 190, Y(.845)); g.stroke(); g.lineWidth = 3; g.beginPath(); g.moveTo(c - 214, Y(.852)); g.lineTo(c - 140, Y(.79)); g.stroke();
      disc(g, 74, Y(.555), 10, '#1a2370', '#0f1650'); disc(g, 60, Y(.337), 15, '#d8dadb', '#5b6068', 5); g.restore(); }
    shape(g, [[c - 104, Y(.665)], [c + 104, Y(.665)], [c + 86, Y(.545)], [c, Y(.515)], [c - 86, Y(.545)]], '#5d6166', '#1626a0', 5); for (const s of [-1, 1]) { disc(g, c + s * 40, Y(.60), 29, '#c9ccce', '#3d4147', 5); disc(g, c + s * 40, Y(.60), 14, '#f2f3f3'); } // headlights behind their glass
    g.strokeStyle = '#1626a0'; g.lineWidth = 4; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(c + s * 26, Y(.75)); g.lineTo(c + s * 14, Y(.695)); g.lineTo(c + s * 48, Y(.695)); g.stroke(); }
  },
  roof(g, W, H) { g.fillStyle = '#76797d'; g.fillRect(0, 0, W, H); g.fillStyle = BLUE; g.beginPath(); g.moveTo(W * .80, H); g.lineTo(W * .815, H / 2); g.lineTo(W * .80, 0); g.lineTo(W, 0); g.lineTo(W, H); g.fill(); for (const side of [0, 1]) { g.fillStyle = WHITE; g.fillRect(0, side ? 0 : H - 14, W * .80, 14); } g.fillStyle = '#5c5f64'; for (let x = 12; x < W * .79; x += 74) g.fillRect(x, 16, 3, H - 32); },
  name(g, W, H, M) { if (!M) { g.fillStyle = BLUE; g.fillRect(0, 0, W, H); } disc(g, 62, H / 2, 54, M || '#fff'); g.save(); g.translate(62, H / 2 + 2); g.transform(1, -.10, -.08, 1, 0, 0); g.fillStyle = M || BLUE; g.font = '900 italic 47px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('MTA', 0, 0, 92); g.restore(); g.fillStyle = M || '#fff'; g.font = '700 66px Arial, Helvetica, sans-serif'; g.textBaseline = 'middle'; g.fillText('Metro-North Railroad', 134, H / 2 + 3, 552); },
  number(g, W, H, M) { if (!M) { g.fillStyle = BLUE; g.fillRect(0, 0, W, H); } g.fillStyle = M || '#fff'; g.font = '400 82px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('225', W / 2, H / 2 + 4); },
  flag(g, W, H) { for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#fff' : '#c8202f'; g.fillRect(0, i * H / 13, W, H / 13 + 1); } g.fillStyle = '#27306b'; g.fillRect(0, 0, W * .42, H * 7 / 13); g.fillStyle = '#fff'; for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) g.fillRect(5 + c * 10, 5 + r * 10, 3, 3); },
  dark(g, W, H) { g.fillStyle = '#1d1f23'; g.fillRect(0, 0, W, H); }, silver(g, W, H) { g.fillStyle = '#c3c6ca'; g.fillRect(0, 0, W, H); }, grey(g, W, H) { g.fillStyle = '#6c6f74'; g.fillRect(0, 0, W, H); },
};

const lampAt = (g, x, y, r, big) => { const d = g.createRadialGradient(x, y, 0, x, y, big); d.addColorStop(0, '#0f0'); d.addColorStop(r / big, '#0d0'); d.addColorStop(r / big + .02, '#050'); d.addColorStop(1, '#000'); g.fillStyle = d; g.beginPath(); g.arc(x, y, big, 0, 7); g.fill(); };
const LIGHTS = {
  name: (g, W, H) => PAINT.name(g, W, H, '#f00'), number: (g, W, H) => PAINT.number(g, W, H, '#f00'), flag(g, W, H) { g.fillStyle = '#f00'; g.fillRect(0, 0, W, H); },
  front(g, W, H) { const Y = y => (1 - y) * H; g.globalCompositeOperation = 'lighter'; for (const s of [-1, 1]) { lampAt(g, W / 2 + s * 40, Y(.60), 20, 74); lampAt(g, s < 0 ? 60 : W - 60, Y(.337), 11, 40); } },
};
function sheetOf(parts, scale, back) {
  const c = document.createElement('canvas'); c.width = c.height = SIZE * scale; const g = c.getContext('2d'); g.fillStyle = back; g.fillRect(0, 0, c.width, c.height); g.scale(scale, scale);
  for (const k in parts) { const [x, y, w, h] = PANEL[k]; g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); parts[k](g, w, h); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}
export const drawings = () => ({ art: sheetOf(PAINT, 1, '#55585d'), lights: sheetOf(LIGHTS, .5, '#000') });
export const face = (g, w, h) => { g.save(); g.beginPath(); [...SHELL, ...SHELL.slice(0, -1).reverse().map(([z, y]) => [-z, y])].forEach(([z, y]) => g.lineTo((.5 - z) * w, (1 - y) * h)); g.closePath(); g.clip(); g.scale(w / 560, h / 760); PAINT.front(g, 560, 760); g.restore(); }; // the locomotive's face, for its button
