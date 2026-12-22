// What Hudson talks about: he looks at the trains every second and picks the most useful thing to say next.
import { locate, visible } from './trains.js';
import { LINES } from './lines.js';
import { reading } from './alerts.js';

const EVERY = { count: 100, soon: 130, go: 70, away: 45, busy: 210, metro: 230, fact: 85, alert: 240, metroAlert: 420, season: 600 }; // seconds before the same subject comes back
const FACTS = Object.keys(LINES).filter(k => k.startsWith('fact-'));
const cut = s => { s = s.replace(/\s+/g, ' ').trim(); return s.length > 170 ? s.slice(0, 168).replace(/\s+\S*$/, '') + '…' : s; };
export const words = a => cut(a.title || a.text);

export function createHost(app, bot) { // see main.js for what it is given
  const turn = { alert: 0, metroAlert: 0 }, pick = (k, a) => reading(a[turn[k] % a.length]); // one alert at a time, each in its turn
  let on = false, queue = [], last = {}, held = false, ride = null, wide = false, live = null, quietAt = 0, fact = Math.floor(Math.random() * FACTS.length), ending = null;
  const { now } = app;

  const says = { // each gives [line, words to show after it] pairs, or nothing when there is nothing true to say
    count: () => [[`run-${app.running().length}`]],
    soon: () => [[`soon-${app.starting().length}`]],
    metro() { const n = Math.round(app.metro() / 10) * 10; return n && [[`mn-${n}`]]; },
    go(t) { const x = app.starting().find(x => x.dep[0] - t > 45); if (!x) return; const s = app.seq(x); return [[`go-${s[0]}-${s.at(-1)}`], [`in-${Math.round((x.dep[0] - t) / 60)}`]]; },
    away(t) { const tr = !wide && app.ride(); if (!tr) return; const l = locate(tr, t), d = tr.arr[l.next] - t; return !l.stopped && d > 50 && [[`min-${Math.round(d / 60)}`]]; },
    busy() { const n = {}; for (const x of app.running()) n[x.line] = (n[x.line] || 0) + 1; const [a, b] = Object.entries(n).sort((p, q) => q[1] - p[1]); return a && a[1] > 1 && a[1] > (b?.[1] || 0) && [[`busy-${a[0]}`]]; },
    alert() { const a = app.alerts(); return a && (a.length ? [['alert', pick('alert', a)]] : [['ok']]); },
    metroAlert() { const a = app.metroAlerts(); return a?.length && [['mnalert', pick('metroAlert', a)]]; },
    season() { const k = 'season-' + app.season(); return LINES[k] && [[k]]; },
    fact: () => [[FACTS[fact++ % FACTS.length]]],
  };
  const real = list => list && list.every(x => LINES[x[0]]) ? list : null; // a number too big for any line is left unsaid
  const length = list => list.reduce((s, [k, n]) => s + LINES[k][1] + (n ? n.length / 13 + 3 : 1), 0);

  function news(t) { // things that just happened come first
    const l = app.live(); if (live !== null && l !== live) { live = l; return [[l ? 'back' : 'est']]; } if (live === null && last.hi && t - last.hi > 5) { live = l; return [[l ? 'live' : 'est']]; }
    const tr = !wide && app.ride(), k = tr && `${tr.path}`, same = ride && tr && ride.k === k && Math.abs(ride.v - tr.v) < 300; if (same) ride.v = tr.v;
    if (tr && !same) { ride = { k, v: tr.v }; if (visible(tr, t) && tr.arr.at(-1) > t) { last.away = t - 20; return [[`ride-${app.seq(tr).at(-1)}`]]; } }
  }
  function next(t) {
    if (held) return;
    const list = real(news(t)); if (list) return list; let best = null, top = 1;
    for (const k in EVERY) { const due = (t - (last[k] ?? t)) / EVERY[k]; if (due > top) { const l = real(says[k](t)); if (l) { top = due; best = [k, l]; } } }
    if (best && length(best[1]) < app.room() - .5) { last[best[0]] = t; if (best[0] in turn) turn[best[0]]++; return best[1]; }
  }
  async function step() {
    if (!on || document.hidden || bot.busy()) return; const t = now();
    if (app.talking()) return void (quietAt = t); if (t - quietAt < (queue.length ? 0 : ending ? .2 : 3)) return;
    if (!queue.length) { if (ending) { const f = ending; ending = null; return f(); } queue = next(t) || []; if (!queue.length) return; }
    if (length([queue[0]]) > app.room()) return; // the station announcement comes first
    const [k, note] = queue.shift(); await bot.say(k, note); quietAt = now();
  }
  setInterval(step, 300);
  const hello = () => { const h = +new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: 'America/New_York' }).format(now() * 1000); return [`hi-${h < 5 || h >= 17 ? 'evening' : h < 12 ? 'morning' : 'afternoon'}`]; };

  const holiday = () => { const l = app.holiday() && real(says.season()); if (l) last.season = now(); return l || []; };

  const api = {
    on: () => on,
    start() { // keep talking for as long as the stream view is open
      if (on) return; const t = now(); on = true; ride = null; live = null; ending = null; held = false; quietAt = t - 2; bot.show(); queue = [hello()];
      last = { hi: t }; for (const [k, s] of Object.entries({ count: 14, go: 30, alert: 44, soon: 62, fact: 74, metro: 100, busy: 120, away: 40, metroAlert: 160, season: 90 })) last[k] = t + s - EVERY[k]; // the first time round
      queue.push(...holiday());
    },
    stop() { on = false; queue = []; ending = null; bot.hide(); },
    wide(v, silent) { wide = v; if (v) { ride = null; if (on && !silent && !queue.length) queue = [['wide']]; } },
    hold(v) { held = v; }, // during a game or breaking news he only says what he is told to
    tell(list, subject) { if (!on) return; queue = real(list) || []; if (subject) last[subject] = now(); },
    skip() { queue = []; bot.quiet(); quietAt = now() - 2.4; }, // the picture changed: drop what he was saying
    brief(done) { // one round of news, then he leaves
      const t = now(); if (on) return; on = true; held = false; live = app.live(); last = {}; ride = null; bot.show(); quietAt = t - 9; last = Object.fromEntries(Object.keys(EVERY).map(k => [k, t + 1e6]));
      const tr = app.ride(); ride = tr ? { k: tr.path, v: tr.v } : null; queue = [hello(), ...holiday(), ...['count', 'soon', 'go', 'busy', 'alert', 'metro', 'metroAlert'].flatMap(k => { const l = real(says[k](t)) || [], list = k === 'alert' ? app.alerts() : k === 'metroAlert' && app.metroAlerts(); return l[0]?.[1] && list ? list.slice(0, 3).map((a, i) => [i ? 'another' : l[0][0], reading(a)]) : l; }), ['bye']];
      ending = () => { api.stop(); done?.(); };
    },
  };
  return api;
}
