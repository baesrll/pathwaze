// What the Disney Recap and Disney Rides pages share: the light and dark button, the clock, and the host standing in the corner, telling things out loud.
import './sparkle.js';
import { createSound } from './sound.js';
import { createBot } from './bot.js';
import { due, takeOver } from './cover.js';
import { monorail, serviceDay, utcOf } from './monorail.js';
import { dayStart } from './mnr.js';

export const $ = id => document.getElementById(id), now = () => Date.now() / 1000, esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), calm = matchMedia('(prefers-reduced-motion:reduce)');
export const clock = t => new Date(t * 1000).toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' }), at = (date, h) => dayStart(utcOf(date)) + h * 3600, hour = (date, h) => (h === 24 ? 'midnight' : clock(at(date, h)).replace(':00', '')), nextDay = date => serviceDay(at(date, 12) + 86400);
export const get = async p => { const r = await fetch(p); if (!r.ok) throw new Error(p + ' answered ' + r.status); return r.json(); };

const dye = () => { for (const b of $('theme').children) b.setAttribute('aria-pressed', b.dataset.theme === document.documentElement.dataset.theme); };
$('theme').onclick = e => { const n = e.target.closest('button')?.dataset.theme; if (!n) return; document.documentElement.dataset.theme = n; try { localStorage.setItem('pathwaze-theme', n); } catch {} dye(); }; dye();

// tell(key, words): starts, or stops when he is already talking. changed: called when he starts or stops
export function createTeller(changed) {
  const sound = createSound(), bot = createBot({ sound, still: () => calm.matches, place: el => (el.style = 'left:8px;bottom:8px') }); let on = '', turn = 0; bot.wear('florida');
  const end = () => { on = ''; bot.hide(); sound.set(false); changed(); }, api = {
    on: () => on, stop() { turn++; if (on) end(); },
    async tell(key, words) {
      if (on) { const was = on; api.stop(); if (was === key) return; } if (!words.length) return; const mine = ++turn; on = key; changed(); await sound.set(true); if (mine !== turn) return; bot.show();
      for (const [k, n, b] of words) if (!(await bot.say(k, n, b)) || mine !== turn) break; if (mine === turn) setTimeout(() => mine === turn && end(), 1500);
    },
  };
  let who = 'auto'; try { who = localStorage.getItem('pathwaze-hosting') || 'auto'; } catch {} takeOver(due(who, now())).then(changed).catch(e => console.warn(e.message)); return api; // Brooks on weekends
}
export const loadMono = () => Promise.all([get('data/wdw.json'), get('api/reports').catch(() => null)]).then(([net, rep]) => { const m = monorail(net); if (rep?.mono) m.know(rep.mono); return m; });
export const often = (ask, draw) => { ask(); setInterval(() => document.hidden || ask(), 120000); document.addEventListener('visibilitychange', () => document.hidden || ask()); setInterval(() => document.hidden || draw(), 60000); };
document.querySelector('#rails [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); // on phones the row of pages slides
