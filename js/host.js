// What Hudson talks about: he looks at the trains every second and picks the most useful thing to say next.
import { locate, visible } from './trains.js';
import { LINES } from './lines.js';
import { reading } from './alerts.js';
import { aside, details } from './why.js';
import { slot, factAt } from './facts.js';
import { HUBS } from './bus.js';
import { rideOf } from './waits.js';
import { duet } from './duo.js';
import { ME, place } from './cover.js';

const EVERY = { count: 100, soon: 130, go: 70, away: 45, busy: 210, metro: 230, mgo: 160, mbusy: 330, alert: 240, metroAlert: 420, sub: 260, subAlert: 440, rider: 170, season: 600, mono: 90, monoEst: 900, dis: 130, disEst: 1500, sky: 260, skyHigh: 200, bus: 280, cab: 260, rides: 200, hours: 420, santa: 540, vac: 800 }; // seconds before the same subject comes back
export const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); // Metro-North stations go by name
const cut = s => { s = s.replace(/\s+/g, ' ').trim(); return s.length > 170 ? s.slice(0, 168).replace(/\s+\S*$/, '') + '…' : s; };
export const words = a => cut(a.title || a.text);

export function createHost(app, bot) { // see main.js for what it is given
  const turn = { alert: 0, metroAlert: 0, subAlert: 0, rider: 0 }, heard = new Set(), at = (k, a) => a[turn[k] % a.length], pick = (k, a) => reading(at(k, a)), more = (a, s) => aside(details(a, app.stops?.(s)), LINES).map(k => [k]); // one alert at a time, each in its turn
  let on = false, queue = [], last = {}, held = false, ride = null, wide = false, live = null, quietAt = 0, ending = null, opening = null, fresh = false, novas = 0;
  const { now } = app;

  const last1 = x => app.name(app.seq(x).at(-1)), busiest = list => { const n = {}; for (const x of list) n[x.line] = (n[x.line] || 0) + 1; const [a, b] = Object.entries(n).sort((p, q) => q[1] - p[1]); return a && a[1] > 1 && a[1] > (b?.[1] || 0) && a[0]; };
  const says = { // each gives [line, words to show after it] pairs, or nothing when there is nothing true to say
    count: () => [[`run-${app.running().length}`]],
    soon: () => [[`soon-${app.starting().length}`]],
    metro() { const n = Math.round(app.metro().length / 10) * 10; return n && [[`mn-${n}`]]; },
    mgo(t) { const x = app.metroSoon()[0]; return x && [[`mgo-${slug(last1(x))}`], [`in-${Math.round((x.dep[0] - t) / 60)}`]]; },
    mbusy() { const k = busiest(app.metro()); return k && [[`mbusy-${k}`]]; },
    go(t) { const x = app.starting().find(x => x.dep[0] - t > 45); if (!x) return; const s = app.seq(x); return [[`go-${s[0]}-${s.at(-1)}`], [`in-${Math.round((x.dep[0] - t) / 60)}`]]; },
    away(t) { const tr = !wide && app.ride(); if (!tr) return; const l = locate(tr, t), d = tr.arr[l.next] - t; return !l.stopped && d > 50 && [[`min-${Math.round(d / 60)}`]]; },
    busy() { const k = busiest(app.running()); return k && [[`busy-${k}`]]; },
    alert() { const a = app.alerts(); return a && (a.length ? [['alert', pick('alert', a)], ...more(at('alert', a), 'PATH')] : [['ok']]); },
    metroAlert() { const a = app.metroAlerts(); return a?.length && [['mnalert', pick('metroAlert', a)], ...more(at('metroAlert', a), 'MN')]; },
    sub() { const n = Math.round(app.subs().length / 50) * 50; return n && [[`sub-${n}`]]; },
    subAlert() { const a = app.subAlerts(); return a?.length && [['salert', pick('subAlert', a)], ...more(at('subAlert', a), 'SUB')]; },
    rider() { const a = app.riders(); return a.length && a[turn.rider % a.length].say; }, // what riders are reporting
    mono() { const n = app.mono().length; return app.far() && (n || !app.monoOpen()) && [[n ? 'mono-now' : 'mono-shut']]; },
    monoEst() { return app.far() && [['mono-est']]; },
    dis() { return app.far() && app.disney().length > 9 && [['dis-now']]; },
    disEst() { return app.far() && app.disney().length && [['dis-est']]; },
    sky() { return app.far() && app.sky().length > 9 && [['sky-now']]; },
    skyHigh() { const tr = !wide && app.ride(); if (tr?.sys !== 'SKY') return; const l = locate(tr, now()); return !l.stopped && l.f > .25 && l.f < .7 && [['sky-high']]; },
    santa() { return app.santa?.(); },
    hours() { return app.far() && app.hours?.(); }, // when the parks open and shut
    rides() { return app.far() && !app.shut?.() && app.dig?.(null, true); }, // how crowded one of the parks is, and what is down there
    bus() { const n = Math.round(app.buses().length / 50) * 50; return n && [[`bus-${n}`]]; },
    cab() { const tr = !wide && app.ride(); return tr?.sys === 'TAXI' && [['cab-way']]; },
    vac: t => ME.sub && [['vb-card-' + place(t)]], // a postcard from Hudson
    season() { const k = 'season-' + app.season(); return LINES[k] && [[k]]; },
  };
  const real = list => list && list.every(x => LINES[x[0]]) ? list : null; // a number too big for any line is left unsaid
  const length = list => list.reduce((s, [k, n]) => s + LINES[k][1] + (n?.length ? n.length / 13 + 3 : 1), 0);

  const both = (list, o) => (app.mom?.() ? duet(list, { secs: k => LINES[k][1], now: now(), ...o }) : list), left = l => app.room() - .5 - length(l); // with what his mom says to him
  const OF = { PATH: ['count', 'soon', 'go', 'busy', 'alert'], MN: ['metro', 'mgo', 'mbusy', 'metroAlert'], SUB: ['sub', 'subAlert'], NJT: ['njt'], BUS: ['bus'], TAXI: ['cab'], WDW: ['mono', 'monoEst', 'dis', 'disEst', 'sky', 'skyHigh', 'rides'] }, off = k => { const o = app.far() ? 'WDW' : app.only?.(); if (o === 'WDW' && k === 'away') return false; return !!OF[o] && Object.keys(OF).some(s => s !== o && OF[s].includes(k)); }; // when the stream shows one railroad only
  function news(t) { // things that just happened come first
    const tr = !wide && app.ride(), l = tr?.sys || app.far() ? live : app.live(); if (live !== null && l !== live) { live = l; return [[l ? 'back' : 'est']]; } if (!tr?.sys && !app.far() && live === null && last.hi && t - last.hi > 5) { live = l; return [[l ? 'live' : 'est']]; }
    const k = tr && `${tr.path}`, same = ride && tr && ride.k === k && Math.abs(ride.v - tr.v) < 300; if (same) ride.v = tr.v;
    if (tr && !same) { ride = { k, v: tr.v }; if (visible(tr, t) && tr.arr.at(-1) > t) { last.away = t - 20; ride.called = null; if (!tr.sys) return [[`ride-${app.seq(tr).at(-1)}`]]; if (tr.sys === 'WDW') return tr.empty || (app.trouble?.() || {}).own === tr.no ? undefined : tr.fresh ? [[`mono-${tr.line.at(-1)}`], [`mbnew-${slug(tr.no)}`]] : app.nova?.(tr.no) ? [[`mono-${tr.line.at(-1)}`], [++novas % 2 ? 'nova-ride' : 'nova-ride2']] : app.wrap?.(tr.no) ? [[`mono-${tr.line.at(-1)}`], [`merry-${app.wrap(tr.no)}`]] : [[`mono-${tr.line.at(-1)}`]]; if (tr.sys === 'DIB') return [[`disto-${slug(last1(tr))}`]]; if (tr.sys === 'SKY') { const say = [[`skyto-${app.seq(tr).at(-1)}`]]; if (t - (last.skyest ?? -1e9) > 900) { last.skyest = t; say.push(['sky-est']); } return say; } if (tr.sys === 'TAXI') { const say = [[`cabto-${slug(last1(tr))}`]]; if (t - (last.cabest ?? -1e9) > 900) { last.cabest = t; say.push(['cab-est']); } return say; } if (tr.sys === 'BUS') { const say = [[`busride-${tr.line.slice(2)}`]]; if (tr.live) say.push([tr.late > 90 ? 'bus-late' : 'bus-time']); else if (t - (last.busest ?? -1e9) > 1200) { last.busest = t; say.push(['bus-est']); } return say; } if (tr.sys === 'SUB') return [[`sride-${tr.line.slice(2)}`]]; const nj = tr.sys === 'NJT', say = [[`${nj ? 'nj' : 'm'}ride-${slug(last1(tr))}`]]; if (nj && !tr.live && t - (last.njest ?? -1e9) > 1200) { last.njest = t; say.push(['nj-est']); } if ((nj || app.metroLive()) && tr.live) say.push([tr.late > 90 ? 'mlate' : 'mtime']); return say.filter(x => LINES[x[0]]); } }
    const r = app.riders().find(r => !heard.has(r.id)); if (r && t - (last.rider || 0) > 25) { heard.add(r.id); last.rider = t; return r.say; }
    const c = app.rideNews?.().find(c => t - c.t < 600 && !heard.has(c.ride + c.t)); if (c && t - (last.ridenews || 0) > 40) { heard.add(c.ride + c.t); app.rideTold?.add(c.ride + c.t); last.ridenews = t; const l = [['heard-park'], [`${c.open ? 'wdopen' : 'wdshut'}-${rideOf(c.ride)}`]]; if (real(l)) return l; } // with the AI radio on, it tells this
    if (tr?.sys === 'WDW') { const l = locate(tr, t), d = tr.arr[l.next] - t, q = tr.v + l.next; if (!l.stopped && ride.called !== q && d > 7 && d < 40) { ride.called = q; last.away = t; return [[`mono-${app.seq(tr)[l.next]}`]]; } }
    if (tr?.sys === 'BUS') { const l = locate(tr, t), d = tr.arr[l.next] - t, hub = HUBS.find(([r]) => r.test(app.name(app.seq(tr)[l.next])))?.[1]; if (hub && !l.stopped && ride.called !== l.next && d > 5 && d < 40) { ride.called = l.next; last.away = t; return [[`busnext-${hub}`]]; } } // only the big stops
    if (tr?.sys === 'TAXI') { const d = tr.arr[1] - t; if (ride.called !== 1 && d > 5 && d < 26) { ride.called = 1; last.away = t; return [['cab-end']]; } }
    if (tr?.sys === 'DIB') { const d = tr.arr[1] - t; if (ride.called !== 1 && d > 7 && d < 30) { ride.called = 1; last.away = t; return [[`disnext-${slug(last1(tr))}`]]; } }
    if (tr?.sys === 'SKY') { const l = locate(tr, t), d = tr.arr[l.next] - t; if (!l.stopped && ride.called !== l.next && d > 6 && d < 34) { ride.called = l.next; last.away = t; return [[`skynext-${app.seq(tr)[l.next]}`]]; } }
    if (tr?.sys === 'MN' || tr?.sys === 'NJT') { const l = locate(tr, t), d = tr.arr[l.next] - t; if (!l.stopped && ride.called !== l.next && d > 7 && d < 40) { ride.called = l.next; last.away = t; return [[`${tr.sys === 'NJT' ? 'nj' : 'm'}next-${slug(app.name(app.seq(tr)[l.next]))}`]]; } } // PATH's stops have announcements of their own
  }
  function next(t) {
    if (held) return;
    const list = real(news(t)); if (list) return list; let best = null, top = 1;
    for (const k in EVERY) { if (off(k)) continue; const due = (t - (last[k] ?? t)) / EVERY[k]; if (due > top) { const l = real(says[k](t)); if (l) { top = due; best = [k, l]; } } }
    if (best && best[0] in turn) while (best[1].length > 1 && length(best[1]) >= app.room() - .5) best[1].pop(); // the alert itself matters most
    if (best && length(best[1]) < app.room() - .5) { last[best[0]] = t; if (best[0] in turn) turn[best[0]]++; return best[1]; }
  }
  async function step() {
    if (!on || document.hidden || bot.busy() || app.radioing?.()) return; const t = now();
    if (app.talking()) return void (quietAt = t); if (t - quietAt < (queue.length ? 0 : ending ? .2 : 3)) return;
    if (!queue.length && opening) { const f = opening; opening = null; queue = held ? [] : both(real(f()) || [], { gap: 60 }); }
    if (fresh) { fresh = false; queue = both(queue, { gap: 60 }); }
    if (!queue.length) { if (ending) { const f = ending; ending = null; return f(); } queue = next(t) || []; if (!queue.length) return; queue = both(queue, { room: left(queue), some: true }); }
    if (length([queue[0]]) > app.room()) return; // the station announcement comes first
    const [k, note, bit] = queue.shift(); await bot.say(k, note, bit); quietAt = now();
  }
  setInterval(step, 300);
  const hello = () => { const h = +new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: 'America/New_York' }).format(now() * 1000); return [`hi-${h < 5 || h >= 17 ? 'evening' : h < 12 ? 'morning' : 'afternoon'}`]; };

  const holiday = () => { const l = app.holiday() && real(says.season()); if (l) last.season = now(); return l || []; };

  const api = {
    on: () => on,
    start() { // keep talking for as long as the stream view is open
      if (on) return; const t = now(); on = true; ride = null; live = null; ending = null; held = false; quietAt = t - 2; bot.show(); queue = [hello()]; fresh = true;
      last = { hi: t }; for (const [k, s] of Object.entries({ count: 14, go: 30, alert: 44, soon: 62, metro: 84, mgo: 104, busy: 122, mbusy: 142, sub: 52, subAlert: 185, bus: 112, mono: 12, monoEst: 26, dis: 60, disEst: 88, sky: 118, hours: app.shut?.() ? 16 : 150, skyHigh: 20, santa: 210, rider: 72, away: 40, metroAlert: 160, season: 90, vac: 340 })) last[k] = t + s - EVERY[k]; // the first time round
      queue.push(...holiday());
    },
    stop() { on = fresh = false; opening = null; queue = []; ending = null; bot.hide(); },
    wide(v, silent) { wide = v; if (v) { ride = null; if (on && !silent && !queue.length) queue = [['wide']]; } },
    hold(v) { held = v; }, pending: () => queue.length > 0, // during a game or breaking news he only says what he is told to
    greet(f) { opening = f; }, // something to add to the hello, decided when it is time to say it
    tell(list, subject) { if (!on) return; queue = both(real(list) || [], { gap: 90 }); if (subject) last[subject] = now(); },
    skip() { queue = []; bot.quiet(); quietAt = now() - 2.4; }, // the picture changed: drop what he was saying
    brief(done, park) { // one round of news, then he leaves. park: only about the rides there
      const t = now(); if (on) return; on = fresh = true; held = false; live = app.live(); last = {}; ride = null; bot.show(); quietAt = t - 9; last = Object.fromEntries(Object.keys(EVERY).map(k => [k, t + 1e6]));
      const tr = app.ride(); ride = tr ? { k: tr.path, v: tr.v } : null; if (app.far() && park) { queue = app.shut?.() ? [hello(), ...real(app.hours())] : [hello(), ...(real(app.dig(park)) || [['dig-none']]), ['crowd-est']]; ending = () => { api.stop(); done?.(); }; return; } if (app.far()) { const rides = app.shut?.() ? real(app.hours()) || [] : real(app.dig?.(null, true)) || [], bus = app.page() === 'DIB', any = app.disney().length, x = app.trouble?.(); queue = app.page() === 'SKY' ? [hello(), ['sky-hi'], [app.sky().length ? 'sky-now' : app.resting?.() ? 'sky-rest' : 'sky-shut'], ...(app.sky().length ? [['sky-est']] : []), ...rides, ['fun'], [factAt(slot(t), true)]] : bus ? [hello(), ['dis-hi'], [any ? 'dis-now' : 'dis-shut'], ...(any ? [['dis-est']] : []), ...rides, ['fun'], [factAt(slot(t), true)]] : [hello(), ['mono-hi'], ...says.mono(), ...(app.mono().length ? says.monoEst() : []), ...(x ? real(app.downSays(x)) || [] : app.mono().length ? [['mbsay-fine']] : []), ...rides]; ending = () => { api.stop(); done?.(); }; return; } queue = [hello(), ...holiday(), ...['count', 'soon', 'go', 'busy', 'alert', 'metro', 'metroAlert', 'sub', 'subAlert'].flatMap(k => { const l = real(says[k](t)) || [], list = k === 'alert' ? app.alerts() : k === 'metroAlert' ? app.metroAlerts() : k === 'subAlert' && app.subAlerts(); return l[0]?.[1] && list ? list.slice(0, k === 'alert' ? 3 : 1).flatMap((a, i) => [[i ? 'another' : l[0][0], reading(a)], ...more(a, k === 'alert' ? 'PATH' : k === 'subAlert' ? 'SUB' : 'MN').slice(0, i ? 1 : 2)]) : l; }), ...app.riders().slice(0, 2).flatMap(r => real(r.say) || []), ['fun'], [factAt(slot(t))], ['bye']];
      ending = () => { api.stop(); done?.(); };
    },
  };
  return api;
}
