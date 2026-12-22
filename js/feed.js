import { parseRidepath, parseRazza } from './trains.js';
// Tried in order; the first that answers is used until it fails. The relay (worker.js on
// Cloudflare, server.mjs elsewhere) passes on the Port Authority's own feed.
const RELAY = 'api/';
const RAZZA = 'https://path.api.razza.dev/v1/stations/';
const NAMES = { NWK: 'newark', HAR: 'harrison', JSQ: 'journal_square', GRV: 'grove_street', EXP: 'exchange_place', WTC: 'world_trade_center', NEW: 'newport', HOB: 'hoboken', CHR: 'christopher_street', '09S': 'ninth_street', '14S': 'fourteenth_street', '23S': 'twenty_third_street', '33S': 'thirty_third_street' };

async function getJSON(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(9000), cache: 'no-store' });
  if (!r.ok) throw new Error(r.status + ' from ' + url);
  return r.json();
}
const sources = [
  async () => parseRidepath(await getJSON(RELAY + 'ridepath')),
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
    const j = await getJSON(RELAY + 'alerts'); if (j.status !== 'Success' || !Array.isArray(j.data)) return null;
    return j.data.map(d => {
      const m = d.incidentMessage || {}, v = Object.fromEntries((m.formVariableItems || []).map(x => [x.variableName, [].concat(x.val ?? []).join(', ')]));
      return { title: m.subject || '', text: m.preMessage || m.body || '', lines: v.Lines || v.Line || '', at: Date.parse(d.ModifiedDate || d.CreatedDate) || 0, closed: /closed/i.test(d.incidentStatus || d.status || '') };
    }).filter(a => (a.title || a.text) && !a.closed && !(a.at && Date.now() - a.at > 864e5)).sort((a, b) => b.at - a.at);
  } catch { return null; }
}
