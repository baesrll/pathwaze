// The Disney Rides page: every ride at the four parks with the wait the park posts, what is down and since when, and how that compares with a usual day.
// Hudson says what is down, or tells about one ride. The rides that have a train in 3D (js/rideruns.js) open on the map.
import { $, now, esc, clock, hour, get, createTeller, often } from './teller.js';
import { PARKS, CREDIT, STALE, rideOf } from './waits.js';
import { digAll, digWords, downWords, rideWords, rideFacts, LEVELS } from './rides.js';
import { USUAL } from './usual.js';
import { RIDE } from './ridefacts.js';
import { runOf } from './rideruns.js';
import { parkHours, serviceDay } from './monorail.js';
import { LINES as SAID } from './lines.js';
import { FACE } from './bot.js';
import { ME } from './cover.js';

const SLUG = { M: 'magic-kingdom', E: 'epcot', H: 'hollywood-studios', A: 'animal-kingdom' }, fromHash = () => Object.keys(SLUG).find(k => '#' + SLUG[k] === location.hash) || 'ALL', KEYS = Object.keys(PARKS);
let waits = null, failed = false, park = fromHash(), state = 'all', sort = 'long', find = ''; const open = new Set(), host = createTeller(() => draw());

// Every ride and show, with what is known about it now
function all(t) {
  const date = serviceDay(t), H = parkHours(date), dug = digAll(waits, t, H), list = []; for (const k of KEYS) {
    const p = waits[k]; if (!p || t - p.at > STALE) continue; const d = dug[k], shut = !d || d.state === 'closed';
    for (const [name, wait] of p.rides) {
      const s = rideOf(name), big = Object.hasOwn(USUAL[k], s), x = { k, name, s, wait, big, usual: big ? USUAL[k][s] : 0, land: RIDE[s]?.[1] || '', what: RIDE[s]?.[0] || '', run: runOf(s), top: p.day?.top?.[s], closed: shut };
      if (wait === null && big && !shut) { for (const [kind, l] of [['down', d.down], ['late', d.late], ['long', d.long], ['early', d.early]]) { const o = l?.find(o => o.s === s); if (o) { x.dig = kind === 'late' ? { ...o, late: true } : o; x.kind = kind; } } }
      list.push(x);
    }
  } return { list, dug, date, H };
}
const isDown = x => x.wait === null && (x.kind === 'down' || x.kind === 'late'), cap = s => s && s[0].toUpperCase() + s.slice(1);
function word(x) { // the short line about one: [what is shown big, what is under it]
  if (x.wait !== null) { const d = x.wait - x.usual, far = x.usual >= 5 && Math.abs(d) >= 10 && (x.wait > x.usual * 1.25 || x.wait < x.usual * .75); return x.wait === 0 ? [x.big ? 'No wait' : 'Open', x.usual >= 10 ? `Usually ${x.usual}` : ''] : [`${x.wait} min`, far ? (d > 0 ? 'Longer than usual' : 'Shorter than usual') : '']; }
  if (x.closed) return ['Closed', 'The park is closed']; if (x.kind === 'down') return ['Down', x.dig.since ? `Since ${clock(x.dig.since)}` : '']; if (x.kind === 'late') return ['Not open yet', 'Hasn’t opened today']; if (x.kind === 'long') return ['Closed', 'For days']; if (x.kind === 'early') return ['Closed', 'For the day']; return ['Closed', 'Right now'];
}
const order = { long: (a, b) => (b.wait ?? -1) - (a.wait ?? -1) || isDown(b) - isDown(a) || a.name.localeCompare(b.name), short: (a, b) => (a.wait ?? 1e4) - (b.wait ?? 1e4) || a.name.localeCompare(b.name), name: (a, b) => a.name.replace(/^["“]/, '').localeCompare(b.name.replace(/^["“]/, '')) };

function item(x, t) {
  const [big, small] = word(x), id = x.k + x.s, facts = isDown(x) ? rideFacts(x.dig, t, clock) : [...(x.usual ? [['Usual wait', `About ${x.usual} min`]] : []), ...(x.top?.[0] ? [['Longest today', `${x.top[0]} min at ${clock(x.top[1])}`]] : [])], says = x.big && (SAID['rcr-' + x.s] || isDown(x)), where = [park === 'ALL' && PARKS[x.k].name, x.land].filter(Boolean).join(', ');
  const head = `<span class="rd-name"><b>${esc(x.name)}</b>${where ? `<small>${where}</small>` : ''}</span><span class="rd-wait${isDown(x) ? ' down' : x.wait === null ? ' off' : ''}"><b>${big}</b>${small ? `<small>${small}</small>` : ''}</span>`;
  if (!x.big && !x.run) return `<li><div class="rd-row">${head}</div></li>`;
  return `<li><details data-id="${id}"${open.has(id) ? ' open' : ''}><summary class="rd-row">${head}</summary><div class="rd-more">${x.what ? `<p>${cap(x.what)}.</p>` : ''}${facts.length ? `<dl>${facts.map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>` : ''}<div class="under">${x.run ? `<a class="act" href="monorail?ride=${x.run}">Ride along in 3D</a>` : ''}${says ? `<button class="act" data-about="${id}">${FACE}<span>${host.on() === id ? 'Stop' : `${ME.name}, tell me about it`}</span></button>` : ''}</div></div></details></li>`;
}
function tile(k, o) {
  const d = o.dug[k], p = waits[k], n = d ? d.down.length + d.late.length : 0; return `<button data-park="${k}" aria-pressed="${park === k}"><b>${PARKS[k].name}</b><span>${!p || now() - p.at > STALE ? 'No waits right now' : !d || d.state === 'closed' ? 'Closed now' : d.level !== null ? LEVELS[d.level] : 'Open'}</span><small>${hour(o.date, o.H[k][0])} to ${hour(o.date, o.H[k][1])}${n ? `. ${n} down` : ''}</small></button>`;
}
function draw() {
  $('filter').hidden = !waits; if (!waits) { $('lede').textContent = failed ? 'The wait times can’t be reached right now. Please try again in a few minutes.' : 'Getting the wait times…'; return; }
  const t = now(), o = all(t), q = find.trim().toLowerCase(), mine = o.list.filter(x => (park === 'ALL' || x.k === park)), l = mine.filter(x => (!q || `${x.name} ${x.land} ${x.what}`.toLowerCase().includes(q)) && (state === 'all' || (state === 'open' ? x.wait !== null : isDown(x)))).sort(order[sort]), rides = l.filter(x => x.big), more = l.filter(x => !x.big), at = Math.max(...KEYS.map(k => waits[k]?.at || 0)), up = mine.filter(x => x.big && x.wait !== null).length, down = mine.filter(isDown).length;
  const focus = document.activeElement, keep = focus?.dataset?.park ? `[data-park="${focus.dataset.park}"]` : focus?.dataset?.about ? `[data-about="${focus.dataset.about}"]` : focus?.closest?.('details[data-id]') && focus.tagName === 'SUMMARY' ? `details[data-id="${focus.parentNode.dataset.id}"]>summary` : '';
  $('lede').textContent = o.list.length ? `Live waits as of ${clock(at)}. ${up ? `${up} rides open${down ? `, ${down} down` : ''}` : 'The rides are closed'}${park === 'ALL' ? ' at the four parks' : ` at ${park === 'M' ? 'the ' : ''}${PARKS[park].name}`}.` : 'The newest wait times are too old to trust. Please try again in a few minutes.';
  $('parks').innerHTML = `<button data-park="ALL" aria-pressed="${park === 'ALL'}"><b>All four parks</b><span>Every ride</span></button>${KEYS.map(k => tile(k, o)).join('')}`; $('credit').innerHTML = CREDIT;
  for (const b of $('state').children) b.setAttribute('aria-pressed', b.dataset.state === state); for (const b of $('sort').children) b.setAttribute('aria-pressed', b.dataset.sort === sort);
  $('tell').innerHTML = `${FACE}<span>${host.on() === 'down' ? `${ME.name} is talking. Tap to stop` : park === 'ALL' ? `${ME.name}, which rides are down?` : `${ME.name}, how is it going there?`}</span>`;
  $('rides').innerHTML = (rides.length ? `<section class="card"><h2>Rides</h2><ol class="rd-list">${rides.map(x => item(x, t)).join('')}</ol></section>` : `<p class="rd-none">${q ? 'No ride by that name.' : state === 'down' ? 'No big ride is down right now.' : 'Nothing to show right now.'}</p>`) + (more.length && state !== 'down' ? `<section class="card"><h2>Shows, characters and more</h2><ol class="rd-list">${more.map(x => item(x, t)).join('')}</ol></section>` : '');
  if (keep) document.querySelector(keep)?.focus({ preventScroll: true });
}
function about(id) { // one ride: what it is, how long the line is and how that compares
  const t = now(), x = all(t).list.find(x => x.k + x.s === id); if (!x) return; const near = Math.min(70, Math.round(x.usual / 5) * 5);
  host.tell(id, isDown(x) ? rideWords(x.dig, t, SAID) : [['rcr-' + x.s], ['wdis-' + x.s], ...(x.wait === null ? [] : [['wdmin-' + x.wait]]), ...(x.usual >= 5 ? [['rd-usual-' + near]] : [])].filter(([c]) => SAID[c]));
}
$('tell').onclick = () => { const t = now(), o = all(t); host.tell('down', park === 'ALL' ? downWords(o.dug, t, SAID) : digWords(park, o.dug, t, SAID)); };
$('parks').onclick = e => { const k = e.target.closest('button')?.dataset.park; if (!k) return; park = k === park ? 'ALL' : k; host.stop(); history.replaceState(null, '', park === 'ALL' ? location.pathname : '#' + SLUG[park]); draw(); };
$('state').onclick = e => { const v = e.target.dataset.state; if (v) { state = v; draw(); } }; $('sort').onclick = e => { const v = e.target.dataset.sort; if (v) { sort = v; draw(); } };
$('q').oninput = e => { find = e.target.value; draw(); }; $('rides').addEventListener('toggle', e => { const id = e.target.dataset?.id; if (id) e.target.open ? open.add(id) : open.delete(id); }, true); $('rides').addEventListener('click', e => { const id = e.target.closest('[data-about]')?.dataset.about; if (id) about(id); });
addEventListener('hashchange', () => { park = fromHash(); draw(); });
async function ask() { const w = await get('api/waits').then(j => j?.parks || null).catch(() => null); failed = !w && !waits; if (w) waits = w; draw(); }
often(ask, draw);
