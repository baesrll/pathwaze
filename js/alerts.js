// Service alerts: reading them from the railroads' feeds, and getting them ready to be read aloud.
// The website, the relay on Cloudflare and the apps all use this file.

// PATH alerts, newest first
export function pathAlerts(j, now = Date.now()) {
  if (j.status !== 'Success' || !Array.isArray(j.data)) return null;
  return j.data.map(d => {
    const m = d.incidentMessage || {}, v = Object.fromEntries((m.formVariableItems || []).map(x => [x.variableName, [].concat(x.val ?? []).join(', ')]));
    return { title: m.subject || '', text: m.preMessage || m.body || '', honor: Object.entries(v).some(([k, x]) => /cross honor status/i.test(k) && x && !/^(none|no|off|inactive|not)/i.test(x)), lines: v.Lines || v.Line || '', at: Date.parse(d.ModifiedDate || d.CreatedDate) || 0, closed: /closed/i.test(d.incidentStatus || d.status || '') };
  }).filter(a => (a.title || a.text) && !a.closed && !(a.at && now - a.at > 864e5)).sort((a, b) => b.at - a.at);
}
// Metro-North alerts in force now, newest first
export function metroAlerts(j, now = Date.now()) {
  const t = now / 1000, en = x => (x?.translation || []).find(y => y.language === 'en')?.text || x?.translation?.[0]?.text || '', clean = s => s.replace(/\[([\w ]+) icon\]/g, '').replace(/\[(\w+)\]/g, '$1');
  return (j.entity || []).filter(e => e.alert && (e.alert.active_period || []).some(p => (p.start || 0) <= t && (!p.end || p.end > t)))
    .map(e => ({ title: clean(en(e.alert.header_text)), text: clean(en(e.alert.description_text)), kind: (e.alert['transit_realtime.mercury_alert'] || {}).alert_type || '', at: ((e.alert['transit_realtime.mercury_alert'] || {}).updated_at || e.alert.active_period[0].start || 0) * 1000 })).filter(a => a.title || a.text).sort((a, b) => b.at - a.at);
}

// Subway alerts, with the lines they are about. They write a line as [A], which the page turns into a badge.
export function subwayAlerts(j, now = Date.now()) {
  const t = now / 1000, en = x => (x?.translation || []).find(y => y.language === 'en')?.text || x?.translation?.[0]?.text || '';
  return (j.entity || []).filter(e => e.alert && (e.alert.active_period || []).some(p => (p.start || 0) <= t && (!p.end || p.end > t))).map(e => {
    const own = e.alert['transit_realtime.mercury_alert'] || {}, lines = [...new Set((e.alert.informed_entity || []).map(x => x.route_id && 'S_' + x.route_id.replace(/X$/, '')).filter(Boolean))];
    return { title: en(e.alert.header_text), text: en(e.alert.description_text), kind: own.alert_type || '', lines, at: (own.updated_at || e.alert.active_period[0].start || 0) * 1000 };
  }).filter(a => a.title || a.text).sort((a, b) => b.at - a.at);
}

// NJ Transit's messages: plain text with the lines they are about
export const jerseyAlerts = rows => rows.map(r => ({ title: '', text: r.text, lines: r.lines, at: (r.at || 0) * 1000 })).sort((a, b) => b.at - a.at);

// The part of an alert Hudson reads: its headline, and the start of the details when the headline is short
export function reading(a, most = 210) {
  const tidy = s => (s || '').replace(/\[([\w ]+) icon\]/g, '').replace(/\]\[/g, '] [').replace(/\[(\w+)\]/g, '$1').replace(/<[^>]*>/g, ' ').replace(/https?:\S+/g, '').replace(/\s+/g, ' ').trim(), t = tidy(a.title), x = tidy(a.text), bare = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const s = !t || bare(x).startsWith(bare(t)) ? x || t : !x || t.length >= 60 ? t : t + (/[.!?:]$/.test(t) ? ' ' : '. ') + x;
  if (s.length <= most) return s;
  const cut = s.slice(0, most), end = Math.max(...['. ', '! ', '? '].map(p => cut.lastIndexOf(p)));
  return end > 60 ? cut.slice(0, end + 1) : cut.slice(0, most - 2).replace(/[\s,;:-]+\S*$/, '') + '…';
}
// The same words written the way they are said
const CODES = { NWK: 'Newark', HAR: 'Harrison', JSQ: 'Journal Square', GRV: 'Grove Street', EXP: 'Exchange Place', WTC: 'World Trade Center', HOB: 'Hoboken', CHR: 'Christopher Street', GCT: 'Grand Central', 33: '33rd Street', '33S': '33rd Street', '33rd': '33rd Street' };
const NTH = { 9: '9th', 14: '14th', 23: '23rd', 33: '33rd' };
export function spoken(s) {
  return s.replace(/…/g, '').replace(/\b(NWK|JSQ|WTC|HOB|33S|33rd|33)\s?[-–/]\s?(NWK|JSQ|WTC|HOB|33S|33rd|33)\b(\s(?:St|Street)\b)?/g, (_, a, b) => `${CODES[a]} to ${CODES[b]}`)
    .replace(/\b(NWK|HAR|JSQ|GRV|EXP|WTC|HOB|CHR|GCT)\b/g, k => CODES[k]).replace(/\b(9|14|23|33)(?:st|nd|rd|th)? (?:Street|St)\b\.?/g, (_, n) => NTH[n] + ' Street').replace(/([a-z] )St\b\.?(?! [A-Z])/g, '$1Street')
    .replace(/(\d+)\s?[-–]\s?(\d+)(?=[\s-]*(?:min|hour|hr|day))/gi, '$1 to $2').replace(/\bmins?\b\.?(?! \d)/gi, 'minutes').replace(/\bhrs?\b\.?/gi, 'hours').replace(/\bapprox\b\.?/gi, 'about').replace(/\bsvc\b\.?/gi, 'service')
    .replace(/\bw\/o\b/gi, 'without').replace(/\bw\/\s?/gi, 'with ').replace(/\s?&\s?/g, ' and ').replace(/\b(\d{1,2}(?::\d\d)?)\s?([ap])\.?m\b\.?/gi, (_, h, p) => `${h} ${p.toUpperCase()}M`).replace(/\bmta\.info\b/gi, 'M T A dot info').replace(/[*_#|]+/g, ' ').replace(/\s+/g, ' ').trim();
}
// A short name for what is being read, so that the relay reads real alerts and nothing else
export function nameOf(s) {
  let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
}
