// The Disney Recap page: the day at the four parks from the waits they post (js/rides.js keeps the diary, js/recap.js says what matters),
// the made-up monorail's day, and tomorrow. Hudson tells it out loud, or as the show from the map.
import { $, now, esc, calm, clock, at, hour, nextDay, get, createTeller, loadMono, often } from './teller.js';
import { readParks, pickParks, parkScenes, sumUp, typical, lasted } from './recap.js';
import { LEVELS, levelOf } from './rides.js';
import { PARKS, CREDIT } from './waits.js';
import { ALL, parkHours, hours, utcOf } from './monorail.js';
import { WHY, SLOW } from './breakdown.js';
import { readWeather, tomorrowWords, outlookText, extremes } from './weather.js';
import { LINES as SAID } from './lines.js';
import { FACE } from './bot.js';
import { ME } from './cover.js';

const long = date => new Date(utcOf(date)).toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' });
const LINE = { WDW_R: 'Resort Line', WDW_X: 'Express Line', WDW_E: 'EPCOT Line' }, many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
let got = null, failed = false, mono = null, weather = null, chosen = '', showing = false; const host = createTeller(() => draw());

function chosenDay(t) { // the day on the page, in the form of pickParks
  const p = pickParks(got, t); if (!p) return null; const other = p.today && pickParks({ day: null, last: got.last }, t); p.other = other || null; return chosen === 'last' && other ? { ...other, other: p } : p;
}
const noon = date => at(date, 12), brokenOn = (date, t) => (mono ? mono.troubles(noon(date)).filter(x => x.t1 < t) : []), heldOn = (date, t) => (mono ? mono.delays(noon(date)).filter(h => h.a < t) : []);

// How crowded one park was through the day, next to its usual waits. One line, with the usual day drawn across
const W = 320, H = 96; let charts = [];
function chart(k, p, date, top) {
  const [a, b] = parkHours(date)[k].map(h => at(date, h)), l = p.crowd.filter(c => c[0] >= a - 600 && c[0] <= b + 600); if (l.length < 3) return '';
  const x = t => Math.max(0, Math.min(W, (t - a) / (b - a) * W)), y = v => H - 4 - v / top * (H - 12), pts = l.map(c => `${x(c[0]).toFixed(1)},${y(c[1]).toFixed(1)}`), mid = a + Math.round((b - a) / 7200) * 3600, peak = l.reduce((m, c) => (c[1] > m[1] ? c : m)); charts.push({ k, l, x, y });
  return `<figure class="rcd-chart" data-chart="${charts.length - 1}"><div><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Waits at ${PARKS[k].name} through the day. The most at ${clock(peak[0])}: ${near(peak[1])}."><path class="fill" d="M${pts[0].split(',')[0]},${H - 4}L${pts.join('L')}L${pts.at(-1).split(',')[0]},${H - 4}z"/><path class="usual" d="M0,${y(100)}H${W}"/><path class="line" d="M${pts.join('L')}"/></svg><small class="usually" style="top:${(y(100) / H * 100).toFixed(1)}%">Usual</small><i class="dot" hidden></i></div><p class="axis"><span>${hour(date, parkHours(date)[k][0])}</span><span>${clock(mid).replace(':00', '')}</span><span>${hour(date, parkHours(date)[k][1])}</span></p><figcaption data-was="Busiest around ${clock(peak[0])}">Busiest around ${clock(peak[0])}</figcaption></figure>`;
}
const near = v => { const d = Math.round((v - 100) / 5) * 5; return Math.abs(d) < 10 ? 'about usual' : d > 0 ? `waits ${d >= 100 ? `${(v / 100).toFixed(1).replace('.0', '')} times the usual` : `${d}% above usual`}` : `waits ${-d}% below usual`; };
function hover(e) {
  const f = e.target.closest?.('[data-chart]'); for (const o of document.querySelectorAll('.rcd-chart.on')) if (o !== f) rest(o); if (!f) return; const c = charts[f.dataset.chart], r = f.querySelector('svg').getBoundingClientRect(), u = (e.clientX - r.left) / r.width * W; if (!c) return;
  const p = c.l.reduce((m, q) => (Math.abs(c.x(q[0]) - u) < Math.abs(c.x(m[0]) - u) ? q : m)), d = f.querySelector('.dot'); f.classList.add('on'); d.hidden = false; d.style.left = c.x(p[0]) / W * 100 + '%'; d.style.top = c.y(p[1]) / H * 100 + '%'; f.querySelector('figcaption').textContent = `${clock(p[0])}: ${near(p[1])}`;
}
const cap = s => s[0].toUpperCase() + s.slice(1), rest = f => { f.classList.remove('on'); f.querySelector('.dot').hidden = true; const c = f.querySelector('figcaption'); c.textContent = c.dataset.was; };

const row = (big, small, end, sub) => `<li><span><b>${big}</b>${small ? `<small>${small}</small>` : ''}</span><em>${end}${sub ? `<small>${sub}</small>` : ''}</em></li>`;
function park(k, d, today, top) {
  const p = d.parks[k], [a, b] = parkHours(d.date)[k], r = p && typical(p), name = PARKS[k].name, lv = r && levelOf(r); if (!p) return '';
  const over = !today || now() > at(d.date, b), late = p.topped > at(d.date, a) + 3600; // whether its longest lines were watched from opening
  return `<section class="card rcd-park"><h2>${name}</h2><p class="note">Open ${hour(d.date, a)} to ${hour(d.date, b)}</p>${r ? `<p class="rcd-full"><b>${LEVELS[lv]}</b> ${over ? 'all in all' : 'so far'}</p>` : ''}${chart(k, p, d.date, top)}
    ${p.tops.length ? `<h3>Longest lines</h3><ol>${p.tops.slice(0, 3).map(x => row(esc(x.name), clock(x.at), `${x.wait} min`)).join('')}</ol>${late ? `<p class="note">Watched since ${clock(p.topped)}.</p>` : ''}` : ''}
    <h3>Rides that stopped</h3>${p.stops.length ? `<ol>${p.stops.slice(0, 4).map(x => row(esc(x.name), x.times > 1 ? `${x.times} times` : 'Once', lasted(x.secs), today && x.down ? 'Still down' : '')).join('')}</ol>${p.n > 4 ? `<p class="note">And ${p.n - 4} more.</p>` : ''}` : `<p>None${over ? '' : ' so far'}.</p>`}</section>`;
}
function tiles(d, today, broke) {
  const s = sumUp(d), tile = (h, big, small) => `<li><small>${h}</small><b>${big}</b><span>${small}</span></li>`;
  return `<ul class="rcd-tiles">${[s.full && tile('Most crowded park', PARKS[s.full.k].name, cap(near(s.full.r * 100))), s.line && tile('Longest line', `${s.line.wait} min`, `${esc(s.line.name)}, ${clock(s.line.at)}`), tile('Rides that stopped', s.stops || 'None', s.down ? `Longest: ${esc(s.down.name)}, ${lasted(s.down.secs)}` : today ? 'So far' : 'All day'), mono && tile('Monorail breakdowns', broke.length || 'None', 'Made up, just for fun')].filter(Boolean).join('')}</ul>`;
}
function rail(d, t) {
  if (!mono) return ''; const l = brokenOn(d.date, t), h = heldOn(d.date, t), tint = no => `<i class="stripe" style="background:${TINT(no)}"></i>`;
  return `<section class="card rcd-rail"><h2>The monorails</h2><p class="note">Disney doesn’t share this, so it’s our own made-up day.</p><div class="rcd-cols"><div><h3>Breakdowns</h3>${l.length ? `<ol>${l.map(x => row(`${tint(x.own)}Monorail ${x.own}`, `${LINE[x.line]}. ${WHY[x.why][0]}. Monorail ${x.spare} took over`, clock(x.t1), t < x.bEnd ? 'Now' : '')).join('')}</ol>` : '<p>None so far.</p>'}</div><div><h3>Delays</h3>${h.length ? `<ol>${h.slice(-4).map(x => row(LINE[x.line], SLOW[x.why][0], `${Math.round(x.secs / 30) / 2} min`, clock(x.a))).join('')}</ol>${h.length > 4 ? `<p class="note">The last four of ${h.length}.</p>` : ''}` : '<p>None so far.</p>'}</div></div></section>`;
}
const TINT = no => ALL.find(x => x[0] === no)?.[1] || 'var(--dim)';
function tomorrow(d, t) {
  const date = nextDay(d.date), P = parkHours(date), w = weather?.places.FL, f = mono && (o => (o.date === date ? o : null))(mono.dawn(t)), high = w && extremes(w, t).find(x => x[0] === 'tomorrow'), next = w && outlookText(w, t);
  return `<section class="card rcd-next"><h2>Tomorrow</h2><p class="note">${long(date)}</p><ol>${Object.keys(PARKS).map(k => row(PARKS[k].name, '', `${hour(date, P[k][0])} to ${hour(date, P[k][1])}`)).join('')}${row('Monorail', '', `Starts about ${hour(date, hours(date).WDW_X[0])}`)}</ol>${f ? `<p><i class="stripe" style="background:${f.first.tint}"></i><b>Monorail ${f.first.no}</b> comes out first. That’s ${ME.name}’s guess.</p>` : ''}${w ? `<h3>Weather</h3><p>${[high && `High of ${high[1]}°`, next].filter(Boolean).join('. ')}.</p><p class="note">From the <a href="https://www.weather.gov/" target="_blank" rel="noopener">National Weather Service</a>.</p>` : ''}</section>`;
}
function table(d) { // the same numbers without the picture
  const hs = [...new Set(Object.values(d.parks).flatMap(p => p.crowd.map(c => Math.floor(c[0] / 3600) * 3600)))].sort((a, b) => a - b), of = (p, h) => { const l = p.crowd.filter(c => c[0] >= h && c[0] < h + 3600); return l.length ? Math.round(l.reduce((n, c) => n + c[1], 0) / l.length) + '%' : ''; }, ks = Object.keys(PARKS).filter(k => d.parks[k]);
  return hs.length < 2 ? '' : `<details class="rcd-table"><summary>The crowds hour by hour</summary><div><table><thead><tr><th scope="col">Hour</th>${ks.map(k => `<th scope="col">${PARKS[k].name}</th>`).join('')}</tr></thead><tbody>${hs.map(h => `<tr><th scope="row">${clock(h)}</th>${ks.map(k => `<td>${of(d.parks[k], h)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="note">Waits next to the same rides’ average for the year. 100% is a usual day.</p></details>`;
}
function draw() {
  const t = now(), p = chosenDay(t); $('acts').hidden = $('days').hidden = !p; if (!p) { $('lede').textContent = failed ? 'The day at the parks can’t be reached right now. Please try again in a few minutes.' : got ? 'Nothing to tell yet. The recap starts when the parks open.' : 'Getting the day at the parks…'; $('recap').innerHTML = ''; return; }
  const d = p.d, broke = brokenOn(d.date, t), seen = Math.max(...Object.values(d.parks).map(x => x.at)), open = document.querySelector('.rcd-table')?.open; $('days').hidden = !p.other; for (const b of $('days').children) b.setAttribute('aria-pressed', (b.dataset.day === 'day') === p.today); $('show').hidden = !p.today && !!p.other; // the show is about the newest day
  $('lede').textContent = p.today ? `${long(d.date)}, up to ${clock(seen)}.` : `${long(d.date)}, the whole day.`; charts = []; const top = Math.max(200, ...Object.values(d.parks).flatMap(x => x.crowd.map(c => c[1]))) * 1.05;
  $('recap').innerHTML = `${tiles(d, p.today, broke)}<p class="rcd-credit">${CREDIT}</p><div class="rcd-parks">${Object.keys(PARKS).map(k => park(k, d, p.today, top)).join('')}</div>${table(d)}<div class="rcd-two">${rail(d, t)}${p.today ? tomorrow(d, t) : ''}</div>`; if (open) document.querySelector('.rcd-table').open = true; buttons();
}
const buttons = () => { $('tell').innerHTML = `${FACE}<span>${host.on() ? `${ME.name} is talking. Tap to stop` : `${ME.name}, tell me the recap`}</span>`; $('show').textContent = showing ? 'Close the show' : 'Watch it as a show'; };

function tell() {
  const t = now(), p = chosenDay(t), w = weather?.places.FL; if (!p) return; if (showing) show();
  host.tell('recap', parkScenes({ day: p.d, when: p.when, late: p.late, mono: brokenOn(p.d.date, t), tomorrow: p.when === 'day' && w ? tomorrowWords(w, t, SAID) : [] }, SAID).flatMap(s => s.words));
}
function show() { // the stream view with the recap in it, right here
  showing = !showing; const P = $('player'); P.hidden = !showing; P.replaceChildren(); buttons(); if (!showing) return; host.stop(); const f = document.createElement('iframe'); f.allow = 'autoplay; fullscreen; screen-wake-lock'; f.allowFullscreen = true; f.title = 'The recap as a show'; f.src = './?stream=disney&radio=off&recap=1';
  f.onload = () => { const s = f.contentDocument.createElement('style'); s.textContent = '[data-air=exit]{display:none!important}'; f.contentDocument.head.append(s); }; P.append(f); P.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' }); f.focus();
}
$('tell').onclick = tell; $('show').onclick = show; $('days').onclick = e => { const v = e.target.dataset.day; if (v) { host.stop(); chosen = v; draw(); } };
$('recap').addEventListener('pointermove', hover); $('recap').addEventListener('pointerdown', hover); $('recap').addEventListener('pointerleave', () => document.querySelectorAll('.rcd-chart.on').forEach(rest));

async function ask() {
  const [r, w] = await Promise.all([get('api/disney-recap').then(readParks).catch(() => null), get('api/weather').then(readWeather).catch(() => null)]); failed = !r && !got; if (r) got = r; if (w) weather = w; draw();
}
loadMono().then(m => { mono = m; draw(); }).catch(e => console.warn(e.message)); often(ask, draw);
