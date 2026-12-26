import { WRAPS, merryTime } from './merry.js';
import { monorail, novaDay, merryOn, TRAINS, NEW, ALL, PLACE, inResort, fromGPS, hours, serviceDay, utcOf, newOut, newNext, parksAt, hoursWords, monoHours, posted } from './monorail.js';
import { disneyBuses } from './disbus.js';
import { THEMES } from './busart.js';
import { BLOOPERS, TAKES } from './bloopers.js';
import './sparkle.js';
import { setVoice, counting, isOn as newYears, nightLine } from './newyear.js';
import { banter, guests, ASK } from './mom.js';
import { ME, due as hostDue, takeOver, phone as fromAfar, postcard, placeName } from './cover.js';
import { duet } from './duo.js';
import { parades, passing, place as inParade, shot as paradeShot, OWN as MARCH, secs as paradeSecs, units as inLine, floatsOf } from './parade.js';
import { raceDay, LANES, laneAt, plan as racePlan, PLACES, TIME as RACE, AFTER, LAP } from './race.js';
import { santaAt, season as santaDay } from './santa.js';
import { PARKS as RIDES, CREDIT, STALE, sorted, rideOf } from './waits.js';
import { MAP as CRIMEMAP, OLD as CALLSOLD, PAGE as SHERIFF, area as areaOf, callWords, label as callKind, oneCall, openNow, recent } from './deputies.js';
import { SIGHTS, PARK, clipOf } from './parks.js';
import { createScene, along } from './scene.js';
import { KINDS, portrait } from './cars.js';
import { LINES, WALKS, scheduled, reconstruct, locate, glide, visible, options, TINTS } from './trains.js';
import { metroNorth, mergeLive, dayStart } from './mnr.js';
import { subway } from './subway.js';
import { njTransit, mergeReports, cancelled } from './njt.js';
import { njBuses } from './bus.js';
import { createSound } from './sound.js';
import { SITE, CHANNEL } from './feeds.js';
import { RAIL, page as pageOf, has, address, heading, find } from './pages.js';
import { createBot, FACE } from './bot.js';
import { createHost } from './host.js';
import { OUTFITS, today, newYork } from './outfits.js';
import { createStream } from './stream.js';
import { createRadio, rideChanges, downCalls, holdCalls, askCall, outcome, CHANNELS } from './radio.js';
import { digAll, digWords, rideWords, downWords, rideFacts, totalOf, about as rideAbout, ago as lasting, LEVELS } from './rides.js';
import { RIDE } from './ridefacts.js';
import { createRideAlong } from './ridealong.js';
import { runOf } from './rideruns.js';
import { createBreaking } from './breaking.js';
import { details, rows } from './why.js';
import { KINDS as SEEN } from './reports.js';
import { createRiders, icon } from './riders.js';
import { bustle } from './people.js';
import { taxis } from './cab.js';
import { tonight, showing, compose, VIEW, OVER, OWN, FINALE } from './fireworks.js';
import { skyliner, COLORS } from './skyliner.js';
import { WHY, SLOW, MADE } from './breakdown.js';
import { incidents, onScene, ACTIVE } from './active.js';
import { slot, factAt, textOf } from './facts.js';
import { LINES as SAID } from './lines.js';
import { createDaily } from './daily.js';
import { ask as askRelay, poll, alerts, pollMetroNorth, pollSubway, pollNJT, pollBuses, pollWaits, pollCalls, pollX, njtAlerts, mtaAlerts } from './feed.js';

const FLORIDA = s => s === 'WDW' || s === 'DIB' || s === 'SKY', BUSES = s => s === 'BUS' || s === 'DIB' || s === 'TAXI', ride = s => (s === 'TAXI' ? 'taxi' : s === 'SKY' ? 'cabin' : BUSES(s) ? 'bus' : 'train'); // Disney's monorail, buses and gondolas, and everything that drives on the street

const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const $ = id => document.getElementById(id), now = () => Date.now() / 1000;
const calm = matchMedia('(prefers-reduced-motion: reduce)'), phone = matchMedia('(max-width:720px)');
const clock = t => new Date(t * 1000).toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });
const mins = s => s < 45 ? 'Now' : `${Math.max(1, Math.floor(s / 60))}<small> min</small>`;
const style = line => { const [a, b] = LINES[line].colors; return `style="--c1:${a}${b ? `;--c2:${b}` : ''}${LINES[line].on ? `;--on:${LINES[line].on}` : ''}"`; };

/* ---------- load ---------- */
let bytes = 0;
const rest = s => new Promise(ok => setTimeout(ok, s * 1000));
async function load(name) { // a poor connection gets a few tries, further and further apart
  for (let n = 0; ; n++) try { return await load1(name); } catch (e) { if (n > 4) throw e; console.warn(`${name}: ${e.message}, trying again`); await rest(Math.min(20, 1.5 * 2 ** n)); }
}
async function load1(name) {
  const stop = new AbortController(); let idle; const alive = () => { clearTimeout(idle); idle = setTimeout(() => stop.abort(), 20000); }; alive(); // nothing at all for 20 seconds: ask again
  try {
    const r = await fetch(`data/${name}.json`, { signal: stop.signal }); if (!r.ok) throw new Error('answered ' + r.status);
    const parts = [], rd = r.body.getReader();
    for (;;) { const { done, value } = await rd.read(); if (done) break; alive(); parts.push(value); bytes += value.length; const el = $('load'); if (el) el.textContent = Math.round(bytes / 1024) + ' KB'; }
    return JSON.parse(await new Blob(parts).text());
  } finally { clearTimeout(idle); }
}
async function start() {
  let hosting = 'auto'; { const q = new URLSearchParams(location.search).get('host'); try { hosting = localStorage.getItem('pathwaze-hosting') || 'auto'; } catch {} if (['auto', 'hudson', 'brooks'].includes(q)) hosting = q; }
  if (hostDue(hosting, now())) await takeOver(true).catch(e => console.warn(e.message));
  const [net, ground, streets, buildings] = await Promise.all(['network', 'ground', 'streets', 'buildings'].map(load));
  const ST = net.stations, seqs = Object.fromEntries(Object.entries(net.paths).map(([k, p]) => [k, p.seq]));
  const scene = createScene($('map'), net, { ground, streets, buildings }), { view, goal } = scene;
  const end = tr => ST[seqs[tr.path].at(-1)].name, dest = tr => end(tr) + (tr.line === 'JSQ_33_HOB' ? ' via Hoboken' : '');

  /* ---------- trains: live when a feed answers, otherwise the typical timetable ---------- */
  let live = [], events = null, liveAt = 0, sched = [], schedAt = 0, trains = [], future = [];
  let mn = null, mnBase = [], mnNow = [], mnFeed = null, mnFeedAt = 0, mnDirty = true, mnState = 'loading'; // Metro-North, once its map has loaded
  const mnLive = () => !!mnFeed && now() - mnFeedAt < 150;
  let sub = null, subNow = [], subFeed = null, subFeedAt = 0, subDirty = true, subState = 'loading'; // the subway, likewise
  let nj = null, njNow = [], njFeed = null, njFeedAt = 0, njDirty = true, njState = 'loading'; // NJ Transit, likewise
  let buses = null, busNow = [], busFeed = null, busFeedAt = 0, busDirty = true, busState = 'loading'; // its buses, only once someone opens their tab or starts a stream
  let busHits = 0; // how many of the buses drawn have a live report
  const busFresh = () => !!busFeed && now() - busFeedAt < 150, busLive = () => busFresh() && busHits > 0, onBus = () => !!buses && (stream.on() ? stream.only() === 'both' || stream.only() === 'BUS' : sys === 'BUS' || tracked?.sys === 'BUS'), onCab = () => !!cabs && (stream.on() ? stream.only() === 'both' || stream.only() === 'TAXI' : sys === 'TAXI' || tracked?.sys === 'TAXI'); // worked out only while someone is looking at them, or a stream may go to one
  let cabs = null, cabState = 'waiting', cabRank = []; // New York's yellow taxis, once someone wants them
  const njLive = () => !!njFeed && now() - njFeedAt < 150;
  const APP = !!globalThis.Capacitor, WEB = /^https?:$/.test(location.protocol) && !APP && (() => { try { return self === self.top; } catch { return false; } })(); // WEB: the address bar is ours. Apps and previews have the same pages without addresses
  const OWNPAGES = [['disney-rides', 'Disney Rides'], ['disney-recap', 'Disney Recap']], pageTo = to => (WEB ? '/' : SITE + '/') + to, BLANK = WEB ? '' : ' target="_blank" rel="noopener"'; // these two are pages of their own, only on the website
  const query = new URLSearchParams(location.search), asked0 = query.get('station') || query.get('platform'), leftAt = (() => { try { return !WEB && RAIL.find(p => p.sys === localStorage.getItem('pathwaze-page'))?.sys; } catch {} })(), // with no address to go by, an app opens where it was left
    first = WEB && find(location.pathname) || { sys: leftAt || 'ALL', name: 'home' };
  let sys = asked0 && first.sys === 'ALL' ? 'PATH' : first.sys; const far = () => FLORIDA(sys); // the page: a railroad, or ALL. And whether that is one in Florida
  const seenNow = () => !stream.on() ? sys : far() ? 'FLA' : ['BUS', 'TAXI'].includes(stream.only()) && mode.name !== 'station' ? stream.only() : tracked?.sys === 'TAXI' && mode.name === 'train' ? 'TAXI' : tracked?.sys === 'BUS' && mode.name === 'train' ? 'NY' : 'ALL'; // what is on the map: one railroad, ALL of New York without the buses, NY with them (a stream riding one), or FLA, all of Disney
  const shows = s => { s ||= 'PATH'; const k = seenNow(); return k === 'ALL' ? !FLORIDA(s) && s !== 'BUS' && s !== 'TAXI' : k === 'NY' ? !FLORIDA(s) && s !== 'TAXI' : k === 'FLA' ? FLORIDA(s) : s === k; };
  let wanted = asked0 ? { station: asked0, platform: query.has('platform') } : query.has('line') ? { line: query.get('line') } : null; // what the address asks for, until its railroad has loaded
  let mono = null, monoState = 'waiting'; // Walt Disney World's monorail, always estimated
  let dis = null, sky = null, disState = 'waiting'; // and its buses and gondolas, once someone wants them
  const subLive = () => !!subFeed && now() - subFeedAt < 150;
  const spotter = { track: p => scene.paths[p], xy: (la, lo) => [(lo - net.origin[1]) * 111320 * Math.cos(net.origin[0] * Math.PI / 180), (la - net.origin[0]) * 110950] };
  function refresh() {
    const t = now();
    if (t - schedAt > 60) { sched = scheduled(t - 60, t + 7200); schedAt = t; mnDirty = subDirty = njDirty = busDirty = true; }
    if (mn && mnDirty) { mnBase = mn.between(t - 60, t + 14400); mnNow = mnLive() ? mergeLive(mnBase, mnFeed, mn, Math.min(t, mnFeedAt + 1), spotter).trains : mnBase; mnDirty = false; }
    if (nj && njDirty) { njNow = nj.between(t - 60, t + 14400); if (njLive()) njNow = mergeReports(njNow, njFeed.rows, spotter, Math.min(t, njFeedAt + 1)).trains; if (njNotices?.length) { const off = cancelled(njNotices.map(a => a.text)); njNow = njNow.filter(x => x.live || !off.has(x.no)); } njDirty = false; }
    const road = onBus(); if (road && busDirty) { busNow = buses.between(t - 60, t + 5400); busHits = 0; if (busFresh()) ({ trains: busNow, matched: busHits } = buses.merge(busNow, busFeed.trains, spotter, Math.min(t, busFeedAt + 1))); busDirty = false; }
    if (sub && subDirty) {
      subNow = sub.between(t - 60, t + 10800); if (subLive()) { subNow = sub.merge(subNow, subFeed, Math.min(t, subFeedAt + 1)).trains; for (const x of subNow) if (x.path[0] === 'D') { seqs[x.path] = sub.seqs[x.path]; sub.track(sub.info[x.path]); } }
      subDirty = false;
    }
    const on = events && t - liveAt < 120;
    if (on) {
      live = reconstruct(events, seqs, t, live);
      const last = {}; for (const x of live) last[x.path] = Math.max(last[x.path] ?? 0, x.v);
      future = live.concat(sched.filter(x => x.v > Math.max(last[x.path] ?? 0, t) + 240)); trains = live;
    } else { live = []; future = trains = sched; }
    if (mn) { trains = trains.concat(mnNow); future = future.concat(mnNow); } if (nj) { trains = trains.concat(njNow); future = future.concat(njNow); } if (road) { trains = trains.concat(busNow); future = future.concat(busNow); } if (sub) { trains = trains.concat(subNow); future = future.concat(subNow); } if (mono) { const l = mono.between(t - 60, t + 10800); trains = trains.concat(l); future = future.concat(l); }
    if (dis && (far() || tracked?.sys === 'DIB')) { const l = dis.between(t - 60, t + 7200); trains = trains.concat(l); future = future.concat(l); }
    if (sky && (far() || tracked?.sys === 'SKY')) { const l = sky.between(t - 60, t + 7200); trains = trains.concat(l); future = future.concat(l); }
    if (onCab()) { const l = cabs.between(t - 60, t + 2700); trains = trains.concat(l); future = future.concat(l); }
    const s = $('status'), real = { SUB: subLive(), MN: mnLive(), NJT: njLive(), BUS: busLive(), TAXI: false, WDW: false, DIB: false, SKY: false }[sys] ?? !!on; s.classList.toggle('live', real); $('state').textContent = !far() ? (real ? 'Live' : 'Estimated') : waitsLive() ? 'Live waits' : 'Typical'; if (far()) s.classList.toggle('live', waitsLive());
    $('clock').innerHTML = `<b>${clock(t).replace(' ', '</b> <span>')}</span>`;
    $('date').textContent = new Date(t * 1000).toLocaleDateString('en-US', { timeZone: 'America/New_York', weekday: 'long', month: 'long', day: 'numeric' });
  }
  // Ask for something over and over. Whatever goes wrong, it asks again; and at once when the computer wakes up, the tab comes back or the internet does
  const asking1 = [];
  function repeat(ask, gap) { // ask() resolves to false when there was no answer, or nothing to ask for
    let timer, busy = false, at = 0;
    const run = async () => { clearTimeout(timer); if (busy) return; busy = true; try { if (!document.hidden && await ask() !== false) at = now(); } catch (e) { console.warn(e.message); } busy = false; clearTimeout(timer); timer = setTimeout(run, gap() * 1000); };
    asking1.push(() => { if (timer && now() - at > 20) run(); }); return run;
  }
  const askNow = () => { if (!document.hidden) for (const f of asking1) f(); };
  document.addEventListener('visibilitychange', askNow); for (const e of ['online', 'pageshow']) addEventListener(e, askNow);
  const pull = repeat(async () => { const e = await poll(); if (!e) return false; events = e; liveAt = now(); refresh(); }, () => events && now() - liveAt < 120 ? 15 : 45);
  const pullMN = repeat(async () => { const f = await pollMetroNorth(); if (f) { mnFeed = f; mnFeedAt = now(); mnDirty = true; refresh(); } else if (!mnLive()) mnDirty = true; return !!f; }, () => mnLive() ? 20 : 60);
  const pullNJ = repeat(async () => { const f = await pollNJT(); if (f?.rows) { njFeed = f; njFeedAt = now(); njDirty = true; refresh(); } else if (!njLive()) njDirty = true; return !!f; }, () => njLive() ? 15 : 120);
  const pullBuses = repeat(async () => { if (!onBus()) return false; const f = await pollBuses(); if (f?.trains.length) { busFeed = f; busFeedAt = now(); busDirty = true; refresh(); } return !!f; }, () => busFresh() ? 20 : 60);
  const pullSub = repeat(async () => { const f = await pollSubway(); if (f) { subFeed = f; subFeedAt = now(); subDirty = true; refresh(); if (!tracked) recall(); } else if (!subLive()) subDirty = true; return !!f; }, () => subLive() ? 25 : 60);

  let notices = null, mnNotices = null, subNotices = null, njNotices = null;
  // The tracked train outlives the panel view: it stays marked while you look at other things, and across a reload.
  let tracked = null;
  const recall = () => { try { const k = JSON.parse(localStorage.getItem('pathwaze-track')); if (seqs[k.path] && k.arr.length === seqs[k.path].length && k.arr.at(-1) > now()) tracked = k; } catch {} };
  recall();
  const keep = () => { try { tracked ? localStorage.setItem('pathwaze-track', JSON.stringify(tracked)) : localStorage.removeItem('pathwaze-track'); } catch {} };
  function resolve() { // the feed has no train numbers, so match again by path and timing if the id is gone
    if (!tracked) return;
    const same = future.find(x => x.id === tracked.id) || future.filter(x => x.path === tracked.path && Math.abs(x.v - tracked.v) < 300).sort((a, b) => Math.abs(a.v - tracked.v) - Math.abs(b.v - tracked.v))[0];
    tracked.lost = !same; if (same) tracked = { ...same, lost: false }; keep();
  }
  const done = tr => !tr.then && now() > (tr.end || tr.arr.at(-1) + 40);
  function carryOn() { // a monorail goes straight into its next lap: stay with it
    while (tracked?.then && now() >= tracked.end) { const n = future.find(x => x.id === tracked.then); if (!n) return; long.set(n.id, long.get(tracked.id)); tracked = { ...n, lost: false }; keep(); }
  }
  const pullAlerts = repeat(async () => { [notices, mnNotices, subNotices, njNotices] = await Promise.all([alerts(), mn ? mtaAlerts('mnr-alerts') : null, sub ? mtaAlerts('subway-alerts') : null, nj ? njtAlerts() : null]); njDirty = true; }, () => notices || mnNotices || subNotices ? 90 : 300);

  /* ---------- riders' reports ---------- */
  const riders = createRiders({ now, keen: () => /report|station|train/.test(mode.name) && !document.hidden, change: fresh => { if (mono?.know(riders.spotted())) refresh(); $('say').hidden = riders?.state() !== 'ready' || MUTE(sys); if (fresh) layout(); if (html) render(); } });
  const MUTE = s => BUSES(s) || s === 'SKY'; // nobody can report from these
  const kind = l => LINES[l].sys === 'WDW' ? 'monorail' : LINES[l].sys === 'SUB' ? LINES[l].name : `${NAME[sysOf(l)]} train`; // "A train", "PATH train"
  // where a report is: the words for it and what to open. Nothing until that railroad's map has loaded.
  function spotOf(r) {
    if (r.s) return ST[r.s] && { name: ST[r.s].name, at: NAME[ST[r.s].sys || 'PATH'], stop: r.s, sys: ST[r.s].sys || 'PATH' }; if (!ST[r.t.e] || !ST[r.t.x]) return null;
    const x = riders.train(r, trains) || (tracked && riders.train(r, [tracked])); return { name: `${kind(r.t.l)} to ${ST[r.t.e].name}`, at: `Near ${ST[r.t.x].name} when reported`, near: ST[r.t.x].name, line: r.t.l, train: x?.id, sys: sysOf(r.t.l) };
  }
  const here2 = r => { const p = spotOf(r); return p && shows(p.sys); }; // reports from the railroad being looked at
  const seenAt = (k, tr) => riders.all().filter(r => k ? r.s === k : r.t && riders.train(r, [tr]));
  const ago = s => s < 90 ? 'Just now' : s < 5400 ? `${Math.round(s / 60)} min ago` : `${Math.round(s / 3600)} hours ago`;
  const reportRow = (r, place) => {
    const K = SEEN[r.kind], p = spotOf(r), I = riders.said(r.id); if (!p) return ''; const go = p.stop ? `data-stop="${p.stop}"` : p.train ? `data-train="${p.train}"` : '';
    return `<div class="rep${K.urgent ? ' hot' : ''}"><i>${icon(r.kind)}</i><span><b>${K.name}</b>${place ? (go ? `<button class="link" ${go} data-k="g${r.id}">${p.name}</button>` : `<small>${p.name}</small>`) + `<small>${p.at}</small>` : ''}<small>${ago(riders.age(r))}${r.n > 1 ? `, seen by ${r.n} people` : ', by one person'}</small></span>
      <div>${I === 'mine' && r.n < 2 ? `<button data-vote="no" data-id="${r.id}" data-k="n${r.id}">Take back</button>` : `<button data-vote="yes" data-id="${r.id}" data-k="y${r.id}" aria-pressed="${I === 'yes' || I === 'mine'}">Still there</button><button data-vote="no" data-id="${r.id}" data-k="n${r.id}" aria-pressed="${I === 'no'}">It’s gone</button>`}</div></div>`;
  };
  const seenHere = (k, tr) => riders.state() !== 'ready' ? '' : `<div class="reps">${seenAt(k, tr).map(r => reportRow(r)).join('')}<button class="act say" data-say="${k ? 's:' + k : 't'}" data-k="say">Report something ${k ? 'here' : 'on this train'}</button></div>`;
  const seenCard = () => { if (riders.state() !== 'ready') return ''; const l = riders.all().filter(here2); return `<section class="card reps"><h2>Rider reports</h2><p class="note">${l.length ? 'What people on the trains are seeing.' : 'Nothing reported right now. See something on your trip? Let everyone know.'}</p>${l.slice(0, 3).map(r => reportRow(r, true)).join('')}${l.length > 3 ? `<button class="link" data-go="reports" data-k="reps">See all ${l.length}</button>` : ''}<button class="act say" data-say data-k="say">Report something</button></section>`; };
  let said = false; // a report is on its way
  const place = a => a.s ? `At ${ST[a.s].name}` : `On the ${kind(a.t.line)} to ${end(a.t)}`;
  async function sendReport() {
    if (said || !mode.at || !mode.kind) return; const { at, kind: k } = mode, t = now(); let x = { kind: k }; said = true; mode.wrong = ''; render(true);
    if (at.s) x.s = at.s; else { const tr = tracked?.id === at.t.id ? tracked : future.find(o => o.id === at.t.id) || at.t, q = seqs[tr.path]; x.t = { l: tr.line, d: tr.path.split(':')[1], v: tr.v, e: q.at(-1), x: q[locate(tr, t).next] }; }
    const r = await riders.send(x); said = false; if (r === 'ok') { if (at.s) toStation(at.s, true); else if (tracked) toTrain(tracked.id); else go('reports'); return hint('Thank you! Everyone can see your report now', 5000); }
    if (mode.name === 'report') { mode.wrong = { busy: 'You’ve sent a lot in the last few minutes. Try again in ten minutes.', full: 'There are too many reports right now. Try again later.' }[r] || 'That didn’t go through. Check your connection and try again.'; render(true); }
  }
  async function vote(b) { const { id, vote: v } = b.dataset; if (b.getAttribute('aria-pressed') === 'true') return; b.disabled = true; const r = await riders.vote(id, v === 'yes'); b.disabled = false; hint({ ok: v === 'yes' ? 'Thanks for checking' : 'Thanks for letting everyone know', gone: 'That report has already gone', busy: 'That’s a lot at once. Try again in a few minutes' }[r] || 'That didn’t go through. Try again', 3500); if (r === 'gone') riders.pull(); render(true); }
  const report = at => go('report', at ? { at } : {}); $('say').onclick = () => report(mode.name === 'train' && tracked && tracked.sys !== 'WDW' && !MUTE(tracked.sys) && !done(tracked) ? { t: tracked } : mode.name === 'station' && !MUTE(ST[mode.id].sys) ? { s: mode.id } : null);

  /* ---------- views ---------- */
  const box = $('view');
  let mode = { name: 'home' }, from = 'HOB', to = 'WTC', html = '', lock = false, picking = false;
  const wish = { path: 'PATH', subway: 'SUB', njt: 'NJT', buses: 'BUS', taxis: 'TAXI', metronorth: 'MN', all: 'both' }[query.get('stream')]; // ?stream=path stays with PATH, ?stream alone keeps the last choice
  if (['disney', 'monorail', 'skyliner'].includes(query.get('stream'))) sys = 'WDW'; else if (query.has('stream') && far()) sys = 'ALL';
  // Every place keeps a trip of its own: New York, the monorail and the Disney buses
  const slotOf = s => (FLORIDA(s) ? s : 'near'), trips = { near: ['HOB', 'WTC'], WDW: ['w1', 'w5'], DIB: ['d8', 'd0'], SKY: ['y2', 'y4'] };
  const lastTrip = () => { try { const s = JSON.parse(localStorage.getItem('pathwaze-trip')); if (s && [0, 1].every(i => ST[s[i]] && (!s[i + 2] || s[i + 2] === ST[s[i]].name)) && slotOf(ST[s[0]].sys) === slotOf(sys)) [from, to] = s; } catch {} }; // names too: a station's number can change with a new timetable
  [from, to] = trips[slotOf(sys)]; lastTrip();
  const PATHS = ['NWK', 'HAR', 'JSQ', 'GRV', 'EXP', 'WTC', 'NEW', 'HOB', 'CHR', '09S', '14S', '23S', '33S'], order = [...PATHS]; // order: every station on the map
  const NAME = { PATH: 'PATH', MN: 'Metro-North', SUB: 'Subway', NJT: 'NJ Transit', BUS: 'NJ Transit buses', TAXI: 'NYC taxis', WDW: 'Disney Monorail', DIB: 'Disney buses', SKY: 'Disney Skyliner' }, sysOf = l => LINES[l].sys || 'PATH', net3 = k => ({ ALL: true, PATH: true, MN: mn, SUB: sub, NJT: nj, BUS: buses, TAXI: cabs, WDW: mono, DIB: dis, SKY: sky })[k];
  const placeOf = k => (FLORIDA(k) ? 'WDW' : 'NY'); // two places on one map: New York, and the resort in Florida
  function land(s = 'PATH') { // go to the page of what was opened. The stream shows every railroad, so there only the place counts
    const was = sys; if (stream.on()) { if (placeOf(s) !== placeOf(sys)) sys = FLORIDA(s) ? 'WDW' : 'ALL'; } else sys = s; if (sys !== was) settled(was);
  }
  function settled(was) {
    if (placeOf(was) !== placeOf(sys)) { if (plat) unstand(); if (far() && scene.underground()) dive(false); around = null; bot.wear(worn = wearing()); }
    setTimeout(askNow); if (slotOf(was) !== slotOf(sys)) { trips[slotOf(was)] = [from, to]; [from, to] = trips[slotOf(sys)]; } if (far()) { freshWaits(); freshCalls(); }
    $('under').hidden = far(); $('say').hidden = riders.state() !== 'ready' || MUTE(sys); need(sys); refresh();
  }
  function visit(k, name = 'home') { const was = sys; clearSearch(); stream.chosen(); sys = k; if (was !== k) settled(was); go(name); if (name === 'home' || was !== k) frameUp(); } // open a railroad's page

  /* ---------- addresses ---------- */
  const slug = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const slugs = {}, slugsOf = s => { // each station's name in an address. Where a railroad has several by one name, its lines are added
    if (slugs[s]) return slugs[s]; const keys = s === 'PATH' ? PATHS : net3(s)?.keys; if (!keys) return new Map(); const n = {}, used = new Set(), m = new Map(); for (const k of keys) { const b = slug(ST[k].name); n[b] = (n[b] || 0) + 1; }
    for (const k of keys) { const b = slug(ST[k].name), l = n[b] > 1 && ST[k].lines && ST[k].lines.length < 9 ? `${b}-${slug(ST[k].lines.map(x => LINES[x].badge || LINES[x].short).join(' '))}` : b; let v = l; for (let i = 2; used.has(v); i++) v = `${l}-${i}`; used.add(v); m.set(k, v); } return (slugs[s] = m);
  };
  const lineSlug = l => slug(LINES[l].sys === 'SUB' || LINES[l].sys === 'BUS' ? LINES[l].badge : LINES[l].name), firstKey = (m, v) => [...m].find(x => x[1] === v)?.[0];
  let noted = '', stay = false, streaming = query.has('stream'); // the page in the address, whether to rewrite it instead of adding one, and an address that opens the stream
  function note() { // the address, title and Back button follow what is open
    if (stream.on() || streaming || wanted) return; if (!WEB) try { localStorage.setItem('pathwaze-page', sys); } catch {} const { name } = mode, sub = name === 'report' ? 'reports' : name, st = { sys, name, id: mode.id, line: mode.line, train: name === 'train' ? tracked?.id : undefined }, key = JSON.stringify(st);
    document.title = name === 'station' ? `${ST[mode.id].name}, ${NAME[ST[mode.id].sys || 'PATH']} · Pathwaze` : name === 'line' ? `${LINES[mode.line].name}, ${NAME[sysOf(mode.line)]} · Pathwaze` : heading(sys, sub); if (key === noted) return;
    const more = name === 'station' ? `?station=${slugsOf(sys).get(mode.id)}` : name === 'line' ? `?line=${lineSlug(mode.line)}` : '';
    try { history[stay || !noted ? 'replaceState' : 'pushState'](st, '', WEB ? `/${address(sys, sub)}${more}` : undefined); } catch {} noted = key; hash = '';
  }
  function openWanted() { // the station or line in the address, once it can be shown
    const w = wanted; if (!w || stream.on() || !net3(sys)) return; const q = (w.station || w.line).toLowerCase();
    if (w.line) { const l = Object.keys(LINES).find(l => sysOf(l) === sys && lineSlug(l) === q); wanted = null; stay = true; l ? toLine(l) : note(); }
    else { const k = PATHS.includes(q.toUpperCase()) && sys === 'PATH' ? q.toUpperCase() : firstKey(slugsOf(sys), q); if (k && sys === 'PATH' && !scene.models.ready(k)) return; wanted = null; stay = true; if (k) { toStation(k); if (w.platform) stand(k); else if (calm.matches) Object.assign(view, goal); } else note(); }
    stay = false;
  }
  function reopen(s) { // Back and Forward
    const was = sys; stay = true; if (s.sys !== sys) { sys = s.sys; settled(was); } clearSearch();
    if (s.name === 'station' && ST[s.id]) toStation(s.id); else if (s.name === 'line' && net3(sys)) toLine(s.line); else if (s.name === 'train' && s.train) { toTrain(s.train); if (mode.name !== 'train') go('home'); } else go(['station', 'line', 'train'].includes(s.name) ? 'home' : s.name);
    if (!['station', 'line', 'train'].includes(mode.name) && (mode.name === 'home' || was !== sys)) { frameUp(); aim(); } stay = false;
  }
  function aim() { const c = /^#c=([-\d.,]+)$/.exec(location.hash)?.[1].split(',').map(Number); if (c?.length === 5 && c.every(Number.isFinite)) { Object.assign(goal, { x: c[0], y: c[1], dist: c[2], yaw: c[3] }); pitch(c[4]); zoom(1); clampXY(); } } // back to where the map was
  addEventListener('popstate', e => {
    const airing = stream.on(); stay = true; if (airing) stream.stop(); let s = e.state; if (!s?.name) { const q = new URLSearchParams(location.search); s = find(location.pathname) || { sys, name: 'home' }; if (q.has('station') || q.has('line')) wanted = { station: q.get('station'), line: q.get('line') }; }
    const w = wanted; noted = airing ? 'stream' : JSON.stringify(s); reopen(s); if (w && !e.state) { wanted = w; openWanted(); }
  });
  const badge = l => `<u class="rt${['DIB', 'TAXI'].includes(LINES[l].sys) ? ' two' : ''}" style="background:${LINES[l].colors[0]};color:${LINES[l].on}">${LINES[l].badge}</u>`;
  // a station list, filled in by fillLists: with every railroad it runs to 580 names
  const pickList = (id, v) => `<select id="${id}" data-v="${v}" data-n="${!!sub}${!!mn}${!!nj}${!!dis}${!!sky}${sys}"></select>`;
  function fillLists() {
    for (const el of box.querySelectorAll('select')) {
      const n = el.dataset.n; if (el._n !== n) { el._n = n; el.innerHTML = (far() ? [['WDW', mono?.keys], ['DIB', dis?.keys], ['SKY', sky?.keys]] : [['PATH', PATHS], ['NJT', nj?.keys], ['SUB', sub?.keys], ['MN', mn?.keys]]).sort((a, b) => (b[0] === sys) - (a[0] === sys)).map(([k, list]) => list ? `<optgroup label="${NAME[k]}">${list.map(k => `<option value="${k}">${ST[k].name}${ST[k].sys === 'SUB' ? ` (${ST[k].lines.map(l => LINES[l].badge).join(' ')})` : ''}</option>`).join('')}</optgroup>` : '').join(''); }
      if (el.value !== el.dataset.v) el.value = el.dataset.v;
    }
  }
  const HOME = { ALL: 'All railroads', PATH: 'PATH lines', SUB: 'Subway lines', NJT: 'NJ Transit lines', BUS: 'Bus routes', MN: 'Metro-North lines', WDW: 'Monorail lines', DIB: 'Disney buses', SKY: 'Skyliner lines', TAXI: 'Taxis' }, back = () => `<button class="link" data-go="home" data-k="back">${HOME[sys]}</button>`;
  const toward = tr => tr.empty ? (tr.home || tr.path[2] === 'S' ? 'To the shop' : tr.fresher ? 'Coming out of the shop' : 'Going into service') : tr.line === 'WDW_R' ? 'Resort Line loop' : tr.sys === 'BUS' ? tr.head : `To ${dest(tr)}`;
  const num = tr => (tr.sys === 'NJT' && tr.no ? esc(tr.no) : ''); // NJ Transit's own train number. Its light rail has none
  const timing = tr => tr.sys === 'TAXI' ? ', an example' : FLORIDA(tr.sys) ? ', typical times' : tr.sys === 'SUB' ? (tr.live ? '' : ', scheduled') : ['MN', 'NJT', 'BUS'].includes(tr.sys) ? (!tr.live ? ', scheduled' : tr.late > 90 ? `, ${Math.round(tr.late / 60)} min late` : ', on time') : live.length && !tr.live ? ', estimated' : '';
  const trainRow = (tr, i, t, first) => `<button class="row${first ? ' hero' : ''}${tr.sys === 'SUB' || BUSES(tr.sys) ? ' sub' : ''}" data-train="${tr.id}" data-k="t${tr.id}" ${style(tr.line)}>${(tr.sys === 'SUB' || BUSES(tr.sys)) && !first ? badge(tr.line) : '<s></s>'}<span><b>${tr.sys === 'SUB' && first ? `${LINES[tr.line].badge} to ` : tr.sys === 'BUS' && first ? `${LINES[tr.line].badge} ` : ''}${FLORIDA(tr.sys) || tr.sys === 'BUS' ? toward(tr) : dest(tr)}</b><small>${tr.sys === 'WDW' ? `${tr.no}, ` : num(tr) ? `Train ${num(tr)}, ` : ''}${clock(i ? tr.arr[i] : tr.dep[0])}${timing(tr)}</small></span><em>${mins((i ? tr.arr[i] : tr.dep[0]) - t)}</em></button>`;
  const ALIAS = { '33S': 'herald square midtown', '23S': 'chelsea flatiron', '14S': 'union square', '09S': 'ninth greenwich village', CHR: 'west village', WTC: 'wtc lower manhattan oculus', NWK: 'penn station', JSQ: 'jsq jersey city', GRV: 'jersey city', EXP: 'jersey city', NEW: 'jersey city pavonia', HOB: 'terminal' };
  const serves = Object.fromEntries(PATHS.map(k => [k, Object.keys(LINES).filter(l => l !== 'JSQ_33_HOB' && seqs[l + ':NY']?.includes(k))]));
  const dots = k => ST[k].sys === 'TAXI' ? `<span class="dots"><u style="background:${LINES.TX_ALL.colors[0]}"></u></span>` : ST[k].sys === 'DIB' ? (ST[k].park ? `<span class="dots"><u style="background:${LINES['DB_' + ST[k].park].colors[0]}"></u></span>` : '') : ST[k].sys === 'BUS' ? `<span class="dots">${serves[k].slice(0, 4).map(badge).join('')}${serves[k].length > 4 ? `<small>+${serves[k].length - 4}</small>` : ''}</span>` : ST[k].sys === 'SUB' ? `<span class="dots">${serves[k].map(badge).join('')}</span>` : `<span class="dots">${serves[k].filter((l, i, a) => a.findIndex(o => LINES[o].colors[0] === LINES[l].colors[0]) === i).map(l => `<u style="background:${LINES[l].colors[0]}"></u>`).join('')}</span>`;
  const spots = l => (LINES[l].sys === 'WDW' ? mono : LINES[l].sys === 'SKY' ? sky : LINES[l].sys === 'SUB' ? sub : LINES[l].sys === 'NJT' ? nj : BUSES(LINES[l].sys) ? null : LINES[l].sys ? mn : null)?.spots[l];
  const lineRow = (k, run) => { const n = run.filter(x => x.line === k).length; return `<div class="line${n ? '' : ' idle'}" data-hl="${k}" ${style(k)}><button data-line="${k}" data-k="l${k}"><b>${LINES[k].name}</b><span>${LINES[k].sys === 'TAXI' ? 'Example rides' : BUSES(LINES[k].sys) ? 'Bus route' : n ? `${n} ${ride(LINES[k].sys)}${n === 1 ? '' : 's'}` : LINES[k].event ? 'Events only' : LINES[k].sys && !spots(k) ? 'Buses for now' : 'None now'}</span></button>${LINES[k].sys && !spots(k) ? '' : strip(k)}</div>`; };
  // each line drawn as a strip, stations at their true spacing, with its trains moving along it
  const span = path => { const a = scene.paths[path].at; return [a[0], a.at(-1) - a[0]]; };
  const LOOP = { WDW_R: 'WR', WDW_X: 'WX', WDW_E: 'WE', SK_H: 'SKH', SK_P: 'SKP', SK_E: 'SKE' };
  const strip = k => { if (LINES[k].sys && !LOOP[k]) return `<div class="strip" data-strip="${k}">${Object.values(spots(k)).map(f => `<i style="left:${(f * 100).toFixed(2)}%"></i>`).join('')}</div>`; const way = (LOOP[k] || k) + ':NY', at = scene.paths[way].at, [a, L] = span(way); return `<div class="strip" data-strip="${k}">${at.map((s, i) => { const c = TINTS[seqs[way][i]]; return `<i${c ? ' class="own"' : ''} style="left:${((s - a) / L * 100).toFixed(2)}%${c ? ';--own:' + c : ''}"></i>`; }).join('')}</div>`; };
  function moveStrips() {
    for (const el of box.querySelectorAll('[data-strip]')) {
      const m = el._m ||= new Map(), here = new Set();
      for (const x of shown) if (x.line === el.dataset.strip && !x.empty && !(x.nth % 8 && x.id !== tracked?.id)) { // of the Skyliner's many cabins, one in eight
        const ny = x.path.endsWith('NY'), pos = !LOOP[x.line] && spots(x.line); let f;
        if (pos) { const q = seqs[x.path], a = pos[q[x.leg]], b = pos[q[x.leg + 1]]; f = a + (b - a) * x.f; if (!Number.isFinite(f)) continue; // on a detour, off its own line
          if (!ny) f = 1 - f; } else { const [a, L] = span(x.path); f = Math.min(1, Math.max(0, (x.s - a) / L)); }
        here.add(x.id); let b = m.get(x.id); if (!b) { b = document.createElement('button'); b.className = ny ? 'ny' : 'nj'; b.dataset.train = x.id; b.dataset.k = 'm' + x.id; el.append(b); m.set(x.id, b); }
        b.style.left = ((ny ? f : 1 - f) * 100).toFixed(2) + '%'; b.classList.toggle('on', !!tracked && tracked.id === x.id);
        const name = `Track the ${x.line === 'WDW_R' ? 'Resort Line train' : `${ride(x.sys)} to ${ST[seqs[x.path].at(-1)].name}`}, next stop ${ST[seqs[x.path][x.next]].name}`; if (b.title !== name) { b.title = name; b.setAttribute('aria-label', name); }
      }
      for (const [id, b] of m) if (!here.has(id)) { b.remove(); m.delete(id); }
    }
  }
  // the way from page to page: a bar above the map on wide screens, and in the panel on phones
  const link = (p, more, inner, name = 'home') => `<a href="${address(p.sys, name) || './'}" data-sys="${p.sys}" data-part="${name}" ${more}>${inner}</a>`;
  const tabs = (name = 'home', list = RAIL) => `<nav class="tabs" aria-label="Railroads">${list.map(p => link(p, `data-k="sys${p.sys}"${sys === p.sys ? ' aria-current="page"' : ''}`, p.tab, name)).join('')}${name === 'home' && list === RAIL ? OWNPAGES.map(([to, n]) => `<a href="${pageTo(to)}"${BLANK} data-k="own-${to}">${n}</a>`).join('') : ''}</nav>`;
  const follow2 = e => { // a link to one of our pages opens in place, unless a new tab was asked for
    const a = e.target.closest('a[data-sys]'); if (!a || WEB && (e.ctrlKey || e.metaKey || e.shiftKey || e.button)) return false; e.preventDefault(); visit(a.dataset.sys, a.dataset.part || 'home'); return true;
  };
  $('top').addEventListener('click', follow2);
  const railroads = running => { // the start page's list
    const n = {}; for (const x of running) n[x.sys || 'PATH'] = (n[x.sys || 'PATH'] || 0) + 1; const L = { PATH: !!live.length, SUB: subLive(), NJT: njLive(), MN: mnLive() }, bell = {}; for (const a of every()) bell[a.of] = (bell[a.of] || 0) + 1;
    const say = { BUS: 'Hudson County, Newark and Manhattan', WDW: `${mono ? `${n.WDW || 'None'} running` : 'Walt Disney World'}`, DIB: 'Hotels, parks and Disney Springs', SKY: 'Gondolas to EPCOT and Hollywood Studios', TAXI: 'Yellow cabs on real streets, examples' }, C1 = { PATH: '#4d92fb', SUB: '#ee352e', NJT: '#f7941d', BUS: '#7b4fc9', MN: '#0b4aa8', WDW: '#1f9d8f', DIB: '#b98a3e', SKY: '#2a7fc9', TAXI: '#f7b718' };
    return `<section class="card railroads"><h2>Railroads</h2><p class="note">Each one has a page with its own map.</p>${RAIL.slice(1).map(p => link(p, `class="row" data-k="sys${p.sys}" style="--c1:${C1[p.sys]}"`, `<s></s><span><b>${p.tab}</b><small>${say[p.sys] || (net3(p.sys) ? `${n[p.sys] || 'None'} running, ${L[p.sys] ? 'live' : 'timetable'}${bell[p.sys] ? `, ${bell[p.sys]} alert${bell[p.sys] === 1 ? '' : 's'}` : ''}` : 'Loading')}</small></span><em aria-hidden="true">›</em>`)).join('')}</section>`;
  };
  const side = (tr, d, l) => (tr === 'WDW' ? l === 'WDW_R' ? 'Around the lagoon' : d === 'NJ' ? 'To the Ticket Center' : l === 'WDW_E' ? 'To EPCOT' : 'To the Magic Kingdom' : tr === 'MN' ? (d === 'NY' ? 'Toward Grand Central' : 'Away from Grand Central') : d === 'NY' ? 'Toward Manhattan' : 'Toward New Jersey');
  // subway lines go by where their trains end up, since north and south mean little on many of them
  const ends = list => { const n = {}; for (const tr of list) n[end(tr)] = (n[end(tr)] || 0) + 1; const e = Object.keys(n).sort((a, b) => n[b] - n[a]); return e.length ? 'To ' + e.slice(0, 3).join(', ') + (e.length > 3 ? ' and beyond' : '') : ''; };
  const board = running => { // every subway line at a glance
    const n = {}; for (const x of running) n[x.line] = (n[x.line] || 0) + 1; const late = new Set((subNotices || []).filter(a => /delay|suspend/i.test(a.kind) && !/planned/i.test(a.kind)).flatMap(a => a.lines));
    const button = l => { const short = { S_GS: '42 St', S_FS: 'Franklin', S_H: 'Rockaway' }[l], c = n[l] || 0; return `<button data-line="${l}" data-hl="${l}" data-k="l${l}" ${style(l)} class="${c ? '' : 'idle'}${late.has(l) ? ' late' : ''}" aria-label="${LINES[l].name}, ${c || 'no'} trains${late.has(l) ? ', delays' : ''}" title="${LINES[l].name}"><b>${LINES[l].badge}</b><small>${short || c}</small></button>`; };
    return ['1 2 3 7', '4 5 6 G', 'A C E L', 'B D F M', 'N Q R W', 'J Z SI', 'GS FS H'].map(g => `<div class="routes${g[0] === 'G' ? ' wide' : ''}">${g.split(' ').map(r => button('S_' + r)).join('')}</div>`).join('') + '<p class="note">The number is how many trains are running.' + (late.size ? ' A red mark means delays: see Alerts.' : '') + '</p>';
  };
  const NEAR = 'A bus is drawn where the timetable says it should be. Traffic moves real buses off it.';
  const busNote = () => busLive() ? 'Buses marked on time or late are placed by NJ Transit’s live reports. The rest follow the timetable.' : `Scheduled times, not live. ${NEAR} Check with NJ Transit before you travel.`;
  const busBoard = running => { // every bus route, by where it goes
    const n = {}; for (const x of running) if (x.sys === 'BUS') n[x.line] = (n[x.line] || 0) + 1; const york = busBoard.york ||= buses.through(/Port Authority|George Washington Bridge/), local = buses.routes.filter(l => !york.has(l));
    const row = list => `<div class="routes buses">${list.map(l => `<button data-line="${l}" data-hl="${l}" data-k="l${l}" ${style(l)} class="${n[l] ? '' : 'idle'}" aria-label="${LINES[l].name}, ${n[l] || 'no'} buses" title="${LINES[l].name}"><b>${LINES[l].badge}</b><small>${n[l] || 0}</small></button>`).join('')}</div>`;
    return `<h3 class="kind">To and from Manhattan</h3>${row(buses.routes.filter(l => york.has(l)))}<h3 class="kind">Newark and Hudson County</h3>${row(local)}<p class="note">The number is how many buses are running. This map has ${buses.routes.length} of NJ Transit’s routes: those in Hudson County and Newark, and those from there to Manhattan.</p><p class="note">${busNote()}</p>`;
  };
  const SCANNER = 'https://www.broadcastify.com/listen/feed/1189';
  const scanner = () => `<section class="card scan"><h2>NYPD transit radio</h2><p class="note">Police scanner for the subway in the Bronx and Manhattan. It opens on Broadcastify, usually after a short ad.</p><button class="act" data-scan data-k="scan"><svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="1.6" fill="currentColor"/><path d="M6.4 13.6a5 5 0 0 1 0-7.2M13.6 6.4a5 5 0 0 1 0 7.2M3.6 16.4a9 9 0 0 1 0-12.8M16.4 3.6a9 9 0 0 1 0 12.8"/></svg>Listen on Broadcastify</button></section>`;
  // Metro-North's cars by type, Connecticut's included. Public rosters, December 2026: they shift a little as cars come and go.
  const FLEET = [['M8', 471, 'New Haven Line', '#c8102e'], ['M7A', 334, 'Hudson and Harlem Lines', '#0b4aa8'], ['Coaches', 184, 'Pulled by locomotives past the electric track', '#8d9299'], ['M3A', 140, 'Hudson and Harlem Lines, from the 1980s', '#0b4aa8']];
  const fleet = t => `<section class="card fleet"><h2>How many trains</h2><p class="note">Metro-North has <b>${mn.daily(t).toLocaleString('en-US')} trains</b> on today’s timetable. It runs them with about <b>${(Math.round(FLEET.reduce((a, f) => a + f[1], 0) / 10) * 10).toLocaleString('en-US')} passenger cars</b>:</p>${FLEET.map(([n, c, w, k]) => `<div class="row"><s style="--c1:${k}"></s><span><b>${n}</b><small>${w}</small></span><em>${c}</em></div>`).join('')}</section>`;
  const monorails = t => { const out = trains.filter(x => x.sys === 'WDW' && visible(x, t)), chips = l => `<div class="wear">${l.map(([n, c]) => { const x = out.find(x => x.no === n); return `<button ${x ? `data-train="${x.id}"` : 'disabled'} data-k="c${n}"><i style="background:${c}"></i>${n}${x ? `<small>${x.empty ? x.home || x.path[2] === 'S' ? 'To the shop' : 'Coming out' : locate(x, t).halt?.wait === undefined && locate(x, t).halt ? 'Broken down' : LINES[x.line].name.replace(' Line', '')}</small>` : ''}</button>`; }).join('')}</div>`; return `<section class="card fleet mono"><h2>The monorails</h2><p class="note">Every train is named after the color of its stripe. Tap one that’s out to ride along.</p>${newOut(serviceDay(t)) ? `<h3>Brand new colors</h3><p class="note">Out every other weekend only. Disney has never had these, as far as we could find. We made them up.</p>${chips(NEW)}<h3>Disney’s twelve</h3>` : ''}${chips(TRAINS)}${newOut(serviceDay(t)) ? '' : `<p class="note">Our own made-up monorails, the new colors and Nova, only come out every other weekend. Next time: ${new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' }).format(newNext(serviceDay(t)))}.</p>`}<p class="note">Six cars each, 203 feet long, with room for 360 people. Which train is on which line is a guess.</p></section>`; };
  // which monorails ran yesterday, and which are likely for the rest of the week: what people saw, and a guess for everything else
  const tint = c => ALL.find(x => x[0] === c)[1], clockOf = h => { const m = Math.round(h * 60) % 1440, H = Math.floor(m / 60); return m === 0 ? 'midnight' : `${H % 12 || 12}${m % 60 ? ':' + String(m % 60).padStart(2, '0') : ''} ${H < 12 ? 'am' : 'pm'}`; };
  const dayOf = (t, k) => { const u = utcOf(serviceDay(t)) + k * 864e5, d = new Date(u), f = o => d.toLocaleDateString('en-US', { timeZone: 'UTC', ...o }), date = d.toISOString().slice(0, 10).replaceAll('-', ''), h = hours(date); return { date, dow: d.getUTCDay(), short: f({ weekday: 'short' }), num: d.getUTCDate(), long: f({ weekday: 'long', month: 'long', day: 'numeric' }), from: Math.min(h.WDW_R[0], h.WDW_E[0]), to: Math.max(h.WDW_R[1], h.WDW_E[1]), out: mono.picks(date).map(i => TRAINS[i][0]), seen: riders.spotted()[date] || {} }; };
  const stripes = (list, n) => `<p class="stripes">${TRAINS.filter(x => list.includes(x[0])).map(([c, k]) => `<span><i style="background:${k}"></i>${c}${n?.[c] ? `<small>${n[c]}</small>` : ''}</span>`).join('')}</p>`;
  const ranYesterday = t => {
    const d = dayOf(t, -1), seen = Object.keys(d.seen), rest = d.out.filter(c => !d.seen[c]);
    return `<section class="card ran"><h2>Ran yesterday</h2><p class="note">${d.long}</p>${seen.length ? `<h3>Seen by riders</h3>${stripes(seen, d.seen)}<p class="note">The number is how many people saw it.</p>${rest.length ? `<h3>Probably running too, a guess</h3>${stripes(rest)}` : ''}` : `<h3>Our guess</h3>${stripes(d.out)}<p class="note">Disney doesn’t say which trains it ran, and no rider logged one here yesterday. This map shows them too, except where one of our new colors runs.</p>`}</section>`;
  };
  const forecast = t => {
    const to = Math.max(4, (7 - dayOf(t, 0).dow) % 7 + 1), days = Array.from({ length: to }, (_, k) => dayOf(t, k)), any = Object.values(riders.spotted()).some(x => Object.keys(x).length);
    return `<section class="card week"><h2>Rest of the week</h2><p class="note">Our prediction of which trains will run.</p><table><thead><tr><th scope="col"><span class="sr">Train</span></th>${days.map((d, k) => `<th scope="col"${k ? '' : ' class="now"'}>${k ? d.short : 'Today'}<small>${d.num}</small></th>`).join('')}</tr></thead><tbody>${TRAINS.map(([c, k]) => `<tr><th scope="row">${c}</th>${days.map(d => { const w = d.seen[c] ? 'seen' : d.out.includes(c) ? 'on' : 'off'; return `<td><i class="${w}" style="--c1:${k}"></i><span class="sr">${{ seen: 'Seen by riders', on: 'Likely', off: 'Resting' }[w]}</span></td>`; }).join('')}</tr>`).join('')}</tbody><tfoot><tr><th scope="row">Until</th>${days.map(d => `<td>${clockOf(d.to).replace('midnight', '12 am')}</td>`).join('')}</tr></tfoot></table>
      <p class="note key"><span><i class="on"></i>Likely</span><span><i class="seen"></i>Seen by riders</span><span><i class="off"></i>Resting</span></p><p class="note">${any ? 'It leans on the trains riders spotted in the last week. The rest is' : 'Nobody has logged a train in the last week, so for now this is'} a guess: Disney doesn’t publish its plans.</p></section>`;
  };
  const spotCard = t => { if (riders.state() !== 'ready') return ''; const d = dayOf(t, 0); return `<section class="card spotcard"><h2>See one today?</h2><p class="note">At Walt Disney World? Tap the stripe color of each train you see. It goes in the log for everyone, and makes the prediction better.</p><div class="wear">${TRAINS.map(([c, k]) => { const me = riders.sawIt(d.date, c), n = d.seen[c]; return `<button data-saw="${c}" data-k="saw${c}" aria-pressed="${me}"><i style="background:${k}"></i>${c}${n ? `<small>${n}</small>` : ''}</button>`; }).join('')}</div><p class="note">Tap again to take one back.</p></section>`; };
  async function sawOne(b) { const c = b.dataset.saw, date = serviceDay(now()); if (b.disabled) return; b.disabled = true; const r = await riders.spot(date, c); b.disabled = false; hint({ ok: riders.sawIt(date, c) ? `Thanks! ${c} is in today’s log` : `${c} is taken back`, busy: 'That’s a lot at once. Try again in a few minutes' }[r] || 'That didn’t go through. Try again', 3500); render(true); }
  const EST2 = 'Nobody publishes where Disney’s buses are, or a timetable. Here one comes about every 20 minutes during park hours, on the quickest roads. The real ones differ, so check Disney’s app at your stop.';
  const EST3 = 'Nobody publishes where the Skyliner’s cabins are. These go around at the speeds people report, about one every ten seconds. The cables, towers and stations are real. Check Disney’s app before you go: it stops for lightning and strong wind.';
  const skyShut = t => { const r = sky.resting(serviceDay(t)), say = d => new Date(Date.UTC(+`${d}`.slice(0, 4), +`${d}`.slice(4, 6) - 1, +`${d}`.slice(6))).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric' }); return r && `Closed for its yearly checkup from ${say(r[0])} to ${say(r[1])}. Take a Disney bus instead.`; };
  const skyHours = t => { const [a, b] = sky.hours(serviceDay(t)); return `About ${clockOf(a)} to ${clockOf(b)}`; };
  const skyCard = t => { const out = trains.filter(x => x.sys === 'SKY' && visible(x, t)), n = {}; for (const x of out) (n[x.no] ||= []).push(x); return `<section class="card fleet mono"><h2>Ride in a cabin</h2><p class="note">Every cabin has one of eight colors, with a picture of our own around it. Tap one to ride along.</p><div class="wear">${COLORS.map(([c, k]) => { const l = n[c] || [], x = l.find(x => { const q = locate(x, t); return !q.stopped && q.f < .5; }) || l[0]; return `<button ${x ? `data-train="${x.id}"` : 'disabled'} data-k="cab${c}"><i style="background:${k}"></i>${c}<small>${l.length}</small></button>`; }).join('')}</div><p class="note">Up to ten people fit in one. Which cabin has which color is made up.</p></section><section class="card"><h2>Good to know</h2><dl class="facts"><div><dt>Hours</dt><dd>${skyShut(t) || `${skyHours(t)} today, a guess from the park hours`}</dd></div><div><dt>Speed</dt><dd>About 11 miles an hour, and 1 in the stations</dd></div><div><dt>Change</dt><dd>All three lines meet at Caribbean Beach</dd></div><div><dt>Cost</dt><dd>Free, and no ticket needed</dd></div><div><dt>Next closing</dt><dd>January 24 to 30, 2027, for its yearly checkup</dd></div></dl></section>`; };
  const disBoard = running => { // where the buses go
    const n = {}; for (const x of running) n[x.line] = (n[x.line] || 0) + 1; const h = dis.hours(serviceDay(now())), open = k => `Park open ${clockOf(h[k][0])} to ${clockOf(h[k][1])}`;
    return ['M', 'E', 'H', 'A', 'S', 'P'].map(k => { const l = 'DB_' + k, c = n[l] || 0; return `<button class="row sub" data-line="${l}" data-hl="${l}" data-k="l${l}" ${style(l)}>${badge(l)}<span><b>${LINES[l].name.replace(/ buses$/, '')}</b><small>${k === 'P' ? 'Straight from one park to another' : k === 'S' ? 'Shops and restaurants' : open(k)}</small></span><em>${c}<small> bus${c === 1 ? '' : 'es'}</small></em></button>`; }).join('') + `<p class="note">${EST2}</p>`;
  };
  /* Taxis: where they go, what a ride costs, and the meter of the one being followed */
  const usd = v => '$' + Math.round(v), EXAMPLE = 'Taxis don’t share where they are, so these rides are examples: the quickest way on real one-way streets, with more of them out at busy hours.', FARE = 'Fares are worked out from the city’s published rates and will differ a little. Tolls and a tip are extra. <a href="https://www.nyc.gov/site/tlc/passengers/taxi-fare.page">See the official fares</a>';
  const cabBoard = running => { const n = {}; for (const x of running) n[x.line] = (n[x.line] || 0) + 1; return ['M', 'D', 'U', 'A'].map(k => { const l = 'TX_' + k, c = n[l] || 0; return `<button class="row" data-line="${l}" data-hl="${l}" data-k="l${l}" ${style(l)}><s></s><span><b>${{ M: 'Midtown', D: 'Downtown', U: 'Uptown and Harlem', A: 'LaGuardia and JFK' }[k]}</b><small>${{ M: 'Times Square, Grand Central, Penn Station', D: 'SoHo, Wall Street, World Trade Center', U: 'Museums, Lincoln Center, the Apollo', A: 'To and from the airports' }[k]}</small></span><em>${c}<small> taxi${c === 1 ? '' : 's'}</small></em></button>`; }).join('') + `<p class="note">${EXAMPLE}</p>`; };
  const cabSpots = () => `<section class="card"><h2>Where are you starting?</h2><p class="note">Pick a place to see about what a taxi costs from there.</p><div class="wear">${[...cabs.keys].sort((a, b) => ST[a].name.localeCompare(ST[b].name)).map(k => `<button data-stop="${k}" data-k="h${k}">${ST[k].name}</button>`).join('')}</div></section>`;
  const meter = (tr, l, wait) => { const f = cabs.fare(tr), on = wait ? 0 : l.stopped ? +!!l.next : l.f, now1 = f.flat ? f.sum : f.start + (f.sum - f.start) * on; return `<div class="meter"><span>Meter, about</span><b>$${now1.toFixed(2)}</b><small>${f.flat ? 'The trip between Manhattan and JFK has one set price' : `About ${usd(f.sum)} at the end, for ${f.miles.toFixed(1)} miles`}. Tolls and tip not included.</small></div>`; };
  const wrapOf = tr => THEMES[+tr.car.slice(4)][0];
  /* pretend breakdowns: what is going on now, why, and what happened earlier */
  let tapDown = true, doomed = null; try { tapDown = localStorage.getItem('pathwaze-tapdown') !== 'off'; } catch {} // doomed: the breakdown someone here just asked for
  const soonDown = (x, t) => (x.t1 - t < 45 ? 'in a moment' : x.t1 - t < 90 ? 'in about a minute' : `in about ${Math.round((x.t1 - t) / 60)} minutes`);
  const trouble = () => mono?.trouble(now()) || null, story = () => mono?.story(now()) || null, // story: until the shop is done with it, too
     tintOf = c => `<i class="stripe" style="background:${tint(c)}"></i>`;
  const after = (x, t) => { const r = x.shop.ret, own = x.own; return !r ? x.shop.fate === 'night' ? `${own} is not going back in service today. It needs a new part` : `${own} is fixed, and resting in the shop` : t < r.send ? `${own} is fixed, and going back in service soon` : t < r.inArr ? `${own} is fixed, and on its way back to the Magic Kingdom` : `${own} is back in service${t < r.bEnd ? `. ${r.rest} is going to rest` : ''}`; }; // how it went in the shop
  const phase = (x, t) => { // what is going on: with the broken one, with the tractor, and with the one taking over
    const w = x.tow, own = x.own, up = w.late ? x.t2 : w.hook; if (t >= x.bArr) return t < x.bDep ? `Everybody is getting off ${own}` : t < x.bEnd ? `The work tractor is taking ${own} to the shop, empty` : t < x.shop.call ? `${own} is in the shop, being fixed` : after(x, t);
    return [t < up ? `${own} is stopped on the beam` : w.late ? `${own} is moving again, slowly` : t < x.t2 ? `The work tractor is hooked up to ${own}` : `The work tractor is pulling ${own} in`, t >= w.ts && t < w.hook && 'The work tractor is on its way', t >= x.send && (t < x.inDep ? `${x.spare} is coming to take over` : `${x.spare} has taken over`)].filter(Boolean).join('. ');
  };
  const downCard = t => {
    const l = mono.troubles(t), x = story(), done = x && t >= x.bEnd, home = x && downTrain(x, 'own'), was = l.filter(o => t >= o.shop.over + 60).reverse(), S = k => ST[k].name.replace('Transportation and Ticket Center', 'Ticket Center');
    return `<section class="card down"><h2>Breakdowns</h2>${x ? `<div class="told hot act-it${done ? ' mend' : ''}"><small><em class="act-tag ${done ? 'shop' : 'broke'}">${done ? t < x.shop.call ? 'In the shop' : 'News from the shop' : 'Broken down'}</em>${LINES[x.line].name}</small><p>${tintOf(x.own)}<b>Monorail ${x.own}</b></p><p>${phase(x, t)}.</p>${facts([['Why', WHY[x.why][0] + '. ' + WHY[x.why][1]], ...(done ? [['Stopped at', clock(x.t1)]] : [['Where', `Between ${S(x.from)} and ${S(x.to)}`], ['Since', clock(x.t1)]]), ['Replacement', `Monorail ${x.spare}`], ...(done ? t >= x.shop.call && x.shop.ret ? [['Going to rest', `Monorail ${x.shop.ret.rest}`]] : [] : [['Help', 'The work tractor']])])}</div>${t < x.bEnd + 90 ? '<button class="act red" data-down="why" data-k="downwhy">' + (t < x.bEnd ? 'Watch the breaking news' : ME.name + ', what happened?') + '</button>' : ''}<button class="act${t < x.bEnd + 90 ? '' : ' red'}" data-down="call" data-k="downcall">${t < x.bEnd ? ME.name + ', call the dispatcher' : ME.name + ', call the shop'}</button>${done && home ? `<button class="act" data-down="own" data-k="downown">See Monorail ${x.own}</button>` : ''}${mono.tractor(t) ? '<button class="act" data-down="tow" data-k="downtow">See the work tractor</button>' : ''}<button class="act" data-down="spare" data-k="downspare">See Monorail ${x.spare}</button>` : `<p class="note">${monoOut().length ? 'All the monorails are moving.' : 'The monorails aren’t running now.'}</p>${mono.may(t) ? '<button class="act" data-down="ask" data-k="downask">Break one down</button>' : ''}<button class="act" data-down="call" data-k="downcall">${ME.name}, call the dispatcher</button>`}<p class="note tapdown"><span>${tapDown ? 'Tap a monorail on the map and it breaks down. The AI radio calls it in, the work tractor goes to get it, and another one takes over. Later the shop tells ' + ME.name + ' if it goes back in service.' : 'Tapping a monorail on the map only rides along.'}</span><button class="link" data-down="tap" data-k="downtap">${tapDown ? 'Turn that off' : 'Break them down by tapping'}</button></p>${was.length ? `<h3>Earlier today</h3>${was.slice(0, 5).map(o => `<div class="row">${tintOf(o.own)}<span><b>${o.own} stopped, ${o.spare} took over</b><small>${clock(o.t1)}. ${WHY[o.why][0]}. ${{ back: `Back in service at ${clock(o.shop.ret?.inDep)}`, ready: 'Fixed, resting in the shop', night: 'In the shop for the night' }[o.shop.fate]}</small></span></div>`).join('')}` : ''}<p class="note">${MADE}</p></section>`;
  };
  // small delays: which line waits, for how long, and why
  let wished = null; const late = () => mono?.late(now()) || [], waitsFor = tr => late().find(h => h.id === tr.id), lateMin = (h, t) => Math.max(1, Math.ceil((h.b - t) / 60)), stopName = k => ST[k].name.replace('Transportation and Ticket Center', 'Ticket Center');
  const delaySays = h => [['delay-' + h.line.at(-1)], ['delay-why-' + h.why], ['delay-min-' + Math.min(6, Math.max(1, Math.round((h.b - now()) / 60)))]];
  const lateCard = t => {
    const all = mono.delays(t), on = late(), broke = trouble(), run = monoOut().length, was = all.filter(h => t >= h.b).slice(-3).reverse(), told = sure().filter(r => r.sys === 'WDW' && r.kind === 'delay').length;
    return `<section class="card late"><h2>Monorail delays</h2>${['WDW_R', 'WDW_X', 'WDW_E'].map(l => { const h = on.find(h => h.line === l), b = broke?.line === l && broke; return `<div class="late-row"><i class="stripe" style="background:${LINES[l].colors[0]}"></i><span><b>${LINES[l].name}</b>${h ? `<small>${SLOW[h.why][1]} Monorail ${h.no} is waiting at ${stopName(h.stop)}.</small>` : b ? `<small>Monorail ${b.own} broke down, so trains behind it wait.</small>` : ''}</span><em class="${h || b ? 'slow' : ''}">${!run ? 'Closed' : h ? `${lateMin(h, t)} min` : b ? 'Delayed' : 'On time'}</em></div>`; }).join('')}${on[0] ? `<button class="act red" data-late="why" data-k="latewhy">${ME.name}, what’s the delay?</button><button class="act" data-late="see" data-k="latesee">See Monorail ${on[0].no}</button>` : wished && t < wished.a ? `<p class="note">Monorail ${wished.no} will wait at ${stopName(wished.stop)}.</p>` : mono.mayHold(t) ? '<button class="act" data-late="ask" data-k="lateask">Delay a monorail</button>' : ''}${was.length ? `<h3>Earlier today</h3>${was.map(h => `<p class="late-was"><b>${clock(h.a)}</b><span>${LINES[h.line].name}, ${Math.round(h.secs / 60 * 2) / 2} min. ${SLOW[h.why][0]}.</span></p>`).join('')}` : ''}${told ? `<p class="note"><b>${told} rider${told > 1 ? 's' : ''} reported a real delay.</b> See Rider reports.</p>` : ''}<p class="note">These delays are made up. Disney doesn’t share the real ones. Stuck on a real one? Report it to other riders.</p></section>`;
  };
  function toLate(who) { const h = late()[0]; if (who === 'ask') return holdIt(); if (!h) return; toTrain(h.id); if (who === 'why') tellAll(delaySays(h)); }
  const askHold = id => { const h = mono?.hold(now(), id); if (h) wished = h; refresh(); return h; };
  function holdIt(id) { const h = askHold(id); if (!h) return hint('Not right now. Try again in a few minutes', 5000); const s = h.a - now(); toTrain(h.id); if (!id) hint(`Monorail ${h.no} will wait at ${stopName(h.stop)} ${s < 45 ? 'in a moment' : `in about ${Math.max(1, Math.round(s / 60))} min`}`, 7000); else hint(`Monorail ${h.no} will wait at its next stop, ${stopName(h.stop)}`, 7000); render(true); }
  // the parks' hours, and Hudson reading them out
  const hoursCard = t => {
    const l = parksAt(t), n = l.filter(p => p.open).length, date = serviceDay(t), m = monoHours(t), rail = x => `${x.open ? 'Until about' : 'Starts at about'} ${x.h === 24 ? 'midnight' : clock(x.at)}`;
    return `<section class="card hrs"><h2>Park hours</h2><p>${n === 4 ? 'All four parks are open.' : n ? `${['', 'One park is', 'Two parks are', 'Three parks are'][n]} open.` : '<b>All four parks are closed right now.</b>'}</p>${facts(l.map(p => [RIDES[p.k].name, p.open ? `Open until ${clock(p.at)}` : `Closed. Opens at ${clock(p.at)}${p.later || now() < p.at && new Date(p.at * 1000).getDate() !== new Date(t * 1000).getDate() ? ' tomorrow' : ''}`]))}<h3>Monorail</h3>${facts([['Resort and Express', rail(m.main)], ['EPCOT Line', rail(m.epcot)]])}<button class="act" data-hours data-k="hours">${FACE}<span><b>${telling ? ME.name + ' is talking' : 'Hear it from ' + ME.name}</b></span></button><p class="note">${posted(l[0].later ? serviceDay(t + 86400) : date) ? 'As posted for these days.' : 'The usual hours.'} The monorail’s are worked out from them: an hour after the Magic Kingdom closes, and two after EPCOT. Disney changes them often, so check its app before you go.</p></section>`;
  };
  // fireworks: Disney's shows at the times they start, and one of our own whenever someone wants it
  let boom = null, watching = null, dusk = false, lent = false, fwT = -1, fwCue = '', fwOver = 0; const shellsOf = new Map(), fwTold = new Set(); // boom: our own show. watching: the park whose fireworks fill the screen. dusk: it is dark for them. lent: the sound was only turned on for this
  const fwNow = (t, park) => boom && t < boom.t0 + boom.secs && (!park || boom.park === park) ? boom : showing(t).find(s => !park || s.park === park) || null;
  const shells = s => { if (!shellsOf.has(s.key)) { if (shellsOf.size > 3) shellsOf.clear(); shellsOf.set(s.key, compose(s)); } return shellsOf.get(s.key); };
  const showCard = t => {
    const day = tonight(t), l = day.some(s => t < s.t0 + s.secs) ? day : tonight(t + 86400), on = showing(t), own = watching && boom && t < boom.t0 + boom.secs, left = s => Math.max(1, Math.ceil((s.t0 + s.secs - t) / 60));
    return `<section class="card fw"><h2>Fireworks</h2>${on.map(s => `<div class="told hot act-it"><small><em class="act-tag live">On now</em>${OVER[s.park][1]}</small><p><b>${s.name}</b></p><p>Started at ${clock(s.t0)}, about ${left(s)} minute${left(s) > 1 ? 's' : ''} left.</p></div>`).join('')}
      <div class="duo">${['M', 'E'].map(k => { const live = on.some(s => s.park === k), mine = watching === k; return `<button class="act${k === 'M' ? ' red' : ''}" data-show="${mine ? 'stop' : k}" data-k="fw${k}">${mine ? 'Stop watching' : live ? `Watch ${OVER[k][1]}` : k === 'M' ? 'Light up the castle' : 'Light up EPCOT'}</button>`; }).join('')}</div>${own ? '' : '<p class="note">Tap one and ' + ME.name + ' puts on a short show right now.</p>'}
      <h3>Disney’s shows ${l === day ? 'tonight' : 'tomorrow'}</h3>${facts(l.map(s => [clock(s.t0), `${s.name}, ${OVER[s.park][1]}${t >= s.t0 + s.secs ? ' (over)' : ''}`]))}
      <p class="note">${l[0].sure ? 'Times reported for the holidays.' : 'Disney’s usual times.'} They change, and storms can cancel a show, so check Disney’s app. The fireworks are our own drawing, not a copy of Disney’s shows.</p></section>`;
  };
  function toShow(park) { // look up at the sky over a park: at Disney's show if it is on, or at one of ours
    if (!mono || !far() && !stream.on()) return; sleighing = false; endRace(true, true); endParade(true); quitFolks(true); const t = now(), real = showing(t).some(s => s.park === park); boom = real ? null : { park, t0: t + .8, secs: OWN, own: true, name: ME.name + '’s own show', key: `own${park}${Math.floor(t)}` }; fwCue = ''; fwOver = 0; fwT = -1; const live = stream.on();
    (live ? f => f() : blink)(() => {
      const V = VIEW[park], tall = map.clientHeight / map.clientWidth; if (sys !== 'DIB' && sys !== 'SKY' || live) land('WDW'); if (scene.underground()) dive(false); go('home'); lock = false; Object.assign(goal, { x: PLACE.x + V.x, y: PLACE.y + V.y, h: V.h, dist: V.dist * Math.min(1.75, Math.max(phone.matches && !live ? 1.45 : 1, tall * 1.05)), yaw: V.yaw }); pitch(1); goal.pitch = V.pitch; snap = 3; watching = park; around = { sight: V.sight, show: true, h: V.h, yaw: V.yaw, t: performance.now() }; if (phone.matches) $('panel').classList.remove('big'); if (!live) render(true);
    });
    if (!live) { lent ||= !sound.on(); sound.set(true).then(() => { ears(); bot.quiet(); tellAll([[`fw-${real ? 'now' : 'own'}-${park}`], ['fw-tip-' + park]]); }); }
  }
  function endShow(quick) { // back to the map as it was
    if (!watching && !boom) return; const f = () => { watching = null; boom = null; fwOver = 0; if (around?.show) { around = null; if (!stream.on()) frameUp(); } if (!stream.on()) render(true); }; quick || stream.on() ? f() : blink(f); if (lent) { lent = false; if (!stream.on()) sound.set(false).then(ears); }
  }
  function fireworks(t, ms) { // every frame
    const park = watching || (Math.hypot(view.x - PLACE.x - VIEW.M.x, view.y - PLACE.y - VIEW.M.y) < Math.hypot(view.x - PLACE.x - VIEW.E.x, view.y - PLACE.y - VIEW.E.y) ? 'M' : 'E'), s = far() && mono ? fwNow(t, park) : null, T = s ? t - s.t0 : 0;
    if (watching && (!far() || snap < 1 && Math.hypot(view.x - PLACE.x - VIEW[watching].x, view.y - PLACE.y - VIEW[watching].y) > 3500)) endShow(true);
    else if (watching && !stream.on()) {
      if (!s) { if (!fwOver) { fwOver = ms; tellAll([['fw-end']]); } else if (ms - fwOver > 3600) endShow(); } else if (s.secs - T < FINALE && fwCue !== 'big') { fwCue = 'big'; tellAll([['fw-big']]); } else if (s.own && T > 30 && !fwCue) { fwCue = 'ooh'; tellAll([['fw-ooh-' + (1 + Math.floor(s.t0) % 4)]]); }
    }
    const want = watching ? 'show' : sleighing || marching?.p.kind === 'night' ? 'dark' : false; if (dusk !== want) { dusk = want; scene.theme(dusk || ROOT.dataset.theme); night(); } $('stage').classList.toggle('showtime', !!around?.show || sleighing || !!racing || !!marching || !!asking); $('stage').classList.toggle('racing', !!racing && !stream.on());
    const seen = s && !sleighing && (dusk || ROOT.dataset.theme === 'dark'); scene.fireworks(seen ? { shells: shells(s), T } : null);
    if (seen && dusk) { if (T > fwT && T - fwT < 1) for (const x of shells(s)) { if (x.b > T) { if (x.t > T) break; continue; } if (x.b > fwT) sound.boom(x.kind === 6 ? .25 : x.r / 95, x.kind); } fwT = T; }
  }
  /* Hudson's Monorail Race: one lap around the lagoon, just for fun */
  let racing = null, mine1 = '', tally = [0, 0], shot = -1, drawnRace = ''; // mine1: the color someone picked. tally: how many of the races it won
  const TINTS = t => [...TRAINS, ...(newOut(serviceDay(t)) ? NEW : [])], lower = s => s.toLowerCase();
  const raceCard = t => {
    if (!mono || !racing && !raceDay(t)) return ''; const l = TINTS(t), r = racing, T = r ? t - r.t0 : 0, w = r && T > RACE ? r.two[r.p.win] : null; return `<section class="card race"><h2>Monorail race</h2><p>${r ? w ? `<b>${w[0]}</b> won${r.pick ? w[0] === r.pick ? ', and you picked it!' : `. You picked ${r.pick}.` : '.'}` : `<b>${r.two[0][0]}</b> against <b>${r.two[1][0]}</b>, one lap around the lagoon.` : 'Two monorails, one lap around the lagoon. Pick a color and ' + ME.name + ' calls the race.'}</p>${r ? '<button class="act" data-race="stop" data-k="race">Stop the race</button>' : `<div class="wear" role="group" aria-label="Your color">${l.map(([n, c]) => `<button data-pick="${n}" data-k="pick${n}" aria-pressed="${mine1 === n}"><i style="background:${c}"></i>${n}</button>`).join('')}</div><button class="act red" data-race="go" data-k="race">${mine1 ? `Race with ${mine1}` : 'Start a race'}</button>`}${tally[1] ? `<p class="note">Your colors won ${tally[0]} of ${tally[1]}.</p>` : ''}<p class="note">Made up, and won by chance. The regular monorails come back when it’s over. Races are only here for Christmas and New Year’s: December 23 to 25, December 31 and January 1.</p></section>`;
  };
  const nextBloop = () => { if (take % TAKES.length === 0) TAKES.sort(() => Math.random() - .5); return TAKES[take++ % TAKES.length]; }; // all of them before one comes again
  async function toBloop() { // on the page: he comes on, it goes wrong, and he leaves
    if (gaffe) { gaffe = ''; bot.hide(); if (lent) { lent = false; sound.set(false).then(ears); } return render(true); }
    if (stream.on() || racing) return; if (telling) askHudson(); if (radio.on()) quitRadio(); if (bot.busy()) bot.quiet(); if (phone.matches) $('panel').classList.remove('big'); const id = (gaffe = nextBloop()); render(true); lent ||= !sound.on(); await sound.set(true); ears(); if (gaffe !== id) return; bot.show();
    await bot.sketch(id, take); if (gaffe !== id) return; await radio.nudge(deskOf()); if (gaffe !== id) return; gaffe = ''; render(true); setTimeout(() => { if (gaffe || bot.busy() || telling || radio.on() || stream.on()) return; bot.hide(); if (lent && !racing && !sleighing && !watching && !boom) { lent = false; sound.set(false).then(ears); } }, 700);
  }
  function toRace(pick, lead) { // lead: seconds until they go
    if (!mono || racing || !raceDay(now())) return false; const t = now(), l = TINTS(t).slice(), take = () => l.splice(Math.floor(Math.random() * l.length), 1)[0], a = pick && l.some(x => x[0] === pick) ? l.splice(l.findIndex(x => x[0] === pick), 1)[0] : take(), b = take(), two = Math.random() < .5 ? [a, b] : [b, a];
    if (watching || boom) endShow(true); if (sleighing) endSanta(true); endParade(true); quitFolks(true); racing = { t0: t + lead, two, p: racePlan(Math.floor(Math.random() * 4294967296)), pick, lanes: LANES(mono.info), said: new Set(), front: 0, spoke: 0 }; shot = -1; const live = stream.on();
    const f = () => { if (!racing) return; land('WDW'); if (scene.underground()) dive(false); go('home'); around = null; lock = false; if (phone.matches) $('panel').classList.remove('big'); if (!live) render(true); }; f();
    if (!live) { lent ||= !sound.on(); sound.set(true).then(() => { ears(); if (racing) { bot.quiet(); tellAll(raceHello()); } }); } return racing;
  }
  const raceHello = () => { const [a, b] = racing.two.map(x => lower(x[0])); return [['race-hi'], ['race-a-' + a], ['race-b-' + b]]; };
  function endRace(quick, next) { // next: something else takes over, with the sound and with what he says
    if (!racing) return; racing = null; $('race').hidden = true; drawnRace = ''; goal.h = 0; scene.gate(null); if (stream.on() || next) return; bot.quiet(); if (!quick) frameUp(); render(true); if (lent) { lent = false; sound.set(false).then(ears); } }
  // [until this far round, how far away, which way from straight behind them, tilt]
  const SHOTS = [[0, 135, 2.35, 1.27], [.07, 120, .5, 1.24], [.24, 175, 1.35, 1.22], [.36, 135, 2.5, 1.27], [.48, 430, .35, .72], [.63, 150, -.6, 1.22], [.77, 190, -1.5, 1.2], [.9, 135, -2.5, 1.27], [9, 165, 0, 1.24]];
  function raceFrame(t, ms) { // every frame: where the two are, who says what, and which camera
    const r = racing; if (!r) return null; if (!far() || mode.name !== 'home') { endRace(true); return null; } const T = t - r.t0, u = r.p.at(T), sit = r.lanes.map((l, i) => laneAt(l, u[i])), q = sit.map(x => scene.at(x.path, x.s)), over = T > RACE + AFTER; if (over && !stream.on()) { endRace(); return null; }
    const line = r.lanes.map(l => laneAt(l, 1)).map(x => ({ ...scene.at(x.path, x.s), back: x.back })), way = o => o.back ? [-o.hx, -o.hy] : [o.hx, o.hy], [lx, ly] = way(line[0]); scene.gate({ x: (line[0].x + line[1].x) / 2, y: -(line[0].z + line[1].z) / 2, hx: lx, hy: ly, since: T - RACE, tint: r.two[r.p.win][1] });
    const gap = (u[0] - u[1]) * LAP, front = Math.max(...u), end = T > RACE - 4.6, k = end ? SHOTS.length - 1 : T < 0 ? 0 : SHOTS.findIndex((s, i) => i && front < s[0]), [, d, side, tilt] = SHOTS[k], tall = Math.min(1.75, Math.max(1, 1.3 * map.clientHeight / map.clientWidth));
    const after = Math.max(0, Math.min(1, (T - RACE) / 3)), go2 = after * after * (3 - 2 * after) * .6, tr = { x: (q[0].x + q[1].x) / 2, y: -(q[0].z + q[1].z) / 2 }, L0 = { x: (line[0].x + line[1].x) / 2, y: -(line[0].z + line[1].z) / 2 };
    const [hx, hy] = way({ ...q[0], back: sit[0].back }), a = Math.atan2(end ? ly : hy, end ? lx : hx) + Math.PI + side + (T < 0 ? T * .02 : 0), c = end ? { x: L0.x + (tr.x - L0.x) * go2, y: L0.y + (tr.y - L0.y) * go2 } : tr; if (end) { const A = Math.atan2(ly, lx) + .42; goal.yaw = view.yaw + near0(Math.atan2(Math.cos(A), -Math.sin(A)) - view.yaw); } else goal.yaw = view.yaw + near0(Math.atan2(Math.cos(a), -Math.sin(a)) - view.yaw);
    Object.assign(goal, { x: c.x, y: c.y, h: end ? 15 : 9 - (phone.matches && !stream.on() ? 7 : stream.on() ? 6 : 0), dist: d * tall * (1 + go2 * .5) }); goal.pitch = tilt; if (k !== shot) { shot = k; snap = 2; }
    const say = l => { if (stream.on()) stream.say(l); else tellAll(l); r.spoke = T; }, once = (id, f) => { if (r.said.has(id)) return; r.said.add(id); f(); }, quiet = stream.on() ? stream.quiet() : !bot.busy() && !sound.talking(), name = i => lower(r.two[i][0]);
    if (T > -2.1 && T < 0) once('go', () => { bot.quiet(); say([['race-go']]); }); if (T > 0) once('start', () => sound.sting('game'));
    if (T > 3 && T < RACE - 2) { const now1 = gap > 5 ? 1 : gap < -5 ? 2 : 0; if (now1 && now1 !== r.front) { if (quiet || r.front) { if (r.front && !quiet) { if (T - r.spoke > 1.2) bot.quiet(); else return finishRace(); } r.front = now1; say([['race-lead-' + name(now1 - 1)]]); } } else if (quiet && T - r.spoke > 1.5) { const p = PLACES.find(([v, id]) => front > v - .012 && front < v + .06 && !r.said.has(id)); if (p) once(p[1], () => say([['race-' + p[1]]])); else if (T > 12 && T - r.spoke > 4) { if (Math.abs(gap) < 9) ['close', 'hot'].some(id => !r.said.has(id) && (once(id, () => say([['race-' + id]])), true)); else if (Math.abs(gap) > 44) once('gap', () => say([['race-gap']])); } } }
    if (T >= RACE) once('won', () => { bot.quiet(); sound.sting('win'); const yes = r.pick && r.two[r.p.win][0] === r.pick; if (r.pick) { tally[1]++; if (yes) tally[0]++; } say([['race-win-' + name(r.p.win)], ...(r.p.close ? [['race-photo']] : []), ...(r.pick ? [[yes ? 'race-yours' : 'race-not']] : []), ...(stream.on() ? [['race-end']] : [])]); bot.cheer(); if (!stream.on()) render(true); });
    return finishRace();
    function finishRace() {
      const first = gap >= 0 ? 0 : 1, won = T >= RACE, dist = Math.abs(gap) * 3.28084, head = T < -3 ? `Starting in ${Math.ceil(-T)}` : T < 0 ? `${Math.ceil(-T)}` : won ? `${r.two[r.p.win][0]} wins!` : T < 2 ? 'Go!' : dist < 16 ? 'Side by side' : `${r.two[first][0]} leads by ${Math.round(dist / 5) * 5} feet`;
      const h = `<p class="${T < 0 && T >= -3 ? 'big' : ''}">${head}</p>${r.two.map(([n, c], i) => `<div class="lane${won && r.p.win === i ? ' won' : ''}"><b><i style="background:${c}"></i>${n}${r.pick === n ? '<small>Yours</small>' : ''}</b><span><s style="background:${c}"></s></span></div>`).join('')}`; if (h !== drawnRace) { drawnRace = h; $('race').innerHTML = h; const under = stream.on() && innerHeight > innerWidth && $('air').querySelector('.air-race'); $('race').style.top = under ? Math.round(under.parentElement.getBoundingClientRect().bottom + 10) + 'px' : ''; } $('race').hidden = false; $('race').querySelectorAll('.lane s').forEach((e, i) => (e.style.width = Math.max(1, Math.min(100, u[i] * 100)).toFixed(1) + '%'));
      return sit.map((x, i) => ({ id: 'race' + i, path: x.path, line: x.line, s: x.s, back: x.back, follow: null, sys: 'WDW', no: r.two[i][0], tint: r.two[i][1], next: 1, leg: 0, f: 0, at: null, left: 0, been: 0, cars: 6 }));
    }
  }
  /* The parades at the Magic Kingdom: Disney's when they go by, and our own whenever someone wants one */
  const ownSet = { xmas: Math.floor(Math.random() * 3), day: Math.floor(Math.random() * 3), night: Math.floor(Math.random() * 3) }; // other floats every time
  let marching = null, ours = null, parTag = null; const parTold = new Set(), KINDS3 = [['xmas', 'Christmas parade'], ['day', 'Daytime parade'], ['night', 'Night parade']], TUNE = { xmas: 'merry', day: 'day', night: 'star' }, xmasNow = t => { const { md } = newYork(t * 1000); return md >= 1115 || md <= 101; }; // marching: the camera is there. ours: the one that is ours
  const goesBy = t => (ours && t < ours.t0 + MARCH ? ours : passing(t));
  const paradeCard = t => {
    const all = parades(t), l = all.some(p => t < p.t0 + p.secs) ? all : parades(t + 86400), on = passing(t), m = marching; return `<section class="card fw par"><h2>Parades</h2>${on ? `<div class="told hot act-it"><small><em class="act-tag live">On now</em>Magic Kingdom</small><p><b>${on.name}</b></p><p>Started at ${clock(on.t0)}, about ${Math.max(1, Math.ceil((on.t0 + on.secs - t) / 60))} minutes left.</p></div>` : ''}${m ? '<button class="act red" data-par="stop" data-k="par">Stop watching</button><p class="note"><b>Floats this time:</b> ' + floatsOf(m.p).join(', ') + '.</p>' : `${on ? '<button class="act red" data-par="real" data-k="parreal">Watch it go by</button>' : ''}${on ? `<p class="note"><b>Floats this time:</b> ${floatsOf(on).join(', ')}.</p>` : ''}<p class="note">${on ? 'Or start' : 'Start'} one of ${ME.name}’s own. The floats change every time.</p><div class="trio">${KINDS3.filter(([k]) => k !== 'xmas' || xmasNow(t)).map(([k, n]) => `<button class="act" data-par="${k}" data-k="par${k}">${n}</button>`).join('')}</div>`}
      <h3>Disney’s parades ${l === all ? 'today' : 'tomorrow'}</h3>${facts(l.map(p => [clock(p.t0), `${p.name}${t >= p.t0 + p.secs ? ' (over)' : ''}`]))}<p class="note">${l[0].sure ? 'Times reported for the holidays.' : 'Disney’s usual time.'} They change, and rain can cancel one, so check Disney’s app. The floats, the band and the animals in costume are our own, not Disney’s. The music is old carols and tunes we wrote, played with sounds recorded from real instruments.</p></section>`;
  };
  function toParade(kind) { // kind: real for Disney's, or one of ours
    if (!mono || !far() && !stream.on()) return false; const t = now(), real = kind === 'real' ? passing(t) : null; if (kind === 'real' && !real) return false; if (watching || boom) endShow(true); if (racing) endRace(true, true); if (sleighing) endSanta(true); quitFolks(true); ours = real ? null : { kind, own: true, set: ownSet[kind]++ % 3, t0: t + .6, secs: MARCH, name: `${ME.name}’s own ${{ xmas: 'Christmas', day: 'daytime', night: 'night' }[kind]} parade`, key: 'own' + Math.floor(t) };
    const live = stream.on(); (live ? f => f() : blink)(() => { land('WDW'); if (scene.underground()) dive(false); go('home'); around = null; lock = false; if (phone.matches) $('panel').classList.remove('big'); marching = { p: real || ours, key: '', said: new Set(), from: performance.now(), hello: false }; if (!live) render(true); });
    if (!live) { lent ||= !sound.on(); sound.set(true).then(() => { ears(); bot.quiet(); }); } return true;
  }
  function endParade(quick) { if (!marching && !ours) return; const was = marching; marching = null; ours = null; if (!was) return; goal.h = 0; if (stream.on()) return; if (quick) goal.dist = Math.max(goal.dist, 300); else frameUp(); render(true); if (!bot.busy() && !telling && !radio.on()) bot.hide(); if (lent && !quick) { lent = false; setTimeout(() => stream.on() || telling || sound.set(false).then(ears), 1800); } }
  function paradeFrame(t, ms) { // every frame: what goes by, the camera, the band, and what the two of them say about it
    const p = far() && mono ? asking ? { kind: 'folks', t0: asking.t0, ...asking } : goesBy(t) : null; scene.parade(p, t); if (ours && t >= ours.t0 + MARCH && !marching) ours = null; const m = marching;
    { let v = 0; if (p && p.kind !== 'folks' && sound.on() && !plat) { let d = 1e9; for (const u of inLine(p)) { const q = inParade(p, u.off, t); if (q.out) d = Math.min(d, Math.hypot(PLACE.x + q.x - view.x, PLACE.y + q.y - view.y)); } v = m ? 1 : Math.max(0, 1 - Math.max(0, d - 40) / 260) * Math.max(0, 1 - Math.max(0, view.dist - 150) / 900); if (ours) v *= Math.min(1, Math.max(0, (ours.t0 + MARCH - t) / 3)); } sound.music(p && v ? { [TUNE[p.kind]]: .62 * v, crowd: (p.own && (t - p.t0 < 8 || t > p.t0 + MARCH - 9) ? .34 : .13) * v } : {}); }
    if (!m) return; if (!far() || mode.name !== 'home' || around || racing || sleighing || watching) return void endParade(true); if (t >= m.p.t0 + m.p.secs) { if (!stream.on()) endParade(); return; }
    const c = paradeShot(m.p, t), q = inParade(m.p, c.off, t), rear = m.p.kind === 'night' && !m.p.own ? Math.PI : 0, tall = Math.min(1.7, Math.max(1, 1.25 * map.clientHeight / map.clientWidth)), dist = c.dist * (c.u ? 1 + (tall - 1) * .55 : tall), tilt = c.tilt - (m.p.own ? 0 : .15), most = Math.asin(Math.min(1, (m.p.own ? 11.5 : 7.5) / (dist * Math.sin(tilt)))), a = Math.atan2(q.hy, q.hx) + Math.sign(c.side) * Math.min(calm.matches ? .3 : Math.abs(c.side), most) + rear; goal.yaw = view.yaw + near0(Math.atan2(Math.cos(a), -Math.sin(a)) - view.yaw); // most: not behind the shops
    const low = phone.matches && !stream.on() ? .1 : 0; Object.assign(goal, { x: PLACE.x + q.x + Math.sin(goal.yaw) * dist * low, y: PLACE.y + q.y - Math.cos(goal.yaw) * dist * low, h: c.u ? 3.1 : 4, dist }); goal.pitch = tilt; if (c.key !== m.key) { m.key = c.key; snap = 2; }
    const say = l => (stream.on() ? stream.say(l) : tellAll(l, true)), quiet = stream.on() ? stream.quiet() : !bot.busy() && !telling && !sound.talking(), end = m.p.own && t > m.p.t0 + MARCH - 11;
    if (!m.hello) { if (ms - m.from > 700 && quiet) { m.hello = true; const k = m.p.kind; say([[`par-${m.p.own ? 'own' : 'now'}-${k}`], [m.p.own ? 'mom-par-hi' : 'mom-par-back'], ...(m.p.own ? [] : [[k === 'night' ? 'par-way-night' : 'par-way']])]); bot.cheer(); } }
    else if (end) { if (quiet && !m.said.has('end')) { m.said.add('end'); say([['par-end'], ['mom-par-end']]); bot.cheer(); } }
    else if (c.u && quiet && !m.said.has(c.u.id)) { m.said.add(c.u.id); say([[c.u.say], ['mom-' + c.u.say], ...(m.said.size === 4 ? [['par-crowd']] : m.said.size === 2 && m.p.kind === 'xmas' && !m.p.own ? [['par-songs']] : [])]); }
  }
  /* Nova: the monorail we made up. Some trains have it, all of them, or none */
  let novas = 'SOME'; try { const k = localStorage.getItem('pathwaze-nova'); if (['SOME', 'ALL', 'OFF'].includes(k)) novas = k; } catch {}
  const isNova = no => { const d = serviceDay(now()); return newOut(d) && (novas === 'ALL' || novas === 'SOME' && !!no && novaDay(no, d)); }; let merry = true; try { merry = localStorage.getItem('pathwaze-merry') !== 'off'; } catch {}
  const wrap = no => { const d = serviceDay(now()); return merry && no && merryTime(d) && !isNova(no) ? merryOn(no, d) : 0; }; scene.nova(isNova, wrap); // the Christmas clothes an original monorail has on
  const merryCard = () => { if (!merryTime(serviceDay(now()))) return ''; const l = monoOut().filter(x => wrap(x.no)); return `<section class="card nova merry"><h2>Christmas monorails</h2><img src="data/merry.webp" width="1200" height="675" alt="Four monorails: one striped like a candy cane, one blue with snowflakes, one like gingerbread with icing, and one green with garlands and lights"><p>Some of the original monorails are dressed up for the holidays, until January 6. We drew the designs ourselves.</p>${l.length ? `<div class="wear">${l.map(x => `<button data-merry="${x.id}" data-k="merry${x.no}">${WRAPS[wrap(x.no)]}<small>Monorail ${x.no}</small></button>`).join('')}</div>` : merry ? '<p class="note">None are running now.</p>' : ''}<button class="link" data-merryset data-k="merryset">${merry ? 'Take the Christmas designs off' : 'Put the Christmas designs back on'}</button></section>`; };
  const setMerry = () => { merry = !merry; try { localStorage.setItem('pathwaze-merry', merry ? 'on' : 'off'); } catch {} render(true); };
  function toMerry(id) { const x = monoOut().find(x => x.id === id), k = x && wrap(x.no); if (!k) return; toTrain(id); tellAll([[`merry-${k}`], ...(k === 1 ? [['mom-merry1'], ['pal-merry1']] : k === 3 ? [['mom-merry3'], ['pal-merry3']] : [])]); }
  const setNova = k => { novas = k; try { localStorage.setItem('pathwaze-nova', k); } catch {} render(true); };
  const novaOut = () => monoOut().filter(x => isNova(x.no));
  const novaCard = () => { if (!newOut(serviceDay(now()))) return ''; const n = novaOut().length; return `<section class="card nova"><h2>Meet Nova</h2><img src="data/nova.webp" width="1200" height="560" alt="A monorail with a long pointed nose, a glass bubble over the cab, a fin on the roof and a dark blue lower half full of little lights"><p>A brand new monorail nobody has seen before. We designed it ourselves, so Disney doesn’t have one.</p>${n ? '<button class="act red" data-novago data-k="novago">Ride Nova</button>' : ''}<div class="wear" role="group" aria-label="Which trains are Nova">${[['SOME', 'Both kinds'], ['OFF', 'Only the originals'], ['ALL', 'Only Nova']].map(([k, w]) => `<button data-nova="${k}" data-k="nova${k}" aria-pressed="${novas === k}">${w}</button>`).join('')}</div>${novas === 'OFF' ? '' : `<p class="note">${n ? `${n} running now${novas === 'ALL' ? '' : ', next to the original monorails'}.` : 'None are running now.'}</p>`}</section>`; };
  function toNova() { const l = novaOut(), x = l.filter(x => !locate(x, now()).stopped).sort((a, b) => (a.line === 'WDW_E') - (b.line === 'WDW_E'))[0] || l[0]; if (!x) return hint('No monorails are running right now', 5000); toTrain(x.id); tellAll([['nova-hi'], ['mom-nova'], ['pal-nova']]); }
  /* Hudson and his mom: talking with each other or with the AI dispatcher, and asking people in the parks how they are doing */
  let asking = null; const openParks = t => { const l = parksAt(t).filter(p => p.open).map(p => p.k); return ['M', 'E', 'H', 'A'].filter(k => l.includes(k) && (!ASK[k].far || disState === 'ready')); }; let askTurn = 0;
  const vacCard = () => !ME.sub ? '' : `<section class="card tell vac"><h2>Hudson’s on vacation</h2>${postcard(now())}<p>He and his mom are at ${placeName(now())}. Brooks is looking after the trains.</p><button class="act" data-pals data-k="pals">${PALS}<span><b>${telling ? 'On the phone' : 'Call Hudson'}</b><small>${telling ? 'One moment' : 'Ask how his vacation is going'}</small></span></button></section>`;
  const palsCard = () => ME.sub ? '' : `<button class="act" data-pals data-k="pals">${PALS}<span><b>${telling ? 'They’re talking' : 'Hudson and his mom'}</b><small>${telling ? 'One moment' : 'Jokes with each other and the AI dispatcher'}</small></span></button>`;
  const folksCard = t => { const l = parksAt(t), n = l.some(p => p.open); return `<section class="card tell"><h2>How’s everybody doing?</h2>${asking ? `<p>${ME.sub ? 'Brooks is' : 'Hudson and his mom are'} asking people at <b>${ASK[asking.k].name}</b>.</p><button class="act" data-folks="stop" data-k="folks">Stop</button>` : n ? `<button class="act" data-folks="go" data-k="folks">${PALS}<span><b>Ask people in the parks</b><small>${ME.sub ? 'Brooks walks' : 'Hudson and his mom walk'} up to three of them</small></span></button>` : `<p>The parks are closed, so there’s nobody to ask. The first one opens at ${clock(Math.min(...l.map(p => p.at)))}.</p>`}<p class="note">The people and their answers are made up, with AI voices.</p></section>`; };
  async function toFolks() { // a park that is open
    const l = mono ? openParks(now()) : []; if (!l.length || asking) return null; const live = stream.on(), k = l[askTurn++ % l.length], S = ASK[k], d = Math.hypot(S.back[0] - S.x, S.back[1] - S.y); if (watching || boom) endShow(true); if (racing) endRace(true, true); if (sleighing) endSanta(true); if (marching) endParade(true);
    (live ? f => f() : blink)(() => { if (sys !== 'DIB' && sys !== 'SKY' || live) land('WDW'); if (scene.underground()) dive(false); go('home'); around = null; lock = false; asking = { k, x: S.x, y: S.y, hx: -(S.back[0] - S.x) / d, hy: -(S.back[1] - S.y) / d, n: 0, t0: now(), at: 0, from: performance.now() }; if (phone.matches) $('panel').classList.remove('big'); if (!live) render(true); }); if (live) return k;
    const mine = now(); await new Promise(r => setTimeout(r, 500)); lent ||= !sound.on(); await sound.set(true); ears(); if (!asking || asking.t0 < mine - 5) return; const it = asking; bot.quiet(); bot.show(); bot.friend(true); await tellAll(guests()); if (asking === it) setTimeout(() => asking === it && quitFolks(), 900); return k;
  }
  function quitFolks(quick) { if (!asking) return; asking = null; goal.h = 0; if (stream.on()) return; if (telling || bot.busy()) bot.quiet(); if (!quick) frameUp(); render(true); if (!quick) { bot.hide(); if (lent) { lent = false; sound.set(false).then(ears); } } }
  function folksFrame(t, ms) {
    const o = asking; if (!o) return; if (!far() || mode.name !== 'home' || around || racing || sleighing || watching || marching) return void quitFolks(true); const n = +(/-ask(\d+)$/.exec(bot.log.at(-1) || '')?.[1] || 0); if (n && n !== o.n) { o.n = n; o.at = t - o.t0; snap = 2; }
    const s = [.32, -.38, .2, -.24][o.n % 4] + (calm.matches ? 0 : .05 * Math.sin((ms - o.from) / 5000)), a = Math.atan2(o.hy, o.hx) + s, tall = Math.min(1.5, Math.max(1, 1.1 * map.clientHeight / map.clientWidth)), dist = (o.n ? 9.5 : 24) * tall, low = phone.matches && !stream.on() ? .1 : stream.on() && innerHeight > innerWidth ? .06 : 0; goal.yaw = view.yaw + near0(Math.atan2(Math.cos(a), -Math.sin(a)) - view.yaw); const aside = phone.matches || !o.n || innerHeight > innerWidth ? 0 : stream.on() ? 1.1 : -1.3; Object.assign(goal, { x: PLACE.x + o.x + Math.cos(goal.yaw) * aside, y: PLACE.y + o.y + Math.sin(goal.yaw) * aside, h: 1.7 - dist * low, dist }); goal.pitch = o.n ? 1.42 : 1.3;
  }
  async function toBanter() { if (stream.on() || radio.on()) return; if (telling || bot.busy()) return; const b = ME.sub ? { kind: 'call', list: fromAfar(now(), true) } : banter(); lent ||= !sound.on(); await sound.set(true); ears(); await tellAll(b.list); if (b.kind !== 'call' && !stream.on() && !radio.on() && !telling && !bot.busy()) await radio.nudge(deskOf()); if (lent && !marching && !asking && !watching && !sleighing) { lent = false; sound.set(false).then(ears); } }
  /* Santa: from December 23 to 25 he is over New York or over Walt Disney World, and the camera can fly along */
  let sleighing = false, sleighFrom = 0, sleighTag = null, jingled = 0, snCue = 0; const herePlace = () => (far() ? 'FL' : 'NY'), CITY = { NY: 'New York', FL: 'Walt Disney World' };
  const SANTA = ['santa-deer', 'santa-lamp', 'santa-gifts', 'santa-times', 'santa-sleep', 'santa-cookies', 'santa-tickets'], SNICK = ['sn-ho', 'sn-list', 'sn-clear', 'sn-trains'], santaLine = (i, t = now()) => SANTA.filter(k => k !== 'santa-gifts' || view.dist < 1500)[(i + Math.floor(t / 600)) % (view.dist < 1500 ? SANTA.length : SANTA.length - 1)];
  const santaHello = t => { const q = santaAt(t); return q?.place ? [['santa-' + q.place.toLowerCase()], ['santa-' + santaDay(t)]] : null; };
  const santaCard = t => {
    const q = santaAt(t), day = santaDay(t); if (!q) return ''; return `<section class="card santa"><h2>Santa’s sleigh</h2><p>${sleighing ? 'You’re flying along with him.' : q.place ? `He’s over <b>${CITY[q.place]}</b> right now${q.left < 90 ? ', but not for long' : ''}.` : `He’s on his way to <b>${CITY[q.to]}</b>. There in ${Math.ceil(q.left)} seconds.`} ${{ test: 'This is a practice flight. The big night is December 24.', eve: 'It’s the big night!', day: 'Merry Christmas! One more lap before he goes home.' }[day]}</p><button class="act red" data-santa="${sleighing ? 'stop' : 'go'}" data-k="santa">${sleighing ? 'Stop following Santa' : 'Fly with Santa'}</button><p class="note">Santa keeps his real route a secret, so this one is ours. He’s here from December 23 to 25.</p></section>`;
  };
  // Riding along on the parks' rides
  const rideOn = createRideAlong({ now, goal, view, PLACE, waits: () => waits, hours: t => mono?.parks(dayOf(t, 0).date), wide: () => disState === 'ready', tall: () => map.clientHeight > map.clientWidth, snap: () => (snap = 3), streaming: () => stream.on(), scene: o => scene.rides(o),
    load: async () => { hint('Loading that park…', 20000); await loadDisney(); hint(''); if (disState !== 'ready') hint('That part of the map could not load. Try again', 3500); return disState === 'ready' && far(); },
    enter: f => { const g = () => { if (watching || boom) endShow(true); if (racing) endRace(true, true); if (sleighing) endSanta(true); endParade(true); quitFolks(true); if (!far()) land('WDW'); go('home'); around = null; lock = false; f(); if (phone.matches) $('panel').classList.remove('big'); if (!stream.on()) { render(true); $('panel').scrollTop = 0; } }; g(); } });
  function endRide(quick) { if (!rideOn.stop()) return; goal.h = 0; if (stream.on()) return; goal.dist = Math.max(goal.dist, quick ? 220 : 420); render(true); }
  async function toRun(k, i) { if (k === 'stop') return endRide(); if (k === 'next') k = rideOn.next(); if (telling) askHudson(); if (await rideOn.go(k, i) && !stream.on()) runTalk(rideOn.k()); }
  const runTalk = k => { if (SAID['lap-' + k]) tellAll([[rideOn.up(k) ? 'lap-' + k : 'lap-shut']]); };
  async function toSanta() {
    const t = now(), q = santaAt(t); if (!q) return; if (!q.place) return void hint(`He’s between cities. Try again in ${Math.ceil(q.left)} seconds`, 5000); if (q.place === 'FL' && !mono) { hint('Loading Walt Disney World…', 6000); await need('WDW'); if (!mono) return void hint('Walt Disney World could not load', 4000); if (santaAt(now())?.place !== 'FL') return; }
    const f = () => { const q = santaAt(now()); if (!q?.place) return; if (watching || boom) endShow(true); if (racing) endRace(true, true); endParade(true); quitFolks(true); if ((q.place === 'FL') !== far()) land(q.place === 'FL' ? 'WDW' : 'ALL'); if (scene.underground()) dive(false); go('home'); around = null; lock = false; sleighing = true; sleighFrom = performance.now(); snCue = 0; Object.assign(goal, { x: q.x, y: q.y, h: q.h, dist: 112 * Math.min(1.9, Math.max(1, 1.5 * map.clientHeight / map.clientWidth)) }); goal.pitch = 1.2; goal.yaw = santaYaw(q, 0); snap = 3; if (phone.matches) $('panel').classList.remove('big'); if (!stream.on()) render(true); };
    if (stream.on()) f(); else { blink(f); lent ||= !sound.on(); sound.set(true).then(() => { ears(); bot.quiet(); tellAll([...santaHello(now()) || [], ['sn-ho'], [santaLine(0)]]); }); }
  }
  const santaYaw = (q, s) => { const a = Math.atan2(q.hy, q.hx) + Math.PI - 1.15 - .95 * Math.sin(s / 13); return Math.atan2(Math.cos(a), -Math.sin(a)); }; // from behind on one side, round to the front of the sleigh, and back
  function endSanta(quick) { endRide(true); if (!sleighing) return; sleighing = false; goal.h = 0; if (!stream.on()) { if (!quick) frameUp(); else goal.dist = Math.max(goal.dist, 1400); render(true); if (lent) { lent = false; sound.set(false).then(ears); } } }
  function santaFrame(t, ms) { // every frame
    const q = santaAt(t); scene.santa(q?.place === herePlace() ? t : 0); if (!sleighing) return;
    if (!q?.place || q.place !== herePlace() || mode.name !== 'home') { const to = q && !q.place && !stream.on() && q.to, back = to && lent; if (to) lent = false; endSanta(!!q && mode.name !== 'home'); if (to) { hint(`Santa just left for ${CITY[to]}!`, 7000); bot.quiet(); tellAll([[to === 'FL' ? 'santa-offny' : 'santa-offfl']]).then(() => back && !stream.on() && sound.set(false).then(ears)); } return; }
    goal.x = q.x + q.hx * 17; goal.y = q.y + q.hy * 17; goal.h = q.h + 4 - view.dist * (stream.on() ? .07 : phone.matches ? .045 : .03); /* the middle of the team, a little above the captions */ const s = (ms - sleighFrom) / 1000; goal.yaw = view.yaw + near0(santaYaw(q, calm.matches ? 0 : s) - view.yaw); if (snap < 1 && Math.hypot(view.x - q.x, view.y - q.y) > 400) snap = 2;
    if (ms - jingled > 390) { jingled = ms; sound.jingle(Math.round(ms / 390) % 2 ? .6 : 1); } if (!stream.on() && s > 34 + snCue * 24 && !bot.busy() && !telling) { snCue++; tellAll([[snCue % 3 === 0 ? SNICK[Math.floor(s) % 4] : santaLine(snCue)]]); }
  }
  let parTurn = 0, beds = []; // the monorails that sleep
  const setShows = t => { for (const s of showing(t)) if (!fwTold.has(s.key)) { fwTold.add(s.key); if (far() && !stream.on() && !watching && t - s.t0 < 30) hint(`The fireworks are starting over ${OVER[s.park][0]}!`, 8000); } const p = passing(t); if (p && !parTold.has(p.key)) { parTold.add(p.key); if (far() && !stream.on() && !marching && t - p.t0 < 40) hint('A parade is starting at the Magic Kingdom!', 8000); } if (mono && far() && !stream.on()) { const h = mono.homing(t), k = h.length && serviceDay(t); if (k && t >= h.reduce((a, x) => Math.min(a, x.from), 1e12) && t < h.reduce((a, x) => Math.min(a, x.from), 1e12) + 40 && !parTold.has(k)) { parTold.add(k); hint('The monorail is closed. Its trains are driving to the shop', 9000); } } };
  // the shop where the monorails are kept, and who is in it now
  const barn = t => {
    const l = mono.asleep(t), out = monoOut().length, way = f => trains.filter(x => x.sys === 'WDW' && x[f] && visible(x, t)), home = way('home'), up = way('fresher'), chip = x => `<span class="chip"><i style="background:${x.tint}"></i>${x.no}</span>`, go = x => `<button data-train="${x.id}" data-k="b${x.no}"><i style="background:${x.tint}"></i>${x.no}</button>`, open = l.filter(x => x.outside);
    return `<section class="card fleet mono"><h2>Where the monorails sleep</h2><p class="note">A two-story shop behind the Magic Kingdom. Monorails park upstairs, steam trains downstairs. When the monorail closes, its trains drive here one after another. In the morning they come out again.</p><div class="tally"><p><b>${l.length}</b>in the shop, about</p><p><b>${out + home.length + up.length}</b>out ${out ? 'running' : 'on the beam'}</p></div>${home.length ? `<h3>On the way to bed</h3><p class="note">Tap one to ride along.</p><div class="wear">${home.map(go).join('')}</div>` : ''}${up.length ? `<h3>Just woke up</h3><p class="note">Tap one to ride along.</p><div class="wear">${up.map(go).join('')}</div>` : ''}<h3>In the shop</h3><div class="wear">${l.filter(x => !x.outside).map(chip).join('')}</div>${open.length ? `<h3>On the beam outside</h3><div class="wear">${open.map(chip).join('')}</div>` : ''}<button class="act" data-mark="barn" data-k="barn">Look inside</button><p class="note">Which trains are in there, and when each one goes, is a guess. The shop isn’t open to visitors.</p></section>`;
  };
  // Hudson's guess for the next morning: which trains will run, where, and which leaves the shop first
  const dawnWhen = d => { const n = newYork(now() * 1000); return d.today || String(n.y * 10000 + n.md) === d.date ? 'this morning' : 'tomorrow morning'; }, and1 = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`;
  const dawnCard = t => { const d = mono.dawn(t), w = dawnWhen(d); return `<section class="card fleet mono dawn tell"><h2>${w[0].toUpperCase() + w.slice(1)}</h2><p class="note">${ME.name}’s guess for the trains that come out of the shop before ${clock(d.opens)}.</p>${d.lines.map(([k, l]) => `<h3>${LINES[k].name}</h3><div class="wear">${l.map(x => `<span class="chip"><i style="background:${x.tint}"></i>${x.no}</span>`).join('')}</div>`).join('')}<p><b>Monorail ${d.first.no}</b> comes out first.</p><button class="act" data-dawn data-k="dawn">${FACE}<span><b>${telling ? ME.name + ' is talking' : 'Hear ' + ME.name + '’s guess'}</b></span></button><p class="note">${d.list.some(x => x.fresh) ? 'Three of them are our own made-up colors, which only come out every other weekend. ' : ''}Disney doesn’t say which trains it will use, so this is a guess.</p></section>`; };
  function dawnWords(t) { // one sentence for each line, from pieces said one after another
    const d = mono.dawn(t), low = s => s.toLowerCase(), o = [['dawn-hi' + (dawnWhen(d) === 'this morning' ? '0' : '')]]; for (const [k, l] of d.lines) { const text = `${SAID['dawn-' + low(k.at(-1))][0].replace('.', ':')} ${and1(l.map(x => x.no))}.`, c = k.at(-1).toLowerCase(); o.push(['dawn-' + c, null, { gap: 0, text }], ...l.map((x, i) => [`dawn-${i === l.length - 1 ? 'l' : 'c'}-${low(x.no)}`, null, { gap: i === l.length - 1 ? .5 : 0, text }])); }
    const text = `And the first one out of the shop will be Monorail ${d.first.no}!`; o.push(['dawn-first', null, { gap: 0, text }], ['dawn-f-' + low(d.first.no), null, { gap: .5, text }]); if (d.list.some(x => x.fresh)) o.push(['dawn-new']); o.push(['dawn-end'], ['mom-dawn']); return o;
  }
  const wraps = running => `<section class="card fleet mono"><h2>Bus themes</h2><p class="note">Every bus wears one of eight looks. Tap one to ride along.</p><div class="wear">${THEMES.map(([n, c], i) => { const l = running.filter(x => x.car === 'DBUS' + i), x = l.find(x => !locate(x, now()).stopped) || l[0]; return `<button ${x ? `data-train="${x.id}"` : 'disabled'} data-k="wrap${i}"><i style="background:${c}"></i>${n}<small>${l.length}</small></button>`; }).join('')}</div><p class="note">Our own designs, without Disney’s characters. The colored panel on the roof shows where a bus is going.</p></section>`;
  const hotels = () => `<section class="card"><h2>Where are you staying?</h2><p class="note">Pick your hotel to see its next buses.</p><div class="wear">${[...dis.hotels].sort((a, b) => ST[a].name.localeCompare(ST[b].name)).map(k => `<button data-stop="${k}" data-k="h${k}">${ST[k].name}</button>`).join('')}</div><p class="note">Big hotels have more than one bus stop. This map shows the main one.</p></section>`;
  // ride wait times in the four parks, for both of Disney's pages
  const rideTold = new Set(); // ride news that Hudson has already told, here or in the stream
  let waits = null, rideNews = [], waitState = 'loading', waitAt = 0, park = 'M', every1 = false;
  async function freshWaits() { if (document.hidden || now() - waitAt < 240) return; waitAt = now(); const w = await pollWaits(); if (w) { rideNews = [...rideNews, ...rideChanges(waits, w, now())].slice(-12); waits = w; waitState = 'ready'; } else { waitAt -= 180; if (!waits) waitState = 'failed'; } if (far()) render(); } // after a failure, again in a minute
  setInterval(() => far() && (freshWaits(), freshCalls()), 20000);
  /* The weather and the recap of the day */
  const daily = createDaily({
    now, esc, clock, get: askRelay, far: () => far(), host: () => ME.name, style: k => style(k), sysOf, lineName: k => LINES[k].name, parkName: k => RIDES[k].name, changed: () => { render(); },
    wantsParks: () => stream.on() ? stream.only() === 'WDW' : mode.name === 'home' && sys === 'WDW', recapLink: () => `<a class="act" href="${pageTo('disney-recap')}"${BLANK} data-k="daypage">Open the Disney Recap page</a>`,
    wantsRecap: () => stream.on() || mode.name === 'home' && (sys === 'ALL' || sys === 'WDW'), tables: () => ({ PATH: scheduled, MN: mn?.between, NJT: nj?.between, SUB: sub?.between }),
    broken: d => { const t = now(), noon = dayStart(Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6))) + 43200; return mono ? mono.troubles(noon).filter(x => x.t1 < t) : []; },
    reads: (k, text) => `<button class="act" data-read="${k}" data-k="rd${k}">${FACE}<span><b>${telling ? ME.name + ' is talking' : text}</b><small>${telling ? 'Tap to stop' : 'Out loud'}</small></span></button>`,
  });
  function readOut(k) { const l = k === 'wx' ? daily.words() : daily.recap(far() ? 'WDW' : '')?.scenes.flatMap(s => s.words); if (bot.busy()) return void bot.quiet(); if (l?.length) tellAll(l); }
  const showRecap = () => { goStream({ wish: far() ? 'WDW' : 'both', recap: true }); };
  /* The sheriff's calls around Disney: the list, the places on the map, and Hudson reading them out */
  let cops = null, copsAt = 0, copState = 'loading', copSaid = ''; const copTags = new Map(), upper = s => s[0].toUpperCase() + s.slice(1);
  async function freshCalls() { if (document.hidden || now() - copsAt < 75) return; copsAt = now(); const c = await pollCalls(); copState = c || cops ? 'ready' : 'down'; if (c) cops = c; if (far()) refresh(); }
  const copRow = (c, t) => `<li${c.over ? ' class="was"' : ''}><button data-cop="${esc(c.id)}" data-k="cop${esc(c.id)}"><span><b>${callKind(c)}</b><small>${upper(areaOf(c).name)}</small></span><em>${t - c.t > 72000 ? 'Before today' : clock(c.t)}<small>${c.over ? 'Closed' : 'Open'}</small></em></button></li>`;
  const copCard = t => {
    const l = cops ? recent(cops, t) : [], n = l.filter(c => !c.over).length, old = !cops || t - cops.seen > CALLSOLD; return `<section class="card cops"><h2>Sheriff’s calls</h2>${old ? `<p>${copState === 'loading' ? 'Loading the calls…' : 'The sheriff’s list can’t be reached right now.'}</p>` : `<p><i class="beacon"></i>${n ? `<b>${n} open call${n > 1 ? 's' : ''}</b> around Disney right now.` : 'No open calls around Disney right now.'}</p>${l.length ? `<ol class="calls">${l.slice(0, 8).map(c => copRow(c, t)).join('')}</ol>` : ''}`}<button class="act" data-cops data-k="cops">${FACE}<span><b>${telling ? ME.name + ' is talking' : ME.name + ', read them out loud'}</b><small>${telling ? 'Tap to stop' : 'The map goes along'}</small></span></button><p class="note">Live from the <a href="${SHERIFF}" target="_blank" rel="noopener">Orange County Sheriff’s public list</a>. A call isn’t proof of a crime. Some are left out to protect people. For more, see the <a href="${CRIMEMAP}" target="_blank" rel="noopener">WDW Active Crime map</a>. In an emergency, call <a href="tel:911">911</a>.</p></section>`;
  };
  function toArea(c, all) { const p = c && areaOf(c); if (all && far() && p?.x === undefined) { around = null; lock = false; Object.assign(goal, homes.WDW); pitch(homes.WDW.pitch); return; } /* no exact place: the whole resort */ if (!p || p.x === undefined || !far() || mode.name !== 'home' && !stream.on()) return; around = null; lock = false; Object.assign(goal, { x: PLACE.x + p.x, y: PLACE.y + p.y, h: 0, dist: 2100 * Math.max(1, .8 * map.clientHeight / map.clientWidth) }); pitch(.92); render(true); }
  function sayCalls(id) { copSaid = ''; const c = id && cops?.calls.find(x => x.id === id); if (watching || boom) endShow(true); if (marching) endParade(true); if (racing) endRace(true, true); if (sleighing) endSanta(true); quitFolks(true); if (mode.name !== 'home') go('home'); if (c) toArea(c); tellAll(c ? oneCall(c) : callWords(cops, now())); }
  function copsFrame() { // the map goes to the area he is talking about
    const k = /^cop-a-(\w+)$/.exec(bot.log.at(-1) || '')?.[1], key = k ? k + bot.log.length : ''; if (k && key !== copSaid && (telling || bot.busy() || stream.on())) toArea({ at: k }); copSaid = key || copSaid;
    const t = now(), l = far() && mono && cops && t - cops.seen < CALLSOLD && !marching && !asking && !racing && !sleighing && !watching && !plat && mode.name === 'home' && !scene.underground() && view.dist > 500 ? recent(cops, t).slice(0, 8) : [], by = new Map(); for (const c of l) if (areaOf(c).x !== undefined) by.set(c.at, [...(by.get(c.at) || []), c]);
    for (const [k, el] of copTags) if (!by.has(k)) { el.remove(); copTags.delete(k); }
    for (const [k, a] of by) { let el = copTags.get(k); const c = a[0], w = callKind(c) + (a.length > 1 ? ` +${a.length - 1}` : ''), over = a.every(x => x.over); if (!el) { el = document.createElement('button'); el.act = () => sayCalls(el.dataset.id); el.onclick = e => e.detail || el.act(); el.style.visibility = 'hidden'; labels.append(el); copTags.set(k, el); } el.className = `flag cop${over ? ' was' : ''}`; el.dataset.id = c.id; if (el.w !== w) { el.w = w; el.innerHTML = '<i></i>' + w; el.setAttribute('aria-label', `Sheriff’s call: ${w}, ${areaOf(c).name}`); } }
  }
  // which rides are down and how crowded each park is, worked out from the same waits
  let digMemo = null; const dug = t => { const hrs = dayOf(t, 0).date, key = waits && hrs + Math.floor(t / 60); return !waits ? {} : digMemo?.key === key && digMemo.waits === waits ? digMemo.v : (digMemo = { key, waits, v: digAll(waits, t, mono.parks(hrs)) }).v; };
  const meterOf = d => `<i class="crowd l${d.level}" aria-hidden="true">${LEVELS.map((_, i) => `<s${i <= d.level ? ' class="on"' : ''}></s>`).join('')}</i>`;
  const inPark = d => !d ? 'No waits right now' : d.state === 'closed' ? 'Closed now' : `${d.level === null ? 'Too few lines to tell' : LEVELS[d.level]}${d.state === 'closing' ? ', closing' : d.down.length + d.late.length ? `, ${d.down.length + d.late.length} ride${d.down.length + d.late.length > 1 ? 's' : ''} down` : ''}`;
  const crowds = t => { const all = dug(t); return `<div class="crowds" role="group" aria-label="Park">${Object.entries(RIDES).map(([id, x]) => { const d = all[id]; return `<button data-park="${id}" data-k="park${id}" aria-pressed="${park === id}"><span><b>${x.name}</b><small>${inPark(d)}</small></span>${d && d.level !== null ? meterOf(d) : ''}</button>`; }).join('')}</div>`; };
  const downList = (d, t) => {
    if (!d || d.state === 'closed') return ''; const n = d.down.length + d.late.length, row = (x, s) => { const total = totalOf(x, t), more = [x.times > 1 && `${x.times} times today${total > 600 ? `, ${lasting(total)} in all` : ''}`, x.usual && `Usual wait ${x.usual} min`].filter(Boolean).join('. '), say = [rideAbout(x.s), s, more].filter(Boolean).map(l => `<small>${l}</small>`).join(''); return `<li><button data-ridetell="${d.k}:${x.s}" data-k="rt${x.s}"><span>${esc(x.name)}${say}${x.instead ? `<small class="try">Try ${esc(x.instead.name)} instead: ${x.instead.wait} min</small>` : ''}</span><b class="off">Down</b></button></li>`; };
    const l = [...d.down.map(x => row(x, x.since ? `Stopped about ${lasting(t - x.since)} ago, near ${clock(x.since)}` : 'Closed since before this page looked')), ...d.late.map(x => row(x, 'Hasn’t opened today'))];
    return `<h3>Rides down now</h3>${n ? `<ul class="rides downs">${l.join('')}</ul><p class="note">Tap a ride and ${ME.name} takes you there. Disney doesn’t say why one stops, or when it will be back, so check its app before you walk over.</p>` : `<p>${d.state === 'closing' ? 'The park is closing, so rides are shutting for the night.' : 'None. Every big ride that should be open is open.'}</p>`}${d.back.length ? `<h3>Open again</h3><ul class="rides downs again">${d.back.map(x => `<li><span>${esc(x.name)}<small>Back since about ${clock(x.at)}, after ${lasting(x.secs)}</small></span><b class="${x.wait < 25 ? 'short' : x.wait < 60 ? 'mid' : 'long'}">${x.wait}<small> min</small></b></li>`).join('')}</ul>` : ''}${d.long.length ? `<p class="note"><b>Closed for days:</b> ${d.long.map(x => esc(x.name)).join(', ')}</p>` : ''}${d.early.length ? `<p class="note">${d.early.map(x => esc(x.name)).join(' and ')} may be done for today. Some rides stop before the park closes.</p>` : ''}`;
  };
  /* The map goes to each ride Hudson talks about, when someone asked him about the rides */
  let digging = 0, logWas = null, rideCur = ''; const rideAt = s => { const k = RIDE[s]?.[2]; return SIGHTS[k] && (!SIGHTS[k].bus || disState === 'ready') ? k : null; };
  function ridesFrame() {
    const l = bot.log; if (digging && !telling && !bot.busy() && performance.now() - digging > 7000) digging = 0; if (l === logWas) return; logWas = l; const k = l.at(-1) || '', m = /^(?:wdown|wdback)-(.+)$/.exec(k)?.[1]; if (/^(rd-(why|back|rest|more|at-.)|down-tip|down-\d|crowd-.*|wait-.*)$/.test(k)) rideCur = ''; if (!m) return; rideCur = m;
    const s = rideAt(m); if (s && far() && !plat && (digging && !stream.on() || stream.rides())) stream.on() ? sight(s) : mode.name === 'home' && toSight(s);
  }
  function tellRide(id) { const [k, s] = id.split(':'), d = dug(now())[k], x = d && (d.down.find(o => o.s === s) || d.late.find(o => o.s === s && Object.assign(o, { late: true }))); if (!x || telling || bot.busy()) return; digging = performance.now(); if (RIDE[s]) toSight(RIDE[s][2]); tellAll([...rideWords(x, now(), SAID), ['down-tip']]); }
  function tellDown() { if (telling || bot.busy()) return; digging = performance.now(); tellAll(downWords(dug(now()), now(), SAID)); }
  const howFull = d => d && d.level != null ? `<p class="full"><b>${LEVELS[d.level]}</b>${meterOf(d)}</p><p class="note">Lines are ${d.ratio > .95 && d.ratio < 1.05 ? 'about the same as' : d.ratio >= 1 ? `${d.ratio.toFixed(1)} times` : `${Math.round((1 - d.ratio) * 100)}% shorter than`} this year’s average${d.trend ? `, and getting ${d.trend > 0 ? 'longer' : 'shorter'}` : ''}. Our estimate, from the posted waits.</p>` : '';
  const waitCard = (t, only) => {
    const k = only || park, d = dug(t)[k], p = waits?.[k], { open, shut } = p ? sorted(p) : {}, busy = open?.filter(r => r[1] > 0) || [], quiet = open?.filter(r => !r[1]).map(r => r[0]) || [], show = every1 ? busy : busy.slice(0, 6), old = p && t - p.at > STALE, hrs = dayOf(t, 0).date, H = mono.parks(hrs)[k];
    const row = ([n, m]) => `<li>${runOf(rideOf(n)) ? `<button data-run="${runOf(rideOf(n))}" data-k="w-${rideOf(n)}"><span>${esc(n)}</span>` : `<span>${esc(n)}</span>`}<b class="${m >= 60 ? 'long' : m >= 30 ? 'mid' : 'short'}">${m}<small> min</small></b>${runOf(rideOf(n)) ? '</button>' : ''}</li>`;
    return `<section class="card waits"><h2>Rides and crowds</h2>${only ? `<p class="note">${RIDES[k].name}</p>` : crowds(t)}`
      + (!p ? `<p class="note">${waitState === 'loading' ? 'Loading the wait times…' : `Wait times ${waits ? 'for this park ' : ''}can’t be loaded right now.`}</p>`
        : !open.length ? `<p>No rides are running right now.</p><p class="note">The park is usually open from about ${clockOf(H[0])} to ${clockOf(H[1])} today.</p>`
          : `${old ? `<p class="note sos">These are old: they were last updated at ${clock(p.at)}.</p>` : ''}${only ? '' : `<h2 class="which">${RIDES[k].name}</h2>`}${old ? '' : howFull(d) + `<button class="act" data-dig="${k}" data-k="dig">${FACE}<span><b>${telling ? ME.name + ' is talking' : 'Ask ' + ME.name + ' about the rides'}</b><small>${telling ? 'Tap to stop' : 'What’s down, and how crowded it is'}</small></span></button>` + downList(d, t) + (only ? '' : `<button class="act" data-digall data-k="digall">What’s down at all four parks?</button>`)}<h3>Wait times</h3>${show.length ? `<ol class="rides">${show.map(row).join('')}</ol>` : ''}${busy.length > 6 ? `<button class="link" data-rides data-k="rides">${every1 ? 'Show fewer' : `See all ${busy.length} rides`}</button>` : ''}${every1 || busy.length <= 6 ? `${quiet.length ? `<p class="note"><b>Open, no wait posted:</b> ${quiet.map(esc).join(', ')}</p>` : ''}${shut.length ? `<p class="note"><b>Everything closed right now, shows and characters too:</b> ${shut.map(esc).join(', ')}</p>` : ''}` : ''}<p class="note">Updated ${clock(p.at)}. The longest waits come first.</p>`) + `<a class="act" href="${pageTo('disney-rides')}${only ? '#' + RIDES[k].name.toLowerCase().replace(/ /g, '-') : ''}"${BLANK} data-k="ridespage">Open the Disney Rides page</a>` + `<p class="note">${CREDIT}</p></section>`;
  };
  const njNote = () => njLive() ? 'Trains use NJ Transit’s live reports. Light rail follows the timetable.' : 'Scheduled times, not live. Delays won’t show here. Check with NJ Transit before you travel.';
  const njFleet = t => `<section class="card fleet"><h2>How many trains</h2><p class="note">NJ Transit has <b>${nj.daily(t).toLocaleString('en-US')} trips</b> on today’s timetable, light rail included. Tap a train on the map to see it up close. Which kind of train each one is drawn as is a guess.</p></section>`;
  const PARKAT = { w3: 'M', w5: 'E' }; // the stations that are at a park
  const EST = 'Nobody publishes live monorail positions, so these trains follow typical park hours and ride times. The breakdowns and delays are made up, and so are the new colors that come out every other weekend. Check with Disney before you travel.';
  // PATH trains out now, and those leaving their first station in the next quarter of an hour
  const SOON = 900, waiting = t => future.filter(x => !x.sys && !visible(x, t) && x.dep[0] > t).sort((a, b) => a.dep[0] - b.dep[0]);
  const pathNow = (run, t) => `<div class="tally"><p><b>${run.filter(x => !x.sys).length}</b>running now</p><p><b>${waiting(t).filter(x => x.dep[0] - t <= SOON).length}</b>starting in the next 15&nbsp;min</p></div>`;
  const starting = t => {
    const all = waiting(t), soon = all.filter(x => x.dep[0] - t <= SOON), list = soon.length ? soon.slice(0, 5) : all.slice(0, 1), more = soon.length - list.length;
    return `<section class="card soon"><h2>Starting soon</h2><p class="note">${soon.length ? 'PATH trains about to leave their first station.' : list.length ? 'No PATH trains start in the next 15 minutes. This one is next.' : 'No PATH trains start in the next two hours.'}</p>${list.map(x => `<button class="row" data-train="${x.id}" data-k="w${x.id}" ${style(x.line)}><s></s><span><b>${ST[seqs[x.path][0]].name} to ${dest(x)}</b><small>Leaves ${clock(x.dep[0])}${timing(x)}</small></span><em>${mins(x.dep[0] - t)}</em></button>`).join('')}${more > 0 ? `<p class="note">And ${more} more in the next 15 minutes.</p>` : ''}</section>`;
  };
  // the kinds of car PATH's trains can be drawn as
  const TYPES = [['PA5', 'PA-5', 'Today', 'Steel with a blue front. Every PATH train running today is one of these.'], ['PA4', 'PA-4', '1986 to 2011', 'Stainless steel, with three doors on each side.'], ['PA1', 'PA-1 to PA-3', '1965 to 2011', 'Painted white, with two doors on each side.'], ['TUBES', 'Hudson Tubes', '1909 to 1967', 'The “black cars” from before PATH. They were really a very dark green.'], ['MIX', 'Mix', 'All four', 'A bit of everything, one type per train.']];
  let look = 'PA5'; try { const k = localStorage.getItem('pathwaze-train'); if (TYPES.some(x => x[0] === k)) look = k; } catch {} scene.pathStyle(look);
  const MNTYPES = [['LOCO', 'Locomotive', 'With white coaches', 'A blue locomotive pulls every train. In real life, most trains are electric and have no locomotive.'], ['REAL', 'Real mix', 'As they run', 'Electric trains where the track has power, locomotives past it. Trains to Grand Central have theirs at the back.']];
  let mnLook = 'LOCO'; try { if (localStorage.getItem('pathwaze-metro') === 'REAL') mnLook = 'REAL'; } catch {} scene.metroStyle(mnLook);
  const mnTypes = ride => `<section class="${ride ? '' : 'card '}types"><h2>Metro-North train types</h2><div class="kinds" role="group" aria-label="Metro-North train type">${MNTYPES.map(([k, n, y]) => `<button data-mnlook="${k}" data-k="mnlook${k}" aria-pressed="${mnLook === k}"><span><img src="${face(k === 'LOCO' ? 'LOCO' : 'M7A')}" alt=""></span><b>${n}</b><small>${y}</small></button>`).join('')}</div><p class="note">${MNTYPES.find(x => x[0] === mnLook)[3]}</p></section>`;
  const faces = {}, face = k => (faces[k] ||= portrait(KINDS[k]));
  const types = ride => `<section class="${ride ? '' : 'card '}types"><h2>PATH train types</h2><div class="kinds" role="group" aria-label="PATH train type">${TYPES.map(([k, n, y]) => `<button data-look="${k}" data-k="look${k}" aria-pressed="${look === k}"><span class="${k === 'MIX' ? 'four' : ''}">${(k === 'MIX' ? TYPES.slice(0, 4).map(x => x[0]) : [k]).map(x => `<img src="${face(x)}" alt="">`).join('')}</span><b>${n}</b><small>${y}</small></button>`).join('')}</div><p class="note">${TYPES.find(x => x[0] === look)[3]}${look === 'PA5' ? '' : ' Just for fun: the real trains today are all PA-5.'}</p>${ride ? '' : '<button class="act" data-ride data-k="ride">See one up close</button>'}</section>`;
  const LINK = location.protocol === 'https:' && !globalThis.Capacitor && self === globalThis.top ? location.origin + '/?stream' : ''; // an address a streaming program can open
  const MOM = '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="8" r="6.500" fill="#c9cedb"/><path d="M19 12.500h10" stroke="#e2608f" stroke-width="2.600" stroke-linecap="round"/><g fill="#c9cedb"><circle cx="8" cy="20" r="6"/><circle cx="15" cy="15" r="6"/><circle cx="33" cy="15" r="6"/><circle cx="40" cy="20" r="6"/></g><ellipse cx="24" cy="29" rx="19" ry="15.500" fill="#f6f3ee"/><ellipse cx="24" cy="29.500" rx="15.500" ry="11.500" fill="#0b0e16"/><circle cx="17.500" cy="27.500" r="2.800" fill="#ffc6dc"/><circle cx="30.500" cy="27.500" r="2.800" fill="#ffc6dc"/><g fill="none" stroke="#ffb020" stroke-width="1.600"><circle cx="17.500" cy="27.500" r="5.200"/><circle cx="30.500" cy="27.500" r="5.200"/></g><path d="M20 36q4 2.600 8 0" stroke="#ff86ad" stroke-width="2.400" fill="none" stroke-linecap="round"/></svg>';
  const PALS = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M6 13l1-6q8-3 15 0l1 6z" fill="#1c2748"/><path d="M5 12h19v2.500H5z" fill="#ffb020"/><rect x="2" y="14" width="25" height="21" rx="7" fill="#1b57c4"/><rect x="5" y="17.500" width="19" height="14" rx="5" fill="#0b0e16"/><rect x="9" y="20" width="3.600" height="6" rx="1.800" fill="#7fd4ff"/><rect x="16.500" y="20" width="3.600" height="6" rx="1.800" fill="#7fd4ff"/><path d="M10.500 28.500h8" stroke="#ffd98a" stroke-width="2" stroke-linecap="round"/><circle cx="35" cy="12.500" r="4.600" fill="#c9cedb"/><path d="M31.500 15.500h7" stroke="#e2608f" stroke-width="2" stroke-linecap="round"/><g fill="#c9cedb"><circle cx="26" cy="20.500" r="4"/><circle cx="31" cy="17.500" r="4"/><circle cx="39" cy="17.500" r="4"/><circle cx="44" cy="20.500" r="4"/></g><ellipse cx="35" cy="27.500" rx="11.500" ry="10" fill="#f6f3ee"/><ellipse cx="35" cy="28" rx="9.500" ry="7.500" fill="#0b0e16"/><circle cx="31.300" cy="26.800" r="1.700" fill="#ffc6dc"/><circle cx="38.700" cy="26.800" r="1.700" fill="#ffc6dc"/><g fill="none" stroke="#ffb020" stroke-width="1.100"><circle cx="31.300" cy="26.800" r="3.200"/><circle cx="38.700" cy="26.800" r="3.200"/></g><path d="M32.500 32q2.500 1.700 5 0" stroke="#ff86ad" stroke-width="1.700" fill="none" stroke-linecap="round"/></svg>';
  const CLAP = '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="5" y="19" width="38" height="24" rx="4" fill="#1c2748"/><g transform="rotate(-14 6 18)"><rect x="5" y="9" width="38" height="9" rx="2" fill="#fff" stroke="#1c2748" stroke-width="1.500"/><path d="M12 9h6l-4 9H8zM24 9h6l-4 9h-6zM36 9h6l-4 9h-6z" fill="#1c2748"/></g><path d="M20 25l10 6-10 6z" fill="#ffb020"/></svg>'; let gaffe = '', take = 0; // the blooper going on, and how many there have been
  const tell = () => vacCard() + `<section class="card tell"><h2>What’s happening</h2><button class="act" data-tell data-k="tell">${FACE}<span><b>${telling ? ME.name + ' is talking' : 'Ask ' + ME.name}</b><small>${telling ? 'Tap to stop' : 'Hear about the trains right now, out loud'}</small></span></button><button class="act" data-bloop data-k="bloop" aria-label="${gaffe ? 'Stop the bloopers' : 'Play one of ' + ME.name + '’s bloopers'}">${CLAP}<span><b>${gaffe ? BLOOPERS[gaffe].name : ME.name + '’s bloopers'}</b><small>${gaffe ? 'Tap to stop' : take ? 'Tap for another one' : 'When things don’t go to plan'}</small></span></button>${palsCard()}<p class="note">Who’s hosting</p><div class="wear" role="group" aria-label="Who’s hosting">${[['auto', 'Automatic'], ['hudson', 'Hudson'], ['brooks', 'Brooks']].map(([k, n]) => `<button data-hosting="${k}" data-k="host${k}" aria-pressed="${hosting === k}">${n}</button>`).join('')}</div><p class="note">On Automatic, Brooks takes over every Saturday and Sunday while Hudson is on vacation.</p>${ME.sub ? '' : `<p class="note">Hudson’s mom</p><div class="wear" role="group" aria-label="Hudson’s mom"><button data-mom data-k="mom1" aria-pressed="${mom}">With Hudson</button><button data-mom data-k="mom0" aria-pressed="${!mom}">Away</button></div>`}<p class="note">${ME.name}’s outfit</p><div class="wear" role="group" aria-label="${ME.name}’s outfit">${[['auto', 'By season'], ...OUTFITS].map(([k, n]) => `<button data-wear="${k}" data-k="w${k}" aria-pressed="${outfit === k}">${n}</button>`).join('')}</div></section>`;
  // the dispatchers Hudson can call from this page
  let ringing = ''; const callList = () => (far() ? [['WDW', 'Monorail'], ['DIB', 'Disney buses'], ['SHOP', 'Monorail shop']] : ['PATH', 'SUB', 'NJT', 'MN', 'BUS'].map(k => [k, CHANNELS[k].tab])).concat([['ALL', 'Everyone at once']]);
  const callCard = () => `<h3>${ME.name}, call a dispatcher</h3><div class="wear" role="group" aria-label="Call a dispatcher">${callList().map(([k, n]) => `<button data-call="${k}" data-k="call${k}" aria-pressed="${ringing === k}">${n}</button>`).join('')}</div><p class="note">${ringing ? 'He’s on the radio now. Tap again to hang up.' : `They tell him how many ${far() ? 'are' : 'trains and buses are'} out${far() ? '' : ' and what’s reported'}, and send him back to work when he goes off task. The small talk is made up.`}</p>${ME.sub ? '' : `<button class="act" data-call="TALL" data-k="callTALL" aria-pressed="${ringing === 'TALL'}">${FACE}<span><b>${ringing === 'TALL' ? 'Fixing his body' : 'Is Hudson slouching?'}</b><small>${ringing === 'TALL' ? 'Tap to stop' : mom ? 'Dispatch and his mom help him stand up tall' : 'Dispatch helps him stand up tall'}</small></span></button>`}`;
  const airwaves = t => {
    const here = far() ? ['WDW', 'DIB'] : ['PATH', 'SUB', 'NJT', ...(sys === 'BUS' ? ['BUS'] : []), 'MN'], ch = radio.channel(), on = radio.on(), all = on ? radio.items() : [], items = all.filter(x => !x.soft), soft = all.filter(x => x.soft), when = c => `<small>${esc(c.who)}, ${clock(c.t)}</small>`, thing = k => ({ WDW: 'monorail', DIB: 'bus', BUS: 'bus' })[k] || 'train';
    const quiet = far() ? soft.length ? 'Disney doesn’t publish alerts. This is what’s new with the rides' : 'Disney doesn’t publish alerts, so only the monorails and buses call in' : ch === 'BUS' ? 'Bus alerts aren’t on the air yet, so only the buses call in' : radio.reached() ? 'Nothing reported right now' : 'Some alerts can’t be loaded here, so there may be more';
    const made = far() ? 'Made from typical times and posted ride waits. The breakdowns are made up. This isn’t Disney’s own radio.' : `Made from the times on this map${ch === 'BUS' ? '. This isn’t NJ Transit’s own radio.' : ', service alerts and rider reports. This isn’t the railroads’ own radio.'}`;
    return `<section class="card airwaves"><h2>AI radio<em>AI voices</em></h2><p class="note">${far() ? 'Computer voices call in the monorails, the buses, the longest lines and the breakdowns. ' + ME.name + ' listens, joins in and tells you more.' : ch === 'BUS' ? 'Computer voices call in the buses, and ' + ME.name + ' joins in.' : 'Computer voices call in the trains and report trouble. ' + ME.name + ' talks with them, and explains why trains are late, for how long and what you can do.'}</p><div class="wear" role="group" aria-label="Channel">${[['all', here.length > 2 ? 'All channels' : 'Both'], ...here.map(k => [k, CHANNELS[k].tab])].map(([k, n]) => `<button data-tune="${k}" data-k="tune${k}" aria-pressed="${ch === k}">${n}</button>`).join('')}</div>
      <button class="act${on ? '' : ' red'}" data-radio data-k="radio">${on ? 'Turn off' : 'Turn on the AI radio'}</button>${on ? `<p class="state${items.length ? ' hot' : ''}">${items.length ? `${items.length} thing${items.length === 1 ? '' : 's'} reported right now` : quiet}</p>${all.slice(0, 6).map(x => `<div class="told${x.hot ? ' hot' : ''}"><small>${(a => a ? actTag(a) : '')(active().find(o => o.id === x.id))}${x.soft ? 'Ride waits' : NAME[x.sys] || CHANNELS[x.sys].tab}</small><p>${esc(x.more)}</p>${facts(x.info)}${active().some(o => o.id === x.id) ? `<button class="link" data-act="${esc(x.id)}">Go there with ${ME.name}</button>` : ''}</div>`).join('')}${soft.length ? `<p class="note">${CREDIT}</p>` : ''}${callCard()}` : callCard()}${(on || ringing) && radio.log.length ? `<h3>On the air</h3><div class="calls">${radio.log.slice(-6).reverse().map(c => `<div class="call${c.hot ? ' hot' : ''}">${when(c)}<p>${esc(c.text)}</p>${c.more ? `<p class="more">${esc(c.more)}</p>${c.go === 'home' ? '' : `<button class="link" data-go="${c.go}">See ${c.go === 'alerts' ? 'the alerts' : 'the reports'}</button>`}` : c.train && future.some(x => x.id === c.train) && c.who === CHANNELS[c.sys].v ? `<button class="link" data-train="${c.train}">Show this ${thing(c.sys)}</button>` : ''}</div>`).join('')}</div>` : ''}<p class="note">${made}</p></section>`;
  };
  const models = () => `<section class="card models"><h2>PATH stations in 3D</h2><button class="act red onair" data-plat="next" data-k="platnext"><i></i>Live view at a platform</button><p class="note">See the next train come in, or pick a station to fly around it.</p><div class="wear">${PATHS.map(k => `<button data-stop="${k}" data-k="d${k}">${ST[k].name}</button>`).join('')}</div></section>`;
  // the shapes inside Walt Disney World's parks, to fly around
  let parkOf = 'M'; const sightsOf = k => Object.keys(SIGHTS).filter(x => SIGHTS[x].park === k);
  const landmarks = () => { const at = around?.sight, S = SIGHTS[at]; return `<section class="card marks"><h2>Hotels and landmarks in 3D</h2><p class="note">Every Disney World hotel, the monorail’s stations and the sights in the parks. Pick one to fly around it.</p><div class="wear parks" role="group" aria-label="Kind">${Object.entries(PARK).map(([k, n]) => `<button data-marks="${k}" data-k="marks${k}" aria-pressed="${parkOf === k}">${n}</button>`).join('')}</div>${S ? `<div class="mark"><p><b>${S.name}</b>${S.say}</p>${telling ? '' : `<button class="link" data-hear="${at}" data-k="hear">Hear it from ${ME.name}</button>`}</div>` : ''}<div class="wear">${sightsOf(parkOf).map(k => `<button data-mark="${k}" data-k="mark${k}" aria-pressed="${at === k}">${SIGHTS[k].name}</button>`).join('')}</div><p class="note">Simplified shapes, drawn from map data. ${parkOf === 'R' ? 'Colors, windows and trees are our own drawing. ' : ''}Not made by Disney.</p></section>`; };
  const fact = t => `<section class="card fact"><h2>Fun fact</h2><p>${textOf(factAt(slot(t), far()))}</p><p class="note">A new one every 10 minutes.</p></section>`;
  const LIVE = WEB ? '/live' : SITE + '/live'; for (const [id, to] of [['recaplink', 'disney-recap'], ['rideslink', 'disney-rides']]) if (!WEB) Object.assign($(id), { href: pageTo(to), target: '_blank', rel: 'noopener' }); $('livelink').href = CHANNEL; // the show has a page of its own too, on the website only
  // Hudson on X (Twitter): his last posts, once the account is connected. Only links; nothing from X loads here
  const XNAME = 'Themikemichael1'; let onX = null; const askX = async () => { if (document.hidden) return; const x = await pollX(); if (x && JSON.stringify(x) !== JSON.stringify(onX)) { onX = x; render(true); } }; setTimeout(askX, 4000); setInterval(askX, 180000);
  const xCard = always => (!onX && !always ? '' : `<section class="card xcard"><h2>Hudson on X</h2>${onX ? '<p class="note">He posts big PATH, subway and Metro-North alerts by himself.</p>' : ''}${(onX?.posts || []).slice(0, 2).map(p => `<a class="told" href="https://x.com/${onX.handle}/status/${p.id}" target="_blank" rel="noopener"><small>${esc(p.text.split('\n\n')[0])}</small><p>${esc(p.text.split('\n\n')[1] || '')}</p></a>`).join('')}<a class="act" href="https://x.com/${onX?.handle || XNAME}" target="_blank" rel="noopener" data-k="xgo">Follow @${onX?.handle || XNAME}</a></section>`);
  // Hudson's posters for X (Twitter): he makes the picture and the words, and you post them. art: the one on the page
  let art = null, maker = null; const NATIVE = !!globalThis.Capacitor?.isNativePlatform?.(), counted = () => { const t = now(), n = {}; for (const x of trains) if (visible(x, t) && !x.empty) n[x.sys || 'PATH'] = (n[x.sys || 'PATH'] || 0) + 1; return [['PATH', !!live.length], ['SUB', subLive()], ['MN', mnLive()], ['NJT', njLive()]].filter(([k]) => n[k] && shows(k)).map(([k, l]) => [k, n[k], l]); };
  async function toPoster(key) { // key: an alert's name, 'now' for the train count, or nothing for the biggest news
    const mineNow = art = { state: 'busy' }; if (mode.name === 'poster') { render(true, true); $('panel').scrollTop = 0; } else go('poster'); let url;
    try {
      maker ||= import('./poster.js'); const P = await maker, l = P.sorted(mine()), a = key === 'now' ? null : l.find(a => P.keyOf(a) === key) || l.find(a => P.weight(a)), t = now(), n = a ? null : counted(), what = a ? { ...a, stops: stopsOf(a.of) } : { now: n };
      if (!a && !n.length) { if (mineNow === art) { art = { state: 'none' }; render(true, true); } return; }
      await new Promise(r => setTimeout(r, 30)); const blob = await P.picture(what, t, outfit === 'auto' ? today(t * 1000) : outfit); if (mineNow !== art) return; url = URL.createObjectURL(blob);
      if (toPoster.url) URL.revokeObjectURL(toPoster.url); toPoster.url = url; art = { state: 'ready', key: a ? P.keyOf(a) : 'now', P, blob, url, text: a ? P.words(a, t) : P.wordsNow(n, t), name: `hudson-${a ? P.title(a).toLowerCase().replace(/[^a-z0-9]+/g, '-') : 'trains-now'}.png` };
    } catch (e) { console.warn(e.message); if (!globalThis.navigator.onLine) maker = null; if (mineNow === art) art = { state: 'failed' }; } if (mineNow === art && mode.name === 'poster') { render(true, true); grow(); layout(); }
  }
  const left = () => { const n = art.P.long(art.text); return `${n} of 280${n > 280 ? '. Too long for a free X account' : ''}`; };
  const grow = () => { const e = $('ptext'); if (!e) return; e.style.height = 'auto'; art.tall = e.scrollHeight + 2; e.style.height = art.tall + 'px'; }; addEventListener('resize', grow); // the box is as tall as its words
  const posterFile = () => new File([art.blob], art.name, { type: 'image/png' }), canShare = () => { try { return (NATIVE || matchMedia('(pointer:coarse)').matches) && !!navigator.canShare?.({ files: [posterFile()] }); } catch { return false; } };
  const posterCard = () => '<div class="livebox"><p>Post it on X</p><p class="note">Hudson makes a picture and the words about the latest alert. You post it.</p><button class="act" data-poster="" data-k="poster">Make a poster</button></div>';
  const tubeCard = () => `<section class="card livecard"><a class="act red" href="${CHANNEL}" target="_blank" rel="noopener" data-k="tube">YouTube Live</a><a class="act" href="${LIVE}"${WEB ? '' : ' target="_blank" rel="noopener"'} data-k="livehere">Watch it here</a></section>`;
  const goLive = () => `<section class="card golive"><h2>Go live</h2><p class="note">A full-screen view made for streaming. ${far() ? 'Hudson rides the monorails, the buses and the Skyliner, stops at the hotels and sights like Cinderella Castle, and checks which rides are down and how crowded the parks are.' : 'Hudson tours every railroad by itself: PATH, the subway, NJ Transit trains and buses, Metro-North and the Disney Monorail.'}</p><button class="act red" data-live data-k="live">Start stream view</button><a class="act" href="${LIVE}"${WEB ? '' : ' target="_blank" rel="noopener"'} data-k="livepage">Open the Live page</a>${globalThis.pathwazeApp ? '<button class="act" data-youtube data-k="youtube">Go live on YouTube</button><p class="note">Sends the stream to your channel by itself, and connects again if it drops.</p>' : ''}${LINK ? `<p class="note">Streaming from a computer? Add this address to OBS or TikTok LIVE Studio as a browser or link source:</p><p class="copy"><code>${esc(LINK + (far() ? '=disney' : ''))}</code><button data-copy data-k="copy">Copy</button></p>` : ''}</section>`;
  const headline = (n, what = 'train', of = '') => `<h2 id="count"><b>${n}</b> ${of && (what === 'train' || of === 'Disney' || of === 'Skyliner') ? of + ' ' : ''}${what}${n === 1 ? '' : what === 'bus' ? 'es' : 's'} running now</h2>`;
  const tripForm = () => `<div class="trip"><label>From${pickList('from', from)}</label><label>To${pickList('to', to)}</label>
        <button id="swap" aria-label="Swap from and to"><svg width="18" height="22" viewBox="0 0 18 22" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 20V3M1 7l4-4 4 4M13 2v17M9 15l4 4 4-4"/></svg></button></div>`;
  let memo = {}; const planned = t => { const k = [from, to, Math.floor(t / 10)].join(), f = `${!!mn}${!!sub}${!!nj}${!!dis}${!!sky}`; if (memo.k !== k || memo.f !== f) memo = { k, f, v: options(far() ? [...mono.trips(future.filter(x => x.sys === 'WDW')), ...future.filter(x => x.sys === 'DIB' || x.sys === 'SKY')] : future.filter(x => !BUSES(x.sys) && !FLORIDA(x.sys)), seqs, from, to, t) }; return memo.v; };
  const PATH_ALERTS = '<a href="https://www.panynj.gov/path/en/alerts.html">Check PATH service alerts</a>';
  const set = (el, h) => { if (el._h !== h) { el._h = h; el.innerHTML = h; } };
  const every = () => [...(notices || []).map(n => ({ ...n, sys: 'PATH', of: 'PATH' })), ...(mnNotices || []).map(n => ({ ...n, sys: 'Metro-North', of: 'MN' })), ...(subNotices || []).map(n => ({ ...n, sys: 'Subway', of: 'SUB' })), ...(njNotices || []).map(n => ({ ...n, sys: 'NJ Transit', of: 'NJT' }))].sort((a, b) => b.at - a.at);
  // MTA alerts name lines as [A]: show them as badges, or as plain letters in the strip above the map
  const BY_BADGE = Object.fromEntries(Object.keys(LINES).filter(l => LINES[l].sys === 'SUB').map(l => [LINES[l].badge, l]));
  const plain = t => t.replace(/\]\[/g, '] [').replace(/\[(\w+)\]/g, '$1').replace(/\[([\w ]+) icon\]/g, '').replace(/\s+/g, ' '), rich = t => esc(t.replace(/\[([\w ]+) icon\]/g, '')).replace(/\[(\w+)\]/g, (m, b) => BY_BADGE[b] ? badge(BY_BADGE[b]) : b);
  const facts = l => l?.length ? `<dl class="facts">${l.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''; // an alert in short
  const mine = () => every().filter(a => shows(a.of)), BUS_ALERTS = '<a href="https://www.njtransit.com/travel-alerts-to">Check NJ Transit’s bus alerts</a>';
  // Disney shares ride waits as they are, so those are called live. It shares nothing about where its trains, buses and cabins are: those follow typical times
  const waitsLive = () => !!waits && Object.values(waits).some(p => now() - p.at < STALE), disTag = () => (waitsLive() ? '<span class="tag">Live ride waits</span>' : '<span class="tag est">Typical times</span>');
  const newsStrip = () => { const x = mono && trouble(); return x ? `<button data-break data-k="break" class="hotnews"><b>Breaking news</b><span>Monorail ${x.own} ${phone.matches ? 'is down (made up)' : 'has broken down. Tap for the report. Made up, just for fun'}</span></button>` : ''; };
  const parkNews = () => { // the strip over the map: one line, so a phone gets the short of it
    const l = parksAt(now()), on = l.filter(p => p.open), at = t => clock(t).replace(':00', ''), mk = l[0]; if (!on.length) return phone.matches ? `Parks closed. Magic Kingdom opens ${at(mk.at)}` : `All parks are closed. The Magic Kingdom opens at ${at(mk.at)}`;
    return phone.matches ? `${on.length} park${on.length > 1 ? 's' : ''} open, ${RIDES[on[0].k].name} until ${at(on[0].at)}` : `Open now: ${on.map(p => `${RIDES[p.k].name} until ${at(p.at)}`).join(', ')}`;
  };
  function page() { // the headline under the map and the alert strip above it
    set($('yours'), sys === 'TAXI' ? 'Your place' : 'Your station'); set($('nextup'), sys === 'TAXI' ? 'See about what a taxi costs from there.' : `Find the next ${ride(sys)} each way.`); $('q').placeholder = sys === 'TAXI' ? 'Search places' : BUSES(sys) ? 'Stop or line' : sys === 'NJT' ? 'Station or train number' : 'Station or line';
    if (sys === 'TAXI') { const n = cabOut().length; set($('lead'), phone.matches ? '' : `<p><span class="tag est">Examples</span>New York City</p>${cabs ? headline(n, 'taxi') : '<h2 id="count">Taxis</h2>'}<p>Tap a taxi to ride along, or a place to see fares.</p>`); set($('news'), `<span>${phone.matches ? 'These taxis are examples' : 'Taxis don’t share where they are, so these are examples'}</span>`); return; }
    if (sys === 'DIB') { const n = trains.filter(x => x.sys === 'DIB' && visible(x, now())).length; set($('lead'), phone.matches ? '' : `<p>${disTag()}Walt Disney World, Florida</p>${dis ? headline(n, 'bus', 'Disney') : '<h2 id="count">Disney Buses</h2>'}<p>${!dis || n ? 'Tap a bus to ride along, or a stop to see what’s next.' : 'They start again about 45 minutes before the parks open.'}</p>`); set($('news'), newsStrip() || `<span>${parkNews()}</span>`); return; }
    if (sys === 'SKY') { const n = trains.filter(x => x.sys === 'SKY' && visible(x, now())).length; set($('lead'), phone.matches ? '' : `<p>${disTag()}Walt Disney World, Florida</p>${sky ? headline(n, 'cabin', 'Skyliner') : '<h2 id="count">Disney Skyliner</h2>'}<p>${!sky || n ? 'Tap a cabin to ride along, or a station to see where it goes.' : skyShut(now()) || `${skyHours(now())} today.`}</p>`); set($('news'), newsStrip() || `<span>${parkNews()}</span>`); return; }
    if (far()) { const n = monoOut().length; set($('lead'), phone.matches ? '' : `<p>${disTag()}Walt Disney World, Florida</p>${headline(n, 'monorail')}<p>${n ? 'Tap a train to ride along.' : (d => `They run from about ${clockOf(d.from)} to ${clockOf(d.to)} today.`)(mono ? dayOf(now(), 0) : { from: 8.5, to: 23 })}</p>`); set($('news'), newsStrip() || `<span>${parkNews()}</span>`); return; }
    const run = trains.filter(x => shows(x.sys) && visible(x, now())), n = run.length, all = mine();
    if (sys !== 'ALL') {
      const [on, at, src] = { PATH: [!!live.length, liveAt, 'From PATH’s usual timetable'], SUB: [subLive(), subFeedAt, 'From the MTA’s timetable'], MN: [mnLive(), mnFeedAt, 'From Metro-North’s timetable'], NJT: [njLive(), njFeedAt, 'From NJ Transit’s timetable'], BUS: [busLive(), busFeedAt, 'From NJ Transit’s timetable'] }[sys], bus = sys === 'BUS';
      set($('lead'), phone.matches ? '' : `<p><span class="tag${on ? '' : ' est'}">${on ? 'Live' : 'Estimated'}</span>${on ? `Updated ${clock(at)}` : src}</p>${net3(sys) ? headline(n, bus ? 'bus' : 'train', { SUB: 'subway', NJT: 'NJ Transit', MN: 'Metro-North', PATH: 'PATH' }[sys]) : `<h2 id="count">${pageOf(sys).tab}</h2>`}<p>${bus ? 'Tap a bus to track it, or a route to see it on the map.' : 'Tap a train to track it, or a line to see it on the map.'}</p>`);
    } else {
      const m = run.filter(x => x.sys === 'MN').length, u = run.filter(x => x.sys === 'SUB').length, j = run.filter(x => x.sys === 'NJT').length, on = !!live.length;
      set($('lead'), phone.matches ? '' : `<p><span class="tag${on ? '' : ' est'}">${on ? 'Live' : 'Estimated'}</span>${on ? `Updated ${clock(liveAt)}` : 'From the usual timetable'}</p>${headline(n)}<p>${mn || sub || nj ? [`${n - m - u - j} PATH`, sub && `${u} subway${subLive() ? '' : ' (timetable)'}`, mn && `${m} Metro-North${mnLive() ? '' : ' (timetable)'}`, nj && `${j} NJ Transit${njLive() ? '' : ' (timetable)'}`].filter(Boolean).join(', ') + '. ' : ''}${n ? 'Tap a train to track it.' : 'Tap a station to see what’s coming.'}</p>`);
    }
    const known = { PATH: notices, SUB: subNotices, MN: mnNotices, NJT: njNotices }, whose = { PATH: 'PATH', SUB: 'subway', MN: 'Metro-North', NJT: 'NJ Transit' }[sys];
    set($('news'), all.length ? `<button data-go="alerts"><b>${all.length} alert${all.length === 1 ? '' : 's'}</b><span>${sys === 'ALL' ? `${all[0].sys}: ` : ''}${esc(plain(all[0].title || all[0].text))}</span></button>` : sys === 'BUS' ? BUS_ALERTS : sys === 'ALL' ? (notices ? `<span>No ${mnNotices && subNotices && njNotices ? '' : 'PATH '}service alerts</span>` : PATH_ALERTS) : known[sys] ? `<span>No ${whose} service alerts</span>` : sys === 'PATH' ? PATH_ALERTS : sys === 'NJT' ? BUS_ALERTS.replace('bus alerts', 'alerts') : `<a href="https://www.mta.info/alerts">Check ${whose} service alerts</a>`);
  }
  const VIEWS = {
    home(t) {
      const running = trains.filter(x => visible(x, t) && !x.empty), of = Object.keys(LINES).filter(k => net3(sysOf(k)));
      const words = $('q').value.toLowerCase().trim().split(/\s+/).filter(Boolean), hit = x => words.every(w => x.toLowerCase().includes(w));
      if (words.length) {
        const own = f => (a, b) => shows(f(b)) - shows(f(a)); const st = order.filter(k => hit(ST[k].name + ' ' + (ALIAS[k] || ''))).sort(own(k => ST[k].sys)).slice(0, 40), ln = of.filter(k => hit(LINES[k].name + ' ' + LINES[k].short + ({ MN: ' metro-north mnr', NJT: ' nj transit njt new jersey', BUS: ' bus nj transit njt', SUB: ' subway mta', WDW: ' disney world monorail', DIB: ' disney world bus', SKY: ' disney world gondola skyline cable car', TAXI: ' taxi yellow cab' }[LINES[k].sys] || ' path'))).sort(own(k => LINES[k].sys));
        const no = /^(?:train |no\.? ?|#)?(\d{1,4})$/.exec(words.join(' '))?.[1], by = !no ? [] : trains.filter(x => num(x).startsWith(no) && x.arr.at(-1) > t).sort((a, b) => (num(b) === no) - (num(a) === no) || visible(b, t) - visible(a, t) || a.dep[0] - b.dep[0]).slice(0, 8);
        const numbered = by.map(x => { const out = visible(x, t), l = out && locate(x, t); return `<button class="row" data-train="${x.id}" data-k="n${x.id}" ${style(x.line)}><s></s><span><b>Train ${num(x)} to ${end(x)}</b><small>${out ? `${l.stopped ? 'At' : 'Next stop'} ${ST[seqs[x.path][l.next]].name}` : `Leaves ${ST[seqs[x.path][0]].name} at ${clock(x.dep[0])}`}${timing(x)}</small></span></button>`; }).join('');
        return numbered + st.map(k => ST[k].sys === 'SUB' ? `<button class="row find sub" data-stop="${k}" data-k="f${k}"><span><b>${ST[k].name}</b><small>Subway</small></span>${dots(k)}</button>` : `<button class="row find" data-stop="${k}" data-k="f${k}">${dots(k)}<span><b>${ST[k].name}</b><small>${NAME[ST[k].sys || 'PATH']}</small></span></button>`).join('') + ln.map(k => lineRow(k, running)).join('') || (numbered ? '' : `<p class="note">${no ? 'No NJ Transit train with that number is running or starting soon.' : 'No station or line matches that.'}</p>`);
      }
      const N = running.filter(x => shows(x.sys)).length, top = (phone.matches ? headline(N, BUSES(sys) || sys === 'SKY' ? ride(sys) : far() ? 'monorail' : 'train') : ''), plan = sys === 'TAXI' || far() && !net3(sys) ? '' : `<section class="card navy"><h2>Plan a trip</h2>${tripForm()}<button class="act red" data-go="trip" data-k="plan">See trains</button></section>`;
      if (sys === 'ALL') return top + santaCard(t) + tubeCard() + nowCard() + daily.card(t) + railroads(running) + daily.recapCard(t) + plan + seenCard() + tell() + airwaves(t) + fact(t) + `<section class="card">${posterCard().replace('<div class="livebox"><p>Post it on X</p>', '<h2>Post it on X</h2>').replace('</div>', '')}</section>` + xCard(true) + goLive() + scanner();
      const list = !net3(sys) ? `<p class="note">${{ MN: mnState, SUB: subState, NJT: njState, BUS: busState, TAXI: cabState, WDW: monoState, DIB: disState, SKY: disState }[sys] === 'failed' ? `The ${NAME[sys]} map could not load. Reload the page to try again.` : `Loading the ${NAME[sys]} map…`}</p>`
        : sys === 'SUB' ? board(running) : sys === 'BUS' ? busBoard(running) : sys === 'TAXI' ? cabBoard(running) : sys === 'DIB' ? disBoard(running.filter(x => x.sys === 'DIB')) : of.filter(k => sysOf(k) === sys && !LINES[k].light && (k !== 'JSQ_33_HOB' || running.some(x => x.line === k))).map(k => lineRow(k, running)).join('') + (sys === 'NJT' ? `<h3 class="kind">Light rail</h3>${of.filter(k => LINES[k].light).map(k => lineRow(k, running)).join('')}<p class="note">${njNote()}</p>` : '');
      const more = { SKY: () => (sky ? skyCard(t) + hoursCard(t) + waitCard(t) + copCard(t) + showCard(t) + landmarks() + airwaves(t) + fact(t) + goLive() : ''), PATH: () => tell() + airwaves(t) + starting(t) + models() + fact(t) + goLive() + types(), SUB: () => airwaves(t) + scanner(), NJT: () => airwaves(t) + (nj ? njFleet(t) : ''), BUS: () => airwaves(t), TAXI: () => (cabs ? cabSpots() + goLive() : ''), MN: () => airwaves(t) + (mn ? fact(t) + mnTypes() + fleet(t) : ''), DIB: () => (dis ? hoursCard(t) + copCard(t) + rideOn.card(t) + paradeCard(t) + folksCard(t) + hotels() + wraps(running.filter(x => x.sys === 'DIB')) + waitCard(t) + showCard(t) + landmarks() + tell() + airwaves(t) + fact(t) + goLive() : ''), WDW: () => (mono ? (trouble() ? downCard(t) : '') + lateCard(t) + merryCard() + novaCard() + hoursCard(t) + copCard(t) + rideOn.card(t) + paradeCard(t) + raceCard(t) + showCard(t) + folksCard(t) + waitCard(t) + (trouble() ? '' : downCard(t)) + barn(t) + dawnCard(t) + landmarks() + ranYesterday(t) + forecast(t) + spotCard(t) + tell() + airwaves(t) + monorails(t) + fact(t) + goLive() : '') }[sys]();
      return `${phone.matches ? rideOn.riding() : ''}${top}${phone.matches ? tabs() + tubeCard() : rideOn.riding()}${santaCard(t)}<section class="card"><h2>${sys === 'BUS' ? 'Bus routes' : sys === 'DIB' || sys === 'TAXI' ? 'Where they go' : HOME[sys]}</h2>${sys === 'PATH' ? pathNow(running, t) : ''}${list}${sys === 'WDW' && mono ? `<p class="note">${EST}</p>` : sys === 'SKY' && sky ? `<p class="note">${EST3}</p>` : ''}</section>${BUSES(sys) || far() ? '' : nowCard()}${MUTE(sys) ? '' : seenCard()}${daily.card(t)}${sys === 'WDW' ? daily.recapCard(t) : ''}${more}${plan}`;
    },
    reports() {
      const l = riders.all().filter(here2); return `<div class="bar">${back()}</div><h2>Rider reports</h2>` + (riders.state() !== 'ready' ? `<p class="note">${riders.state() === 'off' ? 'Reports can’t be loaded here at the moment.' : 'Loading reports…'}</p>` : `<button class="act red" data-say data-k="say">Report something</button><div class="reps">${l.map(r => reportRow(r, true)).join('') || '<p class="note">Nothing reported right now.</p>'}</div><p class="note">These come from riders, not from the railroads, and nobody checks them. They disappear by themselves after a while.</p>`);
    },
    report() {
      const { at, kind: k, wrong } = mode, ride = tracked && !done(tracked) && tracked.sys !== 'WDW' && !MUTE(tracked.sys), can = at && Object.keys(SEEN).filter(x => SEEN[x].where.includes(at.s ? 's' : 't'));
      if (!at) return `${back()}<h2>Where are you?</h2>${ride ? `<button class="act" data-at="train" data-k="a0">On the ${kind(tracked.line)} to ${end(tracked)}</button>` : ''}<button class="act" data-at="near" data-k="a1">At the station nearest me</button><div class="trip one"><label>Or pick a station${pickList('rat', mode.pick ||= from)}</label></div><button class="act" data-at="pick" data-k="a2">Use this station</button><p class="note">On a train? Tap it on the map first, then tap Report.</p>`;
      return `<div class="bar">${back()}<button class="link" data-at="change" data-k="ac">Change place</button></div><h2>What do you see?</h2><p class="note">${place(at)}</p><div class="pick" role="group" aria-label="What you see">${can.map(x => `<button data-kind="${x}" data-k="k${x}" aria-pressed="${k === x}" class="${SEEN[x].urgent ? 'hot' : ''}"><i>${icon(x)}</i>${SEEN[x].name}</button>`).join('')}</div>
        ${k && SEEN[k].urgent ? '<p class="note sos"><b>In an emergency, call <a href="tel:911">911</a> first.</b> Nobody at Pathwaze can send help.</p>' : ''}${wrong ? `<p class="note sos">${wrong}</p>` : ''}<button class="act red" data-send data-k="send" ${k && !said ? '' : 'disabled'}>${said ? 'Sending…' : k ? 'Send report' : 'Pick one first'}</button><p class="note">Everyone using Pathwaze will see it. Your name and exact location aren’t sent.</p>`;
    },
    alerts() {
      if (sys === 'BUS') return `${back()}<h2>Service alerts</h2><p class="note">Bus alerts aren’t shown here yet. ${BUS_ALERTS}.</p>`; if (far()) return `${back()}<h2>Service alerts</h2><p class="note">Disney doesn’t publish ${sys === 'DIB' ? 'bus' : sys === 'SKY' ? 'Skyliner' : 'monorail'} alerts. Its app has the day’s hours.</p>`;
      const all = mine(), miss = (s, had, words) => (had || !shows(s) ? '' : words), list = all.map(n => `<article><b>${n.sys}: ${rich(n.title || n.text)}</b>${n.title && n.text ? `<p>${rich(n.text)}</p>` : ''}${facts(rows(details(n, stopsOf(n.of)), 0, now()))}${n.at ? `<small>${new Date(n.at).toLocaleString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</small>` : ''}</article>`).join('');
      return `${back()}<h2>Service alerts</h2>${tabs('alerts', RAIL.filter(p => p.sys !== 'BUS' && !FLORIDA(p.sys)))}${all.length ? posterCard() : ''}${list}${xCard()}` + miss('PATH', notices, `<p class="note">PATH alerts can’t be loaded here at the moment. ${PATH_ALERTS}</p>`) + miss('MN', mnNotices, '<p class="note">Metro-North alerts can’t be loaded here at the moment. <a href="https://www.mta.info/alerts/metro-north">Check Metro-North alerts</a></p>') + miss('SUB', subNotices, '<p class="note">Subway alerts can’t be loaded here at the moment. <a href="https://www.mta.info/alerts">Check subway alerts</a></p>') + miss('NJT', njNotices, '<p class="note">NJ Transit alerts can’t be loaded here at the moment. <a href="https://www.njtransit.com/travel-alerts-to">Check NJ Transit alerts</a></p>') + (!all.length && [['PATH', notices], ['MN', mnNotices], ['SUB', subNotices], ['NJT', njNotices]].every(([k, v]) => v || !shows(k)) ? '<p class="note">No service alerts right now.</p>' : '');
    },
    poster() {
      if (!art && trains.length && (subNotices || mnNotices || notices || performance.now() > 2e4)) setTimeout(() => art || mode.name !== 'poster' || toPoster()); // opened from its own address
      const top = `${back()}<h2>Poster maker</h2><p class="note">Hudson makes the picture and the words. You post them on X.</p>`, P = art?.P, l = P ? P.sorted(mine()).slice(0, 12) : [], pick = (k, t, small) => `<button data-poster="${k}" data-k="p${k}" aria-pressed="${art.key === k}"><b>${esc(t)}</b><small>${esc(small)}</small></button>`;
      if (art?.state !== 'ready') return top + `<p class="note" role="status">${art?.state === 'failed' ? 'The poster could not be made. Try again.' : art?.state === 'none' ? 'The trains are still loading. Try again in a moment.' : ME.name + ' is making it…'}</p>${['failed', 'none'].includes(art?.state) ? '<button class="act" data-poster="" data-k="again">Try again</button>' : ''}`;
      return `${top}<img class="poster" src="${art.url}" width="1600" height="900" alt="The poster ${ME.name} made. Its words are below.">
        ${canShare() ? '<button class="act red" data-pshare data-k="pshare">Share to X</button>' : ''}${NATIVE ? '' : `<a class="act${canShare() ? '' : ' red'}" href="${art.url}" download="${art.name}" data-k="psave">Save the picture</a>`}
        <label class="said">The words<textarea id="ptext" rows="8" data-k="ptext" style="height: ${art.tall}px;" spellcheck="true">${esc(art.text)}</textarea></label><p class="note" id="pleft">${left()}</p>
        <div class="two"><button class="act" data-pcopy data-k="pcopy">Copy the words</button><a class="act" id="px" href="https://x.com/intent/post?text=${encodeURIComponent(art.text)}" target="_blank" rel="noopener" data-k="px">Open X</a></div>
        <p class="note">Open X fills in the words. Then add the picture you saved and tap Post.</p>
        <h3>Make one about</h3><div class="picks">${l.map(a => pick(P.keyOf(a), P.title(a), P.said(a, 90))).join('')}${pick('now', 'Trains running now', 'How many are out on each railroad')}</div>${xCard(true)}`;
    },
    station(t) {
      const k = mode.id, by = { NY: [], NJ: [] };
      for (const tr of future) { if (tr.empty) continue; const i = seqs[tr.path].indexOf(k); if (i >= 0 && i < tr.arr.length - 1 && (i ? tr.dep[i] : tr.dep[0]) > t) by[tr.path.split(':')[1]].push([tr, i]); }
      const list = d => by[d].sort((a, b) => a[0].arr[a[1]] - b[0].arr[b[1]]).slice(0, 5).map(([tr, i], n) => trainRow(tr, i, t, !n)).join('') || '<p class="note">Nothing due in the next two hours.</p>';
      const S = ST[k]; if (S.sys === 'WDW') {
        const ways = [...new Set(serves[k].flatMap(l => ['NY', 'NJ'].map(d => LOOP[l] + ':' + d)))].filter(p => seqs[p]?.slice(0, -1).includes(k));
        return `${PARKAT[k] ? '<section class="card">' : ''}<div class="bar">${back()}<button class="link" data-from="${k}" data-k="dir">Trip from here</button></div><h2>${S.name}</h2><p class="note">Walt Disney World Monorail, ${serves[k].map(l => LINES[l].name).join(', ')}</p>${seenHere(k)}${ways.map(p => { const l = [...by.NY, ...by.NJ].filter(([tr]) => tr.path === p).sort((a, b) => a[0].arr[a[1]] - b[0].arr[b[1]]).slice(0, 3); return `<h3>${side('WDW', p.slice(-2), Object.keys(LOOP).find(l => LOOP[l] === p.slice(0, 2)))}</h3>${l.map(([tr, i], n) => trainRow(tr, i, t, !n)).join('') || '<p class="note">No trains in the next two hours.</p>'}`; }).join('')}<p class="note">${EST}</p>${PARKAT[k] ? `</section>${waitCard(t, PARKAT[k])}` : ''}`;
      }
      if (S.sys === 'SKY') { // cabins come all the time, so what matters is where they go and how long it takes
        const shut = skyShut(t), [h0, h1] = sky.hours(serviceDay(t)), ways = [...by.NY, ...by.NJ], to = sky.keys.filter(o => o !== k).map(o => { const direct = Object.values(sky.info).find(p => p.seq.includes(k) && p.seq.indexOf(o) > p.seq.indexOf(k)), leg = (p, a, b) => p.arr[p.seq.indexOf(b)] - p.dep[p.seq.indexOf(a)]; if (direct) return [leg(direct, k, o), o, direct]; const hub = 'y0', a = Object.values(sky.info).find(p => p.seq.includes(k) && p.seq.indexOf(hub) > p.seq.indexOf(k)), b = Object.values(sky.info).find(p => p.seq.includes(o) && p.seq.indexOf(o) > p.seq.indexOf(hub) && p.seq.includes(hub)); return [leg(a, k, hub) + 180 + leg(b, hub, o), o, a, true]; }).sort((a, b) => a[0] - b[0]);
        return `${RIDES[S.park] ? '<section class="card">' : ''}<div class="bar">${back()}<button class="link" data-from="${k}" data-k="dir">Trip from here</button></div><h2>${S.name}</h2><p class="note">Skyliner station, typical times</p>${shut ? `<p class="note"><b>${shut}</b></p>` : !ways.length ? `<p class="note"><b>Closed now.</b> ${skyHours(t)} today.</p>` : ''}<h3>From here</h3>${to.map(([s, o, p, change]) => { const x = !change && ways.filter(([tr, i]) => tr.path === p.path).sort((a, b) => a[0].dep[a[1]] - b[0].dep[b[1]])[0]?.[0]; return `<button class="row" ${x ? `data-train="${x.id}"` : `data-stop="${o}"`} data-k="g${o}" ${style(p.line)}><s></s><span><b>${ST[o].name}</b><small>${change ? 'Change at Caribbean Beach' : LINES[p.line].name}${x ? ', tap to ride along' : ''}</small></span><em>${Math.round(s / 60)}<small> min</small></em></button>`; }).join('')}<p class="note">A cabin comes about every ten seconds. Lines get long when the parks open and close.</p><p class="note">${EST3}</p>${RIDES[S.park] ? `</section>${waitCard(t, S.park)}` : ''}`;
      }
      if (S.sys === 'DIB') { // at a hotel: the next two buses to each park. At a park: the next ones out, wherever they go
        const all = [...by.NY, ...by.NJ].filter(([, i]) => !i).sort((a, b) => a[0].dep[0] - b[0].dep[0]), hr = dis.hours(serviceDay(t)), not = S.park ? [] : dis.parks.filter(p => dis.instead(k, p));
        const lists = S.park ? all.slice(0, 14).map(([tr, i], n) => trainRow(tr, i, t, !n)).join('') || '<p class="note">No buses leave from here in the next two hours.</p>' : dis.parks.filter(p => Object.values(dis.seqs).some(q => q[0] === k && q[1] === p)).map(p => { const l = all.filter(([tr]) => seqs[tr.path][1] === p).slice(0, 2); return `<h3>To ${ST[p].name}</h3>${l.map(([tr, i], n) => trainRow(tr, i, t, !n)).join('') || `<p class="note">No buses right now. They start at about ${clockOf(hr[ST[p].park][0] - (ST[p].park === 'S' ? .5 : .75))}.</p>`}`; }).join('');
        return `${RIDES[S.park] ? '<section class="card">' : ''}<div class="bar">${back()}<button class="link" data-from="${k}" data-k="dir">Trip from here</button></div><h2>${S.name}</h2><p class="note">Disney bus stop, typical times</p>${S.park ? '<h3>Leaving here</h3>' : ''}${lists}${not.length ? `<h3>Other ways to go</h3>${not.map(p => `<p class="note"><b>${ST[p].name}:</b> take ${dis.instead(k, p)}.</p>`).join('')}` : ''}<p class="note">${EST2}</p>${RIDES[S.park] ? `</section>${waitCard(t, S.park)}` : ''}`;
      }
      if (S.sys === 'TAXI') {
        const out = [...by.NY, ...by.NJ].filter(([, i]) => !i).sort((a, b) => a[0].dep[0] - b[0].dep[0]).slice(0, 5), to = Object.values(cabs.info).filter(p => p.seq[0] === k).sort((a, b) => a.miles - b.miles);
        return `<div class="bar">${back()}</div><h2>${S.name}</h2><p class="note">By yellow taxi</p><h3>About what it costs from here</h3><ul class="fares">${to.map(p => { const e = cabs.quote(p, t); return `<li><button class="link" data-stop="${p.seq[1]}" data-k="q${p.seq[1]}">${ST[p.seq[1]].name}</button><span>${e.mins} min</span><b>${usd(e.sum)}</b></li>`; }).join('')}</ul><p class="note">${FARE}</p><h3>Leaving soon</h3>${out.map(([tr, i], n) => trainRow(tr, i, t, !n)).join('') || '<p class="note">None in the next 45 minutes.</p>'}<p class="note">${EXAMPLE}</p>`;
      }
      if (S.sys === 'BUS') {
        const l = [...by.NY, ...by.NJ].sort((a, b) => a[0].arr[a[1]] - b[0].arr[b[1]]).slice(0, 12);
        return `<div class="bar">${back()}</div><h2>${esc(S.name)}</h2><p class="note">NJ Transit buses</p><div class="routes buses">${serves[k].map(l => `<button data-line="${l}" data-hl="${l}" data-k="l${l}" ${style(l)} aria-label="${LINES[l].name}"><b>${LINES[l].badge}</b></button>`).join('')}</div>${l.map(([tr, i], n) => trainRow(tr, i, t, !n)).join('') || '<p class="note">No buses due in the next hour and a half.</p>'}<p class="note">${busNote()}</p>`;
      }
      if (S.sys === 'SUB' || S.sys === 'NJT') {
        const half = d => { const l = by[d].sort((a, b) => a[0].arr[a[1]] - b[0].arr[b[1]]).slice(0, 7); return l.length ? `<h3>${ends(l.map(x => x[0]))}</h3>${l.map(([tr, i], n) => trainRow(tr, i, t, !n)).join('')}` : ''; };
        return `<div class="bar">${back()}<button class="link" data-from="${k}" data-k="dir">Trip from here</button></div><h2>${S.name}</h2>${S.sys === 'NJT' ? `<p class="note">NJ Transit, ${serves[k].map(l => LINES[l].name).join(', ')}</p>` : dots(k)}${actHere(k)}${seenHere(k)}${half('NY') + half('NJ') || '<p class="note">Nothing due in the next few hours.</p>'}${S.sys === 'NJT' ? `<p class="note">${njNote()}</p>` : ''}`;
      }
      const only = S.sys ? (S.name === 'Grand Central' ? 'NJ' : !by.NJ.length && by.NY.length ? 'NY' : 0) : { NWK: 'NY', JSQ: 0, HOB: 0, WTC: 'NJ', '33S': 'NJ' }[k];
      return `<div class="bar">${back()}<button class="link" data-from="${k}" data-k="dir">Trip from here</button></div><h2>${S.name}</h2>${S.sys ? `<p class="note">Metro-North, ${serves[k].map(l => LINES[l].name).join(', ')}</p>` : ''}` +
        actHere(k) + (S.sys ? '' : liveCard(k, t)) + (!S.sys && scene.models.ready(k) && plat?.k !== k ? `<div class="duo"><button class="act" data-circle="${k}" data-k="circle">Fly around it</button>${scene.models.open(k) ? '' : `<button class="act" data-dive data-k="dive">${scene.underground() ? 'Back to the street' : 'See the platforms'}</button>`}</div>` : '') + seenHere(k) +
        (only === 'NJ' ? '' : `<h3>${side(S.sys, 'NY')}</h3>${list('NY')}`) + (only === 'NY' ? '' : `<h3>${side(S.sys, 'NJ')}</h3>${list('NJ')}`);
    },
    line(t) {
      const on = trains.filter(x => x.line === mode.line && visible(x, t) && !x.empty), group = d => on.filter(x => x.path.endsWith(d)).sort((a, b) => b.v - a.v).map(tr => {
        const l = locate(tr, t); return `<button class="row" data-train="${tr.id}" data-k="t${tr.id}"><s ${style(tr.line)}></s><span><b>${l.stopped ? 'At' : 'Next stop'} ${ST[seqs[tr.path][l.next]].name}</b><small>${tr.sys === 'WDW' ? `${tr.no} train, ${l.halt ? l.halt.wait ? 'waiting its turn' : 'broken down' : waitsFor(tr) ? 'delayed' : 'typical times'}` : `${num(tr) ? `Train ${num(tr)} to` : 'To'} ${end(tr)}, ${clock(tr.arr.at(-1))}${tr.sys ? timing(tr) : ''}`}</small></span><span class="go">Track</span></button>`; }).join('') || '<p class="note">No trains running this way.</p>';
      const S = LINES[mode.line].sys;
      if (S === 'SUB') {
        const told = (subNotices || []).filter(a => a.lines.includes(mode.line)).slice(0, 4), way = d => ends(on.filter(x => x.path.endsWith(d)));
        return `${back()}<h2 class="title">${badge(mode.line)} ${LINES[mode.line].name}</h2>${on.length ? `<div class="fine" ${style(mode.line)}>${strip(mode.line)}</div>` : '<p class="note">No trains running now.</p>'}${told.map(a => `<article>${rich(a.title || a.text)}</article>`).join('')}${on.length ? ['NY', 'NJ'].map(d => way(d) ? `<h3>${way(d)}</h3>${group(d)}` : '').join('') : ''}`;
      }
      if (S === 'WDW') return `${back()}<h2>${LINES[mode.line].name}</h2><div class="fine" ${style(mode.line)}>${strip(mode.line)}</div><p class="note">${{ WDW_R: 'Stops at every hotel on the lagoon, and at the Magic Kingdom.', WDW_X: 'Nonstop between the Ticket Center and the Magic Kingdom.', WDW_E: 'From the Ticket Center to EPCOT, with a pass through the park on the way in.' }[mode.line]}</p>${['NY', 'NJ'].filter(d => seqs[LOOP[mode.line] + ':' + d]).map(d => `<h3>${side(S, d, mode.line)}</h3>${group(d)}`).join('')}<p class="note">${EST}</p>`;
      if (S === 'SKY') { const p = sky.info[LOOP[mode.line] + ':NY'], shut = skyShut(t); return `${back()}<h2>${LINES[mode.line].name}</h2><div class="fine" ${style(mode.line)}>${strip(mode.line)}</div><p class="note">${shut || `${on.length || 'No'} cabins out now, one about every ten seconds.`}</p><ol class="stops" ${style(mode.line)}>${p.seq.map((k, i) => `<li><button class="link" data-stop="${k}" data-k="s${k}">${ST[k].name}</button><span>${i ? `${Math.round((p.arr[i] - p.dep[0]) / 60)} min` : 'Start'}</span></li>`).join('')}</ol>${mode.line === 'SK_E' ? '<p class="note">The cable bends on the way to EPCOT. Cabins pass through a building there, but nobody gets off.</p>' : ''}${['NY', 'NJ'].map(d => { const l = on.filter(x => x.path.endsWith(d)).sort((a, b) => b.v - a.v).filter(x => !locate(x, t).stopped).slice(0, 3); return l.length ? `<h3>To ${end(l[0])}</h3>${l.map(tr => `<button class="row" data-train="${tr.id}" data-k="t${tr.id}"><s style="background:${tr.tint}"></s><span><b>${tr.no} cabin</b><small>There at about ${clock(tr.arr.at(-1))}</small></span><span class="go">Ride</span></button>`).join('')}` : ''; }).join('')}<p class="note">${EST3}</p>`; }
      if (S === 'TAXI') return `${back()}<h2 class="title">${badge(mode.line)} ${LINES[mode.line].name}</h2>${on.sort((a, b) => a.arr[1] - b.arr[1]).map(tr => `<button class="row" data-train="${tr.id}" data-k="t${tr.id}"><s ${style(tr.line)}></s><span><b>${ST[seqs[tr.path][0]].name} to ${end(tr)}</b><small>There at ${clock(tr.arr[1])}, about ${usd(cabs.fare(tr).sum)}</small></span><span class="go">Ride</span></button>`).join('') || '<p class="note">None right now.</p>'}<p class="note">${EXAMPLE}</p>`;
      if (S === 'DIB') {
        const row = tr => `<button class="row" data-train="${tr.id}" data-k="t${tr.id}"><s ${style(tr.line)}></s><span><b>${ST[seqs[tr.path][0]].name} to ${end(tr)}</b><small>Arrives at about ${clock(tr.arr[1])}</small></span><span class="go">Track</span></button>`, part = (h, l) => `<h3>${h}</h3>${l.sort((a, b) => a.arr[1] - b.arr[1]).map(row).join('') || '<p class="note">None right now.</p>'}`, name = LINES[mode.line].name.replace(/ buses$/, '');
        return `${back()}<h2 class="title">${badge(mode.line)} ${LINES[mode.line].name}</h2>${mode.line === 'DB_P' ? part('Between the parks', on) : part(`To ${name}`, on.filter(x => x.path.endsWith('NY'))) + part('Back to the hotels', on.filter(x => x.path.endsWith('NJ')))}<p class="note">${EST2}</p>`;
      }
      if (S === 'BUS') { const by = {}; for (const x of on) (by[x.head] ||= []).push(x); const row = tr => { const l = locate(tr, t); return `<button class="row" data-train="${tr.id}" data-k="t${tr.id}"><s ${style(tr.line)}></s><span><b>${l.stopped ? 'At' : 'Next stop'} ${esc(ST[seqs[tr.path][l.next]].name)}</b><small>Ends ${clock(tr.arr.at(-1))}${timing(tr)}</small></span><span class="go">Track</span></button>`; };
        return `${back()}<h2 class="title">${badge(mode.line)} ${LINES[mode.line].name}</h2>${Object.keys(by).sort((a, b) => by[b].length - by[a].length).map(h => `<h3>${esc(h)}</h3>${by[h].sort((a, b) => a.arr.at(-1) - b.arr.at(-1)).map(row).join('')}`).join('') || '<p class="note">No buses running on this route now.</p>'}<p class="note">${busNote()}</p>`; }
      if (S === 'NJT') {
        const way = d => ends(on.filter(x => x.path.endsWith(d)));
        return `${back()}<h2>${LINES[mode.line].name}</h2>${on.length ? `<div class="fine" ${style(mode.line)}>${strip(mode.line)}</div>` : `<p class="note">${LINES[mode.line].event ? 'These trains run only for games, concerts and other events at the stadium.' : 'No trains running now.'}</p>`}${on.length ? ['NY', 'NJ'].map(d => way(d) ? `<h3>${way(d)}</h3>${group(d)}` : '').join('') : ''}<p class="note">${njNote()}</p>`;
      }
      if (S && !mn.spots[mode.line]) return `${back()}<h2>${LINES[mode.line].name}</h2><p class="note">Metro-North is running buses in place of trains on this branch, so there is nothing to show on the map.</p>`;
      return `${back()}<h2>${LINES[mode.line].name}</h2><h3>${side(S, 'NY')}</h3>${group('NY')}<h3>${side(S, 'NJ')}</h3>${group('NJ')}`;
    },
    train(t) {
      const tr = tracked; if (!tr) return `${back()}<p class="note">Tap a train on the map to track it.</p>`;
      const seq = seqs[tr.path], last = seq.length - 1;
      if (done(tr)) return `${back()}<h2>Arrived at ${end(tr)}</h2><p class="note">This ${ride(tr.sys)} has finished its trip.</p>`;
      const l = locate(tr, t), nx = l.next, wait = !visible(tr, t), away = Math.round((l.stopped && !wait ? tr.dep[nx] : tr.arr[nx]) - t);
      const broke = l.halt && !l.halt.wait && trouble(); const time = l.halt ? 'Stopped' : away < 0 ? 'Now' : away < 60 ? `${away}<small> sec</small>` : `${Math.floor(away / 60)}<small> min</small> ${String(away % 60).padStart(2, '0')}<small> sec</small>`;
      return `<div class="bar">${back()}<button class="link" data-untrack data-k="untrack">Stop tracking</button></div><h2>${toward(tr)}</h2>${tr.sys === 'WDW' ? `<p class="note"><i class="stripe" style="background:${tr.tint}"></i>${tr.no} train, ${isNova(tr.no) ? 'our own Nova design, ' : wrap(tr.no) ? `${WRAPS[wrap(tr.no)]} design, ` : ''}${tr.fresh ? 'a new color we made up, ' : ''}${tr.empty ? 'nobody on board' : 'typical times'}</p>${broke ? `<div class="told hot act-it"><small><em class="act-tag broke">Broken down</em></small><p>${WHY[broke.why][1]}</p><button class="link" data-down="why" data-k="tdown">Watch the breaking news</button>${mono.tractor(t) ? '<button class="link" data-down="tow" data-k="ttow">See the work tractor</button>' : ''}</div>` : l.halt ? '<p class="note">Waiting for the train ahead to move.</p>' : ''}${doomed && doomed.x.own === tr.no && t < doomed.x.t1 ? `<p class="note">Something isn’t right. It will break down ${soonDown(doomed.x, t)}.</p>` : tr.line !== 'WDW_E' && !tr.empty && !trouble() && mono.may(t) ? '<button class="act" data-down="this" data-k="downthis">Break it down</button>' : ''}${waitsFor(tr) ? `<p class="note"><b>Delayed ${lateMin(waitsFor(tr), t)} min.</b> ${SLOW[waitsFor(tr).why][1]} Made up by us.</p>` : wished?.no === tr.no && t < wished.a ? `<p class="note">It will wait at ${stopName(wished.stop)}.</p>` : !tr.empty && !trouble() && mono.mayHold(t) ? '<button class="act" data-late="this" data-k="latethis">Delay it</button>' : ''}` : tr.sys === 'SKY' ? `<p class="note"><i class="stripe" style="background:${tr.tint}"></i>${tr.no} cabin from ${ST[seq[0]].name}, typical times</p>` : tr.sys === 'DIB' ? `<p class="note">Disney bus from ${ST[seq[0]].name}, typical times<br>${wrapOf(tr)} theme</p>` : tr.sys === 'TAXI' ? `<p class="note">Yellow taxi from ${ST[seq[0]].name}, an example</p>` : tr.sys === 'BUS' ? `<p class="note">${badge(tr.line)} ${LINES[tr.line].name}${timing(tr)}</p>` : tr.sys === 'SUB' ? `<p class="note">${badge(tr.line)} ${LINES[tr.line].name}${tr.live ? ', live' : ', scheduled'}</p>` : tr.sys ? `<p class="note">${LINES[tr.line].name}${tr.no ? `, train ${esc(tr.no)}` : ""}${timing(tr)}${tr.gps ? '. Position from its GPS.' : ''}</p>` : ''}
        <div id="card" ${style(tr.line)}><p><span>${wait ? 'Leaves' : l.stopped && nx < last ? 'Leaving' : l.stopped ? 'At' : 'Next stop'}<b>${ST[seq[nx]].name}</b></span><em>${l.stopped && nx === last ? 'Here' : time}</em></p>
        <div class="run"><i style="width:${((nx === last && l.stopped ? last : l.leg + l.f) / last * 100).toFixed(1)}%"></i></div></div>
        ${tr.sys === 'TAXI' ? meter(tr, l, wait) : ''}${tr.lost ? '<p class="note">This train dropped out of the live feed. Times are from its last report.</p>' : ''}
        ${FLORIDA(tr.sys) || BUSES(tr.sys) ? '' : seenHere(null, tr)}
        ${lock ? '' : `<button class="act" data-lock data-k="lock">Center on this ${ride(tr.sys)}</button>`}
        <ol class="stops" ${style(tr.line)}>${seq.map((k, i) => `<li class="${i < nx ? 'past' : i === nx ? 'next' : ''}"><button class="link" data-stop="${k}" data-k="s${k}">${ST[k].name}</button><span>${i > nx ? Math.max(1, Math.round((tr.arr[i] - t) / 60)) + ' min, ' : ''}${clock(tr.arr[i])}</span></li>`).join('')}</ol>${FLORIDA(tr.sys) ? `<p class="note">${tr.sys === 'DIB' ? EST2 : tr.sys === 'SKY' ? EST3 : EST}</p>` : tr.sys === 'MN' ? mnTypes(true) : tr.sys === 'TAXI' ? `<p class="note">${EXAMPLE}</p>` : tr.sys ? '' : types(true)}`;
    },
    trip(t) {
      if (far() && !net3(sys)) return `${back()}<p class="note">Loading the ${NAME[sys]} map…</p>`; const other = dis && far() && dis.instead(from, to), same = l => ST[l.from].name === ST[l.to].name; const opts = from === to ? [] : planned(t);
      return `${back()}<h2>Plan a trip</h2>${tripForm()}${other ? `<p class="note"><b>No bus runs straight between these.</b> The best way is ${other}.</p>` : ''}` + (from === to ? '<p class="note">Pick two different stations.</p>' : opts.map(legs => {
        const a = legs[0].dep, b = legs.at(-1).arr, ride = legs.find(l => l.train);
        return `<button class="opt" ${ride ? `data-train="${ride.train.id}"` : 'disabled'} data-k="o${a}"><span class="bar"><b>${clock(a)} to ${clock(b)}</b><span>${Math.round((b - a) / 60)} min</span></span>` +
          legs.map((l, i) => l.walk ? `<span class="leg walk"><s></s><span>Walk to ${ST[l.to].name}${far() && same(l) ? ST[l.to].sys === 'DIB' ? ' bus stop' : ST[l.to].sys === 'SKY' ? ' Skyliner station' : ' monorail station' : ''}, about ${Math.round(l.walk / 60)} min</span></span>` : `<span class="leg"><s ${style(l.train.line)}></s><span>${i && !legs[i - 1].walk ? 'Change at' : 'Board at'} ${ST[l.from].name}, ${clock(l.dep)}<br>${l.train.sys === 'SUB' ? badge(l.train.line) + ' ' : ''}${l.train.sys === 'DIB' ? 'Disney bus' : l.train.sys === 'SKY' ? 'Skyliner' : (l.train.sys === 'WDW' ? LINES[l.train.line].name : dest(l.train)) + ' train' + (num(l.train) && ` ${num(l.train)}`)} to ${ST[l.to].name}, ${clock(l.arr)}</span></span>`).join('') + '</button>';
      }).join('') || `<p class="note">No ${sys === 'DIB' ? 'buses' : sys === 'SKY' ? 'cabins' : 'trains'} found in the next few hours.</p>`) + `<p class="note">Changes allow two minutes to reach the next ${far() ? 'ride. Times are estimated' : 'train'}.</p>`;
    },
    about() {
      const on = !!live.length, disney = `<h3>Disney Monorail</h3><p class="note">This is Walt Disney World’s monorail in Florida, drawn on a map of its own. ${EST} The trains here usually run from about 8:30 am to 11 pm, and longer over the holidays, going by the park hours that have been reported. Disney doesn’t say which trains it runs. “Seen by riders” means someone using Pathwaze tapped that color. Every other train, in the past or in the prediction, is a guess. The buildings are simplified shapes.</p>`, disneyBus = `<h3>Disney buses</h3><p class="note">${EST2} The stops and roads are real, from OpenStreetMap and Overture Maps. Which roads a bus takes is worked out here, and buses that share a trip between hotels are drawn as separate ones.</p>`, skyAbout = `<h3>Disney Skyliner</h3><p class="note">${EST3} How high the cables hang, how the stations look and how many cabins are out are our own estimates. The colors are plain ones, without Disney’s pictures.</p>`, rides = `<h3>Ride wait times</h3><p class="note">These come from Queue-Times.com and change about every five minutes. They can be late or wrong: Disney’s own app has the official ones. ${CREDIT}</p>`;
      const only = (k, html) => (sys === 'ALL' || [k].flat().includes(sys) ? html : '');
      return `${back()}<h2>About ${sys === 'ALL' ? 'the trains' : sys === 'BUS' ? 'the buses' : sys === 'TAXI' ? 'the taxis' : sys === 'WDW' ? 'the monorail' : sys === 'DIB' ? 'Disney’s buses' : sys === 'SKY' ? 'the Skyliner' : `${pageOf(sys).tab}${sys === 'SUB' ? '' : ' trains'}`}</h2>${only('PATH', `<h3>PATH</h3><p class="note">${on
        ? 'Arrival times come from the Port Authority. PATH does not publish train positions, so each train is placed between stations from its next arrival time. Distances on the map are along the track.'
        : 'The live PATH feed can’t be reached from this page, so trains follow PATH’s typical timetable. Expect real trains to differ by several minutes, and more during delays.'}</p>`)}
        ${only('SUB', `<h3>Subway</h3><p class="note">${subLive() ? 'Trains come from the MTA’s live feeds and are placed between stations from their next arrival time. Trains on a detour are drawn on the track they are using.' : 'The MTA’s live feeds can’t be reached right now, so trains follow the official timetable and won’t show delays or detours.'}</p>`)}
        ${only('MN', `<h3>Metro-North</h3><p class="note">${mnLive() ? 'Trains are placed by their own GPS where they report it, and by the MTA’s live arrival times where they don’t.' : 'The MTA’s live feed can’t be reached right now, so trains follow the official timetable and won’t show delays.'} Buses are left out. The Port Jervis and Pascack Valley lines are under NJ Transit, which runs them. Car counts are approximate, from public rosters in December 2026, and include Connecticut’s cars.</p>`)}
        ${only(['NJT', 'BUS'], `<h3>NJ Transit</h3><p class="note">${njLive() ? 'Trains are placed by NJ Transit’s live reports of where they are and how late they run, and trains its alerts call cancelled are left off. Light rail follows the timetable.' : 'Trains and light rail follow NJ Transit’s published timetable, so they are not live and delays won’t show.'} The Buses page has 94 routes: those in Hudson County and Newark, and those from there to Manhattan. ${busLive() ? 'Buses with a live report are placed by it, matched by route and starting time.' : 'They follow the timetable too.'} The timetable and reports come from NJ Transit and reach you through Pathwaze’s own server. They may be out of date or wrong. Pathwaze isn’t licensed or endorsed by NJ Transit. Which cars each train has is a guess.</p>`)}
        ${only('TAXI', `<h3>Taxis</h3><p class="note">${EXAMPLE} The streets and their one-way directions are real, from OpenStreetMap and Overture Maps. ${FARE}</p>`)}
        ${only('WDW', disney)}${only('DIB', disneyBus)}${only('SKY', skyAbout)}${only(['WDW', 'DIB', 'SKY'], rides)}
        ${MUTE(sys) ? '' : `<h3>Rider reports</h3><p class="note">Anyone using Pathwaze can report what they see, picked from a list. Nobody checks the reports. They run out by themselves, or sooner when two people say it’s gone.</p>`}
        ${only('PATH', `<h3>Platforms</h3><p class="note">Live view puts you on a PATH platform. Trains arrive and leave by the live times. The people are drawn by your device. How many there are is a guess from the hour and the time to the next train.</p>`)}
        <h3>AI radio</h3><p class="note">Every voice on it is computer-made, and nobody from the railroads or Disney is speaking. Trains and buses call in from where this map has them, which for Disney follows typical times. Trouble is only reported from official alerts, or when more than one rider has seen it. The reason, place and extra time come from the alert’s own words. At Disney, which publishes no alerts, the dispatcher passes on ride waits from Queue-Times.com. “Copy that” is just for show.</p>
        <h3>Sound</h3><p class="note">Hudson, Brooks and the station announcements are computer-made voices, and the train sounds are made on the page. None of it is a PATH recording.</p>
        <p class="note">Inspired by <a href="https://subwaze.io/">Subwaze</a>. The 3D stations and landmarks are simplified models, not exact copies. Tunnel depths are approximate and drawn seven times deeper than life. Not affiliated with the Port Authority, PATH, the MTA, NJ Transit, the NYPD, the FDNY, the Taxi and Limousine Commission, Broadcastify or Disney. Map data © OpenStreetMap contributors, Overture Maps Foundation. <a href="privacy.html">Privacy</a></p>`;
    },
  };
  // Change only what differs, so buttons keep their focus and stay put under a finger while the countdown runs.
  function patch(a, b) {
    if (a.nodeType === 3) { if (a.data !== b.data) a.data = b.data; return; }
    for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
    for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
    if (!a.dataset?.strip && a.nodeName !== 'SELECT') patchAll(a, b); // the trains on a strip are moved separately
  }
  function patchAll(a, b) {
    const was = [...a.childNodes], will = [...b.childNodes];
    will.forEach((n, i) => { const o = was[i]; if (!o) a.append(n); else if (o.nodeName !== n.nodeName || o.dataset?.strip !== n.dataset?.strip) o.replaceWith(n); else patch(o, n); });
    was.slice(will.length).forEach(o => o.remove());
  }
  let held = false; // a finger is down on the panel: redrawing now would lose the tap
  addEventListener('click', () => { held = false; }, true); box.addEventListener('pointerdown', () => { held = true; }); for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => setTimeout(() => { held = false; }, 60), true);
  function render(top, fresh) {
    if (held && !fresh) return;
    const bar = $('track'), show = tracked && mode.name !== 'train' && !done(tracked); bar.hidden = !show;
    if (show) { const l = locate(tracked, now()), t = `${FLORIDA(tracked.sys) || tracked.sys === 'BUS' ? (tracked.sys === 'BUS' ? LINES[tracked.line].badge + ' ' : '') + toward(tracked) : `${num(tracked) ? `Train ${num(tracked)} to` : 'To'} ${end(tracked)}`}<small>${l.stopped ? 'At' : 'Next stop'} ${ST[seqs[tracked.path][l.next]].name}, ${clock(tracked.arr[l.next])}</small>`; if (bar._t !== t) { bar._t = t; $('trackgo').innerHTML = t; bar.style = `--c1:${LINES[tracked.line].colors[0]}${LINES[tracked.line].on ? `;--on:${LINES[tracked.line].on}` : ''}`; } }
    page(); let h = VIEWS[mode.name](now()); if (!h.includes('class="card')) h = `<section class="card">${h}</section>`; if (h === html) return;
    const a = document.activeElement; if (!top && a?.tagName === 'SELECT' && box.contains(a)) return; // don't close an open list
    const k = box.contains(a) && (a.dataset.k || a.id); html = h;
    if (top || fresh) box.innerHTML = h; else { const n = document.createElement('div'); n.innerHTML = h; patchAll(box, n); }
    fillLists(); moveStrips();
    if (k && !fresh) (box.querySelector(`[data-k="${CSS.escape(k)}"]`) || $(k))?.focus({ preventScroll: true });
  }
  function go(name, o = {}, starting) {
    if (!starting) wanted = null; if (!has(sys, name === 'report' ? 'reports' : name)) land('ALL');
    if (plat && !(name === 'station' && o?.id === plat.k) && name !== 'report') unstand(); // before the camera gets its new orders
    mode = { name, ...o }; lock = name === 'train'; scene.highlight(name === 'train' ? tracked?.line : mode.line);
    $('panel').classList.remove('min'); $('panel').classList.toggle('home', name === 'home'); $('status').setAttribute('aria-expanded', name === 'about'); render(true, true); $('panel').scrollTop = 0; layout();
    for (const b of $('menu').children) b.toggleAttribute('aria-current', b.dataset.go === name || (b.dataset.go === 'home' && ['line', 'station', 'train'].includes(name)));
    for (const a of $('rails').children) a.dataset.sys === sys ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
    note();
  }
  function toLine(k) { // one line, all of it in view
    const was = sys, S = sysOf(k); land(S); clearSearch(); go('line', { line: k });
    if (S === 'DIB' || S === 'TAXI') { lock = false; around = null; Object.assign(goal, homes[S]); return pitch(homes[S].pitch); }
    if (S === 'SKY') { const p = sky.info[LOOP[k] + ':NY'], at = p.seq.map(x => ST[x]), mid = f => (Math.min(...at.map(f)) + Math.max(...at.map(f))) / 2; lock = false; around = null; Object.assign(goal, homes.SKY, { x: mid(s => s.x), y: mid(s => s.y), dist: homes.SKY.dist * { SK_H: .6, SK_P: .55, SK_E: .75 }[k] }); return pitch(.85); }
    if (S === 'WDW') { lock = false; around = null; Object.assign(goal, homes.WDW); if (k === 'WDW_E') Object.assign(goal, { x: PLACE.x + 1350, y: PLACE.y - 1500, dist: 7800 * Math.max(1, .9 / (map.clientWidth / map.clientHeight)) }); return pitch(.8); }
    const at = (S === 'BUS' ? buses.keys.filter(x => serves[x].includes(k)) : S === 'PATH' ? [] : Object.keys(spots(k) || {})).map(x => ST[x]); if (S === 'BUS') refresh(); if (!at.length) return was !== sys && frameUp();
    const [x0, x1] = [Math.min(...at.map(s => s.x)), Math.max(...at.map(s => s.x))], [y0, y1] = [Math.min(...at.map(s => s.y)), Math.max(...at.map(s => s.y))], a = map.clientWidth / map.clientHeight;
    lock = false; pitch(.5); goal.yaw = 0; fly((x0 + x1) / 2, (y0 + y1) / 2, Math.min(420000, Math.max(2600, 1.75 * Math.max(y1 - y0, (x1 - x0) / a) * (phone.matches ? 1.35 : 1))));
  }
  function clearSearch() { $('q').value = ''; $('q').blur(); }
  let around = null; // the camera swings gently around a station until someone moves the map
  let lone = null; // the label of a bus stop that normally has none
  function toStation(k, still) {
    if (!tags[k]) { if (lone) { size.delete(tags[lone]); tags[lone].remove(); delete tags[lone]; } tag(lone = k); }
    land(ST[k].sys); clearSearch(); if (plat && plat.k !== k) unstand(); go('station', { id: k }); around = null; if (plat) return; if (still || !circle(k)) { if (far()) { fly(ST[k].x, ST[k].y, Math.min(goal.dist, ST[k].sys === 'DIB' ? 620 : ST[k].sys === 'SKY' ? 190 : 430)); if (goal.pitch > .1) pitch(1.02); } else fly(ST[k].x, ST[k].y, Math.min(goal.dist, ST[k].sys === 'TAXI' ? 900 : 2600)); }
  }
  function circle(k) { // look at a station from up close: from the street, or down at the platforms
    const narrow = map.clientWidth < map.clientHeight, q = scene.models.ready(k) && scene.models.look(k, narrow); if (!q) return false; const down = !!scene.underground() && !scene.models.open(k);
    fly(...(down ? [ST[k].x, ST[k].y, narrow ? 215 : 165] : [q.x, q.y, q.dist])); pitch(down ? 1.02 : q.pitch); goal.yaw = view.yaw + Math.atan2(Math.sin(q.yaw - view.yaw), Math.cos(q.yaw - view.yaw)); around = { k, h: q.h, down, yaw: goal.yaw, t: performance.now() }; return true;
  }
  /* Live view: standing on a PATH platform while the trains come and go. */
  let plat = null; const veil = $('veil'); // plat: { k, d, was }, was: the underground view was already on
  // trains from this side of a station: [the train, when it comes, is this its last stop]. Those that end here only when all is set
  const dueAt = (k, d, all) => { const t = now(), l = []; for (const x of future) { if (x.sys || !x.path.endsWith(':' + d)) continue; const q = seqs[x.path], i = q.indexOf(k); const last = i === q.length - 1; if (i >= 0 && (last ? all && x.arr[i] + 30 > t : x.dep[i] > t)) l.push([x, i ? x.arr[i] : x.dep[0], last]); } return l.sort((a, b) => a[1] - b[1]); };
  const count = s => (s < 60 ? `${Math.max(1, Math.round(s))} sec` : `${Math.floor(s / 60)} min ${String(Math.floor(s % 60)).padStart(2, '0')} sec`);
  const hourly = { at: 0 }, crowdAt = new Map(); // worked out once a second
  scene.crowdIs((k, d) => {
    const t = now(), c = crowdAt.get(k + d); if (c && Math.abs(t - c.t) < 1) return c.v; if (Math.abs(t - hourly.at) > 60) { const p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23', weekday: 'short' }).formatToParts(t * 1000), f = n => p.find(x => x.type === n).value; Object.assign(hourly, { at: t, hour: +f('hour') % 24, weekend: /Sat|Sun/.test(f('weekday')) }); }
    const n = dueAt(k, d)[0], v = { busy: bustle(k, hourly.hour, hourly.weekend, riders.all().some(r => r.s === k && r.kind === 'crowd')), due: n ? Math.max(0, n[1] - t) : null }; crowdAt.set(k + d, { t, v }); return v;
  });
  const soonest = not => PATHS.filter(k => scene.models.ready(k) && k !== not).map(k => [Math.min(...['NY', 'NJ'].map(d => dueAt(k, d).map(x => x[1] - now()).find(s => s > 9) ?? 1e6)), k]).sort((a, b) => a[0] - b[0])[0]?.[1]; // the platform with the next train
  function stand(k, d) { // d: NY or NJ. Without it, the side whose train comes first
    if (!scene.models.ready(k)) return false; d ||= ['NY', 'NJ'].map(d => [dueAt(k, d)[0]?.[1] ?? 1e12, d]).sort((a, b) => a[0] - b[0])[0][1]; const was = plat ? plat.was : !!scene.underground(); if (!scene.models.open(k)) scene.underground(true); const e = scene.stand(k, d); if (!e) return false;
    plat = { k, d: e.d, was }; around = null; lock = false; Object.assign(goal, { x: e.x, y: -e.z, h: 0, dist: 60, yaw: 0, pitch: 1 }); snap = 3; document.body.classList.add('plat'); night(); if (mode.name !== 'station' || mode.id !== k) go('station', { id: k }); else render(true); if (phone.matches && !stream.on()) $('panel').classList.remove('big'); layout(); return true;
  }
  function unstand() { if (!plat) return; const { was } = plat; plat = null; scene.stand(null); scene.underground(was); $('under').setAttribute('aria-pressed', was); document.body.classList.remove('plat'); snap = 3; night(); goal.dist = Math.max(goal.dist, 420); goal.h = 0; layout(); }
  const blink = f => { if (calm.matches) return f(); veil.classList.add('on'); setTimeout(() => { try { f(); } catch (e) { console.error(e); } setTimeout(() => veil.classList.remove('on'), 160); }, 240); }; // a short blackout instead of flying through walls
  const toPlatform = (k, d) => { if (mode.name !== 'station' || mode.id !== k) { clearSearch(); go('station', { id: k }); } blink(() => stand(k, d) || hint('The platform isn’t ready yet. Try again in a moment', 3000)); };
  const leavePlatform = () => blink(() => { const k = plat?.k; unstand(); if (k) { circle(k); render(true); } });
  const liveCard = (k, t) => { // on the station page
    if (!scene.models.ready(k)) return ''; if (plat?.k !== k) return `<button class="act red onair" data-plat="${k}" data-k="plat"><i></i>Live view at the platform</button>`;
    const l = dueAt(k, plat.d, true)[0], from = l?.[2] && ST[seqs[l[0].path][0]].name, other = scene.models.sides(k).length > 1; return `<div class="livebox"><p><b>${live.length ? 'Live' : 'Estimated'}</b> ${l ? `${l[2] ? `${l[1] <= t ? 'Just arrived' : 'Arriving'} from` : l[1] <= t ? 'Now boarding:' : 'Next train:'} ${from || end(l[0])}${l[1] <= t ? '' : `, ${count(l[1] - t)}`}` : 'No more trains from this side soon'}</p><div class="duo">${other ? `<button class="act" data-plat="${k}" data-side="${plat.d === 'NY' ? 'NJ' : 'NY'}" data-k="plat2">Other platform</button>` : ''}<button class="act" data-unplat data-k="unplat">Leave platform</button></div><p class="note">Drag to look around, scroll or pinch to walk. ${live.length ? 'The trains follow PATH’s live times.' : 'Live times aren’t available, so the trains are estimated.'} The people are drawn, not counted.</p></div>`;
  };
  function dive(on) { scene.underground(on); night(); $('under').setAttribute('aria-pressed', on); if (around) circle(around.k); render(true); }
  const near0 = a => Math.atan2(Math.sin(a), Math.cos(a)), behind = q => { const a = Math.atan2(q.hy, q.hx) + Math.PI - .55; return Math.atan2(Math.cos(a), -Math.sin(a)); }; let towView = false, chase = null; // towView: looking at the work tractor. chase: following a taxi down its street, until someone turns the camera
  function toTrain(id) {
    const [path, v] = id.split('@L'), tr = future.find(x => x.id === id) || (tracked?.id === id && tracked) || (v && future.find(x => x.path === path && Math.abs(x.v - v) < 240)); if (!tr) return; // PATH ids shift a little when predictions do
    if (towView) { towView = false; goal.dist = Math.max(goal.dist, 400); } land(tr.sys); clearSearch(); if (MUTE(tracked?.sys) && !MUTE(tr.sys)) goal.dist = Math.max(goal.dist, 400); tracked = { ...tr, lost: false }; keep(); go('train'); goal.dist = Math.min(goal.dist, (tr.sys === 'WDW' ? 115 : tr.sys === 'SKY' ? 34 : tr.sys === 'DIB' ? 58 : tr.sys === 'TAXI' ? 46 : tr.sys === 'BUS' ? 95 : tr.sys ? 165 : 130) * Math.min(2, Math.max(1, 1.2 * map.clientHeight / map.clientWidth)));
    const x = shown.find(o => o.id === tr.id);
    if (goal.pitch > .1) { // come round to the front of the train, on whichever side is nearer
      pitch(1.13); const q = x && scene.on(x);
      if (q) { const turns = [-.75, .75].map(o => { const a = Math.atan2(q.hy, q.hx) + o, y = Math.atan2(Math.cos(a), -Math.sin(a)) - view.yaw; return Math.atan2(Math.sin(y), Math.cos(y)); }); goal.yaw = view.yaw + turns.sort((a, b) => Math.abs(a) - Math.abs(b))[0]; }
    }
    chase = null; if (tr.sys === 'TAXI' && goal.pitch > .1) { const q = x && scene.on(x); pitch(1.0); if (q) goal.yaw = view.yaw + near0(behind(q) - view.yaw); chase = goal.yaw; }
    if (!visible(tr, now())) { const o = ST[seqs[tr.path][0]]; fly(o.x, o.y); } // not out yet: wait at its first station
  }
  function untrack() { tracked = null; keep(); if (mode.name === 'train') go('home'); else render(); }
  $('trackgo').onclick = () => tracked && toTrain(tracked.id); $('trackx').onclick = untrack;
  const fly = (x, y, d) => { goal.x = x; goal.y = y; if (d) goal.dist = d; };
  const xyOf = c => fromGPS(c) || { x: (c.longitude - net.origin[1]) * 111320 * Math.cos(net.origin[0] * Math.PI / 180), y: (c.latitude - net.origin[0]) * 110950 };
  const near = p => order.filter(k => FLORIDA(ST[k].sys) === inResort(p) && (mode.name !== 'report' && sys !== 'ALL' && far() === inResort(p) ? (ST[k].sys || 'PATH') === sys : !BUSES(ST[k].sys))).map(k => [Math.hypot(ST[k].x - p.x, ST[k].y - p.y), k]).sort((a, b) => a[0] - b[0])[0];
  function hint(t, ms) { const h = $('hint'); h.textContent = t; h.hidden = !t; clearTimeout(hint.t); if (ms) hint.t = setTimeout(() => (h.hidden = true), ms); }
  function here(p) {
    const [d, k] = near(p) || []; if (!k) return hint('That map is still loading. Try again in a moment', 4000); scene.you(p); toStation(k, true); fly((p.x + ST[k].x) / 2, (p.y + ST[k].y) / 2, Math.min(16000, Math.max(1800, d * 2.4)));
    hint(d < 25000 ? `${ST[k].name} is ${(d / 1609).toFixed(1)} miles away in a straight line` : 'You’re a long way from any station here', 6000);
  }
  function nearest() { // for a report: the station you are standing in
    const no = () => hint('Your location isn’t available. Pick a station from the list', 5000); if (!navigator.geolocation) return no(); hint('Finding your station');
    navigator.geolocation.getCurrentPosition(g => { if (mode.name !== 'report') return; const p = xyOf(g.coords), [d, k] = near(p) || [1e9]; if (d > 1500) return hint('No station is close to you. Pick one from the list', 5000); hint(''); mode = { ...mode, at: { s: k }, kind: null }; render(true, true); }, no, { timeout: 8000 });
  }
  function locateMe() {
    const manual = () => { picking = true; hint('Tap the map where you are'); if (phone.matches) { $('panel').classList.add('min'); layout(); } };
    if (!navigator.geolocation) return manual();
    navigator.geolocation.getCurrentPosition(g => here(xyOf(g.coords)), manual, { timeout: 8000 });
  }
  box.addEventListener('click', e => {
    if (follow2(e)) return; const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if ('poster' in d || d.go === 'poster') toPoster(d.poster); else if ('pcopy' in d) navigator.clipboard.writeText(art.text).then(() => (b.textContent = 'Copied'), () => $('ptext').select()); else if ('pshare' in d) navigator.share({ files: [posterFile()], text: art.text }).catch(() => {});
    else if (d.go) { go(d.go); }
    else if ('say' in d) report(d.say === 't' ? tracked && { t: tracked } : d.say ? { s: d.say.slice(2) } : null); else if (d.kind) { mode.kind = d.kind; mode.wrong = ''; render(true); } else if ('send' in d) sendReport(); else if (d.vote) vote(b);
    else if (d.at) { if (d.at === 'near') return nearest(); mode = { ...mode, at: { train: tracked && { t: tracked }, pick: { s: mode.pick } }[d.at] || null, kind: null, wrong: '' }; render(true, true); }
    else if (d.run) toRun(d.run); else if (d.runpark) { rideOn.park(d.runpark); render(true); } else if (d.park) { park = d.park; every1 = false; render(true); } else if ('rides' in d) { every1 = !every1; render(true); }
    else if (d.saw) sawOne(b); else if (d.look) wear(d.look);
    else if (d.plat) toPlatform(d.plat === 'next' ? soonest() : d.plat, d.side); else if ('unplat' in d) leavePlatform();
    else if (d.circle) circle(d.circle); else if ('dive' in d) dive(!scene.underground());
    else if (d.act) goActive(d.act); else if (d.hosting) chooseHost(d.hosting); else if (d.call) callDispatch(d.call); else if (d.down) goDown(d.down); else if ('novago' in d) toNova(); else if (d.late) d.late === 'this' ? holdIt(tracked?.id) : toLate(d.late); else if ('merryset' in d) setMerry(); else if (d.merry) toMerry(d.merry); else if (d.nova) setNova(d.nova); else if ('cops' in d) sayCalls(); else if (d.cop) sayCalls(d.cop); else if ('hours' in d) tellAll(hoursWords(now(), SAID)); else if ('bloop' in d) toBloop(); else if ('pals' in d) toBanter(); else if ('mom' in d) withMom(d.k === 'mom1'); else if (d.folks) d.folks === 'stop' ? quitFolks() : toFolks(); else if ('dawn' in d) tellAll(dawnWords(now())); else if (d.par) d.par === 'stop' ? (bot.quiet(), endParade()) : toParade(d.par); else if (d.pick) { mine1 = mine1 === d.pick ? '' : d.pick; render(true); } else if (d.race) d.race === 'stop' ? endRace() : toRace(mine1, 13.5); else if (d.santa) d.santa === 'stop' ? endSanta() : toSanta(); else if (d.show) d.show === 'stop' ? endShow() : toShow(d.show); else if (d.mnlook) wearMetro(d.mnlook); else if ('live' in d) goStream(); else if ('tell' in d) askHudson(); else if (d.dig) { digging = performance.now(); askHudson(d.dig); } else if (d.ridetell) tellRide(d.ridetell); else if ('digall' in d) tellDown(); else if ('break' in d) breakNews(); else if ('radio' in d) toggleRadio(); else if (d.marks) { parkOf = d.marks; render(true); } else if (d.mark) toSight(d.mark); else if (d.hear) hear(clipOf(d.hear)); else if (d.tune) { radio.tune(d.tune); if (far() && d.tune !== 'WDW') need('DIB'); render(true); } else if (d.wear) { dress(d.wear); if (!telling) bot.show(), bot.say('look').then(() => telling || radio.on() || stream.on() || setTimeout(() => bot.busy() || telling || radio.on() || stream.on() || bot.hide(), 1500)); }
    else if ('youtube' in d) globalThis.pathwazeApp.live(); else if (d.read) readOut(d.read); else if ('recapshow' in d) showRecap(); else if ('sky' in d) { daily.flip(); render(true); }
    else if ('copy' in d) navigator.clipboard.writeText(LINK + (far() ? '=disney' : '')).then(() => (b.textContent = 'Copied'), () => getSelection().selectAllChildren(b.previousSibling));
    else if ('ride' in d) { const t = now(), out = trains.filter(x => !x.sys && visible(x, t)), x = out.find(x => !locate(x, t).stopped) || out[0]; x ? toTrain(x.id) : hint('No PATH trains are running right now', 5000); }
    else if ('scan' in d) open(SCANNER, '_blank', `popup,noopener,width=480,height=760,left=${Math.max(0, screenX + outerWidth - 500)},top=${Math.max(0, screenY + 60)}`);
    else if (d.train) toTrain(d.train); else if (d.stop) toStation(d.stop);
    else if (d.line) toLine(d.line);
    else if ('untrack' in d) untrack();
    else if (d.from) { from = d.from; if (to === from) to = trips[slotOf(sys)].find(k => k !== from && ST[k]) || (from === 'WTC' ? '33S' : 'WTC'); save(); go('trip'); }
    else if ('lock' in d) { lock = true; render(); }
    else if (b.id === 'swap') { [from, to] = [to, from]; save(); render(true); }
  });
  box.addEventListener('input', e => { if (e.target.id !== 'ptext' || !art?.P) return; art.text = e.target.value; grow(); $('pleft').textContent = left(); $('px').href = 'https://x.com/intent/post?text=' + encodeURIComponent(art.text); });
  function wearMetro(k) { mnLook = k; scene.metroStyle(k); try { localStorage.setItem('pathwaze-metro', k); } catch {} render(true); }
  function wear(k) { look = k; scene.pathStyle(look); try { localStorage.setItem('pathwaze-train', look); } catch {} render(true); }
  const save = () => { try { localStorage.setItem('pathwaze-trip', JSON.stringify([from, to, ST[from].name, ST[to].name])); } catch {} };
  box.addEventListener('change', e => { if (e.target.id === 'from') from = e.target.value; if (e.target.id === 'to') to = e.target.value; if (e.target.id === 'rat') mode.pick = e.target.value; else save(); const id = e.target.id; render(true); $(id)?.focus({ preventScroll: true }); });
  $('near').onclick = locateMe;
  for (const id of ['top', 'ticker']) $(id).addEventListener('click', e => { const g = e.target.closest('[data-go]')?.dataset.go; if (g) { clearSearch(); g === 'poster' ? toPoster() : go(g); } if (e.target.closest('[data-break]')) breakNews(); });
  const ROOT = document.documentElement, night = () => $('stage').classList.toggle('night', !!dusk || ROOT.dataset.theme === 'dark' || !!scene.underground());
  function theme(name) {
    ROOT.dataset.theme = name; scene.theme(dusk || name); night(); document.querySelector('meta[name=theme-color]').content = newYears() ? '#0d0a14' : '#0b1145';
    globalThis.Capacitor?.nativePromise?.('SystemBars', 'setStyle', { style: name === 'dark' ? 'DARK' : 'LIGHT' })?.catch(() => {}); // the iPhone's clock and battery
    for (const b of $('theme').children) b.setAttribute('aria-pressed', b.dataset.theme === name);
  }
  $('theme').onclick = e => { const n = e.target.closest('button')?.dataset.theme; if (n) { theme(n); try { localStorage.setItem('pathwaze-theme', n); } catch {} } };
  theme(ROOT.dataset.theme === 'dark' ? 'dark' : 'light');
  // pointing at a line in the panel lights it up on the map
  box.addEventListener('pointerover', e => { if (e.pointerType === 'mouse' && mode.name === 'home') scene.highlight(e.target.closest('[data-hl]')?.dataset.hl); });
  box.addEventListener('pointerleave', () => { if (mode.name === 'home') scene.highlight(); });
  $('q').addEventListener('input', () => { if (mode.name !== 'home') go('home'); else render(true); if (phone.matches) { $('panel').classList.remove('min'); } });
  $('q').addEventListener('keydown', e => { if (e.key === 'Enter') box.querySelector('.row')?.click(); });
  $('status').onclick = () => go(mode.name === 'about' ? 'home' : 'about');
  $('grip').onclick = () => { const c = $('panel').classList; c.contains('min') ? c.remove('min') : c.contains('big') ? (c.remove('big'), c.add('min')) : c.add('big'); layout(); };
  addEventListener('keydown', e => { if (e.key === '/' && !/INPUT|SELECT/.test(e.target.tagName)) { e.preventDefault(); $('q').focus(); } if (e.key === 'Escape') { picking = false; hint(''); clearSearch(); if (mode.name === 'home') render(true); if (mode.name !== 'home') go('home'); } });

  /* ---------- sound, and the stream view ---------- */
  let snap = 0; // frames left in which the camera jumps instead of gliding
  const sound = createSound(), ears = () => $('snd').setAttribute('aria-pressed', sound.on());
  $('snd').onclick = async () => { if (radio.on() && sound.on()) { radioWas = false; return quitRadio(); } await sound.set(!sound.on()); ears(); hint(!sound.on() ? '' : far() || tracked && !done(tracked) ? 'Sound is on' : 'Sound is on. Tap a PATH train to ride along', 4000); };
  let telling = false;
  const bot = createBot({ sound, still: () => calm.matches, place(el) { if (stream.on()) return void (el.style = ''); const r = $('stage').getBoundingClientRect(), p = $('panel').getBoundingClientRect(); el.style = `left:${Math.round(r.left + 8)}px;bottom:${Math.round(innerHeight - (phone.matches ? p.top : r.bottom) + 8)}px`; } });
  addEventListener('resize', () => bot.shown() && setTimeout(() => stream.on() || (host.on() || radio.on()) && $('bot').removeAttribute('style')));
  // On weekends Brooks hosts. hosting: what somebody chose, or auto. The two of them say goodbye and hello to each other when anybody is there to hear it
  let casting = false; async function cast(sub, aloud) {
    if (casting || sub === ME.sub) return; casting = true; try {
      if (aloud) { telling = true; render(true); bot.show(); await bot.say(sub ? 'vac-bye' : 'vac-end', null, { gap: .3 }); }
      if (await takeOver(sub)) { sound.forget(); mom = momHere && !ME.sub; bot.recast(); bot.stays(mom); if (stream.on()) stream.renew(); } render(true); if (aloud) await bot.say(sub ? 'vac-hi' : 'vac-back');
    } catch (e) { console.warn(e.message); hint('Brooks could not come in. Try again', 3500); } finally { casting = false; if (aloud) telling = false; render(true); }
  }
  async function chooseHost(k) {
    if (casting) return; hosting = k; try { localStorage.setItem('pathwaze-hosting', k); } catch {} render(true); const sub = hostDue(k, now()); if (sub === ME.sub) return; if (telling) { if (host.on()) askHudson(); else bot.quiet(); telling = false; } if (gaffe) { gaffe = ''; bot.quiet(); }
    if (ringing) { ringing = ''; bot.quiet(); hangUp(); } if (radio.on() && !stream.on()) quitRadio(); if (stream.on()) { host.skip(); host.hold(true); await cast(sub, true); return void host.hold(false); }
    if (phone.matches) $('panel').classList.remove('big'); const was = sound.on(); await sound.set(true); ears(); await cast(sub, true); if (telling || radio.on() || stream.on()) return; if (!was) sound.set(false).then(ears); setTimeout(() => bot.busy() || telling || radio.on() || stream.on() || bot.hide(), 1500);
  }
  setInterval(() => { const sub = hostDue(hosting, now()); if (sub === ME.sub || casting || telling || bot.busy() || radio.on() && !stream.on() || nyeWas) return; if (!stream.on()) return void cast(sub, false); if (!stream.free() || sound.talking()) return; host.skip(); host.hold(true); cast(sub, true).then(() => host.hold(false)); }, 5000);
  let momHere = true; try { momHere = localStorage.getItem('pathwaze-mom') !== 'off'; } catch {} let mom = momHere && !ME.sub; bot.stays(mom); // whether his mom stays with him
  const withMom = v => { if (ME.sub) return; momHere = mom = v; bot.stays(v); try { localStorage.setItem('pathwaze-mom', v ? 'on' : 'off'); } catch {} if (stream.on()) layout(); render(true); };
  let outfit = 'auto'; try { const k = localStorage.getItem('pathwaze-outfit'); if (OUTFITS.some(x => x[0] === k)) outfit = k; } catch {}
  const wearing = () => outfit === 'auto' ? (far() ? 'florida' : today(now() * 1000)) : outfit, dress = k => { outfit = k; bot.wear(worn = wearing()); try { localStorage.setItem('pathwaze-outfit', k); } catch {} render(true); };
  const season = () => { const k = wearing(), { md } = newYork(now() * 1000); return k === 'santa' && (md === 1224 || md === 1225) ? 'xmas' : k; };
  let worn = wearing(), year = newYork(now() * 1000).y, party = null; bot.wear(worn);
  setInterval(() => { // the calendar moves on, maybe in the middle of a stream
    const k = wearing(), y = newYork(now() * 1000).y; bot.wear(k); if (y > year) party = newYears() ? null : 'season-newyear'; else if (k !== worn && outfit === 'auto' && k !== 'florida' && worn !== 'florida') party ||= 'look'; worn = k; year = y;
    if (party && !stream.on()) party = null; if (party && stream.free() && !bot.busy() && !sound.talking()) { host.tell([[party]]); bot.cheer(); party = null; }
    if (stream.on() && newYears() && !counting() && now() - nyeAt > 1300 && stream.free() && !bot.busy() && !sound.talking()) { nyeAt = now(); const k = nightLine(now() * 1000); host.tell([['nye-hello'], ...(k === 'nye-hello' ? [] : [[k]])].slice(k === 'season-newyear' ? 1 : 0)); }
  }, 5000);
  let nyeAt = now() - 1240, nyeWas = null; // Hudson says how many nights are left, and counts the last ten seconds
  setVoice({
    ready() { sound.tuneIn('nye-soon'); }, // the clips load before he needs them
    async start(practice) { if (!practice && !sound.on() && !stream.on()) return; nyeWas = { sound: sound.on(), shown: bot.shown() }; if (practice && !stream.on()) { if (phone.matches) $('panel').classList.remove('big'); await sound.set(true); ears(); } sound.tuneIn('nye-soon'); host.skip(); host.hold(true); telling = true; bot.show(); },
    say(k) { if (!nyeWas) return; bot.say(k); if (k === 'season-newyear') bot.cheer(); },
    end() { if (!nyeWas) return; const w = nyeWas; nyeWas = null; telling = false; host.hold(false); if (stream.on()) return; if (!w.sound) sound.set(false).then(ears); if (!w.shown) setTimeout(() => bot.busy() || telling || radio.on() || stream.on() || bot.hide(), 1200); }
  });
  const aboard = () => tracked && mode.name === 'train' && visible(tracked, now()) ? tracked : null, riding = () => { const r = aboard(); return r && !r.sys ? r : null; }; // riding: on PATH, where the station announcements are
  const cabOut = () => { const t = now(); return trains.filter(x => x.sys === 'TAXI' && visible(x, t)); };
  const monoOut = () => { const t = now(); return trains.filter(x => x.sys === 'WDW' && !x.empty && visible(x, t)); }, disOut = () => { const t = now(); return trains.filter(x => x.sys === 'DIB' && visible(x, t)); }, skyOut = () => { const t = now(); return trains.filter(x => x.sys === 'SKY' && visible(x, t)); };
  const metroOut = () => { const t = now(); return trains.filter(x => x.sys === 'MN' && visible(x, t)); }, njOut = () => { const t = now(); return trains.filter(x => x.sys === 'NJT' && visible(x, t)); }, subOut = () => { const t = now(); return trains.filter(x => x.sys === 'SUB' && visible(x, t)); }, busOut = () => { const t = now(); return trains.filter(x => x.sys === 'BUS' && visible(x, t)); }, metroSoon = () => { const t = now(); return future.filter(x => x.sys === 'MN' && ST[seqs[x.path][0]].name === 'Grand Central' && !visible(x, t) && x.dep[0] - t > 45 && x.dep[0] - t < SOON).sort((a, b) => a.dep[0] - b.dep[0]); };
  const subAlerts = () => subNotices && subNotices.map(a => ({ ...a, title: plain(a.title), text: plain(a.text) }));
  // reports more than one person has made, for Hudson and the stream: the clips that say it, and the words for it
  const seenToSay = () => { const o = stream.only(); return riders.all().filter(r => r.ok).map(r => [r, spotOf(r)]).filter(([, p]) => p && (o === 'both' ? FLORIDA(p.sys) === far() : p.sys === o)).map(([r, p]) => { const clip = p.stop ? 'near-' + p.stop : 'on-' + p.line; return { id: r.id, kind: r.kind, icon: icon(r.kind), text: `${SEEN[r.kind].name}, ${p.name}`, say: SAID[clip] ? [['rep-' + r.kind], [clip]] : [['rep-' + r.kind, { show: `${p.stop ? 'At' : 'On the'} ${p.name}.` }]] }; }); };
  const stopsOf = s => (s === 'PATH' ? PATHS : ({ SUB: sub, MN: mn, NJT: nj }[s]?.keys || [])).map(k => s === 'PATH' ? [k, ST[k].name, k, ...(k === '33S' ? ['33 St'] : [])] : [k, ST[k].name]); // the places an alert may name
  const host = createHost({ santa: () => { const q = santaAt(now()); return q?.place === herePlace() && q.left > 25 && [...santaHello(now()), [santaLine(1)]]; }, hours: () => hoursWords(now(), SAID), shut: () => parksAt(now()).every(p => !p.open), stops: stopsOf, mom: () => mom, nova: isNova, wrap, radioing: () => radio.waiting(),
    now, live: () => !!live.length, running: () => { const t = now(); return trains.filter(x => !x.sys && visible(x, t)); }, starting: () => { const t = now(); return waiting(t).filter(x => x.dep[0] - t <= SOON); },
    metro: metroOut, mono: monoOut, monoOpen: () => monoHours(now()).main.open, disney: disOut, sky: skyOut, resting: () => !!sky?.resting(serviceDay(now())), trouble, downSays: x => downSays(x, now()), page: () => sys, far: () => far(), metroSoon, subs: subOut, buses: busOut, subAlerts, name: k => ST[k].name, metroLive: mnLive, only: () => stream.only(), alerts: () => notices, metroAlerts: () => mnNotices, seq: tr => seqs[tr.path], ride: aboard, riders: seenToSay, dig: (k, short) => { const t = now(), all = dug(t); if (!all[k] && k) return digWords(k, all, t, SAID, short); const l = Object.keys(all).filter(x => all[x].state === 'open' && all[x].level !== null); if (!k && !l.length) return null; return digWords(k || l[Math.floor(t / 600) % l.length], all, t, SAID, short); }, rideNews: () => (far() && !radio.on() ? rideNews.filter(c => !rideTold.has(c.ride + c.t)) : []), rideTold, season, holiday: () => [1224, 1225, 101].includes(newYork(now() * 1000).md), talking: () => sound.talking(),
    room() { const r = sound.on() && riding(); if (!r) return 99; const t = now(), l = locate(r, t), end = seqs[r.path].length - 1; return l.stopped ? (l.next === end ? 99 : r.dep[l.next] - 6 - t) : r.arr[l.next] - 14 - t; }, // seconds until the next announcement
  }, bot);
  async function askHudson(of) { // of: one of the parks, to hear about its rides
    if (gaffe) { gaffe = ''; bot.quiet(); if (lent) { lent = false; await sound.set(false); } }
    const over = () => { if (!telling) return; telling = false; sound.host = false; if (radio.on()) bot.show(); if (!was && !radio.on()) sound.set(false).then(ears); render(true); }; if (telling) { host.stop(); return askHudson.over(); }
    const was = sound.on(); askHudson.over = over; telling = true; sound.host = true; if (phone.matches) $('panel').classList.remove('big', 'min'); render(true); await sound.set(true); if (telling) host.brief(over, of);
  }
  // the AI radio, with Hudson listening. The MTA also posts trouble on the two lines NJ Transit runs for it
  const NJ_RUNS = /NJ TRANSIT|Port Jervis|Pascack/i, alertsOf = s => ({ PATH: notices, SUB: subAlerts(), MN: mnNotices && mnNotices.filter(a => !NJ_RUNS.test(`${a.title} ${a.text}`)), NJT: njNotices || mnNotices?.filter(a => NJ_RUNS.test(`${a.title} ${a.text}`)) })[s] || null;
  const sure = () => riders.all().filter(r => r.ok).map(r => { const p = spotOf(r); return p && { id: r.id, kind: r.kind, urgent: !!SEEN[r.kind].urgent, sys: p.sys, stop: p.stop, line: p.line, name: p.name, text: `${SEEN[r.kind].name}, ${p.name}` }; }).filter(Boolean); // what more than one rider has seen
  /* Police and fire calls going on now */
  let hot = { k: [], v: [] }; const active = () => { // worked out again only when something has changed
    const seen = sure(), k = [notices, mnNotices, subNotices, njNotices, seen.map(r => r.id).join(), order.length, Math.floor(now() / 30)]; if (k.some((x, i) => x !== hot.k[i])) hot = { k, v: incidents({ alerts: Object.fromEntries(['PATH', 'SUB', 'MN', 'NJT'].filter(s => net3(s)).map(s => [s, alertsOf(s)])), stops: stopsOf, serves: (s, l) => !!serves[s]?.includes(l), riders: seen, t: now() }).filter(x => !x.stop || ST[x.stop]) }; return hot.v; };
  const setCrews = () => { const l = active(), k = l.map(x => x.id + x.stop).join('|'); if (setCrews.k !== k) { setCrews.k = k; scene.crews(l.filter(x => x.stop).map(x => ({ id: x.id, kind: x.kind, sys: x.sys, x: ST[x.stop].x, y: ST[x.stop].y }))); } };
  const actTag = x => `<em class="act-tag ${x.kind}">${ACTIVE[x.kind]}</em>`, actCard = x => `<div class="told hot act-it"><small>${actTag(x)}${NAME[x.sys]}</small><p><b>${esc(x.place || LINES[x.line].name)}</b></p><p>${esc(x.text)}</p>${facts(x.info.filter(([k]) => k !== 'Why' && k !== 'Where'))}<button class="link" data-act="${esc(x.id)}">Go there with ${ME.name}</button></div>`;
  const nowCard = () => { const l = active().filter(x => shows(x.sys)); return l.length ? `<section class="card act-now"><h2>Happening now</h2>${l.slice(0, 5).map(actCard).join('')}<p class="note">From the railroads’ alerts${l.some(x => x.rider) ? ' and from riders' : ''}. The police cars and fire trucks on the map are drawn to mark the spot. In an emergency, call <a href="tel:911">911</a>.</p></section>` : ''; };
  const actHere = k => { const l = active().filter(x => x.stop === k); return l.length ? l.map(x => `<div class="told hot act-it"><small>${actTag(x)}${x.rider ? 'From riders' : 'From the alerts'}</small><p>${esc(x.text)}</p>${facts(x.info.filter(([k]) => k !== 'Why' && k !== 'Where'))}<p class="note">The ${x.kind === 'fire' ? 'fire truck' : 'police car'} on the map is drawn to mark the spot.</p></div>`).join('') : ''; };
  function toActive(id) { // look at one from close by, slowly swaying around it
    const x = active().find(o => o.id === id); if (!x) return null; if (!x.stop) { if (stream.on()) { view0(); land(x.sys); if (x.sys !== 'PATH') { Object.assign(goal, homes[x.sys]); pitch(homes[x.sys].pitch); } scene.highlight(x.line); } else toLine(x.line); return x; }
    if (plat) unstand(); if (scene.underground()) dive(false); setCrews(); toStation(x.stop, true); const p = scene.crewAt(x.id) || ST[x.stop]; Object.assign(goal, { x: p.x, y: p.y, h: 0, dist: 165 * Math.max(1, .8 * map.clientHeight / map.clientWidth) }); pitch(.92); around = { k: x.stop, h: 0, act: true, yaw: goal.yaw, t: performance.now() }; return x;
  }
  /* Go to the monorail that broke down, or to the one taking over. Hudson says what happened */
  const downSays = (x, t) => { const w = x.tow, c = s => s.toLowerCase(); return [[`mbstop-${c(x.own)}`], [`mbwhy-${x.why}`], ...(t >= x.bDep ? [t < x.bEnd ? 'mbsay-pull' : 'mbsay-done'] : [t >= w.ts && t < w.hook && 'mbsay-tractor', t >= x.send && t < x.inDep + 150 && `${t < x.inDep ? 'mbsend' : 'mbin'}-${c(x.spare)}`, t >= (w.late ? x.t2 : w.hook) && (w.late ? 'mbsay-limp' : 'mbsay-hook')]).filter(Boolean).map(k => [k])]; };
  const downTrain = (x, who) => { const t = now(), l = future.filter(o => o.sys === 'WDW' && o.no === (who === 'spare' ? x.spare : x.own) && visible(o, t)); return l[0]?.id; };
  const newsOf = (x, t) => { // what the bar says
    const S = k => ST[k].name.replace('Transportation and Ticket Center', 'Ticket Center'), done = t >= x.bEnd; return { calm: done, tag: done ? 'Shop report' : 'Breaking news', head: !done ? t < x.bArr ? `Monorail ${x.own} has broken down` : `Monorail ${x.own} is being taken to the shop` : t < x.shop.call ? `Monorail ${x.own} is in the shop` : `News about Monorail ${x.own}`,
      facts: [...phase(x, t).split('. ').map(s => s + '.'), `Why: ${WHY[x.why][0]}.`, ...(done ? [] : [`Where: between ${S(x.from)} and ${S(x.to)}, on the ${LINES[x.line].name}.`, `Stopped since ${clock(x.t1)}.`, 'Everybody on board is okay.']), `Monorail ${x.spare} ${t < x.inDep ? 'takes over' : 'has taken over'}.`, ...(!done && !x.tow.late ? ['The work tractor is helping.'] : [])] };
  };
  const bnews = createBreaking($('stage')); let bnSeen = '', bnTill = 0; // on the normal page: when one breaks down, and whenever someone asks for the report
  const report2 = x => [['bn-open'], ['bn-know'], ...downSays(x, now()), ['bn-safe'], ['bn-close']];
  function breakNews() { // Hudson, the anchor
    const x = trouble(); if (!x) return hint('All the monorails are moving again', 4000); if (telling || bot.busy() || stream.on()) return; const id = downTrain(x, 'own'); if (id) toTrain(id); if (phone.matches) $('panel').classList.remove('big'); bnSeen = x.key; bnTill = now() + 14; barUp(); bnews.show(newsOf(x, now()), true); sound.set(true).then(() => sound.sting('news')); setTimeout(() => tellAll(report2(x)), 1300);
  }
  const barUp = () => document.documentElement.style.setProperty('--under', phone.matches && !stream.on() ? Math.max(0, Math.round($('stage').getBoundingClientRect().bottom - $('panel').getBoundingClientRect().top)) + 'px' : '0px'); // over the panel on a phone
  function newsTick(t) { // once a second
    if (stream.on() || !far() || !shows('WDW') || plat || watching || marching || racing || sleighing || asking) return void bnews.hide(); const x = mono && trouble();
    if (x && bnSeen !== x.key) { const early = t - x.t1 < 45; bnSeen = x.key; if (early && !document.hidden) { bnTill = t + 24; barUp(); bnews.show(newsOf(x, t), true); } }
    if (bnews.on) { barUp(); const y = x || story(); if (/^(bn|mb)/.test(bot.log.at(-1) || '') && bot.busy()) bnTill = Math.max(bnTill, t + 7); if (!y || t > bnTill) bnews.hide(); else bnews.show(newsOf(y, t)); }
  }
  const askDown = id => { const t = now(), x = mono?.ask(t, id); if (x) doomed = { x, at: t }; refresh(); return x; };
  function breakIt(id) { // make a monorail break down: the one with this id, or whichever can stop first
    if (!mono) return; const t = now(), tr = id && future.find(x => x.id === id), x0 = story() || (doomed && t < doomed.x.t1 ? doomed.x : null);
    if (x0) return tr && [x0.own, x0.spare].includes(tr.no) ? undefined : hint(`One at a time! Monorail ${x0.own} ${t < x0.t1 ? 'is about to break down' : t < x0.t2 ? 'is broken down now' : t < x0.bEnd ? 'is still on its way to the shop' : t < x0.shop.call ? 'is still being fixed in the shop' : 'is on its way back in service'}`, 5000);
    if (tr?.line === 'WDW_E') return hint('The EPCOT Line doesn’t pass the shop, so its trains can’t be replaced. Tap one on the Express or Resort Line', 7000);
    if (tr?.empty) return; const x = askDown(id); if (!x) return hint('Not right now. Try again in a few minutes', 5000);
    if (id !== x.id && !(tr && tr.no === x.own)) toTrain(x.id); else toTrain(id); hint(`Uh oh! Monorail ${x.own} will break down ${soonDown(x, t)}`, 7000); render(true); airDown();
  }
  function tapTrain(id) { toTrain(id); if (tapDown && !stream.on() && tracked?.sys === 'WDW') breakIt(tracked.id); }
  // what the AI radio has to say about it right now. With the radio off, it only comes on for the calls about a breakdown someone here asked for
  const downNow = () => { const t = now(), x = story() || (doomed && t < doomed.x.t1 ? doomed.x : null); return mono ? [...(x ? downCalls(x, doomed?.x.id === x.id && doomed.at) : []), ...mono.delays(t).filter(h => t >= h.a && t < h.b + 90).flatMap(h => holdCalls(h, LINES[h.line].name))].filter(c => t >= c.from && t < c.to) : []; }, onAir = new Set();
  async function airDown() {
    if (!doomed && !wished || radio.on() || stream.on() || telling || bot.busy() || !far() || !shows('WDW') || document.hidden) return; const c = downNow().find(c => !onAir.has(c.id) && (doomed && c.id.startsWith('down' + doomed.x.id) || wished && c.id.startsWith('hold' + wished.key))); if (!c) return; onAir.add(c.id); sound.tuneIn('sd-call');
    if (phone.matches) $('panel').classList.remove('big'); const was = sound.on(); await sound.set(true); ears(); bot.show(); bot.headset(true); const mine = () => !telling && !radio.on() && !stream.on();
    if (c.n === 'stop') await bot.say('bn-open'); if (!mine()) return; if (await radio.call(c)) for (const k of [...(c.n === 'stop' ? ['bn-know'] : []), ...c.say, ...(c.n === 'stop' ? ['bn-safe'] : [])]) if (!mine() || !(await bot.say(k))) break;
    if (!mine()) return; bot.headset(false); if (!was) sound.set(false).then(ears); setTimeout(() => bot.busy() || !mine() || bot.hide(), 1500);
  }
  // Hudson calls the dispatcher or the shop himself, whenever someone asks. With nothing broken, every other time he asks after the last one that was
  // What a dispatcher knows when Hudson calls: how many are out, and whether that is from live times. n is null for a railroad that isn't loaded
  const factsOf = k => {
    const t = now(), l = !net3(k) ? null : k === 'BUS' && !onBus() ? buses.between(t - 60, t + 60) : trains.filter(x => (x.sys || 'PATH') === k);
    return { n: l && l.filter(x => !x.empty && visible(x, t)).length, live: { PATH: !!live.length, SUB: subLive(), MN: mnLive(), NJT: njLive(), BUS: busLive() }[k] || false, alerts: FLORIDA(k) || k === 'BUS' ? null : !!alertsOf(k), waits: k === 'WDW' && late().length > 0 };
  };
  // the monorail that broke down, if they have one to talk about: every other time also the last one that did. shop: he calls the shop, not the dispatcher
  let calls = 0; const asksOf = shop => {
    if (!mono) return null; const t = now(), x = story(), run = monoOut().length > 0; if (shop) return !x ? null : t < x.bEnd ? {} : { shop: askCall(x, t, run) };
    const o = x || (calls++ % 2 ? mono.troubles(t).filter(o => t > o.shop.over && t < o.shop.over + 7200).at(-1) : null); return o ? askCall(o, t, run) : null;
  };
  // Hudson calls a dispatcher, the shop or everyone, whenever someone asks. Tapping again hangs up
  let borrowed = false, rung = 0; async function callDispatch(k = 'WDW') {
    if (stream.on()) return; if (ringing) { const was = ringing; ringing = ''; bot.quiet(); if (was === k) return hangUp(); } else if (telling || bot.busy() && !radio.on()) return hint('One moment. ' + ME.name + ' is talking', 3000);
    ringing = k; const id = ++rung; render(true); if (phone.matches) $('panel').classList.remove('big'); borrowed ||= !sound.on(); await sound.set(true); ears(); bot.show(); if (!radio.on()) bot.headset(true);
    const desk1 = k === 'TALL' ? (far() && rung % 3 === 0 ? 'SHOP' : deskOf()) : k; if (CHANNELS[k] && !net3(k)) await Promise.race([Promise.resolve(need(k)).catch(() => {}), new Promise(r => setTimeout(r, 9000))]); if (rung !== id || ringing !== k) return;
    await (k === 'TALL' ? radio.posture(desk1) : radio.hail(k)); if (rung !== id || ringing !== k) return; ringing = ''; hangUp();
  }
  function hangUp() { render(true); if (radio.on() || stream.on() || telling) { borrowed = false; return; } bot.headset(false); setTimeout(() => { if (ringing || bot.busy() || telling || radio.on() || stream.on()) return; bot.hide(); if (borrowed) sound.set(false).then(ears); borrowed = false; }, 1200); }
  const deskOf = () => (far() ? sys === 'DIB' ? 'DIB' : 'WDW' : CHANNELS[sys] ? sys : 'PATH'); // whose dispatcher keeps an eye on him here
  // the work tractor: ride along with the train it is for, but look at the tractor
  function toTow() {
    const x = trouble(), id = x && mono.tractor(now()) && downTrain(x, 'own'); if (!id) return hint('The work tractor is in the shop now', 4000); toTrain(id); towView = true; goal.dist = 40 * Math.min(2, Math.max(1, 1.2 * map.clientHeight / map.clientWidth)); pitch(1.16);
    const q = scene.tractor(); if (q) { const a = Math.atan2(q.hy, q.hx), turn = o => near0(Math.atan2(Math.cos(a + o), -Math.sin(a + o)) - view.yaw); goal.yaw = view.yaw + [-1, 1, 2.14, -2.14].map(turn).sort((a, b) => Math.abs(a) - Math.abs(b))[0]; }
  }
  function goDown(who) {
    if (who === 'tow') return toTow(); if (who === 'call') return callDispatch(story() && now() >= story().bEnd + 90 ? 'SHOP' : 'WDW'); if (who === 'own') { const x = story(), id = x && downTrain(x, 'own'); return id && toTrain(id); }
    if (who === 'tap') { tapDown = !tapDown; try { localStorage.setItem('pathwaze-tapdown', tapDown ? 'on' : 'off'); } catch {} return render(true); }
    if (who === 'ask' || who === 'this') return breakIt(who === 'this' ? tracked?.id : null);
    const x = trouble(); if (!x) return; const id = downTrain(x, who); id ? toTrain(id) : who === 'spare' ? hint(`Monorail ${x.spare} is getting ready in the shop`, 5000) : sight('barn'); if (who === 'why') now() < x.bEnd ? breakNews() : tellAll(downSays(x, now()));
  }
  // The AI radio has just reported it: go and see, unless whoever is watching is busy with something else. In the stream view, the stream does it
  function aired(item, hosting) { const x = !stream.on() && mode.name === 'home' && !tracked && active().find(o => o.id === item.id); if (!x || !shows(x.sys)) return []; toActive(x.id); return hosting ? onScene(x).slice(x.rider ? 0 : 1) : []; }
  const radio = createRadio({ stops: stopsOf, down: () => (far() && shows('WDW') ? downNow() : []), parks: () => ({ waits, changes: rideNews }),
    now, page: () => sys, streaming: () => stream.on(), alerts: alertsOf, aired, seq: tr => seqs[tr.path], name: k => ST[k].name, all: () => future.filter(x => !x.empty), trains: s => { const t = now(); return trains.filter(x => (x.sys || 'PATH') === s && !x.empty && !x.fresh && visible(x, t)); },
    riders: sure, facts: factsOf, asks: asksOf, mom: () => mom,
    tuned: s => !!net3(s) && FLORIDA(s) === far() && (stream.on() ? stream.only() === 'both' || stream.only() === s || stream.only() === 'WDW' : s === 'BUS' ? sys === 'BUS' : true), free: () => !telling && !host.pending() && (!stream.on() || stream.radioOk()), pace: () => stream.on() ? 32 + Math.random() * 16 : 8 + Math.random() * 6,
    room() { const r = sound.on() && riding(); if (!r) return 99; const t = now(), l = locate(r, t), end = seqs[r.path].length - 1; return l.stopped ? (l.next === end ? 99 : r.dep[l.next] - 6 - t) : r.arr[l.next] - 14 - t; }, changed: () => render(),
  }, bot, sound);
  let radioWas = false; // the sound was already on
  async function hear(key) { // Hudson says one thing, out loud, and leaves again
    if (telling || bot.busy()) return; const was = sound.on(); await sound.set(true); ears(); bot.show(); await bot.say(key); if (telling || radio.on() || stream.on()) return; if (!was) sound.set(false).then(ears); setTimeout(() => bot.busy() || telling || radio.on() || stream.on() || bot.hide(), 1500);
  }
  async function toggleRadio() { if (radio.on()) return quitRadio(); if (telling) askHudson(); radioWas = sound.on(); if (phone.matches) $('panel').classList.remove('big', 'min'); await sound.set(true); ears(); radio.start(); render(true); }
  function quitRadio() { if (!radio.on()) return; radio.stop(); if (!stream.on()) { bot.hide(); if (!radioWas) sound.set(false).then(ears); } render(true); }
  const view0 = () => { land('PATH'); go('home'); const w = map.clientWidth / map.clientHeight; Object.assign(goal, homes.PATH, { dist: Math.min(21000, Math.max(7600, 7300 / (.66 * w))) }); pitch(w < 1 ? .55 : .8); if (w < 1) { goal.yaw = 0; goal.y += goal.dist * .028; } else goal.dist *= 1.22; };
  const stream = createStream({
    daily, host, bot, radio, stops: stopsOf, riders: seenToSay, alerts: () => notices, metroAlerts: () => mnNotices, nextOutfit() { const k = OUTFITS[(OUTFITS.findIndex(x => x[0] === wearing()) + 1) % OUTFITS.length][0]; dress(k === today(now() * 1000) ? 'auto' : k); },
    lineName: k => LINES[k].name, tint(c) { document.querySelector('meta[name=theme-color]').content = c || (newYears() ? '#0d0a14' : '#0b1145'); },
    where(id) { const x = shown.find(o => o.id === id); if (!x) return; const q = scene.on(x); return scene.project(q.x, q.h, q.z); },
    spot(s, line) { view0(); land(s); if (s !== 'PATH') { Object.assign(goal, homes[s]); pitch(homes[s].pitch); } scene.highlight(line); }, // look at one line
    face: FACE, momFace: MOM, busy: () => bot.busy(), botBox: () => bot.box(), esc, clock, now, sound, logo: $('brand').querySelector('svg').outerHTML, tracked: () => (tracked?.sys === 'BUS' && !onBus() || tracked?.sys === 'TAXI' && !onCab() ? null : tracked), following: () => mode.name === 'train', live: () => !!live.length, layout: () => layout(),
    running: () => { const t = now(); return trains.filter(x => !x.sys && visible(x, t)); }, starting: () => { const t = now(); return waiting(t).filter(x => x.dep[0] - t <= SOON); },
    // follow: the picture is dark for a moment, so the train can go straight to its place
    seq: tr => seqs[tr.path], name: k => ST[k].name, dest, sign: tr => { const h = tr.head.replace(/-Ex\w*( F\w*)?$/, ''); return h.length > 30 ? h.replace(/ via .*$/i, '') : h; }, style, follow(id) { if (!id) return void untrack(); for (const k of pos.keys()) if (k.startsWith(id)) pos.delete(k); toTrain(id); }, settle: () => (snap = 3),
    overview(s) { view0(); land(s); if (s && s !== 'PATH') { Object.assign(goal, homes[s]); pitch(homes[s].pitch); } }, out: { MN: metroOut, SUB: subOut, NJT: njOut, BUS: busOut, WDW: monoOut, DIB: disOut, SKY: skyOut, TAXI: cabOut }, loadCabs: () => need('TAXI'), far: () => far(), loadMonorail: () => need('DIB'), loadBuses: () => need('BUS'), streets: x => { const s = ST[seqs[x.path][locate(x, now()).next]]; return scene.built(s.x, s.y) > 11; }, freshWaits, waits: () => waits, dug: () => dug(now()), dig: (k, short) => digWords(k, dug(now()), now(), SAID, short), rideNow: () => rideCur, rideFacts: (x, t) => rideFacts(x, t, clock), rideAbout, rideWords: x => rideWords(x, now(), SAID), rideNews: () => rideNews, rideTold, placeOf: rideAt, newsOf, sight, ready: s => !!net3(s), monorailHours: () => { const h = +new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: 'America/New_York' }).format(now() * 1000); return h >= 9 && h < 22; }, subAlerts, timing: tr => timing(tr).replace(/^, /, ''),
    bloop: nextBloop, bloopName: id => BLOOPERS[id].name, takes: () => take,
    rides: { open: () => rideOn.open(), go: k => rideOn.go(k), stop: () => endRide(true), now: () => rideOn.now() },
    race: { go: () => toRace('', 25), stop: () => endRace(true), at: () => racing && { two: racing.two.map(x => x[0]), T: now() - racing.t0, over: now() - racing.t0 > RACE + AFTER, won: now() - racing.t0 > RACE && racing.two[racing.p.win][0] }, hello: () => raceHello(), may: () => !!mono && raceDay(now()) && !trouble(), day: () => raceDay(now()) },
    parade: { at: () => marching && { name: marching.p.name, floats: floatsOf(marching.p), own: !!marching.p.own, kind: marching.p.kind, T: now() - marching.p.t0, left: marching.p.t0 + marching.p.secs - now(), n: marching.said.size }, real: () => passing(now()), go: toParade, stop: () => endParade(true), pick: dark => { const x = xmasNow(now()); return dark ? parTurn++ % 2 && x ? 'xmas' : 'night' : x ? 'xmas' : 'day'; } },
    late: () => late(), delaySays, downNow: () => downNow(), askHold, mayHold: () => !!mono && mono.mayHold(now()), slow: h => SLOW[h.why], lateMin: h => lateMin(h, now()), nova: isNova, wrapName: no => WRAPS[wrap(no)], mom: () => mom, withMom, pals: called => (ME.sub ? { kind: 'phone', list: fromAfar(now(), called) } : banter()), card: () => postcard(now()), away: () => placeName(now()), swapHost: () => chooseHost(ME.sub ? 'hudson' : 'brooks'), folks: { may: () => !!mono && openParks(now()).length > 0, go: toFolks, words: guests, stop: () => quitFolks(true), name: k => ASK[k].name }, dawn: { words: () => dawnWords(now()), at: () => ({ ...mono.dawn(now()), when: dawnWhen(mono.dawn(now())) }), homing: () => mono?.homing(now()) || [], leaving: () => mono?.leaving(now()) || [], train: no => { const t = now(); return trains.find(x => x.sys === 'WDW' && x.no === no && x.empty && visible(x, t))?.id; } },
    santa: { at: () => santaAt(now()), day: () => santaDay(now()), go: toSanta, stop: () => endSanta(true), on: () => sleighing, hello: () => santaHello(now()), line: i => santaLine(i), city: k => CITY[k] },
    cops: { list: () => (cops && now() - cops.seen < CALLSOLD ? recent(cops, now()) : []), open: () => (cops ? openNow(cops, now()) : []), words: () => callWords(cops, now()), one: oneCall, kind: callKind, area: c => upper(areaOf(c).name), go: c => toArea(c, true) }, waitsLive: () => waitsLive(), hours: () => hoursWords(now(), SAID), parks: () => parksAt(now()), fw: { real: showing, soon: t => tonight(t).some(s => s.t0 > t && s.t0 - t < 300), start: toShow, stop: () => endShow(true), at: () => watching && fwNow(now(), watching), dark: t => { const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/New_York', hour: 'numeric', month: 'numeric' }).formatToParts(t * 1000).reduce((a, p) => (p.type === 'hour' ? [+p.value % 24, a[1]] : p.type === 'month' ? [a[0], +p.value] : a), [0, 1]); return h >= (m > 3 && m < 10 ? 20 : 18) || h < 1; } }, trouble, downTrain, downSays, toTow, askDown, mayDown: () => !!mono?.may(now()), counting, story, downCall: (x, n) => downCalls(x).find(c => c.n === n), phase, downInfo: x => [['Why', WHY[x.why][0]], ...(now() < x.bEnd ? [['Where', `Between ${ST[x.from].name.replace('Transportation and Ticket Center', 'Ticket Center')} and ${ST[x.to].name}`]] : []), ['Replacement', `Monorail ${x.spare}`], ...(now() < x.bEnd ? [['Help', 'The work tractor']] : now() >= x.shop.call && x.shop.ret ? [['Going to rest', `Monorail ${x.shop.ret.rest}`]] : [])], active, arrive: id => { goal.yaw = view.yaw; return toActive(id); }, visit: toStation, stations: () => PATHS.filter(scene.models.ready), sunk: k => !scene.models.open(k), under: () => !!scene.underground(), dive, stand, comes() { if (!plat) return null; const t = now(), [a, b] = [plat.d, plat.d === 'NY' ? 'NJ' : 'NY'].map(d => dueAt(plat.k, d, true)[0]); return { d: plat.d, id: a?.[0].id, ends: a?.[2], secs: a ? a[1] - t : 1e6, across: b ? b[1] - t : 1e6 }; }, // the next train at this platform, and the one across the tracks
    soonest, about: k => SAID['at-' + k][0],
    due: k => { const t = now(), l = []; for (const x of future) { const i = x.sys ? -1 : seqs[x.path].indexOf(k); if (i >= 0 && i < x.arr.length - 1 && (i ? x.arr[i] : x.dep[0]) > t) l.push([x, i ? x.arr[i] : x.dep[0]]); } return l.sort((a, b) => a[1] - b[1]).slice(0, 3); },
    swapTheme: () => $('theme').querySelector('[aria-pressed=false]').click(), nextLook: () => tracked?.sys === 'MN' ? wearMetro(mnLook === 'LOCO' ? 'REAL' : 'LOCO') : wear(TYPES[(TYPES.findIndex(x => x[0] === look) + 1) % TYPES.length][0]),
    left() { ears(); streaming = false; if (tracked && !done(tracked)) { land(tracked.sys); go('train'); } else { go('home'); frameUp(); } },
  });
  function sight(k) { // look at one of the resort's landmarks, slowly going round it
    const S = SIGHTS[k], tall = map.clientHeight > map.clientWidth; if (sys !== 'DIB' && sys !== 'SKY' || stream.on()) land('WDW'); go('home'); lock = false; parkOf = S.park;
    around = null; if (stream.on()) Object.assign(goal, { x: PLACE.x + S.x, y: PLACE.y + S.y }); else fly(PLACE.x + S.x, PLACE.y + S.y, S.dist); Object.assign(goal, { h: S.h, dist: S.dist * (tall ? 1.45 : 1.12), yaw: view.yaw + Math.atan2(Math.sin(S.yaw - view.yaw), Math.cos(S.yaw - view.yaw)) }); pitch(S.pitch); around = { sight: k, h: S.h, yaw: goal.yaw, t: performance.now() }; if (!stream.on()) render(true);
  }
  async function toSight(k) { // two of the parks come with the buses' part of the map
    if (SIGHTS[k].bus && disState !== 'ready') { hint(SIGHTS[k].park === 'R' ? 'Loading that hotel…' : 'Loading that park…', 20000); await loadDisney(); hint(''); if (disState !== 'ready') return void hint('That part of the map could not load. Try again', 3500); if (!far()) return; } sight(k);
  }
  function goActive(id) { const x = toActive(id); if (x) tellAll(onScene(x)); }
  async function tellAll(list, staying) { // staying: he doesn't leave when he is done
     if (gaffe) { gaffe = ''; bot.quiet(); render(true); } if (radio.on() || telling || stream.on() || bot.busy()) return; if (phone.matches) $('panel').classList.remove('big'); const was = sound.on(); await sound.set(true); ears(); bot.show(); if (mom) list = duet(list, { gap: 60, secs: k => SAID[k][1] }); for (const [k, n, b] of list) if (!(await bot.say(k, n, b))) break; if (telling || radio.on() || stream.on() || staying) return; if (!was) sound.set(false).then(ears); setTimeout(() => bot.busy() || telling || radio.on() || stream.on() || marching || asking || bot.hide(), 1500); }
  const goStream = o => { if (telling) askHudson(); picking = false; hint(''); stream.start(o); ears(); };
  $('air-go').onclick = () => goStream();

  /* ---------- map controls ---------- */
  const zoom = f => { goal.dist = Math.min(420000, Math.max(55, goal.dist * f)); };
  const pitch = p => { goal.pitch = Math.min(1.38, Math.max(0, p)); $('tilt').setAttribute('aria-pressed', goal.pitch > .1); };
  $('in').onclick = () => zoom(.6); $('out').onclick = () => zoom(1.65);
  $('north').onclick = () => { view.yaw = Math.atan2(Math.sin(view.yaw), Math.cos(view.yaw)); goal.yaw = 0; };
  $('tilt').onclick = () => pitch(goal.pitch > .1 ? 0 : 1);
  $('under').onclick = () => { const on = !scene.underground(); dive(on); if (!around && on && goal.pitch < 1.1) pitch(1.16); };
  let SX = 0, SY = 0; const XY = e => [e.clientX - SX, e.clientY - SY]; // window to map coordinates
  const map = $('map'), P = new Map(); let moved = 0, two = null, spin = false;
  const unlock = () => { if (racing) return; around = null; endSanta(true); if (lock) { lock = false; render(); } };
  const clampXY = () => { if (far()) return; goal.x = Math.min(105000, Math.max(-125000, goal.x)); goal.y = Math.min(118000, Math.max(-160000, goal.y)); };
  const pan = (ax, ay, bx, by) => { if (racing) return; const a = scene.pick(ax, ay), A = a && { ...a }, b = scene.pick(bx, by); if (!A || !b) return; const dx = A.x - b.x, dy = A.y - b.y; if (Math.hypot(dx, dy) > view.dist) return; goal.x = view.x += dx; goal.y = view.y += dy; clampXY(); scene.nudge(); };
  let pressed = null; // a label under the finger: opens on a tap, but never blocks a drag or pinch
  const down = e => { if (e.target !== map) { e.preventDefault(); } if (!P.size) pressed = e.target.closest('#labels button'); try { map.setPointerCapture(e.pointerId); } catch {} P.set(e.pointerId, XY(e)); if (P.size === 1) { moved = 0; spin = e.button === 2 || e.ctrlKey || e.shiftKey; } else moved = 99; two = null; map.classList.add('drag'); };
  map.addEventListener('pointerdown', down); $('labels').addEventListener('pointerdown', down);
  let pinch0 = null; for (const g of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(g, e => { // Safari: keeps the page itself from zooming, and on a Mac this is how it tells of two fingers on the trackpad
    e.preventDefault(); if (g === 'gestureend' || P.size || !(map.contains(e.target) || $('labels').contains(e.target))) return void (pinch0 = null); if (g === 'gesturestart' || !pinch0) return void (pinch0 = { s: e.scale || 1, r: e.rotation || 0, turn: 0 });
    const f = pinch0.s / (e.scale || 1), d = (e.rotation || 0) - pinch0.r; pinch0.s = e.scale || 1; pinch0.r = e.rotation || 0; pinch0.turn += d; if (plat) return void scene.stroll((f - 1) * 40); zoomAt(f, e); if (Math.abs(pinch0.turn) > 10) { around = null; goal.yaw += d * Math.PI / 180; }
  });
  map.addEventListener('pointermove', e => {
    const o = P.get(e.pointerId); if (!o) return; if (e.pointerType === 'mouse' && !e.buttons) return lift(e); /* let go outside the window */ const n = XY(e); moved += Math.hypot(n[0] - o[0], n[1] - o[1]);
    if (plat) { const q = [...P.values()], pinch = p => Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]); if (P.size === 1) scene.look((o[0] - n[0]) * .0034, (n[1] - o[1]) * .0034); else { const a = pinch(q); P.set(e.pointerId, n); scene.stroll((a - pinch([...P.values()])) * -.12); } P.set(e.pointerId, n); return; }
    if (P.size === 1) { if (moved > 6) { if (spin) { around = null; goal.yaw -= (n[0] - o[0]) * .006; pitch(goal.pitch - (n[1] - o[1]) * .005); } else { unlock(); pan(...o, ...n); } P.set(e.pointerId, n); } return; }
    P.set(e.pointerId, n); const [a, b] = [...P.values()], q = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), r: Math.atan2(b[1] - a[1], b[0] - a[0]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 };
    if (two) {
      const tw = Math.atan2(Math.sin(q.r - two.r), Math.cos(q.r - two.r)), dz = Math.abs(Math.log(q.d / two.d)), dy = q.y - two.y;
      two.turn = (two.turn || 0) + tw; two.z = (two.z || 0) + dz; two.v = (two.v || 0) + dy; q.turn = two.turn; q.z = two.z; q.v = two.v;
      zoom(two.d / q.d); if (Math.abs(q.turn) > .12) goal.yaw += tw;
      if (Math.abs(q.v) > 24 && q.z < .12 && Math.abs(q.turn) < .12) pitch(goal.pitch - dy * .006); else if (q.z > .05 || Math.abs(q.x - two.x) > 1) { unlock(); pan(two.x, two.y, q.x, q.y); }
    } two = q;
  });
  const lift = e => { if (!P.delete(e.pointerId)) return; two = null; if (!P.size) map.classList.remove('drag'); if (e.type === 'pointerup' && moved < 7 && !P.size) tap(...XY(e)); };
  map.addEventListener('pointerup', lift); map.addEventListener('pointercancel', lift); for (const el of [map, $('labels')]) el.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('blur', () => { P.clear(); two = null; map.classList.remove('drag'); }); // switched to another program in the middle of a drag
  const zoomAt = (f, e) => { const p = scene.pick(...XY(e)), d = goal.dist; zoom(f); if (p && !lock) { const k = 1 - goal.dist / d; goal.x += (p.x - goal.x) * k; goal.y += (p.y - goal.y) * k; clampXY(); } }; // toward the pointer
  const wheel = e => {
    e.preventDefault(); if (plat) return scene.stroll(Math.max(-60, Math.min(60, e.deltaMode ? e.deltaY * 16 : e.deltaY)) * .06);
    zoomAt(Math.exp(Math.max(-60, Math.min(60, e.deltaMode ? e.deltaY * 16 : e.deltaY)) * (e.ctrlKey ? .01 : .0035)), e);
  };
  for (const el of [map, $('labels')]) el.addEventListener('wheel', wheel, { passive: false }); // over a label too
  map.addEventListener('keydown', e => {
    if (plat) { const f = { ArrowLeft: () => scene.look(-.12, 0), ArrowRight: () => scene.look(.12, 0), ArrowUp: () => scene.stroll(-4), ArrowDown: () => scene.stroll(4) }[e.key]; if (f) { e.preventDefault(); f(); } return; }
    const s = goal.dist * .08, c = Math.cos(goal.yaw), n = Math.sin(goal.yaw), mv = (x, y) => { unlock(); goal.x += (x * c - y * n) * s; goal.y += (x * n + y * c) * s; clampXY(); };
    const f = { ArrowLeft: () => mv(-1, 0), ArrowRight: () => mv(1, 0), ArrowUp: () => mv(0, 1), ArrowDown: () => mv(0, -1), '+': () => zoom(.8), '=': () => zoom(.8), '-': () => zoom(1.25), q: () => (goal.yaw += .2), e: () => (goal.yaw -= .2) }[e.key]; if (f) { e.preventDefault(); f(); }
  });
  function trainAt(x, y, reach) { // the nearest train, measured along its whole length
    let hit = null;
    for (const tr of shown) {
      const m = scene.on(tr), c = scene.project(m.x, m.h, m.z); if (view.dist > 1500 && Math.hypot(c.x - x, c.y - y) > 500) continue;
      let a = null;
      for (let i = 0; i <= 8; i++) {
        const q = scene.on(tr, tr.s + (i / 8 - .5) * .95 * (tr.len || 240)), b = scene.project(q.x, q.h, q.z);
        if (a && (a.on || b.on)) {
          const dx = b.x - a.x, dy = b.y - a.y, f = Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(a.x + dx * f - x, a.y + dy * f - y);
          if (d < (hit ? hit.d : reach)) hit = { d, id: tr.id };
        }
        a = b;
      }
    }
    return hit;
  }
  map.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !P.size) map.style.cursor = !plat && (trainAt(...XY(e), 24) || far() && scene.rideAt(...XY(e), 22)) ? 'pointer' : ''; });
  function tap(x, y) {
    if (plat && !picking) return; if (pressed && !picking) return pressed.isConnected && pressed.act();
    if (picking) { const p = scene.pick(x, y); if (p) { picking = false; here({ ...p }); } return; }
    const tr = trainAt(x, y, phone.matches ? 34 : 24); let best = tr ? [tr.d, () => { tapTrain(tr.id); stream.picked(); }] : [30, null];
    for (const k of order) { if (!shows(ST[k].sys) || ST[k].sys === 'BUS' && view.dist > 5000) continue; const s = scene.station(k), d = Math.hypot(s.x - x, s.y - y) + 8; if (d < best[0]) best = [d, () => toStation(k)]; }
    if (far() && !stream.on()) { const r = scene.rideAt(x, y, phone.matches ? 30 : 22); if (r && r.d < best[0] && r.k !== rideOn.k()) best = [r.d, () => toRun(r.k, r.i)]; }
    best[1]?.();
  }

  /* ---------- labels ---------- */
  const labels = $('labels'), tags = {};
  const places = [['Newark', -9300, 1500], ['Kearny', -6200, 2700], ['Jersey City', 300, -1900], ['Hoboken', 2350, 1500], ['Lower Manhattan', 5300, -1500], ['Greenwich Village', 5900, 100], ['Chelsea', 4700, 2100], ['Hudson River', 3450, -350, 'river'], ['Hackensack River', -2700, 600, 'river'], ['Harlem', 9300, 9600], ['The Bronx', 15500, 13500], ['New Jersey', -7000, 24000, 'far'], ['Connecticut', 66000, 84000, 'far'], ['Brooklyn', 9800, -8200], ['Queens', 20500, 1000], ['Staten Island', -7500, -16500], ['Long Island', 62000, 14000, 'far'], ['Long Island Sound', 76000, 38000, 'river far'], ['Hudson Valley', -4000, 82000, 'far'], ['Seven Seas Lagoon', PLACE.x - 80, PLACE.y + 480, 'river'], ['Bay Lake', PLACE.x + 1450, PLACE.y + 1300, 'river'], ['World Showcase Lagoon', PLACE.x + 3150, PLACE.y - 4000, 'river']].map(([t, x, y, c]) => { const el = document.createElement('i'); el.textContent = t; if (c) el.className = c; labels.append(el); return { el, x, y, far: /far/.test(c) }; });
  const tag = k => { const b = document.createElement('button'); b.innerHTML = `${ST[k].name}${dots(k)}`; if (TINTS[k]) { b.className = 'own'; b.style.setProperty('--own', TINTS[k]); } b.act = () => toStation(k); b.onclick = e => e.detail || b.act(); labels.append(b); tags[k] = b; };
  for (const k of order) tag(k);
  const signs = {}, sign = k => { const b = signs[k] = document.createElement('button'); b.className = 'lm'; b.textContent = SIGHTS[k].name; b.act = () => toSight(k); b.onclick = e => e.detail || b.act(); labels.append(b); return b; };
  const pills = new Map(); // one floating pill per train: where it is, or how far to its next stop
  function pill(id) { let el = pills.get(id); if (!el) { el = document.createElement('button'); el.className = 'pill'; el.act = () => tapTrain(id); el.onclick = e => e.detail || el.act(); labels.append(el); pills.set(id, el); } return el; }
  const BIG = ['WTC', '33S', 'HOB', 'JSQ', 'NWK', 'EXP', 'NEW', 'GRV', 'CHR', '14S', 'HAR', '23S', '09S'];
  let busRank = [], rank = BIG, wideRank = BIG; // which names win, close up and when the whole region is in view
  const HUBS = ['Grand Central', 'Poughkeepsie', 'New Haven', 'Stamford', 'White Plains', 'Croton-Harmon', 'Southeast', 'Bridgeport', 'Wassaic', 'Danbury', 'Beacon', 'New Canaan', 'Harlem–125th Street'];
  const AFAR = ['Coney Island-Stillwell Av', 'Flushing-Main St', 'Far Rockaway-Mott Av', 'Van Cortlandt Park-242 St', 'Pelham Bay Park', 'Jamaica Center-Parsons/Archer', 'Atlantic Av-Barclays Ctr', 'Times Sq-42 St', 'St George', 'Tottenville', 'Wakefield-241 St', 'Broadway Junction', 'Bay Ridge-95 St', 'Canarsie-Rockaway Pkwy', 'Inwood-207 St', 'Fulton St', 'Court Sq', 'Jamaica-179 St', 'Norwood-205 St', 'Astoria-Ditmars Blvd', 'Rockaway Park-Beach 116 St'];
  const JERSEY = ['New York Penn Station', 'Newark Penn Station', 'Trenton', 'Philadelphia 30th Street', 'Atlantic City', 'Long Branch', 'Bay Head', 'Dover', 'Hackettstown', 'High Bridge', 'Gladstone', 'Suffern', 'Port Jervis', 'Spring Valley', 'Secaucus Junction', 'Hoboken', 'New Brunswick', 'Princeton Junction', 'Summit', 'Morristown', 'Montclair State University', 'Paterson', 'Red Bank', 'Camden', 'Hammonton', 'Somerville', 'Metropark'];
  let farRank = [];
  function ranking() { // the railroad being looked at comes first
    if (far()) { const M = mono?.keys || [], D = dis?.keys || [], Y = sky?.keys || [], known = new Set([...M, ...D].map(k => ST[k].name)); farRank = stream.on() ? [...M, ...D.filter(k => !M.some(m => ST[m].name === ST[k].name)), ...Y.filter(k => !known.has(ST[k].name))] : sys === 'DIB' ? D : sys === 'SKY' ? Y : M; return; }
    const by = R => R ? [...R.keys].sort((p, q) => ST[q].n - ST[p].n) : [], M = by(mn), S = by(sub), J = by(nj), pick = (list, names) => names.map(n => list.find(k => ST[k].name === n)).filter(Boolean), hub = pick(M, HUBS), afar = pick(S, AFAR), rest = (l, not) => l.filter(k => !not.includes(k)), gct = hub.slice(0, 1), jer = pick(J, JERSEY), J2 = [...jer, ...rest(J, jer)];
    if (seenNow() === 'BUS') { rank = wideRank = busRank; return; } if (seenNow() === 'TAXI') { rank = wideRank = cabRank; return; }
    rank = sys === 'NJT' ? [...J2, ...BIG, ...M, ...S] : [...(sys === 'SUB' ? [...S.slice(0, 30), ...BIG, ...M, ...S.slice(30)] : sys === 'MN' ? [...M, ...BIG, ...S] : [...BIG, ...gct, ...S.slice(0, 60), ...rest(M, gct), ...S.slice(60)]), ...J2];
    wideRank = sys === 'NJT' ? [...jer, ...hub.slice(0, 6), ...rest(J, jer), ...rest(M, hub), ...BIG] : [...(sys === 'SUB' ? [...afar, ...hub, 'NWK', ...rest(S, afar).slice(0, 80), ...rest(M, hub), ...rest(BIG, ['NWK'])] : [...hub, 'NWK', ...afar, ...rest(M, hub), ...rest(BIG, ['NWK'])]), ...J2];
    if (seenNow() === 'NY') { const top = busRank.slice(0, 80), named = new Set(top.map(k => ST[k].name)); rank = [...top, ...rank.filter(k => !named.has(ST[k].name))]; } // beside a bus, its own stops come first
    [rank, wideRank] = [rank, wideRank].map(l => l.filter(k => shows(ST[k].sys)));
  }
  const size = new Map(), dim = el => { let s = size.get(el); if (!s) { s = [el.offsetWidth, el.offsetHeight]; if (s[0]) size.set(el, s); } return s; };
  document.fonts?.ready.then(() => size.clear());
  let lastNames = null, solid = []; // panel and buttons: labels keep clear of them
  // a pin for each place with reports. A stream shows only what more than one person has seen.
  const pins = new Map(); let pinned = [];
  function setPins() {
    const by = new Map(); for (const r of riders.all()) { if (stream.on() && (!r.ok || stream.playing())) continue; const p = spotOf(r); if (!p || !(p.stop || p.train) || !shows(p.sys)) continue; const k = p.stop || p.train; by.has(k) ? by.get(k).l.push(r) : by.set(k, { k, p, l: [r] }); }
    pinned = [...by.values()]; for (const [k, el] of pins) if (!by.has(k)) { size.delete(el); el.remove(); pins.delete(k); }
    for (const { k, p, l } of pinned) {
      let el = pins.get(k); if (!el) { el = document.createElement('button'); el.act = () => el.stop ? toStation(el.stop) : toTrain(el.train); el.onclick = e => e.detail || el.act(); el.style.visibility = 'hidden'; labels.append(el); pins.set(k, el); } el.stop = p.stop; el.train = p.train;
      const top = l.find(r => SEEN[r.kind].urgent) || l[0], h = icon(top.kind) + (l.length > 1 ? `<b>${l.length}</b>` : ''), c = `pin${SEEN[top.kind].urgent ? ' hot' : ''}`; if (el._t !== h + c) { el._t = h + c; el.innerHTML = h; el.className = c; size.delete(el); el.setAttribute('aria-label', `${SEEN[top.kind].name}, ${p.name}`); el.title = `${SEEN[top.kind].name}, ${p.name}`; }
    }
  }
  const flags = new Map(); // “Police active” and “Fire active”, over the stations the alerts name
  function setFlags() {
    const l = active().filter(x => x.stop && shows(x.sys) && !stream.playing()), at = new Set(l.map(x => x.id)); for (const [id, el] of flags) if (!at.has(id)) { size.delete(el); el.remove(); flags.delete(id); }
    for (const x of l) if (!flags.has(x.id)) { const el = document.createElement('button'); el.className = `flag ${x.kind}`; el.innerHTML = `<i></i>${ACTIVE[x.kind]}`; el.setAttribute('aria-label', `${ACTIVE[x.kind]}, ${x.place}`); el.title = `${ACTIVE[x.kind]}, ${x.place}`; el.act = () => { if (stream.on()) return; toActive(x.id); }; el.onclick = e => e.detail || el.act(); el.style.visibility = 'hidden'; el.stop = x.stop; labels.append(el); flags.set(x.id, el); }
  }
  let lateTag = null, downTag = null, towTag = null; // “Broken down”, over the monorail that is, and the work tractor's own
  function setDown() {
    const out = far() && shows('WDW') && mono?.tractor(now()); if (!out === !!towTag) { if (out) { const el = towTag = document.createElement('button'); el.className = 'flag tow'; el.innerHTML = '<i></i>Work tractor'; el.setAttribute('aria-label', 'See the work tractor'); el.title = 'Work tractor'; el.act = () => { if (!stream.on()) toTow(); }; el.onclick = e => e.detail || el.act(); el.style.visibility = 'hidden'; labels.append(el); } else { size.delete(towTag); towTag.remove(); towTag = null; } }
    { const y = far() && shows('WDW') && story(), t = now(); if (y && t > y.shop.call && setDown.s !== y.key) { setDown.s = y.key; if (t < y.shop.call + 20 && !stream.on() && !radio.on() && doomed?.x.id !== y.id) hint(`Shop dispatch: Monorail ${y.own} is ${outcome(y)}`, 8000); } }
    { const h = far() && shows('WDW') && late()[0]; if (!h) { if (lateTag) { size.delete(lateTag); lateTag.remove(); lateTag = null; } } else { if (!lateTag) { const el = lateTag = document.createElement('button'); el.className = 'flag late'; el.innerHTML = '<i></i>Delayed'; el.setAttribute('aria-label', 'Delayed monorail'); el.title = 'Delayed'; el.act = () => { if (!stream.on() && el.train) toTrain(el.train); }; el.onclick = e => e.detail || el.act(); el.style.visibility = 'hidden'; labels.append(el); } lateTag.train = h.id; if (setDown.h !== h.key) { setDown.h = h.key; if (now() - h.a < 20 && !stream.on() && !h.asked) hint(`${LINES[h.line].name}: Monorail ${h.no} is delayed`, 6000); } } }
    const x = far() && shows('WDW') && trouble(), id = x && now() < x.t2 ? x.id : null; if (x && setDown.k !== x.key) { setDown.k = x.key; if (now() - x.t1 < 20 && !stream.on() && !x.asked) hint(`Monorail ${x.own} just broke down`, 7000); } if (!id) { if (downTag) { size.delete(downTag); downTag.remove(); downTag = null; } return; }
    if (!downTag) { const el = downTag = document.createElement('button'); el.className = 'flag broke'; el.innerHTML = '<i></i>Broken down'; el.setAttribute('aria-label', 'Broken down monorail'); el.title = 'Broken down'; el.act = () => { if (!stream.on() && el.train) toTrain(el.train); }; el.onclick = e => e.detail || el.act(); el.style.visibility = 'hidden'; labels.append(el); } downTag.train = id;
  }
  function drawLabels(f) {
    const boxes = [...solid], W = map.clientWidth, H = map.clientHeight, put = (el, must, ...spots) => { // take the first spot that is clear
      const [w, h] = dim(el), free = ([x, y]) => x > 2 && x + w < W - 2 && y > 2 && y + h < H - 2 && !boxes.some(b => x < b[2] + 3 && x + w > b[0] - 3 && y < b[3] + 2 && y + h > b[1] - 2);
      let at = spots.find(free); if (!at && must) { // it has to show: keep it on screen, and below the buttons
        at = [Math.max(4, Math.min(W - w - 4, spots[0][0])), spots[0][1]]; for (const b of solid) if (at[0] < b[2] && at[0] + w > b[0] && at[1] < b[3] && at[1] + h > b[1]) at[1] = b[3] + 6;
      } el.style.visibility = at ? 'visible' : 'hidden';
      if (at) { boxes.push([at[0], at[1], at[0] + w, at[1] + h]); el.style.transform = `translate(${at[0].toFixed(1)}px,${at[1].toFixed(1)}px)`; }
    };
    const hide = el => (el.style.visibility = 'hidden');
    const live = new Set(shown.map(x => x.id)); for (const [id, el] of pills) if (!live.has(id)) { size.delete(el); el.remove(); pills.delete(id); }
    const mine = f && shown.find(x => x.id === f.id), placePill = x => {
      const on = x === mine; if (x.sys === 'SKY' && !on) return; const q = scene.on(x), s = scene.project(q.x, q.h, q.z); if (!s.on || (!on && view.dist > (x.cab ? 420 : x.sub ? 4200 : x.num && sys === 'NJT' ? 1e6 : 7000))) { if (pills.has(x.id)) hide(pills.get(x.id)); return; } const el = pill(x.id);
      const p = scene.paths[x.path], d = p.at[x.next] - x.s - (x.next === p.at.length - 1 ? Math.min(170, (x.len || 0) / 2) : 0), name = ST[seqs[x.path][x.next]].name, mini = !on && view.dist > 7000, t = mini ? x.num : (on ? 'Tracking: ' : '') + (x.num ? `${x.num} · ` : '') + (x.sys === 'WDW' || x.sys === 'SKY' ? `${x.no} · ` : '') + (x.sub ? `${LINES[x.line].badge} · ` : '') + (d < 60 ? 'At ' + name : `${name}<small> · ${(d / 1609.34).toFixed(1)} mi</small>`);
      if (el._t !== t) { el._t = t; el.innerHTML = t; el.style.setProperty('--c1', LINES[x.line].colors[0]); el.style.setProperty('--on', LINES[x.line].on || '#0a0d1f'); size.delete(el); } if (el.classList.contains('mini') !== mini) { el.classList.toggle('mini', mini); size.delete(el); } el.classList.toggle('on', on);
      const [w, h] = dim(el); put(el, on, ...(mini ? [[s.x - w / 2, s.y - h - 9], [s.x - w / 2, s.y + 9], [s.x + 11, s.y - h / 2], [s.x - w - 11, s.y - h / 2]] : x.sys === 'SKY' && view.dist < 300 ? [[s.x - w / 2, s.y + 2100 / view.dist], [s.x - w / 2, s.y - 5600 / view.dist]] : [[s.x - w / 2, s.y - 50], [s.x - w / 2, s.y + 20]]));
    };
    if (mine) placePill(mine);
    for (const [id, el] of flags) { const p = view.dist < 7000 && scene.crewAt(id), q = ST[el.stop], s = p ? scene.project(p.x, 0, -p.y) : scene.project(q.x, 0, -q.y), up = view.dist < 700 ? 74 : 44, [w] = dim(el); s.on && !plat ? put(el, false, [s.x - w / 2, s.y - up], [s.x - w / 2, s.y - up - 32], [s.x + 16, s.y - 16], [s.x - 16 - w, s.y - 16], [s.x - w / 2, s.y + 20]) : hide(el); }
    { const q = santaAt(now()), on = q?.place === herePlace() && !sleighing && !racing && !plat && !watching && !scene.underground(); if (on && !sleighTag) { const el = sleighTag = document.createElement('button'); el.className = 'flag sleigh'; el.innerHTML = '<i></i>Santa'; el.setAttribute('aria-label', 'Fly with Santa'); el.act = () => toSanta(); el.onclick = e => e.detail || el.act(); el.style.visibility = 'hidden'; labels.append(el); } if (sleighTag) { const s = on && scene.project(q.x, q.h, -q.y), [w] = s ? dim(sleighTag) : []; s?.on ? put(sleighTag, true, [s.x - w / 2, s.y - 46], [s.x - w / 2, s.y + 22], [s.x + 18, s.y - 14]) : hide(sleighTag); } }
    { const t = now(), p = far() && mono && !marching && !asking && !racing && !plat && !watching && !stream.on() ? goesBy(t) : null, l = p ? inLine(p).map(u => inParade(p, u.off, t)).filter(q => q.out) : [], q = l[l.length >> 1]; if (q && !parTag) { const el = parTag = document.createElement('button'); el.className = 'flag march'; el.innerHTML = '<i></i>Parade'; el.setAttribute('aria-label', 'Watch the parade'); el.act = () => toParade('real'); el.onclick = e => e.detail || el.act(); el.style.visibility = 'hidden'; labels.append(el); } if (parTag) { const s = q && scene.project(PLACE.x + q.x, 6, -(PLACE.y + q.y)), [w] = s ? dim(parTag) : []; s?.on ? put(parTag, true, [s.x - w / 2, s.y - 46], [s.x - w / 2, s.y + 22], [s.x + 18, s.y - 14]) : hide(parTag); } }
    for (const [k, el] of copTags) { const p = areaOf({ at: k }), s = scene.project(PLACE.x + p.x, 6, -(PLACE.y + p.y)), [w] = s ? dim(el) : []; s?.on ? put(el, view.dist < 9000, [s.x - w / 2, s.y - 40], [s.x - w / 2, s.y + 18], [s.x + 16, s.y - 14], [s.x - 16 - w, s.y - 14]) : hide(el); }
    if (towTag) { const q = view.dist < 7000 && scene.tractor(), s = q && scene.project(q.x, q.h, q.z), [w] = s ? dim(towTag) : []; s?.on ? put(towTag, view.dist < 1500, [s.x - w / 2, s.y - (view.dist < 90 ? 130 : 62)], [s.x - w / 2, s.y + 30], [s.x + 16, s.y - 16]) : hide(towTag); }
    if (lateTag) { const x = shown.find(o => o.id === lateTag.train), q = x && scene.on(x), s = q && scene.project(q.x, q.h, q.z), [w] = dim(lateTag); s?.on ? put(lateTag, view.dist < 3000, [s.x - w / 2, s.y - 84], [s.x - w / 2, s.y + 34], [s.x + 16, s.y - 16]) : hide(lateTag); }
    if (downTag) { const x = shown.find(o => o.id === downTag.train), q = x && scene.on(x), s = q && scene.project(q.x, q.h, q.z), [w] = dim(downTag); s?.on ? put(downTag, view.dist < 3000, [s.x - w / 2, s.y - 84], [s.x - w / 2, s.y + 34], [s.x + 16, s.y - 16]) : hide(downTag); }
    for (const { k, p } of pinned) { const el = pins.get(k), x = p.train && shown.find(o => o.id === p.train); let s = p.stop && scene.station(p.stop); if (x) { const q = scene.on(x); s = scene.project(q.x, q.h, q.z); } s?.on ? put(el, view.dist < 3000, [s.x - dim(el)[0] / 2, s.y - 44], [s.x - dim(el)[0] / 2, s.y - 74], [s.x + 16, s.y - 18], [s.x - 16 - dim(el)[0], s.y - 18]) : hide(el); }
    const focus = mode.name === 'station' && mode.id, names = far() ? farRank : view.dist > 24000 ? wideRank : rank, bare = view.dist > 11000; if (bare !== labels.classList.contains('bare')) { labels.classList.toggle('bare', bare); size.clear(); }
    const area = p => { const s = scene.project(p.x, 0, -p.y); s.on && inResort(p) === far() && view.dist > 1500 && (p.far ? view.dist > 60000 : view.dist < 40000) ? put(p.el, false, [s.x - dim(p.el)[0] / 2, s.y - 12]) : hide(p.el); };
    if (view.dist > 60000) for (const p of places) if (p.far) area(p);
    if (lone && lone !== focus) hide(tags[lone]); if (names !== lastNames) { lastNames = names; for (const k of order) if (tags[k]) hide(tags[k]); }
    if (stream.on() && focus) { hide(tags[focus]); }
    const numbers = sys === 'NJT' && view.dist > 7000 && !stream.on(); let n = 0; const early = () => { for (const x of shown) if (x !== mine && x.num) placePill(x); }; // the main stations first, then the train numbers, then every other name
    for (const k of stream.on() && focus ? names.filter(x => x !== focus) : focus ? [focus, ...names.filter(x => x !== focus)] : names) { if (numbers && n++ === 12) early(); const near = k === focus && around && !around.down && !around.act, L = near && scene.models.look(k), s = near ? scene.project(L.x, L.h * 2.2 + 7, -L.y) : scene.station(k); tags[k].classList.toggle('on', k === focus); const [w] = dim(tags[k]); if (near) { s.x -= w / 2 + 15; s.y -= 26; } s.on && s.x > -20 && s.x < W + 20 && s.y > -20 && s.y < H + 20 ? put(tags[k], k === focus, [s.x + 15, s.y - 16], [s.x - w / 2, s.y + 14], [s.x - w / 2, s.y - 46], [s.x - 15 - w, s.y - 16]) : hide(tags[k]); }
    for (const x of shown) if (x !== mine && !(numbers && x.num && n > 12)) placePill(x);
    for (const p of places) if (!p.far || view.dist <= 60000) area(p);
    if (far() && view.dist < 1900) for (const k in SIGHTS) { // names of the landmarks nearby
      const S = SIGHTS[k], X = PLACE.x + S.x, Y = PLACE.y + S.y, el = signs[k]; if (S.bus && disState !== 'ready' || Math.hypot(X - view.x, Y - view.y) > view.dist * .8 || stream.on() && around?.sight === k) { if (el) hide(el); continue; }
      const s = scene.project(X, S.h * 1.9 + 4, -Y), b = el || sign(k), on = around?.sight === k; if (!s.on) { hide(b); continue; } b.classList.toggle('on', on); const [w] = dim(b); put(b, on, [s.x - w / 2, s.y - 28], [s.x - w / 2, s.y - 50], [s.x + 10, s.y - 12]);
    } else for (const k in signs) hide(signs[k]);
  }

  /* ---------- frame ---------- */
  function layout() {
    const o = map.getBoundingClientRect(); SX = o.left; SY = o.top; scene.resize(); const r = $('panel').getBoundingClientRect();
    solid = (stream.on() ? stream.boxes() : [r, $('tools'), $('say')]).map(b => { b = b.getBoundingClientRect?.() || b; return [b.left - SX, b.top - SY, b.right - SX, b.bottom - SY]; });
    stream.on() ? scene.pad(...(stream.touring() ? map.clientWidth > map.clientHeight ? [map.clientWidth * .06, map.clientHeight * .03] : [-map.clientWidth * .13, -map.clientHeight * .17] : map.clientWidth > map.clientHeight ? (stream.wide() ? [map.clientWidth * .125, 0] : stream.hosted() ? [map.clientWidth * .035, map.clientHeight * .07] : [map.clientWidth * .1, 0]) : [stream.hosted() && !stream.wide() ? -map.clientWidth * .1 : 0, -map.clientHeight * .04])) : phone.matches ? scene.pad(0, Math.min(innerHeight * .46, r.height) / 2) : scene.pad(0, 0);
  }
  addEventListener('resize', layout); phone.addEventListener('change', () => render(true)); new ResizeObserver(layout).observe($('stage'));
  // #c=x,y,distance,turn,tilt remembers the camera in the address, as Subwaze does
  const cam = /^#c=([-\d.,]+)$/.exec(location.hash)?.[1].split(',').map(Number);
  page(); const wide = map.clientWidth / map.clientHeight, home = { x: 2950, y: 250, dist: Math.min(21000, Math.max(7600, 7300 / (.66 * wide))), yaw: phone.matches ? 0 : -.22, pitch: phone.matches ? .55 : .86 };
  Object.assign(goal, cam?.length === 5 && cam.every(Number.isFinite) ? { x: cam[0], y: cam[1], dist: cam[2], yaw: cam[3], pitch: cam[4] } : home); if (cam?.length === 5 && Number.isFinite(cam[0])) { const was = sys; if (inResort(goal) !== far()) sys = inResort(goal) ? 'WDW' : 'ALL'; } const opened = cam?.length === 5; $('under').hidden = far(); zoom(1); pitch(goal.pitch); clampXY(); Object.assign(view, goal);
  let hashAt = 0, hash = ''; const top = (() => { try { return self === self.top; } catch { return false; } })();

  const pos = new Map(); let shown = [], last = performance.now(), tick = 0;
  let drawn1 = ''; const long = new Map();
  // One part of the show that trips must not stop the trains: it is left out, and if it keeps tripping it sits out a minute
  const trips1 = {}, safely = (k, f) => { const x = trips1[k]; if (x && x.till > performance.now()) return; try { return f(); } catch (e) { const y = trips1[k] ||= { n: 0, till: 0 }; if (!(y.n++ % 20)) { console.error(k + ':', e); if (y.n > 20) y.till = performance.now() + 60000; } } };
  // How sharp the picture is: as sharp as the screen, a step less while it can't keep up, and back up when it can. If less sharp isn't smoother either, it isn't the graphics
  const SHARP = [2, 1.5, 1.2, 1, .8], pace = { i: 0, n: 0, sum: 0, from: 0, was: 0, fine: 0, hold: 0, sad: 0 };
  function keepUp(ms, gap) {
    if (gap > 1000 || document.hidden || !pace.from) { pace.n = pace.sum = 0; pace.from = ms + 6000; return; } if (ms < pace.from) return; // still loading, or just back
    pace.sum += gap; if (++pace.n < 50 && pace.sum < 4000) return; const avg = pace.sum / pace.n, set = i => { pace.i = i; scene.sharp(SHARP[i]); pace.from = ms + 700; pace.fine = 0; }; pace.n = pace.sum = 0;
    if (pace.was) { const was = pace.was; pace.was = 0; if (avg > was * .9) { set(pace.i - pace.step); pace.hold = ms + 300000; return; } }
    if (avg > 30 && ms > pace.hold) {
      const real = Math.min(devicePixelRatio, 2), back = pace.rose && ms - pace.rose < 30000; let i = back ? pace.i + 1 : Math.max(pace.i + 1, 3); while (i < SHARP.length && SHARP[i] >= real) i++; // one clear step down to see if it helps, then up again bit by bit
      if (i < SHARP.length) { if (back) pace.calm = ms + 600000; else { pace.was = avg; pace.step = i - pace.i; } set(i); }
    }
    else if (avg < 19 && pace.i && ms > (pace.calm || 0)) { if (++pace.fine > 10) { set(pace.i - 1); pace.rose = ms; } } else pace.fine = 0;
    if (avg > 90 && ++pace.sad === 4 && !stream.on() && !phone.matches && scene.soft()) { let told; try { told = localStorage.getItem('pathwaze-soft'); localStorage.setItem('pathwaze-soft', '1'); } catch {} if (!told) hint('The map is slow because this browser isn’t using your graphics chip. Turn on graphics acceleration in its settings, then restart it.', 14000); }
  }
  let falls = 0;
  function frame(ms) {
    requestAnimationFrame(frame); const gap = ms - last; if (gap < 9.5) return; // fast screens: 60 to 100 pictures a second are plenty
    keepUp(ms, gap); try { draw(ms); falls = 0; } catch (e) { last = ms; if (!(falls++ % 300)) console.error(e); if (falls === 240) steady.again('the map got stuck') || hint('The map got stuck. Reload the page to start it again.'); }
  }
  scene.lost(gone => { // the graphics chip was reset: a driver update, sleep, or another program that needed it
    clearTimeout(scene.t1); if (!gone) { hint(''); pace.from = 0; layout(); return; } hint('One moment, the picture is starting again');
    const wait = () => { scene.t1 = setTimeout(() => document.hidden ? wait() : steady.again('the graphics did not come back') || hint('The picture did not come back. Reload the page to see the map.'), 8000); }; wait();
  });
  { let q; const other = () => { q?.removeEventListener?.('change', other); q = matchMedia(`(resolution:${devicePixelRatio}dppx)`); q.addEventListener?.('change', other); layout(); }; q = matchMedia(`(resolution:${devicePixelRatio}dppx)`); q.addEventListener?.('change', other); } // moved to a screen that is sharper, or less
  function draw(ms) {
    const dt = Math.min(.1, (ms - last) / 1000), gone = ms - last > 1500; last = ms; if (gone) pos.clear(); // back from another tab: everything goes straight to its place
    carryOn(); const t = calm.matches ? Math.floor(now() / 5) * 5 : now(), follow = tracked && !done(tracked) ? tracked.id : null;
    if (ms - tick > 1000) { tick = ms; for (const [k, f] of [['trains', refresh], ['tracking', resolve], ['panel', render], ['lines', moveStrips], ['pins', setPins], ['crews', setCrews], ['flags', setFlags], ['breakdowns', setDown], ['news', () => newsTick(t)], ['on air', airDown], ['shows', () => setShows(t)], ['stream', stream.tick]]) safely(k, f); if (mono) scene.park(beds = mono.asleep(t)); if (!jersey && nj && !far() && (view.x < -14000 && view.y < 40000 || view.y < -24000)) loadJersey(); }
    const now1 = seenNow(); if (now1 !== drawn1) { drawn1 = now1; scene.only(now1); ranking(); } // another page: draw its tracks and names
    shown = []; const seen = new Set();
    const race2 = racing && raceFrame(t, ms); if (race2) shown.push(...race2);
    for (const tr of trains) {
      if (!shows(tr.sys) || !visible(tr, t) || race2 && (tr.line === 'WDW_R' || tr.line === 'WDW_X')) continue; const want = tr.sys === 'SKY' ? sky.where(tr, t) : along(scene.paths[tr.path], tr, t); const id = tr.path[0] === 'D' ? tr.id + tr.path : tr.id; const o = pos.get(id), g = !o || calm.matches || tr.sys === 'SKY' ? { s: want, v: 0 } : glide(o, scene.paths[tr.path].at, tr, t, dt), s = g.s;
      pos.set(id, g); seen.add(id); shown.push({ id: tr.id, path: tr.path, line: tr.line, s, follow, ...(tr.sys === 'WDW' ? { sys: 'WDW', no: tr.no, tint: tr.tint, empty: tr.empty } : tr.sys === 'SKY' ? { sys: 'SKY', no: tr.no, tint: tr.tint, nth: tr.nth, slow: sky.slow(tr.path, s) } : num(tr) ? { num: num(tr) } : {}), ...((l) => { const q = seqs[tr.path], n = q.length - 1; return { next: l.next, leg: l.leg, f: l.f, at: l.stopped ? q[l.next] : null, left: !l.stopped ? 0 : l.next === n ? tr.arr[n] + 40 - t : tr.dep[l.next] - t, been: !l.stopped ? 0 : l.next ? t - tr.arr[l.next] : 90 - (tr.dep[0] - t) }; })(locate(tr, t)), loco: tr.loco, cars: tr.cars, car: tr.car, eng: tr.eng, sub: tr.sys === 'SUB' || tr.sys === 'BUS' || tr.sys === 'DIB', cab: tr.sys === 'TAXI' });
    }
    if (far() && mono && view.dist < 1500) for (const x of beds) if (x.path) shown.push({ id: 'bed' + x.no, path: x.path, line: 'WDW_X', s: x.s, follow: null, sys: 'WDW', no: x.no, tint: x.tint, empty: true, next: 1, leg: 0, f: 0, at: null, left: 0, been: 0, cars: 6 });
    for (const id of pos.keys()) if (!seen.has(id)) pos.delete(id);
    scene.tow(far() && mono && !racing ? mono.tractor(t) : null); const f = follow && shown.find(x => x.id === follow), towed = f && towView && scene.tractor(), q = f && (f.s = scene.fold(f, long.get(f.id) || 125), towed || scene.on(f));
    if (plat && !(mode.name === 'station' && mode.id === plat.k) && mode.name !== 'report') unstand();
    if (around && (around.sight ? mode.name !== 'home' || !far() : mode.name !== 'station' || mode.id !== around.k || (Math.abs(goal.yaw - around.yaw) > .7))) around = null; if (around && !calm.matches) goal.yaw = around.yaw + (around.show ? .12 * Math.sin((ms - around.t) / 11000) : around.sight ? (ms - around.t) / 30000 : .3 * Math.sin((ms - around.t) / 6500));
    goal.h = around ? around.down ? scene.deep(around.k) + 3 : around.h : sleighing || racing || marching || asking || rideOn.on() ? goal.h : watching && mode.name === 'home' ? VIEW[watching].h : view.dist > 700 || !q && mode.name !== 'station' ? 0 : q && lock ? q.h : goal.h; // down to the tunnel when following a train there
    if (q && lock) { const c = view.dist < 700 && !towed ? scene.on(f, f.s + Math.max(0, (long.get(f.id) || 125) / 2 - (map.clientWidth < 500 ? 16 : 30))) : q, up = towed && phone.matches && !stream.on() ? view.dist * .2 : 0; goal.x = c.x + Math.sin(view.yaw) * up; goal.y = -c.z - Math.cos(view.yaw) * up; } // on a phone, the tractor goes above Hudson
    if (q && lock && f.cab && chase !== null && view.dist < 400) { if (goal.yaw === chase) goal.yaw += near0(behind(q) - goal.yaw) * (calm.matches ? 1 : 1 - Math.exp(-dt * 1.1)); else chase = NaN; if (chase === chase) chase = goal.yaw; }
    if (q && lock && stream.on() && Math.hypot(goal.x - view.x, goal.y - view.y) > 350) snap = 2; if (inResort(goal) !== inResort(view)) snap = Math.max(snap, 1); // its times changed, or another train was picked
    if (snap) { snap--; Object.assign(view, goal); }
    if (plat) { const o = scene.models.where(plat.k), c = shown.filter(x => !LINES[x.line].sys && x.path.endsWith(':' + plat.d) && seqs[x.path].includes(plat.k)).map(x => { const p = scene.at(x.path, x.s); return [Math.hypot(p.x - o.x, p.z - o.z), x]; }).sort((a, b) => a[0] - b[0])[0], tr = c && c[0] < 420 && trains.find(x => x.id === c[1].id); sound.frame(tr, tr && c[1].s, tr && seqs[tr.path], now(), { at: plat.k, near: tr ? Math.max(0, 1 - c[0] / 420) ** 1.5 : 0 }); }
    else { const quiet = stream.on() && mode.name !== 'train', tr = f && !quiet ? tracked : null; sound.frame(tr, tr && f.s, tr && seqs[tr.path], now()); }
    const line = mode.line; scene.mark(q && !stream.wide() && { ...q, t: calm.matches ? 0 : ms / 1000 });
    safely('weather', () => scene.weather(daily.sight(t))); safely('police', copsFrame); safely('rides', ridesFrame); safely('parade', () => paradeFrame(t, ms)); safely('people', () => folksFrame(t, ms)); safely('santa', () => santaFrame(t, ms)); if (rideOn.on() && (mode.name !== 'home' || !far() || around || racing || sleighing || watching || boom || marching || asking || plat)) endRide(true); safely('ride along', () => rideOn.frame(ms, dt, calm.matches)); safely('fireworks', () => fireworks(t, ms)); scene.peek(around?.sight === 'barn'); scene.frame(dt, line ? shown.filter(x => x.line === line || x.id === follow) : shown, mode.name === 'station' && mode.id, calm.matches);
    if (f) long.set(f.id, f.len); // as drawn, so the camera can aim at the front
    safely('labels', () => drawLabels(f));
    safely('stream picture', stream.frame);
    if (top && ms - hashAt > 700) { hashAt = ms; const h = `#c=${Math.round(view.x)},${Math.round(view.y)},${Math.round(view.dist)},${view.yaw.toFixed(3)},${view.pitch.toFixed(3)}`; if (h !== hash) { hash = h; try { history.replaceState(history.state, '', h); } catch {} } }
  }
  const homes = { ALL: { x: 4200, y: 1600, dist: Math.min(60000, 27000 * Math.max(1, .95 / wide)), yaw: 0, pitch: .6 }, PATH: home, MN: { x: 50000, y: 49000, dist: Math.min(420000, 165000 * Math.max(1, 1.1 / wide)), yaw: 0, pitch: .5 }, NJT: { x: -21000, y: 5000, dist: Math.min(230000, 118000 * Math.max(1, .95 / wide)), yaw: 0, pitch: .5 }, BUS: { x: -2500, y: 3500, dist: Math.min(90000, 34000 * Math.max(1, .95 / wide)), yaw: 0, pitch: .6 }, TAXI: { x: 6350, y: 2500, dist: Math.min(26000, 11500 * Math.max(1, .8 / wide)), yaw: -.5, pitch: .72 }, SUB: { x: 9200, y: -1500, dist: Math.min(90000, 56000 * Math.max(1, .95 / wide)), yaw: 0, pitch: .55 }, WDW: { x: PLACE.x + 120, y: PLACE.y + 560, dist: Math.min(7000, 2900 * Math.max(1, 1.05 / wide)), yaw: -.25, pitch: .95 }, SKY: { x: PLACE.x + 3010, y: PLACE.y - 5080, dist: Math.min(9000, 4700 * Math.max(1, 1.02 / wide)), yaw: 0, pitch: .6 }, DIB: { x: PLACE.x + 1900, y: PLACE.y - 3500, dist: Math.min(30000, 15000 * Math.max(1, 1.02 / wide)), yaw: 0, pitch: .55 } };
  function frameUp() { lock = false; const h = homes[sys]; Object.assign(goal, h); if (sys === 'MN' && phone.matches) goal.x = 48000; pitch(h.pitch); }

  /* ---------- the rest loads once the PATH map is up ---------- */
  function join(R, state) { // a railroad is ready to use
    Object.assign(ST, R.stations); Object.assign(seqs, R.seqs); for (const k of R.keys) { serves[k] = ST[k].lines; tag(k); } order.push(...R.keys); state();
    for (const k of R.keys) dim(tags[k]); // measure the names all at once
    // changing trains on foot: stations of different railroads close to each other
    if (ST[R.keys[0]].sys !== 'TAXI') for (const a of order) if (!['BUS', 'TAXI'].includes(ST[a].sys)) for (const b of R.keys) { const m = Math.hypot(ST[a].x - ST[b].x, ST[a].y - ST[b].y); if (ST[a].sys !== ST[b].sys && m < 420) { const sec = Math.round((90 + m * 1.05) / 60) * 60; (WALKS[a] ||= []).push([b, sec]); (WALKS[b] ||= []).push([a, sec]); } }
    ranking(); if (!tracked) recall(); lastTrip(); refresh(); resolve(); scene.highlight(mode.line); render(true); openWanted();
  }
  scene.models.build().then(openWanted).catch(console.error); // the 3D stations; ?station=hoboken opens one, and ?platform=hoboken goes down to its platform
  async function loadSubway() {
    const s = subway(...await Promise.all(['sub-network', 'sub-schedule'].map(load))); await scene.addRailroad('SUB', s);
    for (const [a, b, sec] of s.walks) (WALKS[a] ||= []).push([b, sec]);
    join(s, () => { sub = s; subState = 'ready'; subDirty = true; }); pullSub(); subNotices = await mtaAlerts('subway-alerts');
  }
  async function loadMetroNorth() {
    const m = metroNorth(...await Promise.all(['mnr-network', 'mnr-schedule'].map(load))); await scene.addRailroad('MN', m);
    const gct = m.keys.find(k => m.stations[k].name === 'Grand Central'); ALIAS[gct] = 'gct midtown 42nd street'; WALKS['33S'] = [...(WALKS['33S'] || []), [gct, 1200]]; WALKS[gct] = [...(WALKS[gct] || []), ['33S', 1200]];
    join(m, () => { mn = m; mnState = 'ready'; mnDirty = true; }); pullMN(); mnNotices = await mtaAlerts('mnr-alerts');
  }
  async function loadNJT() {
    const j = njTransit(...await Promise.all(['njt-network', 'njt-schedule'].map(load))); await scene.addRailroad('NJT', j); const k = n => j.keys.find(k => j.stations[k].name === n), link = (a, b, sec) => { (WALKS[a] ||= []).push([b, sec]); (WALKS[b] ||= []).push([a, sec]); };
    ALIAS[k('New York Penn Station')] = 'nyp madison square garden 34th'; ALIAS[k('Newark Airport')] = 'ewr liberty airtrain'; ALIAS[k('Meadowlands')] = 'metlife stadium giants jets'; ALIAS[k('Montclair State University')] = 'msu'; ALIAS[k('Philadelphia 30th Street')] = 'philly septa amtrak'; ALIAS[k('Newark Penn Station')] = 'nwk'; link('33S', k('New York Penn Station'), 540);
    join(j, () => { nj = j; njState = 'ready'; njDirty = true; }); pullNJ(); njNotices = await njtAlerts(); njDirty = true; 
  }
  let jersey = null; // New Jersey's ground, streets and buildings, only once somebody goes there
  const loadJersey = () => jersey ||= (async () => { const [g, st] = await Promise.all(['njt-ground', 'njt-streets'].map(load)); await scene.addLand({ ground: g, streets: st }, true); await scene.addTown(await load('njt-buildings'), 2); })().catch(e => { jersey = null; console.error(e); });
  let boarding = null; // the buses, once someone opens their tab or starts a stream
  const loadBuses = () => boarding ||= (async () => {
    const b = njBuses(...await Promise.all(['njb-network', 'njb-schedule'].map(load))); await scene.addRailroad('BUS', b); Object.assign(ST, b.stations); Object.assign(seqs, b.seqs); for (const k of b.keys) serves[k] = ST[k].lines;
    const busy = b.keys.slice().sort((x, y) => (/Terminal|Penn Station/.test(ST[y].name) - /Terminal|Penn Station/.test(ST[x].name)) || ST[y].n - ST[x].n).slice(0, 260); for (const k of busy) tag(k); order.push(...b.keys); for (const k of busy) dim(tags[k]);
    busRank = busy; buses = b; ranking(); busState = 'ready'; busDirty = true; refresh(); render(true); openWanted(); pullBuses();
  })().catch(e => { boarding = null; busState = 'failed'; console.error(e); render(true); });
  let hailing = null; const loadCabs = () => hailing ||= (async () => {
    cabState = 'loading'; const c = taxis(await load('cab')); await scene.addRailroad('TAXI', c); join(c, () => { cabs = c; cabState = 'ready'; cabRank = c.keys.slice().sort((a, b) => ST[b].n - ST[a].n); }); if (sys === 'TAXI' && !opened && mode.name === 'home' && !stream.on()) { frameUp(); render(true); }
  })().catch(e => { hailing = null; cabState = 'failed'; console.error(e); render(true); });
  let cables = null, coming = null; // the resort loads last, or at once when someone asks for it
  const loadMonorail = () => coming ||= (async () => {
    monoState = 'loading'; const [n, b, tr, h, k] = await Promise.all(['wdw', 'wdw-buildings', 'wdw-rides', 'wdw-hotels', 'wdw-sky'].map(load)), m = monorail(n); await scene.addRailroad('WDW', m); await scene.addResort(m, n, b, tr, h, k); cables = k;
    join(m, () => { mono = m; m.know(riders.spotted()); monoState = 'ready'; }); if (sys === 'WDW' && !(opened && inResort(goal)) && mode.name === 'home' && !stream.on()) { frameUp(); render(true); }
  })().catch(failed(() => { monoState = 'failed'; coming = null; }));
  let riding2 = null; // Disney's buses, and the part of the resort only they reach
  const loadDisney = () => riding2 ||= (async () => {
    await loadMonorail(); if (!mono) throw new Error('the resort did not load'); disState = 'loading'; const [n, g, b] = await Promise.all(['wdb', 'wdb-ground', 'wdb-buildings'].map(load)), d = disneyBuses(n), s = skyliner(cables); await scene.addRailroad('DIB', d); await scene.addBusLand(g, b); await scene.addRailroad('SKY', s);
    join(d, () => { dis = d; }); join(s, () => { sky = s; disState = 'ready'; }); if ((sys === 'DIB' || sys === 'SKY') && !(opened && inResort(goal)) && mode.name === 'home' && !stream.on()) { frameUp(); render(true); }
  })().catch(failed(() => { disState = 'failed'; riding2 = null; }));
  async function loadCity() {
    const [g, st] = await Promise.all(['region-ground', 'region-streets'].map(load)); await scene.addLand({ ground: g, streets: st });
    await scene.addTown(await load('sub-buildings'), 4); await scene.addTown(await load('mnr-buildings'), 2);
  }
  const failed = set => e => { console.error(e); set?.(); render(true); };
  const LOAD = { SUB: () => loadSubway().catch(failed(() => { subState = 'failed'; })), MN: () => loadMetroNorth().catch(failed(() => { mnState = 'failed'; })), NJT: () => loadNJT().catch(failed(() => { njState = 'failed'; })) }, pending = {};
  function need(k) { if (k === 'BUS' || k === 'NJT') loadJersey(); return k === 'BUS' ? loadBuses() : k === 'WDW' ? loadMonorail() : k === 'DIB' || k === 'SKY' ? loadDisney() : k === 'TAXI' ? loadCabs() : (pending[k] ||= LOAD[k]?.()); }
  // this page's own railroad first, then the rest: trips and changes go across all of them
  Promise.resolve(need(sys)).then(() => { need('SUB'); (need('MN') || Promise.resolve()).then(() => pending.NJT ||= LOAD.NJT()); }); loadCity().catch(failed()).finally(() => loadMonorail());
  if (far()) { freshWaits(); freshCalls(); } pullAlerts(); refresh(); resolve(); go(first.name, {}, true); if (!opened) { if (first.name === 'home' || sys !== 'PATH') frameUp(); Object.assign(view, goal); } requestAnimationFrame(frame); pull();
  if (query.get('ride') && far() && !streaming) need('WDW').then(() => rideOn.go(query.get('ride'))).catch(failed()); // from the Disney Rides page
  if (streaming) goStream({ full: false, wish, radio: { on: true, off: false }[query.get('radio')], recap: query.get('recap') === '1' }); // opened as a streaming program's browser source
}
start().then(() => steady.up()).catch(e => {
  console.error(e); steady.up(); const none = /webgl|context/i.test(e.message); let gl = none; if (!gl) try { const c = $('map').getContext('webgl2'); gl = !c || c.isContextLost(); } catch {} // none: turned off. Otherwise the graphics gave up while starting, which another try may fix
  if (!none && steady.again('it did not start')) return;
  steady.say(gl ? 'The 3D map needs WebGL, and it isn’t working in this browser. In Chrome or Edge, open Settings, then System, turn on graphics acceleration and restart the browser. In Safari, install the newest version. Then open Pathwaze again.' : 'The map could not load. Check your internet connection, then reload the page.');
});
