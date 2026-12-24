// Hudson and Penny side by side: what she asks him before he tells something, and what she says about it afterwards. She never tells news herself.
// Lines that start with pen- are hers and pal- his; the clips are in voice/. An answer comes right after the line before it.
const TALK = { // what he talks about: [the lines it starts with, what she asks, what she says after it]
  hi: [/^hi-/, [], [['pen-r-hello'], ['pen-r-hello2']]],
  count: [/^run-/, ['pen-q-count', 'pen-q-count2'], [['pen-r-count'], ['pen-r-count2', 'pal-r-count2']]],
  soon: [/^soon-/, ['pen-q-soon'], [['pen-r-soon']]],
  go: [/^go-/, ['pen-q-go'], [['pen-r-go']]],
  busy: [/^busy-/, ['pen-q-busy'], []],
  away: [/^min-/, ['pen-q-away', 'pen-q-away2'], [['pen-r-away', 'pal-r-away']]],
  fine: [/^ok$/, ['pen-q-alert'], [['pen-r-fine']]],
  alert: [/^(mn|s)?alert$/, ['pen-q-alert', 'pen-q-alert2'], [['pen-r-alert']]],
  metro: [/^(mn-|mgo-|mbusy-)/, ['pen-q-metro'], [['pen-r-metro']]],
  sub: [/^sub-\d/, ['pen-q-sub'], [['pen-r-sub']]],
  bus: [/^bus-\d/, ['pen-q-bus'], [['pen-r-bus']]],
  cab: [/^cab-way$/, [], [['pen-r-cab', 'pal-r-cab']]],
  mono: [/^mono-(now|shut)$/, ['pen-q-mono'], [['pen-r-mono', 'pal-r-mono']]],
  dis: [/^dis-now$/, ['pen-q-dis'], [['pen-r-dis']]],
  sky: [/^sky-(now|high)$/, ['pen-q-sky'], [['pen-r-sky', 'pal-r-sky']]],
  rides: [/^(crowd-[MEHA]|dig-)/, ['pen-q-rides'], [['pen-r-rides']]],
  hours: [/^hrs-/, ['pen-q-hours'], [['pen-r-hours']]],
  dawn: [/^dawn-hi0?$/, ['pen-q-dawn'], []],
  down: [/^mbstop-/, [], [['pen-r-bn', 'pal-r-bn'], ['pen-r-down'], ['pen-r-bn2']]],
  shut: [/^rd-(hello|new)$/, [], [['pen-r-rd'], ['pen-r-rd2', 'pal-r-rd2']]],
  cops: [/^cop-(hello|new)$/, ['pen-q-cops'], [['pen-r-cops']]],
  fact: [/^fun$/, ['pen-q-fact'], [['pen-r-fact'], ['pen-r-fact2', 'pal-r-fact2']]],
  nova: [/^nova-ride/, [], [['pen-r-nova'], ['pen-r-nova2', 'pal-r-nova2']]],
  delay: [/^delay-min/, [], [['pen-r-delay'], ['pen-r-delay2', 'pal-r-delay2']]],
  merry: [/^merry-/, [], [['pen-r-merry'], ['pen-r-merry2']]],
  ride: [/^(ride|sride|disto|skyto|busride)-/, [], [['pen-r-ride']]],
};
const NOASK = /^cop-new$/, GUESTS = /^(pal|pen|dsp|gst|sn|blip)-/, used = new Map();
export const subject = k => Object.keys(TALK).find(s => TALK[s][0].test(k));

// A list of his lines, with hers added. room: how many more seconds there are. gap: seconds before she says the same thing again. some: not after every one
export function duet(list, { room = Infinity, gap = 420, some = false, secs = () => 2.5, now = Date.now() / 1000 } = {}) {
  if (!list?.length || list.some(([k]) => GUESTS.test(k))) return list || []; const out = [];
  const free = (l, key) => { const c = l.map(x => [x].flat()).filter(x => now - (used.get(x[0]) ?? -1e9) > gap).sort((a, b) => (used.get(a[0]) ?? 0) - (used.get(b[0]) ?? 0))[0]; if (!c) return []; const n = c.reduce((s, k) => s + secs(k) + .5, 0); if (n > room) return []; room -= n; used.set(c[0], now); return c.map(k => [k, null, { gap: .3 }]); };
  let is = null, n = 0; const end = () => { if (is && !(some && used.get('n' + is) % 2)) out.push(...free(TALK[is][2])); if (is) used.set('n' + is, (used.get('n' + is) || 0) + 1); is = null; };
  for (const x of list) { const s = subject(x[0]); if (x[0] === 'bye') end(); if (s && s !== is) { end(); is = s; n++; if (!NOASK.test(x[0]) && !(some && used.get('n' + s) % 3 === 1)) out.push(...free(TALK[s][1])); } out.push(x); } end(); return out;
}
export const LINESUSED = Object.values(TALK).flatMap(t => [...t[1], ...t[2].flat()]);
