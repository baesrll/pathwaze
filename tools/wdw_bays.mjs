// Run after wdw_buses.py: node tools/wdw_bays.mjs [check]
// Gives every Disney bus route a bay at each end and a minute to leave, so that no two buses ever stand or drive in the same place.
// Every route repeats each 20 minutes, so one 20-minute round is all there is to check. Writes v (seconds into the round) and b (its two bays) to data/wdb.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { locate } from '../js/trains.js';
import { BAY, FIRST, aside } from '../js/disbus.js';

const FILE = new URL('../data/wdb.json', import.meta.url), net = JSON.parse(readFileSync(FILE)), N = net.patterns.length, ROUND = 1200, LONG = 14.4, WIDE = 3.1, LANE = 1.7, OVER = 3.4;
const shapes = net.shapes.map(d => { let x = 0, y = 0; const X = [], Y = [], S = [0]; for (let i = 0; i < d.length; i += 2) { x += d[i]; y += d[i + 1]; X.push(x / 10); Y.push(y / 10); const n = X.length - 1; if (n) S.push(S[n - 1] + Math.hypot(X[n] - X[n - 1], Y[n] - Y[n - 1])); } return { X, Y, S }; });
const point = (h, s, side) => { let a = 0, b = h.S.length - 1; while (b - a > 1) { const m = (a + b) >> 1; h.S[m] <= s ? a = m : b = m; } const f = (s - h.S[a]) / (h.S[b] - h.S[a] || 1), L = Math.hypot(h.X[b] - h.X[a], h.Y[b] - h.Y[a]) || 1, hx = (h.X[b] - h.X[a]) / L, hy = (h.Y[b] - h.Y[a]) / L, o = LANE + OVER * side; return [h.X[a] + (h.X[b] - h.X[a]) * f + hy * o, h.Y[a] + (h.Y[b] - h.Y[a]) * f - hx * o]; };
// where a route's bus is, second by second: [x, y, direction] from 90 seconds before it leaves until 40 after it arrives
export function drive(p, bays) {
  const h = shapes[p.s], end = h.S.at(-1), at = [FIRST + bays[0] * BAY, end - FIRST - bays[1] * BAY], tr = { arr: [0, p.t], dep: [0, p.t] }, out = [];
  for (let t = -89; t < p.t + 40; t++) { const s = at[0] + (at[1] - at[0]) * locate(tr, t).f, a = point(h, Math.max(0, s - 5.6), aside(s - 5.6, at)), b = point(h, Math.min(end, s + 5.6), aside(s + 5.6, at)), c = point(h, s, aside(s, at)); out.push([c[0], c[1], Math.atan2(b[1] - a[1], b[0] - a[0]), t]); }
  return out;
}
const hit = (p, q) => { const dx = q[0] - p[0], dy = q[1] - p[1]; if (dx * dx + dy * dy > 230) return false; for (const [u, v] of [[p, q], [q, p]]) for (const [k, H] of [[0, LONG], [Math.PI / 2, WIDE]]) { const w = u[2] + k, d = v[2] - w; if (Math.abs(dx * Math.cos(w) + dy * Math.sin(w)) > H / 2 + (Math.abs(Math.cos(d)) * LONG + Math.abs(Math.sin(d)) * WIDE) / 2) return false; } return true; };
// For every two routes: how many seconds they clash, for each difference in when they leave
export function clashes(runs) {
  const grid = new Map(), out = Array.from({ length: N }, () => new Map()); runs.forEach((r, i) => r.forEach(p => { const k = Math.floor(p[0] / 16) * 1e6 + Math.floor(p[1] / 16); grid.has(k) ? grid.get(k).push([i, p]) : grid.set(k, [[i, p]]); }));
  for (const [k, l] of grid) for (const o of [0, 1, 1e6 - 1, 1e6, 1e6 + 1]) { const m = grid.get(k + o); if (!m) continue; for (let a = 0; a < l.length; a++) for (let b = o ? 0 : a + 1; b < m.length; b++) { const [i, p] = l[a], [j, q] = m[b]; if (i === j || !hit(p, q)) continue; const d = ((p[3] - q[3]) % ROUND + ROUND) % ROUND; for (const [x, y, e] of [[i, j, d], [j, i, (ROUND - d) % ROUND]]) { let t = out[x].get(y); if (!t) out[x].set(y, t = new Uint16Array(ROUND)); t[e]++; } } }
  return out; // out[i].get(j)[d]: route j leaves d seconds after route i. Both are at p at the same moment when v_i + t_p = v_j + t_q
}
export const cost = (C, v, i, x) => { let c = 0; for (const [j, t] of C[i]) c += t[((v[j] - x) % ROUND + ROUND) % ROUND]; return c; };

if (process.argv[1] === new URL(import.meta.url).pathname) {
  // the ground under buildings, in squares of a metre, near the stops only
  const built = new Set(), near = (x, y) => net.stations.some(q => Math.hypot(q.x - x, q.y - y) < 400);
  for (const f of ['wdw-buildings', 'wdb-buildings']) for (const t of JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url)))) { let fx = 0, fy = 0, d = 0; t.n.forEach((c, i) => {
    let x = fx += t.first[i * 2], y = fy += t.first[i * 2 + 1]; const q = [[t.at[0] + x / 2, t.at[1] + y / 2]]; for (let k = 1; k < c; k++) { x += t.d[d++]; y += t.d[d++]; q.push([t.at[0] + x / 2, t.at[1] + y / 2]); } if (!near(...q[0])) return;
    const xs = q.map(v => v[0]), ys = q.map(v => v[1]); for (let X = Math.ceil(Math.min(...xs)); X <= Math.max(...xs); X++) for (let Y = Math.ceil(Math.min(...ys)); Y <= Math.max(...ys); Y++) { let on = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > Y) !== (q[j][1] > Y) && X < (q[j][0] - q[i][0]) * (Y - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) on = !on; if (on) built.add(X + ',' + Y); }
  }); }
  const covered = (p, e, n) => { const h = shapes[p.s], end = h.S.at(-1), at = e ? end - FIRST - n * BAY : FIRST + n * BAY; let c = 0; for (let s = at - 7; s <= at + 7; s++) for (const o of [.6, 1, 1.4]) c += built.has(point(h, Math.min(end, Math.max(0, s)), o).map(Math.round).join()); return c; };
  // in turn, the first few bays that no building stands on
  const seen = {}, bays = net.patterns.map(p => p.k.map((k, e) => { const id = k + '/' + e, n = seen[id] = (seen[id] ?? -1) + 1, all = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(b => [covered(p, e, b), b]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, k < 5 ? 6 : 4); return all[n % all.length][1]; }));
  console.log('metres of building over a bay:', net.patterns.reduce((c, p, i) => c + p.k.reduce((c, _, e) => c + covered(p, e, (process.argv[2] === 'check' ? p.b : bays[i])[e]), 0), 0));
  const runs = net.patterns.map((p, i) => drive(p, process.argv[2] === 'check' ? p.b : bays[i])), C = clashes(runs), v = process.argv[2] === 'check' ? net.patterns.map(p => p.v) : net.patterns.map((_, i) => (i * 461) % ROUND), total = () => v.reduce((c, x, i) => c + cost(C, v, i, x), 0) / 2;
  console.log('seconds of clashing in a round:', total());
  if (process.argv[2] !== 'check') {
    let seed = 7, best = total(), keep = v.slice(); const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let n = 0; n < 60000 && best; n++) {
      const bad = v.map((x, i) => cost(C, v, i, x) ? i : -1).filter(i => i >= 0); if (!bad.length) { best = 0; keep = v.slice(); break; }
      const i = bad[Math.floor(rnd() * bad.length)]; let low = 1e9, pick = []; for (let x = 0; x < ROUND; x += 2) { if (x === v[i]) continue; let c = 0; for (const o of [-3, 0, 3]) c += cost(C, v, i, x + o); if (c < low) { low = c; pick = [x]; } else if (c === low) pick.push(x); } // three seconds to spare on either side
      v[i] = pick[Math.floor(rnd() * pick.length)]; const T = total(); if (T < best) { best = T; keep = v.slice(); }
    }
    console.log('after arranging them:', best); net.patterns.forEach((p, i) => { p.v = keep[i]; p.b = bays[i]; }); writeFileSync(FILE, JSON.stringify(net));
  }
}
