// Riders' reports on this device: fetching everybody's, sending yours, and saying if one is still true.
import { KINDS, sameTrain } from './reports.js';
import { SITE } from './feeds.js';

const URL_ = globalThis.Capacitor?.isNativePlatform?.() ? SITE && SITE + '/api/reports' : 'api/reports';
const ICON = { // drawn on a 20 by 20 grid
  delay: '<circle cx="10" cy="10" r="7.200"/><path d="M10 5.800V10l3 2"/>', crowd: '<circle cx="7" cy="6.500" r="2.500"/><circle cx="13.800" cy="7.500" r="2"/><path d="M2.300 16c0-3.200 2-5 4.700-5s4.700 1.800 4.700 5M13.500 11.800c2.500-.300 4.200 1.300 4.200 4.200"/>',
  police: '<path d="M10 2.500l6.300 2.300v4.700c0 4-2.600 6.700-6.300 8-3.700-1.300-6.300-4-6.300-8V4.800z"/>', medical: '<path d="M7.700 3h4.600v4.700H17v4.600h-4.700V17H7.700v-4.700H3V7.700h4.700z"/>', smoke: '<path d="M10.300 2.500c.5 3.300 5 4.700 5 9a5.300 5.300 0 0 1-10.600 0c0-2.200 1.300-3.300 2-4.700.8.900 1.200 1.500 1.500 2.300 1.300-1.700 2.200-3.700 2.100-6.600z"/>',
  tracks: '<path d="M10 3l7.500 13.500h-15zM10 8v4M10 14.200v.1"/>', unsafe: '<path d="M7 2.700h6l4.300 4.300v6L13 17.300H7L2.700 13V7zM10 6.300v4.500M10 13.700v.1"/>', lift: '<rect x="3" y="2.700" width="14" height="14.600" rx="2"/><path d="M7.500 12.500v-5M5.700 9l1.800-1.800L9.300 9M12.500 7.500v5M10.700 11l1.800 1.800 1.800-1.800"/>',
  closed: '<circle cx="10" cy="10" r="7.200"/><path d="M6 10h8"/>', mess: '<path d="M10 2.700c3 3.800 5 6.300 5 9a5 5 0 0 1-10 0c0-2.700 2-5.200 5-9z"/>', temp: '<path d="M8 11.500V4.700a2 2 0 0 1 4 0v6.800a3.500 3.500 0 1 1-4 0zM10 8v6"/>', music: '<path d="M7.500 15V4.500l8-1.500v10.500"/><circle cx="5.500" cy="15" r="2"/><circle cx="13.500" cy="13.500" r="2"/>',
};
export const icon = k => `<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;
const read = (k, or) => { try { return JSON.parse(localStorage.getItem(k)) || or; } catch { return or; } }, keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

export function createRiders({ now, change, keen }) { // keen: someone is looking at the reports, so ask more often
  let list = [], state = 'loading', ahead = 0, timer = 0, me = read('pathwaze-device', ''); const said = read('pathwaze-reports', {}), mine = read('pathwaze-spotted', {}); let seen = {}; // said: what this device said about each report
  const take = j => { if (!Array.isArray(j?.list)) throw new Error('no reports'); ahead = j.now - now(); if (j.mono && typeof j.mono === 'object') seen = j.mono; list = j.list.filter(r => Object.hasOwn(KINDS, r.kind)).sort((a, b) => b.last - a.last); const was = state; state = 'ready'; for (const id in said) if (said[id].at < now() - 864e2) delete said[id]; change(was !== 'ready'); };
  async function pull() {
    clearTimeout(timer); if (!URL_) { state = 'off'; return change(true); }
    if (!document.hidden) try { const r = await fetch(URL_, { signal: AbortSignal.timeout(9000), cache: 'no-store' }); if (!r.ok) throw new Error(r.status); take(await r.json()); } catch { if (state === 'loading' || now() + ahead - (list[0]?.last || 0) > 3600) { state = 'off'; list = []; change(true); } }
    clearTimeout(timer); timer = setTimeout(pull, state === 'off' ? 240000 : keen() ? 12000 : 40000);
  }
  async function post(x) { // -> 'ok', or why not: 'busy', 'gone', 'full' or 'failed'
    if (!/^[0-9a-f]{16}$/.test(me)) { me = [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join(''); keep('pathwaze-device', me); } // a random number, made the first time you report, so you count once
    try {
      const r = await fetch(URL_, { method: 'POST', headers: { 'content-type': 'application/json', 'x-device': me }, body: JSON.stringify(x), signal: AbortSignal.timeout(12000) }), j = await r.json().catch(() => ({})); if (Array.isArray(j.list)) take(j);
      if (!r.ok) return { 429: 'busy', 404: 'gone', 503: 'full' }[r.status] || 'failed'; if (x.mono) return 'ok'; const id = j.id || x.id; if (x.id && !x.yes) said[id] = { is: 'no', at: now() }; else said[id] = { is: x.id && said[id]?.is !== 'mine' ? 'yes' : 'mine', at: now() }; keep('pathwaze-reports', said); return 'ok';
    } catch { return 'failed'; }
  }
  document.addEventListener('visibilitychange', () => document.hidden || state === 'loading' || pull()); setTimeout(pull);
  return { state: () => state, all: () => { const t = now() + ahead; return list.filter(r => r.until > t); }, age: r => Math.max(0, now() + ahead - r.at), said: id => said[id]?.is, send: post, spotted: () => seen, sawIt: (date, c) => !!mine[date]?.includes(c),
    async spot(date, c) { const yes = !mine[date]?.includes(c), r = await post({ mono: c, yes }); if (r === 'ok') { for (const d in mine) if (d !== date) delete mine[d]; mine[date] = (mine[date] || []).filter(x => x !== c).concat(yes ? c : []); keep('pathwaze-spotted', mine); } return r; }, // a second tap takes it back
    vote: (id, yes) => post({ id, yes }), pull,
    train: (r, trains) => trains.filter(x => x.line === r.t.l && x.path.endsWith(r.t.d) && sameTrain(r.t, { l: x.line, d: r.t.d, v: x.v })).sort((a, b) => Math.abs(a.v - r.t.v) - Math.abs(b.v - r.t.v))[0] };
}
