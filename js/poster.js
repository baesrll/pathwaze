// Hudson's posters: a picture and a few words about an alert, or about how many trains are running, ready to post on X by hand. Everything is made on this device and nothing is sent anywhere.
import { reading, nameOf } from './alerts.js';
import { details, rows } from './why.js';
import { LINES } from './trains.js';
import { portrait } from './bot.js';
import { SITE } from './feeds.js';

const NY = o => t => new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', ...o }).format(t * 1000), clock = NY({ hour: 'numeric', minute: '2-digit' }), date = NY({ weekday: 'long', month: 'long', day: 'numeric' });
const WHO = { PATH: 'PATH', MN: 'The MTA', SUB: 'The MTA', NJT: 'NJ Transit' }, NAME = { PATH: 'PATH', MN: 'Metro-North', SUB: 'Subway', NJT: 'NJ Transit' };
export const ADDRESS = SITE.replace(/^https:\/\//, '');

/* ---------- which alert, and the words ---------- */
// 2: big trouble. 1: an ordinary delay. 0: planned work, elevators, notices, one late train
export function weight(a) {
  const s = `${a.title} ${a.text}`; if (/^planned|station notice|boarding|elevator|escalator/i.test(a.kind || '')) return 0;
  if (a.of === 'SUB' || a.of === 'MN') return /suspend|severe|no (trains|service|scheduled)/i.test(a.kind) ? 2 : a.kind === 'Delays' ? 1 : 0;
  return /\b(elevator|escalator|planned|scheduled (work|maintenance)|track ?work|maintenance|construction|holiday schedule|survey|fare)\b/i.test(s) ? 0 : /\bsuspen(d|sion)|no (train|path)? ?service\b/i.test(s) ? 2 : 1;
}
export const keyOf = a => a.of + nameOf(reading(a));
export const sorted = list => [...list].sort((a, b) => weight(b) - weight(a) || (b.at || 0) - (a.at || 0)); // the ones that matter most first
const planned = a => !weight(a) && /planned|scheduled|work|maintenance/i.test(`${a.kind} ${a.title}`);
const sort = a => (weight(a) > 1 ? 'Big trouble' : weight(a) ? 'Delays' : planned(a) ? 'Planned work' : 'Service notice');
const linesOf = a => (Array.isArray(a.lines) ? a.lines : []).filter(l => LINES[l]);
const branch = a => { const l = [...new Set(`${a.title} ${a.text}`.match(/\b(Harlem|Hudson|New Haven) Line\b/g) || [])]; return l.length === 1 ? `Metro-North ${l[0]}` : ''; };
// The name on the poster: "E train", "Subway", "Harlem Line", "PATH"
export function title(a) { const l = linesOf(a); return l.length === 1 ? LINES[l[0]].name : a.of === 'SUB' && l.length > 1 && l.length < 6 ? `${l.map(x => LINES[x].badge).join(', ')} trains` : (a.of === 'MN' && branch(a)) || NAME[a.of]; }
// Without web addresses, and without anything X would turn into a mention or a hashtag
const calm = s => s.replace(/\bhttps?:\S+/gi, '').replace(/@(?=\w)/g, 'at ').replace(/[#$](?=[a-z])/gi, '').replace(/\s+/g, ' ').trim();
export const said = (a, most) => { const s = calm(reading(a, most)), l = s.replace(/([.!?])\s+(?=[A-Z])/g, '$1\n').split('\n').filter(x => !/\w\.(com|info|org|net|gov|nyc)\b/i.test(x)); return l.join(' ') || s; };
const hurt = a => /\b(struck|injur|person|police|medical|passed away|death)/i.test(`${a.title} ${a.text}`); // no small talk about somebody who got hurt
// X counts a link as 23, and emoji as two
export const long = s => [...s.replace(new RegExp(ADDRESS.replace(/[.]/g, '\\.'), 'g'), 'x'.repeat(23))].reduce((n, c) => { const p = c.codePointAt(0); return n + (p <= 0x10ff || p >= 0x2000 && p <= 0x200d || p >= 0x2010 && p <= 0x201f || p >= 0x2032 && p <= 0x2037 ? 1 : 2); }, 0);
export function words(a, t) {
  const d = details(a), end = `Live train map: ${ADDRESS}`, head = `${['ℹ️', '⚠️', '🚨'][weight(a)]} ${title(a)}, ${clock(t)}`;
  const more = [d.says && !hurt(a) && `Why: ${d.says}${d.done ? ', now taken care of' : ''}`, d.mins && `Delay: ${d.mins[0] === d.mins[1] ? 'about ' + d.mins[0] : d.mins.join(' to ')} min`].filter(Boolean).join('\n');
  let s; for (const m of more ? [more, ''] : ['']) for (let most = 210; most > 60; most -= 10) { s = [head, `${WHO[a.of]} says: “${said(a, most)}”`, m, end].filter(Boolean).join('\n\n'); if (long(s) <= 280 && (!m || most > 130 || said(a, most) === said(a))) return s; }
  return s;
}
// n: [[railroad, how many, is it live], …]
export const wordsNow = (n, t) => `🚆 ${n.reduce((s, x) => s + x[1], 0)} trains are running at ${clock(t)}:\n\n${n.map(([k, c, live]) => `${NAME[k]}: ${c}${live ? '' : ' (from the timetable)'}`).join('\n')}\n\nWatch them live: ${ADDRESS}`;

/* ---------- the picture ---------- */
const W = 1600, H = 900, HEAD = '"Barlow Condensed", sans-serif', BODY = 'Inter, sans-serif';
let logo = null; const mark = () => (logo ||= new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = 'logo.svg'; }));
function wrap(g, s, w) { const l = []; let a = ''; for (const x of s.split(' ')) { const b = a ? a + ' ' + x : x; if (a && g.measureText(b).width > w) { l.push(a); a = x; } else a = b; } return a ? [...l, a] : l; }
// the biggest letters that fit
function fit(g, s, w, h, from, to, face, step = 1.3) { for (let z = from; ; z -= 2) { g.font = face(z); const l = wrap(g, s, w); if (l.length * z * step <= h && l.every(x => g.measureText(x).width <= w) || z <= to) return { l, z, step }; } }

// a: an alert, or { now: [[railroad, how many, is it live], …] }. Gives a canvas
export async function draw(a, t, outfit) {
  await Promise.all([`700 90px ${HEAD}`, `600 40px ${BODY}`, `500 30px ${BODY}`].map(f => document.fonts.load(f))).catch(() => {});
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), now = a.now, w = now ? -1 : weight(a), hot = now ? '#1f8a4d' : w > 1 ? '#d92a20' : w ? '#ffb020' : '#2f6fd6', on = w === 1 ? '#14171c' : '#fff';
  const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#0a1026'); bg.addColorStop(1, '#173a6b'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // tracks behind Hudson, in the colors of the lines
  const all = now ? [] : linesOf(a).map(l => LINES[l].colors[0]), tint = [...new Set(all.length ? all : now || a.of !== 'PATH' ? ['#d93a30', '#ff9900', '#65c100', '#4d92fb'] : ['#4d92fb', '#ff9900', '#65c100', '#d93a30'])].slice(0, 4);
  g.lineCap = 'round'; tint.forEach((k, i) => { const x = 1015 + i * 34 + (4 - tint.length) * 17, y = 700 + i * 34; g.strokeStyle = k; g.lineWidth = 17; g.globalAlpha = .9; g.beginPath(); g.moveTo(x + 330, -20); g.lineTo(x + 330, 170); g.quadraticCurveTo(x + 330, 330, x + 440, 440); g.lineTo(x + 760, y); g.stroke(); g.globalAlpha = 1; });
  g.fillStyle = hot; g.fillRect(0, 0, 18, H);
  // Hudson
  const him = portrait(700, { outfit, worried: w > 0 || !now && hurt(a), wave: now || !w && !hurt(a) }); if (him) { g.save(); g.shadowColor = '#0009'; g.shadowBlur = 40; g.shadowOffsetY = 14; g.drawImage(him, 980, 170, 640, 640); g.restore(); }
  // what kind of news it is
  g.textBaseline = 'alphabetic'; g.font = `700 34px ${BODY}`; const tag = now ? 'Right now' : sort(a), tw = g.measureText(tag).width; g.fillStyle = hot; g.beginPath(); g.roundRect(70, 62, tw + 52, 62, 31); g.fill(); g.fillStyle = on; g.fillText(tag, 96, 105);
  let y = 160;
  if (now) {
    const n = now.reduce((s, x) => s + x[1], 0); g.fillStyle = '#fff'; g.font = `700 250px ${HEAD}`; g.fillText(String(n), 66, y + 195); const nw = g.measureText(String(n)).width; g.font = `700 84px ${HEAD}`; g.fillText('trains', 90 + nw, y + 112); g.fillText('running now', 90 + nw, y + 195); y += 262;
    const C = { PATH: '#4d92fb', SUB: '#ee352e', NJT: '#f7941d', MN: '#2f7de0' }; now.forEach(([k, m, live], i) => { const x = 70 + i % 2 * 450, v = y + (i >> 1) * 150; g.fillStyle = '#ffffff1c'; g.beginPath(); g.roundRect(x, v, 430, 130, 20); g.fill(); g.fillStyle = C[k]; g.beginPath(); g.roundRect(x, v, 12, 130, [20, 0, 0, 20]); g.fill(); g.fillStyle = '#fff'; g.font = `700 76px ${HEAD}`; g.fillText(String(m), x + 36, v + 90); const mw = g.measureText(String(m)).width; g.font = `600 32px ${BODY}`; g.fillText(NAME[k], x + 56 + mw, v + 62); g.font = `500 25px ${BODY}`; g.fillStyle = '#c6d2ea'; g.fillText(live ? 'live' : 'from the timetable', x + 56 + mw, v + 98); });
  } else {
    // the line's badge and name
    let x = 70; const b = a.of === 'SUB' ? linesOf(a).slice(0, 6) : [], few = b.length > 0 && linesOf(a).length <= 6; if (few) for (const l of b) { const L = LINES[l], r = 58; g.fillStyle = L.colors[0]; g.beginPath(); g.arc(x + r, y + r + 14, r, 0, 7); g.fill(); g.fillStyle = L.on || '#fff'; let z = 78; do g.font = `700 ${z -= 4}px ${BODY}`; while (g.measureText(L.badge).width > r * 1.4); g.textAlign = 'center'; g.fillText(L.badge, x + r, y + r + 14 + z * .36); g.textAlign = 'left'; x += r * 2 + 14; }
    const name = few ? b.length === 1 && LINES[b[0]].badge.length < 3 ? 'train' : b.length === 1 ? LINES[b[0]].name : 'trains' : title(a), q = fit(g, name, 960 - x, 130, 124, 50, z => `700 ${z}px ${HEAD}`, 1); g.fillStyle = '#fff'; g.fillText(q.l[0], x + (few ? 10 : 0), y + 72 + q.z * .36); y += 176;
    // what the railroad says, then why, where and how long
    const list = rows(details(a, a.stops || []), 0, t).filter(([k]) => ['Why', 'Where', 'Delay'].includes(k) && !(k === 'Why' && hurt(a))), low = list.length ? 640 : 780, s = `“${said(a, 230)}”`, p = fit(g, s, 900, low - y - 8, 48, 24, z => `600 ${z}px ${BODY}`, 1.32); g.font = `600 ${p.z}px ${BODY}`; p.l.forEach((l, i) => g.fillText(l, 70, y + p.z * .95 + i * p.z * p.step));
    if (list.length) { const big = list.map(([, v]) => Math.min(30, Math.max(13, v.length))), sum = big.reduce((s, x) => s + x, 0), room = 900 - (list.length - 1) * 18; let bx = 70 - 18, wide = 0; list.forEach(([k, v], i) => { bx += wide + 18; if (!i) bx = 70; wide = room * big[i] / sum; g.fillStyle = '#ffffff1c'; g.beginPath(); g.roundRect(bx, 652, wide, 132, 20); g.fill(); g.fillStyle = hot === '#2f6fd6' ? '#9cc4ff' : w > 1 ? '#ff9a92' : '#ffcf70'; g.font = `700 24px ${BODY}`; g.fillText(k, bx + 24, 690); g.fillStyle = '#fff'; const f = fit(g, v, wide - 44, 78, 34, 17, z => `600 ${z}px ${BODY}`, 1.16); g.font = `600 ${f.z}px ${BODY}`; f.l.forEach((l, j) => g.fillText(l, bx + 24, 702 + f.z * .9 + j * f.z * f.step)); }); }
  }
  // the bottom: when, from whom, and where to look
  g.fillStyle = '#060a18'; g.fillRect(0, 812, W, 88); g.fillStyle = hot; g.fillRect(0, 806, W, 6); const i = await mark(); if (i) g.drawImage(i, 1112, 827, 58, 58);
  g.fillStyle = '#fff'; g.font = `600 27px ${BODY}`; g.fillText(`${clock(t)}, ${date(t)}`, 70, 850); g.fillStyle = '#b9c6e2'; g.font = `500 21px ${BODY}`; g.fillText(now ? 'Counted on Pathwaze’s live map, which isn’t run by the railroads' : `From ${WHO[a.of].replace('The', 'the')}’s own alert. Pathwaze isn’t run by the railroads`, 70, 882);
  g.fillStyle = '#fff'; g.font = `700 32px ${HEAD}`; g.fillText('pathwaze', 1184, 850); g.fillStyle = '#b9c6e2'; g.font = `500 21px ${BODY}`; g.fillText(ADDRESS, 1184, 880); return c;
}
export const picture = async (...x) => { const c = await draw(...x); return new Promise((r, no) => c.toBlob(b => (b ? r(b) : no(new Error('no picture'))), 'image/png')); };
