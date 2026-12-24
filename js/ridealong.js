// Riding along on the parks' rides: which are running, the card that lists them, and the camera that goes with a train.
// Whether a ride is open comes from the waits that are posted. Where its trains are, and how the inside looks, is made up (see rideruns.js).
import { RUNS, BUSMAP, runOf, spot, leader, outNow, wayOf } from './rideruns.js';
import { STALE, rideOf } from './waits.js';
import { HILLS } from './parks.js';
import { florida } from './rides.js';

const near0 = a => Math.atan2(Math.sin(a), Math.cos(a));
export const slugOf = k => RUNS[k].slug, nameOf = k => RUNS[k].name;
// What is known about a ride now: { up: open?, wait: minutes or null, posted: said by the park itself? }
export function rideNow(k, waits, t, hours) {
  const o = RUNS[k], p = waits?.[o.park], fresh = p && t - p.at < STALE, r = fresh && p.rides.find(([n]) => runOf(rideOf(n)) === k); if (r) return { up: r[1] !== null, wait: r[1], posted: true };
  const h = hours?.[o.park], { hour } = florida(t), open = !!h && hour >= h[0] && hour < h[1]; return { up: open && (!fresh || p.rides.some(q => q[1] !== null)), wait: null, posted: false };
}
// app: the map and the page around it, see main.js
export function createRideAlong(app) {
  let on = null, park = 'M', turn = 0, memo = { t: -1e9, v: {} }; const { goal, view, PLACE } = app;
  const all = () => { const t = app.now(); if (Math.abs(t - memo.t) > 5 || memo.w !== app.waits()) memo = { t, w: app.waits(), v: Object.fromEntries(Object.keys(RUNS).map(k => [k, rideNow(k, app.waits(), t, app.hours(t))])) }; return memo.v; }, up = k => all()[k].up;
  const can = k => !BUSMAP(RUNS[k].park) || app.wide(), order = p => Object.keys(RUNS).filter(k => RUNS[k].park === p).sort((a, b) => up(b) - up(a) || !!RUNS[a].inside - !!RUNS[b].inside);
  const here = () => on && spot(on.k, on.i, app.now(), outNow(on.k, on.i, up(on.k)));
  const far = p => { const o = RUNS[on.k], tall = app.tall(), base = o.kind === 'sway' ? 62 : p.round ? p.len * 1.5 + 14 : o.inside ? Math.max(46, p.len * 1.5 + 26) : Math.max(52, p.len * 1.35 + 34); return base * (tall ? 1.4 : 1); };
  // Is there a hill between the camera and the train? How much of the way, from 0 to 1
  const hidden = (p, yaw, pitch, d) => { const H = HILLS[on.k]; if (!H) return 0; let n = 0; for (let i = 1; i <= 14; i++) { const f = i / 14 * d, x = p.x + Math.sin(yaw) * Math.sin(pitch) * f, y = p.y - Math.cos(yaw) * Math.sin(pitch) * f, h = p.h + 1.5 + Math.cos(pitch) * f; if (H.some(q => { const e = Math.hypot(q[0] - x, q[1] - y) / q[2]; return e < 1 && h < q[3] * (1 - e * .8); })) n++; } return n / 14; };
  const clear = (p, yaw) => { const d = view.dist; let best = [1e9, 0, 1.08]; for (const pitch of [1.08, .85, .62, .4]) for (const a of [0, .45, -.45, .9, -.9, 1.5, -1.5, 2.2, -2.2, 3.1]) { const cost = hidden(p, yaw + a, pitch, d) * 12 + Math.abs(a) * .5 + (1.08 - pitch) * 1.1 + Math.abs(near0(a - (on.turn || 0))) * .35; if (cost < best[0]) best = [cost, a, pitch]; } return best; };
  const behind = p => Math.atan2(-p.hx, p.hy);
  function start(k, i) { // look at a ride's train, and go where it goes
    if (!RUNS[k] || !can(k)) return false; on = { k, i: i ?? leader(k, app.now()), from: performance.now(), at: performance.now(), off: 0, v: 0, cue: 0 }; park = RUNS[k].park; const p = here(); if (!p) { on = null; return false; }
    Object.assign(goal, { x: PLACE.x + p.x, y: PLACE.y + p.y, h: p.h, dist: far(p) }); goal.pitch = RUNS[k].kind === 'drop' ? 1.3 : RUNS[k].inside ? .92 : 1.08; goal.yaw = RUNS[k].kind === 'drop' ? 0 : p.round ? .6 : behind(p) + .5; if (HILLS[k]) { const [, a, q] = clear(p, goal.yaw); on.turn = a; goal.yaw += a; goal.pitch = q; } on.yaw = goal.yaw; app.snap(); return true;
  }
  const api = {
    on: () => !!on, k: () => on?.k, up, all, start, can,
    async go(k, i) { // from a tap or the stream
      if (k === 'any') { const l = order(park).filter(up); k = l[turn++ % (l.length || 1)] || order(park)[0]; } if (!RUNS[k]) return false; if (!can(k) && !(await app.load())) return false; let ok = true; app.enter(() => { ok = start(k, i); }); return ok;
    },
    next(by = 1) { const l = order(on ? RUNS[on.k].park : park).filter(can), open = l.filter(up), q = open.length > 1 ? open : l; return q[(q.indexOf(on?.k) + by + q.length) % q.length]; },
    stop() { if (!on) return false; on = null; return true; },
    frame(ms, dt, calm) { // every frame, before the picture is drawn
      app.scene({ t: app.now(), up, ride: on?.k }); if (!on) return; const p = here(), o = RUNS[on.k]; if (!p) return; on.p = p; on.v += (p.v - on.v) * Math.min(1, dt * 3);
      const mine = near0(goal.yaw - on.yaw); if (Math.abs(mine) > 1e-4) { on.off = near0(on.off + mine); on.at = ms; } // turned by hand
      if (HILLS[on.k] && ms - (on.looked || 0) > 350) { on.looked = ms; const w = Math.max(.2, on.v * .7), [, a, q] = clear({ x: p.x + p.hx * w, y: p.y + p.hy * w, h: p.h }, behind(p) + .5 + on.off); on.turn = a; if (!on.tilted) goal.pitch = q; }
      const age = (ms - on.from) / 1000, sway = calm ? 0 : .45 * Math.sin(age / 9), want = o.kind === 'drop' ? .25 * Math.sin(age / 7) + on.off : p.round ? .6 + (calm ? 0 : age * .05) + on.off : behind(p) + .5 + (on.turn || 0) + sway + on.off; on.yaw += near0(want - on.yaw) * (calm || p.round ? 1 : 1 - Math.exp(-dt * (o.inside ? .7 : 1.1))); if (calm && !p.round) on.yaw = .5 + on.off; goal.yaw = on.yaw;
      Object.assign(goal, { x: PLACE.x + p.x, y: PLACE.y + p.y, h: p.h - view.dist * (app.streaming() ? .03 : 0) }); if (age > 1.2 || app.streaming()) { const f = 1 - Math.exp(-dt * 9), d = Math.hypot(goal.x - view.x, goal.y - view.y); if (d > 60) { view.x = goal.x; view.y = goal.y; view.h = goal.h; } else { view.x += (goal.x - view.x) * f; view.y += (goal.y - view.y) * f; view.h += (goal.h - view.h) * f; } }
      if (ms - (on.wrote || 0) > 250) { on.wrote = ms; for (const e of document.querySelectorAll('[data-mph]')) e.textContent = mph(); }
    },
    open: () => Object.keys(RUNS).filter(k => up(k) && can(k)),
    now: () => on && { k: on.k, park: RUNS[on.k].park, ...all()[on.k], name: nameOf(on.k), mph: mph(), inside: !!RUNS[on.k].inside, age: (performance.now() - on.from) / 1000, spot: on.p },
    park: p => { park = p; },
    card(t) { // the list, and what someone is riding
      const l = order(park), s = all(), word = k => { const x = s[k]; return x.up ? x.wait > 0 ? `<b class="${x.wait >= 60 ? 'long' : x.wait >= 30 ? 'mid' : 'short'}">${x.wait}<small> min</small></b>` : '<b class="short">Open</b>' : '<b class="off">Closed</b>'; }, n = Object.values(s).filter(x => x.up).length;
      return `<section class="card runs"><h2>Ride the rides</h2><p>${n ? `<b>${n}</b> of ${Object.keys(RUNS).length} rides are running on the map.` : 'The parks are closed, so every ride is standing still.'} Tap one to ride along.</p><div class="tabs2" role="group" aria-label="Park">${[['M', 'Magic Kingdom'], ['E', 'EPCOT'], ['H', 'Hollywood Studios'], ['A', 'Animal Kingdom']].map(([k, n]) => `<button data-runpark="${k}" data-k="rp${k}" aria-pressed="${park === k}">${n}</button>`).join('')}</div><ul class="rides">${l.map(k => `<li><button data-run="${k}" data-k="run${k}" aria-pressed="${on?.k === k}"><span>${RUNS[k].name}<small>${RUNS[k].inside ? 'Inside' : 'Outside'}</small></span>${word(k)}</button></li>`).join('')}</ul><p class="note">Rides move here while the park says they are open, and stand still when they are closed. The tracks outside are where the real ones are. How high they go, where each train is, and everything inside the buildings is made up.</p></section>`;
    },
    riding() {
      if (!on) return ''; const o = RUNS[on.k], x = all()[on.k], still = !x.up; return `<section class="card runs now"><p class="kind">${still ? 'Looking at' : 'Riding'}</p><h2>${o.name}</h2><dl class="facts"><div><dt>${still ? 'Now' : 'Speed'}</dt><dd>${still ? 'Closed, so it stands still' : `<span data-mph>${mph()}</span>`}</dd></div>${x.wait > 0 ? `<div><dt>Real wait</dt><dd>${x.wait} min</dd></div>` : ''}${o.kind === 'track' && !still ? `<div><dt>One lap</dt><dd>${Math.max(1, Math.round(wayOf(on.k).cycle / 60))} min here</dd></div>` : ''}</dl><div class="trio"><button class="act red" data-run="next" data-k="runnext">Next ride</button><button class="act" data-run="stop" data-k="runstop">Stop</button></div><p class="note">${o.inside ? 'This one is inside a building. The way through it is made up.' : o.hidden ? 'The track outside is where the real one is. Its height and speed, and the way inside its building, are made up.' : o.kind === 'track' ? 'The track is where the real one is. Its height and speed are made up.' : 'It stands where the real one does. How it moves is made up.'}</p></section>`;
    },
  };
  function mph() { return !on?.p ? '' : RUNS[on.k].kind === 'drop' ? 'Up and down' : RUNS[on.k].kind === 'sway' ? 'Swaying' : on.p.stands ? (RUNS[on.k].kind === 'track' ? 'At the station' : 'People getting on') : `${Math.max(1, Math.round(on.v * 2.237))} mph`; }
  return api;
}
