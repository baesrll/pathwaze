// The stream view: the map and one big card, made to be broadcast. It moves from train to train by itself.
// On a tall screen everything sits in the upper part, leaving the bottom for a chat.
import { locate, visible } from './trains.js';
import { words } from './host.js';
import { reading } from './alerts.js';
import { LINES as SAID } from './lines.js';

const HOLD = 45, LONGEST = 80, WIDE = 14; // seconds on a train, at most on a train, and on the whole map
const FAR = ['NWK', 'HAR']; // too far west to be on screen during a game
const GAME = 300, FIRST_GAME = 140, NEWS = 14; // seconds between guessing games, before the first, and that an alert stays up
const URGENT = /delay|suspend|no (train )?service|not (running|operating)|single.?track|bypass|skipp|police|emergency|disabled|signal|switch problem|power|fire|injur|derail|crowd|out of service/i;
const ABOUT = { NWK_WTC: /NWK\W{0,5}WTC|WTC\W{0,5}NWK|newark\W{1,5}(to )?world trade/i, JSQ_33: /JSQ\W{0,5}33|33\w*\W{0,5}JSQ|journal sq\w*\W{1,5}(to )?33/i, HOB_33: /HOB\W{0,5}33|33\w*\W{0,5}HOB|hoboken\W{1,5}(to )?33/i, HOB_WTC: /HOB\W{0,5}WTC|WTC\W{0,5}HOB|hoboken\W{1,5}(to )?world trade/i };
const METRO = { MN_HUD: /hudson line\b/i, MN_HAR: /harlem line\b/i, MN_NH: /new haven line\b/i };
export const about = (a, metro) => { const s = `${a.title} ${a.text} ${a.lines || ''}`, hit = Object.entries(metro ? METRO : ABOUT).filter(([, r]) => r.test(s)); return hit.length === 1 ? hit[0][0] : null; }; // the one line an alert names
export const wholeLine = a => urgent(a) && !!about(a, true) && !/\d ?[ap]\.?m\.? train/i.test(`${a.title} ${a.text}`); // Metro-North posts every late train and all planned work: too much to interrupt for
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
  el.innerHTML = `<div class="air-flash"></div><i class="air-mark">A</i><i class="air-mark">B</i><div class="veil"></div><div class="air-top"><b class="air-brand">${app.logo}pathwaze</b><span class="air-tag"></span><time></time></div><section class="air-card" aria-live="off"></section>
    <p class="air-tap" hidden>Tap anywhere to turn the sound on</p>
    <div class="air-keys" role="group" aria-label="Stream controls"><button data-air="next">${icon('<path d="M4 4l8 6-8 6zM16 4v12"/>')}Next train</button><button data-air="auto"></button><button data-air="sound"></button><button data-air="bot"></button><button data-air="game">${icon('<path d="M7.200 7.200a2.900 2.900 0 1 1 4.200 2.700c-1 .5-1.400 1-1.400 2.100M10 15.300v.1"/><circle cx="10" cy="10" r="8"/>')}<span>Guess game</span></button><button data-air="wear">${icon('<path d="M3 15h14M5 15c0-6 2-10 5-10s5 4 5 10M10 5V2.500"/>')}Outfit</button><button data-air="look">${icon('<rect x="4" y="2.5" width="12" height="12" rx="3"/><path d="M4 8.5h12M7 17.5l1.5-3M13 17.5l-1.5-3"/>')}Train type</button><button data-air="theme">${icon('<path d="M16.8 12A7.2 7.2 0 0 1 8 3.2a7.2 7.2 0 1 0 8.8 8.8z"/>')}Light or dark</button><button data-air="exit">${icon('<path d="M4 4l12 12M16 4L4 16"/>')}Exit</button></div>`;
  document.body.append(el);
  const marks = [...el.querySelectorAll('.air-mark')], $ = s => el.querySelector(s), card = $('.air-card'), tag = $('.air-tag'), time = $('time');
  let on = false, auto = true, bot = true, since = 0, count = 0, seen = [], idle = 0, lock = null, cutting = 0, wide = false, first = true, show = null, lastGame = 0, known = {}, waitingNews = [];
  try { bot = localStorage.getItem('pathwaze-bot') !== 'off'; } catch {}
  const host = () => { document.body.classList.toggle('hosted', bot && on); app.sound.host = bot && on; if (bot && on) app.host.start(); else app.host.stop(); app.layout(); };
  const put = (e, h) => { if (e._h !== h) { e._h = h; e.innerHTML = h; } };
  const codes = s => esc(s).replace(/\b[A-Z]{3}-[A-Z0-9]{2,3}\b/g, '<span class="nb">$&</span>'); // keep JSQ-33 in one piece
  const left = s => s < 0 ? 'Now' : s < 60 ? `${s}<small> sec</small>` : `${Math.floor(s / 60)}<small> min</small> ${String(s % 60).padStart(2, '0')}<small> sec</small>`;

  function choose() { // a train that is about to reach a station, on another line than the last one if possible
    const t = now(), was = app.tracked(), list = app.running().filter(x => x.arr.at(-1) - t > 40 && x.id !== was?.id);
    const score = x => { const l = locate(x, t), d = x.arr[l.next] - t; return (seen.includes(x.id) ? 100 : 0) + (x.line === was?.line ? 20 : 0) + (l.stopped ? 12 : d < 15 ? 15 : d > 75 ? 8 + Math.min(20, d / 20) : 0); };
    return list.sort((a, b) => score(a) - score(b))[0];
  }
  function cut(f) { // fade out, move the camera, fade in: no flying through buildings
    clearTimeout(cutting); app.host.skip(); el.classList.add('cut'); cutting = setTimeout(() => { if (!on) return; f(); app.settle(); cutting = setTimeout(() => el.classList.remove('cut'), 260); }, 320); since = now();
  }
  const setWide = (v, silent) => { wide = v; app.host.wide(v, silent); document.body.classList.toggle('mapview', v); app.layout(); };
  const clear = () => { show = null; app.host.hold(false); app.bot.mood(false); el.classList.remove('alarm', 'won'); app.tint(); };
  function resume() { const t = app.tracked(); clear(); if (!auto && t && visible(t, now()) && !t.sys) cut(() => { setWide(false); app.follow(t.id); }); else next(true); }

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
    for (const [metro, list] of [[false, app.alerts()], [true, app.metroAlerts()]]) if (list) {
      const id = a => `${a.title}|${a.text}`, old = known[metro]; known[metro] = new Set([...(old || []), ...list.map(id)]);
      if (old) waitingNews.push(...list.filter(a => !old.has(id(a)) && (!metro || wholeLine(a))).slice(0, 2).map(a => ({ a, metro })));
    }
    if (waitingNews.length && show?.kind !== 'news') { news(waitingNews.shift()); return true; }
  }
  function news({ a, metro }) {
    clear(); const line = about(a, metro), hot = urgent(a), said = [[hot ? (metro ? 'break-mn' : 'break-path') : 'alert-new']]; if (line && SAID['hit-' + line]) said.push(['hit-' + line]); said.at(-1).push(reading(a));
    show = { kind: 'news', a, metro, line, hot, from: now() }; cut(() => { setWide(true, true); app.spot(metro, line); });
    app.host.hold(true); app.sound.sting('news'); app.host.tell(said, metro ? 'metroAlert' : 'alert'); if (hot) { app.bot.mood(true); el.classList.add('alarm'); app.tint('#d92a20'); }
  }
  function next(byHand) {
    if (show) clear();
    const x = choose(); if (!byHand && ++count % 5 === 0 || !x) return cut(() => { setWide(true); app.overview(); });
    seen = [...seen, x.id].slice(-6); cut(() => { setWide(false); app.follow(x.id); });
  }
  const awake = async () => { try { if (on && !document.hidden && !lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => (lock = null)); } } catch {} }; // keep the screen from sleeping
  document.addEventListener('visibilitychange', awake);
  function wake() { el.classList.add('show'); clearTimeout(idle); idle = setTimeout(() => el.classList.remove('show'), 4000); }
  function keys() {
    const a = $('[data-air=auto]'), s = $('[data-air=sound]'), m = app.sound.on(); $('[data-air=bot]').setAttribute('aria-pressed', bot); put($('[data-air=bot]'), app.face + (bot ? 'Hudson on' : 'Hudson off')); a.setAttribute('aria-pressed', auto); s.setAttribute('aria-pressed', m);
    put(a, icon('<path d="M4 8a6.5 6.5 0 0 1 12-1M16 12a6.5 6.5 0 0 1-12 1M16 3v4h-4M4 17v-4h4"/>') + (auto ? 'Auto on' : 'Auto off')); put(s, icon('<path d="M3 8v4h3l4 3.5v-11L6 8z"/>' + (m ? '<path d="M13 7.5a3.6 3.6 0 0 1 0 5M15.4 5a7 7 0 0 1 0 10"/>' : '<path d="M13.5 8l4 4M17.5 8l-4 4"/>')) + (m ? 'Sound on' : 'Sound off'));
  }
  async function act(k) {
    if (k === 'bot') { bot = !bot; try { localStorage.setItem('pathwaze-bot', bot ? 'on' : 'off'); } catch {} host(); }
    if (k === 'game') { if (show?.kind === 'game') resume(); else if (!play()) { const s = $('[data-air=game] span'); s.textContent = 'No close race yet'; setTimeout(() => (s.textContent = 'Guess game'), 2500); } }
    if (k === 'wear') { app.nextOutfit(); if (!show && !app.busy() && !app.sound.talking()) app.host.tell([['look']]); }
    if (k === 'next') next(true); if (k === 'auto') { auto = !auto; since = now(); } if (k === 'sound') await app.sound.set(!app.sound.on()); if (k === 'theme') app.swapTheme(); if (k === 'look') app.nextLook(); if (k === 'exit') return api.stop(); keys(); wake();
  }
  el.addEventListener('click', e => { const k = e.target.closest('[data-air]')?.dataset.air; if (k) act(k); });
  for (const e of ['pointermove', 'pointerdown']) addEventListener(e, () => on && wake(), { passive: true });
  addEventListener('keydown', e => { if (!on || e.metaKey || e.ctrlKey || e.altKey) return; const k = { Escape: 'exit', n: 'next', a: 'auto', s: 'sound', t: 'theme', k: 'look', b: 'bot', g: 'game', o: 'wear' }[e.key]; if (k) { e.preventDefault(); e.stopImmediatePropagation(); act(k); } }, true);
  document.addEventListener('fullscreenchange', () => { if (on && api.full && !document.fullscreenElement) api.stop(); });

  const api = {
    full: false, free: () => on && bot && !show && !waitingNews.length, on: () => on, hosted: () => on && bot, wide: () => on && wide, boxes: () => [card, $('.air-top'), ...(bot ? [app.botBox()] : [])],
    async start({ sound = true, full = true } = {}) {
      if (on) return; on = true; auto = true; count = 0; seen = []; wide = false; first = !app.live(); el.hidden = false; document.body.classList.add('stream'); app.layout(); wake(); awake(); setWide(false); show = null; known = {}; waitingNews = []; lastGame = now() - GAME + FIRST_GAME;
      const go = sound ? app.sound.set(true) : 0; if (full && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().then(() => (api.full = true)).catch(() => {});
      await go; if (!on) return; host(); const t = app.tracked(); if (t && visible(t, now()) && !t.sys) { since = now(); cut(() => app.follow(t.id)); } else if (app.live()) next(true); else { setWide(true); app.overview(); app.settle(); since = now() - WIDE + 6; } keys(); api.tick(); // a few seconds for the live times to arrive
    },
    stop() {
      if (!on) return; clear(); on = false; clearTimeout(cutting); el.classList.remove('cut'); el.hidden = true; document.body.classList.remove('stream', 'mapview'); host(); lock?.release().catch(() => {}); lock = null; app.sound.set(false);
      if (api.full && document.fullscreenElement) document.exitFullscreen().catch(() => {}); api.full = false; app.left(); app.layout();
    },
    frame() { // every frame: keep the letters on the two trains
      if (!on) return; const two = show?.kind === 'game' && !el.classList.contains('cut') && show.two; marks.forEach((m, i) => { const p = two && app.where(two[i].id); m.hidden = !(p && p.on); if (!m.hidden) { m.style.transform = `translate(${i ? Math.min(innerWidth - 56, p.x) : Math.max(56, p.x)}px,${p.y}px)`; m.className = `air-mark ${i ? 'b' : ''} ${show.won === 'AB'[i] ? 'won' : ''}`; } });
    },
    picked() { if (on) { clear(); setWide(false); app.host.skip(); since = now(); api.tick(); } }, // someone tapped a train
    tick() { // once a second
      if (!on) return; const t = now(), tr = app.tracked(), out = app.running(), wait = app.starting(), live = app.live();
      const here = !wide && tr && app.following() && visible(tr, t), age = t - since;
      put(tag, live ? 'Live times' : 'Estimated times'); tag.classList.toggle('est', !live); put(time, clock(t)); $('.air-tap').hidden = !app.sound.waiting();
      const tally = `<p class="air-tally"><span><b>${out.length}</b> PATH train${out.length === 1 ? '' : 's'} running</span><span><b>${wait.length}</b> starting soon</span></p>`;
      if (watch()) return api.tick();
      if (show?.kind === 'news') {
        const { a, metro, line, hot, from } = show, body = words(a), more = a.title && a.text && a.text !== a.title ? words({ text: a.text }) : '';
        put(card, `<div class="air-news${hot ? ' hot' : ''}"><p class="air-kind">${hot ? 'Breaking news' : 'New alert'}<span>${metro ? 'Metro-North' : 'PATH'}</span></p><b>${codes(body)}</b>${more ? `<p>${codes(more)}</p>` : ''}${line ? `<p class="air-row" ${app.style(line)}><s></s><span>${esc(app.lineName(line))}</span></p>` : ''}</div>`);
        if (t - from > NEWS && !app.busy() && !app.sound.talking()) resume(); return;
      }
      if (show?.kind === 'game') {
        game(t); if (!show) return; const { two, won, gap } = show;
        put(card, `<div class="air-game"><p class="air-kind">Guess the train</p><b>${!won ? 'Which one gets there first?' : won === 'tie' ? 'It’s a tie!' : won === 'off' ? 'No winner this time' : `Train ${won} wins!`}</b>${two.map((r, i) => `<p class="air-pick ${won === 'AB'[i] ? 'won' : won === 'AB'[1 - i] ? 'lost' : ''}" ${app.style(r.line)}><i>${'AB'[i]}</i><span><b>${esc(r.name)}</b><small>To ${esc(r.to)}</small></span></p>`).join('')}<p class="air-hint">${!won ? 'Type <b>A</b> or <b>B</b> in the chat' : won === 'A' || won === 'B' ? `By about ${gap} seconds` : 'Another round soon'}</p></div>`); return;
      }
      if (here) {
        const l = locate(tr, t), seq = app.seq(tr), n = seq.length - 1, at = l.next, away = Math.round((l.stopped ? tr.dep[at] : tr.arr[at]) - t);
        put(card, `<div class="air-train" ${app.style(tr.line)}><p class="air-to">To ${esc(app.dest(tr))}</p><p class="air-stop"><small>${!l.stopped ? 'Next stop' : at === n ? 'Last stop' : at ? 'Now at' : 'Leaving'}</small><b>${esc(app.name(seq[at]))}</b></p><p class="air-time">${l.stopped && at === n ? 'Here' : `${l.stopped ? '<small>Leaves in </small>' : ''}${left(away)}`}</p>
          <ol class="air-line">${seq.map((k, i) => `<li class="${i < at || (l.stopped && i === at) ? 'past' : i === at ? 'next' : ''}"></li>`).join('')}</ol></div>${tally}`);
      } else put(card, `<div class="air-all"><p class="air-stop"><small>Right now</small><b>${out.length} PATH train${out.length === 1 ? '' : 's'}</b></p>${wait.slice(0, innerHeight > innerWidth ? 2 : 3).map(x => `<p class="air-row" ${app.style(x.line)}><s></s><span>${esc(app.name(app.seq(x)[0]))} to ${esc(app.dest(x))}</span><b>${Math.max(1, Math.round((x.dep[0] - t) / 60))} min</b></p>`).join('')}</div>`);
      if (first && live) { first = false; return next(true); }
      if (!auto || app.sound.talking() || app.busy()) return;
      if (age > 12 && t - lastGame > GAME && play()) return;
      if (!here ? age > WIDE : age > LONGEST || (age > HOLD && !locate(tr, t).stopped && tr.arr[locate(tr, t).next] - t > 20) || t > tr.arr.at(-1) + 12) next();
    },
  };
  return api;
}
