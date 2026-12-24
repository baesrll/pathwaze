// Hudson and his mom side by side: what she asks him before he tells something, and what she says about it afterwards. She never tells news herself.
// Lines that start with mom- are hers and pal- his; the clips are in voice/. An answer comes right after the line before it.
const TALK = { // what he talks about: [the lines it starts with, what she asks, what she says after it]
  hi: [/^hi-/, [], [['mom-r-hello'], ['mom-r-hello2']]],
  count: [/^run-/, ['mom-q-count', 'mom-q-count2'], [['mom-r-count'], ['mom-r-count2', 'pal-r-count2']]],
  soon: [/^soon-/, ['mom-q-soon'], [['mom-r-soon']]],
  go: [/^go-/, ['mom-q-go'], [['mom-r-go']]],
  busy: [/^busy-/, ['mom-q-busy'], []],
  away: [/^min-/, ['mom-q-away', 'mom-q-away2'], [['mom-r-away', 'pal-r-away']]],
  fine: [/^ok$/, ['mom-q-alert'], [['mom-r-fine']]],
  alert: [/^(mn|s)?alert$/, ['mom-q-alert', 'mom-q-alert2'], [['mom-r-alert']]],
  metro: [/^(mn-|mgo-|mbusy-)/, ['mom-q-metro'], [['mom-r-metro']]],
  sub: [/^sub-\d/, ['mom-q-sub'], [['mom-r-sub']]],
  bus: [/^bus-\d/, ['mom-q-bus'], [['mom-r-bus']]],
  cab: [/^cab-way$/, [], [['mom-r-cab', 'pal-r-cab']]],
  mono: [/^mono-(now|shut)$/, ['mom-q-mono'], [['mom-r-mono', 'pal-r-mono']]],
  dis: [/^dis-now$/, ['mom-q-dis'], [['mom-r-dis']]],
  sky: [/^sky-(now|high)$/, ['mom-q-sky'], [['mom-r-sky', 'pal-r-sky']]],
  rides: [/^(crowd-[MEHA]|dig-)/, ['mom-q-rides'], [['mom-r-rides']]],
  hours: [/^hrs-/, ['mom-q-hours'], [['mom-r-hours']]],
  dawn: [/^dawn-hi0?$/, ['mom-q-dawn'], []],
  down: [/^mbstop-/, [], [['mom-r-bn', 'pal-r-bn'], ['mom-r-down'], ['mom-r-bn2']]],
  shut: [/^rd-(hello|new)$/, [], [['mom-r-rd'], ['mom-r-rd2', 'pal-r-rd2']]],
  cops: [/^cop-(hello|new)$/, ['mom-q-cops'], [['mom-r-cops']]],
  fact: [/^fun$/, ['mom-q-fact'], [['mom-r-fact'], ['mom-r-fact2', 'pal-r-fact2']]],
  nova: [/^nova-ride/, [], [['mom-r-nova'], ['mom-r-nova2', 'pal-r-nova2']]],
  delay: [/^delay-min/, [], [['mom-r-delay'], ['mom-r-delay2', 'pal-r-delay2']]],
  merry: [/^merry-/, [], [['mom-r-merry'], ['mom-r-merry2']]],
  ride: [/^(ride|sride|disto|skyto|busride)-/, [], [['mom-r-ride']]],
};
const NOASK = /^cop-new$/, GUESTS = /^(pal|mom|dsp|gst|sn|blip)-/, used = new Map();
export const subject = k => Object.keys(TALK).find(s => TALK[s][0].test(k));

// A list of his lines, with hers added. room: how many more seconds there are. gap: seconds before she says the same thing again. some: not after every one
export function duet(list, { room = Infinity, gap = 420, some = false, secs = () => 2.5, now = Date.now() / 1000 } = {}) {
  if (!list?.length || list.some(([k]) => GUESTS.test(k))) return list || []; const out = [];
  const free = (l, key) => { const c = l.map(x => [x].flat()).filter(x => now - (used.get(x[0]) ?? -1e9) > gap).sort((a, b) => (used.get(a[0]) ?? 0) - (used.get(b[0]) ?? 0))[0]; if (!c) return []; const n = c.reduce((s, k) => s + secs(k) + .5, 0); if (n > room) return []; room -= n; used.set(c[0], now); return c.map(k => [k, null, { gap: .3 }]); };
  let is = null, n = 0; const end = () => { if (is && !(some && used.get('n' + is) % 2)) out.push(...free(TALK[is][2])); if (is) used.set('n' + is, (used.get('n' + is) || 0) + 1); is = null; };
  for (const x of list) { const s = subject(x[0]); if (x[0] === 'bye') end(); if (s && s !== is) { end(); is = s; n++; if (!NOASK.test(x[0]) && !(some && used.get('n' + s) % 3 === 1)) out.push(...free(TALK[s][1])); } out.push(x); } end(); return out;
}
export const LINESUSED = Object.values(TALK).flatMap(t => [...t[1], ...t[2].flat()]);
