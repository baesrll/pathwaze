// The stream view: the map and one big card, made to be broadcast. It moves from train to train by itself.
// On a tall screen everything sits in the upper part, leaving the bottom for a chat.
import { locate, visible } from './trains.js';

const HOLD = 45, LONGEST = 80, WIDE = 14; // seconds on a train, at most on a train, and on the whole map

export function createStream(app) { // see main.js for what it is given
  const { esc, clock, now } = app, el = document.createElement('div'); el.id = 'air'; el.hidden = true;
  const icon = d => `<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  el.innerHTML = `<div class="veil"></div><div class="air-top"><b class="air-brand">${app.logo}pathwaze</b><span class="air-tag"></span><time></time></div><section class="air-card" aria-live="off"></section>
    <p class="air-tap" hidden>Tap anywhere to turn the sound on</p>
    <div class="air-keys" role="group" aria-label="Stream controls"><button data-air="next">${icon('<path d="M4 4l8 6-8 6zM16 4v12"/>')}Next train</button><button data-air="auto"></button><button data-air="sound"></button><button data-air="bot"></button><button data-air="look">${icon('<rect x="4" y="2.5" width="12" height="12" rx="3"/><path d="M4 8.5h12M7 17.5l1.5-3M13 17.5l-1.5-3"/>')}Train type</button><button data-air="theme">${icon('<path d="M16.8 12A7.2 7.2 0 0 1 8 3.2a7.2 7.2 0 1 0 8.8 8.8z"/>')}Light or dark</button><button data-air="exit">${icon('<path d="M4 4l12 12M16 4L4 16"/>')}Exit</button></div>`;
  document.body.append(el);
  const $ = s => el.querySelector(s), card = $('.air-card'), tag = $('.air-tag'), time = $('time');
  let on = false, auto = true, bot = true, since = 0, count = 0, seen = [], idle = 0, lock = null, cutting = 0, wide = false, first = true;
  try { bot = localStorage.getItem('pathwaze-bot') !== 'off'; } catch {}
  const host = () => { document.body.classList.toggle('hosted', bot && on); app.sound.host = bot && on; if (bot && on) app.host.start(); else app.host.stop(); app.layout(); };
  const put = (e, h) => { if (e._h !== h) { e._h = h; e.innerHTML = h; } };
  const left = s => s < 0 ? 'Now' : s < 60 ? `${s}<small> sec</small>` : `${Math.floor(s / 60)}<small> min</small> ${String(s % 60).padStart(2, '0')}<small> sec</small>`;

  function choose() { // a train that is about to reach a station, on another line than the last one if possible
    const t = now(), was = app.tracked(), list = app.running().filter(x => x.arr.at(-1) - t > 40 && x.id !== was?.id);
    const score = x => { const l = locate(x, t), d = x.arr[l.next] - t; return (seen.includes(x.id) ? 100 : 0) + (x.line === was?.line ? 20 : 0) + (l.stopped ? 12 : d < 15 ? 15 : d > 75 ? 8 + Math.min(20, d / 20) : 0); };
    return list.sort((a, b) => score(a) - score(b))[0];
  }
  function cut(f) { // fade out, move the camera, fade in: no flying through buildings
    clearTimeout(cutting); app.host.skip(); el.classList.add('cut'); cutting = setTimeout(() => { if (!on) return; f(); app.settle(); cutting = setTimeout(() => el.classList.remove('cut'), 260); }, 320); since = now();
  }
  function next(byHand) {
    const x = choose(); if (!byHand && ++count % 5 === 0 || !x) return cut(() => { wide = true; app.host.wide(true); app.overview(); });
    seen = [...seen, x.id].slice(-6); cut(() => { wide = false; app.host.wide(false); app.follow(x.id); });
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
    if (k === 'next') next(true); if (k === 'auto') { auto = !auto; since = now(); } if (k === 'sound') await app.sound.set(!app.sound.on()); if (k === 'theme') app.swapTheme(); if (k === 'look') app.nextLook(); if (k === 'exit') return api.stop(); keys(); wake();
  }
  el.addEventListener('click', e => { const k = e.target.closest('[data-air]')?.dataset.air; if (k) act(k); });
  for (const e of ['pointermove', 'pointerdown']) addEventListener(e, () => on && wake(), { passive: true });
  addEventListener('keydown', e => { if (!on || e.metaKey || e.ctrlKey || e.altKey) return; const k = { Escape: 'exit', n: 'next', a: 'auto', s: 'sound', t: 'theme', k: 'look', b: 'bot' }[e.key]; if (k) { e.preventDefault(); e.stopImmediatePropagation(); act(k); } }, true);
  document.addEventListener('fullscreenchange', () => { if (on && api.full && !document.fullscreenElement) api.stop(); });

  const api = {
    full: false, on: () => on, hosted: () => on && bot, boxes: () => [card, $('.air-top'), ...(bot ? [app.botBox()] : [])],
    async start({ sound = true, full = true } = {}) {
      if (on) return; on = true; auto = true; count = 0; seen = []; wide = false; first = !app.live(); el.hidden = false; document.body.classList.add('stream'); app.layout(); wake(); awake(); app.host.wide(false);
      const go = sound ? app.sound.set(true) : 0; if (full && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().then(() => (api.full = true)).catch(() => {});
      await go; if (!on) return; host(); const t = app.tracked(); if (t && visible(t, now()) && !t.sys) { since = now(); cut(() => app.follow(t.id)); } else if (app.live()) next(true); else { wide = true; app.host.wide(true); app.overview(); app.settle(); since = now() - WIDE + 6; } keys(); api.tick(); // a few seconds for the live times to arrive
    },
    stop() {
      if (!on) return; on = false; clearTimeout(cutting); el.classList.remove('cut'); el.hidden = true; document.body.classList.remove('stream'); host(); lock?.release().catch(() => {}); lock = null; app.sound.set(false);
      if (api.full && document.fullscreenElement) document.exitFullscreen().catch(() => {}); api.full = false; app.left(); app.layout();
    },
    picked() { if (on) { wide = false; app.host.wide(false); app.host.skip(); since = now(); api.tick(); } }, // someone tapped a train
    tick() { // once a second
      if (!on) return; const t = now(), tr = app.tracked(), out = app.running(), wait = app.starting(), live = app.live();
      const here = !wide && tr && app.following() && visible(tr, t), age = t - since;
      put(tag, live ? 'Live times' : 'Estimated times'); tag.classList.toggle('est', !live); put(time, clock(t)); $('.air-tap').hidden = !app.sound.waiting();
      const tally = `<p class="air-tally"><span><b>${out.length}</b> PATH train${out.length === 1 ? '' : 's'} running</span><span><b>${wait.length}</b> starting soon</span></p>`;
      if (here) {
        const l = locate(tr, t), seq = app.seq(tr), n = seq.length - 1, at = l.next, away = Math.round((l.stopped ? tr.dep[at] : tr.arr[at]) - t);
        put(card, `<div class="air-train" ${app.style(tr.line)}><p class="air-to">To ${esc(app.dest(tr))}</p><p class="air-stop"><small>${!l.stopped ? 'Next stop' : at === n ? 'Last stop' : at ? 'Now at' : 'Leaving'}</small><b>${esc(app.name(seq[at]))}</b></p><p class="air-time">${l.stopped && at === n ? 'Here' : `${l.stopped ? '<small>Leaves in </small>' : ''}${left(away)}`}</p>
          <ol class="air-line">${seq.map((k, i) => `<li class="${i < at || (l.stopped && i === at) ? 'past' : i === at ? 'next' : ''}"></li>`).join('')}</ol></div>${tally}`);
      } else put(card, `<div class="air-all"><p class="air-stop"><small>Right now</small><b>${out.length} PATH train${out.length === 1 ? '' : 's'}</b></p>${wait.slice(0, 3).map(x => `<p class="air-row" ${app.style(x.line)}><s></s><span>${esc(app.name(app.seq(x)[0]))} to ${esc(app.dest(x))}</span><b>${Math.max(1, Math.round((x.dep[0] - t) / 60))} min</b></p>`).join('')}</div>`);
      if (first && live) { first = false; return next(true); }
      if (!auto || app.sound.talking() || app.busy()) return;
      if (!here ? age > WIDE : age > LONGEST || (age > HOLD && !locate(tr, t).stopped && tr.arr[locate(tr, t).next] - t > 20) || t > tr.arr.at(-1) + 12) next();
    },
  };
  return api;
}
