import { createScene, along } from './scene.js';
import { LINES, scheduled, reconstruct, locate, visible, options, nyTime } from './trains.js';
import { poll, alerts } from './feed.js';

const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const $ = id => document.getElementById(id), now = () => Date.now() / 1000;
const calm = matchMedia('(prefers-reduced-motion: reduce)'), phone = matchMedia('(max-width:720px)');
const clock = t => new Date(t * 1000).toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });
const mins = s => s < 45 ? 'Now' : `${Math.max(1, Math.floor(s / 60))}<small> min</small>`;
const style = line => { const [a, b] = LINES[line].colors; return `style="--c1:${a}${b ? `;--c2:${b}` : ''}${line === 'NWK_WTC' ? ';--on:#fff' : ''}"`; };

/* ---------- load ---------- */
let bytes = 0;
async function load(name) {
  const r = await fetch(`data/${name}.json`); if (!r.ok) throw new Error(name);
  const parts = [], rd = r.body.getReader();
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); bytes += value.length; const el = $('load'); if (el) el.textContent = Math.round(bytes / 1024) + ' KB'; }
  return JSON.parse(await new Blob(parts).text());
}
async function start() {
  const [net, ground, streets, buildings] = await Promise.all(['network', 'ground', 'streets', 'buildings'].map(load));
  const ST = net.stations, seqs = Object.fromEntries(Object.entries(net.paths).map(([k, p]) => [k, p.seq]));
  const scene = createScene($('map'), net, { ground, streets, buildings }), { view, goal } = scene;
  const end = tr => ST[seqs[tr.path].at(-1)].name, dest = tr => end(tr) + (tr.line === 'JSQ_33_HOB' ? ' via Hoboken' : '');

  /* ---------- trains: live when a feed answers, otherwise the typical timetable ---------- */
  let live = [], events = null, liveAt = 0, sched = [], schedAt = 0, trains = [], future = [];
  function refresh() {
    const t = now();
    if (t - schedAt > 60) { sched = scheduled(t - 60, t + 7200); schedAt = t; }
    const on = events && t - liveAt < 120;
    if (on) {
      live = reconstruct(events, seqs, t, live);
      const last = {}; for (const x of live) last[x.path] = Math.max(last[x.path] ?? 0, x.v);
      future = live.concat(sched.filter(x => x.v > Math.max(last[x.path] ?? 0, t) + 240)); trains = live;
    } else { live = []; future = trains = sched; }
    const s = $('status'); s.classList.toggle('live', !!on); $('state').textContent = on ? 'Live' : 'Estimated';
    $('clock').innerHTML = `<b>${clock(t).replace(' ', '</b> <span>')}</span>`;
    $('date').textContent = new Date(t * 1000).toLocaleDateString('en-US', { timeZone: 'America/New_York', weekday: 'long', month: 'long', day: 'numeric' });
  }
  async function pull() {
    const e = document.hidden ? null : await poll();
    if (e) { events = e; liveAt = now(); refresh(); }
    setTimeout(pull, events && now() - liveAt < 120 ? 15000 : 45000);
  }

  let notices = null;
  // The tracked train outlives the panel view: it stays marked while you look at other things, and across a reload.
  let tracked = null;
  try { const k = JSON.parse(localStorage.getItem('pathwaze-track')); if (seqs[k.path] && k.arr.length === seqs[k.path].length && k.arr.at(-1) > now()) tracked = k; } catch {}
  const keep = () => { try { tracked ? localStorage.setItem('pathwaze-track', JSON.stringify(tracked)) : localStorage.removeItem('pathwaze-track'); } catch {} };
  function resolve() { // the feed has no train numbers, so match again by path and timing if the id is gone
    if (!tracked) return;
    const same = future.find(x => x.id === tracked.id) || future.filter(x => x.path === tracked.path && Math.abs(x.v - tracked.v) < 300).sort((a, b) => Math.abs(a.v - tracked.v) - Math.abs(b.v - tracked.v))[0];
    tracked.lost = !same; if (same) tracked = { ...same, lost: false }; keep();
  }
  const done = tr => now() > tr.arr.at(-1) + 40;
  async function pullAlerts() { if (!document.hidden) notices = await alerts(); setTimeout(pullAlerts, notices ? 60000 : 300000); }

  /* ---------- views ---------- */
  const box = $('view');
  let mode = { name: 'home' }, from = 'HOB', to = 'WTC', html = '', lock = false, picking = false;
  try { const s = JSON.parse(localStorage.getItem('pathwaze-trip')); if (ST[s[0]] && ST[s[1]]) [from, to] = s; } catch {}
  const order = ['NWK', 'HAR', 'JSQ', 'GRV', 'EXP', 'WTC', 'NEW', 'HOB', 'CHR', '09S', '14S', '23S', '33S'];
  const pickList = (id, v) => `<select id="${id}">${order.map(k => `<option value="${k}"${k === v ? ' selected' : ''}>${ST[k].name}</option>`).join('')}</select>`;
  const back = '<button class="link" data-go="home" data-k="back">All lines</button>';
  const trainRow = (tr, i, t, first) => `<button class="row${first ? ' hero' : ''}" data-train="${tr.id}" data-k="t${tr.id}" ${style(tr.line)}><s></s><span><b>${dest(tr)}</b><small>${clock(tr.arr[i])}${live.length && !tr.live ? ', estimated' : ''}</small></span><em>${mins((i ? tr.arr[i] : tr.dep[0]) - t)}</em></button>`;
  const ALIAS = { '33S': 'herald square midtown', '23S': 'chelsea flatiron', '14S': 'union square', '09S': 'ninth greenwich village', CHR: 'west village', WTC: 'wtc lower manhattan oculus', NWK: 'penn station', JSQ: 'jsq jersey city', GRV: 'jersey city', EXP: 'jersey city', NEW: 'jersey city pavonia', HOB: 'terminal' };
  const serves = Object.fromEntries(order.map(k => [k, Object.keys(LINES).filter(l => l !== 'JSQ_33_HOB' && seqs[l + ':NY'].includes(k))]));
  const dots = k => `<span class="dots">${serves[k].map(l => `<u style="background:${LINES[l].colors[0]}"></u>`).join('')}</span>`;
  const lineRow = (k, run) => { const n = run.filter(x => x.line === k).length; return `<div class="line${n ? '' : ' idle'}" data-hl="${k}" ${style(k)}><button data-line="${k}" data-k="l${k}"><b>${LINES[k].name}</b><span>${n ? `${n} train${n === 1 ? '' : 's'}` : 'None now'}</span></button>${strip(k)}</div>`; };
  // each line drawn as a strip, stations at their true spacing, with its trains moving along it
  const span = path => { const a = scene.paths[path].at; return [a[0], a.at(-1) - a[0]]; };
  const strip = k => { const at = scene.paths[k + ':NY'].at, [a, L] = span(k + ':NY'); return `<div class="strip" data-strip="${k}">${at.map(s => `<i style="left:${((s - a) / L * 100).toFixed(2)}%"></i>`).join('')}</div>`; };
  function moveStrips() {
    for (const el of box.querySelectorAll('[data-strip]')) {
      const m = el._m ||= new Map(), here = new Set();
      for (const x of shown) if (x.line === el.dataset.strip) {
        const ny = x.path.endsWith('NY'), [a, L] = span(x.path), f = Math.min(1, Math.max(0, (x.s - a) / L)); here.add(x.id);
        let b = m.get(x.id); if (!b) { b = document.createElement('button'); b.className = ny ? 'ny' : 'nj'; b.dataset.train = x.id; b.dataset.k = 'm' + x.id; el.append(b); m.set(x.id, b); }
        b.style.left = ((ny ? f : 1 - f) * 100).toFixed(2) + '%'; b.classList.toggle('on', !!tracked && tracked.id === x.id);
        const name = `Track the train to ${ST[seqs[x.path].at(-1)].name}, next stop ${ST[seqs[x.path][x.next]].name}`; if (b.title !== name) { b.title = name; b.setAttribute('aria-label', name); }
      }
      for (const [id, b] of m) if (!here.has(id)) { b.remove(); m.delete(id); }
    }
  }
  const headline = n => `<h2 id="count"><b>${n}</b> train${n === 1 ? '' : 's'} running now</h2>`;
  const tripForm = () => `<div class="trip"><label>From${pickList('from', from)}</label><label>To${pickList('to', to)}</label>
        <button id="swap" aria-label="Swap from and to"><svg width="18" height="22" viewBox="0 0 18 22" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 20V3M1 7l4-4 4 4M13 2v17M9 15l4 4 4-4"/></svg></button></div>`;
  const PATH_ALERTS = '<a href="https://www.panynj.gov/path/en/alerts.html">Check PATH service alerts</a>';
  const set = (el, h) => { if (el._h !== h) { el._h = h; el.innerHTML = h; } };
  function page() { // the headline under the map and the alert strip above it
    const n = trains.filter(x => visible(x, now())).length, on = !!live.length;
    set($('lead'), phone.matches ? '' : `<p><span class="tag${on ? '' : ' est'}">${on ? 'Live' : 'Estimated'}</span>${on ? `Updated ${clock(liveAt)}` : 'From the usual timetable'}</p>${headline(n)}<p>${n ? 'Tap any train to track it, or a station to see what’s coming.' : 'Tap a station to see what’s coming.'}</p>`);
    set($('news'), !notices ? PATH_ALERTS : notices.length ? `<button data-go="alerts"><b>${notices.length} alert${notices.length === 1 ? '' : 's'}</b><span>${esc(notices[0].title || notices[0].text)}</span></button>` : '<span>No service alerts</span>');
  }
  const VIEWS = {
    home(t) {
      const running = trains.filter(x => visible(x, t));
      const words = $('q').value.toLowerCase().trim().split(/\s+/).filter(Boolean), hit = x => words.every(w => x.toLowerCase().includes(w));
      if (words.length) {
        const st = order.filter(k => hit(ST[k].name + ' ' + (ALIAS[k] || ''))), ln = Object.keys(LINES).filter(k => hit(LINES[k].name + ' ' + LINES[k].short));
        return st.map(k => `<button class="row find" data-stop="${k}" data-k="f${k}">${dots(k)}<b>${ST[k].name}</b></button>`).join('') + ln.map(k => lineRow(k, running)).join('') || '<p class="note">No PATH station or line matches that.</p>';
      }
      return (phone.matches ? headline(running.length) : '') + '<section class="card"><h2>Lines</h2>' +
        Object.keys(LINES).filter(k => k !== 'JSQ_33_HOB' || running.some(x => x.line === k)).map(k => lineRow(k, running)).join('') +
        `</section><section class="card navy"><h2>Plan a trip</h2>${tripForm()}<button class="act red" data-go="trip" data-k="plan">See trains</button></section>`;
    },
    alerts() { return `${back}<h2>Service alerts</h2>` + ((notices || []).map(n => `<article><b>${esc(n.title || n.text)}</b>${n.title && n.text ? `<p>${esc(n.text)}</p>` : ''}${n.at ? `<small>${clock(n.at / 1000)}</small>` : ''}</article>`).join('') || (notices ? '<p class="note">No service alerts right now.</p>' : `<p class="note">Alerts can’t be loaded here at the moment. ${PATH_ALERTS}</p>`)); },
    station(t) {
      const k = mode.id, by = { NY: [], NJ: [] };
      for (const tr of future) { const i = seqs[tr.path].indexOf(k); if (i >= 0 && i < tr.arr.length - 1 && (i ? tr.dep[i] : tr.dep[0]) > t) by[tr.path.split(':')[1]].push([tr, i]); }
      const list = d => by[d].sort((a, b) => a[0].arr[a[1]] - b[0].arr[b[1]]).slice(0, 5).map(([tr, i], n) => trainRow(tr, i, t, !n)).join('') || '<p class="note">Nothing due in the next two hours.</p>';
      const ends = { NWK: 'NY', JSQ: 0, HOB: 0, WTC: 'NJ', '33S': 'NJ' }[k];
      return `<div class="bar">${back}<button class="link" data-from="${k}" data-k="dir">Trip from here</button></div><h2>${ST[k].name}</h2>` +
        (ends === 'NJ' ? '' : `<h3>Toward Manhattan</h3>${list('NY')}`) + (ends === 'NY' ? '' : `<h3>Toward New Jersey</h3>${list('NJ')}`);
    },
    line(t) {
      const on = trains.filter(x => x.line === mode.line && visible(x, t)), group = d => on.filter(x => x.path.endsWith(d)).sort((a, b) => b.v - a.v).map(tr => {
        const l = locate(tr, t); return `<button class="row" data-train="${tr.id}" data-k="t${tr.id}"><s ${style(tr.line)}></s><span><b>${l.stopped ? 'At' : 'Next stop'} ${ST[seqs[tr.path][l.next]].name}</b><small>To ${end(tr)}, ${clock(tr.arr.at(-1))}</small></span><span class="go">Track</span></button>`; }).join('') || '<p class="note">No trains running this way.</p>';
      return `${back}<h2>${LINES[mode.line].name}</h2><h3>Toward Manhattan</h3>${group('NY')}<h3>Toward New Jersey</h3>${group('NJ')}`;
    },
    train(t) {
      const tr = tracked; if (!tr) return `${back}<p class="note">Tap a train on the map to track it.</p>`;
      const seq = seqs[tr.path], last = seq.length - 1;
      if (done(tr)) return `${back}<h2>Arrived at ${end(tr)}</h2><p class="note">This train has finished its trip.</p>`;
      const l = locate(tr, t), nx = l.next, wait = !visible(tr, t), away = Math.round((l.stopped && !wait ? tr.dep[nx] : tr.arr[nx]) - t);
      const time = away < 0 ? 'Now' : away < 60 ? `${away}<small> sec</small>` : `${Math.floor(away / 60)}<small> min</small> ${String(away % 60).padStart(2, '0')}<small> sec</small>`;
      return `<div class="bar">${back}<button class="link" data-untrack data-k="untrack">Stop tracking</button></div><h2>To ${dest(tr)}</h2>
        <div id="card" ${style(tr.line)}><p><span>${wait ? 'Leaves' : l.stopped && nx < last ? 'Leaving' : l.stopped ? 'At' : 'Next stop'}<b>${ST[seq[nx]].name}</b></span><em>${l.stopped && nx === last ? 'Here' : time}</em></p>
        <div class="run"><i style="width:${((nx === last && l.stopped ? last : l.leg + l.f) / last * 100).toFixed(1)}%"></i></div></div>
        ${tr.lost ? '<p class="note">This train dropped out of the live feed. Times are from its last report.</p>' : ''}
        ${lock ? '' : '<button class="act" data-lock data-k="lock">Center on this train</button>'}
        <ol class="stops" ${style(tr.line)}>${seq.map((k, i) => `<li class="${i < nx ? 'past' : i === nx ? 'next' : ''}"><button class="link" data-stop="${k}" data-k="s${k}">${ST[k].name}</button><span>${i > nx ? Math.max(1, Math.round((tr.arr[i] - t) / 60)) + ' min, ' : ''}${clock(tr.arr[i])}</span></li>`).join('')}</ol>`;
    },
    trip(t) {
      const opts = from === to ? [] : options(future, seqs, from, to, t);
      return `${back}<h2>Plan a trip</h2>${tripForm()}` + (from === to ? '<p class="note">Pick two different stations.</p>' : opts.map(legs => {
        const a = legs[0].dep, b = legs.at(-1).arr;
        return `<button class="opt" data-train="${legs[0].train.id}" data-k="o${a}"><span class="bar"><b>${clock(a)} to ${clock(b)}</b><span>${Math.round((b - a) / 60)} min</span></span>` +
          legs.map((l, i) => `<span class="leg"><s ${style(l.train.line)}></s><span>${i ? 'Change at' : 'Board at'} ${ST[l.from].name}, ${clock(l.dep)}<br>${dest(l.train)} train to ${ST[l.to].name}, ${clock(l.arr)}</span></span>`).join('') + '</button>';
      }).join('') || '<p class="note">No trains found in the next two hours.</p>') + '<p class="note">Changes allow two minutes to reach the next train.</p>';
    },
    about() {
      const on = trains === live && live.length;
      return `${back}<h2>${on ? 'Live trains' : 'Estimated trains'}</h2><p class="note">${on
        ? 'Arrival times come from the Port Authority. PATH does not publish train positions, so each train is placed between stations from its next arrival time. Distances on the map are along the track.'
        : 'The live PATH feed can’t be reached from this page, so trains follow PATH’s typical timetable. Expect real trains to differ by several minutes, and more during delays.'}</p>
        <p class="note">Inspired by <a href="https://subwaze.io/">Subwaze</a>. Tunnel depths are approximate and drawn seven times deeper than life. Not affiliated with the Port Authority or PATH. Map data © OpenStreetMap contributors, Overture Maps Foundation.</p>`;
    },
  };
  function render(top, fresh) {
    const bar = $('track'), show = tracked && mode.name !== 'train' && !done(tracked); bar.hidden = !show;
    if (show) { const l = locate(tracked, now()), t = `To ${end(tracked)}<small>${l.stopped ? 'At' : 'Next stop'} ${ST[seqs[tracked.path][l.next]].name}, ${clock(tracked.arr[l.next])}</small>`; if (bar._t !== t) { bar._t = t; $('trackgo').innerHTML = t; bar.style = `--c1:${LINES[tracked.line].colors[0]}${tracked.line === 'NWK_WTC' ? ';--on:#fff' : ''}`; } }
    page(); let h = VIEWS[mode.name](now()); if (!h.includes('class="card')) h = `<section class="card">${h}</section>`; if (h === html) return;
    const a = document.activeElement; if (!top && a?.tagName === 'SELECT' && box.contains(a)) return; // don't close an open list
    const k = box.contains(a) && (a.dataset.k || a.id); html = h; box.innerHTML = h;
    if (k && !fresh) (box.querySelector(`[data-k="${CSS.escape(k)}"]`) || $(k))?.focus({ preventScroll: true });
  }
  function go(name, o = {}) {
    mode = { name, ...o }; lock = name === 'train'; scene.highlight(name === 'train' ? tracked?.line : mode.line);
    $('panel').classList.remove('min'); $('panel').classList.toggle('home', name === 'home'); $('status').setAttribute('aria-expanded', name === 'about'); render(true, true); $('panel').scrollTop = 0; layout();
    for (const b of $('menu').children) b.toggleAttribute('aria-current', b.dataset.go === name || (b.dataset.go === 'home' && name === 'line'));
  }
  function clearSearch() { $('q').value = ''; $('q').blur(); }
  function toStation(k) { clearSearch(); go('station', { id: k }); fly(ST[k].x, ST[k].y, Math.min(goal.dist, 2600)); }
  function toTrain(id) {
    const tr = future.find(x => x.id === id) || (tracked?.id === id && tracked); if (!tr) return;
    clearSearch(); tracked = { ...tr, lost: false }; keep(); go('train'); goal.dist = Math.min(goal.dist, 1700);
    if (!visible(tr, now())) { const o = ST[seqs[tr.path][0]]; fly(o.x, o.y); } // not out yet: wait at its first station
  }
  function untrack() { tracked = null; keep(); if (mode.name === 'train') go('home'); else render(); }
  $('trackgo').onclick = () => tracked && toTrain(tracked.id); $('trackx').onclick = untrack;
  const fly = (x, y, d) => { goal.x = x; goal.y = y; if (d) goal.dist = d; };
  const near = p => order.map(k => [Math.hypot(ST[k].x - p.x, ST[k].y - p.y), k]).sort((a, b) => a[0] - b[0])[0];
  function hint(t, ms) { const h = $('hint'); h.textContent = t; h.hidden = !t; clearTimeout(hint.t); if (ms) hint.t = setTimeout(() => (h.hidden = true), ms); }
  function here(p) {
    const [d, k] = near(p); scene.you(p); toStation(k); fly((p.x + ST[k].x) / 2, (p.y + ST[k].y) / 2, Math.min(16000, Math.max(1800, d * 2.4)));
    hint(d < 25000 ? `${ST[k].name} is ${(d / 1609).toFixed(1)} miles away in a straight line` : 'You’re a long way from PATH', 6000);
  }
  function locateMe() {
    const manual = () => { picking = true; hint('Tap the map where you are'); if (phone.matches) { $('panel').classList.add('min'); layout(); } };
    if (!navigator.geolocation) return manual();
    navigator.geolocation.getCurrentPosition(g => here({ x: (g.coords.longitude - net.origin[1]) * 111320 * Math.cos(net.origin[0] * Math.PI / 180), y: (g.coords.latitude - net.origin[0]) * 110950 }), manual, { timeout: 8000 });
  }
  box.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.go) { go(d.go); }
    else if (d.train) toTrain(d.train); else if (d.stop) toStation(d.stop);
    else if (d.line) { clearSearch(); go('line', { line: d.line }); }
    else if ('untrack' in d) untrack();
    else if (d.from) { from = d.from; if (to === from) to = from === 'WTC' ? '33S' : 'WTC'; save(); go('trip'); }
    else if ('lock' in d) { lock = true; render(); }
    else if (b.id === 'swap') { [from, to] = [to, from]; save(); render(true); }
  });
  const save = () => { try { localStorage.setItem('pathwaze-trip', JSON.stringify([from, to])); } catch {} };
  box.addEventListener('change', e => { if (e.target.id === 'from') from = e.target.value; if (e.target.id === 'to') to = e.target.value; save(); const id = e.target.id; render(true); $(id)?.focus({ preventScroll: true }); });
  $('near').onclick = locateMe;
  for (const id of ['top', 'ticker']) $(id).addEventListener('click', e => { const g = e.target.closest('[data-go]')?.dataset.go; if (g) { clearSearch(); go(g); } });
  const ROOT = document.documentElement, night = () => $('stage').classList.toggle('night', ROOT.dataset.theme === 'dark' || !!scene.underground());
  function theme(name) {
    ROOT.dataset.theme = name; scene.theme(name); night(); document.querySelector('meta[name=theme-color]').content = name === 'dark' ? '#0c0e14' : '#f4f3ef';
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

  /* ---------- map controls ---------- */
  const zoom = f => { goal.dist = Math.min(26000, Math.max(260, goal.dist * f)); };
  const pitch = p => { goal.pitch = Math.min(1.38, Math.max(0, p)); $('tilt').setAttribute('aria-pressed', goal.pitch > .1); };
  $('in').onclick = () => zoom(.6); $('out').onclick = () => zoom(1.65);
  $('north').onclick = () => { view.yaw = Math.atan2(Math.sin(view.yaw), Math.cos(view.yaw)); goal.yaw = 0; };
  $('tilt').onclick = () => pitch(goal.pitch > .1 ? 0 : 1);
  $('under').onclick = () => { const on = !scene.underground(); scene.underground(on); night(); $('under').setAttribute('aria-pressed', on); if (on && goal.pitch < 1.1) pitch(1.16); };
  let SX = 0, SY = 0; const XY = e => [e.clientX - SX, e.clientY - SY]; // window to map coordinates
  const map = $('map'), P = new Map(); let moved = 0, two = null, spin = false;
  const unlock = () => { if (lock) { lock = false; render(); } };
  const clampXY = () => { goal.x = Math.min(12000, Math.max(-13000, goal.x)); goal.y = Math.min(9000, Math.max(-9000, goal.y)); };
  const pan = (ax, ay, bx, by) => { const a = scene.pick(ax, ay), A = a && { ...a }, b = scene.pick(bx, by); if (!A || !b) return; const dx = A.x - b.x, dy = A.y - b.y; if (Math.hypot(dx, dy) > view.dist) return; goal.x = view.x += dx; goal.y = view.y += dy; clampXY(); scene.nudge(); };
  let pressed = null; // a label under the finger: opens on a tap, but never blocks a drag or pinch
  const down = e => { if (e.target !== map) { e.preventDefault(); } if (!P.size) pressed = e.target.closest('#labels button'); map.setPointerCapture(e.pointerId); P.set(e.pointerId, XY(e)); if (P.size === 1) { moved = 0; spin = e.button === 2 || e.ctrlKey || e.shiftKey; } else moved = 99; two = null; map.classList.add('drag'); };
  map.addEventListener('pointerdown', down); $('labels').addEventListener('pointerdown', down);
  for (const g of ['gesturestart', 'gesturechange']) document.addEventListener(g, e => e.preventDefault()); // iOS page zoom
  map.addEventListener('pointermove', e => {
    const o = P.get(e.pointerId); if (!o) return; const n = XY(e); moved += Math.hypot(n[0] - o[0], n[1] - o[1]);
    if (P.size === 1) { if (moved > 6) { if (spin) { goal.yaw -= (n[0] - o[0]) * .006; pitch(goal.pitch - (n[1] - o[1]) * .005); } else { unlock(); pan(...o, ...n); } P.set(e.pointerId, n); } return; }
    P.set(e.pointerId, n); const [a, b] = [...P.values()], q = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), r: Math.atan2(b[1] - a[1], b[0] - a[0]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 };
    if (two) {
      const tw = Math.atan2(Math.sin(q.r - two.r), Math.cos(q.r - two.r)), dz = Math.abs(Math.log(q.d / two.d)), dy = q.y - two.y;
      two.turn = (two.turn || 0) + tw; two.z = (two.z || 0) + dz; two.v = (two.v || 0) + dy; q.turn = two.turn; q.z = two.z; q.v = two.v;
      zoom(two.d / q.d); if (Math.abs(q.turn) > .12) goal.yaw += tw;
      if (Math.abs(q.v) > 24 && q.z < .12 && Math.abs(q.turn) < .12) pitch(goal.pitch - dy * .006); else if (q.z > .05 || Math.abs(q.x - two.x) > 1) { unlock(); pan(two.x, two.y, q.x, q.y); }
    } two = q;
  });
  const lift = e => { if (!P.delete(e.pointerId)) return; two = null; if (!P.size) map.classList.remove('drag'); if (e.type === 'pointerup' && moved < 7 && !P.size) tap(...XY(e)); };
  map.addEventListener('pointerup', lift); map.addEventListener('pointercancel', lift); map.addEventListener('contextmenu', e => e.preventDefault());
  map.addEventListener('wheel', e => {
    e.preventDefault(); const f = Math.exp(Math.max(-60, Math.min(60, e.deltaMode ? e.deltaY * 16 : e.deltaY)) * (e.ctrlKey ? .01 : .0035)), p = scene.pick(...XY(e)), d = goal.dist; zoom(f);
    if (p && !lock) { const k = 1 - goal.dist / d; goal.x += (p.x - goal.x) * k; goal.y += (p.y - goal.y) * k; clampXY(); }
  }, { passive: false });
  map.addEventListener('keydown', e => {
    const s = goal.dist * .08, c = Math.cos(goal.yaw), n = Math.sin(goal.yaw), mv = (x, y) => { unlock(); goal.x += (x * c - y * n) * s; goal.y += (x * n + y * c) * s; clampXY(); };
    const f = { ArrowLeft: () => mv(-1, 0), ArrowRight: () => mv(1, 0), ArrowUp: () => mv(0, 1), ArrowDown: () => mv(0, -1), '+': () => zoom(.8), '=': () => zoom(.8), '-': () => zoom(1.25), q: () => (goal.yaw += .2), e: () => (goal.yaw -= .2) }[e.key]; if (f) { e.preventDefault(); f(); }
  });
  function trainAt(x, y, reach) {
    let hit = null;
    for (const tr of shown) for (const o of [-110, -55, 0, 55, 110]) { const q = scene.at(tr.path, tr.s + o), s = scene.project(q.x, q.h, q.z), d = Math.hypot(s.x - x, s.y - y); if (d < (hit ? hit.d : reach)) hit = { d, id: tr.id }; }
    return hit;
  }
  map.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !P.size) map.style.cursor = trainAt(...XY(e), 24) ? 'pointer' : ''; });
  function tap(x, y) {
    if (pressed && !picking) return pressed.isConnected && pressed.act();
    if (picking) { const p = scene.pick(x, y); if (p) { picking = false; here({ ...p }); } return; }
    const tr = trainAt(x, y, phone.matches ? 34 : 24); let best = tr ? [tr.d, () => toTrain(tr.id)] : [30, null];
    for (const k of order) { const s = scene.station(k), d = Math.hypot(s.x - x, s.y - y) + 8; if (d < best[0]) best = [d, () => toStation(k)]; }
    best[1]?.();
  }

  /* ---------- labels ---------- */
  const labels = $('labels'), tags = {};
  const places = [['Newark', -9300, 1500], ['Kearny', -6200, 2700], ['Jersey City', 300, -1900], ['Hoboken', 2350, 1500], ['Lower Manhattan', 5300, -1500], ['Greenwich Village', 5900, 100], ['Chelsea', 4700, 2100], ['Hudson River', 3450, -350, 'river'], ['Hackensack River', -2700, 600, 'river']].map(([t, x, y, c]) => { const el = document.createElement('i'); el.textContent = t; if (c) el.className = c; labels.append(el); return { el, x, y }; });
  for (const k of order) { const b = document.createElement('button'); b.innerHTML = `${ST[k].name}${dots(k)}`; b.act = () => toStation(k); b.onclick = e => e.detail || b.act(); labels.append(b); tags[k] = b; }
  const pills = new Map(); // one floating pill per train: where it is, or how far to its next stop
  function pill(id) { let el = pills.get(id); if (!el) { el = document.createElement('button'); el.className = 'pill'; el.act = () => toTrain(id); el.onclick = e => e.detail || el.act(); labels.append(el); pills.set(id, el); } return el; }
  const rank = ['WTC', '33S', 'HOB', 'JSQ', 'NWK', 'EXP', 'NEW', 'GRV', 'CHR', '14S', 'HAR', '23S', '09S'];
  const size = new Map(), dim = el => { let s = size.get(el); if (!s) { s = [el.offsetWidth, el.offsetHeight]; if (s[0]) size.set(el, s); } return s; };
  document.fonts?.ready.then(() => size.clear());
  let solid = []; // panel and buttons: labels keep clear of them
  function drawLabels(f) {
    const boxes = [...solid], W = map.clientWidth, H = map.clientHeight, put = (el, must, ...spots) => { // take the first spot that is clear
      const [w, h] = dim(el), free = ([x, y]) => x > 2 && x + w < W - 2 && y > 2 && y + h < H - 2 && !boxes.some(b => x < b[2] + 3 && x + w > b[0] - 3 && y < b[3] + 2 && y + h > b[1] - 2);
      const at = spots.find(free) || (must && spots[0]); el.style.visibility = at ? 'visible' : 'hidden';
      if (at) { boxes.push([at[0], at[1], at[0] + w, at[1] + h]); el.style.transform = `translate(${at[0].toFixed(1)}px,${at[1].toFixed(1)}px)`; }
    };
    const hide = el => (el.style.visibility = 'hidden');
    const live = new Set(shown.map(x => x.id)); for (const [id, el] of pills) if (!live.has(id)) { size.delete(el); el.remove(); pills.delete(id); }
    const mine = f && shown.find(x => x.id === f.id), placePill = x => {
      const q = scene.at(x.path, x.s), s = scene.project(q.x, q.h, q.z), el = pill(x.id), on = x === mine; if (!s.on || (!on && view.dist > 7000)) return hide(el);
      const p = scene.paths[x.path], d = p.at[x.next] - x.s, name = ST[seqs[x.path][x.next]].name, t = (on ? 'Tracking: ' : '') + (d < 60 ? 'At ' + name : `${name}<small> · ${(d / 1609.34).toFixed(1)} mi</small>`);
      if (el._t !== t) { el._t = t; el.innerHTML = t; el.style.setProperty('--c1', LINES[x.line].colors[0]); el.style.setProperty('--on', x.line === 'NWK_WTC' ? '#fff' : '#0a0d1f'); size.delete(el); } el.classList.toggle('on', on);
      const [w] = dim(el); put(el, on, [s.x - w / 2, s.y - 50], [s.x - w / 2, s.y + 20]);
    };
    if (mine) placePill(mine);
    const focus = mode.name === 'station' && mode.id;
    for (const k of focus ? [focus, ...rank.filter(x => x !== focus)] : rank) { const s = scene.station(k); tags[k].classList.toggle('on', k === focus); const [w] = dim(tags[k]); s.on ? put(tags[k], k === focus, [s.x + 15, s.y - 16], [s.x - w / 2, s.y + 14], [s.x - w / 2, s.y - 46], [s.x - 15 - w, s.y - 16]) : hide(tags[k]); }
    for (const x of shown) if (x !== mine) placePill(x);
    for (const p of places) { const s = scene.project(p.x, 0, -p.y); s.on && view.dist > 1500 ? put(p.el, false, [s.x - dim(p.el)[0] / 2, s.y - 12]) : hide(p.el); }
  }

  /* ---------- frame ---------- */
  function layout() {
    const o = map.getBoundingClientRect(); SX = o.left; SY = o.top; scene.resize(); const r = $('panel').getBoundingClientRect();
    solid = [r, ...$('tools').children].map(b => { b = b.getBoundingClientRect?.() || b; return [b.left - SX, b.top - SY, b.right - SX, b.bottom - SY]; });
    phone.matches ? scene.pad(0, Math.min(innerHeight * .46, r.height) / 2) : scene.pad(0, 0);
  }
  addEventListener('resize', layout); phone.addEventListener('change', () => render(true)); new ResizeObserver(layout).observe($('stage'));
  // #c=x,y,distance,turn,tilt remembers the camera in the address, as Subwaze does
  const cam = /^#c=([-\d.,]+)$/.exec(location.hash)?.[1].split(',').map(Number);
  page(); const wide = map.clientWidth / map.clientHeight, home = { x: 2950, y: 250, dist: Math.min(21000, Math.max(7600, 7300 / (.66 * wide))), yaw: phone.matches ? 0 : -.22, pitch: phone.matches ? .55 : .86 };
  Object.assign(goal, cam?.length === 5 && cam.every(Number.isFinite) ? { x: cam[0], y: cam[1], dist: cam[2], yaw: cam[3], pitch: cam[4] } : home); zoom(1); pitch(goal.pitch); clampXY(); Object.assign(view, goal);
  let hashAt = 0, hash = ''; const top = (() => { try { return self === self.top; } catch { return false; } })();

  const pos = new Map(); let shown = [], last = performance.now(), tick = 0;
  let slow = 0;
  function frame(ms) {
    requestAnimationFrame(frame); const dt = Math.min(.1, (ms - last) / 1000); last = ms;
    slow = dt > .034 ? slow + 1 : Math.max(0, slow - 2); if (slow > 45) { slow = -1e9; scene.lighter(); } // older phones: fewer pixels, smoother motion
    const t = calm.matches ? Math.floor(now() / 5) * 5 : now(), follow = tracked && !done(tracked) ? tracked.id : null;
    if (ms - tick > 1000) { tick = ms; refresh(); resolve(); render(); moveStrips(); }
    shown = []; const seen = new Set();
    for (const tr of trains) {
      if (!visible(tr, t)) continue; const want = along(scene.paths[tr.path], tr, t); let s = pos.get(tr.id);
      if (s === undefined || Math.abs(want - s) > 900 || calm.matches) s = want; else if (want > s) s += (want - s) * Math.min(1, dt * 1.6); // never roll backwards when a prediction slips
      pos.set(tr.id, s); seen.add(tr.id); shown.push({ id: tr.id, path: tr.path, line: tr.line, s, follow, next: locate(tr, t).next });
    }
    for (const id of pos.keys()) if (!seen.has(id)) pos.delete(id);
    const f = follow && shown.find(x => x.id === follow), q = f && scene.at(f.path, f.s);
    if (q && lock) { goal.x = q.x; goal.y = -q.z; }
    const line = mode.line; scene.mark(q && { ...q, t: calm.matches ? 0 : ms / 1000 });
    scene.frame(dt, line ? shown.filter(x => x.line === line || x.id === follow) : shown, mode.name === 'station' && mode.id, calm.matches);
    drawLabels(f);
    if (top && ms - hashAt > 700) { hashAt = ms; const h = `#c=${Math.round(view.x)},${Math.round(view.y)},${Math.round(view.dist)},${view.yaw.toFixed(3)},${view.pitch.toFixed(3)}`; if (h !== hash) { hash = h; try { history.replaceState(null, '', h); } catch {} } }
  }
  pullAlerts(); refresh(); resolve(); render(true); layout(); requestAnimationFrame(frame); pull();
}
start().catch(e => { console.error(e); $('view').innerHTML = '<p class="card note">The map could not load. Reload the page to try again. It needs a browser with WebGL turned on.</p>'; $('state').textContent = 'Not loaded'; });
