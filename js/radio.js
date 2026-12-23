// AI radio: computer-made voices for a dispatcher and the trains, on a PATH channel and a subway channel, with Hudson listening in.
// Nothing here is made up and nothing is the railroads' own radio. A train only calls in from where the map has it, and trouble is only
// reported when there is a service alert, or when more than one rider has seen something.
import { CALLS } from './calls.js';
import { reading } from './alerts.js';
import { LINES as SAID } from './lines.js';
import { locate } from './trains.js';
import { about, lineClosed } from './stream.js';

const AGAIN = 600, CLEAR = 240, MOST = 8; // seconds before something is reported again, and between all-clears; how many alerts are kept on the air
const OVER = /\b(resum\w*|restored|normal service|back to normal|on schedule|has ended|cleared)\b/i;
export const place = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const WHAT = [[/planned|no scheduled|station notice|boarding/i, null], [/severe/i, 'sc-severe'], [/part\w* suspend/i, 'sc-part'], [/suspend/i, 'sc-stop'], [/delay/i, 'sc-delay'], [/rerout|detour/i, 'sc-reroute'], [/skip/i, 'sc-skip'], [/slow/i, 'sc-slow'], [/local|express|reduced|multiple|change/i, 'sc-change']]; // what the MTA calls it, first match

// What there is to report on a railroad, worst first: { id, sys, turns, say, more, hot, go }. Null when the alerts can't be reached.
export function reported({ sys, alerts, riders }) {
  const out = [];
  if (sys === 'PATH') for (const a of (alerts || [])) {
    const s = `${a.title} ${a.text}`; if (OVER.test(s)) continue; const line = about(a), hot = /suspend/i.test(s), what = /(service|trains?)\b.{0,30}\bsuspend|suspend\w*\b.{0,30}\b(service|trains?)\b/i.test(s) ? 'pc-stop' : /delay/i.test(s) ? 'pc-delay' : 'pc-alert';
    out.push({ id: s, sys, hot, turns: [['PATH control', [line ? 'pc-line-' + line : 'pc-all', what]], ['PATH train', ['pt-copy']]], say: [line ? 'heard-' + line : 'heard-PATH', reading(a)], more: reading(a), go: 'alerts' });
  } else for (const a of (alerts || [])) {
    const what = WHAT.find(([r]) => r.test(a.kind || ''))?.[1]; if (!what || OVER.test(a.title || '')) continue; const l = a.lines.map(x => x.slice(2)), known = l.length && l.length <= 3 && l.every(x => CALLS['sc-line-' + x]), hot = lineClosed(a);
    out.push({ id: `${a.title} ${a.text}`, sys, hot, turns: [['Subway control', [...(known ? l.map((x, i) => (i ? 'sc-and-' : 'sc-line-') + x) : ['sc-many']), what]], ['Subway train', ['st-copy']]], say: hot ? [known && l.length === 1 ? 'heard-' + l[0] : 'heard-SUB', reading(a)] : [known && l.length === 1 ? 'heard-' + l[0] : 'heard-SUB'], more: reading(a), go: 'alerts' });
  }
  out.sort((a, b) => b.hot - a.hot); out.length = Math.min(out.length, MOST); const c = sys === 'PATH' ? 'pc' : 'sc';
  for (const r of riders) if (r.sys === sys) { // only what two people from different places have seen
    const at = r.stop ? [sys === 'PATH' ? 'pc-at-' + r.stop : CALLS['sc-at-' + place(r.name)] ? 'sc-at-' + place(r.name) : 'sc-where'] : [c + '-train'], to = sys === 'SUB' && !r.stop && CALLS['sc-line-' + r.line.slice(2)] ? ['sc-line-' + r.line.slice(2)] : r.urgent && sys === 'PATH' ? ['pc-all'] : [];
    out.unshift({ id: 'r' + r.id, sys, hot: r.urgent, turns: [[sys === 'PATH' ? 'PATH control' : 'Subway control', [...to, `${c}-rep-${r.kind}`, ...at]], [sys === 'PATH' ? 'PATH train' : 'Subway train', [sys === 'PATH' ? 'pt-copy' : 'st-copy']]], say: ['heard-rider'], more: r.text + ', from riders', go: 'reports' });
  }
  return out.sort((a, b) => b.hot - a.hot);
}

// A train calling in from where it is right now, with the dispatcher's answer
export function checkIn({ sys, trains, all, seq, name, not = [], t, pick = Math.random }) {
  const list = trains.map(x => {
    const q = seq(x), l = locate(x, t), n = q.length - 1; if (not.includes(x.id)) return null; const P = sys === 'PATH', who = P ? 'pt-to-' + q[n] : 'st-line-' + x.line.slice(2); if (!CALLS[who]) return null;
    const at = i => P ? q[i] : place(name(q[i])); let key, i;
    if (l.stopped && l.next && l.next < n && x.dep[l.next] - t > 1) { i = l.next; key = P ? 'pt-now-' + at(i) : 'st-now-' + at(i); } else if (P && !l.stopped && t - x.dep[l.leg] < 20 && x.arr[l.next] - t > 12) { i = l.leg; key = 'pt-go-' + at(i); }
    return key && CALLS[key] ? { x, i, k: q[i], who, key } : null;
  }).filter(Boolean); if (!list.length) return null;
  const { x, i, k, who, key } = list[Math.floor(pick() * list.length)], way = x.path.split(':')[1], c = sys === 'PATH' ? 'pc' : 'sc'; let gap = 1e9;
  for (const o of all) { if (o.id === x.id || (o.sys || 'PATH') !== sys || o.path.split(':')[1] !== way) continue; const j = seq(o).indexOf(k); if (j >= 0) { const d = (j ? o.arr[j] : o.dep[0]) - x.arr[i]; if (d > 30 && d < gap) gap = d; } }
  const m = Math.round(gap / 60), back = m >= 2 && m <= 12 && pick() < .65 ? `${c}-gap-${m}` : `${c}-copy${1 + Math.floor(pick() * 3)}`;
  return { id: x.id, sys, turns: [[sys === 'PATH' ? 'PATH train' : 'Subway train', [who, key]], [sys === 'PATH' ? 'PATH control' : 'Subway control', [back]]], train: x.id };
}
export const wording = keys => keys.map(k => CALLS[k][0]).join(' ');

export function createRadio(app, bot, sound) { // see main.js for what it is given
  let on = false, ch = 'both', working = false, since = 0, next = 0, quiet = 0, clear = 0, turn = 0, used = [], first = 0; const told = new Map(), known = new Set(), { now } = app;
  try { const k = localStorage.getItem('pathwaze-channel'); if (['both', 'PATH', 'SUB'].includes(k)) ch = k; } catch {}
  const channels = () => ['PATH', 'SUB'].filter(s => (ch === 'both' || ch === s) && app.tuned(s)), news = s => reported({ sys: s, alerts: app.alerts(s), riders: app.riders() });
  const secs = turns => turns.reduce((n, [, k]) => n + k.reduce((a, x) => a + CALLS[x][1] + .1, .6), 0);
  function note(c) { const t = now(); for (const [who, keys] of c.turns) api.log.push({ t, sys: c.sys, who, text: wording(keys), hot: !!c.say, train: c.train }); if (c.more) Object.assign(api.log.at(-c.turns.length), { more: c.more, go: c.go }); api.log = api.log.slice(-12); app.changed(); }
  async function air(c) { note(c); return bot.radio(c.turns.map(([who, keys]) => ({ who, text: wording(keys), secs: secs([[who, keys]]) - .6, play: () => sound.transmit(keys, c.sys) }))); }
  async function step() {
    if (!on || working || document.hidden) return; const t = now(); if (!app.free() || bot.busy() || sound.talking()) return void (quiet = t); if (t - quiet < 1.4) return;
    const list = channels(); if (!list.length) return; const items = list.flatMap(news), due = items.find(x => t - (told.get(x.id) ?? -1e9) > AGAIN), mine = turn;
    if (due && t >= first) {
      const fresh = !known.has(due.id), late = t - since > 60, react = fresh && (late || known.size < 3), room = app.room(); if (room < secs(due.turns) + (react ? 9 : 1)) return; working = true;
      try {
        if (react && late) await bot.say('radio-wait'); if (turn !== mine) return; if (!await air(due)) return; told.set(due.id, now()); known.add(due.id); first = now() + 5;
        if (react && turn === mine) { bot.mood(due.hot); await bot.say(...due.say); bot.mood(false); }
      } finally { working = false; next = Math.max(next, now() + 6); }
      return;
    }
    if (!items.length && t - clear > CLEAR && list.every(s => app.alerts(s)) && app.room() > 5) { clear = t; working = true; try { await bot.say('radio-clear'); } finally { working = false; } return; } // only when the alerts have really been read
    if (t < next) return; const s = list[Math.floor(Math.random() * list.length)], c = checkIn({ sys: s, trains: app.trains(s), all: app.all(), seq: app.seq, name: app.name, not: used, t }); if (!c) { next = t + 2; return; } if (app.room() < secs(c.turns) + 1.5) return;
    working = true; used = [...used, c.id].slice(-8); try { await air(c); } finally { working = false; next = now() + app.pace(); }
  }
  setInterval(step, 350);
  const api = {
    // Something is waiting to go out and there is time for it, so Hudson holds his own news back.
    waiting() {
      if (!on || !app.free()) return false; if (working) return true; const t = now(), list = channels(); if (!list.length || t < first) return false;
      const due = list.flatMap(news).find(x => t - (told.get(x.id) ?? -1e9) > AGAIN); return due ? app.room() > secs(due.turns) + 11 : t > next && t < next + 9 && app.room() > 12;
    },
    log: [], on: () => on, channel: () => ch, items: () => channels().flatMap(news), reached: () => channels().every(s => app.alerts(s)),
    tune(k) { ch = k; turn++; used = []; if (on) { bot.quiet(); next = now() + 1; } try { localStorage.setItem('pathwaze-channel', k); } catch {} },
    skip(id) { known.add(id); told.set(id, now()); }, // Hudson has just told everyone about it himself
    async start() { if (on) return; on = true; working = false; turn++; const t = now(); since = t; next = t + 3; clear = t - CLEAR + 25; first = t + 2; quiet = t; told.clear(); known.clear(); used = []; bot.show(); bot.headset(true); for (const s of channels()) sound.tuneIn(s); const mine = turn; working = true; try { for (let i = 0; bot.busy() && turn === mine && i < 50; i++) await new Promise(r => setTimeout(r, 200)); if (turn === mine && !bot.busy()) await bot.say('radio-on'); } finally { if (turn === mine) working = false; } }, // after what he was saying
    stop() { if (!on) return; on = false; turn++; working = false; bot.quiet(); bot.mood(false); bot.headset(false); app.changed(); },
  };
  return api;
}
