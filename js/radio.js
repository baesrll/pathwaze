// AI radio: computer-made voices for a dispatcher and the trains, on a channel for each railroad, and Hudson, who listens, joins in and calls the dispatchers.
// Nothing is the railroads' own radio, and only one thing is made up: the monorail's breakdowns, which the small print on the page says. A train only calls in from where the map has it, and trouble is only
// reported when there is a service alert, or when more than one rider has seen something. Disney has no alerts to read, and its places are
// estimates: its channels pass on the real ride waits instead.
import { ME } from './cover.js';
import { CALLS } from './calls.js';
import { reading } from './alerts.js';
import { aside, calls, details, rows } from './why.js';
import { PARKS, STALE, rideOf, sorted } from './waits.js';
import { LINES as SAID } from './lines.js';
import { locate, LINES } from './trains.js';
import { about, lineClosed } from './stream.js';
import { HUBS } from './bus.js';
import { WHY, SLOW } from './breakdown.js';
import { RADIO, SLUMPS, TALL, chime, hail, hailShop, nudge, posture, rollCall } from './hail.js';

const AGAIN = 600, CLEAR = 240, MOST = 8, HAIL = 200, CHIME = 3, SAG = 330; // seconds before something is reported again, and between all-clears; how many alerts are kept on the air; how often Hudson calls a dispatcher himself, and after how many calls from the trains he joins in; how often he starts to slouch
const STOPPED = /(service|trains?)\b.{0,30}\bsuspend|suspend\w*\b.{0,30}\b(service|trains?)\b/i;
export const OVER = /\b(resum\w*|restored|normal service|back to normal|on schedule|has ended|cleared)\b/i;
export const place = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const WHAT = [[/planned|no scheduled|station notice|boarding/i, null], [/severe/i, 'severe'], [/part\w* suspend/i, 'part'], [/suspend/i, 'stop'], [/delay/i, 'delay'], [/rerout|detour/i, 'reroute'], [/skip/i, 'skip'], [/slow/i, 'slow'], [/local|express|reduced|multiple|change/i, 'change'], [/cancel/i, 'cancel']]; // what the MTA calls it, first match
// Who talks on each channel. d and v name the dispatcher and the train, c and t start their clips' names; who and at pick the clip for a train and for a stop.
const LIGHT = ['NJ_HBLR', 'NJ_NLR', 'NJ_RVLN'], way = x => x.path.split(':')[1];
export const CHANNELS = {
  PATH: { tab: 'PATH', d: 'PATH control', v: 'PATH train', c: 'pc', t: 'pt', who: (x, end) => 'pt-to-' + end, at: k => k, like: (o, x) => way(o) === way(x) },
  SUB: { tab: 'Subway', d: 'Subway control', v: 'Subway train', c: 'sc', t: 'st', who: x => 'st-line-' + x.line.slice(2), at: (k, name) => place(name(k)), like: (o, x) => way(o) === way(x) },
  NJT: { tab: 'NJ Transit', d: 'NJ Transit control', v: 'NJ Transit train', c: 'jc', t: 'jt', who: (x, end, name) => (LIGHT.includes(x.line) ? 'jt-lr-' : 'jt-to-') + place(name(end)), at: (k, name) => place(name(k)), like: (o, x) => way(o) === way(x) && LIGHT.includes(o.line) === LIGHT.includes(x.line) },
  BUS: { tab: 'NJ Transit buses', d: 'Bus control', v: 'NJ Transit bus', c: 'bc', t: 'bt', who: x => 'bt-route-' + LINES[x.line].badge, at: (k, name) => HUBS.find(([r]) => r.test(name(k)))?.[1], like: (o, x) => o.line === x.line && way(o) === way(x) },
  MN: { tab: 'Metro-North', d: 'Metro-North control', v: 'Metro-North train', c: 'mc', t: 'mt', who: (x, end, name) => 'mt-to-' + place(name(end)), at: (k, name) => place(name(k)), like: (o, x) => way(o) === way(x) },
  WDW: { tab: 'Monorail', d: 'Monorail control', v: 'Disney monorail', c: 'dc', t: 'dt', who: x => 'dt-' + String(x.no).toLowerCase(), at: (k, name) => place(name(k)), like: (o, x) => o.line === x.line && way(o) === way(x) && o.no !== x.no, far: true },
  DIB: { tab: 'Disney buses', d: 'Disney bus control', v: 'Disney bus', c: 'kc', t: 'kt', here: 'kt-here', who: (x, end, name) => 'kt-to-' + place(name(end)), at: (k, name) => place(name(k)), like: (o, x) => o.path === x.path, far: true },
};

// What there is to report on a railroad, worst first: { id, sys, turns, say, more, hot, go }. Null when the alerts can't be reached.
export function reported({ sys, alerts, riders, stops = [], t = Date.now() / 1000 }) {
  const out = [];
  const C = CHANNELS[sys], c = C.c, tell = (list, more) => ({ sys, turns: [[C.d, list], [C.v, [C.t + '-copy']]], ...more });
  for (const a of (alerts || [])) {
    const s = `${a.title} ${a.text}`; if (OVER.test(sys === 'SUB' ? a.title || '' : s)) continue; const d = details(a, stops), add = (list, hot, line) => out.push(tell([...list, ...calls(d, c, CALLS, k => C.at(k, x => stops.find(o => o[0] === x)[1]))], { id: s, hot, say: ['heard-' + (line || sys), ...(sys === 'SUB' && !hot ? [] : [reading(a)]), ...aside(d, SAID)], more: reading(a), info: rows(d, a.at, t), go: 'alerts' }));
    const what = k => c + '-' + k;
    if (sys === 'PATH') { const line = about(a); add([line ? 'pc-line-' + line : 'pc-all', what(STOPPED.test(s) ? 'stop' : /delay/i.test(s) ? 'delay' : 'alert')], /suspend/i.test(s), line); }
    else if (sys === 'NJT') { // most of its messages are planned work and station news: only trouble goes on the air
      const k = STOPPED.test(s) ? 'stop' : /cancel/i.test(s) ? 'cancel' : /delay|\bminutes? late|up to \d+ min/i.test(s) ? 'delay' : null, l = Object.keys(LINES).filter(x => LINES[x].sys === 'NJT' && `${a.lines} ${s}`.toLowerCase().includes(LINES[x].name.toLowerCase().replace(/ (line|branch)$/, ''))), line = l.length === 1 ? l[0] : null;
      if (k && !/\b(elevator|escalator|weekend|construction|beginning|effective)\b/i.test(s)) add([line ? 'jc-line-' + line : 'jc-all', what(k)], k === 'stop', line);
    } else {
      const k = WHAT.find(([r]) => r.test(a.kind || ''))?.[1]; if (!k || !CALLS[what(k)]) continue;
      if (sys === 'MN') { const line = about(a, true); add([line ? 'mc-line-' + line : 'mc-all', what(k)], /^(stop|part|severe)$/.test(k), line); continue; }
      const l = a.lines.map(x => x.slice(2)), known = l.length && l.length <= 3 && l.every(x => CALLS['sc-line-' + x]); add([...(known ? l.map((x, i) => (i ? 'sc-and-' : 'sc-line-') + x) : ['sc-many']), what(k)], lineClosed(a), known && l.length === 1 ? l[0] : null);
    }
  }
  out.sort((a, b) => b.hot - a.hot); out.length = Math.min(out.length, MOST);
  for (const r of riders) if (r.sys === sys && CALLS[`${c}-rep-${r.kind}`]) { // only what two people from different places have seen
    const near = r.stop && `${c}-at-${C.at(r.stop, () => r.name)}`, at = r.stop ? [CALLS[near] ? near : c + '-where'].filter(k => CALLS[k]) : [c + '-train'], to = sys === 'SUB' && !r.stop && CALLS['sc-line-' + r.line.slice(2)] ? ['sc-line-' + r.line.slice(2)] : r.urgent && CALLS[c + '-all'] ? [c + '-all'] : [];
    out.unshift(tell([...to, `${c}-rep-${r.kind}`, ...at], { id: 'r' + r.id, hot: r.urgent, say: ['heard-rider'], more: r.text + ', from riders', go: 'reports' }));
  }
  return out.sort((a, b) => b.hot - a.hot);
}

// What is new at the parks: a big ride that closed or opened again, and the longest line at each park. Real waits from Queue-Times.com, not alerts from Disney
const HALL = { WDW: ['M', 'E'], DIB: ['H', 'A'] }, KEEP = 1200;
export function parkNews({ sys, waits, changes = [], t }) {
  const C = CHANNELS[sys], c = C.c, out = [], item = (keys, more) => out.push({ sys, soft: true, turns: [[C.d, keys], [C.v, [C.t + '-copy']]], go: 'home', ...more });
  for (const k of HALL[sys] || []) {
    const p = waits?.[k]; if (!p || t - p.at > STALE) continue; const name = PARKS[k].name;
    for (const x of changes) if (x.park === k && t - x.t < KEEP) item([`${c}-${x.open ? 'open' : 'shut'}-${k}`], { id: `${x.open}${x.ride}${x.t}`, say: ['heard-park', `${x.open ? 'wdopen' : 'wdshut'}-${rideOf(x.ride)}`], more: `${x.ride} ${x.open ? 'is open again' : 'has closed for now'}`, info: [['Park', name], ['Wait', x.open ? `${p.rides.find(r => r[0] === x.ride)?.[1] ?? 0} min` : 'Closed']] });
    const l = sorted(p).open.filter(r => r[1] >= 10), top = l.find(r => SAID['wdlong-' + rideOf(r[0])]); if (l.length < 4 || top !== l[0]) continue; const long = [180, 120, 90, 60, 30, 0].find(m => top[1] > m || !m);
    item([`${c}-park-${k}`, `${c}-long-${long}`], { id: `w${k}${Math.floor(t / 1800)}`, say: ['heard-park', 'wdlong-' + rideOf(top[0]), ...(SAID['wdmin-' + top[1]] ? ['wdmin-' + top[1]] : [])], more: `Longest line: ${top[0]}, ${top[1]} min`, info: [['Park', name], ['Next longest', l.slice(1, 3).map(r => `${r[0]}, ${r[1]} min`).join('. ')]] });
  }
  return out;
}
// The big rides that closed or opened between two looks at the waits. When many change at once it is a park opening or closing for the day, not news
export function rideChanges(was, now, t) {
  const out = []; for (const k in PARKS) {
    const a = was?.[k], b = now?.[k]; if (!a && b?.day && t - b.at < STALE) { const l = b.rides.filter(([n, w]) => w === null && t - b.day.since[rideOf(n)] < KEEP && b.day.times[rideOf(n)] && SAID['wdshut-' + rideOf(n)]); if (l.length < 4) out.push(...l.map(([ride]) => ({ park: k, ride, open: false, t: b.day.since[rideOf(ride)] }))); } // the first look: what the diary says has just stopped
    if (!a || !b || b.at <= a.at || t - b.at > STALE) continue; const old = new Map(a.rides), l = b.rides.filter(([n, w]) => old.has(n) && (old.get(n) === null) !== (w === null) && SAID['wdshut-' + rideOf(n)]).map(([ride, w]) => ({ park: k, ride, open: w !== null, t }));
    if (l.length < 4 && b.rides.filter(r => r[1] > 0).length > 5) out.push(...l);
  } return out;
}

const SHOP = 'Shop dispatch';
// The calls about a breakdown, and Hudson talking with the dispatcher and the shop about it, each with the time it belongs to. asked: when someone here asked for it
export function downCalls(x, asked) {
  const C = CHANNELS.WDW, of = n => 'dt-' + n.toLowerCase(), call = (n, from, to, turns, more) => ({ id: `down${x.id}${n}`, n, from, to, sys: 'WDW', calm: true, say: [], turns: turns.map(([d, k]) => [[C.v, C.d, SHOP, ME.name][d], k]), more: `Monorail ${x.own} broke down`, info: [['Why', WHY[x.why][0]], ['Replacement', `Monorail ${x.spare}`], ['Help', 'The work tractor']], go: 'home', ...more });
  const S = x.shop, back = S.ret, low = x.own.toLowerCase(), n = Math.round(x.t1) % 3, mins = Math.round((x.tow.hook - x.tow.ts) / 60); // who talks: 0 a train, 1 the dispatcher, 2 the shop, 3 Hudson
  return [
    ...(asked ? [call('slow', asked, x.t1 - 6, [[0, [of(x.own), 'dt-slow']], [1, ['dc-watch']]], { more: `Monorail ${x.own} is about to break down` })] : []),
    call('stop', x.t1 + 2, x.t1 + 90, [[0, [of(x.own), 'dt-why-' + x.why]], [1, ['dc-wait']], [3, ['hud-okay']], [1, ['dc-fine' + (n ? n + 1 : '')]]], { hot: true, calm: false, say: ['mbwhy-' + x.why] }),
    call('tow', x.tow.ts - 4, x.tow.ts + 90, [[1, ['dc-tow']], [0, [x.tow.late ? 'dt-meet' : 'dt-tow']], ...(!x.tow.late && CALLS['dc-tow-' + mins] ? [[3, ['hud-long']], [1, ['dc-tow-' + mins]]] : [])], { say: ['mbsay-tractor'] }),
    call('sent', x.send - 6, x.send + 90, [[1, ['dc-send']], [2, ['sd-send-' + x.spare.toLowerCase()]], [0, [of(x.spare), 'dt-out']]]),
    x.tow.late ? call('limp', x.t2, x.t2 + 90, [[0, [of(x.own), 'dt-creep']], [1, ['dc-slow']]]) : call('hook', x.tow.hook, x.tow.hook + 90, [[0, ['dt-hook']], [1, ['dc-slow']]], { say: ['mbsay-hook'] }),
    call('in', x.inArr + 3, x.inArr + 100, [[0, [of(x.spare), 'dt-in']], [1, ['dc-moving']]]),
    call('shop', x.bDep - 4, x.bDep + 90, [[0, [of(x.own), 'dt-shop']], [1, ['dc-fix']], [3, ['hud-care']], [2, ['sd-always']]], { say: ['mbsay-pull'] }),
    // the shop: what was wrong, and later whether it goes back in service today
    call('look', S.look, S.look + 90, [[2, ['sd-here-' + low]], [3, ['hud-found']], [2, ['sd-why-' + x.why]], [3, ['hud-again']], [2, ['sd-call']]], { more: `Monorail ${x.own} is in the shop` }),
    call('call', S.call, S.call + 130, S.fate === 'back' ? [[2, ['sd-back-' + low]], [3, [n ? 'hud-great' : 'hud-quick']], [2, ['sd-room']], [1, ['dc-room']]] : S.fate === 'night' ? [[2, ['sd-night-' + low]], [2, ['sd-part']], [3, ['hud-well']]] : [[2, ['sd-ready-' + low]], [3, ['hud-nap']]], { more: `Monorail ${x.own}: ${outcome(x)}`, info: [['Why', WHY[x.why][0]]] }),
    ...(back ? [call('go', back.send - 4, back.send + 90, [[0, [of(x.own), 'dt-out']], [1, ['dc-copy3']]], { more: `Monorail ${x.own} is leaving the shop`, info: [['Takes over from', `Monorail ${back.rest}`]] }),
      call('again', back.inArr + 3, back.inArr + 100, [[0, [of(x.own), 'dt-in']], [3, ['hud-back']], [2, ['sd-yours']]], { more: `Monorail ${x.own} is back in service`, info: [['Going to rest', `Monorail ${back.rest}`]] })] : []),
  ].sort((a, b) => a.from - b.from);
}

// The calls about a small delay: when the train has to wait, and when it leaves
export function holdCalls(h, line) {
  const C = CHANNELS.WDW, of = 'dt-' + h.no.toLowerCase(), call = (n, from, to, turns, more) => ({ id: `hold${h.key}${n}`, n, from, to, sys: 'WDW', calm: true, say: [], turns: turns.map(([d, k]) => [[C.v, C.d, SHOP, ME.name][d], k]), more: `${line} delayed about ${Math.round(h.secs / 60)} min`, info: [['Why', SLOW[h.why][0]], ['Train', `Monorail ${h.no}`]], go: 'home', ...more });
  return [call('wait', h.a + 2, h.a + 70, [[0, [of, 'dt-hold-' + h.why]], [1, ['dc-hold']], ...(Math.round(h.a) % 2 ? [[3, ['hud-hold']]] : [])]), call('go', h.b + 3, h.b + 60, [[0, [of, 'dt-rolling']], [1, ['dc-rolling']]], { more: `Monorail ${h.no} is moving again` })];
}

export const outcome = x => ({ back: 'fixed, and going back in service', ready: 'fixed, and resting in the shop', night: 'not going back in service today' })[x.shop.fate];
// Hudson calls in himself. x: the breakdown he asks about, or null to ask how things are going
export function askCall(x, t, running, pick = Math.random) {
  const C = CHANNELS.WDW, S = x?.shop, own = x?.own.toLowerCase(), back = S?.ret, desk = !x || t < x.bEnd;
  const say = !x ? [[3, 'hud-hi'], ...(running ? [[1, 'dc-all-' + (1 + Math.floor(pick() * 3))], [3, 'hud-thanks']] : [[1, 'dc-closed'], [3, 'hud-night']])]
    : desk ? [[3, 'hud-any'], [1, 'dc-is-' + (t < (x.tow.late ? x.t2 : x.tow.hook) ? 'wait' : t < x.bArr ? (x.tow.late ? 'limp' : 'pull') : t < x.bDep ? 'off' : 'shop')], [3, 'hud-thanks']]
    : [[3, 'hud-how-' + own], ...(t < S.call ? [[2, 'sd-why-' + x.why], [2, 'sd-working']] : back ? [[2, t < back.send ? 'sd-back-' + own : t < back.inArr ? 'sd-road' : 'sd-run']] : [[2, S.fate === 'night' ? 'sd-tonight' : 'sd-rest']]), [3, 'hud-thanks']];
  return { id: 'ask' + t, sys: 'WDW', calm: true, say: [], turns: say.map(([d, k]) => [[C.v, C.d, SHOP, ME.name][d], [k]]), more: x ? `About Monorail ${x.own}` : ME.name + ' called the dispatcher', go: 'home' };
}

// A train calling in from where it is right now, with the dispatcher's answer
export function checkIn({ sys, trains, all, seq, name, not = [], t, pick = Math.random }) {
  const C = CHANNELS[sys], list = trains.map(x => {
    if (not.includes(x.id)) return null; const q = seq(x), l = locate(x, t), n = q.length - 1, who = C.who(x, q[n], name); if (!CALLS[who]) return null; let key, i;
    const say = (w, j) => { i = j; key = `${C.t}-${w}-${C.at(q[j], name)}`; return !!CALLS[key]; };
    const ok = l.stopped ? l.next != null && l.next < n && x.dep[l.next] - t > 1 && (say('now', l.next) || !l.next && x.dep[0] - t < 25 && say('go', 0))
      : t - x.dep[l.leg] < 20 && x.arr[l.next] - t > 12 && say('go', l.leg) || l.next === n && x.arr[n] - t > 12 && x.arr[n] - t < 75 && say('near', n);
    return ok ? { x, i, k: q[i], who: C.here && i === n ? C.here : who, key } : null;
  }).filter(Boolean); if (!list.length) return null;
  const { x, i, k, who, key } = list[Math.floor(pick() * list.length)], c = C.c; let gap = 1e9;
  if (!key.includes('-near-')) for (const o of all) { if (o.id === x.id || (o.sys || 'PATH') !== sys || !C.like(o, x)) continue; const j = seq(o).indexOf(k); if (j >= 0 && j < seq(o).length - 1) { const d = o.dep[j] - x.dep[i]; if (d > 30 && d < gap) gap = d; } }
  const m = Math.round(gap / 60), behind = m <= 12 ? m : [15, 20, 30, 40, 60].find(v => Math.abs(m - v) <= v / 8), back = CALLS[`${c}-gap-${behind}`] && pick() < .65 ? `${c}-gap-${behind}` : `${c}-copy${1 + Math.floor(pick() * 3)}`;
  return { id: x.id, sys, turns: [[C.v, [who, key]], [C.d, [back]]], train: x.id };
}
export const wording = keys => keys.map(k => (CALLS[k] || SAID[k])[0]).join(' ');

export function createRadio(app, bot, sound) { // see main.js for what it is given
  let on = false, working = false, since = 0, next = 0, quiet = 0, clear = 0, turn = 0, used = [], first = 0, hailed = 0, heard = 0; const lastCall = {}; const told = new Map(), known = new Set(), { now } = app;
  const picks = {}, able = () => Object.keys(CHANNELS).filter(app.tuned), channel = () => { const k = picks[app.page()] ?? app.page(); return CHANNELS[k] ? k : 'all'; }; // each page starts on its own railroad's channel
  const channels = () => { const k = app.streaming() ? 'all' : channel(); return able().filter(s => k === 'all' || k === s); }, news = s => CHANNELS[s].far ? [...(s === 'WDW' && !app.streaming() ? app.down() : []), ...parkNews({ sys: s, t: now(), ...app.parks() })] : reported({ sys: s, alerts: app.alerts(s), riders: app.riders(), stops: app.stops(s), t: now() });
  let page = null; const ready = () => { for (const s of channels()) sound.tuneIn(CHANNELS[s].t + '-copy'); }; // have the voices ready
  const secs = turns => turns.reduce((n, [, k]) => n + k.reduce((a, x) => a + (CALLS[x] || SAID[x])[1] + .1, .6), 0);
  function note(c, at) { // at: only this turn, as it is said
    const t = now(), list = at == null ? c.turns : [c.turns[at]]; for (const [who, keys] of list) api.log.push({ t, sys: c.sys, who, text: wording(keys), hot: !!c.say && !c.soft && !c.plain, train: who === CHANNELS[c.sys].v && keys === c.turns[0][1] ? c.train : undefined });
    if (c.more && !at) Object.assign(api.log.at(-list.length), { more: c.more, info: c.info, go: c.go }); api.log = api.log.slice(-12); app.changed();
  }
  const said = k => CALLS[k] || SAID[k]; // his mom's lines are with Hudson's own
  async function air(c) { if (!c.plain) note(c); return bot.radio(c.turns.map(([who, keys], i) => { const near = !RADIO(keys[0]); return { who, text: wording(keys), secs: secs([[who, keys]]) - .6, own: near, mom: keys[0].startsWith('mom-'), slump: SLUMPS.test(keys[0]), tall: TALL.test(keys[0]), play: () => (c.plain && note(c, i), near ? sound.speak(keys[0]).then(late => ({ late, secs: said(keys[0])[1] })) : sound.transmit(keys, c.sys)) }; })); }
  // Hudson tells everyone what was reported, in his own words
  async function explain(due, mine) { for (const [i, k] of due.say.entries()) if (SAID[k] && !(await bot.say(k, SAID[due.say[i + 1]] ? null : due.say[i + 1]) && mine())) return false; return true; }
  // A call he makes himself. k: a channel, SHOP, or ALL for a radio check with everyone
  function making(k) {
    if (k === 'ALL') return rollCall(CHANNELS); if (k === 'SHOP') { const x = app.asks(true); return x?.shop ? hail({ sys: 'WDW', C: CHANNELS.WDW, base: x.shop }) : hailShop(!!x, app.mom()); }
    const f = app.facts(k), t = now(), l = parkNews({ sys: k, t, ...app.parks() }).filter(x => x.id.startsWith('w')), told = k === 'BUS' || CHANNELS[k].far ? null : reported({ sys: k, alerts: app.alerts(k), riders: app.riders(), stops: app.stops(k), t })[0];
    return hail({ sys: k, C: CHANNELS[k], mom: app.mom(), ...f, item: told, line: k === 'DIB' && l.length ? l[Math.floor(Math.random() * l.length)].turns[0][1] : null, base: k === 'WDW' ? app.asks() : null });
  }
  const latest = l => l.slice().sort((a, b) => (lastCall[a] || 0) - (lastCall[b] || 0))[0]; // who he hasn't talked to for the longest time
  async function talk(c, k) { // the call, and then what he has to tell about it
    hailed = lastCall[k] = now(); const mine = turn, ok = await air(c); hailed = now(); if (!ok || turn !== mine || !c.item) return ok; told.set(c.item.id, now()); if (known.has(c.item.id)) return true; known.add(c.item.id); bot.mood(c.item.hot); await explain(c.item, () => turn === mine); if (turn === mine) bot.mood(false); return turn === mine;
  }
  let sagged = 0; const sag = async c => { const mine = turn; bot.show(); bot.slump(1); await new Promise(r => setTimeout(r, 3200)); if (turn !== mine) return bot.slump(0), false; return air(c); }; // first he slowly slides down, for everyone to see
  async function step() {
    if (!on || working || document.hidden) return; const t = now(); if (!app.free() || bot.busy() || sound.talking()) return void (quiet = t); if (t - quiet < 1.4) return;
    if (page !== app.page()) { page = app.page(); used = []; next = Math.min(next, t + 3); ready(); } // another railroad's page, so another channel
    const list = channels(); if (!list.length) return; const items = list.flatMap(news), due = items.find(x => t - (told.get(x.id) ?? -1e9) > AGAIN), mine = turn;
    if (due && t >= first) {
      let extra = []; const fresh = !known.has(due.id), late = t - since > 60, react = fresh && (late || known.size < 3), call = react && !due.calm ? chime(due, CHANNELS[due.sys], app.mom()) : due, room = app.room(); if (room < secs(call.turns) + (react ? 12 : 1)) return; working = true;
      try {
        if (react && late && !due.soft && !due.calm) await bot.say('radio-wait'); if (turn !== mine) return; if (!await air(call)) return; told.set(due.id, now()); known.add(due.id); if (turn === mine) extra = app.aired?.(due, react) || []; first = now() + 5;
        if (react && turn === mine) { bot.mood(due.hot); await explain(due, () => turn === mine); for (const [k, n] of extra) if (turn !== mine || !(await bot.say(k, n))) break; if (turn === mine) bot.mood(false); }
      } finally { working = false; next = Math.max(next, now() + 6); }
      return;
    }
    if (!items.length && t - clear > CLEAR && list.every(s => app.alerts(s)) && app.room() > 5) { clear = t; working = true; try { await bot.say('radio-clear'); } finally { working = false; } return; } // only when the alerts have really been read
    if (t > next && !app.streaming() && t - hailed > HAIL && t - since > 60) { const k = latest(list), c = making(k); if (app.room() > secs(c.turns) + 2) { working = true; try { await talk(c, k); } finally { working = false; next = now() + app.pace(); } return; } } // in the stream the show decides when
    if (t > next && !ME.sub && !app.streaming() && t - since > 90 && t - sagged > SAG && t - hailed > 40) { const s = list[Math.floor(Math.random() * list.length)], c = posture(s, CHANNELS[s], app.mom()); if (app.room() > secs(c.turns) + 6) { sagged = t; working = true; try { await sag(c); } finally { working = false; next = now() + app.pace(); } return; } }
    if (t < next) return; const s = list[Math.floor(Math.random() * list.length)], c = checkIn({ sys: s, trains: app.trains(s), all: app.all(), seq: app.seq, name: app.name, not: used, t }); if (!c) { next = t + 2; return; } if (app.room() < secs(c.turns) + 1.5) return; let call = c; if (++heard % CHIME === 0) { call = chime(c, CHANNELS[s], app.mom()); if (app.room() < secs(call.turns) + 1.5) call = c; }
    working = true; used = [...used, c.id].slice(-8); try { await air(call); } finally { working = false; next = now() + app.pace(); }
  }
  setInterval(step, 350);
  const api = {
    // Something is waiting to go out and there is time for it, so Hudson holds his own news back.
    waiting() {
      if (!on || !app.free()) return false; if (working) return true; const t = now(), list = channels(); if (!list.length || t < first) return false;
      const due = list.flatMap(news).find(x => t - (told.get(x.id) ?? -1e9) > AGAIN); return due ? app.room() > secs(due.turns) + 14 : t > next && t < next + 9 && app.room() > 12;
    },
    log: [], on: () => on, channel, items: () => channels().flatMap(news), reached: () => channels().every(s => app.alerts(s)),
    tune(k) { picks[app.page()] = k; turn++; used = []; if (on) { bot.quiet(); next = now() + 1; } ready(); },
    told: id => told.has(id), // has it been on the air?
    async call(c) { working = true; try { return await air(c); } finally { working = false; next = Math.max(next, now() + 6); } }, // one call, even while the radio is off
    async hail(k) { bot.quiet(); turn++; working = true; try { return await talk(making(k), k); } finally { working = false; next = Math.max(next, now() + 6); } }, // Hudson calls a dispatcher, now
    async nudge(k) { working = true; try { return await air(nudge(k, CHANNELS[k], app.mom())); } finally { working = false; next = Math.max(next, now() + 6); } }, // back to work, Hudson
    async posture(k) { const shop = k === 'SHOP', c = posture(shop ? 'WDW' : k, CHANNELS[shop ? 'WDW' : k], app.mom(), shop); bot.quiet(); turn++; sagged = now(); working = true; try { return await sag(c); } finally { working = false; next = Math.max(next, now() + 6); } }, // stand up tall, Hudson
    skip(id) { known.add(id); told.set(id, now()); }, // Hudson has just told everyone about it himself
    async start() { if (on) return; on = true; working = false; turn++; const t = now(); since = t; hailed = t - HAIL + 60; sagged = t - SAG + 140; heard = 0; next = t + 3; clear = t - CLEAR + 25; first = t + 2; quiet = t; told.clear(); known.clear(); used = []; bot.show(); bot.headset(true); ready(); const mine = turn; working = true; try { for (let i = 0; bot.busy() && turn === mine && i < 50; i++) await new Promise(r => setTimeout(r, 200)); if (turn === mine && !bot.busy()) await bot.say(channels().every(s => CHANNELS[s].far) ? 'radio-fla' : channels().includes('BUS') && channels().length === 1 ? 'radio-list' : 'radio-on'); } finally { if (turn === mine) working = false; } }, // after what he was saying
    stop() { if (!on) return; on = false; turn++; working = false; bot.quiet(); bot.mood(false); bot.headset(false); app.changed(); },
  };
  return api;
}
