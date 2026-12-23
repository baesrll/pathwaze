// Police and fire calls going on right now, for the map, the AI radio and Hudson. They come only from the railroads' own service alerts, or from something
// two riders have reported. Nobody publishes where a police car or a fire truck is, so the ones on the map are drawn at the station the alert names.
import { details, rows } from './why.js';
import { reading } from './alerts.js';
import { about } from './stream.js';
import { OVER } from './radio.js';
import { LINES } from './trains.js';

export const ACTIVE = { police: 'Police active', fire: 'Fire active' };
const OLD = 6 * 36e5, TROUBLE = /delay|suspend|hold|held|bypass|skip|rerout|detour|no (train )?service|not stopping|slow|activity|investigat|respon[ds]/i, BEFORE = /\bearlier\b/i, LATER = /planned|no scheduled|station notice|boarding/i, SEEN = { police: 'police', smoke: 'fire' };

// serves(stop, line): whether that line stops there. alerts: { PATH: [...], ... }, stops: the places of a railroad as details() wants them, riders: reports more than one person has made
export function incidents({ alerts, stops, serves = () => false, riders = [], t }) {
  const out = [];
  for (const sys in alerts) for (const a of alerts[sys] || []) {
    const s = `${a.title} ${a.text}`; if (OVER.test(sys === 'SUB' ? a.title || '' : s) || LATER.test(a.kind || '') || !TROUBLE.test(s) || a.at && t * 1000 - a.at > OLD) continue;
    const list = stops(sys), d = details(a, list); if (!ACTIVE[d.why] || d.done || BEFORE.test(s.slice(0, 260))) continue; // an earlier one is over, only the delays aren't
    let stop = d.at[0] || null; const twins = stop ? list.filter(o => o[1] === d.places[0]) : [];
    if (twins.length > 1) { const n = twins.map(o => (a.lines || []).filter(l => serves(o[0], l)).length), most = Math.max(...n); stop = most && n.filter(x => x === most).length === 1 ? twins[n.indexOf(most)][0] : null; } // two stations with the same name: the one more of the alert's trains stop at, or neither
    const line = sys === 'SUB' ? (a.lines?.length === 1 ? a.lines[0] : null) : sys === 'NJT' ? (l => (l.length === 1 ? l[0] : null))(Object.keys(LINES).filter(x => LINES[x].sys === 'NJT' && `${a.lines || ''} ${s}`.toLowerCase().includes(LINES[x].name.toLowerCase().replace(/ (line|branch)$/, '')))) : about(a, sys === 'MN');
    out.push({ id: s, kind: d.why, sys, stop, place: d.places[0] || '', line, text: reading(a), info: rows(d, a.at, t), at: a.at || 0 });
  }
  for (const r of riders) if (SEEN[r.kind] && r.stop) out.push({ id: 'r' + r.id, kind: SEEN[r.kind], sys: r.sys, stop: r.stop, place: r.name, line: null, text: r.text, info: [], at: 0, rider: true });
  const same = new Set(); return out.filter(x => (x.stop || x.line) && !same.has(x.kind + (x.stop || x.line)) && same.add(x.kind + (x.stop || x.line))).sort((a, b) => !!b.stop - !!a.stop || b.at - a.at).slice(0, 12);
}
// What Hudson says when he gets there: [clip, { show: words he has no recording for }]
export const onScene = (x, again) => [
  again ? ['act-still'] : [`act-${x.rider ? 'rider-' : ''}${x.kind}`], x.stop ? [x.rider ? 'act-spot' : 'act-at', { show: `${x.place}.` }] : ['act-line'],
  ...(x.stop && !again ? [[`act-drawn-${x.rider ? 'rider' : x.kind}`]] : []), [`act-safe-${x.kind}`]];
