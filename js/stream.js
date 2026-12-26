// The stream view: the map and one big card, made to be broadcast. It moves from train to train by itself.
// On a tall screen everything sits in the upper part, leaving the bottom for a chat.
import { ME } from './cover.js';
import { createBreaking } from './breaking.js';
import { locate, visible } from './trains.js';
import { words } from './host.js';
import { reading } from './alerts.js';
import { aside, details, rows } from './why.js';
import { LINES as SAID } from './lines.js';
import { slot, factAt, textOf } from './facts.js';
import { SIGHTS, clipOf } from './parks.js';
import { LEVELS, levelOf, ago } from './rides.js';
import { ACTIVE, onScene } from './active.js';
import { OVER, FINALE } from './fireworks.js';
import { PARKS as RIDES, CREDIT, STALE, rideOf, sorted } from './waits.js';

const HOLD = 45, LONGEST = 80, WIDE = 14; // seconds on a train, at most on a train, and on the whole map
const VISIT = 13, PLATFORM = 14, MOVE = 150; // seconds at a station, and down at its platforms
const PLAN = ['PATH', 'SUB', 'NJT', 'BUS', 'TAXI', 'MN', 'WDW', 'DIB', 'SKY', 'PATH', 'station', 'SUB', 'NJT', 'BUS', 'TAXI', 'MN', 'WDW', 'sight', 'along', 'PATH', 'wide']; // the tour: every railroad in its turn, with a look at a station and the whole map in between
const FLORIDA = ['WDW', 'along', 'DIB', 'SKY', 'sight', 'waits', 'along', 'WDW', 'SKY', 'along', 'DIB', 'sight', 'along', 'WDW', 'DIB', 'wide']; // the same when it stays at Disney: monorails, buses, the Skyliner, the big sights and the lines for the rides
const AT = { M: 'castle', E: 'sphere', H: 'tower', A: 'tree' }, SIGHT = 11, LINES1 = 12; // what to look at while Hudson checks a park's waits, seconds at a sight, and on each half of the waits
const FAR = ['NWK', 'HAR']; // too far west to be on screen during a game
const GUESSING = false; // the guessing game is switched off for now: true brings it back
const GAME = 300, FIRST_GAME = 140, NEWS = 14; // seconds between guessing games, before the first, and that an alert stays up
const URGENT = /delay|suspend|no (train )?service|not (running|operating)|single.?track|bypass|skipp|police|emergency|disabled|signal|switch problem|power|fire|injur|derail|crowd|out of service/i;
const ABOUT = { NWK_WTC: /NWK\W{0,5}WTC|WTC\W{0,5}NWK|newark\W{1,5}(to )?world trade/i, JSQ_33: /JSQ\W{0,5}33|33\w*\W{0,5}JSQ|journal sq\w*\W{1,5}(to )?33/i, HOB_33: /HOB\W{0,5}33|33\w*\W{0,5}HOB|hoboken\W{1,5}(to )?33/i, HOB_WTC: /HOB\W{0,5}WTC|WTC\W{0,5}HOB|hoboken\W{1,5}(to )?world trade/i };
const METRO = { MN_HUD: /hudson line\b/i, MN_HAR: /harlem line\b/i, MN_NH: /new haven line\b/i };
export const about = (a, metro) => { const s = `${a.title} ${a.text} ${a.lines || ''}`, hit = Object.entries(metro ? METRO : ABOUT).filter(([, r]) => r.test(s)); return hit.length === 1 ? hit[0][0] : null; }; // the one line an alert names
export const wholeLine = a => urgent(a) && !!about(a, true) && !/\d ?[ap]\.?m\.? train/i.test(`${a.title} ${a.text}`); // Metro-North posts every late train and all planned work: too much to interrupt for
export const lineClosed = a => /suspend|severe|no (scheduled )?service/i.test(a.kind || '') && !/planned/i.test(a.kind); // the subway posts every slow train too
const CALLED = { PATH: 'PATH', MN: 'Metro-North', SUB: 'Subway', NJT: 'NJ Transit', BUS: 'NJ Transit bus', WDW: 'Disney Monorail', DIB: 'Disney bus', SKY: 'Disney Skyliner', TAXI: 'NYC taxi' }, inFlorida = s => s === 'WDW' || s === 'DIB' || s === 'SKY';
export const urgent = a => URGENT.test(`${a.title} ${a.text}`);

// Two trains that reach their next stations close together, or nothing when no two do
export function race(running, t, seqOf) {
  const list = running.map(x => { const l = locate(x, t), stop = l.next + (l.stopped ? 1 : 0); return { x, stop, s: x.arr[stop] - t, seq: seqOf(x) }; }).filter(o => o.s > 32 && o.s < 165 && ![0, 1].some(k => FAR.includes(o.seq[o.stop - k]))); let best = null;
  for (const a of list) for (const b of list) {
    const gap = b.s - a.s; if (a.s > 100 || gap < 4 || gap > 60 || (a.seq.at(-1) === b.seq.at(-1) && a.seq[a.stop] === b.seq[b.stop])) continue;
    const score = Math.abs(gap - 14) + (a.x.line === b.x.line ? 15 : 0) + a.s / 5; if (!best || score < best.score) best = { score, two: [a, b] };
  }
  return best && (Math.random() < .5 ? best.two : best.two.reverse()); // so nobody can tell which letter wins
}

export function createStream(app) { // see main.js for what it is given
  const { esc, clock, now } = app, el = document.createElement('div'); el.id = 'air'; el.hidden = true;
  const icon = d => `<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  el.innerHTML = `<div class="air-flash"></div><i class="air-mark">A</i><i class="air-mark">B</i><div class="veil"></div><div class="air-top"><b class="air-brand">${app.logo}pathwaze</b><span class="air-tag"></span><time></time><span class="air-wx" hidden></span></div><section class="air-card" aria-live="off"></section>
    <p class="air-tap" hidden>Tap anywhere to turn the sound on</p>
    <div class="air-keys" role="group" aria-label="Stream controls"><button data-air="next">${icon('<path d="M4 4l8 6-8 6zM16 4v12"/>')}Next train</button><button data-air="auto"></button><button data-air="sound"></button><button data-air="bot"></button><button data-air="mom"></button><button data-air="host"></button>${GUESSING ? `<button data-air="game">${icon('<path d="M7.200 7.200a2.900 2.900 0 1 1 4.200 2.700c-1 .5-1.400 1-1.400 2.100M10 15.300v.1"/><circle cx="10" cy="10" r="8"/>')}<span>Guess game</span></button>` : ''}<button data-air="wear">${icon('<path d="M3 15h14M5 15c0-6 2-10 5-10s5 4 5 10M10 5V2.500"/>')}Outfit</button><button data-air="look">${icon('<rect x="4" y="2.5" width="12" height="12" rx="3"/><path d="M4 8.5h12M7 17.5l1.5-3M13 17.5l-1.5-3"/>')}Train type</button><button data-air="theme">${icon('<path d="M16.8 12A7.2 7.2 0 0 1 8 3.2a7.2 7.2 0 1 0 8.8 8.8z"/>')}Light or dark</button><button data-air="visit">${icon('<path d="M3 8.500 10 4l7 4.500zM4.500 9v6M8.200 9v6M11.800 9v6M15.500 9v6M3 16.500h14"/>')}Station</button><button data-air="boom">${icon('<path d="M10 7V2M10 18v-5M7 10H2M18 10h-5M7.900 7.900 4.500 4.500M15.500 15.500l-3.400-3.400M12.100 7.900l3.400-3.400M4.500 15.500l3.400-3.400"/>')}<span>Fireworks</span></button><button data-air="bloop">${icon('<path d="M3 8.500h14v8.500H3zM3 8.500l-.6-3 13.700-2.700.6 3zM6 5l2 2.700M10.500 4l2 2.800"/>')}Bloopers</button><button data-air="pals">${icon('<rect x="2.500" y="6" width="7" height="7" rx="2"/><circle cx="14" cy="9.500" r="3.700"/><path d="M4 16.500h4M12 16.500h4M14 5.800V3.500"/>')}Chat</button><button data-air="desk">${icon('<path d="M4 11V9a6 6 0 0 1 12 0v2M4 11h2.500v4H4zM13.500 11H16v4h-2.500zM16 15q0 2.500-4 2.500"/>')}Call dispatch</button><button data-air="along">${icon('<path d="M2 15.500c3 0 3-10 6-10s2 7 4.500 7S15 7 18 7M5 17v-4.500M10 17v-6M15 17v-6.500"/>')}<span>Rides</span></button><button data-air="folks">${icon('<path d="M3 4h10v7H8l-3 3v-3H3zM15 8h2v7h-1.500v2.500L13 15h-3"/>')}<span>Ask people</span></button><button data-air="parade">${icon('<path d="M3 15V9l8-3.500v13zM11 8.500h3a3 3 0 0 1 0 6h-3M5 15.500 6 18.500"/>')}<span>Parade</span></button><button data-air="dawn">${icon('<path d="M2.500 15h15M5.500 15a4.500 4.500 0 0 1 9 0M10 4v3M3.800 8l1.700 1.700M16.200 8l-1.700 1.700"/>')}<span>Tomorrow</span></button><button data-air="sky">${icon('<path d="M6 11.500a3.200 3.200 0 0 1-.300-6.400A4.600 4.600 0 0 1 14.300 5a3.300 3.300 0 0 1-.300 6.500zM7 14l-1 3M10.500 14l-1 3M14 14l-1 3"/>')}<span>Weather</span></button><button data-air="recap">${icon('<path d="M4 3.500h12v13H4zM7 7h6M7 10h6M7 13h3.500"/>')}<span>Recap</span></button><button data-air="race" hidden>${icon('<path d="M4 17.500V3M4 4h12l-2.500 3.500L16 11H4M8 4v7M12 4v7M4 7.500h9.500"/>')}<span>Race</span></button><button data-air="santa" hidden>${icon('<path d="M4 13h11c1.500 0 2.500-1.500 2.500-3M3 6v4.500a2.500 2.500 0 0 0 2.500 2.500M3 6h2.500l2 3H14l1.500-3M2 16.500h14.500l1.500-1.500M7 13v3.500M13 13v3.500"/>')}<span>Santa</span></button><button data-air="cam">${icon('<path d="M3 5.500h10v9H3zM13 9l4.500-2.500v7L13 11"/>')}Platform live</button><button data-air="fact">${icon('<path d="M7.500 14.500h5M8.500 17h3M6.900 12a5 5 0 1 1 6.200 0c-.5.500-.6 1.200-.6 2.500h-5c0-1.300-.1-2-.6-2.500z"/>')}Fun fact</button><button data-air="radio"></button><button data-air="only"></button><button data-air="exit">${icon('<path d="M4 4l12 12M16 4L4 16"/>')}Exit</button></div>`;
  document.body.append(el);
  const marks = [...el.querySelectorAll('.air-mark')], $ = s => el.querySelector(s), card = $('.air-card'), tag = $('.air-tag'), time = $('time');
  let on = false, auto = true, bot = true, since = 0, count = 0, seen = [], idle = 0, lock = null, cutting = 0, wide = false, first = true, show = null, lastGame = 0, known = {}, waitingNews = [], only = 'both', facts = 0, extra = 0, tour = [], dived = false, cam = false, been = {}, rode = new Set(), paused = false, sights = [], parks = [], scenes = new Map(), heard = new Map(), downs = new Set(); // cam: staying down on the platforms. been: when each line was last visited. rode: the monorails already ridden. paused: left in Florida, halfway through the tour
  try { const k = localStorage.getItem('pathwaze-air'); if (CALLED[k] && !inFlorida(k)) only = k; } catch {}
  try { bot = localStorage.getItem('pathwaze-bot') !== 'off'; } catch {}
  const host = () => { document.body.classList.toggle('hosted', bot && on); app.sound.host = bot && on; if (bot && on) app.host.start(); else app.host.stop(); app.layout(); };
  const put = (e, h) => { if (e._h !== h) { e._h = h; e.innerHTML = h; } };
  const codes = s => esc(s).replace(/\b[A-Z]{3}-[A-Z0-9]{2,3}\b/g, '<span class="nb">$&</span>'); // keep JSQ-33 in one piece
  const left = s => s < 0 ? 'Now' : s < 60 ? `${s}<small> sec</small>` : `${Math.floor(s / 60)}<small> min</small> ${String(s % 60).padStart(2, '0')}<small> sec</small>`;

  const outOf = s => s === 'PATH' ? app.running() : app.out[s]();
  const open = s => app.ready(s) && outOf(s).length > 0, stops = () => ['PATH', 'SUB', 'NJT', 'BUS', 'TAXI', 'MN', 'WDW'].filter(open); // the railroads the tour can go to right now
  function choose(s) { // on the line that has waited longest for a visit, a train that reaches a station soon but leaves Hudson time to speak before its announcement, and a bus with buildings around it
    const t = now(), was = app.tracked(), all = outOf(s), some = all.some(o => o.live); let list = all.filter(x => x.arr.at(-1) - t > 40 && x.id !== was?.id);
    if (s === 'WDW') { const fresh = list.filter(x => !rode.has(x.no)); if (fresh.length) list = fresh; else rode.clear(); }
    const score = x => { const l = locate(x, t), d = x.arr[l.next] - t; return (seen.includes(x.id) ? 100 : 0) + (x.line === was?.line ? 20 : 0) + (l.stopped ? 12 : d < 26 ? 15 : d > 75 ? 8 + Math.min(20, d / 20) : 0) + (s !== 'PATH' && !x.live && some ? 15 : 0) + (['SUB', 'BUS', 'TAXI'].includes(s) ? Math.random() * 8 : 0) + (s === 'BUS' && !app.streets(x) ? 40 : 0) + (s === 'TAXI' && t - x.v < 40 ? 15 : 0) + (s === 'SKY' ? (l.leg || l.stopped || l.f > .15 ? 60 : 0) + (d > 400 ? 30 : 0) + Math.random() * 8 : 0); }, waited = x => been[x.line] ?? -1;
    const x = list.sort((a, b) => waited(a) - waited(b) || score(a) - score(b))[0]; if (x) { been[x.line] = t; if (x.no && s === 'WDW') rode.add(x.no); } return x;
  }
  function cut(f) { // fade out, move the camera, fade in: no flying through buildings
    clearTimeout(cutting); app.host.skip(); el.classList.add('cut'); cutting = setTimeout(() => { if (!on) return; try { f(); } catch (e) { console.error(e); } app.settle(); /* whatever goes wrong, the picture comes back */ cutting = setTimeout(() => el.classList.remove('cut'), 260); }, 320); since = now();
  }
  const setWide = (v, silent) => { wide = v; app.host.wide(v, silent); document.body.classList.toggle('mapview', v); app.layout(); };
  const clear = () => { bnews.hide(); if (show?.kind === 'boom') app.fw.stop(); if (show?.kind === 'santa') app.santa.stop(); if (show?.kind === 'race') app.race.stop(); if (show?.kind === 'along') app.rides.stop(); if (show?.kind === 'parade') app.parade.stop(); if (show?.kind === 'folks') app.folks.stop(); app.bot.friend(false); if (show?.kind === 'bloop' && !show.over) app.bot.quiet(); dived = false; show = null; app.host.hold(false); app.bot.mood(false); el.classList.remove('alarm', 'won'); app.tint(); };
  function resume() { const t = app.tracked(); clear(); if (!auto && t && visible(t, now())) cut(() => { setWide(false); app.follow(t.id); }); else next(true); }

  /* Guess the train: two trains, two stations, who gets there first? Viewers answer in the chat. */
  const find = r => { const list = app.running().filter(x => x.path === r.path && !show.two.some(o => o !== r && o.id === x.id)), off = x => Math.abs(x.arr[r.stop] - r.at); return list.find(x => x.id === r.id) || list.filter(x => off(x) < 100).sort((a, b) => off(a) - off(b))[0]; }; // its id changes when the live times do
  function play() {
    const two = race(app.running(), now(), app.seq)?.map(o => ({ id: o.x.id, path: o.x.path, v: o.x.v, line: o.x.line, to: app.dest(o.x), stop: o.stop, name: app.name(app.seq(o.x)[o.stop]), at: o.x.arr[o.stop] })); if (!two) return false; clear(); lastGame = now(); show = { kind: 'game', two, from: now() }; cut(() => { setWide(true, true); app.overview(); });
    app.host.hold(true); app.sound.sting('game'); app.host.tell([['guess-ask']]); return true;
  }
  function game(t) {
    const g = show; if (g.done) { if (t - g.done > 9 && !app.busy()) resume(); return; }
    for (const r of g.two) { const x = find(r); if (x) { r.id = x.id; r.v = x.v; r.at = x.arr[r.stop]; r.gone = 0; } else r.gone = (r.gone || 0) + 1; }
    const [a, b] = g.two, soonest = Math.min(a.at, b.at);
    if (soonest > t && (g.two.some(r => r.gone > 14 && r.at - t > 20) || t - g.from > 180)) { app.host.tell([['guess-off']]); g.done = t; g.won = 'off'; return; } // the live times changed too much
    if (!g.last && soonest - t < 13) { g.last = true; if (soonest - t > 4) app.host.tell([['guess-last']]); }
    if (t < soonest) return; g.done = t; g.won = Math.abs(a.at - b.at) < 2 ? 'tie' : a.at < b.at ? 'A' : 'B'; g.gap = Math.round(Math.abs(a.at - b.at));
    app.host.skip(); app.sound.sting('win'); app.host.tell([['guess-' + g.won]]); app.bot.cheer(); el.classList.add('won');
  }

  /* Breaking news: a new alert takes over the screen and the map goes to the line it is about. */
  function watch() {
    for (const [s, list] of [['PATH', app.alerts()], ['MN', app.metroAlerts()], ['SUB', app.subAlerts()]]) if (list) {
      const id = a => `${a.title}|${a.text}`, old = known[s]; known[s] = new Set([...(old || []), ...list.map(id)]);
      if (old) waitingNews.push(...list.filter(a => !old.has(id(a)) && (only === 'both' || only === s) && (s === 'PATH' || (s === 'MN' ? wholeLine(a) : lineClosed(a)))).slice(0, 2).map(a => ({ a, s })));
    }
    if (waitingNews.length && !['news', 'recap'].includes(show?.kind)) { news(waitingNews.shift()); return true; }
  }
  function news({ a, s }) {
    clear(); const line = s === 'SUB' ? (a.lines.length === 1 ? a.lines[0] : null) : about(a, s === 'MN'), hot = s !== 'PATH' || urgent(a), said = [[hot ? { MN: 'break-mn', SUB: 'break-sub', PATH: 'break-path' }[s] : 'alert-new']]; if (line && SAID['hit-' + line]) said.push(['hit-' + line]); said.at(-1).push(reading(a)); const d = details(a, app.stops(s)); said.push(...aside(d, SAID, 2).map(k => [k]));
    app.radio.skip(`${a.title} ${a.text}`); show = { kind: 'news', a, s, line, hot, from: now(), info: rows(d, a.at, now()) }; cut(() => { setWide(true, true); app.spot(s, line); });
    app.host.hold(true); app.sound.sting('news'); app.host.tell(said, { PATH: 'alert', MN: 'metroAlert', SUB: 'subAlert' }[s]); if (hot) { app.bot.mood(true); el.classList.add('alarm'); app.tint('#d92a20'); }
  }
  /* Police or fire active: Hudson goes there, once the radio has reported it, and again every few minutes while it lasts. */
  const AGAIN = 480, SCENE = 17;
  function called() {
    const t = now(), l = app.active().filter(x => only === 'both' || x.sys === only); for (const x of l) if (!heard.has(x.id)) heard.set(x.id, t);
    return l.find(x => t - (scenes.get(x.id) ?? -1e9) > AGAIN && (!app.radio.on() || app.radio.told(x.id) || t - heard.get(x.id) > 75));
  }
  function scene1(x) {
    const again = scenes.has(x.id); scenes.set(x.id, now()); clear(); show = { kind: 'active', x, from: now() }; cut(() => { setWide(!x.stop, true); app.arrive(x.id); app.layout(); }); app.host.hold(true); app.sound.sting('news'); app.host.tell(onScene(x, again)); app.bot.mood(true); el.classList.add('alarm'); app.tint('#d92a20');
  }
  /* A pretend monorail breakdown: Hudson goes to the one that stopped, then to the one that takes over, and back when it moves again */
  const low = s => s.toLowerCase(), STEPS = [['stop', x => x.t1 + 2, 'own'], ['tow', x => x.tow.ts, 'tow', () => 'mbsay-tractor'], ['sent', x => x.send, 'spare', x => 'mbsend-' + low(x.spare)], ['hook', x => x.tow.late ? Infinity : x.tow.hook + 3, 'own', () => 'mbsay-hook'], ['in', x => x.inArr + 2, 'spare', x => 'mbin-' + low(x.spare)], ['limp', x => x.tow.late ? x.t2 + 5 : Infinity, 'own', () => 'mbsay-limp'], ['shop', x => x.bDep, 'own', () => 'mbsay-pull'], ['look', x => x.shop.look, 'barn'], ['call', x => x.shop.call, 'barn'], ['go', x => x.shop.ret ? x.shop.ret.send + 6 : Infinity, 'own'], ['again', x => x.shop.ret ? x.shop.ret.inArr + 2 : Infinity, 'own']], stepsOf = x => STEPS.slice().sort((a, b) => a[1](x) - b[1](x));
  const OFTEN = { WDW: 1500, both: 2700 }; let plan = null; // plan: the breakdown the show asked for itself. How often it does, in seconds
  const staying = () => !!plan && now() < Math.max(plan.inArr, plan.tow.late ? 0 : plan.tow.hook) + 45; // wait in Florida until the other one has taken over, and the tractor has the broken one
  function trick(tr) { // riding a monorail, and it is time for one to break down
    if (!auto || !OFTEN[only] || tr?.sys !== 'WDW' || tr.empty || plan && now() - plan.t1 < OFTEN[only] || app.trouble() || !app.mayDown()) return false; const x = app.askDown(); if (!x) return false; plan = x; if (x.own !== tr.no) cut(() => { setWide(false); app.follow(x.id); }); return true;
  }
  function wrong() {
    const here = only === 'WDW' || only === 'both' && app.far(), x = app.ready('WDW') && (here || only === 'both') && app.story(), t = now(); if (!x) return null;
    const all = stepsOf(x), i = all.findLastIndex(s => t >= s[1](x)), k = i < 0 ? null : all[i]; if (!k || downs.has(x.key + k[0])) return null; const met = STEPS.some(s => downs.has(x.key + s[0])), old = t - k[1](x) > 100; if (!here) return met && k[0] === 'call' && !old ? { x, k, met, i, far: true } : null; // back in New York, only the call from the shop
    if (k[2] !== 'barn' && !app.downTrain(x, met ? k[2] : 'own') || (met || t > x.bDep) && old) return null; return { x, k, met: met || t > x.bDep, i };
  }
  const bnews = createBreaking(el), afterThat = (mine, f, from = now()) => setTimeout(() => show === mine && (now() - from > 1.6 && quiet() || now() - from > 13 ? f() : afterThat(mine, f, from)), 250); // f once he has finished
  function breakdown({ x, k, met, i, far }) {
    stepsOf(x).slice(0, i + 1).forEach(s => downs.add(x.key + s[0])); const who = far ? 'air' : met ? k[2] : 'own', said = met ? [...(k[0] === 'tow' || k[0] === 'in' ? [['bn-update']] : []), ...(k[3] ? [[k[3](x)]] : []), ...(!far && (k[0] === 'again' || k[0] === 'call' && x.shop.fate === 'night') ? [['bn-over']] : [])] : [['bn-know'], ...app.downSays(x, now()), ['bn-safe'], ['bn-close']]; clear(); show = { kind: 'down', x, who, from: now() }; if (!far) cut(() => { setWide(false); who === 'tow' ? app.toTow() : who === 'barn' ? app.sight('barn') : app.follow(app.downTrain(x, who)); app.layout(); }); app.host.hold(true); if (!met || k[0] === 'call') app.sound.sting('news'); app.sound.tuneIn('sd-call'); const mine = show, c = bot && app.downCall(x, met ? k[0] : 'stop'), tell = () => { if (show !== mine) return; if (k[0] === 'again' || k[0] === 'call' && x.shop.fate !== 'night') app.bot.cheer(); if (said.length) app.host.tell(said); }; bnews.show(app.newsOf(x, now()), !met); if (!met) { app.host.tell([['bn-open']]); afterThat(mine, () => (c ? app.radio.call(c).then(tell) : tell())); } else if (c) setTimeout(() => show === mine && app.radio.call(c).then(tell), 900); else tell(); /* the radio first, then Hudson */ if (!met) { app.bot.mood(true); el.classList.add('alarm'); app.tint('#a34700'); }
  }
  /* Hudson calls a dispatcher: the one for the train on screen, now and then the shop, and now and then all of them at once */
  const DESK = 600, WHO = { ALL: 'Radio check with everyone', SHOP: 'Calling the monorail shop', PATH: 'Calling PATH control', SUB: 'Calling subway control', NJT: 'Calling NJ Transit control', BUS: 'Calling bus control', MN: 'Calling Metro-North control', WDW: 'Calling the monorail dispatcher', DIB: 'Calling Disney bus control' }; let called1 = 0, rang = 0;
  function desk(k) {
    const far = only === 'WDW' || app.far(), s = app.tracked()?.sys || 'PATH'; k ||= ++rang % 5 === 0 ? 'ALL' : far && rang % 5 === 3 ? 'SHOP' : far ? (s === 'DIB' ? 'DIB' : 'WDW') : WHO[s] ? s : WHO[only] ? only : 'PATH'; if (WHO[k] && !['ALL', 'SHOP'].includes(k) && !app.ready(k)) return false;
    clear(); called1 = now(); app.host.skip(); app.host.hold(true); const mine = show = { kind: 'desk', k, from: now() }; app.bot.show(); setTimeout(() => show === mine && app.radio.hail(k).finally(() => (mine.over = now())), 500); return true;
  }
  /* Now and then he slouches, and the dispatcher and his mom help him stand up tall */
  const BENDS = 780; let bent1 = 0;
  function bend() {
    if (ME.sub) return false; const far = only === 'WDW' || app.far(), s = app.tracked()?.sys || 'PATH', k = far ? (s === 'DIB' ? 'DIB' : Math.random() < .3 ? 'SHOP' : 'WDW') : WHO[s] ? s : WHO[only] ? only : 'PATH'; if (k !== 'SHOP' && !app.ready(k)) return false;
    clear(); bent1 = now(); app.host.skip(); app.host.hold(true); const mine = show = { kind: 'bend', k, from: now() }; app.bot.show(); setTimeout(() => show === mine && app.radio.posture(k).finally(() => (mine.over = now())), 400); return true;
  }
  /* A small monorail delay: Hudson goes to the train that waits, once. Now and then he asks for one himself */
  const SLOWLY = 1300; let slowed = 0; const waitedFor = new Set();
  function hold(h) { waitedFor.add(h.key); slowed = now(); clear(); const mine = show = { kind: 'late', h, from: now() }; cut(() => { setWide(false); app.follow(h.id); app.layout(); }); app.host.skip(); app.host.hold(true); app.sound.tuneIn('dc-hold'); const c = bot && app.downNow().find(c => c.id === `hold${h.key}wait`), tell = () => show === mine && app.host.tell(app.delaySays(h)); if (c) setTimeout(() => show === mine && app.radio.call(c).then(tell), 900); else tell(); return true; }
  /* The sheriff's calls around Disney: a new one as soon as it is on the list, and all of them now and then */
  const COPS = 1500; let copped = 0, copSeen = null;
  function cops(c) { const came = !app.far(); clear(); copped = now(); cam = false; const mine = show = { kind: 'cops', id: c?.id, from: now() }; app.host.skip(); app.host.hold(true); if (came) app.host.tell([['tour-WDW']]); cut(() => { if (show !== mine) return; setWide(false); app.follow(null); app.cops.go(c || app.cops.list()[0]); app.layout(); }); app.host.tell(c ? [['cop-new'], ...app.cops.one(c), ['cop-note']] : app.cops.words()); return true; }
  function copNews() { const l = app.cops.open(), t = now(), was = copSeen; if (!app.cops.list().length && !was) return null; copSeen = new Set(app.cops.list().map(c => c.id)); return was && l.find(c => !was.has(c.id) && t - c.t < 3600); }
  function closed() { // every park is shut: the castle at night, and when they open
    clear(); show = { kind: 'hours', from: now() }; cut(() => { setWide(false); app.sight('castle'); app.layout(); }); app.host.hold(true); app.host.tell(app.hours()); return true;
  }
  /* Fireworks: Disney's shows when they start and again for the big finish, and after dark now and then one of Hudson's own */
  const BOOM = 1500, sky1 = () => (over1 = over1 === 'M' ? 'E' : 'M'); let boomed = 0, over1 = 'E', wanted = 0; const ask = () => { cam = false; const r = app.fw.real(now())[0]; fireworks(r?.park || sky1(), !r); }; const shown = new Set(); // BOOM: seconds between his own shows. wanted: someone asked before Disney had loaded
  function fireworks(park, own) {
    const came = !app.far(); clear(); boomed = now(); show = { kind: 'boom', park, own, from: now(), cue: 0 }; cut(() => { setWide(false); app.fw.start(park); app.layout(); }); app.host.hold(true); app.host.tell([...(came ? [['tour-WDW']] : []), [`fw-${own ? 'own' : 'now'}-${park}`], ['fw-tip-' + park]]); if (came) app.bot.cheer(); return true;
  }
  function lit(here, age) { // is it time for some?
    if (!auto || !app.ready('WDW') || only !== 'WDW' && only !== 'both') return false; const t = now();
    for (const s of app.fw.real(t)) { const left = s.t0 + s.secs - t, k = s.key + (left < 65 ? 'end' : ''); if (!shown.has(k) && left > 30) { shown.add(k); return fireworks(s.park, false); } }
    return here && age > 9 && t - boomed > BOOM && app.far() && app.fw.dark(t) && !app.fw.soon(t) && !staying() && fireworks(sky1(), true);
  }
  /* A blooper: over whatever is on screen, every 25 minutes, and only while he is on */
  const GAFFES = 1500; let gaffed = 0;
  function bloop() { clear(); gaffed = now(); app.host.skip(); app.host.hold(true); const id = app.bloop(), mine = show = { kind: 'bloop', id, n: app.takes(), from: now(), over: 0 }; app.bot.sketch(id, mine.n).then(async ok => { if (ok && show === mine) await app.radio.nudge(boss()); mine.over = now(); }); }
  const boss = () => { const s = app.tracked()?.sys || 'PATH'; return app.far() || only === 'WDW' ? 'WDW' : WHO[s] ? s : 'PATH'; }; // the dispatcher who calls him back to work
  /* The monorail race: time to type a color in the chat, one lap, and a winner */
  const RACES = 1700; let raced = 0;
  function race() {
    if (!app.race.may()) return false; const came = !app.far(); clear(); raced = now(); cam = false; show = { kind: 'race', from: now() }; const mine = show; cut(() => { if (show !== mine) return; setWide(false); app.race.go(); app.layout(); app.host.tell([...(came ? [['tour-WDW']] : []), ...app.race.hello(), ['race-pick']]); }); app.host.hold(true); return true;
  }
  /* The parades: Disney's when they start, and now and then one of our own. Hudson and his mom watch together */
  const MARCHES = 2300; let marched = 0;
  function parade(own) {
    const real = !own && app.parade.real(), came = !app.far(); clear(); marched = now(); cam = false; const mine = show = { kind: 'parade', from: now() }; app.host.hold(true); if (came) app.host.tell([['tour-WDW']]); cut(() => { if (show !== mine) return; setWide(false); app.parade.go(real ? 'real' : app.parade.pick(app.fw.dark(now()))); app.layout(); }); return true;
  }
  function marches(here, age) { // is it time for one?
    if (!auto || !app.ready('WDW') || only !== 'WDW' && only !== 'both') return false; const t = now(), r = app.parade.real(); if (r && !shown.has(r.key) && t - r.t0 < 240 && t - r.t0 > 60) { shown.add(r.key); return parade(); }
    return here && age > 9 && t - marched > MARCHES && app.far() && !r && !app.fw.soon(t) && !app.fw.real(t).length && !staying() && parade(true);
  }
  /* Hudson and his mom, over whatever is on screen, and out in the parks asking people how they are doing */
  const PALS = 1000, FOLKS = 1500; let palled = 0, asked = 0;
  function pals(called) { clear(); palled = now(); app.host.skip(); app.host.hold(true); const b = app.pals(called); show = { kind: 'pals', call: b.kind !== 'chat', away: b.kind === 'phone', from: now() }; app.bot.show(); app.bot.friend(true); app.host.tell(b.list); }
  function folks() { if (!app.folks.may()) return false; const came = !app.far(); clear(); asked = now(); cam = false; const mine = show = { kind: 'folks', from: now() }; app.host.hold(true); cut(() => { if (show !== mine) return; setWide(false); app.folks.go().then(k => { mine.k = k; }); app.layout(); app.bot.friend(true); app.host.tell([...(came ? [['tour-WDW']] : []), ...app.folks.words()]); }); return true; }
  /* The monorails going to bed and getting up, and Hudson's guess for the morning */
  let wantDis = null; const beds = new Set();
  function dawn(kind) { // kind: guess, close, last or out
    const came = !app.far(), t = now(), it = kind === 'close' ? app.dawn.homing().find(m => t >= m.from && t < m.at - 40 && app.dawn.train(m.no)) : kind === 'out' ? app.dawn.leaving().map(m => ({ ...m, id: app.dawn.train(m.no) })).filter(m => m.id && t >= m.at)[0] : null, id = it && app.dawn.train(it.no); if ((kind === 'close' || kind === 'out') && !id) return false;
    clear(); cam = false; show = { kind: 'dawn', how: kind, from: t, no: it?.no }; cut(() => { setWide(false); id ? app.follow(id) : app.sight('barn'); app.layout(); }); app.host.hold(true); app.host.tell([...(came ? [['tour-WDW']] : []), ...{ guess: () => app.dawn.words(), close: () => [['shop-close'], ['shop-ride'], ...app.dawn.words()], last: () => [['shop-last'], ['mom-shop']], out: () => [['shop-out'], ['shop-up']] }[kind]()]); return true;
  }
  function bedtime() { // is it time for one of those? Each once a night
    if (!auto || !app.ready('WDW') || only !== 'WDW' && !(only === 'both' && app.far())) return false; const t = now(), l = app.dawn.homing(), a = l[0] && Math.min(...l.map(m => m.from)), z = l[0] && Math.max(...l.map(m => m.at)), day = Math.round(a), up = app.dawn.leaving()[0];
    if (t > a + 20 && t < z - 120 && !beds.has(day)) { if (dawn('close')) { beds.add(day); return true; } } if (t > z && t < z + 240 && !beds.has(-day)) { beds.add(-day); return dawn('last'); } if (up && t > up.at + 15 && t < up.at + 900 && !beds.has('u' + day)) { if (dawn('out')) { beds.add('u' + day); return true; } } return false;
  }
  /* Santa's sleigh, on the three days he is out: along with him for a while, every ten minutes or so */
  const SLEIGH = 600, RIDE = 42, LAP = 38; let sleighed = 0, wantRace = 0;
  function sleigh(byHand) {
    const q = app.santa.at(); if (!q) return false; if (!q.place) { if (byHand) { $('[data-air=santa] span').textContent = `Back in ${Math.ceil(q.left)} s`; setTimeout(() => ($('[data-air=santa] span').textContent = 'Santa'), 3000); } return false; }
    const fl = q.place === 'FL'; if (!byHand && (q.left < 50 || (fl ? only !== 'WDW' && only !== 'both' : only === 'WDW') || fl && !app.ready('WDW'))) return false; if (fl && !app.ready('WDW')) { app.loadMonorail(); $('[data-air=santa] span').textContent = 'Loading Disney'; setTimeout(() => ($('[data-air=santa] span').textContent = 'Santa'), 4000); return false; }
    clear(); sleighed = now(); cam = false; show = { kind: 'santa', from: now(), cue: 0, place: q.place }; cut(() => { setWide(false); app.santa.go(); app.layout(); }); app.host.hold(true); app.host.tell([...app.santa.hello(), ['sn-ho'], [app.santa.line(0)]]); return true;
  }
  /* A look around a station: the street first, then down to the platforms. */
  function visit() {
    if (!tour.length) tour = app.stations().map(k => [Math.random(), k]).sort((a, b) => a[0] - b[0]).map(x => x[1]); const k = tour.shift(); if (!k) return false;
    const back = app.far(); clear(); show = { kind: 'station', k, from: now() }; cut(() => { setWide(false); app.visit(k); app.layout(); }); app.host.hold(true); app.host.tell([...(back ? [['tour-NY']] : []), ['at-' + k]]); return true;
  }
  /* At Disney: a slow turn around something everyone knows, and how long the lines are. */
  const sightsNow = () => Object.keys(SIGHTS).filter(k => !SIGHTS[k].bus || app.ready('DIB'));
  function sight() {
    if (!app.ready('WDW')) return false; if (!sights.length) sights = sightsNow().map(k => [Math.random(), k]).sort((a, b) => a[0] - b[0]).map(x => x[1]); const k = sights.shift(), came = !app.far();
    clear(); show = { kind: 'sight', k, from: now() }; cut(() => { setWide(false); app.sight(k); app.layout(); }); app.host.hold(true); app.host.tell([...(came ? [['tour-WDW']] : []), [clipOf(k)]]); if (came) app.bot.cheer(); return true;
  }
  /* Along on one of the parks' rides for a lap or so */
  let queue1 = []; function along() {
    if (!app.ready('WDW')) return false; const can = app.rides.open(); if (!can.length) return false; queue1 = queue1.filter(k => can.includes(k)); if (!queue1.length) queue1 = can.map(k => [Math.random(), k]).sort((a, b) => a[0] - b[0]).map(x => x[1]); const k = queue1.shift(), came = !app.far();
    clear(); cam = false; show = { kind: 'along', k, from: now(), cue: 0 }; cut(() => { setWide(false); app.rides.go(k); app.layout(); }); app.host.hold(true); app.host.tell([...(came ? [['tour-WDW']] : []), ['lap-' + k]]); if (came) app.bot.cheer(); return true;
  }
  const rideCard = (d, s, k, t) => { // everything about the ride he is talking about
    const x = d.down.find(o => o.s === s) || d.late.find(o => o.s === s), b = !x && d.back.find(o => o.s === s); if (!x && !b) return false; put(card, `<div class="air-news hot ride${b ? ' mend' : ''}"><p class="air-kind"><i class="beacon"></i>${b ? 'Open again' : d.late.includes(x) ? 'Not open yet' : 'Ride down'}<span>${esc(RIDES[k].name)}</span></p><b>${esc((x || b).name)}</b><p>${esc(app.rideAbout(s))}</p><dl class="facts">${(x ? app.rideFacts(x, t).filter(([f]) => f !== 'Stopped' || !d.late.includes(x)) : [['Back since', clock(b.at)], ['Was down', ago(b.secs)], ['Wait now', `${b.wait} min`]]).map(([f, v]) => `<div><dt>${f}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl><p class="air-about">Updated ${clock(app.waits()[k].at)}. ${CREDIT}</p></div>`); return true;
  };
  function rideDown() { // one has just gone down: go and look at it
    const t = now(); for (const c of app.rideNews()) { const s = rideOf(c.ride), id = c.ride + c.t; if (c.open || t - c.t > 600 || app.rideTold.has(id)) continue; const [k, d] = Object.entries(app.dug()).find(([, d]) => d.down.some(o => o.s === s)) || [], at = app.placeOf(s); if (!d || !at) continue; app.rideTold.add(id); clear(); show = { kind: 'ride', k, s, from: t }; cut(() => { setWide(false); app.sight(at); app.layout(); }); app.host.hold(true); app.sound.sting('news'); app.host.tell([['rd-new'], ...app.rideWords(d.down.find(o => o.s === s)), ['down-tip']]); return true; } return false;
  }
  const lined = k => { const p = app.waits()?.[k]; if (!p || now() - p.at > STALE) return null; const l = sorted(p).open.filter(r => r[1] > 0); return l.length > 3 ? l : null; };
  function waits() {
    if (app.ready('WDW') && app.parks().every(p => !p.open)) return closed(); app.freshWaits(); const can = Object.keys(AT).filter(k => lined(k) && sightsNow().includes(AT[k])); if (!app.ready('WDW') || !can.length) return false; parks = parks.filter(k => can.includes(k)); if (!parks.length) parks = can; const k = parks[0]; parks = parks.slice(1);
    clear(); show = { kind: 'waits', k, from: now() }; cut(() => { setWide(false); app.sight(AT[k]); app.layout(); }); app.host.hold(true); const top = lined(k).find(r => SAID['wdlong-' + rideOf(r[0])]); app.host.tell([['wait-' + k], ...(app.dug()[k]?.level != null ? [app.dig(k, true)[0]] : []), ...(top && top === lined(k)[0] ? [['wdlong-' + rideOf(top[0])], ...(SAID['wdmin-' + top[1]] ? [['wdmin-' + top[1]]] : [])] : [])]); return true;
  }
  /* Platform live: stay down there, move across for the train that comes first, and on to another station now and then. */
  function platform(k) {
    if (!k) return false; clear(); cam = true; dived = true; show = { kind: 'station', k, from: now(), down: now(), cam: true }; cut(() => { setWide(false); app.stand(k); app.layout(); }); app.host.tell([['plat']]); return true;
  }
  /* The weather: every half hour, more often on a rough day, and at once when there is a new warning */
  const SKIES = 1900, SKIES2 = 800; let skied = 0; const warned = new Set();
  const skyNews = () => { const k = app.far() ? 'FL' : 'NY'; return app.daily.urgent(k).find(a => !warned.has(k + a.event)); };
  function skies(a) {
    const k = app.far() ? 'FL' : 'NY', l = app.daily.words(k); if (!l) return false; clear(); cam = false; skied = now(); for (const x of app.daily.urgent(k)) warned.add(k + x.event); show = { kind: 'sky', k, a, from: now() }; cut(() => { whole(k); app.layout(); });
    app.host.hold(true); if (a) app.sound.sting('news'); app.host.tell(a ? [['wx-new'], ...l] : l); return true;
  }
  const whole = k => { if (k === 'FL') { setWide(false); app.sight('castle'); } else { setWide(true, true); app.overview('PATH'); } };
  /* Hudson's nightly recap: a short show in scenes, each at the place it is about. By itself at 9 and 11 pm New York time */
  let recapped = '', wantRecap = 0;
  const due = t => { const h = app.daily.hourOf(t), s = h >= 21 && h < 21.6 ? 'a' : h >= 23 && h < 23.6 ? 'b' : ''; return s && s + Math.floor((t - 14400) / 86400); };
  function recap() { const v = app.daily.recap(only); if (!v || v.scenes.length < 3) return false; clear(); cam = false; show = { kind: 'recap', v, i: -1, from: now(), at: now() }; app.host.skip(); app.host.hold(true); turn1(); return true; }
  function turn1() {
    const { v } = show, s = v.scenes[++show.i], mine = show; if (!s) return resume(); show.at = now(); const D = app.ready('WDW'), line = s.kind === 'delay' ? s.x.lines.length === 1 && s.x.lines[0] : s.kind === 'busy' && v.busy[0][0], S = s.kind === 'delay' ? s.x.sys : s.kind === 'busy' ? app.daily.sysOf(line) : s.kind === 'late' ? 'NJT' : null;
    cut(() => { if (show !== mine) return; if (S && app.ready(S)) { setWide(true, true); app.spot(S, line || undefined); } else if (s.q && D) { setWide(false); app.sight(s.q.s && app.placeOf(s.q.s) || AT[s.q.k]); } else if (s.kind === 'mono' && D) { setWide(false); app.sight('barn'); } else whole(v.place); app.layout(); });
    app.sound.sting(show.i ? 'fact' : 'win'); if (bot) { app.host.tell(s.words); if (!show.i || s.kind === 'end') app.bot.cheer(); }
  }
  function recapCard(t) {
    const { v, i } = show, s = v.scenes[i], r = v.recap, name = r.today && r.late8 ? `${ME.name}’s Nightly Recap` : r.name, d = new Date(Date.UTC(+r.date.slice(0, 4), +r.date.slice(4, 6) - 1, +r.date.slice(6))).toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' }), row = (a, b, st = '') => `<p class="air-row" ${st}>${st ? '<s></s>' : ''}<span>${a}</span><b>${b}</b></p>`, tag = k => app.style(k), D = app.daily;
    const [kind, big, more, foot] = {
      open: () => [d, name, '', r.part ? `Counted since ${clock(r.from)}` : 'The whole day in about a minute'], end: () => [d, r.late8 ? 'Good night!' : 'Back to the trains!', '', name], calm: () => ['Biggest trouble', 'No big delays', '', 'Going by the railroads’ own alerts'],
      delay: () => ['Biggest trouble', esc(D.named(s.x)), row(esc(s.x.says || (s.x.w > 1 ? 'Suspended' : 'Delays')), D.lasted(s.x.secs), s.x.lines.length === 1 ? tag(s.x.lines[0]) : ''), 'Going by the railroads’ own alerts'],
      late: () => ['Most delayed NJ Transit train', `Train ${esc(r.late.no)}`, row(r.late.next ? `Near ${esc(r.late.next)}` : 'Behind by', `${D.lasted(r.late.secs)} late`), 'Going by NJ Transit’s own times'],
      busy: () => ['Most trains', esc(app.lineName(v.busy[0][0])), v.busy.slice(0, 3).map(([k, n]) => row(esc(app.lineName(k)), n, tag(k))).join(''), 'Trips on that day’s timetable'],
      crowd: () => ['Most crowded park', D.parkName(s.q.k), row(LEVELS[levelOf(s.r)], `${Math.round(s.r * 20) * 5}% of usual`), 'Waits next to the year’s average, our own estimate'],
      line: () => ['Longest line', `${s.q.wait} minutes`, row(esc(s.q.name || cap1(SAID['rcr-' + s.q.s][0].replace(/\.$/, ''))), clock(s.q.at)), CREDIT],
      ride: () => s.n !== undefined ? ['Rides that stopped', s.n || 'None', s.q ? row(esc(s.q.name || cap1(SAID['rcr-' + s.q.s][0].replace(/\.$/, ''))), D.lasted(s.q.secs)) : '', CREDIT] : ['Ride down the longest', esc(cap1(SAID['rcr-' + s.q.s][0].replace(/\.$/, ''))), row(esc(D.parkName(s.q.k)), D.lasted(s.q.secs)), CREDIT],
      mono: () => ['Monorail breakdowns', `${v.mono.length} ${r.today ? 'today' : 'yesterday'}`, v.mono.slice(0, 4).map(x => row(`Monorail ${esc(x.own)}`, clock(x.t1))).join(''), 'Made up, just for fun'],
      weather: () => { const w = D.describe(v.place); return ['Tomorrow’s weather', w?.high.find(x => /tomorrow/.test(x[0])) ? `High of ${w.high.find(x => /tomorrow/.test(x[0]))[1]}°` : 'Tomorrow', w?.next ? row(w.next, '') : '', 'From the National Weather Service']; },
    }[s.kind](); put(card, `<div class="air-station air-waits air-recap rc-${s.kind}"><p class="air-kind">${kind}</p><b>${big}</b>${more}<p class="air-about">${foot}</p><p class="air-dots" aria-hidden="true">${v.scenes.map((_, j) => `<i${j === i ? ' class="on"' : ''}></i>`).join('')}</p></div>`);
    const T = t - show.at; if (T > (bot ? 4 : 7) && quiet() || T > 45) turn1();
  }
  const cap1 = s => s[0].toUpperCase() + s.slice(1);
  /* Fun fact: one every ten minutes, over whatever is on screen. */
  function fact(k) { clear(); show = { kind: 'fact', k, from: now() }; app.host.skip(); app.host.hold(true); app.sound.sting('fact'); app.host.tell([['fun'], [k]]); app.bot.cheer(); }
  const quiet = () => !app.busy() && !app.sound.talking() && !app.host.pending();
  const overview = silent => { const s = only === 'WDW' && open('DIB') ? 'DIB' : only === 'WDW' || only !== 'both' && app.ready(only) ? only : 'PATH'; setWide(true, silent || s !== 'PATH'); app.overview(s); };
  function next(byHand) {
    if (cam) { const k = show?.cam ? show.k : null; if (platform(app.soonest(k))) return keys(); cam = false; }
    if (show) clear(); let step;
    if (only === 'WDW' || only === 'both' && staying() && app.far()) { // Florida has a tour of its own
      for (let i = 0; i < FLORIDA.length; i++) {
        const s = FLORIDA[count++ % FLORIDA.length]; if (s === 'wide') { if (byHand || only !== 'WDW') continue; break; } if (s === 'sight' ? sight() : s === 'along' ? along() : s === 'waits' && waits()) return; if (s === 'along') continue; const x = inFlorida(s) && open(s) && choose(s); if (!x) continue;
        seen = [...seen, x.id].slice(-6); return cut(() => { setWide(false); app.follow(x.id); });
      }
      return cut(() => overview());
    }
    do step = PLAN[count++ % PLAN.length]; while ((byHand && step === 'wide') || ((inFlorida(step) || ['BUS', 'TAXI'].includes(step) && only !== step) && !open(step)) || (['sight', 'along'].includes(step) && !(app.far() && open('WDW'))) || (only !== 'both' && step !== 'wide' && (step === 'station' ? 'PATH' : step) !== only));
    if (step === 'station' && visit()) return; if (step === 'sight' && sight() || step === 'along' && along()) return; let x; if (step !== 'wide') for (const s of only !== 'both' ? [only] : [step === 'station' ? 'PATH' : step, 'PATH', 'SUB', 'NJT', 'MN']) if (app.ready(s) && (x = choose(s))) break; if (!x) return cut(() => overview());
    seen = [...seen, x.id].slice(-6); const was = app.far(), going = inFlorida(x.sys); cut(() => { setWide(false); app.follow(x.id); }); if (was !== going) { app.host.tell([[going ? 'tour-WDW' : 'tour-NY']]); if (going) app.bot.cheer(); }
  }
  const awake = async () => { try { if (on && !document.hidden && !lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => (lock = null)); } } catch {} }; // keep the screen from sleeping
  document.addEventListener('visibilitychange', awake);
  function wake() { el.classList.add('show'); clearTimeout(idle); idle = setTimeout(() => el.classList.remove('show'), 4000); }
  function keys() {
    const a = $('[data-air=auto]'), s = $('[data-air=sound]'), m = app.sound.on(); $('[data-air=bot]').setAttribute('aria-pressed', bot); put($('[data-air=bot]'), app.face + (bot ? ME.name + ' on' : ME.name + ' off')); { const p = $('[data-air=mom]'); p.hidden = !bot || ME.sub; $('[data-air=host]').hidden = !bot; put($('[data-air=host]'), icon('<path d="M4 7h12l-3-3M16 13H4l3 3"/>') + `Host: ${ME.name}`); p.setAttribute('aria-pressed', app.mom()); put(p, app.momFace + (app.mom() ? 'Mom on' : 'Mom off')); } a.setAttribute('aria-pressed', auto); s.setAttribute('aria-pressed', m); $('[data-air=cam]').setAttribute('aria-pressed', cam); const rad = $('[data-air=radio]'); rad.setAttribute('aria-pressed', app.radio.on()); put(rad, icon('<rect x="5.500" y="7" width="9" height="11" rx="2"/><path d="M12.500 7V1.500M8 10.500h4M8 13h4"/>') + (app.radio.on() ? 'AI radio on' : 'AI radio off'));
    put(a, icon('<path d="M4 8a6.5 6.5 0 0 1 12-1M16 12a6.5 6.5 0 0 1-12 1M16 3v4h-4M4 17v-4h4"/>') + (auto ? 'Auto on' : 'Auto off')); put($('[data-air=only]'), icon('<path d="M6 3.500h8a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2zM4 9h12M7 17l1.500-3M13 17l-1.500-3"/>') + { both: 'All trains', PATH: 'PATH only', SUB: 'Subway only', NJT: 'NJ Transit only', BUS: 'NJ buses only', TAXI: 'Taxis only', MN: 'Metro-North only', WDW: 'Disney only' }[only]); put($('[data-air=visit]'), icon('<path d="M3 8.500 10 4l7 4.500zM4.500 9v6M8.200 9v6M11.800 9v6M15.500 9v6M3 16.500h14"/>') + (only === 'WDW' ? 'Sights' : 'Station')); put(s, icon('<path d="M3 8v4h3l4 3.5v-11L6 8z"/>' + (m ? '<path d="M13 7.5a3.6 3.6 0 0 1 0 5M15.4 5a7 7 0 0 1 0 10"/>' : '<path d="M13.5 8l4 4M17.5 8l-4 4"/>')) + (m ? 'Sound on' : 'Sound off'));
  }
  async function act(k) {
    if (k === 'bot') { bot = !bot; if (!bot) app.radio.stop(); try { localStorage.setItem('pathwaze-bot', bot ? 'on' : 'off'); } catch {} host(); }
    if (k === 'radio') { const v = !app.radio.on(); if (v && !bot) { bot = true; host(); } v ? app.radio.start() : app.radio.stop(); try { localStorage.setItem('pathwaze-radio', v ? 'on' : 'off'); } catch {} }
    if (k === 'game') { if (show?.kind === 'game') resume(); else if (!play()) { const s = $('[data-air=game] span'); s.textContent = 'No close race yet'; setTimeout(() => (s.textContent = 'Guess game'), 2500); } }
    if (k === 'mom') app.withMom(!app.mom());
    if (k === 'host' && bot && !app.busy() && !show) return void app.swapHost();
    if (k === 'wear') { app.nextOutfit(); if (!show && !app.busy() && !app.sound.talking()) app.host.tell([['look']]); }
    if (k === 'desk') { if (show?.kind === 'desk') resume(); else { if (!bot) await act('bot'); if (only === 'WDW' && !app.ready('WDW')) { app.loadMonorail(); wantDis = [desk, now()]; } else desk(); } }
    if (k === 'pals') { if (show?.kind === 'pals') resume(); else { if (!bot) await act('bot'); pals(true); } }
    for (const [key, f, name] of [['parade', () => parade(!app.parade.real()), 'Parade'], ['folks', folks, 'Ask people'], ['along', along, 'Rides'], ['dawn', () => dawn('guess'), 'Tomorrow']]) if (k === key) { const s = $(`[data-air=${key}] span`), put1 = w => { s.textContent = w; setTimeout(() => (s.textContent = name), 4000); }; if (show?.kind === key) resume(); else { if (!bot) await act('bot'); if (!app.ready('WDW')) { app.loadMonorail(); wantDis = [f, now()]; put1('Loading Disney'); } else if (!f()) put1('Parks closed'); } }
    if (k === 'sky') { if (show?.kind === 'sky') resume(); else { if (!bot) await act('bot'); if (!skies()) { const s = $('[data-air=sky] span'); s.textContent = 'No weather yet'; setTimeout(() => (s.textContent = 'Weather'), 3000); } } }
    if (k === 'recap') { if (show?.kind === 'recap') resume(); else { if (!bot) await act('bot'); if (!recap()) { if (!app.daily.has(only)) wantRecap = now(); const s = $('[data-air=recap] span'); s.textContent = app.daily.has(only) ? 'No recap yet' : 'Loading'; setTimeout(() => (s.textContent = 'Recap'), 4000); } } }
    if (k === 'cam') { if (cam) { cam = false; next(true); } else if (!platform(app.soonest())) cam = false; } if (k === 'boom') { if (show?.kind === 'boom') resume(); else if (!app.ready('WDW')) { app.loadMonorail(); wanted = now(); $('[data-air=boom] span').textContent = 'Loading Disney'; } else ask(); } if (k === 'bloop') { if (show?.kind === 'bloop') resume(); else { if (!bot) await act('bot'); bloop(); } } if (k === 'race' && (show?.kind === 'race' || app.race.day())) { if (show?.kind === 'race') resume(); else if (app.ready('WDW')) race(); else { app.loadMonorail(); wantRace = now(); $('[data-air=race] span').textContent = 'Loading Disney'; } } if (k === 'santa') { if (show?.kind === 'santa') resume(); else sleigh(true); } if (k === 'visit') { cam = false; only === 'WDW' ? sight() : visit(); } if (k === 'fact') fact(factAt(slot(now()) + extra++, app.far()));
    if (k === 'only') { const t = app.tracked(); only = { both: 'PATH', PATH: 'SUB', SUB: 'NJT', NJT: 'BUS', BUS: 'TAXI', TAXI: 'MN', MN: 'WDW', WDW: 'both' }[only]; try { localStorage.setItem('pathwaze-air', only); } catch {} if (only === 'both') count = 0; if (only === 'both' || only === 'BUS') app.loadBuses(); if (only === 'both' || only === 'TAXI') app.loadCabs(); if (only === 'WDW') { cam = false; app.loadMonorail(); } if (only === 'WDW' ? !show : app.far() || !show && t && only !== 'both' && (t.sys || 'PATH') !== only) next(true); else if (wide && !show) overview(true); }
    if (k === 'next') next(true); if (k === 'auto') { auto = !auto; since = now(); } if (k === 'sound') await app.sound.set(!app.sound.on()); if (k === 'theme') app.swapTheme(); if (k === 'look') app.nextLook(); if (k === 'exit') return api.stop(); keys(); wake();
  }
  el.addEventListener('click', e => { const k = e.target.closest('[data-air]')?.dataset.air; if (k) act(k); });
  for (const e of ['pointermove', 'pointerdown']) addEventListener(e, () => on && wake(), { passive: true });
  addEventListener('keydown', e => { if (!on || e.metaKey || e.ctrlKey || e.altKey) return; const k = { Escape: 'exit', n: 'next', a: 'auto', s: 'sound', t: 'theme', k: 'look', b: 'bot', ...(GUESSING && { g: 'game' }), o: 'wear', v: 'visit', p: 'cam', f: 'fact', x: 'boom', y: 'santa', e: 'race', h: 'bloop', m: 'only', r: 'radio', d: 'parade', j: 'pals', i: 'folks', l: 'along', w: 'dawn', c: 'desk', u: 'host', q: 'sky', z: 'recap' }[e.key]; if (k) { e.preventDefault(); e.stopImmediatePropagation(); act(k); } }, true);
  document.addEventListener('fullscreenchange', () => { if (on && api.full && !document.fullscreenElement) api.stop(); });

  const seen1 = t => { const l = app.riders(); if (!l.length) return ''; const r = l[Math.floor(t / 8) % l.length]; return `<p class="air-rider"><i>${r.icon}</i><span><small>Riders report</small>${esc(r.text)}</span></p>`; }; // one report at a time, only those more than one person has seen

  const api = {
    renew: () => { keys(); api.tick?.(); },
    say: l => on && app.host.tell(l), quiet: () => quiet(), full: false, free: () => on && bot && !show && !waitingNews.length, on: () => on, hosted: () => on && bot, wide: () => on && wide, radioOk: () => on && bot && !waitingNews.length && (!show || show.kind === 'station' && show.cam), touring: () => on && ['station', 'sight', 'boom', 'santa', 'race', 'parade', 'folks', 'cops', 'late', 'hours', 'waits', 'active', 'along', 'sky', 'recap'].includes(show?.kind), only: () => (on ? only : 'both'), boxes: () => [card, $('.air-top'), ...(bot ? [app.botBox()] : [])],
    async start({ sound = true, full = true, wish, radio, recap: rec } = {}) {
      if (on) return; if (wish) only = wish; only = app.far() && !paused ? 'WDW' : only === 'WDW' ? 'both' : only; paused = false; been = {}; rode.clear(); if (only === 'both' || only === 'WDW') app.loadMonorail(); if (only === 'both' || only === 'BUS') app.loadBuses(); if (only === 'both' || only === 'TAXI') app.loadCabs(); on = true; auto = true; count = 0; seen = []; wide = false; first = !app.live(); el.hidden = false; document.body.classList.add('stream'); app.layout(); wake(); awake(); setWide(false); show = null; known = {}; waitingNews = []; scenes.clear(); heard.clear(); downs.clear(); shown.clear(); wanted = 0; boomed = now() - BOOM + 70; sleighed = now() - SLEIGH + 32; raced = now() - RACES + 330; wantRace = 0; wantDis = null; marched = now() - MARCHES + 210; palled = now() - PALS + 480; skied = now() - SKIES2 + 150; warned.clear(); wantRecap = rec ? now() : 0; called1 = now() - DESK + 150; bent1 = now() - BENDS + 330; asked = now() - FOLKS + 800; gaffed = now() - GAFFES + 640; plan = null; lastGame = now() - GAME + FIRST_GAME; facts = slot(now()); extra = 1;
      const go = sound ? app.sound.set(true) : 0; if (full && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().then(() => (api.full = true)).catch(() => {});
      await go; if (!on) return; host(); if (bot && only !== 'PATH') app.host.greet(() => (on && only === 'WDW' ? [['dis-tour'], ...(app.ready('WDW') && app.parks().every(p => !p.open) ? app.hours() : [])] : on && only === 'both' ? [[open('WDW') || !app.ready('WDW') && app.monorailHours() ? 'tour-all' : 'tour-three']] : [])); try { if (bot && (radio ?? localStorage.getItem('pathwaze-radio') === 'on')) setTimeout(() => { if (on) { app.radio.start(); keys(); } }, 9000); } catch {} if (app.radio.on()) app.bot.headset(true); const t = app.tracked(); if (t && visible(t, now())) { since = now(); cut(() => app.follow(t.id)); } else if (app.live()) next(true); else { overview(); app.settle(); since = now() - WIDE + 6; } keys(); api.tick(); // a few seconds for the live times to arrive
    },
    stop() {
      if (!on) return; paused = only === 'both' && app.far(); clear(); app.radio.stop(); cam = false; on = false; clearTimeout(cutting); el.classList.remove('cut'); el.hidden = true; document.body.classList.remove('stream', 'mapview'); host(); lock?.release().catch(() => {}); lock = null; app.sound.set(false);
      if (api.full && document.fullscreenElement) document.exitFullscreen().catch(() => {}); api.full = false; app.left(); app.layout();
    },
    rides: () => show?.kind === 'waits' && !!show.down,
    playing: () => show?.kind === 'game', chosen() { paused = false; }, // someone picked a railroad on the normal page
    frame() { // every frame: keep the letters on the two trains
      if (!on) return; const two = show?.kind === 'game' && !el.classList.contains('cut') && show.two; marks.forEach((m, i) => { const p = two && app.where(two[i].id); m.hidden = !(p && p.on); if (!m.hidden) { m.style.transform = `translate(${i ? Math.min(innerWidth - 56, p.x) : Math.max(56, p.x)}px,${p.y}px)`; m.className = `air-mark ${i ? 'b' : ''} ${show.won === 'AB'[i] ? 'won' : ''}`; } });
    },
    picked() { if (on) { clear(); setWide(false); app.host.skip(); since = now(); api.tick(); } }, // someone tapped a train
    tick() { // once a second
      if (!on) return; const t = now(), tr = app.tracked(), out = app.running(), wait = app.starting(), live = app.live();
      const here = !wide && tr && app.following() && visible(tr, t), age = t - since;
      const sure = here && tr.sys ? tr.live : live && !app.far(); const dis = app.far(), fresh = dis && app.waitsLive(); put(tag, dis ? (fresh ? 'Live ride waits' : 'Typical times') : sure ? 'Live times' : 'Estimated times'); tag.classList.toggle('est', dis ? !fresh : !sure); put(time, clock(t)); $('.air-tap').hidden = !app.sound.waiting(); { const c = app.daily.chip(), e = $('.air-wx'); e.hidden = !c; put(e, c); } if (app.counting()) return; // midnight on New Year's Eve: stay right here
      const far = !show && here && tr.sys, out2 = far ? outOf(far) : []; const tally = far ? `<p class="air-tally"><span><b>${out2.length}</b> ${{ SUB: 'subway train', NJT: 'NJ Transit train', BUS: 'NJ Transit bus', MN: 'Metro-North train', WDW: 'monorail', DIB: 'Disney bus', SKY: 'Skyliner cabin', TAXI: 'example taxi' }[far]}${out2.length === 1 ? '' : far === 'DIB' || far === 'BUS' ? 'es' : 's'} running</span></p>` : `<p class="air-tally"><span><b>${out.length}</b> PATH train${out.length === 1 ? '' : 's'} running</span><span><b>${wait.length}</b> starting soon</span></p>`;
      const where = here ? inFlorida(tr.sys) ? 'WDW' : tr.sys || 'PATH' : 'PATH', route = only !== 'both' ? '' : `<p class="air-tour"><small>Tour</small>${stops().map(s => `<span${s === where ? ' class="on"' : ''}>${{ PATH: 'PATH', SUB: 'Subway', NJT: 'NJ Transit', BUS: 'NJ buses', TAXI: 'Taxis', MN: 'Metro-North', WDW: 'Disney' }[s]}${s === where ? `<b>${outOf(here ? tr.sys || 'PATH' : s).length}</b>` : ''}</span>`).join('')}</p>`;
      if (wanted && (app.ready('WDW') || t - wanted > 40)) { wanted = 0; $('[data-air=boom] span').textContent = 'Fireworks'; if (app.ready('WDW')) { ask(); return api.tick(); } }
      if (watch()) return api.tick();
      if (show && ['cops', 'waits', 'ride', 'along', 'sight', 'station', 'fact', 'pals', 'hours', 'folks', 'late', 'desk', 'bend', 'dawn', 'sky'].includes(show.kind) && age > 4 && quiet()) { const x = wrong(); if (x && !x.met) { breakdown(x); return api.tick(); } } // breaking news doesn't wait for its turn
      if (show?.kind === 'active') {
        const { x, from } = show, still = app.active().some(o => o.id === x.id); put(card, `<div class="air-news hot ${x.kind}"><p class="air-kind"><i class="beacon"></i>${ACTIVE[x.kind]}<span>${CALLED[x.sys]}</span></p><b>${esc(x.place || app.lineName(x.line))}</b><p>${esc(x.text)}</p>${x.line && x.place ? `<p class="air-row" ${app.style(x.line)}><s></s><span>${esc(app.lineName(x.line))}</span></p>` : ''}${x.info.length ? `<dl class="facts">${x.info.filter(([k]) => !['Why', 'Where'].includes(k)).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}<p class="air-about">${x.rider ? 'Reported by riders, not confirmed' : 'From the service alert'}${x.stop ? `. The ${x.kind === 'fire' ? 'fire truck' : 'police car'} is drawn` : ''}.</p></div>`);
        if (!still && t - from > 6 || t - from > SCENE && quiet() || t - from > 60) resume(); return;
      }
      if (show?.kind === 'recap') return recapCard(t);
      if (show?.kind === 'sky') {
        const w = app.daily.describe(show.k); if (!w) return resume(); const n = w.now; put(card, `<div class="air-station air-waits air-sky${show.a ? ' warn' : ''}"><p class="air-kind">${show.a ? 'Weather alert' : 'Weather now'}</p><b>${esc(w.name)}</b><p class="air-temp">${w.icon}<span>${n.temp}°</span><small>${w.sky}</small></p>${w.alerts.slice(0, 2).map(a => `<p class="wx-warn r${a.rank}"><b>${esc(a.event)}</b></p>`).join('')}${w.next ? `<p class="air-row"><span>${w.next}</span></p>` : ''}${w.high.map(([a, f]) => `<p class="air-row"><span>${a}</span><b>${f}°</b></p>`).join('')}<p class="air-about">${n.from ? `Measured at ${n.from}` : 'From this hour’s forecast'}. National Weather Service</p></div>${only === 'both' ? route : ''}`);
        if (t - show.from > 8 && quiet() || t - show.from > 60) resume(); return;
      }
      if (wantRecap && !show && quiet() && age > 3 && app.daily.has(only)) { if (recap()) { wantRecap = 0; return api.tick(); } if (t - wantRecap > 40) wantRecap = 0; }
      if (bot && !show && age > 5 && quiet()) { const a = skyNews(); if (a && skies(a)) return api.tick(); const d = auto && due(t); if (d && recapped !== d && app.daily.has(only) && recap()) { recapped = d; return api.tick(); } if (auto && t - skied > (app.daily.rough() ? SKIES2 : SKIES) && !app.radio.on()) { skied = t - SKIES2 + 60; if (skies()) return api.tick(); } }
      if (!show && age > 4 && quiet()) { const x = called(); if (x) { scene1(x); return api.tick(); } }
      if (show?.kind === 'down') {
        const { x, from } = show; bnews.show(app.newsOf(x, t)); put(card, `<div class="air-news hot ${t < x.bEnd ? 'broke' : 'mend'}"><p class="air-kind"><i class="beacon"></i>${t < x.bEnd ? 'Monorail down' : t < x.shop.call ? 'In the shop' : 'News from the shop'}</p><b>Monorail ${esc(x.own)}</b><p>${esc(app.phase(x, t))}.</p><p class="air-row" ${app.style(x.line)}><s></s><span>${esc(app.lineName(x.line))}</span></p><dl class="facts">${app.downInfo(x).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl><p class="air-about">Made up. Disney doesn’t say when a monorail breaks down.</p></div>`);
        const more = t - from > 6 && quiet() && wrong(); if (more) { breakdown(more); return api.tick(); } if (t - from > (show.who === 'own' ? 20 : 34) && quiet() && !stepsOf(x).some(s => s[1](x) > t && s[1](x) - t < 45) || t - from > 150) resume(); return;
      }
      if (show?.kind === 'boom') {
        const s = app.fw.at(), { park, from } = show, T = s ? t - s.t0 : 0, left = s ? s.secs - T : 0; if (s) show.name = s.name;
        put(card, `<div class="air-station"><p class="air-kind">Fireworks${show.own ? '' : ' on now'}</p><b>${esc(OVER[park][1])}</b><p class="air-row"><span>${esc(show.name || OVER[park][0])}</span></p><p class="air-about">${show.own ? ME.name + ' set these off himself. It isn’t one of Disney’s shows.' : 'At the time Disney’s show starts. The fireworks are our own drawing.'}</p></div>${only === 'both' ? route : ''}`);
        if (s && left < FINALE && show.cue < 9 && quiet()) { show.cue = 9; app.host.tell([['fw-big']]); app.bot.cheer(); } else if (s && show.cue < 9 && t - from > 22 + show.cue * 17 && show.cue < 3 && left > FINALE + 5 && quiet()) app.host.tell([['fw-ooh-' + (1 + (show.cue++ + Math.floor(from)) % 4)]]);
        if (!s && t - from > 4) { if (!show.over) { show.over = t; app.host.tell([['fw-end']]); } else if (t - show.over > 3 && quiet()) resume(); } else if (s && !show.own && t - from > 80 && left > 45 && quiet()) resume(); return;
      }
      if (wantRace && (app.ready('WDW') || t - wantRace > 40)) { wantRace = 0; $('[data-air=race] span').textContent = 'Race'; if (app.ready('WDW') && race()) return api.tick(); }
      if (show?.kind === 'race') {
        const r = app.race.at(); if (!r) { if (t - show.from > 4) resume(); return; } put(card, `<div class="air-station air-race"><p class="air-kind">Hudson’s Monorail Race</p><b>${r.won ? `${esc(r.won)} wins!` : r.two.map(esc).join(' or ') + '?'}</b><p class="air-hint">${r.won ? 'Did you pick it?' : r.T < 0 ? 'Type your color in the chat' : 'One lap around the lagoon'}</p><p class="air-about">Made up, and won by chance.</p></div>${only === 'both' ? route : ''}`);
        if (r.over && quiet() || r.T > 100) resume(); return;
      }
      if (show?.kind === 'santa') {
        const q = app.santa.at(), T = t - show.from; put(card, `<div class="air-station"><p class="air-kind">Santa’s sleigh</p><b>${esc(app.santa.city(show.place))}</b><p class="air-row"><span>${{ test: 'A practice flight', eve: 'The big night', day: 'Merry Christmas!' }[app.santa.day()] || ''}</span></p><p class="air-about">Santa keeps his real route a secret, so this one is ours.</p></div>${only === 'both' ? route : ''}`);
        if (!q?.place || q.place !== show.place) { if (!show.off) { show.off = t; app.host.tell([[show.place === 'NY' ? 'santa-offny' : 'santa-offfl']]); } else if (t - show.off > 2 && quiet()) resume(); return; }
        if (T > 24 && show.cue < 2 && quiet()) app.host.tell([[++show.cue === 1 ? app.santa.line(1) : ['sn-list', 'sn-trains', 'sn-clear'][Math.floor(show.from) % 3]]]); else if (T > RIDE && show.cue > 1 && quiet()) resume(); return;
      }
      if (wantDis && (app.ready('WDW') || t - wantDis[1] > 40)) { const f = wantDis[0]; wantDis = null; if (app.ready('WDW') && f()) return api.tick(); }
      if (show?.kind === 'parade') {
        const p = app.parade.at(); if (!p) { if (t - show.from > 5) resume(); return; } put(card, `<div class="air-station"><p class="air-kind">Parade${p.own ? '' : ' on now'}</p><b>Magic Kingdom</b><p class="air-row"><span>${esc(p.name)}</span></p>${p.floats?.length ? `<p class="air-floats"><b>Floats this time</b> ${p.floats.map(esc).join(', ')}</p>` : ''}<p class="air-about">${p.own ? 'Our own parade, with our own floats. It isn’t one of Disney’s.' : 'At the time Disney’s parade goes by. The floats and the band are our own.'}</p></div>${only === 'both' ? route : ''}`);
        if (p.left < -1 && quiet() || !p.own && t - show.from > 100 && quiet() || t - show.from > 190) resume(); return;
      }
      if (show?.kind === 'pals') { put(card, `<div class="air-station"><p class="air-kind">${show.away ? 'Hudson, on the phone' : 'Hudson and his mom'}</p>${show.away ? app.card() : ''}<b>${show.away ? `Calling from ${app.away()}` : show.call ? 'Calling the dispatcher' : 'Two robots talking'}</b><p class="air-about">${show.away ? 'He’s on vacation, so Brooks is hosting.' : show.call ? 'The dispatcher is an AI voice, not a real one.' : 'His mom is a robot, too.'}</p></div>`); if (t - show.from > 4 && quiet()) { if (!show.call && !show.back) { const mine = show; show.back = 1; app.radio.nudge(boss()).finally(() => { if (show === mine) resume(); }); } else if (show.call) { app.bot.cheer(); resume(); } else if (t - show.from > 90) resume(); } return; }
      if (show?.kind === 'bend') { put(card, `<div class="air-station"><p class="air-kind">Posture check</p><b>${app.bot.slumped() ? 'Hudson is slouching' : 'Hudson is standing tall'}</b><p class="air-about">${app.bot.slumped() ? 'Dispatch has noticed. Can you stand up tall too?' : 'Shoulders back, chin up!'} The dispatchers are AI voices.</p></div>`); if (show.over && t - show.over > 1.4 && quiet() || t - show.from > 60) resume(); return; }
      if (show?.kind === 'desk') { const x = show.k === 'WDW' && app.story(); put(card, `<div class="air-station"><p class="air-kind">${ME.name} on the radio</p><b>${x ? `Asking about Monorail ${esc(x.own)}` : WHO[show.k]}</b><p class="air-about">The dispatchers are AI voices, not real people. The small talk is made up.</p></div>`); if (show.over && t - show.over > .8 && quiet() || t - show.from > 100) resume(); return; }
      if (show?.kind === 'late') { const h = show.h, [why, more] = app.slow(h), over = t >= h.b; put(card, `<div class="air-station air-waits"><p class="air-kind">Monorail delay</p><b>${esc(app.lineName(h.line))}</b><p class="air-row"><span>Monorail ${esc(h.no)} at ${esc(app.name(h.stop).replace('Transportation and Ticket Center', 'Ticket Center'))}</span><b>${over ? 'Moving' : `${app.lateMin(h)} min`}</b></p><p class="air-row"><span>${esc(why)}</span></p><p class="air-about">${esc(more)} Made up by us. Disney doesn’t share its delays.</p></div>`); if (t - show.from > 16 && quiet()) resume(); return; }
      if (show?.kind === 'cops') { const l = app.cops.list().filter(c => !show.id || c.id === show.id); put(card, `<div class="air-station air-waits"><p class="air-kind">${show.id ? 'New sheriff’s call' : 'Sheriff’s calls'}</p><b>${show.id && l[0] ? esc(app.cops.kind(l[0])) : 'Around Disney'}</b>${l.slice(0, 4).map(c => `<p class="air-row"><span>${show.id ? '' : esc(app.cops.kind(c)) + ', '}${esc(app.cops.area(c))}</span><b>${clock(c.t)}</b></p>`).join('')}<p class="air-about">From the Orange County Sheriff’s public list. A call isn’t proof of a crime.</p></div>${only === 'both' ? route : ''}`); if (t - show.from > 8 && quiet()) resume(); return; }
      if (show?.kind === 'folks') { put(card, `<div class="air-station"><p class="air-kind">How’s everybody doing?</p><b>${esc(show.k ? app.folks.name(show.k) : 'Walt Disney World')}</b><p class="air-about">The people and their answers are made up, with AI voices.</p></div>${only === 'both' ? route : ''}`); if (t - show.from > 8 && quiet()) resume(); return; }
      if (show?.kind === 'dawn') {
        const d = app.dawn.at(), tint = x => `<span><i style="background:${x.tint}"></i>${x.no}</span>`; put(card, `<div class="air-station air-dawn"><p class="air-kind">${{ guess: ME.name + '’s guess', close: 'The monorail is closed', last: 'Good night', out: 'Good morning' }[show.how]}</p><b>${{ close: `${show.no} is going to the shop`, last: 'Every monorail is home', out: `${show.no} is coming out`, guess: `${d.when === 'this morning' ? 'This' : 'Tomorrow'} morning’s monorails` }[show.how]}</b>${show.how === 'out' ? '' : `${d.lines.map(([k, l]) => `<p class="air-row air-tints" ${app.style(k)}><s></s><b>${esc(app.lineName(k).replace(' Line', ''))}</b>${l.map(tint).join('')}</p>`).join('')}<p>First out of the shop: ${d.first.no}</p>`}<p class="air-about">${show.how === 'out' ? 'Which train goes first is a guess.' : `${show.how === 'guess' ? 'Only' : `For ${d.when}, only`} a guess. Disney doesn’t say.`}</p></div>`);
        if (t - show.from > 8 && quiet() && (show.how !== 'close' || t - show.from > 30)) resume(); return;
      }
      if (!show && age > 4 && quiet() && bedtime()) return api.tick(); if (!show && age > 4 && quiet() && marches(here, age)) return api.tick();
      if (!show && here && auto && age > 12 && bot && quiet() && !app.radio.waiting?.() && t - palled > PALS && t - gaffed > 200) { pals(); return api.tick(); }
      if (!show && here && auto && age > 12 && bot && quiet() && t - called1 > DESK && t - palled > 150 && !(app.far() && app.story()) && desk()) return api.tick();
      if (!show && here && auto && age > 12 && bot && quiet() && t - bent1 > BENDS && t - called1 > 120 && !(app.far() && app.story()) && bend()) return api.tick();
      if (!show && here && auto && age > 5 && quiet() && app.far() && !staying() && !app.trouble()) { const h = app.late().find(h => !waitedFor.has(h.key) && h.b - t > 40); if (h && hold(h)) return api.tick(); if (tr?.sys === 'WDW' && !tr.empty && bot && age > 9 && t - slowed > SLOWLY && app.mayHold()) { slowed = t; app.askHold(tr.id); } }
      if (!show && here && auto && age > 8 && bot && quiet() && app.far() && !staying() && rideDown()) return api.tick();
      if (!show && here && auto && age > 8 && bot && quiet() && app.far() && !staying()) { const c = copNews(); if (c) { cops(c); return api.tick(); } }
      if (!show && here && auto && age > 12 && bot && quiet() && t - copped > COPS && app.far() && !staying() && app.cops.list().length) { cops(); return api.tick(); }
      if (!show && here && auto && age > 12 && bot && quiet() && t - asked > FOLKS && app.far() && !staying() && folks()) return api.tick();
      if (!show && age > 4 && quiet() && lit(here, age)) return api.tick();
      if (!show && here && auto && age > 9 && t - raced > RACES && app.far() && (only === 'WDW' || only === 'both') && !staying() && !app.fw.soon(t) && quiet() && race()) return api.tick();
      $('[data-air=race]').hidden = !app.race.day() && show?.kind !== 'race'; $('[data-air=santa]').hidden = !app.santa.day(); if (!show && auto && age > 6 && t - sleighed > SLEIGH && quiet() && app.santa.at() && sleigh()) return api.tick();
      if (!show && age > 4 && quiet()) { const x = wrong(); if (x) { breakdown(x); return api.tick(); } }
      if (here && age > 9 && quiet() && trick(tr)) return;
      if (show?.kind === 'news') {
        const { a, s, line, hot, from, info } = show, body = words(a), more = a.title && a.text && a.text !== a.title ? words({ text: a.text }) : '';
        put(card, `<div class="air-news${hot ? ' hot' : ''}"><p class="air-kind">${hot ? 'Breaking news' : 'New alert'}<span>${CALLED[s]}</span></p><b>${codes(body)}</b>${more ? `<p>${codes(more)}</p>` : ''}${line ? `<p class="air-row" ${app.style(line)}><s></s><span>${esc(app.lineName(line))}</span></p>` : ''}${info.length ? `<dl class="facts">${info.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}</div>`);
        if (t - from > NEWS && !app.busy() && !app.sound.talking()) resume(); return;
      }
      if (show?.kind === 'game') {
        const g = show; game(t); if (show !== g) return; const { two, won, gap } = g; // the next scene may have begun
        put(card, `<div class="air-game"><p class="air-kind">Guess the train</p><b>${!won ? 'Which one gets there first?' : won === 'tie' ? 'It’s a tie!' : won === 'off' ? 'No winner this time' : `Train ${won} wins!`}</b>${two.map((r, i) => `<p class="air-pick ${won === 'AB'[i] ? 'won' : won === 'AB'[1 - i] ? 'lost' : ''}" ${app.style(r.line)}><i>${'AB'[i]}</i><span><b>${esc(r.name)}</b><small>To ${esc(r.to)}</small></span></p>`).join('')}<p class="air-hint">${!won ? 'Type <b>A</b> or <b>B</b> in the chat' : won === 'A' || won === 'B' ? `By about ${gap} seconds` : 'Another round soon'}</p></div>`); return;
      }
      if (show?.kind === 'station') {
        const { k, from } = show; if (!dived && t - from > VISIT && quiet()) { dived = true; show.down = t; cut(() => app.stand(k)); app.host.tell(app.sunk(k) ? [['down'], ['plat']] : [['plat']]); }
        const c = dived && t - show.down > 2 && app.comes(); if (c) {
          if (show.train !== c.id) { show.train = c.id; show.told = 0; } if (c.secs > 5 && c.secs < 13 && !show.told && quiet()) { show.told = 1; app.host.tell([['come']]); } else if (!c.ends && c.secs < -3 && c.secs > -9 && show.told < 2 && quiet()) { show.told = 2; app.host.tell([['board']]); }
          if (show.cam && c.secs > 45 && c.across > 14 && c.across < c.secs - 20 && t - (show.over || 0) > 20) { show.over = t; cut(() => app.stand(k, c.d === 'NY' ? 'NJ' : 'NY')); }
        }
        put(card, `<div class="air-station"><p class="air-kind">${dived ? (live ? 'Live at the platform' : 'At the platform') : 'PATH station'}</p><b>${esc(app.name(k))}</b>${app.due(k).map(([x, at]) => `<p class="air-row" ${app.style(x.line)}><s></s><span>${esc(app.dest(x))}</span><b>${at - t < 30 ? 'Now' : Math.max(1, Math.round((at - t) / 60)) + ' min'}</b></p>`).join('') || '<p class="air-hint">No trains due soon</p>'}<p class="air-about">${dived ? `The trains follow ${live ? 'live' : 'estimated'} times. The people are drawn.` : esc(app.about(k).replace(/^[^.,]*[.,] ?/, '').replace(/^./, c => c.toUpperCase()))}</p></div>`);
        if (auto && dived && quiet() && (show.cam ? t - from > MOVE && (!c || Math.min(c.secs, c.across) > 40) : t - show.down > PLATFORM && (!c || c.secs > 40 || t - show.down > 75))) next(); return;
      }
      if (show?.kind === 'along') {
        const r = app.rides.now(), T = t - show.from; if (!r || r.k !== show.k) { if (T > 3) next(); return; } put(card, `<div class="air-station"><p class="air-kind">${esc(RIDES[r.park].name)}</p><b>${esc(r.name)}</b><p class="air-row"><span>Speed</span><b>${r.up ? r.mph : 'Standing still'}</b></p>${r.wait > 0 ? `<p class="air-row"><span>Real wait now</span><b>${r.wait} min</b></p>` : ''}<p class="air-about">${r.inside ? 'Inside, the way through is made up. ' : ''}${r.wait > 0 ? CREDIT : ''}</p></div>${only === 'both' ? route : ''}`);
        if (bot && show.cue < 1 && T > 11 && quiet()) { show.cue = 1; app.host.tell([[r.inside && Math.random() < .5 ? 'lap-in' : 'lap-fun-' + Math.floor(show.from) % 4]]); } else if (show.cue < 2 && T > LAP - 5 && quiet()) { show.cue = 2; if (bot) app.host.tell([['lap-off-' + Math.floor(show.from) % 3]]); } else if (T > LAP && quiet() && (auto || T > 180)) next(); return;
      }
      if (show?.kind === 'sight') {
        const S = SIGHTS[show.k]; put(card, `<div class="air-station"><p class="air-kind">Walt Disney World</p><b>${esc(S.name)}</b><p class="air-about">${esc(S.at)}. ${esc(S.say)}</p></div>${only === 'both' ? route : ''}`); if (auto && t - show.from > SIGHT && quiet()) next(); return;
      }
      if (show?.kind === 'hours') {
        const l = app.parks(); put(card, `<div class="air-station air-waits"><p class="air-kind">Park hours</p><b>${l.some(p => p.open) ? 'The parks now' : 'All parks are closed'}</b>${l.map(p => `<p class="air-row"><span>${esc(RIDES[p.k].name)}</span><b>${p.open ? 'Until' : 'Opens'} ${clock(p.at)}</b></p>`).join('')}<p class="air-about">Disney changes its hours often.</p></div>`); if (auto && t - show.from > SIGHT && quiet()) next(); return;
      }
      if (show?.kind === 'ride') {
        const d = app.dug()[show.k]; if (!d || !rideCard(d, show.s, show.k, t) || t - show.from > 12 && quiet() || t - show.from > 60) resume(); return;
      }
      if (show?.kind === 'waits') {
        const l = lined(show.k), late = show.half; if (!l) return next(); if (!late && t - show.from > LINES1 && quiet()) { // the longest, then what is down, then the shortest
          const d = app.dug()[show.k]; if (!show.down && d?.state === 'open') { show.down = t; show.from = t; app.host.tell(app.dig(show.k).filter(x => !x[0].startsWith('crowd-'))); } else { show.down = 0; show.half = t; app.host.tell([['wait-short']]); }
        }
        if (show.down) { const d = app.dug()[show.k] || { down: [], late: [], long: [], back: [] }; if (rideCard(d, app.rideNow(), show.k, t)) return; const l = [...d.down.map(x => [x.name, x.since ? `${ago(t - x.since)}` : 'Down']), ...d.late.map(x => [x.name, 'Not opened'])]; put(card, `<div class="air-station air-waits"><p class="air-kind">Rides down now${d.down.some(x => x.since) ? ', and for how long' : ''}</p><b>${esc(RIDES[show.k].name)}</b>${l.slice(0, 5).map(([n, s]) => `<p class="air-row"><span>${esc(n)}</span><b>${s}</b></p>`).join('') || '<p class="air-hint">Every big ride that should be open is open</p>'}<p class="air-about">Updated ${clock(app.waits()[show.k].at)}. ${CREDIT}</p></div>`); return; }
        const best = show.half ? l.slice().reverse() : l; put(card, `<div class="air-station air-waits"><p class="air-kind">${show.half ? 'Shortest' : 'Longest'} waits now</p><b>${esc(RIDES[show.k].name)}</b>${(d => d?.level != null ? `<p class="air-crowd l${d.level}">Crowds: <b>${LEVELS[d.level]}</b></p>` : '')(app.dug()[show.k])}${best.slice(0, innerHeight > innerWidth ? 4 : 5).map(([n, m]) => `<p class="air-row"><span>${esc(n)}</span><b>${m} min</b></p>`).join('')}<p class="air-about">Updated ${clock(app.waits()[show.k].at)}. ${CREDIT}</p></div>`);
        if (auto && show.half && t - show.half > LINES1 && quiet()) next(); return;
      }
      if (show?.kind === 'bloop') {
        put(card, `<div class="air-fact air-clap"><p class="air-kind">${ME.name}’s bloopers</p><b>${esc(app.bloopName(show.id))}</b><p class="air-hint">Take ${show.n}. All made up</p></div>`); if (show.over && t - show.over > 1 || t - show.from > 40) { clear(); if (cam || age > LONGEST) next(); } return;
      }
      if (show?.kind === 'fact') {
        put(card, `<div class="air-fact"><p class="air-kind">Fun fact</p><b>${esc(textOf(show.k))}</b><p class="air-hint">A new one every 10 minutes</p></div>`); if (t - show.from > (bot ? 8 : 11) && quiet() || t - show.from > 60) { clear(); if (cam || age > LONGEST) next(); } return;
      }
      if (bot && auto && !show && age > 7 && t - gaffed > GAFFES && !app.radio.on() && quiet()) { bloop(); return api.tick(); }
      if (slot(t) !== facts && age > 7 && quiet()) { facts = slot(t); fact(factAt(facts, app.far())); return api.tick(); }
      if (here) {
        const l = locate(tr, t), seq = app.seq(tr), n = seq.length - 1, at = l.next, away = Math.round((l.stopped ? tr.dep[at] : tr.arr[at]) - t), lo = Math.max(0, Math.min(at - 4, seq.length - 11)); // long trips show 11 stops at a time
        put(card, `<div class="air-train" ${app.style(tr.line)}><p class="air-to">${tr.line === 'WDW_R' ? 'Resort Line loop' : tr.sys === 'BUS' ? esc(app.sign(tr)) : `To ${esc(app.dest(tr))}`}</p>${tr.sys ? `<p class="air-via">${CALLED[tr.sys]} ${tr.sys === 'NJT' && tr.no ? `train ${esc(tr.no)}, ` : ''}${esc(tr.sys === 'WDW' ? tr.no + (app.nova(tr.no) ? ', our Nova design' : app.wrapName(tr.no) ? `, dressed as ${app.wrapName(tr.no)}` : tr.fresh ? ', a new color' : '') : tr.sys === 'SKY' ? `${tr.no} cabin` : tr.sys === 'DIB' || tr.sys === 'TAXI' ? 'from ' + app.name(seq[0]) : app.lineName(tr.line).replace(/^Route /, ''))}<span>${esc(app.timing(tr))}</span></p>` : ''}<p class="air-stop"><small>${l.halt ? 'Waiting to reach' : !l.stopped ? 'Next stop' : at === n ? 'Last stop' : at ? 'Now at' : 'Leaving'}</small><b class="${app.name(seq[at]).length > 18 ? 'long far' : app.name(seq[at]).length > 9 ? 'long' : ''}">${esc(app.name(seq[at]))}</b></p><p class="air-time">${l.stopped && at === n ? 'Here' : `${l.stopped ? '<small>Leaves in </small>' : ''}${left(away)}`}</p>
          <ol class="air-line">${seq.map((k, i) => i < lo || i >= lo + 11 ? '' : `<li class="${i < at || (l.stopped && i === at) ? 'past' : i === at ? 'next' : ''}"></li>`).join('')}</ol></div>${tally}${route}${seen1(t)}`);
      } else if (only !== 'both' && only !== 'PATH') { const n = outOf(only).length, b = only === 'WDW' ? outOf('DIB').length : 0, y = only === 'WDW' ? outOf('SKY').length : 0; put(card, `<div class="air-all"><p class="air-stop"><small>Right now</small><b>${!app.ready(only) ? 'Loading' : `${n} ${only === 'WDW' ? 'monorail' : only === 'SUB' ? 'subway train' : only === 'NJT' ? 'NJ Transit train' : only === 'BUS' ? 'NJ Transit bus' : only === 'TAXI' ? 'example taxi' : 'Metro-North train'}${n === 1 ? '' : only === 'BUS' ? 'es' : 's'}${b ? `, ${b} bus${b === 1 ? '' : 'es'}` : ''}${y ? `, ${y} Skyliner cabins` : ''}`}</b></p>${only === 'WDW' ? `<p class="air-hint">Walt Disney World, Florida. Trains follow typical times${n || b ? '' : '. Trains run from about 8:30 am to 11 pm'}</p>` : ''}</div>${seen1(t)}`); }
      else put(card, `<div class="air-all"><p class="air-stop"><small>Right now</small><b>${out.length} PATH train${out.length === 1 ? '' : 's'}</b></p>${wait.slice(0, innerHeight > innerWidth ? 2 : 3).map(x => `<p class="air-row" ${app.style(x.line)}><s></s><span>${esc(app.name(app.seq(x)[0]))} to ${esc(app.dest(x))}</span><b>${Math.max(1, Math.round((x.dep[0] - t) / 60))} min</b></p>`).join('')}</div>${seen1(t)}`);
      if (first && live) { first = false; return next(true); }
      if (!auto || app.sound.talking() || app.busy()) return; if (plan && t < plan.t1 + 4 && here && tr.no === plan.own) return; // it is about to stop
      if (GUESSING && age > 12 && (only === 'both' || only === 'PATH') && t - lastGame > GAME && play()) return;
      if (!here ? age > WIDE : age > LONGEST || (age > HOLD && !locate(tr, t).stopped && tr.arr[locate(tr, t).next] - t > 20) || !tr.then && t > tr.arr.at(-1) + 12) next();
    },
  };
  return api;
}
