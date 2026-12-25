// Real weather for the two places on the map, from the National Weather Service (api.weather.gov, free for anyone to use).
// The relay asks for it at most every ten minutes and shares the answer. What is falling now comes from the nearest weather station;
// when that hasn't said anything lately, from the forecast for this hour, and the page says which one it was.
export const SPOTS = {
  NY: { at: '40.7126,-74.0099', name: 'New York', stations: [['KNYC', 'Central Park'], ['KEWR', 'Newark Airport'], ['KLGA', 'LaGuardia Airport']] },
  FL: { at: '28.3852,-81.5639', name: 'Walt Disney World', stations: [['KISM', 'Kissimmee'], ['KMCO', 'Orlando Airport']] },
};
export const HOME = { NY: 'https://forecast.weather.gov/MapClick.php?lat=40.7126&lon=-74.0099', FL: 'https://forecast.weather.gov/MapClick.php?lat=28.3852&lon=-81.5639' };
export const EVERY = 600, OLD = 5400; // seconds between questions, and how old a station's report or the whole answer may be
const API = 'https://api.weather.gov/', F = c => Math.round(c * 9 / 5 + 32), MPH = k => Math.round(k * .621371), num = q => (q && Number.isFinite(q.value) ? q.value : null);

/* ---------- reading what the Weather Service writes ---------- */
// kind: rain, snow, ice (a wintry mix: sleet, freezing rain, or rain with snow), storm, fog or nothing. amount: 1 light, 2, 3 heavy. cloud: 0 clear, 1 some, 2 cloudy
export function sort(s) {
  const t = (s || '').toLowerCase(), wet = /rain|shower|drizzle/.test(t), white = /snow|flurr|blizzard/.test(t), cloud = /partly|mostly clear|mostly sunny|few clouds/.test(t) ? 1 : /cloud|overcast/.test(t) ? 2 : 0;
  const kind = /thunder|t-?storm/.test(t) ? 'storm' : /sleet|freezing (rain|drizzle)|ice pellets|wintry/.test(t) || white && wet && !/snow showers?/.test(t.replace(/rain showers?/g, 'rain and')) || white && /\brain\b|drizzle/.test(t) ? 'ice' : white ? 'snow' : wet ? 'rain' : /fog|mist/.test(t) ? 'fog' : null;
  return { kind, amount: !kind || kind === 'fog' ? 0 : /heavy|blizzard/.test(t) ? 3 : /light|drizzle|flurr/.test(t) ? 1 : 2, cloud: kind ? 2 : cloud };
}
const wind = s => Math.max(0, ...(String(s ?? '').match(/\d+/g) || []).map(Number));
export function readHours(j) {
  return (j?.properties?.periods || []).slice(0, 48).map(p => { const s = sort(p.shortForecast), t = Date.parse(p.startTime) / 1000; return Number.isFinite(t) && Number.isFinite(p.temperature) ? { t, temp: p.temperatureUnit === 'C' ? F(p.temperature) : Math.round(p.temperature), pop: Math.round(num(p.probabilityOfPrecipitation) ?? 0), wind: wind(p.windSpeed), day: !!p.isDaytime, ...s } : null; }).filter(Boolean);
}
export function readStation(j, near, now) {
  const p = j?.properties, at = Date.parse(p?.timestamp) / 1000, c = num(p?.temperature); if (!p || !Number.isFinite(at) || now - at > OLD || c === null) return null;
  const s = sort([p.textDescription, ...(p.presentWeather || []).filter(w => !/vicinity/i.test(w?.modifier || '') && !/^VC/.test(w?.rawString || '')).map(w => `${w?.intensity || ''} ${(w?.weather || '').replaceAll('_', ' ')}`)].join(' ')), feels = num(p.windChill) ?? num(p.heatIndex);
  return { at: Math.round(at), from: near, temp: F(c), feels: feels === null ? null : F(feels), wind: MPH(num(p.windSpeed) || 0), gust: MPH(num(p.windGust) || 0), ...s, ...(!p.textDescription && !s.kind && { bare: true }) };
}
const RANK = ['Extreme', 'Severe', 'Moderate', 'Minor'];
export const readAlerts = (j, now) => (j?.features || []).map(f => f.properties || {}).filter(p => p.status === 'Actual' && p.messageType !== 'Cancel' && !(Date.parse(p.ends || p.expires) / 1000 < now) && !/^(test|marine|small craft|gale|rip current|beach hazards|hydrologic|air quality)/i.test(p.event || ''))
  .map(p => ({ event: String(p.event).slice(0, 60), rank: Math.max(0, RANK.indexOf(p.severity)), from: Math.round(Date.parse(p.onset || p.effective) / 1000) || 0, till: Math.round(Date.parse(p.ends || p.expires) / 1000) || 0 })).sort((a, b) => a.rank - b.rank || a.from - b.from).filter((a, i, l) => l.findIndex(x => x.event === a.event) === i).slice(0, 4);

// Everything for one place. get(url) -> its JSON
const grid = {};
async function place(k, get, now) {
  const S = SPOTS[k]; grid[k] ||= (await get(`${API}points/${S.at}`)).properties?.forecastHourly; if (!grid[k]?.startsWith(API)) { delete grid[k]; throw new Error('no forecast address for ' + k); }
  const [h, a, ...o] = await Promise.all([get(grid[k]).then(readHours).catch(() => []), get(`${API}alerts/active?point=${S.at}`).then(j => readAlerts(j, now)).catch(() => null), ...S.stations.slice(0, 2).map(([id, near]) => get(`${API}stations/${id}/observations/latest`).then(j => readStation(j, near, now)).catch(() => null))]);
  let seen = o.find(Boolean); if (!seen && S.stations[2]) seen = await get(`${API}stations/${S.stations[2][0]}/observations/latest`).then(j => readStation(j, S.stations[2][1], now)).catch(() => null);
  const hour = h.find(x => now >= x.t && now < x.t + 3600), hours = h.filter(x => x.t + 3600 > now).slice(0, 36); if (!seen && !hour) throw new Error('no weather for ' + k);
  if (seen?.bare) { delete seen.bare; if (hour) seen.cloud = hour.kind ? 2 : hour.cloud; } // a report without a word about the sky
  return { now: seen || { at: Math.round(now), from: '', temp: hour.temp, feels: null, wind: hour.wind, gust: 0, ...(hour.pop >= 55 || hour.kind === 'fog' ? { kind: hour.kind, amount: hour.amount, cloud: hour.cloud } : { kind: null, amount: 0, cloud: hour.kind ? 2 : hour.cloud }) }, hours, alerts: a || [] };
}
export async function gatherWeather(get, now = Date.now() / 1000) {
  const got = await Promise.allSettled(Object.keys(SPOTS).map(k => place(k, get, now))), places = {}; Object.keys(SPOTS).forEach((k, i) => { if (got[i].status === 'fulfilled') places[k] = got[i].value; });
  if (!Object.keys(places).length) throw got[0].reason; return { at: Math.round(now), places };
}
// The relay's copy: one answer for everybody. ask(url) -> JSON. After a failure the last good answer is used for a while
export function weatherman(ask) {
  let kept = null, busy = null, tried = 0; return async () => {
    const t = Date.now() / 1000; if (!busy && t - tried > (kept && t - kept.at < EVERY + 60 ? EVERY : 60)) { tried = t; busy = gatherWeather(ask).then(w => { kept = { at: w.at, places: { ...(kept && t - kept.at < OLD ? kept.places : {}), ...w.places } }; }).finally(() => (busy = null)); }
    if (busy) try { await busy; } catch (e) { if (!kept || t - kept.at > OLD) throw e; } if (!kept) throw new Error('no weather'); return kept;
  };
}

/* ---------- in plain words ---------- */
const AMOUNT = ['', 'Light ', '', 'Heavy '], NAMES = { rain: 'rain', snow: 'snow', ice: 'wintry mix', storm: 'thunderstorm', fog: 'fog' }, up = s => s[0].toUpperCase() + s.slice(1);
export const describe = (w, day = true) => (w.kind === 'storm' || w.kind === 'ice' || w.kind === 'fog' ? up(NAMES[w.kind]) : w.kind ? up((AMOUNT[w.amount] + NAMES[w.kind]).trim()) : ['' + (day ? 'Sunny' : 'Clear'), 'Some clouds', 'Cloudy'][w.cloud]);
const ny = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric' }), part = t => { const p = Object.fromEntries(ny.formatToParts(t * 1000).map(x => [x.type, +x.value])); return { h: p.hour, d: Date.UTC(p.year, p.month - 1, p.day) / 864e5 }; };
const WHEN = { soon: 'in the next hour or so', morning: 'this morning', afternoon: 'this afternoon', tonight: 'tonight', overnight: 'overnight', tmorning: 'tomorrow morning', tomorrow: 'tomorrow' };
export function when(at, t) { const a = part(at), b = part(t); return at - t < 4500 ? 'soon' : a.d === b.d ? (a.h < 5 ? 'overnight' : a.h < 12 ? 'morning' : a.h < 17 ? 'afternoon' : 'tonight') : a.d === b.d + 1 ? (a.h < 5 ? 'overnight' : a.h < 12 ? 'tmorning' : 'tomorrow') : null; }
const STOP = [1, 2, 3, 4, 6, 9, 12], FALLS = k => k && k !== 'fog';
// What comes next: { next: { kind, when, sure, t } } or { stops: hours } or { dry: true }
export function outlook(w, t) {
  const l = w.hours.filter(h => h.t + 3600 > t + 900);
  if (FALLS(w.now.kind)) { const i = l.findIndex((h, i) => !(FALLS(h.kind) && h.pop >= 40) && !(FALLS(l[i + 1]?.kind) && l[i + 1].pop >= 40)); const n = (l[i]?.t - t) / 3600; return { stops: i < 0 || n > 13 ? 99 : STOP.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a)) }; }
  const h = l.find(h => FALLS(h.kind) && h.pop >= 55 && when(h.t, t)) || l.find(h => FALLS(h.kind) && h.pop >= 30 && when(h.t, t)); return h ? { next: { kind: h.kind, when: when(h.t, t), sure: h.pop >= 55, t: h.t } } : l.length > 11 ? { dry: true } : {};
}
// The high still to come today, or tonight's low and then tomorrow's high: [[what, degrees], …]
export function extremes(w, t) {
  const p = part(t), of = (d, a, b) => w.hours.filter(h => { const q = part(h.t), n = (q.d - p.d) * 24 + q.h; return n >= d * 24 + a && n < d * 24 + b; }).map(h => h.temp), out = [], day = of(0, 10, 18), night = p.h < 5 ? of(0, 0, 8) : of(0, 20, 32), next = of(1, 10, 18);
  if (p.h < 14 && day.length > 2) out.push(['today', Math.max(...day)]); if (p.h >= 5 && night.length > 5 || p.h < 5 && night.length > 2) out.push(['low', Math.min(...night, p.h >= 17 || p.h < 5 ? w.now.temp : 999)]); if (p.h >= 14 && next.length > 5) out.push(['tomorrow', Math.max(...next)]); return out.slice(0, 2);
}
export const HIGH = { today: 'High today', low: 'Low tonight', tomorrow: 'High tomorrow' };
export function outlookText(w, t) { const o = outlook(w, t); return o.next ? `${up(NAMES[o.next.kind])}${o.next.kind === 'storm' ? 's' : ''} ${o.next.sure ? 'likely' : 'possible'} ${WHEN[o.next.when]}` : o.stops ? (o.stops > 12 ? 'Not stopping any time soon' : `Should stop in about ${o.stops === 1 ? 'an hour' : o.stops + ' hours'}`) : o.dry ? 'Staying dry through tomorrow' : ''; }
export const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const rough = w => FALLS(w.now.kind) || w.now.kind === 'fog' || w.now.gust >= 35 || w.now.temp <= 20 || w.now.temp >= 95 || w.alerts.length > 0; // a day to talk about it more

/* ---------- what Hudson says: [clip, words to show, how to join it] ---------- */
const BAND = f => (f < 0 ? 'zero' : `${Math.floor(f / 10) * 10}-${f % 10 < 4 ? 0 : f % 10 < 7 ? 1 : 2}`);
export function weatherWords(k, w, t, said, { short, fun = 0 } = {}) {
  const n = w.now, out = [['wx-now-' + k.toLowerCase()]], add = (c, ...x) => { if (said[c]) out.push([c, ...x]); }, day = part(t).h >= 7 && part(t).h < 17; add('wxt-' + n.temp);
  add(n.kind === 'storm' || n.kind === 'ice' || n.kind === 'fog' ? 'wxc-' + n.kind : n.kind ? `wxc-${n.kind}-${n.amount}` : n.cloud ? 'wxc-cloud-' + n.cloud : day ? 'wxc-sunny' : 'wxc-clear'); if (Math.max(n.gust, n.wind) >= 28) add('wxc-wind');
  for (const a of w.alerts.slice(0, short ? 1 : 2)) add(said['wxa-' + slug(a.event)] ? 'wxa-' + slug(a.event) : 'wxa-other'); const o = outlook(w, t);
  if (o.next) add(`${o.next.sure ? 'wxn' : 'wxm'}-${o.next.kind}-${o.next.when}`); else if (o.stops) add(o.stops > 12 ? 'wxs-long' : 'wxs-' + o.stops); else if (o.dry) add('wx-dry');
  if (!short) for (const [what, f] of extremes(w, t)) { const a = 'wxh-' + what, b = 'wxb-' + BAND(f); if (said[a] && said[b]) { const text = `${said[a][0]} ${said[b][0]}`; out.push([a, null, { gap: 0, text }], [b, null, { gap: .4, text }]); } }
  const feel = n.feels ?? n.temp, tip = w.alerts[0]?.rank < 2 ? 'wxtip-safe' : n.kind === 'storm' && k === 'FL' ? 'wxtip-storm' : n.kind === 'snow' || n.kind === 'ice' ? 'wxtip-snow' : n.kind === 'rain' || n.kind === 'storm' ? 'wxtip-rain' : feel >= 95 ? 'wxtip-hot' : feel <= 20 ? 'wxtip-cold' : ''; if (tip) add(tip);
  if (!short && !w.alerts.length && !tip) add(`wxfun-${n.temp >= 80 ? 'warm' : n.temp <= 38 ? 'cool' : n.cloud === 2 ? 'gray' : 'nice'}-${fun % 2}`); return out;
}
// What the picture shows: how much falls (0 to 1), which way the wind pushes it, fog and lightning
export function sight(w, t) { const n = w && t - w.now.at < OLD + EVERY * 2 ? w.now : null; if (!n) return null; return { kind: n.kind, amount: [0, .34, .66, 1][n.kind === 'storm' ? Math.max(2, n.amount) : n.amount], wind: Math.min(1, Math.max(n.wind, n.gust * .7) / 40), gray: n.kind ? 1 : n.cloud === 2 ? .45 : 0 }; }
// Tomorrow in two or three lines, for the end of the recap
export function tomorrowWords(w, t, said) {
  const out = [], x = extremes(w, t).find(q => q[0] === 'tomorrow'), b = x && 'wxb-' + BAND(x[1]); if (b && said[b]) { const text = `${said['wxh-tomorrow'][0]} ${said[b][0]}`; out.push(['wxh-tomorrow', null, { gap: 0, text }], [b, null, { gap: .4, text }]); }
  const p = part(t).d, wet = w.hours.map(h => [h, part(h.t)]).filter(([h, q]) => q.d === p + 1 && q.h >= 5 && FALLS(h.kind) && h.pop >= 30), sure = wet.find(([h]) => h.pop >= 55), y = sure || wet[0], k = y && `${sure ? 'wxn' : 'wxm'}-${y[0].kind}-${y[1].h < 12 ? 'tmorning' : 'tomorrow'}`; if (k && said[k]) out.push([k]); return out;
}
// Checks what the relay sent
export function readWeather(j) {
  const ok = w => w && w.now && Number.isFinite(w.now.temp) && Number.isFinite(w.now.at) && Array.isArray(w.hours) && Array.isArray(w.alerts), places = {}; for (const k in SPOTS) if (ok(j?.places?.[k])) places[k] = j.places[k]; return Object.keys(places).length ? { at: +j.at || 0, places } : null;
}
