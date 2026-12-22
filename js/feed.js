import { parseRidepath, parseRazza } from './trains.js';
import { parseLive } from './mnr.js';
import { parseSubway } from './subway.js';
import { FEEDS, gather } from './feeds.js';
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
export async function alerts() {
  try {
    const j = await getJSON(feed('alerts')); if (j.status !== 'Success' || !Array.isArray(j.data)) return null;
    return j.data.map(d => {
      const m = d.incidentMessage || {}, v = Object.fromEntries((m.formVariableItems || []).map(x => [x.variableName, [].concat(x.val ?? []).join(', ')]));
      return { title: m.subject || '', text: m.preMessage || m.body || '', lines: v.Lines || v.Line || '', at: Date.parse(d.ModifiedDate || d.CreatedDate) || 0, closed: /closed/i.test(d.incidentStatus || d.status || '') };
    }).filter(a => (a.title || a.text) && !a.closed && !(a.at && Date.now() - a.at > 864e5)).sort((a, b) => b.at - a.at);
  } catch { return null; }
}

/* ---------- Metro-North and the subway, from the MTA through the same relay ---------- */

async function getBytes(url) { const r = await fetch(url, { signal: AbortSignal.timeout(12000), cache: 'no-store' }); if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }
async function pollMTA(name, parse) {
  try { const f = parse(await gather(feed(name), getBytes)); return f.trains.length && Date.now() / 1000 - f.at < 600 ? f : null; } catch { return null; }
}
export const pollMetroNorth = () => pollMTA('mnr', parseLive);
export const pollSubway = () => pollMTA('subway', parseSubway);
// Alerts in force now, newest first, or null when they can't be read.
export async function mtaAlerts(name) {
  try {
    const j = await getJSON(feed(name)), t = Date.now() / 1000, en = x => (x?.translation || []).find(y => y.language === 'en')?.text || x?.translation?.[0]?.text || '';
    return (j.entity || []).filter(e => e.alert && (e.alert.active_period || []).some(p => (p.start || 0) <= t && (!p.end || p.end > t))).map(e => {
      const own = e.alert['transit_realtime.mercury_alert'] || {}, lines = [...new Set((e.alert.informed_entity || []).map(x => x.route_id && 'S_' + x.route_id.replace(/X$/, '')).filter(Boolean))];
      return { title: en(e.alert.header_text), text: en(e.alert.description_text), kind: own.alert_type || '', lines, at: (own.updated_at || e.alert.active_period[0].start || 0) * 1000 };
    }).filter(a => a.title || a.text).sort((a, b) => b.at - a.at);
  } catch { return null; }
}
