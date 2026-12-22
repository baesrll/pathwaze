import { createScene } from './scene.js';
import { LINES, timetable, locate, visible, merge, options } from './trains.js';
import { poll, alerts } from './feed.js';

const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const $ = id => document.getElementById(id), now = () => Date.now() / 1000;
const calm = matchMedia('(prefers-reduced-motion: reduce)'), phone = matchMedia('(max-width:720px)');
const clock = t => new Date(t * 1000).toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });
const mins = s => s < 45 ? 'Now' : s < 5400 ? `${Math.max(1, Math.floor(s / 60))}<small> min</small>` : `${Math.floor(s / 3600)}<small> hr</small> ${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}`;
const style = line => `style="--c1:${LINES[line].color}"`;
const MAJOR = ['New York Penn Station', 'Newark Penn Station', 'Secaucus Junction', 'Hoboken', 'Trenton', 'Philadelphia 30th Street', 'Atlantic City', 'Port Jervis', 'Long Branch', 'Dover', 'Suffern', 'High Bridge', 'Hackettstown', 'Bay Head', 'Spring Valley', 'Gladstone', 'Summit', 'Rahway', 'Princeton Junction', 'Montclair State University', 'Newark Broad Street', 'Ridgewood', 'Lindenwold', 'New Brunswick'];

/* ---------- load ---------- */
let bytes = 0;
async function load(name) {
  const r = await fetch(name.includes('/') ? name : `data/${name}.json`); if (!r.ok) throw new Error(name);
  const parts = [], rd = r.body.getReader();
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); bytes += value.length; const el = $('load'); if (el) el.textContent = Math.round(bytes / 1024) + ' KB'; }
  return JSON.parse(await new Blob(parts).text());
}
async function start() {
  const [net, sched, ground, streets] = await Promise.all(['network', 'schedule', 'ground', 'streets'].map(load));
  const ST = net.stations, TT = timetable(sched), PT = TT.patterns, [LAT, LON] = net.origin, KX = 111320 * Math.cos(LAT * Math.PI / 180), KY = 110950;
  const scene = createScene($('map'), net, { ground, streets }), { view, goal } = scene;
  const named = n => ST.findIndex(s => s.name === n), stops = tr => PT[tr.k].k, end = tr => ST[stops(tr).at(-1)].name, spot = (tr, t) => locate(tr, t, PT[tr.k].d);
  // towns, plus the Newark to Manhattan buildings the PATH map uses; they arrive after the map is up
  load('../data/buildings.json').then(b => scene.addBuildings(b, 1)).then(() => load('buildings')).then(b => b.forEach(c => scene.addBuildings(c, 2))).catch(() => {});

  /* ---------- trains: live when the feed answers, otherwise the timetable ---------- */
  const tracks = [];
  const track = k => tracks[k] ||= { d: PT[k].d, project(lat, lon) { // nearest point on this pattern's track
    const { x, y, s } = scene.shapeOf(PT[k].s), px = (lon - LON) * KX, py = (lat - LAT) * KY, best = { off: Infinity, s: 0 };
    for (let i = 0; i < x.length - 1; i++) {
      const dx = x[i + 1] - x[i], dy = y[i + 1] - y[i], L = dx * dx + dy * dy, f = L ? Math.max(0, Math.min(1, ((px - x[i]) * dx + (py - y[i]) * dy) / L)) : 0, o = Math.hypot(x[i] + f * dx - px, y[i] + f * dy - py);
      if (o < best.off) { best.off = o; best.s = s[i] + f * Math.sqrt(L); }
    }
    return best;
  } };
  let base = [], baseAt = 0, future = [], trains = [], liveAt = 0, login = null, mergedAt = 0, silent = 0; const reports = new Map();
  const isLive = () => liveAt && now() - liveAt < 120;
  function refresh() {
    const t = now(), on = isLive();
    if (t - baseAt > 60) { base = TT.between(t - 600, t + 28800); baseAt = t; mergedAt = 0; }
    if (!mergedAt || t - mergedAt > 10) { future = on ? merge(base, [...reports.values()], track, t).trains : base; mergedAt = t; }
    const out = future.filter(x => visible(x, t)); trains = on ? out.filter(x => x.live) : out; silent = out.length - trains.length;
    const s = $('status'); s.classList.toggle('live', !!on); s.textContent = on ? 'Live' : 'Timetable';
    $('clock').innerHTML = `<b>${clock(t).replace(' ', '</b> ')}<small> · ${new Date(t * 1000).toLocaleDateString('en-US', { timeZone: 'America/New_York', weekday: 'short', month: 'short', day: 'numeric' })}</small>`;
  }
  async function pull() {
    const j = document.hidden ? null : await poll();
    if (j) login = j.login;
    if (j?.rows) {
      const t = now(), got = new Set(j.rows.map(r => r.no));
      for (const r of j.rows) reports.set(r.no, { ...r, heard: t });
      for (const [no, r] of reports) if (!got.has(no)) { // the feed leaves out trains that haven't moved for five minutes: hold them where they were
        const tr = trains.find(x => x.no === no.replace(/^0+/, ''));
        if (t - r.heard > 1500 || !tr || spot(tr, t).next === tr.arr.length - 1 && spot(tr, t).stopped) reports.delete(no); else reports.set(no, { ...r, at: t, late: null });
      }
      liveAt = t; mergedAt = 0; refresh();
    }
    setTimeout(pull, login === false ? 600000 : isLive() ? 15000 : 45000);
  }

  let notices = null;
  // The tracked train outlives the panel view: it stays marked while you look at other things, and across a reload.
  let tracked = null;
  try { const k = JSON.parse(localStorage.getItem('railwaze-track')); if (k && PT[k.k]?.k.length === k.arr.length && LINES[k.line] && k.arr.at(-1) > now()) tracked = k; } catch {}
  const keep = () => { try { tracked ? localStorage.setItem('railwaze-track', JSON.stringify(tracked)) : localStorage.removeItem('railwaze-track'); } catch {} };
  function resolve() {
    if (!tracked) return; const same = future.find(x => x.id === tracked.id); tracked.lost = !same || (tracked.live && !same.live && isLive());
    if (same && !tracked.lost) tracked = { ...same, lost: false }; keep();
  }
  const done = tr => now() > tr.arr.at(-1) + 40;
  async function pullAlerts() { if (!document.hidden) notices = await alerts(); setTimeout(pullAlerts, notices ? 60000 : 300000); }

  /* ---------- views ---------- */
  let mode = { name: 'home' }, from = named('New York Penn Station'), to = named('Trenton'), html = '', lock = false, picking = false;
  try { const s = JSON.parse(localStorage.getItem('railwaze-trip')).map(named); if (ST[s[0]] && ST[s[1]]) [from, to] = s; } catch {}
  const order = ST.map((_, i) => i);
  const pickList = (id, v) => `<select id="${id}">${order.map(k => `<option value="${k}"${k === v ? ' selected' : ''}>${ST[k].name}</option>`).join('')}</select>`;
  const back = '<button class="link" data-go="home" data-k="back">All lines</button>';
  const status = tr => tr.live ? tr.late >= 120 ? `<i class="late">${Math.round(tr.late / 60)} min late</i>` : 'On time' : isLive() ? 'Scheduled' : '';
  const trainRow = (tr, i, t) => `<button class="row" data-train="${tr.id}" data-k="t${tr.id}"><s ${style(tr.line)}></s><span><b>${end(tr)}</b><small>${`${clock(tr.dep[i])} · ${status(tr) || LINES[tr.line].name}`}</small></span><em>${mins(tr.dep[i] - t)}</em></button>`;
  const ALIAS = { 'New York Penn Station': 'nyc manhattan midtown msg', 'Newark Airport': 'ewr liberty', 'Secaucus Junction': 'transfer', 'Montclair State University': 'msu', 'Philadelphia 30th Street': 'philly', 'Atlantic City': 'ac shore', Meadowlands: 'metlife stadium giants jets', 'Port Jervis': 'ny orange county' };
  const dots = k => `<span class="dots">${ST[k].lines.map(l => `<u style="background:${LINES[l].color}"></u>`).join('')}</span>`;
  const lineRow = k => { const n = trains.filter(x => x.line === k).length; return `<button class="row" data-line="${k}" data-k="l${k}"><s ${style(k)}></s><span><b>${LINES[k].name}</b></span><em>${n || '<small>None now</small>'}</em></button>`; };
  let trips = { key: '' };
  const VIEWS = {
    home() {
      const words = $('q').value.toLowerCase().trim().split(/\s+/).filter(Boolean), hit = x => words.every(w => x.toLowerCase().includes(w));
      if (words.length) {
        const st = order.filter(k => hit(ST[k].name + ' ' + (ALIAS[ST[k].name] || ''))), ln = Object.keys(LINES).filter(k => hit(LINES[k].name + ' line ' + LINES[k].find)), tr = /^\d{2,4}$/.test(words[0]) && words.length === 1 ? future.filter(x => x.no === words[0].replace(/^0+/, '')).slice(0, 2) : [];
        return tr.map(x => `<button class="row" data-train="${x.id}" data-k="t${x.id}"><s ${style(x.line)}></s><span><b>Train ${x.no} to ${end(x)}</b><small>Leaves ${ST[stops(x)[0]].name} ${clock(x.dep[0])}</small></span><span class="go">Track</span></button>`).join('') + ln.map(lineRow).join('') + st.slice(0, 40).map(k => `<button class="row find" data-stop="${k}" data-k="f${k}">${dots(k)}<b>${ST[k].name}</b></button>`).join('') || '<p class="note">No NJ Transit station, line or train number matches that.</p>';
      }
      return `<p id="count"${isLive() ? ' class="live"' : ''}>${trains.length} train${trains.length === 1 ? '' : 's'} running now</p>${trains.length ? '<p class="note tip">Tap any train to track it.</p>' : ''}` +
        Object.keys(LINES).filter(k => !LINES[k].event || trains.some(x => x.line === k)).map(lineRow).join('') +
        (notices ? (notices.length ? `<button class="row wide warn" data-go="alerts" data-k="alerts"><b>${notices.length} service alert${notices.length === 1 ? '' : 's'}</b></button>` : '<p class="row wide">No service alerts</p>') : '<p class="row wide"><a href="https://www.njtransit.com/travel-alerts-to">Check NJ Transit service alerts</a></p>') +
        '<p class="row wide"><a href="../">See PATH trains</a></p><button class="act" data-go="trip" data-k="plan">Plan a trip</button>';
    },
    alerts() { return `${back}<h2>Service alerts</h2>` + ((notices || []).map(n => `<article>${n.lines ? `<b>${esc(n.lines)}</b>` : ''}<p>${esc(n.text)}</p>${n.at ? `<small>${clock(n.at)}</small>` : ''}</article>`).join('') || '<p class="note">No service alerts right now.</p>'); },
    station(t) {
      const k = mode.id, list = [];
      for (const tr of future) { const i = stops(tr).indexOf(k); if (i >= 0 && i < tr.arr.length - 1 && tr.dep[i] > t) list.push([tr, i]); }
      return `<div class="bar">${back}<button class="link" data-from="${k}" data-k="dir">Trip from here</button></div><h2>${ST[k].name}</h2><h3>Next trains</h3>` +
        (list.sort((a, b) => a[0].dep[a[1]] - b[0].dep[b[1]]).slice(0, 14).map(([tr, i]) => trainRow(tr, i, t)).join('') || '<p class="note">Nothing due in the next eight hours.</p>');
    },
    line(t) {
      const by = {}; for (const tr of trains) if (tr.line === mode.line) (by[end(tr)] ||= []).push(tr);
      const next = () => { const a = future.filter(x => x.line === mode.line && x.dep[0] > t).sort((a, b) => a.v - b.v)[0]; return a ? `<p class="note">No trains running now. The next one leaves ${ST[stops(a)[0]].name} at ${clock(a.dep[0])}.</p>` : '<p class="note">No trains in the next eight hours.</p>'; };
      return `${back}<h2>${LINES[mode.line].name}</h2>` + (Object.keys(by).sort((a, b) => by[b].length - by[a].length).map(n => `<h3>To ${n}</h3>` + by[n].sort((a, b) => a.arr.at(-1) - b.arr.at(-1)).map(tr => {
        const l = spot(tr, t); return `<button class="row" data-train="${tr.id}" data-k="t${tr.id}"><s ${style(tr.line)}></s><span><b>${l.stopped ? 'At' : 'Next stop'} ${ST[stops(tr)[l.next]].name}</b><small>${['Train ' + tr.no, status(tr) || 'arrives ' + clock(tr.arr.at(-1))].join(' · ')}</small></span><span class="go">Track</span></button>`; }).join('')).join('') || next());
    },
    train(t) {
      const tr = tracked; if (!tr) return `${back}<p class="note">Tap a train on the map to track it.</p>`;
      const seq = stops(tr), last = seq.length - 1;
      if (done(tr)) return `${back}<h2>Arrived at ${end(tr)}</h2><p class="note">This train has finished its trip.</p>`;
      const l = spot(tr, t), nx = l.next, wait = t < tr.dep[0], away = Math.round((l.stopped ? tr.dep[nx] : tr.arr[nx]) - t);
      const time = away < 0 ? 'Now' : away < 60 ? `${away}<small> sec</small>` : away < 5400 ? `${Math.floor(away / 60)}<small> min</small> ${String(away % 60).padStart(2, '0')}<small> sec</small>` : mins(away);
      return `<div class="bar">${back}<button class="link" data-untrack data-k="untrack">Stop tracking</button></div><h2>To ${end(tr)}</h2><p class="note">${['Train ' + tr.no, LINES[tr.line].name, status(tr)].filter(Boolean).join(' · ')}</p>
        <div id="card" ${style(tr.line)}><p><span>${wait ? 'Leaves' : l.stopped && nx < last ? 'Leaving' : l.stopped ? 'At' : 'Next stop'}<b>${ST[seq[nx]].name}</b></span><em>${l.stopped && nx === last ? 'Here' : time}</em></p>
        <div class="run"><i style="width:${((nx === last && l.stopped ? last : l.leg + l.f) / last * 100).toFixed(1)}%"></i></div></div>
        ${tr.lost ? '<p class="note">This train dropped out of the live feed. Times are from its last report.</p>' : ''}
        ${lock ? '' : '<button class="act" data-lock data-k="lock">Center on this train</button>'}
        <ol class="stops" ${style(tr.line)}>${seq.map((k, i) => `<li class="${i < nx ? 'past' : i === nx ? 'next' : ''}"><button class="link" data-stop="${k}" data-k="s${k}">${ST[k].name}</button><span>${i > nx ? Math.max(1, Math.round((tr.arr[i] - t) / 60)) + ' min, ' : ''}${clock(i ? tr.arr[i] : tr.dep[0])}</span></li>`).join('')}</ol>`;
    },
    trip(t) {
      const key = [from, to, Math.floor(t / 30), liveAt].join(); if (trips.key !== key) trips = { key, list: from === to ? [] : options(future, PT, from, to, t) };
      return `${back}<h2>Plan a trip</h2><div class="trip"><label>From${pickList('from', from)}</label><label>To${pickList('to', to)}</label>
        <button id="swap" aria-label="Swap from and to"><svg width="18" height="22" viewBox="0 0 18 22" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 20V3M1 7l4-4 4 4M13 2v17M9 15l4 4 4-4"/></svg></button></div>` + (from === to ? '<p class="note">Pick two different stations.</p>' : trips.list.map(legs => {
        const a = legs[0].dep, b = legs.at(-1).arr, m = Math.round((b - a) / 60);
        return `<button class="opt" data-train="${legs[0].train.id}" data-k="o${a}"><span class="bar"><b>${clock(a)} to ${clock(b)}</b><span>${m < 60 ? m + ' min' : `${Math.floor(m / 60)} hr ${m % 60} min`}</span></span>` +
          legs.map((l, i) => `<span class="leg"><s ${style(l.train.line)}></s><span>${i ? 'Change at' : 'Board at'} ${ST[l.from].name}, ${clock(l.dep)}<br>${end(l.train)} train to ${ST[l.to].name}, ${clock(l.arr)}</span></span>`).join('') + '</button>';
      }).join('') || '<p class="note">No trains found in the next eight hours.</p>') + '<p class="note">Changes allow five minutes to reach the next train. NJ Transit trains only: PATH, light rail and Amtrak aren’t included.</p>';
    },
    about() {
      const on = isLive(), last = `${+TT.last.slice(4, 6)}/${+TT.last.slice(6)}/${TT.last.slice(0, 4)}`;
      return `${back}<h2>${on ? 'Live trains' : 'Timetable trains'}</h2><p class="note">${on
        ? `Positions and delays come from NJ Transit. Between reports, each train moves at its timetable speed.${silent ? ` ${silent} more ${silent === 1 ? 'train is' : 'trains are'} due to be running but not reporting, so ${silent === 1 ? 'it isn’t' : 'they aren’t'} on the map.` : ''}`
        : login === false ? 'Trains follow NJ Transit’s published timetable, so delays and cancellations don’t show. Live positions start once an NJ Transit developer login is added to this site.' : 'NJ Transit’s live feed isn’t answering, so trains follow the published timetable. Delays and cancellations don’t show.'}</p>
        ${TT.stale(now()) ? `<p class="note late">This copy of the timetable ended on ${last}. Times use the last matching weekday and may be wrong.</p>` : ''}
        <p class="note">Inspired by <a href="https://subwaze.io/">Subwaze</a>. Not affiliated with NJ Transit. Map data © OpenStreetMap contributors, Overture Maps Foundation.</p>`;
    },
  };
  const box = $('view');
  function render(top) {
    const bar = $('track'), show = tracked && mode.name !== 'train' && !done(tracked); bar.hidden = !show;
    if (show) { const l = spot(tracked, now()), t = `To ${end(tracked)}<small>${l.stopped ? 'At' : 'Next stop'} ${ST[stops(tracked)[l.next]].name}, ${clock(l.stopped ? tracked.dep[l.next] : tracked.arr[l.next])}</small>`; if (bar._t !== t) { bar._t = t; $('trackgo').innerHTML = t; bar.style.setProperty('--c1', LINES[tracked.line].color); } }
    const h = VIEWS[mode.name](now()); if (h === html) return;
    const a = document.activeElement; if (!top && a?.tagName === 'SELECT' && box.contains(a)) return; // don't close an open list
    const k = box.contains(a) && (a.dataset.k || a.id); html = h; box.innerHTML = h;
    if (top) box.scrollTop = 0; else if (k) (box.querySelector(`[data-k="${CSS.escape(k)}"]`) || $(k))?.focus({ preventScroll: true });
  }
  function go(name, o = {}) {
    mode = { name, ...o }; lock = name === 'train'; scene.highlight(name === 'train' ? tracked?.line : mode.line);
    $('panel').classList.remove('min'); $('panel').classList.toggle('home', name === 'home'); $('status').setAttribute('aria-expanded', name === 'about'); render(true); layout();
  }
  function clearSearch() { $('q').value = ''; $('q').blur(); }
  function toStation(k) { clearSearch(); go('station', { id: k }); fly(ST[k].x, ST[k].y, Math.min(goal.dist, 4200)); }
  function toTrain(id) {
    const tr = future.find(x => x.id === id) || (tracked?.id === id && tracked); if (!tr) return;
    clearSearch(); tracked = { ...tr, lost: false }; keep(); go('train'); goal.dist = Math.min(goal.dist, 3000);
    if (!visible(tr, now())) { const o = ST[stops(tr)[0]]; fly(o.x, o.y); } // not out yet: wait at its first station
  }
  function untrack() { tracked = null; keep(); if (mode.name === 'train') go('home'); else render(); }
  $('trackgo').onclick = () => tracked && toTrain(tracked.id); $('trackx').onclick = untrack;
  const fly = (x, y, d) => { goal.x = x; goal.y = y; if (d) goal.dist = d; };
  const near = p => order.map(k => [Math.hypot(ST[k].x - p.x, ST[k].y - p.y), k]).sort((a, b) => a[0] - b[0])[0];
  function hint(t, ms) { const h = $('hint'); h.textContent = t; h.hidden = !t; clearTimeout(hint.t); if (ms) hint.t = setTimeout(() => (h.hidden = true), ms); }
  function here(p) {
    const [d, k] = near(p); scene.you(p); toStation(k); fly((p.x + ST[k].x) / 2, (p.y + ST[k].y) / 2, Math.min(60000, Math.max(3000, d * 2.4)));
    hint(d < 60000 ? `${ST[k].name} is ${(d / 1609).toFixed(1)} miles away in a straight line` : 'You’re a long way from NJ Transit', 6000);
  }
  function locateMe() {
    const manual = () => { picking = true; hint('Tap the map where you are'); if (phone.matches) { $('panel').classList.add('min'); layout(); } };
    if (!navigator.geolocation) return manual();
    navigator.geolocation.getCurrentPosition(g => here({ x: (g.coords.longitude - net.origin[1]) * 111320 * Math.cos(net.origin[0] * Math.PI / 180), y: (g.coords.latitude - net.origin[0]) * 110950 }), manual, { timeout: 8000 });
  }
  box.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.go) { go(d.go); }
    else if (d.train) toTrain(d.train); else if (d.stop) toStation(+d.stop);
    else if (d.line) { clearSearch(); go('line', { line: d.line }); }
    else if ('untrack' in d) untrack();
    else if (d.from) { from = +d.from; if (to === from) to = named(ST[from].name === 'New York Penn Station' ? 'Trenton' : 'New York Penn Station'); save(); go('trip'); }
    else if ('lock' in d) { lock = true; render(); }
    else if (b.id === 'swap') { [from, to] = [to, from]; save(); render(true); }
  });
  const save = () => { try { localStorage.setItem('railwaze-trip', JSON.stringify([ST[from].name, ST[to].name])); } catch {} };
  box.addEventListener('change', e => { if (e.target.id === 'from') from = +e.target.value; if (e.target.id === 'to') to = +e.target.value; save(); const id = e.target.id; render(true); $(id)?.focus({ preventScroll: true }); });
  $('near').onclick = locateMe;
  $('q').addEventListener('input', () => { if (mode.name !== 'home') go('home'); else render(true); if (phone.matches) { $('panel').classList.remove('min'); } });
  $('q').addEventListener('keydown', e => { if (e.key === 'Enter') box.querySelector('.row')?.click(); });
  $('status').onclick = () => go(mode.name === 'about' ? 'home' : 'about');
  $('grip').onclick = () => { const c = $('panel').classList; c.contains('min') ? c.remove('min') : c.contains('big') ? (c.remove('big'), c.add('min')) : c.add('big'); layout(); };
  addEventListener('keydown', e => { if (e.key === '/' && !/INPUT|SELECT/.test(e.target.tagName)) { e.preventDefault(); $('q').focus(); } if (e.key === 'Escape') { picking = false; hint(''); clearSearch(); if (mode.name === 'home') render(true); if (mode.name !== 'home') go('home'); } });

  /* ---------- map controls ---------- */
  const zoom = f => { goal.dist = Math.min(340000, Math.max(300, goal.dist * f)); };
  const pitch = p => { goal.pitch = Math.min(1.38, Math.max(0, p)); $('tilt').setAttribute('aria-pressed', goal.pitch > .1); };
  $('in').onclick = () => zoom(.6); $('out').onclick = () => zoom(1.65);
  $('north').onclick = () => { view.yaw = Math.atan2(Math.sin(view.yaw), Math.cos(view.yaw)); goal.yaw = 0; };
  $('tilt').onclick = () => pitch(goal.pitch > .1 ? 0 : 1);
  $('whole').onclick = () => { unlock(); Object.assign(goal, home); $('tilt').setAttribute('aria-pressed', true); };
  const map = $('map'), P = new Map(); let moved = 0, two = null, spin = false;
  const unlock = () => { if (lock) { lock = false; render(); } };
  const clampXY = () => { goal.x = Math.min(40000, Math.max(-125000, goal.x)); goal.y = Math.min(90000, Math.max(-160000, goal.y)); };
  const pan = (ax, ay, bx, by) => { const a = scene.pick(ax, ay), A = a && { ...a }, b = scene.pick(bx, by); if (!A || !b) return; const dx = A.x - b.x, dy = A.y - b.y; if (Math.hypot(dx, dy) > view.dist) return; goal.x = view.x += dx; goal.y = view.y += dy; clampXY(); scene.nudge(); };
  let pressed = null; // a label under the finger: opens on a tap, but never blocks a drag or pinch
  const down = e => { if (e.target !== map) { e.preventDefault(); } if (!P.size) pressed = e.target.closest('#labels button'); map.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size === 1) { moved = 0; spin = e.button === 2 || e.ctrlKey || e.shiftKey; } else moved = 99; two = null; map.classList.add('drag'); };
  map.addEventListener('pointerdown', down); $('labels').addEventListener('pointerdown', down);
  for (const g of ['gesturestart', 'gesturechange']) document.addEventListener(g, e => e.preventDefault()); // iOS page zoom
  map.addEventListener('pointermove', e => {
    const o = P.get(e.pointerId); if (!o) return; const n = [e.clientX, e.clientY]; moved += Math.hypot(n[0] - o[0], n[1] - o[1]);
    if (P.size === 1) { if (moved > 6) { if (spin) { goal.yaw -= (n[0] - o[0]) * .006; pitch(goal.pitch - (n[1] - o[1]) * .005); } else { unlock(); pan(...o, ...n); } P.set(e.pointerId, n); } return; }
    P.set(e.pointerId, n); const [a, b] = [...P.values()], q = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), r: Math.atan2(b[1] - a[1], b[0] - a[0]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 };
    if (two) {
      const tw = Math.atan2(Math.sin(q.r - two.r), Math.cos(q.r - two.r)), dz = Math.abs(Math.log(q.d / two.d)), dy = q.y - two.y;
      two.turn = (two.turn || 0) + tw; two.z = (two.z || 0) + dz; two.v = (two.v || 0) + dy; q.turn = two.turn; q.z = two.z; q.v = two.v;
      zoom(two.d / q.d); if (Math.abs(q.turn) > .12) goal.yaw += tw;
      if (Math.abs(q.v) > 24 && q.z < .12 && Math.abs(q.turn) < .12) pitch(goal.pitch - dy * .006); else if (q.z > .05 || Math.abs(q.x - two.x) > 1) { unlock(); pan(two.x, two.y, q.x, q.y); }
    } two = q;
  });
  const lift = e => { if (!P.delete(e.pointerId)) return; two = null; if (!P.size) map.classList.remove('drag'); if (e.type === 'pointerup' && moved < 7 && !P.size) tap(e.clientX, e.clientY); };
  map.addEventListener('pointerup', lift); map.addEventListener('pointercancel', lift); map.addEventListener('contextmenu', e => e.preventDefault());
  map.addEventListener('wheel', e => {
    e.preventDefault(); const f = Math.exp(Math.max(-60, Math.min(60, e.deltaMode ? e.deltaY * 16 : e.deltaY)) * (e.ctrlKey ? .01 : .0035)), p = scene.pick(e.clientX, e.clientY), d = goal.dist; zoom(f);
    if (p && !lock) { const k = 1 - goal.dist / d; goal.x += (p.x - goal.x) * k; goal.y += (p.y - goal.y) * k; clampXY(); }
  }, { passive: false });
  map.addEventListener('keydown', e => {
    const s = goal.dist * .08, c = Math.cos(goal.yaw), n = Math.sin(goal.yaw), mv = (x, y) => { unlock(); goal.x += (x * c - y * n) * s; goal.y += (x * n + y * c) * s; clampXY(); };
    const f = { ArrowLeft: () => mv(-1, 0), ArrowRight: () => mv(1, 0), ArrowUp: () => mv(0, 1), ArrowDown: () => mv(0, -1), '+': () => zoom(.8), '=': () => zoom(.8), '-': () => zoom(1.25), q: () => (goal.yaw += .2), e: () => (goal.yaw -= .2) }[e.key]; if (f) { e.preventDefault(); f(); }
  });
  function trainAt(x, y, reach) {
    let hit = null;
    for (const tr of shown) for (const o of [-.45, -.22, 0, .22, .45]) { const q = scene.at(tr.shape, tr.s + o * (tr.len || 200)), s = scene.project(q.x, 0, q.z), d = Math.hypot(s.x - x, s.y - y); if (d < (hit ? hit.d : reach)) hit = { d, id: tr.id }; }
    return hit;
  }
  map.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !P.size) map.style.cursor = trainAt(e.clientX, e.clientY, 24) ? 'pointer' : ''; });
  function tap(x, y) {
    if (pressed && !picking) return pressed.isConnected && pressed.act();
    if (picking) { const p = scene.pick(x, y); if (p) { picking = false; here({ ...p }); } return; }
    const tr = trainAt(x, y, phone.matches ? 34 : 24); let best = tr ? [tr.d, () => toTrain(tr.id)] : [30, null];
    for (const k of order) { const s = scene.station(k), d = Math.hypot(s.x - x, s.y - y) + 8 + (view.dist < limit[k] ? 0 : 8); if (d < best[0]) best = [d, () => toStation(k)]; }
    best[1]?.();
  }

  /* ---------- labels ---------- */
  const labels = $('labels'), tags = {};
  const places = [['Philadelphia', -92000, -79000], ['Pine Barrens', -45000, -108000], ['Staten Island', -8000, -16500], ['Manhattan', 8200, 5500], ['Atlantic Ocean', 17000, -62000, 'river'], ['Hudson River', 14500, 36000, 'river'], ['Raritan Bay', -8500, -27500, 'river'], ['Delaware River', -78000, -61000, 'river'], ['Harriman State Park', -8500, 57000], ['Delaware Water Gap', -91000, 28000]].map(([t, x, y, c]) => { const el = document.createElement('i'); el.textContent = t; if (c) el.className = c; labels.append(el); return { el, x, y }; });
  const ends = new Set(PT.flatMap(p => [p.k[0], p.k.at(-1)]));
  const limit = order.map(k => MAJOR.includes(ST[k].name) ? Infinity : ST[k].lines.length > 1 || ends.has(k) ? 85000 : 42000); // how far out each name still shows
  const major = k => { const i = MAJOR.indexOf(ST[k].name); return i < 0 ? 99 - ST[k].lines.length : i; };
  for (const k of order) { const b = document.createElement('button'); b.innerHTML = `${ST[k].name}${dots(k)}`; b.act = () => toStation(k); b.onclick = e => e.detail || b.act(); labels.append(b); tags[k] = b; }
  const pills = new Map(); // one floating pill per train: where it is, or how far to its next stop
  function pill(id) { let el = pills.get(id); if (!el) { el = document.createElement('button'); el.className = 'pill'; el.act = () => toTrain(id); el.onclick = e => e.detail || el.act(); labels.append(el); pills.set(id, el); } return el; }
  const rank = [...order].sort((a, b) => major(a) - major(b));
  const size = new Map(), dim = el => { let s = size.get(el); if (!s) { s = [el.offsetWidth, el.offsetHeight]; if (s[0]) size.set(el, s); } return s; };
  document.fonts?.ready.then(() => size.clear());
  let solid = []; // panel and buttons: labels keep clear of them
  function drawLabels(f) {
    const boxes = [...solid], put = (el, must, ...spots) => { // take the first spot that is clear
      const [w, h] = dim(el), free = ([x, y]) => x > 2 && x + w < innerWidth - 2 && !boxes.some(b => x < b[2] + 3 && x + w > b[0] - 3 && y < b[3] + 2 && y + h > b[1] - 2);
      const at = spots.find(free) || (must && spots[0]); el.style.visibility = at ? 'visible' : 'hidden';
      if (at) { boxes.push([at[0], at[1], at[0] + w, at[1] + h]); el.style.transform = `translate(${at[0].toFixed(1)}px,${at[1].toFixed(1)}px)`; }
    };
    const hide = el => (el.style.visibility = 'hidden');
    const live = new Set(shown.map(x => x.id)); for (const [id, el] of pills) if (!live.has(id)) { size.delete(el); el.remove(); pills.delete(id); }
    const mine = f && shown.find(x => x.id === f.id), placePill = x => {
      const q = scene.at(x.shape, x.s), s = scene.project(q.x, 0, q.z), on = x === mine; if (!s.on || (!on && view.dist > 16000)) { const el = pills.get(x.id); return el && hide(el); }
      const el = pill(x.id), d = PT[x.k].d[x.next] - x.s, name = ST[PT[x.k].k[x.next]].name, t = (on ? 'Tracking: ' : '') + (d < 100 ? 'At ' + name : `${name}<small> · ${(d / 1609.34).toFixed(1)} mi</small>`);
      if (el._t !== t) { el._t = t; el.innerHTML = t; size.delete(el); } el.classList.toggle('on', on);
      const [w] = dim(el); put(el, on, [s.x - w / 2, s.y - 50], [s.x - w / 2, s.y + 20]);
    };
    if (mine) placePill(mine);
    const focus = mode.name === 'station' ? mode.id : null;
    for (const k of focus !== null ? [focus, ...rank.filter(x => x !== focus)] : rank) { if (view.dist > limit[k] && k !== focus) { hide(tags[k]); continue; } const s = scene.station(k); tags[k].classList.toggle('on', k === focus); const [w] = dim(tags[k]); s.on ? put(tags[k], k === focus, [s.x + 15, s.y - 16], [s.x - w / 2, s.y + 14], [s.x - w / 2, s.y - 46], [s.x - 15 - w, s.y - 16]) : hide(tags[k]); }
    for (const x of shown) if (x !== mine) placePill(x);
    for (const p of places) { const s = scene.project(p.x, 0, -p.y); s.on && view.dist > 12000 ? put(p.el, false, [s.x - dim(p.el)[0] / 2, s.y - 12]) : hide(p.el); }
  }

  /* ---------- frame ---------- */
  function layout() { scene.resize(); const r = $('panel').getBoundingClientRect(); solid = [r, ...[...$('tools').children, $('dock')].map(b => b.getBoundingClientRect())].map(b => [b.left, b.top, b.right, b.bottom]); phone.matches ? scene.pad(0, Math.min(innerHeight * .46, r.height) / 2) : scene.pad(innerWidth > 900 ? (r.right) / 2 : r.right / 3, 0); }
  addEventListener('resize', layout);
  // #c=x,y,distance,turn,tilt remembers the camera in the address, as Subwaze does
  const cam = /^#c=([-\d.,]+)$/.exec(location.hash)?.[1].split(',').map(Number);
  const wide = innerWidth / innerHeight, home = phone.matches ? { x: -27000, y: 6000, dist: 235000, yaw: 0, pitch: .3 } : { x: -31000, y: 1500, dist: Math.min(230000, Math.max(150000, 165000 / (.66 * (innerWidth - 360) / innerHeight))), yaw: 0, pitch: .55 };
  Object.assign(goal, cam?.length === 5 && cam.every(Number.isFinite) ? { x: cam[0], y: cam[1], dist: cam[2], yaw: cam[3], pitch: cam[4] } : home); zoom(1); pitch(goal.pitch); clampXY(); Object.assign(view, goal);
  let hashAt = 0, hash = ''; const top = (() => { try { return self === self.top; } catch { return false; } })();

  const pos = new Map(); let shown = [], last = performance.now(), tick = 0;
  let slow = 0;
  function frame(ms) {
    requestAnimationFrame(frame); const dt = Math.min(.1, (ms - last) / 1000); last = ms;
    slow = dt > .034 ? slow + 1 : Math.max(0, slow - 2); if (slow > 45) { slow = -1e9; scene.lighter(); } // older phones: fewer pixels, smoother motion
    const t = calm.matches ? Math.floor(now() / 5) * 5 : now(), follow = tracked && !done(tracked) ? tracked.id : null;
    if (ms - tick > 1000) { tick = ms; refresh(); resolve(); render(); }
    shown = []; const seen = new Set();
    for (const tr of tracked && !done(tracked) && visible(tracked, t) && !trains.some(x => x.id === tracked.id) ? [...trains, tracked] : trains) {
      if (!visible(tr, t)) continue; const l = spot(tr, t), want = l.s; let s = pos.get(tr.id);
      if (s === undefined || Math.abs(want - s) > 5000 || calm.matches) s = want; else if (want > s) s += (want - s) * Math.min(1, dt * 1.6); // never roll backwards when a report slips
      pos.set(tr.id, s); seen.add(tr.id); shown.push({ id: tr.id, k: tr.k, shape: PT[tr.k].s, line: tr.line, s, mine: tr.id === follow, next: l.next });
    }
    for (const id of pos.keys()) if (!seen.has(id)) pos.delete(id);
    const f = follow && shown.find(x => x.id === follow), q = f && scene.at(f.shape, f.s);
    if (q && lock) { goal.x = q.x; goal.y = -q.z; }
    const line = mode.line; scene.mark(q && { ...q, t: calm.matches ? 0 : ms / 1000 });
    scene.frame(dt, line ? shown.filter(x => x.line === line || x.id === follow) : shown, mode.name === 'station' ? mode.id : null, calm.matches);
    drawLabels(f);
    if (top && ms - hashAt > 700) { hashAt = ms; const h = `#c=${Math.round(view.x)},${Math.round(view.y)},${Math.round(view.dist)},${view.yaw.toFixed(3)},${view.pitch.toFixed(3)}`; if (h !== hash) { hash = h; try { history.replaceState(null, '', h); } catch {} } }
  }
  pullAlerts(); refresh(); resolve(); render(true); layout(); requestAnimationFrame(frame); pull();
}
start().catch(e => { console.error(e); $('view').innerHTML = '<p class="note">The map could not load. Reload the page to try again. It needs a browser with WebGL turned on.</p>'; $('status').textContent = 'Not loaded'; });
