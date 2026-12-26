// The weather and the day's recap on the page: asks for both, keeps them, writes their cards and says what Hudson says about them. See weather.js and recap.js.
import { readWeather, weatherWords, tomorrowWords, sight, describe, outlookText, extremes, rough, HIGH, HOME, SPOTS, OLD, EVERY } from './weather.js';
import { readRecap, pick, scenes, lasted, hourOf, readParks, pickParks, parkScenes } from './recap.js';
import { dayStart } from './mnr.js';
import { LINES as SAID } from './lines.js';
import { CREDIT } from './waits.js';

const ICON = { sun: '<circle cx="12" cy="12" r="4.200"/><path d="M12 3v2.200M12 18.800V21M3 12h2.200M18.800 12H21M5.600 5.600l1.600 1.600M16.800 16.800l1.600 1.600M5.600 18.400l1.600-1.600M16.800 7.200l1.600-1.600"/>', moon: '<path d="M19.500 14A8 8 0 0 1 10 4.500 8 8 0 1 0 19.500 14z"/>', cloud: '<path d="M7 18a4 4 0 0 1-.500-7.970A5.500 5.500 0 0 1 17 9.500a4.250 4.250 0 0 1 0 8.500z"/>' }, over = d => `<path d="M7 14.500a4 4 0 0 1-.500-7.970A5.500 5.500 0 0 1 17 6a4.250 4.250 0 0 1 0 8.500z"/>${d}`;
Object.assign(ICON, { rain: over('<path d="M8.500 17.500l-1 3M12.500 17.500l-1 3M16.500 17.500l-1 3"/>'), snow: over('<path d="M8 18.500v.1M12 20.500v.1M16 18.500v.1M10 22v.1M14 17.800v.1" stroke-width="2.600"/>'), ice: over('<path d="M8.500 17.500l-1 3M16.500 17.500l-1 3M12 19.500v.1" stroke-width="2.200"/>'), storm: over('<path d="M12.500 15l-2.500 4h4l-2.500 4"/>'), fog: over('<path d="M5 18h14M7.500 21h9"/>') });
export const iconOf = (n, day) => `<svg class="wx-i" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n.kind || (n.cloud ? 'cloud' : day ? 'sun' : 'moon')]}</svg>`;

export function createDaily(app) { // see main.js for what it is given
  const { now, esc, clock, get } = app; let wx = null, wxAt = 0, day = null, dayAt = 0, parks = null, parksAt = 0, show = true, fun = 0; try { show = localStorage.getItem('pathwaze-sky') !== 'off'; } catch {}
  const here = () => (app.far() ? 'FL' : 'NY'), fresh = () => wx && now() - wx.at < OLD, at = (k = here()) => (fresh() ? wx.places[k] : null), light = t => { const w = at(), h = w?.hours.find(h => t >= h.t && t < h.t + 3600); return h ? h.day : true; };
  async function poll() { // both only while someone is looking
    const t = now(); if (document.hidden) return; const jobs = [];
    if (t - wxAt > (wx ? EVERY : 90)) { wxAt = t; jobs.push(get('api/weather').then(readWeather).then(w => { if (w) { wx = w; app.changed(); } }).catch(() => {})); }
    if (app.wantsRecap() && t - dayAt > (day ? 300 : 90)) { dayAt = t; jobs.push(get('api/recap').then(readRecap).then(r => { if (r) { day = r; recap(''); app.changed(); } }).catch(() => {})); }
    if (app.wantsParks() && t - parksAt > (parks ? 300 : 60)) { parksAt = t; jobs.push(get('api/disney-recap').then(readParks).then(r => { if (r) { parks = r; memo = null; app.changed(); } }).catch(() => {})); } await Promise.all(jobs);
  }
  // how many trips each line's timetable has on a day: a second's work, done once and one railroad at a time
  const counts = new Map(); let next = 0; function busy(date, only) {
    const t0 = dayStart(Date.UTC(+date.slice(0, 4), +date.slice(4, 6) - 1, +date.slice(6))) + 4 * 3600, all = Object.entries(app.tables()), todo = all.find(([sys, f]) => f && !counts.has(date + sys));
    if (todo && !next) next = setTimeout(() => { // in between, the picture goes on
      next = 0; const c = {}; try { for (const x of todo[1](t0, t0 + 86400)) if (x.v >= t0 && x.v < t0 + 86400 && !x.empty) c[x.line] = (c[x.line] || 0) + 1; } catch (e) { console.warn(e.message); } counts.set(date + todo[0], c); memo = null; busy(date, only); app.changed();
    }, 250);
    const l = only ? all.filter(([s]) => s === only) : all; return l.length && l.every(([s]) => counts.has(date + s)) ? l.flatMap(([s]) => Object.entries(counts.get(date + s))).sort((a, b) => b[1] - a[1]) : []; // half a count would name the wrong line
  }
  const whole = ({ d, today, late }) => ({ date: d.date, today, late8: late, name: today ? 'Disney so far' : 'Disney yesterday', when: today ? 'today' : 'yesterday', part: false, list: [], late: null, rides: Object.entries(d.parks).flatMap(([k, p]) => p.stops.map(x => ({ ...x, k }))).sort((a, b) => b.secs - a.secs) });
  let memo = null; function recap(only) { // only: a railroad the stream stays with
    const t = now(), D = only === 'WDW' && pickParks(parks, t), r = D ? whole(D) : pick(day, t); if (!r) return null; const key = [Math.floor(t / 20), only, wx?.at, day?.day?.to, r.date].join(); if (memo?.key === key) return memo.v;
    const ny = only !== 'WDW', fl = !only || only === 'both' || only === 'WDW', w = at(ny ? 'NY' : 'FL'), h = hourOf(t); let l = ny ? r.list : [], b = ny ? busy(r.date, fl ? '' : only) : []; if (ny && !fl) { l = l.filter(x => x.sys === only); }
    if (D) { const mono = app.broken(r.date), tomorrow = D.when === 'day' && w && h < 24 ? tomorrowWords(w, t, SAID) : [], v = { recap: r, disney: D, mono, busy: [], tomorrow, place: 'FL', scenes: parkScenes({ day: D.d, when: D.when, late: D.late, mono, tomorrow }, SAID) }; memo = { key, v }; return v; } // Disney by itself has more to tell
    const o = { recap: { ...r, list: l, late: ny && (fl || only === 'NJT') ? r.late : null, rides: fl ? r.rides : [] }, busy: b, mono: fl ? app.broken(r.date) : [], tomorrow: r.late8 && w && h < 24 ? tomorrowWords(w, t, SAID) : [] };
    const v = { ...o, scenes: scenes(o, SAID).filter(s => s.kind !== 'calm' || ny && (fl || ['PATH', 'SUB', 'MN'].includes(only))), place: ny ? 'NY' : 'FL' }; memo = { key, v }; return v;
  }
  const lineTag = k => `<i class="stripe" ${app.style(k)}></i>`, SYS = { PATH: 'PATH', SUB: 'Subway', MN: 'Metro-North' }, named = x => x.lines.length && x.lines.length < 4 ? x.lines.map(k => app.lineName(k)).join(', ') : SYS[x.sys];
  const api = {
    poll, at, busy, recap, SAID, lasted, named, hourOf, sysOf: app.sysOf, parkName: app.parkName, has: only => (only === 'WDW' ? !!parks || !!day && parksAt > 0 && now() - parksAt > 8 : !!day), get on() { return show; }, flip() { show = !show; try { localStorage.setItem('pathwaze-sky', show ? 'on' : 'off'); } catch {} },
    sight: t => (show ? sight(at(), t) : null), rough: (k = here()) => { const w = at(k); return !!w && rough(w); }, words: (k = here(), short) => { const w = at(k); return w ? weatherWords(k, w, now(), SAID, { short, fun: fun++ }) : null; },
    urgent: (k = here()) => (at(k)?.alerts || []).filter(a => a.rank < 2 && !(a.from > now() + 7200)), // warnings that matter now
    describe: (k = here()) => { const w = at(k); return w && { ...w, name: SPOTS[k].name, sky: describe(w.now, light(now())), next: outlookText(w, now()), icon: iconOf(w.now, light(now())), high: extremes(w, now()).map(([q, f]) => [HIGH[q], f]) }; },
    chip: () => { const w = at(); return w ? `${iconOf(w.now, light(now()))}<b>${w.now.temp}°</b>` : ''; },
    card(t) {
      const k = here(), w = api.describe(k); if (!w) return ''; const n = w.now, next = w.hours.filter(h => h.t > t).slice(1, 12).filter((_, i) => i % 2 === 0).slice(0, 5);
      return `<section class="card wx"><h2>Weather</h2>${w.alerts.map(a => `<p class="wx-warn r${a.rank}"><b>${esc(a.event)}</b>${a.till ? `<small>${a.from > t + 900 ? `Starts ${dayTime(a.from, t)}, until` : 'Until'} ${dayTime(a.till, t)}</small>` : ''}</p>`).join('')}<div class="wx-now">${w.icon}<b>${n.temp}°</b><span><b>${w.sky}</b><small>${[n.feels !== null && Math.abs(n.feels - n.temp) > 3 && `Feels like ${n.feels}°`, n.gust >= 20 ? `Wind up to ${n.gust} mph` : n.wind ? `Wind ${n.wind} mph` : ''].filter(Boolean).join('. ')}</small></span></div>${w.next ? `<p>${w.next}.</p>` : ''}<ol class="wx-hours">${next.map(h => `<li><small>${clock(h.t).replace(/:\d\d/, '')}</small>${iconOf(h, h.day)}<b>${h.temp}°</b><small>${h.pop >= 15 ? h.pop + '%' : ''}</small></li>`).join('')}</ol>${app.reads('wx', `${app.host()}, read the weather`)}<button class="act" data-sky aria-pressed="${show}" data-k="sky">${show ? 'Hide the weather on the map' : 'Show the weather on the map'}</button><p class="note">${n.from ? `Measured at ${n.from} at ${clock(n.at)}` : 'From this hour’s forecast'}, by the <a href="${HOME[k]}" target="_blank" rel="noopener">National Weather Service</a>. The ${n.kind === 'snow' ? 'snow' : 'rain and snow'} on the map ${n.kind === 'snow' ? 'is' : 'are'} drawn.</p></section>`;
    },
    recapCard(t) {
      const v = recap(app.far() ? 'WDW' : ''); if (!v || v.scenes.length < 3) return ''; const r = v.recap, x = r.list[0], b = v.busy[0], q = r.rides.find(q => SAID['rcr-' + q.s]), row = (h, big, small) => `<li><small>${h}</small><b>${big}</b>${small ? `<span>${small}</span>` : ''}</li>`;
      return `<section class="card rcp"><h2>${app.host()}’s ${r.today && r.late8 ? 'Nightly Recap' : r.today ? 'day so far' : 'recap of yesterday'}</h2><ul class="rcp-l">${[
        x ? row('Biggest trouble', `${x.lines.length === 1 ? lineTag(x.lines[0]) : ''}${esc(named(x))}`, `${x.says || (x.w > 1 ? 'Suspended' : 'Delays')}, ${lasted(x.secs)}`) : app.far() || r.to - r.from < 3600 ? '' : row('Biggest trouble', 'No big delays', ''),
        r.late ? row('Most delayed NJ Transit train', `Train ${esc(r.late.no)}`, `${lasted(r.late.secs)} late`) : '', b && !app.far() ? row('Most trains', `${lineTag(b[0])}${esc(app.lineName(b[0]))}`, `${b[1]} trips on the timetable`) : '',
        q ? row('Ride down the longest', cap(SAID['rcr-' + q.s][0].replace(/\.$/, '')), `${lasted(q.secs)} at ${app.parkName(q.k)}`) : '', v.mono.length ? row('Monorail breakdowns', `${v.mono.length} ${r.today ? 'today' : 'yesterday'}`, 'Made up') : ''].join('')}</ul>${app.reads('recap', `${app.host()}, tell me the recap`)}<button class="act" data-recapshow data-k="rcshow">Watch it as a show</button><p class="note">${r.part ? `Counted since ${clock(r.from)}. ` : ''}${app.far() ? '' : 'From the railroads’ own alerts and lateness. '}The show plays by itself on the stream at 9 and 11 pm.</p>${app.far() ? app.recapLink() : ''}${q ? CREDIT : ''}</section>`;
    },
  };
  const cap = s => s[0].toUpperCase() + s.slice(1), dayTime = (x, t) => `${Math.abs(x - t) > 64800 || new Date(x * 1000).toLocaleDateString('en-US', { timeZone: 'America/New_York' }) !== new Date(t * 1000).toLocaleDateString('en-US', { timeZone: 'America/New_York' }) ? new Date(x * 1000).toLocaleDateString('en-US', { timeZone: 'America/New_York', weekday: 'long' }) + ' ' : ''}${clock(x)}`;
  setInterval(poll, 15000); setTimeout(poll, 1500); return api;
}
