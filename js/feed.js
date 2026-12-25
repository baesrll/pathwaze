import { readCalls } from './deputies.js';
import { parseRidepath, parseRazza } from './trains.js';
import { parseLive } from './mnr.js';
import { parseSubway } from './subway.js';
import { FEEDS, SITE, gather } from './feeds.js';
import { pathAlerts, metroAlerts, subwayAlerts, jerseyAlerts } from './alerts.js';
const NATIVE = !!globalThis.Capacitor?.isNativePlatform?.(); // the iPhone app can read the feeds itself
const feed = name => NATIVE ? FEEDS['/api/' + name] : 'api/' + name;
// PATH sources are tried in order; the first that answers is used until it fails.
const RAZZA = 'https://path.api.razza.dev/v1/stations/';
const NAMES = { NWK: 'newark', HAR: 'harrison', JSQ: 'journal_square', GRV: 'grove_street', EXP: 'exchange_place', WTC: 'world_trade_center', NEW: 'newport', HOB: 'hoboken', CHR: 'christopher_street', '09S': 'ninth_street', '14S': 'fourteenth_street', '23S': 'twenty_third_street', '33S': 'thirty_third_street' };

async function getJSON(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(9000), cache: 'no-store' });
  if (!r.ok) throw new Error(r.status + ' from ' + url);
  return r.json();
}
const sources = [
  async () => parseRidepath(await getJSON(feed('ridepath'))),
  async () => {
    const got = await Promise.allSettled(Object.entries(NAMES).map(async ([k, n]) => [k, await getJSON(RAZZA + n + '/realtime')]));
    const ok = got.filter(g => g.status === 'fulfilled').map(g => g.value);
    if (ok.length < 10) throw new Error('community feed unavailable');
    return parseRazza(Object.fromEntries(ok));
  },
];
let pick = 0;
export async function poll() {
  for (let k = 0; k < sources.length; k++) {
    const i = (pick + k) % sources.length;
    try {
      const ev = await sources[i]();
      const now = Date.now() / 1000;
      if (ev.some(e => e.t > now)) { pick = i; return ev; }
    } catch { /* next source */ }
  }
  return null;
}

// PATH service alerts, newest first, or null when they can't be read.
export async function alerts() { try { return pathAlerts(await getJSON(feed('alerts'))); } catch { return null; } }

/* ---------- Metro-North and the subway, from the MTA through the same relay ---------- */

async function getBytes(url) { const r = await fetch(url, { signal: AbortSignal.timeout(12000), cache: 'no-store' }); if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }
async function pollMTA(name, parse) {
  try { const f = parse(await gather(feed(name), getBytes)); return f.trains.length && Date.now() / 1000 - f.at < 600 ? f : null; } catch { return null; }
}
export const pollMetroNorth = () => pollMTA('mnr', parseLive);
export const pollSubway = () => pollMTA('subway', parseSubway);
// Alerts in force now, newest first, or null when they can't be read.
export async function mtaAlerts(name) { try { return (name === 'subway-alerts' ? subwayAlerts : metroAlerts)(await getJSON(feed(name))); } catch { return null; } }

/* ---------- NJ Transit, whose feeds need a login that only the website's server has ---------- */

const jersey = name => (NATIVE ? SITE + '/' : '') + 'api/njt-' + name;
// -> { rows, at }, or null when there is nothing live to show
export async function pollNJT() { try { const j = await getJSON(jersey('trains')); return Array.isArray(j.rows) ? j : null; } catch { return null; } }
export async function njtAlerts() { try { const j = await getJSON(jersey('alerts')); return Array.isArray(j.rows) ? jerseyAlerts(j.rows) : null; } catch { return null; } }
// Ride wait times at Walt Disney World -> { M: { at, rides }, ... }, or null when they can't be read
export const ask = path => getJSON((NATIVE ? SITE + '/' : '') + path); // one of the relay's own answers
export async function pollWaits() { try { const j = await getJSON((NATIVE ? SITE + '/' : '') + 'api/waits'); return j.parks && typeof j.parks === 'object' ? j.parks : null; } catch { return null; } }
// Hudson's account on X, once it is connected: { handle, posts }
export async function pollX() { try { const j = await getJSON((NATIVE ? SITE + '/' : '') + 'api/x'); return j.on && /^\w{1,15}$/.test(j.handle || '') ? { handle: j.handle, posts: (j.posts || []).filter(p => /^\d+$/.test(p.id) && typeof p.text === 'string') } : null; } catch { return null; } }
// The sheriff's calls around Walt Disney World, or null
export async function pollCalls() { try { return readCalls(await getJSON((NATIVE ? SITE + '/' : '') + 'api/calls')); } catch { return null; } }
export async function pollBuses() { // -> parseLive()'s list of vehicles, or null
  try { const r = await fetch(jersey('buses'), { cache: 'no-store', signal: AbortSignal.timeout(20000) }); if (!r.ok || /json/.test(r.headers.get('content-type'))) return null; return parseLive(new Uint8Array(await r.arrayBuffer())); } catch { return null; }
}
